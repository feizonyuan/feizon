// Static geometry merging (plan phase 2 ③). After the build, plain props and walls that nothing
// ever moves are baked into one mesh per (zone × material × render flags). Draw calls drop by a lot,
// and culling still works per zone because merged meshes never span zones.
//
// What counts as static (all must hold):
//   - a Mesh directly under the level root, with no children and a single material (geometry groups are
//     ignored for single-material meshes, so BoxGeometry is fine);
//   - not reachable from any field of the game objects (Level, Puzzles, Game, its interactables and
//     pickups...): anything code holds a reference to may be moved, hidden or swapped later;
//   - no userData except `noShadow`, plain float attributes.
// Code that animates a mesh only from a closure can't be seen by that scan, so tests/flow.cjs runs the
// whole game with merging off (`?nomerge`) and checks that no candidate ever changed. If one does, set
// `mesh.userData.dynamic = true` where it is made.
import * as THREE from 'three/webgpu';
import { zoneOf } from './nav';

const SAFE_USERDATA = new Set(['noShadow']);

/** Every Object3D reachable from these roots through object fields, arrays, maps and sets. */
export function referencedObjects(roots: unknown[], maxDepth = 5) {
  const found = new Set<THREE.Object3D>();
  const seen = new Set<unknown>();
  const walk = (v: unknown, d: number) => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if ((v as THREE.Object3D).isObject3D) { found.add(v as THREE.Object3D); return; } // don't descend the scene graph
    if (d >= maxDepth) return;
    if ((v as any).isMaterial || (v as any).isTexture || (v as any).isBufferGeometry || (v as any).isNode) return;
    if (ArrayBuffer.isView(v) || v instanceof HTMLElement || v instanceof AudioNode || v instanceof Event) return;
    if (v instanceof Map) { for (const [k, x] of v) { walk(k, d + 1); walk(x, d + 1); } return; }
    if (v instanceof Set || Array.isArray(v)) { for (const x of v) walk(x, d + 1); return; }
    for (const k of Object.keys(v)) walk((v as any)[k], d + 1);
  };
  for (const r of roots) {
    seen.add(r);
    if (r && typeof r === 'object') for (const k of Object.keys(r)) walk((r as any)[k], 1);
  }
  return found;
}

export function staticCandidates(root: THREE.Object3D, refs: Set<THREE.Object3D>) {
  const out: THREE.Mesh[] = [];
  for (const o of root.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as any).isInstancedMesh || (m as any).isSkinnedMesh || m.children.length) continue;
    if (refs.has(m) || Array.isArray(m.material) || !m.visible) continue;
    if ((m.material as THREE.Material).transparent) continue; // keeps per-object depth sorting
    if (Object.keys(m.userData).some((k) => !SAFE_USERDATA.has(k))) continue;
    const g = m.geometry;
    if (g.morphAttributes.position || g.drawRange.start !== 0 || g.drawRange.count !== Infinity) continue;
    if (Object.values(g.attributes).some((a) => (a as any).isInterleavedBufferAttribute || !(a.array instanceof Float32Array))) continue;
    out.push(m);
  }
  return out;
}

/** Bake candidates into merged meshes. Returns { meshes before, merged meshes added }. */
export function mergeStatic(root: THREE.Object3D, meshes: THREE.Mesh[]) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const groups = new Map<string, THREE.Mesh[]>();
  const box = new THREE.Box3(), c = new THREE.Vector3();
  for (const m of meshes) {
    box.setFromObject(m).getCenter(c);
    const zone = zoneOf(c.x, c.z, c.y).id;
    const attrs = Object.keys(m.geometry.attributes).sort().map((k) => `${k}${m.geometry.attributes[k].itemSize}`).join(',');
    const key = [zone, (m.material as THREE.Material).uuid, m.castShadow, m.receiveShadow, m.renderOrder, m.frustumCulled, attrs].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  }
  let added = 0, removed = 0;
  const mat = new THREE.Matrix4();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const names = Object.keys(list[0].geometry.attributes);
    let verts = 0, idx = 0;
    for (const m of list) { verts += m.geometry.attributes.position.count; idx += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; }
    const out = new THREE.BufferGeometry();
    const arrays: Record<string, Float32Array> = {};
    for (const n of names) arrays[n] = new Float32Array(verts * list[0].geometry.attributes[n].itemSize);
    const index = verts > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
    let vo = 0, io = 0;
    for (const m of list) {
      mat.multiplyMatrices(inv, m.matrixWorld);
      const g = m.geometry.clone().applyMatrix4(mat);
      const n = g.attributes.position.count;
      for (const k of names) arrays[k].set(g.attributes[k].array as Float32Array, vo * g.attributes[k].itemSize);
      const flip = mat.determinant() < 0; // mirrored: keep triangles facing out
      const src = g.index ? g.index.array : null;
      const count = src ? src.length : n;
      for (let i = 0; i < count; i += 3) {
        const a = src ? src[i] : i, b = src ? src[i + 1] : i + 1, d = src ? src[i + 2] : i + 2;
        index[io++] = a + vo; index[io++] = (flip ? d : b) + vo; index[io++] = (flip ? b : d) + vo;
      }
      vo += n;
      g.dispose();
    }
    for (const k of names) out.setAttribute(k, new THREE.BufferAttribute(arrays[k], list[0].geometry.attributes[k].itemSize));
    out.setIndex(new THREE.BufferAttribute(index, 1));
    out.computeBoundingBox(); out.computeBoundingSphere();
    const first = list[0];
    const merged = new THREE.Mesh(out, first.material);
    merged.castShadow = first.castShadow; merged.receiveShadow = first.receiveShadow;
    merged.renderOrder = first.renderOrder; merged.frustumCulled = first.frustumCulled;
    merged.name = `merged:${list.length}`;
    merged.userData.merged = list.length;
    root.add(merged);
    for (const m of list) { root.remove(m); removed++; }
    added++;
  }
  return { removed, added };
}
