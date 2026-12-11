// Adaptive quality (plan §8 stage 4 ②): watches real frame times while playing and steps the render
// resolution down when the machine can't keep up, back up when it has room for a while.
// Pure controller: feed it frame times, read `scale` / `shadows`. main.ts applies them; the setting
// "Auto quality" turns it off (scale stays 1).
//
// Steps: render-resolution multipliers on top of the chosen quality, then the flashlight shadow off.
// Down: median frame over the last ~3 s slower than SLOW (≈ under 40 fps). Up: faster than FAST
// (≈ over 75 fps) for UP_AFTER seconds. A change waits COOLDOWN seconds before the next one, so a
// single hitch (loading a zone, a GC pause) never moves it.
export const AQ_STEPS = [1, 0.85, 0.7, 0.55, 0.55];
const SLOW = 1 / 40, FAST = 1 / 75, WINDOW = 3, COOLDOWN = 4, UP_AFTER = 10;

export class AutoQuality {
  level = 0;
  private samples: number[] = [];
  private acc = 0;
  private sinceChange = 0;
  private fastFor = 0;

  get scale() { return AQ_STEPS[this.level]; }
  /** The last step also drops the flashlight's shadow map. */
  get shadows() { return this.level < AQ_STEPS.length - 1; }

  reset() { this.level = 0; this.samples = []; this.acc = 0; this.sinceChange = 0; this.fastFor = 0; }

  /** Feed one real (unscaled, unclamped) frame time. Returns -1 / +1 when it just stepped down / up, else 0. */
  update(frame: number, active: boolean): number {
    if (!active || frame <= 0 || frame > 0.5) return 0; // paused, tab hidden, or a stall: no signal
    this.samples.push(frame); this.acc += frame; this.sinceChange += frame;
    while (this.acc > WINDOW && this.samples.length > 1) this.acc -= this.samples.shift()!;
    if (this.acc < WINDOW * 0.9 || this.sinceChange < COOLDOWN) return 0;
    const sorted = [...this.samples].sort((a, b) => a - b), med = sorted[sorted.length >> 1];
    this.fastFor = med < FAST ? this.fastFor + frame : 0;
    if (med > SLOW && this.level < AQ_STEPS.length - 1) return this.step(1);
    if (this.fastFor > UP_AFTER && this.level > 0) return this.step(-1);
    return 0;
  }

  private step(d: number) {
    this.level += d; this.sinceChange = 0; this.fastFor = 0; this.samples = []; this.acc = 0;
    return -d;
  }
}
