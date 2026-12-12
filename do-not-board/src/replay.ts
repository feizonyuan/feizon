// Bodycam playback (plan §7): the camera keeps a rolling record of the last ~90 seconds.
// No video is stored: we log the camera pose, torch state and what was said on the radio,
// and replay it in the live scene. Some things are only clear on playback (radio words lost
// in static), which turns "rewind" into a way to find clues.

const STRIDE = 7; // t, x, y, z, yaw, pitch, bits(flash=1, uv=2)
const HZ = 10;

export interface ReplayEvent { t: number; text: string; full?: string; secs: number }

export class Recorder {
  readonly window: number;
  private buf: Float32Array;
  private n = 0;
  private head = 0;
  private acc = 0;
  events: ReplayEvent[] = [];
  constructor(seconds = 90) {
    this.window = seconds;
    this.buf = new Float32Array(seconds * HZ * STRIDE);
  }
  get length() { return this.n; }
  get span() { return this.n < 2 ? 0 : this.frame(this.n - 1)[0] - this.frame(0)[0]; }

  record(dt: number, t: number, x: number, y: number, z: number, yaw: number, pitch: number, flash: boolean, uv: boolean) {
    this.acc += dt;
    if (this.acc < 1 / HZ) return;
    this.acc = 0;
    const cap = this.buf.length / STRIDE;
    const o = this.head * STRIDE;
    this.buf.set([t, x, y, z, yaw, pitch, (flash ? 1 : 0) | (uv ? 2 : 0)], o);
    this.head = (this.head + 1) % cap;
    this.n = Math.min(cap, this.n + 1);
    const oldest = t - this.window - 5;
    while (this.events.length && this.events[0].t < oldest) this.events.shift();
  }
  /** Radio/subtitle line heard at time t. `full` is what playback reveals under the static. */
  note(t: number, text: string, secs: number, full?: string) { this.events.push({ t, text, full, secs }); }

  /** i-th oldest frame. */
  frame(i: number): Float32Array {
    const cap = this.buf.length / STRIDE;
    const k = (this.head - this.n + i + cap) % cap;
    return this.buf.subarray(k * STRIDE, k * STRIDE + STRIDE);
  }
  /** Interpolated pose at time t. */
  sample(t: number) {
    if (this.n === 0) return null;
    let lo = 0, hi = this.n - 1;
    if (t <= this.frame(0)[0]) hi = 0;
    else if (t >= this.frame(hi)[0]) lo = hi;
    else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.frame(m)[0] <= t) lo = m; else hi = m; }
    const a = this.frame(lo), b = this.frame(hi);
    const k = hi === lo ? 0 : (t - a[0]) / (b[0] - a[0]);
    let dy = b[4] - a[4]; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    return {
      x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, z: a[3] + (b[3] - a[3]) * k,
      yaw: a[4] + dy * k, pitch: a[5] + (b[5] - a[5]) * k,
      flash: (a[6] & 1) !== 0, uv: (a[6] & 2) !== 0,
    };
  }
  start() { return this.n ? this.frame(0)[0] : 0; }
  end() { return this.n ? this.frame(this.n - 1)[0] : 0; }
  clear() { this.n = 0; this.head = 0; this.events = []; }
}
