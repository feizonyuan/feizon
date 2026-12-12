// Zone visibility culling (plan phase 2 ③/⑥). Each level mesh that sits inside one zone is put on
// that zone's render layer; the camera only enables the layers of its own zone and the zones up to
// two doorways away (A → J → B is visible down the corridor). Meshes that span zones, the city and
// all lights stay on layer 0, which is always drawn.
//
// Layers rather than `visible`: gameplay already uses `visible` (pickups, doors, the UV writing),
// and layers also carry over to the flashlight shadow camera (three copies the camera mask) and to
// the floor reflector's mirror camera (synced here), which is where half the draw calls went.
import * as THREE from 'three/webgpu';
import { PORTALS, ZONES, zoneOf } from './nav';

const PAD = 0.6;

export class ZoneCull {
  readonly layerOf = new Map<string, number>();
  readonly reach = new Map<string, Set<string>>();
  private current = '';
  /** Cameras that must follow the main camera's mask (reflector mirror cameras). */
  followers: () => THREE.Camera[] = () => [];
  enabled = true;
  tagged = 0;

  constructor(root: THREE.Object3D, hops = 2) {
    ZONES.forEach((z, i) => this.layerOf.set(z.id, i + 1));
    const adj = new Map<string, Set<string>>(ZONES.map((z) => [z.id, new Set<string>()]));
    for (const p of PORTALS) { adj.get(p.a)!.add(p.b); adj.get(p.b)!.add(p.a); }
    for (const z of ZONES) {
      const set = new Set([z.id]);
      let edge = [z.id];
      for (let h = 0; h < hops; h++) { const next: string[] = []; for (const e of edge) for (const n of adj.get(e)!) if (!set.has(n)) { set.add(n); next.push(n); } edge = next; }
      this.reach.set(z.id, set);
    }
    root.updateMatrixWorld(true);
    const box = new THREE.Box3(), c = new THREE.Vector3();
    root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh || o.userData.anyZone) return;
      box.setFromObject(o);
      if (box.isEmpty()) return;
      box.getCenter(c);
      const z = zoneOf(c.x, c.z, c.y);
      const y0 = z.y0 ?? z.floor - 1, y1 = z.y1 ?? z.floor + 3.4;
      const inside = box.min.x >= z.x0 - PAD && box.max.x <= z.x1 + PAD && box.min.z >= z.z0 - PAD && box.max.z <= z.z1 + PAD
        && box.min.y >= y0 - PAD && box.max.y <= y1 + PAD;
      if (!inside) return;
      o.layers.set(this.layerOf.get(z.id)!);
      o.userData.cullZone = z.id;
      this.tagged++;
    });
  }

  /** Layer mask for a camera standing in zone `id` ('*' = everything). */
  mask(id: string) {
    const l = new THREE.Layers(); l.set(0);
    const on = this.reach.get(id);
    for (const [z, k] of this.layerOf) if (!on || on.has(z)) l.enable(k);
    return l.mask;
  }

  update(camera: THREE.Camera, pos: THREE.Vector3) {
    const id = this.enabled ? zoneOf(pos.x, pos.z, pos.y).id : '*';
    if (id !== this.current) { this.current = id; camera.layers.mask = this.mask(id); }
    for (const f of this.followers()) f.layers.mask = camera.layers.mask;
  }
  get zone() { return this.current; }
  /** Force the mask to be rebuilt on the next update (after something else changed camera.layers). */
  invalidate() { this.current = ''; }
}
