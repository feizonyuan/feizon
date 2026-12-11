// Roof (plan §3, new build) and the "leave" ending's way out.
//
// L1 stair hall -> roof stair (one flight east) -> penthouse door -> roof deck over L1, with the city all
// round. A fire escape goes down off the north-east corner. Its gate opens only for a clean record
// (power on, never answered lift B, every tape): taking it is the stairs ending, whose stairwell door at
// the bottom opens onto corridor A again. The door you came in by stays sealed for good.
//
// The roof is also where the true ending will play (tape 9, later).
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import type { Level } from './corridorBuilder';
import { FIRE, L1_Y, ROOF, ROOF_Y, RSTAIR } from './nav';
import { sign } from './expansion';
import { tr } from './i18n';

const PI = Math.PI;
const PENT = ROOF_Y + 2.6; // penthouse ceiling
export const ESCAPE = { x: 34.2, z: -20.6 };

export function buildRoof(L: Level) {
  const c2 = L.mats.concrete2, dm = L.mats.darkMetal, Y = L1_Y;
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5a5c5e, roughness: 0.95, metalness: 0 });

  // ---------------------------------------------------------------- roof stair core
  L.wall(c2, 27.4, 35.4, -30.8, -30.4, Y, PENT); // south
  L.wall(c2, 27.4, 33.6, -28, -27.6, Y, PENT); // north, penthouse door hole 33.6..34.8
  L.wall(c2, 34.8, 35.4, -28, -27.6, Y, PENT);
  L.box(c2, 33.6, 34.8, ROOF_Y + 2.15, PENT, -28, -27.6);
  L.wall(c2, 35, 35.4, -30.4, -28, Y, PENT); // east
  L.box(c2, 27, 27.4, L1_Y + 3.6, PENT, -30.8, -27.6); // hall east wall, continued up as the core's west side
  const steps = 22, run = (RSTAIR.rampX1 - RSTAIR.rampX0) / steps;
  const nose = new THREE.MeshStandardMaterial({ color: 0x8a7a2a, metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < steps; i++) {
    const top = Y + ((i + 1) / steps) * (ROOF_Y - Y), x = RSTAIR.rampX0 + i * run;
    L.box(L.mats.concrete, x, x + run, Y, top, RSTAIR.z0, RSTAIR.z1);
    L.box(nose, x, x + 0.04, top, top + 0.012, RSTAIR.z0 + 0.05, RSTAIR.z1 - 0.05);
  }
  L.box(L.mats.concrete, RSTAIR.rampX1, RSTAIR.x1, Y, ROOF_Y, RSTAIR.z0, RSTAIR.z1); // top landing
  L.box(new THREE.MeshStandardMaterial({ map: L.tex.floorDetail, color: 0x6e6a60, roughness: 0.85 }), 27, RSTAIR.rampX0, Y - 0.4, Y, RSTAIR.z0, RSTAIR.z1); // bottom landing
  {
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RSTAIR.x1 - RSTAIR.x0, RSTAIR.z1 - RSTAIR.z0), L.mats.ceiling);
    ceil.rotation.x = PI / 2; ceil.position.set((RSTAIR.x0 + RSTAIR.x1) / 2, PENT, (RSTAIR.z0 + RSTAIR.z1) / 2); L.root.add(ceil);
    L.box(roofMat, 27, 35.4, PENT, PENT + 0.25, -30.8, -27.6); // penthouse roof
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#d8f0c8').multiplyScalar(3) });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.08), mat); lamp.position.set(31, ROOF_Y + 1.3, -28.05); L.root.add(lamp);
    const l = new THREE.PointLight('#d8f0c8', 6, 9, 2); l.position.set(31, ROOF_Y + 1.0, -28.6);
    L.addLight(l, 'buzz', mat);
  }
  // penthouse door, open onto the roof (held by a brick)
  {
    const doorMat = new THREE.MeshStandardMaterial({ map: L.tex.darkMetal, color: 0x6a5048, roughness: 0.5, metalness: 0.6 });
    const door = new THREE.Group(); door.position.set(34.8, ROOF_Y, -27.8); door.rotation.y = -1.9; L.root.add(door);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.1, 0.05), doorMat); leaf.position.set(-0.59, 1.05, 0); door.add(leaf);
    L.box(L.mats.brick, 34.6, 34.82, ROOF_Y, ROOF_Y + 0.08, -27.2, -27.32);
  }
  sign(L, ['屋上  ROOF  →'], 0.6, 0.18, 27.01, Y + 2.35, -29.6, PI / 2, '#3a3d40', '#e8e2d0');

  // ---------------------------------------------------------------- roof deck, parapet, building sides
  const deck = (x0: number, x1: number, z0: number, z1: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), roofMat);
    m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, ROOF_Y, (z0 + z1) / 2); m.receiveShadow = true; L.root.add(m);
    L.box(c2, x0, x1, L1_Y + 3.62, ROOF_Y - 0.01, z0, z1); // slab, just above the L1 ceilings (no z-fighting)
  };
  deck(ROOF.x0, 27, ROOF.z0, ROOF.z1);
  deck(27, ROOF.x1, -27.6, ROOF.z1);
  const P = 1.1; // parapet height
  L.wall(c2, ROOF.x0 - 0.4, ROOF.x1 + 0.4, ROOF.z1, ROOF.z1 + 0.4, ROOF_Y, ROOF_Y + P); // north (gap for the escape below)
  L.wall(c2, ROOF.x0 - 0.4, ROOF.x0, ROOF.z0 - 0.4, ROOF.z1, ROOF_Y, ROOF_Y + P); // west
  L.wall(c2, ROOF.x0 - 0.4, 27.4, ROOF.z0 - 0.4, ROOF.z0, ROOF_Y, ROOF_Y + P); // south
  L.wall(c2, ROOF.x1, ROOF.x1 + 0.4, -27.6, -21.4, ROOF_Y, ROOF_Y + P); // east (escape gate -21.4..-20)
  L.box(dm, ROOF.x0 - 0.42, ROOF.x1 + 0.42, ROOF_Y + P, ROOF_Y + P + 0.05, ROOF.z1 - 0.02, ROOF.z1 + 0.42); // coping
  L.box(dm, ROOF.x0 - 0.42, ROOF.x0 + 0.02, ROOF_Y + P, ROOF_Y + P + 0.05, ROOF.z0 - 0.42, ROOF.z1);
  // building sides below the parapet, so looking over the edge shows a wall, not the void
  const side = new THREE.MeshStandardMaterial({ color: 0x3a3c3e, roughness: 0.9 });
  // (down to L0's roof only: lower, they would cut into the pump room)
  L.box(side, ROOF.x0 - 0.4, ROOF.x1 + 0.4, 3.6, ROOF_Y, ROOF.z1, ROOF.z1 + 0.4);
  L.box(side, ROOF.x0 - 0.4, ROOF.x0, 3.6, ROOF_Y, ROOF.z0 - 0.4, ROOF.z1);
  L.box(side, ROOF.x1, ROOF.x1 + 0.4, 3.6, ROOF_Y, -27.6, ROOF.z1);
  // L0's ceiling planes only face down: give L0 a roof skin so it can't be seen into from above
  for (const [x0, x1, z0, z1] of [[-2.6, FIRE.x0, 0.8, -42.9], [FIRE.x1, 44, 0.8, -42.9], [FIRE.x0, FIRE.x1, 0.8, FIRE.z1], [FIRE.x0, FIRE.x1, FIRE.z0, -42.9]] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z0 - z1), roofMat);
    m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, 3.66, (z0 + z1) / 2); L.root.add(m);
    m.userData.anyZone = true;
  }
  // rooftop clutter: AC units, a water tank, cable trays
  for (const [x, z, r] of [[8, -21.4, 0], [11.5, -21.4, 0], [18, -29.6, 0.1]] as const) {
    const g = new THREE.Group(); g.position.set(x, ROOF_Y, z); g.rotation.y = r; L.root.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 0.8), L.mats.metal); body.position.y = 0.5; g.add(body);
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 20), L.mats.black); grille.rotation.x = PI / 2; grille.position.set(0.2, 0.5, 0.41); g.add(grille);
    L.colliders.push({ x0: x - 0.7, x1: x + 0.7, z0: z - 0.45, z1: z + 0.45, y0: ROOF_Y, y1: ROOF_Y + 1 });
  }
  {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 18), L.mats.metal);
    tank.position.set(23, ROOF_Y + 1.6, -22.4); L.root.add(tank);
    for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) L.box(dm, 23 + dx - 0.05, 23 + dx + 0.05, ROOF_Y, ROOF_Y + 0.7, -22.4 + dz - 0.05, -22.4 + dz + 0.05);
    L.colliders.push({ x0: 22.1, x1: 23.9, z0: -23.3, z1: -21.5, y0: ROOF_Y, y1: ROOF_Y + 2.5 });
    L.box(dm, 5, 26, ROOF_Y, ROOF_Y + 0.12, -30.2, -29.9);
  }

  // ---------------------------------------------------------------- fire escape (east parapet gap)
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.5, metalness: 0.8 });
  const gate = L.box(gateMat, ROOF.x1 + 0.15, ROOF.x1 + 0.2, ROOF_Y, ROOF_Y + 1.2, -21.4, -20.0);
  const gateCol = { x0: ROOF.x1, x1: ROOF.x1 + 0.4, z0: -21.4, z1: -20.0, y0: ROOF_Y, y1: ROOF_Y + 1.2, enabled: true };
  L.colliders.push(gateCol); L.wallColliders.push(gateCol);
  for (const z of [-21.42, -19.98]) L.box(dm, ROOF.x1 + 0.1, ROOF.x1 + 0.25, ROOF_Y, ROOF_Y + 1.35, z - 0.04, z + 0.04);
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 12), dm); chain.position.set(ROOF.x1 + 0.22, ROOF_Y + 0.9, -20.7); chain.rotation.y = PI / 2; L.root.add(chain);
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.02, 0.02) }); ledMat.userData.dynamic = true;
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.05), ledMat); led.position.set(ROOF.x1 + 0.12, ROOF_Y + 1.3, -21.48); L.root.add(led);
  // the steel stair going down outside
  for (let i = 0; i < 6; i++) L.box(gateMat, ROOF.x1 + 0.45 + i * 0.28, ROOF.x1 + 0.73 + i * 0.28, ROOF_Y - 0.25 - i * 0.22, ROOF_Y - 0.21 - i * 0.22, -21.3, -20.1);
  {
    // sodium lamp on a post over the escape
    L.box(dm, ROOF.x1 - 0.35, ROOF.x1 - 0.27, ROOF_Y, ROOF_Y + 2.5, -21.9, -21.82);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb070').multiplyScalar(4) });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.32), mat); lamp.position.set(ROOF.x1 - 0.31, ROOF_Y + 2.48, -21.7); L.root.add(lamp);
    const l = new THREE.PointLight('#ffb070', 9, 10, 2); l.position.set(ROOF.x1 - 0.6, ROOF_Y + 2.3, -21.2);
    L.addLight(l, 'flicker', mat);
  }
  sign(L, ['非常口  EXIT', '↓ 地上 GROUND'], 0.5, 0.24, ROOF.x1 - 0.02, ROOF_Y + 1.7, -20.7, -PI / 2, '#1f6b3a', '#f4f0e8');
  return { gate, gateCol, chain, ledMat };
}

export function wireRoof(g: Game, parts: ReturnType<typeof buildRoof>) {
  g.level.extraUpdates.push(() => {
    const open = g.canLeave();
    parts.chain.visible = !open;
    parts.ledMat.color.setRGB(...(open ? [0.05, 2.2, 0.4] : [0.25, 0.02, 0.02]) as [number, number, number]);
  });
  g.interactables.push({
    pos: new THREE.Vector3(ROOF.x1 - 0.3, ROOF_Y + 1.0, ESCAPE.z), radius: 1.8,
    label: () => (g.canLeave() ? tr('escapeOpen') : tr('escapeChained')),
    action: () => {
      if (!g.canLeave()) { g.audio.click(0.3); g.rig.shake = 0.15; return; }
      g.startEnding(g.flags.exposed && g.flags.heardAgain ? 'record' : 'leave');
    },
  });
}
