// Material library pass (plan phase 2 ③). The level is built from ~110 `new Material(...)` calls, many
// with identical parameters (one per prop instance). After the build, meshes whose materials are
// identical are pointed at one shared copy: fewer uniform buffers and bind groups, and the shared
// material is what lets later static-geometry merging batch them.
//
// Materials the game changes at runtime must never be shared. They are protected when:
//   - `userData.dynamic` is set where they are made, or
//   - they are passed in `keep` (Level/Puzzles fields such as LEDs, the EXIT sign, flicker emissives).
// A protected material is never picked as the shared copy either, so a change to it stays on its own meshes.
import * as THREE from 'three/webgpu';

const PROPS = [
  'type', 'transparent', 'opacity', 'side', 'depthWrite', 'depthTest', 'blending', 'toneMapped', 'fog', 'wireframe',
  'vertexColors', 'alphaTest', 'flatShading', 'roughness', 'metalness', 'emissiveIntensity', 'polygonOffset',
  'polygonOffsetFactor', 'polygonOffsetUnits', 'colorWrite', 'visible', 'envMapIntensity', 'normalScale',
] as const;
const COLORS = ['color', 'emissive', 'specular', 'sheenColor'] as const;
const MAPS = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap', 'bumpMap', 'lightMap', 'envMap'] as const;

/** Identity key: equal keys render identically. Anything we can't compare (custom nodes, callbacks) stays unique. */
export function materialKey(m: THREE.Material): string | null {
  const a = m as any;
  if (m.userData.dynamic) return null;
  if (a.onBeforeCompile && a.onBeforeCompile.toString() !== THREE.Material.prototype.onBeforeCompile.toString()) return null;
  if (Object.keys(m.userData).some((k) => k !== 'tile')) return null; // carries data someone reads
  const parts: string[] = [];
  for (const k of PROPS) { const v = a[k]; parts.push(v && typeof v === 'object' && 'x' in v ? `${v.x},${v.y}` : String(v)); }
  for (const k of COLORS) { const c = a[k] as THREE.Color | undefined; parts.push(c ? `${c.r},${c.g},${c.b}` : '-'); }
  for (const k of MAPS) parts.push(a[k] ? a[k].uuid : '-');
  // TSL node slots: shared only if they are literally the same node objects
  for (const k of Object.keys(a)) if (k.endsWith('Node') && a[k] && typeof a[k] === 'object') parts.push(`${k}=${a[k].uuid ?? a[k].id}`);
  if (m.userData.tile) parts.push(`tile=${m.userData.tile.u},${m.userData.tile.v}`);
  return parts.join('|');
}

/** Point meshes under `root` at shared copies of identical materials. Returns before/after counts. */
export function shareMaterials(root: THREE.Object3D, keep: Iterable<THREE.Material | null | undefined>) {
  const protect = new Set<THREE.Material>();
  for (const m of keep) if (m) protect.add(m);
  const canon = new Map<string, THREE.Material>();
  const before = new Set<THREE.Material>(), after = new Set<THREE.Material>();
  const pick = (m: THREE.Material) => {
    before.add(m);
    if (protect.has(m)) return m;
    const k = materialKey(m);
    if (k === null) return m;
    let c = canon.get(k);
    if (!c) { c = m; canon.set(k, m); }
    return c;
  };
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.ownMaterial) return;
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(pick);
    else mesh.material = pick(mesh.material);
    for (const m of ([] as THREE.Material[]).concat(mesh.material)) after.add(m);
  });
  return { before: before.size, after: after.size };
}
