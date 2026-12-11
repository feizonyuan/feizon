// Seeded random for gameplay decisions (blackouts, director events), so a run can be replayed
// from its seed when analysing playtests. Purely cosmetic noise (textures, shake) keeps Math.random.

/** mulberry32: small, fast, good enough for game events. */
export class Rng {
  private s: number;
  constructor(public seed: number) { this.s = seed >>> 0; }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(n: number) { return Math.floor(this.next() * n); }
  chance(p: number) { return this.next() < p; }
  pick<T>(a: readonly T[]) { return a[this.int(a.length)]; }
  get state() { return this.s; }
  set state(v: number) { this.s = v >>> 0; }
}

const q = new URLSearchParams(location.search).get('seed');
export const rng = new Rng(q !== null && !isNaN(+q) ? +q : (Date.now() ^ (Math.random() * 1e9)) >>> 0);

/** Cosmetic randomness (flicker, debris): deliberately NOT the gameplay stream, so frame rate
 *  and visuals never change what happens in a seeded run. */
export const fx = () => Math.random();
