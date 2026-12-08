// Game-time scheduler: delayed callbacks that advance with the game clock instead of wall time,
// so they freeze while paused, run deterministically in tests and can be cleared on load.

interface Job { at: number; fn: () => void; tag?: string }

export class Scheduler {
  now = 0;
  private jobs: Job[] = [];
  /** Run fn after `secs` of game time. */
  after(secs: number, fn: () => void, tag?: string) { this.jobs.push({ at: this.now + secs, fn, tag }); }
  cancel(tag: string) { this.jobs = this.jobs.filter((j) => j.tag !== tag); }
  clear() { this.jobs = []; }
  has(tag: string) { return this.jobs.some((j) => j.tag === tag); }
  update(dt: number) {
    this.now += dt;
    if (!this.jobs.length) return;
    const due = this.jobs.filter((j) => j.at <= this.now).sort((a, b) => a.at - b.at);
    if (!due.length) return;
    this.jobs = this.jobs.filter((j) => j.at > this.now);
    for (const j of due) j.fn();
  }
}
