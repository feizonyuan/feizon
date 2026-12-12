// P5 — the security monitors are not live. The feeds are stamped 02:14 (CAM 05: 02:12): they loop the
// recording from the night the breaker tripped. On CAM 05 (lockers), locker 23 stands open with a fuse on the shelf.
// In the real locker room, locker 23 is shut. Seeing it on the monitor (and so knowing where to look)
// is what makes locker 23 openable; fuse 3 is inside. Nothing to brute-force: the other lockers never open.
//
// The "old" picture is staged only while CAM 05 renders (cctv.stage): the door swings open for that
// one render and back, so the real room never changes.
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { tr } from './i18n';
import { lockerTex } from './proceduralTextures';

export const FOOTAGE_FEED = 3; // CAM 05 LOCKERS (screens: bottom row 0–2, top row 3–5)
export const LOCKER23 = { x: 9.0 + 10 * 0.49, z: -45.75 };
const OPEN = -1.85;

export function buildFootage(g: Game) {
  const L = g.level;
  const { x: lx, z: lz } = LOCKER23;
  const side = new THREE.MeshStandardMaterial({ color: 0x4a5450, roughness: 0.55, metalness: 0.6 });
  const inner = new THREE.MeshStandardMaterial({ color: 0x1a1d1c, roughness: 0.8, metalness: 0.4 });
  inner.userData.dynamic = true; // lit up for the CAM 05 render only (see stage)
  const shell = new THREE.Group(); shell.position.set(lx, 0, lz); L.root.add(shell);
  const part = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); p.position.set(x, y, z); shell.add(p);
  };
  part(0.45, 1.85, 0.02, 0, 0.925, -0.24, side);
  part(0.02, 1.85, 0.5, -0.215, 0.925, 0, side);
  part(0.02, 1.85, 0.5, 0.215, 0.925, 0, side);
  part(0.45, 0.02, 0.5, 0, 1.84, 0, side);
  part(0.45, 0.02, 0.5, 0, 0.01, 0, side);
  part(0.41, 1.8, 0.005, 0, 0.925, -0.228, inner);
  part(0.41, 0.015, 0.44, 0, 1.2, -0.01, side); // shelf
  const front = new THREE.MeshStandardMaterial({ map: lockerTex(83), roughness: 0.5, metalness: 0.6 });
  const door = new THREE.Group(); door.position.set(lx - 0.225, 0, lz + 0.25); L.root.add(door);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.85, 0.02), [side, side, side, side, front, inner]);
  leaf.position.set(0.225, 0.925, -0.01); door.add(leaf);

  // fuse 3 lives on locker 23's shelf (it used to lie on the security desk)
  const fuse = L.pickups.find((p) => p.id === 'fuse.security');
  if (fuse) {
    fuse.obj.position.set(lx, 1.21 + 0.035, lz - 0.04);
    fuse.obj.userData.gate = () => openT > 0.5;
  }

  let openT = g.flags.l23Open ? 1 : 0;
  L.extraUpdates.push((dt) => {
    if (g.flags.l23Open && openT < 1) openT = Math.min(1, openT + dt * 0.9);
    const k = openT * openT * (3 - 2 * openT);
    door.rotation.y = OPEN * k;
  });

  const pos = new THREE.Vector3(lx + 0.18, 1.1, lz + 0.3);
  g.interactables.push({
    pos, radius: 1.5,
    label: () => (g.flags.sawFootage && !g.flags.l23Open ? tr('locker23') : null),
    action: () => {
      g.flags.l23Open = true;
      g.audio.gateCreak();
      g.hud.message(tr('locker23Open'), 3);
      g.save(true);
    },
  });

  return {
    /** Called around each monitor render: CAM 05 shows locker 23 as it was at 02:14. */
    stage(feed: number, on: boolean) {
      if (feed !== FOOTAGE_FEED || g.flags.l23Open) return;
      door.rotation.y = on ? OPEN : 0;
      door.updateMatrixWorld(true);
      // in the recording a torch was left on the shelf: the open locker is the one bright slot in the row
      inner.emissive.setHex(on ? 0x9aa890 : 0x000000);
    },
    /** Player looks at the CAM 05 monitor from the desk: the footage registers. */
    check(screen: THREE.Object3D | undefined) {
      if (!screen || g.flags.sawFootage || g.state !== 'play') return;
      const p = screen.getWorldPosition(new THREE.Vector3());
      if (p.distanceTo(g.rig.camera.position) < 2.6 && g.canSee(p)) {
        g.flags.sawFootage = true;
        g.addClue('footage');
      }
    },
  };
}
