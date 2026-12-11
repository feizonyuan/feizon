// Gameplay content: the keypad-locked storage door (code painted in B2), six cassette tapes,
// the UV lamp, and their props. Puzzle props live in puzzles.ts.
import * as THREE from 'three/webgpu';
import type { Level } from './corridorBuilder';
import { setPortal } from './nav';

const PI = Math.PI;
export const STORAGE_CODE = '0719';
const Y = -3.6;

function tapeTex(n: number) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 80;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b1b1d'; g.fillRect(0, 0, 128, 80);
  g.fillStyle = '#e8e2cf'; g.fillRect(8, 8, 112, 40);
  g.fillStyle = '#c42b20'; g.fillRect(8, 8, 112, 8);
  g.fillStyle = '#202020'; g.font = '700 16px monospace'; g.fillText(`T-${n}  KT`, 14, 38);
  g.fillStyle = '#0c0c0c'; g.beginPath(); g.arc(40, 62, 9, 0, PI * 2); g.arc(88, 62, 9, 0, PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeTape(L: Level, n: number, x: number, y: number, z: number, rot = 0) {
  const side = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.5 });
  const top = new THREE.MeshStandardMaterial({ map: tapeTex(n), roughness: 0.5, emissive: new THREE.Color(0.18, 0.12, 0.08) });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.016, 0.064), [side, side, top, side, side, side]);
  m.position.set(x, y + 0.008, z); m.rotation.y = rot;
  m.userData.tape = n - 1;
  L.root.add(m);
  return m;
}

export function makeUvLamp(L: Level, x: number, y: number, z: number) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.17, 14), new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.4, metalness: 0.6 }));
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.026, 0.05, 14), new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.3, metalness: 0.8 }));
  head.position.y = 0.105;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.4, 3.6) }));
  lens.rotation.x = -PI / 2; lens.position.y = 0.131;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0235, 0.0235, 0.02, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.3, 2.4) }));
  band.position.y = -0.03;
  g.add(body, head, lens, band);
  g.rotation.z = PI / 2; g.rotation.y = 0.3;
  g.position.set(x, y + 0.035, z);
  L.root.add(g);
  return g;
}

function sprayTex(lines: { text: string; size: number; color: string; y: number }[], w = 512, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, w, h);
  for (const l of lines) {
    g.font = `900 ${l.size}px "Arial Black", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = l.color; g.shadowColor = l.color; g.shadowBlur = 6; g.globalAlpha = 0.85;
    g.fillText(l.text, w / 2, l.y);
    // drips
    g.shadowBlur = 0;
    for (let i = 0; i < 14; i++) {
      const x = w / 2 + (Math.random() - 0.5) * l.size * l.text.length * 0.5;
      g.fillRect(x, l.y + l.size * 0.3, 3, 6 + Math.random() * l.size * 0.6);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildContent(L: Level) {
  const dm = L.mats.darkMetal;

  // ================================================================ storage door + keypad
  {
    const doorMat = new THREE.MeshStandardMaterial({ map: L.tex.darkMetal, color: 0x7a7f86, roughness: 0.4, metalness: 0.85 });
    const door = L.box(doorMat, 26.5, 28.5, 0, 2.38, -38.22, -38.38);
    L.storDoor = door;
    L.storCollider = { x0: 26.5, x1: 28.5, z0: -38.5, z1: -38.1, enabled: true, tag: 'door' };
    L.colliders.push(L.storCollider); L.wallColliders.push(L.storCollider); L.occluders.push(L.storCollider);
    // hazard stencil on the door
    const st = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), new THREE.MeshStandardMaterial({ map: sprayTex([{ text: 'NO ENTRY', size: 70, color: '#d8b21c', y: 90 }, { text: '立入禁止', size: 60, color: '#d8b21c', y: 180 }]), transparent: true, roughness: 0.8 }));
    st.rotation.y = PI; st.position.set(27.5, 1.45, -38.39); door.add(st);
    // keypad
    L.box(L.mats.black, 28.92, 29.18, 1.18, 1.52, -38.5, -38.56);
    const padTex = (() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 96;
      const g = c.getContext('2d')!;
      g.fillStyle = '#16181a'; g.fillRect(0, 0, 64, 96);
      g.fillStyle = '#2a5a3a'; g.fillRect(6, 6, 52, 16);
      g.fillStyle = '#c8ccd0'; g.font = '700 11px monospace'; g.textAlign = 'center';
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
      keys.forEach((k, i) => { const x = 14 + (i % 3) * 18, y = 34 + Math.floor(i / 3) * 16; g.fillStyle = '#3a3e42'; g.fillRect(x - 7, y - 7, 14, 13); g.fillStyle = '#d8dce0'; g.fillText(k, x, y + 3); });
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.31), new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.6, emissive: new THREE.Color(0.5, 0.7, 0.6), emissiveMap: padTex }));
    pad.rotation.y = PI; pad.position.set(29.05, 1.35, -38.565); L.root.add(pad);
    L.storLed = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.1, 0.05) });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.015, 0.01), L.storLed);
    led.position.set(29.05, 1.53, -38.57); L.root.add(led);
    // note taped beside the door
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.27), new THREE.MeshStandardMaterial({ color: 0xd9d4c2, roughness: 0.9 }));
    note.rotation.set(0, PI, 0.06); note.position.set(25.9, 1.45, -38.52); L.root.add(note);
    L.notes.push({ mesh: note, clue: 'storHint', lines: ['STORAGE — CODE CHANGED', '', 'Someone keeps taking the', 'batteries. New code is on', 'the wall downstairs,', 'boiler room.', '', 'Stop writing it on the door.', '— MAINT. / B2'] });
    setPortal('STOR', false);
    L.extraUpdates.push((dt) => {
      if (L.storOpening && L.storOpen < 1) {
        L.storOpen = Math.min(1, L.storOpen + dt * 0.7);
        door.position.x = L.storOpen * 1.95;
        if (L.storOpen > 0.6) L.storCollider.enabled = false;
      }
    });
  }

  // ================================================================ code painted in the boiler room
  {
    const paint = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({
      map: sprayTex([{ text: STORAGE_CODE.split('').join(' '), size: 120, color: '#c4241a', y: 100 }, { text: '倉庫 STOR.', size: 46, color: '#c4241a', y: 205 }]),
      transparent: true, roughness: 0.85, depthWrite: false,
    }));
    paint.position.set(47.6, Y + 1.7, -47.96); L.root.add(paint);
  }

  // ================================================================ tapes
  const tapes: [number, number, number, number][] = [
    [7.55, 0, -10.45, 0.4], // room 1, under the far corner
    [3.15, 0, -27.55, -0.6], // pump room, by the door
    [-1.75, 0, -43.1, 0.2], // junction, under the shelves
    [10.5, 0.47, -44.15, 0.3], // locker room bench
    [28.2, 0.93, -32.35, -0.2], // storage shelf (keypad)
    [55.4, Y + 0.855, -47.25, 0.6], // boiler room workbench
  ];
  tapes.forEach(([x, y, z, r], i) => L.addPickup('tape', makeTape(L, i + 1, x, y, z, r), `tape.${i + 1}`));

  // ================================================================ UV lamp (storage shelf)
  L.addPickup('uv', makeUvLamp(L, 27.6, 1.53, -32.35), 'uv.lamp');
  void dm;
}
