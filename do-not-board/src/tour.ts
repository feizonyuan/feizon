// Auto patrol (C) and frozen reference shots (?shot=N).
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { EYE } from './bodycamRig';
import { BASEMENT_Y, L1_Y, ROOF_Y } from './nav';
import { postUniforms } from './postProcessing';
import { groundY } from './nav';
import { tr } from './i18n';

export const SHOTS: { pos: [number, number, number]; yaw: number; pitch: number; label: string }[] = [
  { pos: [0, EYE, -1.5], yaw: 0, pitch: -0.02, label: 'BC-06 · WEST WING' },
  { pos: [1.0, EYE, -7.2], yaw: -Math.PI / 2, pitch: 0.04, label: 'BC-06 · ROOM 1' },
  { pos: [-0.9, EYE, -11.0], yaw: -0.72, pitch: 0.06, label: 'BC-06 · SECTION B' },
  { pos: [-1.1, EYE, -13.6], yaw: 1.2, pitch: 0.1, label: 'BC-06 · WINDOW BAY 4' },
  { pos: [-0.85, EYE, -18.5], yaw: -Math.PI / 2, pitch: -0.06, label: 'BC-06 · VENDING' },
  { pos: [0.2, EYE, -20.6], yaw: -1.12, pitch: 0.05, label: 'BC-06 · PUMP ROOM 07' },
  { pos: [0.6, EYE, -40.5], yaw: -Math.PI / 2, pitch: 0.0, label: 'BC-06 · EAST WING' },
  { pos: [11, EYE, -43.3], yaw: -0.25, pitch: -0.08, label: 'BC-06 · LOCKER ROOM' },
  { pos: [17, EYE, -37.2], yaw: Math.PI, pitch: -0.08, label: 'BC-06 · SECURITY' },
  { pos: [45.2, BASEMENT_Y + EYE, -40.5], yaw: -Math.PI / 2 + 0.35, pitch: 0.08, label: 'BC-06 · BOILER ROOM B2' },
  { pos: [-1.6, EYE, -17.5], yaw: Math.PI / 2, pitch: 0.18, label: 'BC-06 · WINDOW BAY 5' },
  { pos: [23.85, EYE, -40.4], yaw: 0.0, pitch: 0.06, label: 'BC-06 · EAST WING — SOUTH' },
  // puzzle close-ups (screenshots / tour)
  { pos: [5.6, EYE, -8.9], yaw: 0.12, pitch: -0.22, label: 'BC-06 · ROOM 1 — SAFE' },
  { pos: [5.0, EYE, -7.4], yaw: Math.PI, pitch: 0.3, label: 'BC-06 · ROOM 1 — CLOCK' },
  { pos: [6.95, EYE, -24.5], yaw: -Math.PI / 2, pitch: 0.05, label: 'BC-06 · PUMP 07 — VALVES' },
  { pos: [3.6, EYE, -25.9], yaw: -1.04, pitch: -0.62, label: 'BC-06 · PUMP 07 — SUMP' },
  { pos: [11.0, EYE, -43.7], yaw: 0, pitch: -0.12, label: 'BC-06 · LOCKER 17' },
  { pos: [0.3, EYE, -15.6], yaw: -Math.PI / 2, pitch: 0.22, label: 'BC-06 · BREAKER' },
  { pos: [11.0, EYE, -48.5], yaw: Math.PI / 2, pitch: 0.0, label: 'BC-06 · LOCKER ROOM — AISLE' },
  { pos: [-0.7, EYE, -45.9], yaw: -Math.PI / 2, pitch: -0.12, label: 'BC-06 · LIFT B — CAR PANEL' },
  { pos: [16.0, 1.52, -32.95], yaw: Math.PI, pitch: 0, label: 'BC-06 · SECURITY — MONITORS 02:14' },
  { pos: [14.6, EYE, -44.2], yaw: 0.42, pitch: -0.3, label: 'BC-06 · LOCKERS — LOCKER 23' },
  { pos: [17.4, EYE, -36.9], yaw: -Math.PI / 2, pitch: -0.05, label: 'BC-06 · SECURITY — FIRE DOOR' },
  { pos: [22, EYE, -37.7], yaw: Math.PI, pitch: 0.32, label: 'BC-06 · FIRE STAIR' },
  { pos: [22, L1_Y + EYE, -29.9], yaw: Math.PI + 0.35, pitch: -0.08, label: 'BC-06 · L1 STAIR HALL' },
  { pos: [17.4, L1_Y + EYE, -27.2], yaw: Math.PI / 2, pitch: -0.04, label: 'BC-06 · L1 CORRIDOR' },
  { pos: [8.6, L1_Y + EYE, -29.8], yaw: 2.04, pitch: -0.14, label: 'BC-06 · DISPATCH — CONSOLE' },
  { pos: [7.6, L1_Y + EYE, -28.6], yaw: 2.91, pitch: -0.02, label: 'BC-06 · DISPATCH — WHITEBOARD' },
  { pos: [5.4, L1_Y + EYE, -27.9], yaw: Math.PI / 2 - 0.2, pitch: 0.12, label: 'BC-06 · DISPATCH — CLOCK & DESK' },
  { pos: [7.0, EYE, -23.9], yaw: -1.25, pitch: -0.3, label: 'BC-06 · PUMP 07 — CONTROLLER' },
  { pos: [27.2, L1_Y + EYE, -29.2], yaw: -Math.PI / 2, pitch: 0.42, label: 'BC-06 · ROOF STAIR' },
  { pos: [33.0, ROOF_Y + EYE, -25.0], yaw: Math.PI / 2 + 0.3, pitch: -0.05, label: 'BC-06 · ROOF' },
  { pos: [31.5, ROOF_Y + EYE, -22.0], yaw: -Math.PI / 2 - 0.35, pitch: -0.12, label: 'BC-06 · ROOF — FIRE ESCAPE' },
  { pos: [-0.55, EYE, -46.0], yaw: Math.PI / 2, pitch: -0.04, label: 'BC-06 · LIFT B — INSPECTION PLATE' },
  { pos: [-0.3, EYE, -39.5], yaw: 0.05, pitch: 0.12, label: 'BC-06 · LIFT B — SEALED' },
];

export function toggleTour(g: Game) {
  if (g.state === 'tour') {
    g.state = 'play';
    g.rig.override = null;
    g.rig.enabled = true;
    g.rig.ground = groundY(g.rig.pos.x, g.rig.pos.z);
    g.hud.message(tr('manual'), 1.5);
  } else {
    g.state = 'tour';
    g.rig.enabled = false;
    g.tourIdx = 0; g.tourT = 0;
    g.tourFrom = { pos: g.rig.camera.position.clone(), yaw: g.rig.yaw, pitch: g.rig.pitch };
    g.hud.message(tr('autoPatrol'), 2.5);
  }
}

export function freezeShot(g: Game, i: number) {
  g.frozenShot = i;
  const s = SHOTS[i];
  g.rig.override = { pos: new THREE.Vector3(...s.pos), yaw: s.yaw, pitch: s.pitch };
  g.rig.pos.set(s.pos[0], 0, s.pos[2]);
  g.hud.setCamLabel(s.label);
}

export function updateTour(g: Game, dt: number) {
  const shot = SHOTS[g.tourIdx];
  const from = g.tourFrom!;
  g.tourT += dt;
  const to = new THREE.Vector3(...shot.pos);
  const cut = from.pos.distanceTo(to) > 14; // hard cut between distant areas
  const moveT = cut ? 0.01 : 3.2, holdT = 3.0;
  const k = Math.min(1, g.tourT / moveT);
  const e = k * k * (3 - 2 * k);
  const pos = from.pos.clone().lerp(to, e);
  pos.y += Math.sin(g.tourT * 7) * 0.012 * (1 - Math.abs(2 * e - 1));
  let dy = shot.yaw - from.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  g.rig.override = { pos, yaw: from.yaw + dy * e, pitch: from.pitch + (shot.pitch - from.pitch) * e };
  if (cut && g.tourT < 0.25) postUniforms.staticAmt.value = 0.6; else if (g.state === 'tour') postUniforms.staticAmt.value = 0;
  if (k >= 1) g.hud.setCamLabel(shot.label);
  if (g.tourT > moveT + holdT) {
    g.tourFrom = { pos: to, yaw: shot.yaw, pitch: shot.pitch };
    g.tourIdx = (g.tourIdx + 1) % SHOTS.length;
    g.tourT = 0;
    g.rig.yaw = g.rig.targetYaw = shot.yaw; g.rig.pitch = g.rig.targetPitch = shot.pitch;
    g.rig.pos.set(to.x, 0, to.z);
  }
}
