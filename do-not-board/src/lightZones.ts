// Zone light pool (plan phase 2). Every level point light belongs to the zone it sits in. The scene
// never renders those lights directly: they stay as invisible "sources" (still animated by Level,
// the director, etc.), and a fixed pool of SLOTS real lights copies the nearest sources in the
// camera's zone and the zones one doorway away. Walls already hide everything further out.
//
// Why a pool and not light.visible: in three/webgpu the number of visible lights is part of each
// material's pipeline key, and a pipeline nobody uses is released at once, so toggling lights per
// zone recompiles every shader at every doorway (measured: cache churn and 3x slower frames).
// With a fixed slot count the shaders never change; only uniforms do.
//
// Exterior lights (signs, facade neon) are outside every zone and stay real, always on.
import * as THREE from 'three/webgpu';
import { PORTALS, ZONES, zoneOf } from './nav';

export const SLOTS = 20; // eligible sources: A 18, J 24 (the nearest 20 win), others <= 17
const FADE = 5; // per second

interface Slot { light: THREE.PointLight; src: THREE.PointLight | null; w: number }

export class LightZones {
  private sources: THREE.PointLight[] = [];
  private slots: Slot[] = [];
  private current = '';
  private want = new Set<THREE.PointLight>();
  /** Zone id -> zones whose lights may be used while the camera is there. */
  readonly reach = new Map<string, Set<string>>();
  /** false = every source may be used (nearest SLOTS still win). */
  enabled = true;
  /** Lights left as real lights (outside every zone). */
  always = 0;
  private v = new THREE.Vector3();

  constructor(root: THREE.Object3D, skip: THREE.Object3D[] = []) {
    for (const z of ZONES) this.reach.set(z.id, new Set([z.id]));
    // every portal, open or not: a closed door can still be opened while you stand next to it
    for (const p of PORTALS) { this.reach.get(p.a)?.add(p.b); this.reach.get(p.b)?.add(p.a); }
    root.updateMatrixWorld(true);
    const found: THREE.PointLight[] = [];
    root.traverse((o) => { if ((o as THREE.PointLight).isPointLight) found.push(o as THREE.PointLight); });
    for (const l of found) {
      if (skip.some((s) => s === l || isUnder(l, s)) || l.userData.alwaysOn) continue;
      l.getWorldPosition(this.v);
      const v = this.v;
      if (!l.userData.zone && !ZONES.some((z) => v.x >= z.x0 - 0.5 && v.x <= z.x1 + 0.5 && v.z >= z.z0 - 0.5 && v.z <= z.z1 + 0.5)) { this.always++; continue; }
      const pinned = !!l.userData.zone; // set by the builder for lights that move (the swinging bulb)
      l.userData.zone ??= zoneOf(v.x, v.z, v.y).id;
      // zones this light visibly reaches (home zone + any zone its useful radius overlaps)
      const r = pinned ? 0 : l.distance * 0.8;
      l.userData.lit = [l.userData.zone, ...ZONES.filter((z) => z.id !== l.userData.zone
        && Math.hypot(Math.max(z.x0 - v.x, 0, v.x - z.x1), Math.max(z.z0 - v.z, 0, v.z - z.z1)) < r
        && v.y > (z.y0 ?? z.floor - 2) && v.y < (z.y1 ?? z.floor + 3.4) + 1).map((z) => z.id)]; // explicit y0: no slack (L0 ceiling lamps sit just under L1)
      l.visible = false;
      this.sources.push(l);
    }
    for (let i = 0; i < SLOTS; i++) {
      const light = new THREE.PointLight('#000000', 0, 1, 2);
      light.castShadow = false;
      light.userData.slot = i;
      root.add(light);
      this.slots.push({ light, src: null, w: 0 });
    }
  }

  get managed() { return this.sources.length; }
  get zone() { return this.current; }
  /** Sources per zone, for stats and tests. */
  counts() {
    const c: Record<string, number> = {};
    for (const l of this.sources) c[l.userData.zone] = (c[l.userData.zone] ?? 0) + 1;
    return c;
  }
  /** Which sources the slots hold right now (tests). */
  held() { return this.slots.filter((s) => s.src && s.w > 0).map((s) => s.src!.userData.zone as string); }

  private choose(pos: THREE.Vector3) {
    const id = this.enabled ? zoneOf(pos.x, pos.z, pos.y).id : '*';
    this.current = id;
    const on = this.reach.get(id);
    const cand: [number, THREE.PointLight][] = [];
    for (const l of this.sources) {
      if (on && !(l.userData.lit as string[]).some((z) => on.has(z))) continue;
      l.getWorldPosition(this.v);
      // nearest first, discounted by reach so big lamps beat small ones at the same distance
      cand.push([this.v.distanceTo(pos) - l.distance * 0.25, l]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    this.want.clear();
    for (let i = 0; i < Math.min(SLOTS, cand.length); i++) this.want.add(cand[i][1]);
  }

  /** Per frame, with the render camera's world position. dt = 0 snaps (no fades). */
  update(pos: THREE.Vector3, dt: number) {
    this.choose(pos);
    const snap = dt <= 0;
    // release or fade out slots whose source is no longer wanted
    for (const s of this.slots) {
      if (s.src && !this.want.has(s.src)) { s.w = snap ? 0 : Math.max(0, s.w - dt * FADE); if (s.w === 0) s.src = null; }
    }
    // give wanted sources a slot (free slots first)
    for (const l of this.want) {
      if (this.slots.some((s) => s.src === l)) continue;
      const free = this.slots.find((s) => !s.src);
      if (free) { free.src = l; free.w = snap ? 1 : 0; }
    }
    for (const s of this.slots) {
      const L = s.light;
      if (!s.src) { L.intensity = 0; continue; }
      if (this.want.has(s.src)) s.w = snap ? 1 : Math.min(1, s.w + dt * FADE);
      const src = s.src;
      src.getWorldPosition(L.position);
      L.color.copy(src.color);
      L.distance = src.distance;
      L.decay = src.decay;
      L.intensity = src.intensity * s.w;
    }
  }

  /** Remember / restore slot state around an off-screen render (CCTV feeds). */
  snapshot() { return this.slots.map((s) => [s.src, s.w] as const); }
  restore(snap: readonly (readonly [THREE.PointLight | null, number])[]) {
    snap.forEach(([src, w], i) => { this.slots[i].src = src; this.slots[i].w = w; });
  }
}

function isUnder(o: THREE.Object3D, root: THREE.Object3D) {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === root) return true;
  return false;
}
