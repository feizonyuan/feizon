// Puzzle props and their state. The chain:
//   R1 wall clock (stopped 02:14) -> wall safe 0214 -> fuse 1
//   pump room valves (red +1, yellow +2, blue +4; exactly 13 bar, >16 blows the relief) -> sump drains -> fuse 2
//   B2 painted code 0719 -> storage -> UV lamp
//   UV maintenance ink -> locker 17 padlock 409 -> keycard -> security -> fuse 3
//   UV over the breaker -> lever restart order C, A, B -> power -> lift B
import { fx } from './rng';
import * as THREE from 'three/webgpu';
import { uniform, positionWorld, texture, vec3, float, smoothstep, normalize, dot, length, clamp, uv } from 'three/tsl';
import type { Level } from './corridorBuilder';
import * as T from './proceduralTextures';

const PI = Math.PI;
export const SAFE_CODE = '0214';
export const LOCKER_CODE = '409';
export const BREAKER_CODE = 'CAB';
export const PRESSURE_TARGET = 13;
export const PRESSURE_MAX = 16;
export const VALVE_W = [1, 2, 4] as const;
export const LOCKER_NO = 17;
/** P11: every spare fuse carries a stamped tag — position (Roman) and one digit of lift B's service code. */
export const FUSE_MARKS: Record<string, { pos: 'I' | 'II' | 'III'; digit: string }> = {
  'fuse.sump': { pos: 'I', digit: '4' },
  'fuse.safe': { pos: 'II', digit: '1' },
  'fuse.security': { pos: 'III', digit: '7' },
};
export const LIFT_CODE = (['I', 'II', 'III'] as const).map((p) => Object.values(FUSE_MARKS).find((m) => m.pos === p)!.digit).join('');

export type ClueId = 'clock' | 'safe' | 'report' | 'pump' | 'storHint' | 'stor' | 'roster' | 'uv17' | 'uv409' | 'restart' | 'uvCab' | 'fuseI' | 'fuseII' | 'fuseIII' | 'footage' | 'symbols' | 'timeSheet' | 'radioLog' | 'pumpLog' | 'camFast' | 'timeline';
export const CLUE_ORDER: ClueId[] = ['safe', 'report', 'clock', 'pump', 'storHint', 'stor', 'uv17', 'roster', 'uv409', 'restart', 'uvCab', 'footage', 'fuseI', 'fuseII', 'fuseIII', 'symbols', 'timeSheet', 'radioLog', 'pumpLog', 'camFast', 'timeline'];

/** UV lamp cone, shared by every maintenance-ink decal. */
export const uvU = {
  pos: uniform(new THREE.Vector3(0, -100, 0)),
  dir: uniform(new THREE.Vector3(0, 0, -1)),
  on: uniform(0),
};

export interface Examine { pos: THREE.Vector3; radius: number; label: 'exClock' | 'exPaint'; msg: 'msgClock' | 'msgPaint'; clue: ClueId }
export interface UvMark { mesh: THREE.Mesh; clue: ClueId | null; msg: 'uvFound17' | 'uvFound409' | 'uvFoundCab' | 'uvFoundOther'; seen: boolean }

function canvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, g: c.getContext('2d')! };
}
function tex(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/** Marker-pen scrawl, white on transparent: the decal shader turns it into UV fluorescence. */
function inkTex(lines: { t: string; s: number }[], w = 512, h = 256, extra?: (g: CanvasRenderingContext2D) => void) {
  const { c, g } = canvas(w, h);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  const total = lines.reduce((a, l) => a + l.s * 1.15, 0);
  let y = (h - total) / 2;
  for (const l of lines) {
    y += l.s * 0.6;
    g.save();
    g.translate(w / 2, y); g.rotate(-0.04 + fx() * 0.03);
    g.font = `700 ${l.s}px "Comic Sans MS", "Segoe Print", "WenQuanYi Zen Hei", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.globalAlpha = 0.9; g.fillText(l.t, 0, 0);
    g.restore();
    y += l.s * 0.55;
  }
  extra?.(g);
  // marker texture: break the strokes up a little
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 0) d[i] *= 0.65 + fx() * 0.35;
  g.putImageData(img, 0, 0);
  return tex(c);
}

function uvMaterial(map: THREE.Texture) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.fog = false;
  const t = texture(map, uv());
  const d = positionWorld.sub(uvU.pos);
  const dist = length(d);
  const cone = smoothstep(float(0.9), float(0.975), dot(normalize(d), uvU.dir));
  const fall = clamp(float(1).sub(dist.div(7.5)), 0, 1);
  const k = t.a.mul(cone).mul(fall).mul(uvU.on);
  m.colorNode = vec3(0.3, 1.0, 0.72).mul(1.5);
  m.opacityNode = k;
  m.polygonOffset = true; m.polygonOffsetFactor = -3;
  return m;
}

function plateTex(text: string, w = 96, h = 54, bg = '#d8d4c4', fg = '#1a1a1a', size = 34) {
  const { c, g } = canvas(w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4);
  g.fillStyle = fg; g.font = `900 ${size}px "Arial Black", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 2);
  return tex(c);
}

function clockTex(min = 14) {
  const { c, g } = canvas(256, 256);
  const cx = 128, cy = 128;
  g.fillStyle = '#e9e4d4'; g.beginPath(); g.arc(cx, cy, 124, 0, PI * 2); g.fill();
  const grime = g.createRadialGradient(cx, cy, 40, cx, cy, 126); grime.addColorStop(0, 'rgba(0,0,0,0)'); grime.addColorStop(1, 'rgba(70,55,30,.45)');
  g.fillStyle = grime; g.fill();
  g.fillStyle = '#1a1a1a';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * PI * 2, r0 = i % 5 ? 112 : 100;
    g.save(); g.translate(cx, cy); g.rotate(a); g.fillRect(i % 5 ? -1 : -3, -118, i % 5 ? 2 : 6, 118 - r0); g.restore();
  }
  g.font = '700 26px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) { const a = (h / 12) * PI * 2; g.fillText(String(h), cx + Math.sin(a) * 82, cy - Math.cos(a) * 82); }
  g.font = '700 11px monospace'; g.fillText('SEIKŌ-DENKI', cx, cy + 40);
  const hand = (a: number, len: number, wdt: number, col: string) => {
    g.save(); g.translate(cx, cy); g.rotate(a); g.fillStyle = col; g.fillRect(-wdt / 2, -len, wdt, len + 14); g.restore();
  };
  hand(((2 + min / 60) / 12) * PI * 2, 58, 8, '#111');
  hand((min / 60) * PI * 2, 92, 5, '#111');
  hand((47 / 60) * PI * 2, 98, 2, '#b3261e');
  g.fillStyle = '#111'; g.beginPath(); g.arc(cx, cy, 7, 0, PI * 2); g.fill();
  // cracked glass
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(60, 40); g.lineTo(110, 95); g.lineTo(98, 150); g.lineTo(140, 210); g.moveTo(110, 95); g.lineTo(170, 80); g.stroke();
  return tex(c);
}

function gaugeTex() {
  const { c, g } = canvas(256, 256);
  const cx = 128, cy = 128;
  g.fillStyle = '#f1ece0'; g.beginPath(); g.arc(cx, cy, 124, 0, PI * 2); g.fill();
  const ang = (v: number) => ((-135 + (v / 20) * 270) * PI) / 180;
  // red band 13 (target) and danger above 16
  g.lineWidth = 14;
  g.strokeStyle = '#2f8f3a'; g.beginPath(); g.arc(cx, cy, 98, ang(12.7) - PI / 2, ang(13.3) - PI / 2); g.stroke();
  g.strokeStyle = '#c42b20'; g.beginPath(); g.arc(cx, cy, 98, ang(16) - PI / 2, ang(20) - PI / 2); g.stroke();
  g.fillStyle = '#151515';
  for (let v = 0; v <= 20; v++) {
    g.save(); g.translate(cx, cy); g.rotate(ang(v)); g.fillRect(v % 2 ? -1 : -2, -112, v % 2 ? 2 : 4, v % 2 ? 10 : 18); g.restore();
  }
  g.font = '700 20px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let v = 0; v <= 20; v += 4) g.fillText(String(v), cx + Math.sin(ang(v)) * 74, cy - Math.cos(ang(v)) * 74);
  g.font = '700 16px monospace'; g.fillText('BAR', cx, cy + 46);
  g.font = '700 11px monospace'; g.fillText('PUMP 07 · LINE', cx, cy + 66);
  return tex(c);
}

function safeFrontTex() {
  const { c, g } = canvas(256, 230);
  g.fillStyle = '#3a3f44'; g.fillRect(0, 0, 256, 230);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${fx() < 0.5 ? '0,0,0' : '255,255,255'},${fx() * 0.06})`; g.fillRect(fx() * 256, fx() * 230, 2 + fx() * 6, 1 + fx() * 3); }
  g.strokeStyle = '#22262a'; g.lineWidth = 6; g.strokeRect(8, 8, 240, 214);
  // keypad block
  g.fillStyle = '#16181a'; g.fillRect(150, 40, 80, 120);
  g.fillStyle = '#2a5a3a'; g.fillRect(158, 48, 64, 18);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
  g.font = '700 12px monospace'; g.textAlign = 'center';
  keys.forEach((k, i) => { const x = 168 + (i % 3) * 22, y = 84 + Math.floor(i / 3) * 18; g.fillStyle = '#3a3e42'; g.fillRect(x - 8, y - 8, 16, 14); g.fillStyle = '#d8dce0'; g.fillText(k, x, y + 3); });
  // handle
  g.fillStyle = '#9aa0a6'; g.beginPath(); g.arc(80, 110, 30, 0, PI * 2); g.fill();
  g.fillStyle = '#5a6066'; g.beginPath(); g.arc(80, 110, 12, 0, PI * 2); g.fill();
  g.fillStyle = '#c8c0a8'; g.font = '700 16px monospace'; g.fillText('TOKKYU', 80, 190); g.font = '700 10px monospace'; g.fillText('金庫 · SAFE', 80, 206);
  return tex(c);
}

function rosterLines() {
  return ['LOCKER ROSTER — NIGHT', 'ロッカー割当', '',
    '13  SATO H.', '14  —', '15  IKEDA M.', '16  —', '17  TANAKA K.', '18  MORI S.', '19  —', '20  NAKAMURA', '21  (broken)', '22  —', '23  OKADA', '24  —'];
}
function rosterTex() {
  const { c, g } = canvas(256, 360);
  g.fillStyle = '#e3dccb'; g.fillRect(0, 0, 256, 360);
  g.fillStyle = '#b3261e'; g.fillRect(0, 0, 256, 34);
  g.fillStyle = '#fff'; g.font = '900 16px Arial'; g.textAlign = 'left'; g.fillText('LOCKER ROSTER — NIGHT', 12, 23);
  g.fillStyle = '#222'; g.font = '700 14px "WenQuanYi Zen Hei", sans-serif'; g.fillText('ロッカー割当 · 夜勤', 12, 54);
  g.font = '700 15px monospace';
  rosterLines().slice(3).forEach((l, i) => { g.fillStyle = l.includes('TANAKA') ? '#000' : '#333'; g.fillText(l, 22, 86 + i * 22); });
  g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1;
  for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(16, 92 + i * 22); g.lineTo(240, 92 + i * 22); g.stroke(); }
  // someone circled 17 in biro
  g.strokeStyle = 'rgba(30,50,160,.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(70, 81 + 4 * 22, 58, 12, -0.05, 0, PI * 2); g.stroke();
  const img = g.getImageData(0, 0, 256, 360), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const k = 0.8 + fx() * 0.2; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k * 0.96; }
  g.putImageData(img, 0, 0);
  return tex(c);
}

function letterTex(ch: string) { return plateTex(ch, 48, 48, '#d8d4c4', '#111', 34); }

export class Puzzles {
  // --- R1 safe
  safeOpen = false; safeT = 0;
  safeDoor = new THREE.Group();
  safePos = new THREE.Vector3(6.2, 0.95, -10.62);
  safeLed!: THREE.MeshBasicMaterial;
  // --- pump valves
  valves = [0, 0, 0];
  valveSpin: THREE.Object3D[] = [];
  valvePos: THREE.Vector3[] = [];
  needle = new THREE.Group();
  private needleAng = -135 * (PI / 180);
  private needleKick = 0;
  sumpDrained = false; waterT = 0;
  water!: THREE.Mesh;
  // --- locker 17
  lockerOpen = false; lockerT = 0;
  lockerDoor = new THREE.Group();
  padlock = new THREE.Group();
  padlockPos = new THREE.Vector3();
  // --- R1 clock face (the anomaly director can nudge it a minute)
  clockFace!: THREE.MeshStandardMaterial;
  private clockMaps: Record<number, THREE.Texture> = {};
  setClockMinute(min: number) {
    this.clockMaps[14] ??= this.clockFace.map!;
    this.clockFace.map = this.clockMaps[min] ??= clockTex(min);
    this.clockFace.needsUpdate = true;
  }

  // --- lift B floor indicator (progress = threat: it climbs as power comes back)
  liftFloor = '';
  private liftCanvas?: { g: CanvasRenderingContext2D; t: THREE.CanvasTexture };
  setLiftFloor(text: string) {
    if (!this.liftCanvas || text === this.liftFloor) return;
    this.liftFloor = text;
    const { g, t } = this.liftCanvas;
    g.fillStyle = '#060404'; g.fillRect(0, 0, 128, 64);
    if (text) {
      g.font = '700 44px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ff3a1a'; g.shadowColor = '#ff2a00'; g.shadowBlur = 10; g.fillText(text, 64, 34); g.shadowBlur = 0;
    }
    t.needsUpdate = true;
  }
  initLiftIndicator(root: THREE.Object3D) {
    const { c, g } = canvas(128, 64);
    const t = tex(c);
    this.liftCanvas = { g, t };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.18), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.6, 1.6, 1.6) }));
    m.position.set(-0.6, 2.6, -44.255); root.add(m);
    this.liftFloor = '-';
    this.setLiftFloor('');
  }

  // --- breaker levers
  levers: THREE.Object3D[] = [];
  leverOn = [false, false, false];
  leverLeds: THREE.MeshBasicMaterial[] = [];
  // --- clues
  uvMarks: UvMark[] = [];
  examines: Examine[] = [];

  pressure() { return this.valves.reduce((a, v, i) => a + v * VALVE_W[i], 0); }

  kickNeedle() { this.needleKick = 1; }

  update(dt: number, t: number) {
    const ease = (k: number) => k * k * (3 - 2 * k);
    if (this.safeOpen && this.safeT < 1) this.safeT = Math.min(1, this.safeT + dt * 0.8);
    this.safeDoor.rotation.y = -1.75 * ease(this.safeT);
    if (this.lockerOpen && this.lockerT < 1) this.lockerT = Math.min(1, this.lockerT + dt * 0.9);
    this.lockerDoor.rotation.y = -1.85 * ease(this.lockerT);
    this.padlock.visible = !this.lockerOpen;
    if (this.sumpDrained && this.waterT < 1) this.waterT = Math.min(1, this.waterT + dt * 0.17);
    this.water.position.y = 0.5 - 0.46 * ease(this.waterT);
    this.water.visible = this.waterT < 0.995;
    this.valveSpin.forEach((s, i) => { const target = this.valves[i] * (PI / 2) + (this.valves[i] === 0 ? 0 : 0); s.rotation.x += (target - s.rotation.x) * Math.min(1, dt * 6); });
    const p = this.sumpDrained ? 0.4 : this.pressure();
    const targetA = ((-135 + (Math.min(20.5, p) / 20) * 270) * PI) / 180;
    this.needleKick = Math.max(0, this.needleKick - dt * 0.8);
    const jitter = Math.sin(t * 31) * 0.012 + Math.sin(t * 7.3) * 0.01 + this.needleKick * Math.sin(t * 40) * 0.15;
    this.needleAng += (targetA - this.needleAng) * Math.min(1, dt * 2.5);
    this.needle.rotation.z = -(this.needleAng + jitter);
    this.levers.forEach((l, i) => { const target = this.leverOn[i] ? -0.75 : 0.75; l.rotation.z += (target - l.rotation.z) * Math.min(1, dt * 12); });
  }
}

export function buildPuzzles(L: Level): Puzzles {
  const P = new Puzzles();
  const dm = L.mats.darkMetal;
  const add = (m: THREE.Object3D) => { L.root.add(m); return m; };

  // ================================================================ R1: stopped wall clock + wall safe
  {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.24, 48), new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.35, emissive: new THREE.Color(0.08, 0.08, 0.07), emissiveMap: null }));
    P.clockFace = face.material as THREE.MeshStandardMaterial;
    face.rotation.y = PI; face.position.set(5.0, 2.2, -5.02); add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.02, 8, 48), L.mats.black);
    rim.rotation.y = PI; rim.position.set(5.0, 2.2, -5.03); add(rim);
    P.examines.push({ pos: new THREE.Vector3(5.0, 2.2, -5.05), radius: 2.6, label: 'exClock', msg: 'msgClock', clue: 'clock' });

    // safe carcass (hollow, so the fuse can sit inside)
    const x0 = 5.95, x1 = 6.45, y0 = 0.7, y1 = 1.15, zb = -11.0, zf = -10.66;
    L.box(dm, x0, x0 + 0.03, y0, y1, zf, zb);
    L.box(dm, x1 - 0.03, x1, y0, y1, zf, zb);
    L.box(dm, x0, x1, y1 - 0.03, y1, zf, zb);
    L.box(dm, x0, x1, y0, y0 + 0.03, zf, zb);
    L.box(L.mats.black, x0, x1, y0, y1, zb + 0.02, zb);
    L.box(dm, x0 - 0.02, x1 + 0.02, 0, y0, zf - 0.02, zb); // plinth
    L.colliders.push({ x0: x0 - 0.05, x1: x1 + 0.05, z0: zb, z1: zf + 0.06 });
    const doorMat = new THREE.MeshStandardMaterial({ map: safeFrontTex(), roughness: 0.45, metalness: 0.7, emissive: new THREE.Color(0.05, 0.05, 0.05) });
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.03), [dm, dm, dm, dm, doorMat, dm]);
    door.position.set(0.25, 0, 0.015);
    P.safeDoor.position.set(x0, (y0 + y1) / 2, zf);
    P.safeDoor.add(door); add(P.safeDoor);
    P.safeLed = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.1, 0.05) });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.008), P.safeLed); led.position.set(0.39, 0.15, 0.033); P.safeDoor.add(led);
    const fuse = L.makeFuse(6.2, y0 + 0.03, -10.84);
    fuse.userData.gate = () => P.safeT > 0.55;
    L.addPickup('fuse', fuse, 'fuse.safe');
  }

  // ================================================================ pump room: valve manifold, gauge, flooded sump
  {
    const xw = 8.2;
    const header = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 12), L.mats.metal);
    header.rotation.x = PI / 2; header.position.set(xw - 0.12, 1.15, -24.5); add(header);
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 10), L.mats.metal);
    riser.position.set(xw - 0.12, 1.5, -24.5); add(riser);
    for (const z of [-23.35, -25.65]) { const el = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 12), L.mats.metal); el.position.set(xw - 0.12, 0.575, z); add(el); }
    const colors = ['#c4241a', '#d8b21c', '#1f5fd0'];
    const labels = ['+1', '+2', '+4'];
    [-23.7, -24.5, -25.3].forEach((z, i) => {
      const col = new THREE.Color(colors[i]);
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.3, emissive: col.clone().multiplyScalar(0.12) });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 8), L.mats.metal);
      stem.rotation.z = PI / 2; stem.position.set(xw - 0.2, 1.15, z); add(stem);
      const spin = new THREE.Group(); spin.position.set(xw - 0.3, 1.15, z);
      const wheel = new THREE.Group(); wheel.rotation.y = PI / 2; spin.add(wheel);
      wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.017, 8, 28), mat));
      for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.018, 0.012), mat); sp.rotation.z = (k / 3) * PI; wheel.add(sp); }
      // a knob on the rim so the turn angle reads
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), mat); knob.position.set(0, 0.13, 0); wheel.add(knob);
      wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), L.mats.metal).rotateX(PI / 2));
      add(spin); P.valveSpin.push(spin);
      P.valvePos.push(new THREE.Vector3(xw - 0.3, 1.15, z));
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.11), new THREE.MeshStandardMaterial({ map: plateTex(labels[i] + ' BAR', 128, 70, colors[i], i === 1 ? '#111' : '#fff', 26), roughness: 0.7, emissive: new THREE.Color(0.06, 0.06, 0.06) }));
      plate.rotation.y = -PI / 2; plate.position.set(xw - 0.01, 0.82, z); add(plate);
    });
    // gauge
    const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.17, 40), new THREE.MeshStandardMaterial({ map: gaugeTex(), roughness: 0.3, emissive: new THREE.Color(0.1, 0.1, 0.09) }));
    gauge.rotation.y = -PI / 2; gauge.position.set(xw - 0.13, 1.92, -24.5); add(gauge);
    const grim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.02, 8, 40), L.mats.metal); grim.rotation.y = -PI / 2; grim.position.copy(gauge.position); add(grim);
    const nmat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const nd = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.14, 0.004), nmat); nd.position.y = 0.055; P.needle.add(nd);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 12), nmat); hub.rotation.x = PI / 2; P.needle.add(hub);
    P.needle.position.z = 0.006; gauge.add(P.needle);
    const tgt = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.13), new THREE.MeshStandardMaterial({ map: T.signTex(['13 BAR', 'SUMP DRAIN · 排水'], '#e8e4d8', '#141414', 512, 160), roughness: 0.8 }));
    tgt.rotation.y = -PI / 2; tgt.position.set(xw - 0.01, 2.3, -24.5); add(tgt);

    // sump basin with standing water; the fuse glows faintly at the bottom
    const bx0 = 4.3, bx1 = 6.3, bz0 = -27.65, bz1 = -26.35, h = 0.6, t = 0.08, c2 = L.mats.concrete2;
    L.box(c2, bx0, bx1, 0, h, bz1, bz1 - t);
    L.box(c2, bx0, bx1, 0, h, bz0 + t, bz0);
    L.box(c2, bx0, bx0 + t, 0, h, bz1, bz0);
    L.box(c2, bx1 - t, bx1, 0, h, bz1, bz0);
    L.box(L.mats.black, bx0, bx1, 0, 0.012, bz1, bz0);
    L.colliders.push({ x0: bx0, x1: bx1, z0: bz0, z1: bz1 });
    const grate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), dm); grate.rotation.x = -PI / 2; grate.position.set(4.75, 0.015, -27.2); add(grate);
    const wm = new THREE.MeshStandardMaterial({ color: 0x1a2c27, roughness: 0.03, metalness: 0.65, transparent: true, opacity: 0.86 });
    P.water = new THREE.Mesh(new THREE.PlaneGeometry(bx1 - bx0 - 2 * t, bz1 - bz0 - 2 * t), wm);
    P.water.rotation.x = -PI / 2; P.water.position.set((bx0 + bx1) / 2, 0.5, (bz0 + bz1) / 2); add(P.water);
    const fuse = L.makeFuse(5.5, 0.012, -27.0);
    fuse.userData.gate = () => P.waterT > 0.8; fuse.userData.reach = 2.2;
    L.addPickup('fuse', fuse, 'fuse.sump');
    for (let i = 0; i < 9; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + L.rnd() * 0.05, 0), L.mats.concrete2);
      r.position.set(bx0 + 0.2 + L.rnd() * 1.6, 0.03, bz0 + 0.2 + L.rnd() * 0.9); add(r);
    }
  }

  // ================================================================ locker room: roster, number plates, locker 17
  {
    const roster = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.59), new THREE.MeshStandardMaterial({ map: rosterTex(), roughness: 0.85, emissive: new THREE.Color(0.06, 0.06, 0.05) }));
    roster.rotation.y = PI / 2; roster.position.set(8.015, 1.55, -44.1); add(roster);
    L.notes.push({ mesh: roster, lines: rosterLines(), clue: 'roster' });
    for (let i = 0; i < 12; i++) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.095), new THREE.MeshStandardMaterial({ map: plateTex(String(13 + i)), roughness: 0.7 }));
      plate.position.set(9.0 + i * 0.49, 1.38, -45.488); if (i !== 4) add(plate);
      else { plate.position.set(0.225, 1.38, 0.003); P.lockerDoor.add(plate); }
    }
    const lx = 9.0 + 4 * 0.49, lz = -45.75;
    const side = new THREE.MeshStandardMaterial({ color: 0x4a5450, roughness: 0.55, metalness: 0.6 });
    const inner = new THREE.MeshStandardMaterial({ color: 0x1a1d1c, roughness: 0.8, metalness: 0.4 });
    const g = new THREE.Group(); g.position.set(lx, 0, lz); add(g);
    const part = (w: number, hh: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const p = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); p.position.set(x, y, z); g.add(p); };
    part(0.45, 1.85, 0.02, 0, 0.925, -0.24, side);
    part(0.02, 1.85, 0.5, -0.215, 0.925, 0, side);
    part(0.02, 1.85, 0.5, 0.215, 0.925, 0, side);
    part(0.45, 0.02, 0.5, 0, 1.84, 0, side);
    part(0.45, 0.02, 0.5, 0, 0.01, 0, side);
    part(0.41, 1.8, 0.005, 0, 0.925, -0.228, inner);
    part(0.41, 0.015, 0.44, 0, 1.2, -0.01, side); // shelf
    part(0.008, 0.008, 0.4, 0, 1.62, 0.0, L.mats.metal); // hanger rail
    // an old jacket on the rail
    const jacket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.3), new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.95 }));
    jacket.position.set(0, 1.42, 0); jacket.rotation.y = 0.2; g.add(jacket);
    const front = new THREE.MeshStandardMaterial({ map: T.lockerTex(81), roughness: 0.5, metalness: 0.6 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.85, 0.02), [side, side, side, side, front, inner]);
    door.position.set(0.225, 0.925, -0.01);
    P.lockerDoor.position.set(lx - 0.225, 0, lz + 0.25);
    P.lockerDoor.add(door); add(P.lockerDoor);
    // 3-dial combination padlock through the hasp
    const brass = new THREE.MeshStandardMaterial({ color: 0x8a6a2a, roughness: 0.35, metalness: 0.9 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.025), brass); P.padlock.add(body);
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 16, PI), L.mats.metal); shackle.position.y = 0.03; P.padlock.add(shackle);
    for (let k = 0; k < 3; k++) { const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 10), L.mats.black); dial.rotation.z = PI / 2; dial.position.set(0, -0.012 + k * 0.012, 0.014); P.padlock.add(dial); }
    P.padlock.position.set(0.41, 1.02, 0.03); P.lockerDoor.add(P.padlock);
    P.padlockPos.set(lx + 0.185, 1.02, lz + 0.28);
    const card = L.makeKeycard(lx, 1.21, lz - 0.02);
    card.userData.gate = () => P.lockerT > 0.5;
    L.addPickup('keycard', card, 'keycard.locker17');
  }

  // ================================================================ breaker restart levers (corridor A panel)
  {
    const bx = L.breakerPos;
    ['A', 'B', 'C'].forEach((ch, i) => {
      const z = bx.z - 0.16 + i * 0.16;
      L.box(L.mats.black, 1.955, 1.985, bx.y + 0.0, bx.y + 0.08, z + 0.03, z - 0.03);
      const piv = new THREE.Group(); piv.position.set(1.95, bx.y + 0.04, z);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.018), new THREE.MeshStandardMaterial({ color: 0xb8241a, roughness: 0.5 }));
      handle.position.x = -0.045; piv.add(handle);
      piv.rotation.z = 0.75; add(piv); P.levers.push(piv);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.045), new THREE.MeshStandardMaterial({ map: letterTex(ch), roughness: 0.7, emissive: new THREE.Color(0.08, 0.08, 0.08) }));
      lab.rotation.y = -PI / 2; lab.position.set(1.98, bx.y + 0.12, z); add(lab);
      const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.02, 0.01) });
      const lm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.012), led); lm.position.set(1.98, bx.y - 0.03, z); add(lm);
      P.leverLeds.push(led);
      // function plate under each lever: the restart procedure is written in terms of these
      const fn = ['MAIN', 'LIFT/LTG', 'PUMP 07'][i];
      const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.034), new THREE.MeshStandardMaterial({ map: plateTex(fn, 168, 48, '#d8d4c4', '#111', 26), roughness: 0.7, emissive: new THREE.Color(0.06, 0.06, 0.06) }));
      fp.rotation.y = -PI / 2; fp.position.set(1.98, bx.y - 0.075, z); add(fp);
    });
  }

  // ================================================================ maintenance-ink (UV) markings
  const mark = (lines: { t: string; s: number }[], w: number, h: number, pos: [number, number, number], rotY: number, clue: ClueId | null, msg: UvMark['msg'], extra?: (g: CanvasRenderingContext2D) => void) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), uvMaterial(inkTex(lines, 512, Math.round(512 * (h / w)), extra)));
    m.position.set(...pos); m.rotation.y = rotY; m.renderOrder = 5; add(m);
    P.uvMarks.push({ mesh: m, clue, msg, seen: false });
  };
  const arrow = (g: CanvasRenderingContext2D, x: number, y: number, len: number) => {
    g.lineWidth = 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y); g.lineTo(x + len - 24, y - 20); g.moveTo(x + len, y); g.lineTo(x + len - 24, y + 20); g.stroke();
  };
  // storage, above the shelf where the lamp sits: teaches the mechanic
  mark([{ t: 'K.T.', s: 70 }, { t: 'LOCKER 17', s: 92 }], 1.3, 0.62, [27.5, 2.78, -32.015], PI, 'uv17', 'uvFound17', (g) => arrow(g, 330, 70, 130));
  // locker room, end wall of the aisle between the rows
  mark([{ t: '17', s: 120 }, { t: '4 · 0 · 9', s: 110 }, { t: '— K.T.', s: 50 }], 1.1, 0.95, [8.015, 1.45, -48.5], PI / 2, 'uv409', 'uvFound409');
  // above the breaker in the west wing
  mark([{ t: 'RESET', s: 60 }, { t: 'C → A → B', s: 104 }], 0.95, 0.5, [2.188, 2.22, -15.6], -PI / 2, 'uvCab', 'uvFoundCab');
  // decoys / story
  mark([{ t: 'THE LIFT', s: 90 }, { t: 'IS NOT EMPTY', s: 90 }], 1.4, 0.6, [-2.188, 1.7, -40.2], PI / 2, null, 'uvFoundOther');
  mark([{ t: '01/19 — 02:14', s: 70 }, { t: 'IT CAME UP AGAIN', s: 70 }], 1.2, 0.45, [6.6, 2.55, -5.015], PI, null, 'uvFoundOther');
  mark([{ t: 'DON\'T WAIT FOR', s: 66 }, { t: 'THE DOORS TO CLOSE', s: 66 }], 1.3, 0.42, [-0.6, 1.7, -47.18], 0, null, 'uvFoundOther');

  // ================================================================ painted storage code in B2 (examinable)
  P.examines.push({ pos: new THREE.Vector3(47.6, -3.6 + 1.7, -47.9), radius: 4.0, label: 'exPaint', msg: 'msgPaint', clue: 'stor' });

  L.extraUpdates.push((dt) => P.update(dt, performance.now() / 1000));
  P.initLiftIndicator(L.root);
  return P;
}
