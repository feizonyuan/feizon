// L1 dispatch room (plan §3, new build). Where the dispatcher's voice is supposed to come from;
// the truth is that nobody is here: the channel is open, the headset hangs on its hook.
// Holds: the dispatch console (P8 timeline, timeline.ts; its wall clock still runs) (P8 timeline later), the whiteboard (wiped; P7 replay shows what was on it),
// tape 7 (the 2019 call archive: where "again" comes from) and a charging dock (battery safety valve).
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import type { Level } from './corridorBuilder';
import { L1_Y } from './nav';
import { fixture, sign } from './expansion';
import { makeTape } from './content';
import { tr } from './i18n';

const PI = Math.PI;
const Y = L1_Y, TOP = L1_Y + 3.6;
export const DOCK = { x: 8.75, y: Y + 1.15, z: -30.93 };

export function buildDispatch(L: Level) {
  const c2 = L.mats.concrete2, dm = L.mats.darkMetal;
  // shell (the east wall with the doorway is part of the L1 corridor, upper.ts)
  L.wall(c2, 2.6, 3, -31.4, -23, Y, TOP);
  L.wall(c2, 2.6, 9.6, -31.4, -31, Y, TOP);
  L.wall(c2, 2.6, 9.6, -23.4, -23, Y, TOP);
  L.wall(c2, 9.2, 9.6, -31, -29.0, Y, TOP);
  L.wall(c2, 9.2, 9.6, -25.4, -23.4, Y, TOP);
  {
    const floorMat = new THREE.MeshStandardMaterial({ map: L.tex.floorDetail, color: 0x5e5a52, roughness: 0.85, metalness: 0 });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 7.6), floorMat);
    fl.rotation.x = -PI / 2; fl.position.set(6.1, Y, -27.2); fl.receiveShadow = true; L.root.add(fl);
    L.box(c2, 3, 9.2, Y - 0.4, Y - 0.01, -31, -23.4);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 7.6), L.mats.ceiling);
    ceil.rotation.x = PI / 2; ceil.position.set(6.1, TOP, -27.2); L.root.add(ceil);
  }
  // door, left ajar into the room
  {
    const doorMat = new THREE.MeshStandardMaterial({ map: L.tex.darkMetal, color: 0x5a6470, roughness: 0.45, metalness: 0.7 });
    const door = new THREE.Group(); door.position.set(9.2, Y, -27.8); door.rotation.y = 1.25; L.root.add(door);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.18, 1.18), doorMat); leaf.position.set(0, 1.09, 0.59); door.add(leaf);
  }
  sign(L, ['指令室', 'DISPATCH'], 0.5, 0.22, 9.66, Y + 2.42, -27.2, PI / 2, '#2a3a50', '#f0ecdf');

  // ---------------------------------------------------------------- dispatch console (west wall)
  const desk = new THREE.MeshStandardMaterial({ color: 0x3a3c3e, roughness: 0.6, metalness: 0.4 });
  L.box(desk, 3.0, 4.15, Y + 0.72, Y + 0.78, -30.2, -24.4, { collide: true });
  L.box(dm, 3.0, 4.1, Y, Y + 0.72, -30.2, -30.0); L.box(dm, 3.0, 4.1, Y, Y + 0.72, -24.6, -24.4);
  L.box(dm, 3.0, 3.1, Y + 0.78, Y + 1.3, -30.2, -24.4); // backboard
  const screens: THREE.MeshBasicMaterial[] = [];
  for (const z of [-28.9, -27.3, -25.7]) {
    L.box(L.mats.black, 3.15, 3.6, Y + 0.78, Y + 1.25, z - 0.32, z + 0.32);
    const m = new THREE.MeshBasicMaterial({ map: channelTex(), color: new THREE.Color(1.2, 1.2, 1.2) });
    screens.push(m);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.34), m);
    s.rotation.y = PI / 2; s.position.set(3.61, Y + 1.02, z); L.root.add(s);
  }
  // microphone, headset on its hook, logbook
  {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.03, 14), dm); base.position.set(3.8, Y + 0.795, -27.3); L.root.add(base);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 6), dm); neck.position.set(3.83, Y + 0.95, -27.3); neck.rotation.z = 0.35; L.root.add(neck);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.08, 10), L.mats.black); head.position.set(3.9, Y + 1.1, -27.3); head.rotation.z = 1.2; L.root.add(head);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 16, PI), L.mats.black);
    hook.position.set(3.11, Y + 1.12, -24.9); hook.rotation.y = PI / 2; L.root.add(hook);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.008, 6, 16, PI), dm); band.position.set(3.16, Y + 1.12, -24.9); band.rotation.y = PI / 2; L.root.add(band);
    L.box(new THREE.MeshStandardMaterial({ color: 0x2a3a5a, roughness: 0.8 }), 3.7, 4.0, Y + 0.78, Y + 0.81, -29.7, -29.3);
  }
  // the chair, pushed back as if someone just stood up
  {
    const ch = new THREE.Group(); ch.position.set(4.9, Y, -27.0); ch.rotation.y = 0.5; L.root.add(ch);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.46), L.mats.black); seat.position.y = 0.48; ch.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.44), L.mats.black); back.position.set(0.22, 0.8, 0); ch.add(back);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8), dm); post.position.y = 0.23; ch.add(post);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 5), dm); foot.position.y = 0.03; ch.add(foot);
  }
  const tape = makeTape(L, 7, 3.75, Y + 0.78, -26.2, 0.3);
  L.addPickup('tape', tape, 'tape.7');

  // ---------------------------------------------------------------- whiteboard (north wall), wiped
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.2), new THREE.MeshStandardMaterial({ map: wipedBoardTex(), roughness: 0.35, metalness: 0.05 }));
  board.rotation.y = PI; board.position.set(6.4, Y + 1.55, -23.42); L.root.add(board);
  L.box(dm, 4.76, 8.04, Y + 0.92, Y + 0.95, -23.42, -23.5); // marker tray
  L.box(dm, 4.76, 8.04, Y + 2.15, Y + 2.18, -23.4, -23.44);

  // ---------------------------------------------------------------- wall: clock (running), site plan, filing
  {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.17, 28), new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.4 }));
    face.rotation.y = PI / 2; face.position.set(3.02, Y + 2.55, -27.3); L.root.add(face);
  }
  sign(L, ['構内図  SITE PLAN', '1F 管理 · B 1 · B 2', '（B 3 — 封鎖）'], 1.1, 0.6, 5.6, Y + 1.6, -30.98, 0, '#d8d2c0', '#202020');
  L.box(dm, 7.6, 8.4, Y, Y + 1.32, -30.98, -30.4, { collide: true });

  // ---------------------------------------------------------------- charging dock (south wall)
  L.box(L.mats.black, DOCK.x - 0.16, DOCK.x + 0.16, DOCK.y - 0.14, DOCK.y + 0.14, -31.0, -30.9);
  L.box(dm, DOCK.x - 0.1, DOCK.x + 0.1, DOCK.y - 0.12, DOCK.y - 0.04, -30.9, -30.8);
  const dockLed = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 2.5, 0.3) });
  dockLed.userData.dynamic = true;
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.01), dockLed); led.position.set(DOCK.x + 0.1, DOCK.y + 0.09, -30.895); L.root.add(led);
  sign(L, ['充電  CHARGE'], 0.3, 0.1, DOCK.x, DOCK.y + 0.24, -30.89, 0, '#1f3a2a', '#cfe8d0');

  // ---------------------------------------------------------------- lights: fluorescent + the console glow
  fixture(L, 6.1, TOP - 0.05, -27.2, '#e8eeff', 12, 'buzz');
  {
    const l = new THREE.PointLight('#8ad0ff', 3, 4, 2); l.position.set(3.9, Y + 1.2, -27.3);
    L.addLight(l, 'steady');
  }
  return { board, screens, dockLed };
}

function channelTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 176;
  const x = c.getContext('2d')!;
  x.fillStyle = '#04120c'; x.fillRect(0, 0, 256, 176);
  x.fillStyle = '#5effa8'; x.font = '700 20px monospace';
  x.fillText('CH 1  BLOCK 14', 14, 34);
  x.fillText('UNIT 4417', 14, 66);
  x.fillStyle = '#ff5a3a'; x.fillText('● OPEN', 14, 98);
  x.fillStyle = '#2f8a5a'; for (let i = 0; i < 18; i++) x.fillRect(14 + i * 12, 150 - (i * 37 % 23), 8, 6 + (i * 37 % 23));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function wipedBoardTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const x = c.getContext('2d')!;
  x.fillStyle = '#e6e8e4'; x.fillRect(0, 0, 512, 192);
  // ghost smears where something was wiped off; unreadable on purpose
  x.globalAlpha = 0.07; x.fillStyle = '#304060';
  for (let i = 0; i < 26; i++) { x.beginPath(); x.ellipse(40 + (i * 53) % 440, 40 + (i * 29) % 110, 40, 9, 0.12, 0, PI * 2); x.fill(); }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function clockTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#ece6d6'; x.beginPath(); x.arc(64, 64, 62, 0, PI * 2); x.fill();
  x.strokeStyle = '#202020'; x.lineWidth = 3;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; x.beginPath(); x.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50); x.lineTo(64 + Math.sin(a) * 58, 64 - Math.cos(a) * 58); x.stroke(); }
  // no hands: this clock is on the L1 circuit and still running (hands are meshes, timeline.ts)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Dock and first-entry beat (called with the interactables). */
export function wireDispatch(g: Game, parts: ReturnType<typeof buildDispatch>) {
  let cool = 0;
  g.level.extraUpdates.push((dt) => {
    cool = Math.max(0, cool - dt);
    parts.dockLed.color.setRGB(cool > 0 ? 3 : 0.1, cool > 0 ? 1.2 : 2.5, 0.1);
    if (!g.flags.dispSeen && g.state === 'play' && g.zoneHere().id === 'DISP') {
      g.flags.dispSeen = true;
      g.hud.message(tr('dispEmpty'), 4);
    }
  });
  g.interactables.push({
    pos: new THREE.Vector3(DOCK.x, DOCK.y, DOCK.z + 0.1), radius: 1.5,
    label: () => (cool > 0 ? null : tr('dock')),
    action: () => {
      cool = 8;
      g.battery = 100;
      g.audio.click(1.2); g.sched.after(0.3, () => g.audio.pickup());
      g.hud.message(tr('docked'), 2.5);
    },
  });
}
