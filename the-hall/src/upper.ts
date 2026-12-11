// L1 admin floor, skeleton (plan §3: stair hall + L1 corridor; the dispatch room comes next).
//
// Route: security office -> fire door (east wall) -> fire stair (one straight flight north) -> L1 stair hall
// -> L1 corridor -> dispatch room (dispatch.ts) at its west end. L1 sits over the void north of security, so nothing
// on L0 is underneath a room that can be seen from below.
//
// The fire door's card reader is on the building's access-control circuit: dark until full power is
// back, then the keycard opens it. From the stair side the push bar always opens it (one-way shortcut).
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import type { Level, AABB } from './corridorBuilder';
import { FIRE, L1_Y, PORTALS, setPortal } from './nav';
import { fixture, sign } from './expansion';
import { tr } from './i18n';

const PI = Math.PI;
const Y = L1_Y, TOP = L1_Y + 3.6;
/** Fire door in the security office's east wall (hinge at z1, swings into the stair and lies against its south wall). */
export const FIRE_DOOR = { x: 20.2, z0: -36.6, z1: -37.8 };

export function buildUpper(L: Level) {
  const c2 = L.mats.concrete2, c = L.mats.concrete, dm = L.mats.darkMetal;
  const solid = { collide: true, wall: true, occlude: true };

  // ================================================================ fire stair core
  // L0 parts of these walls already exist (security east wall, storage west wall, corridor B north wall)
  L.box(c2, 20, FIRE.x0, 3.6, TOP, FIRE.z0, -31.6, solid);
  L.wall(c2, 20, FIRE.x0, -31.6, FIRE.z1, 0, TOP);
  L.box(c2, FIRE.x1, 24, 3.6, TOP, FIRE.z0, -32, solid);
  L.wall(c2, FIRE.x1, 24, -32, FIRE.z1, 0, TOP);
  L.box(c2, 20, 24, 3.6, TOP, -38.5, FIRE.z0, solid);
  const steps = 24, run = (FIRE.z1 - FIRE.rampZ0) / steps;
  const nose = new THREE.MeshStandardMaterial({ color: 0x8a7a2a, metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < steps; i++) {
    const top = ((i + 1) / steps) * Y, z = FIRE.rampZ0 + i * run;
    L.box(c, FIRE.x0, FIRE.x1, 0, top, z, z + run);
    L.box(nose, FIRE.x0 + 0.05, FIRE.x1 - 0.05, top, top + 0.012, z, z + 0.04);
  }
  {
    const len = Math.hypot(FIRE.z1 - FIRE.rampZ0, Y);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 8), dm);
    rail.position.set(FIRE.x1 - 0.12, Y / 2 + 0.95, (FIRE.rampZ0 + FIRE.z1) / 2);
    rail.rotation.x = PI / 2 - Math.atan2(Y, FIRE.z1 - FIRE.rampZ0); L.root.add(rail);
  }
  ceiling(L, FIRE.x0, FIRE.x1, FIRE.z0, FIRE.z1);
  sign(L, ['非常階段  FIRE STAIR', '1F ↑  管理 ADMIN'], 0.9, 0.42, 22, 2.1, FIRE.z0 + 0.02, 0, '#1f6b3a', '#f4f0e8');
  {
    // caged bulkhead halfway up; dim and greenish (emergency circuit)
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#d8f0c8').multiplyScalar(3) });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.26), mat); lamp.position.set(FIRE.x0 + 0.05, 3.3, -34); L.root.add(lamp);
    const l = new THREE.PointLight('#d8f0c8', 7, 9, 2); l.position.set(FIRE.x0 + 0.5, 3.1, -34);
    L.addLight(l, 'buzz', mat);
  }

  // ================================================================ fire door + reader (security side)
  const doorMat = new THREE.MeshStandardMaterial({ map: L.tex.darkMetal, color: 0x8a3a30, roughness: 0.45, metalness: 0.7 });
  const door = new THREE.Group(); door.position.set(FIRE_DOOR.x, 0, FIRE_DOOR.z1); L.root.add(door);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.18, 1.18), doorMat); leaf.position.set(0, 1.09, 0.59); door.add(leaf);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.9), dm); bar.position.set(0.07, 1.0, 0.6); door.add(bar);
  const plate = sign(L, ['防火戸', 'FIRE DOOR'], 0.5, 0.24, 0, 0, 0, 0, '#b8281e', '#f4f0e8');
  L.root.remove(plate); plate.rotation.y = -PI / 2; plate.position.set(-0.035, 1.6, 0.6); door.add(plate);
  const collider: AABB = { x0: 20, x1: FIRE.x0, z0: FIRE_DOOR.z1, z1: FIRE_DOOR.z0, enabled: true, tag: 'door' };
  L.colliders.push(collider); L.wallColliders.push(collider); L.occluders.push(collider);
  L.box(dm, 19.92, 20, 0, 2.24, -36.52, -36.6); L.box(dm, 19.92, 20, 0, 2.24, -37.8, -37.88); L.box(dm, 19.92, 20, 2.18, 2.26, -36.52, -37.88);
  L.box(L.mats.black, 19.93, 19.98, 1.18, 1.42, -36.25, -36.42);
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.03, 0.03) });
  ledMat.userData.dynamic = true;
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.02, 0.04), ledMat); led.position.set(19.925, 1.38, -36.33); L.root.add(led);

  // ================================================================ L1 floor and ceiling
  const floorMat = new THREE.MeshStandardMaterial({ map: L.tex.floorDetail, color: 0x6e6a60, roughness: 0.85, metalness: 0 }); // matte vinyl: the shadowless moon would glint off anything glossier
  slab(L, floorMat, 18, 27, -30.4, -24); // stair hall
  slab(L, floorMat, 9.6, 18, -28.6, -25.8); // corridor
  ceiling(L, 18, 27, -30.4, -24);
  ceiling(L, 9.6, 18, -28.6, -25.8);

  // ================================================================ L1 stair hall
  L.wall(c2, 17.6, 20, -30.8, -30.4, Y, TOP);
  L.wall(c2, 24, 27.4, -30.8, -30.4, Y, TOP);
  L.wall(c2, 17.6, 27.4, -24, -23.6, Y, TOP);
  L.wall(c2, 27, 27.4, -30.8, -30.3, Y, TOP); // east wall: roof stair doorway -30.3..-29.1 (roof.ts)
  L.wall(c2, 27, 27.4, -29.1, -23.6, Y, TOP);
  L.box(c2, 27, 27.4, Y + 2.2, TOP, -30.3, -29.1);
  L.wall(c2, 17.6, 18, -30.8, -28.6, Y, TOP);
  L.wall(c2, 17.6, 18, -25.8, -23.6, Y, TOP);
  L.box(c2, 17.6, 18, Y + 2.6, TOP, -28.6, -25.8);
  sign(L, ['1F  管理フロア', 'ADMINISTRATION'], 1.1, 0.4, 22.5, Y + 2.4, -23.98, PI, '#2a3a50', '#f0ecdf');
  // bench, extinguisher cabinet, water cooler
  L.box(L.mats.wood, 24.6, 26.6, Y + 0.42, Y + 0.47, -24.2, -24.6, { collide: true });
  for (const x of [24.8, 26.4]) L.box(dm, x - 0.04, x + 0.04, Y, Y + 0.42, -24.3, -24.5);
  {
    const red = new THREE.MeshStandardMaterial({ color: 0xa8231a, roughness: 0.5, metalness: 0.3 });
    L.box(red, 18.0, 18.22, Y + 0.6, Y + 1.5, -29.6, -30.1);
    L.box(L.mats.black, 18.22, 18.24, Y + 0.7, Y + 1.4, -29.65, -30.05);
    const body = L.box(new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.3, metalness: 0.4 }), 26.5, 26.85, Y, Y + 1.1, -29.4, -29.75, { collide: true });
    body.castShadow = true;
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.4, 14), new THREE.MeshStandardMaterial({ color: 0x9ec8e0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.5 }));
    jug.position.set(26.67, Y + 1.3, -29.57); L.root.add(jug);
  }
  fixture(L, 22.5, TOP - 0.05, -27.2, '#e8f0ff', 14, 'steady');

  // ================================================================ L1 corridor
  L.wall(c2, 9.2, 17.6, -29.0, -28.6, Y, TOP);
  L.wall(c2, 9.2, 17.6, -25.8, -25.4, Y, TOP);
  L.wall(c2, 9.2, 9.6, -29.0, -27.8, Y, TOP); // west end: dispatch doorway -27.8..-26.6 (dispatch.ts)
  L.wall(c2, 9.2, 9.6, -26.6, -25.4, Y, TOP);
  L.box(c2, 9.2, 9.6, Y + 2.2, TOP, -27.8, -26.6);
  // office doors along the north wall (not part of the route)
  for (const [x, ja, en] of [[12.2, '資料室', 'ARCHIVE'], [15.4, '休憩室', 'STAFF']] as const) {
    L.box(doorMat, x - 0.5, x + 0.5, Y, Y + 2.1, -25.86, -25.8);
    L.box(dm, x + 0.32, x + 0.42, Y + 0.98, Y + 1.04, -25.9, -25.86);
    sign(L, [ja, en], 0.4, 0.18, x, Y + 2.3, -25.79, PI, '#d8d2c0', '#202020');
  }
  sign(L, ['指令室', 'DISPATCH'], 0.5, 0.22, 9.66, Y + 2.42, -27.2, PI / 2, '#2a3a50', '#f0ecdf');
  {
    // notice board
    const board = L.box(new THREE.MeshStandardMaterial({ color: 0x6b5a3a, roughness: 0.9 }), 12.6, 14.8, Y + 1.0, Y + 1.9, -28.6, -28.56);
    void board;
    const paper = new THREE.MeshStandardMaterial({ color: 0xe4dcc8, roughness: 0.9 });
    for (const [x, y, r] of [[13.0, 1.55, 0.05], [13.6, 1.3, -0.08], [14.3, 1.6, 0.02]] as const) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), paper);
      p.position.set(x, Y + y, -28.55); p.rotation.z = r; L.root.add(p);
    }
  }
  fixture(L, 15.5, TOP - 0.05, -27.2, '#dce8ff', 12, 'flicker');
  fixture(L, 11.5, TOP - 0.05, -27.2, '#dce8ff', 12, 'steady', true, true);

  return { door, ledMat, collider };
}

/** Upward-facing floor plane on L1. */
function slab(L: Level, mat: THREE.Material, x0: number, x1: number, z0: number, z1: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat);
  m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, Y, (z0 + z1) / 2); m.receiveShadow = true; L.root.add(m);
  // underside, so the slab is solid seen from the stair
  L.box(L.mats.concrete2, x0, x1, Y - 0.4, Y - 0.01, z0, z1);
}

function ceiling(L: Level, x0: number, x1: number, z0: number, z1: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), L.mats.ceiling);
  m.rotation.x = PI / 2; m.position.set((x0 + x1) / 2, TOP, (z0 + z1) / 2); L.root.add(m);
}

/** Fire door behaviour (called with the interactables). */
export function wireUpper(g: Game, parts: ReturnType<typeof buildUpper>) {
  const { door, ledMat, collider } = parts;
  let openT = g.flags.fireDoor ? 1 : 0;
  const portal = PORTALS.find((p) => p.a === 'SEC' && p.b === 'FIRE')!;
  g.level.extraUpdates.push((dt) => {
    const open = !!g.flags.fireDoor;
    if (open && openT < 1) openT = Math.min(1, openT + dt * 1.4);
    door.rotation.y = PI / 2 * 0.9 * openT * openT * (3 - 2 * openT);
    collider.enabled = !open;
    if (open !== portal.enabled) setPortal('FIRE', open);
    if (open) ledMat.color.setRGB(0.1, 3, 0.3);
    else if (g.powerRestored) ledMat.color.setRGB(3, 0.6, 0.05);
    else ledMat.color.setRGB(0.03, 0.03, 0.03);
  });
  const opened = () => {
    g.flags.fireDoor = true;
    g.audio.gateCreak();
    g.hud.message(tr('fireOpen'), 3);
    g.save(true);
  };
  g.interactables.push({
    pos: new THREE.Vector3(19.9, 1.3, -36.6), radius: 1.6,
    label: () => (g.flags.fireDoor || g.rig.pos.x > 20.2 ? null : g.powerRestored ? tr('fireSwipe') : tr('fireDead')),
    action: () => {
      if (!g.powerRestored || !g.hasKeycard) { g.audio.click(0.35); g.sched.after(0.12, () => g.audio.click(0.35)); return; }
      g.audio.click(1.4);
      opened();
    },
  });
  g.interactables.push({
    pos: new THREE.Vector3(20.6, 1.1, -37.2), radius: 1.5,
    label: () => (!g.flags.fireDoor && g.rig.pos.x > 20.2 ? tr('firePush') : null),
    action: opened,
  });
}
