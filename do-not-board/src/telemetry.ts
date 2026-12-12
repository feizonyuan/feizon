// Playtest telemetry (plan §10, closed-test version): everything stays in this browser's localStorage.
// Nothing is sent anywhere. Settings → "Export playtest data" downloads it as JSON for the tester to
// hand over; "Clear" deletes it.
//
// Per puzzle (the registry in hints.ts): when it became the active one, when the player first stood in
// its zone while active, when it stopped being active (solved), wrong inputs while it was the current
// puzzle, the highest hint tier used, and replays started while it was current.
// Per session: build, renderer backend, difficulty, play time, ending or the last zone before leaving,
// and real frame times (p50 / p95, from a histogram so the log stays small).
import type { Game } from './game';
import { PUZZLES, currentPuzzle } from './hints';

const KEY = 'thehall.telemetry.v1';
const MAX_SESSIONS = 30;

interface PuzzleRec { active?: number; contact?: number; solved?: number; wrong: number; hint: number; replays: number }
export interface TelemetrySession {
  id: string; started: string; build: string; backend: string; difficulty: string;
  playTime: number; ending: string | null; lastZone: string; mistakes: number;
  frameMs: { p50: number; p95: number; n: number };
  puzzles: Record<string, PuzzleRec>;
}

function readAll(): TelemetrySession[] {
  try { const r = localStorage.getItem(KEY); const a = r ? JSON.parse(r) : []; return Array.isArray(a) ? a : []; } catch { return []; }
}
export function exportTelemetry(): string | null { const a = readAll(); return a.length ? JSON.stringify(a, null, 1) : null; }
export function clearTelemetry() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

export class Telemetry {
  s: TelemetrySession | null = null;
  private hist = new Uint32Array(101); // 1 ms buckets, last one is "100 ms or more"
  private acc = 0;
  private lastMistakes = 0;
  private lastResets = 0;
  private wasReplay = false;

  constructor(private g: Game, private build: string, private backend: () => string) {
    const flush = () => this.flush();
    addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  }

  /** A new run or a loaded save: one session each. */
  begin() {
    this.flush();
    const g = this.g;
    this.s = {
      id: Date.now().toString(36), started: new Date().toISOString(), build: this.build, backend: this.backend(),
      difficulty: g.diffKey, playTime: 0, ending: null, lastZone: '', mistakes: 0,
      frameMs: { p50: 0, p95: 0, n: 0 }, puzzles: {},
    };
    this.hist.fill(0); this.acc = 0;
    this.lastMistakes = g.mistakes; this.lastResets = g.flagNum('inspectResets'); this.wasReplay = false;
  }

  /** Every frame: `dt` game seconds, `frame` real seconds. */
  update(dt: number, frame: number) {
    const g = this.g, s = this.s;
    if (!s || g.state === 'title') return;
    if (g.state === 'ending') { if (!s.ending) { s.ending = g.endingKind; this.flush(); } return; }
    if (g.state !== 'play' && g.state !== 'replay') return;
    s.playTime += dt;
    this.hist[Math.min(100, Math.round(frame * 1000))]++;
    this.acc += dt;
    if (this.acc < 0.5) return;
    this.acc = 0;
    const zone = g.zoneHere().id, t = Math.round(s.playTime);
    s.lastZone = zone;
    for (const p of PUZZLES) {
      const r = (s.puzzles[p.id] ??= { wrong: 0, hint: 0, replays: 0 });
      const act = p.active(g);
      if (act && r.active === undefined) r.active = t;
      if (act && r.contact === undefined && zone === p.zones[0]) r.contact = t;
      if (!act && r.active !== undefined && r.solved === undefined) r.solved = t;
      r.hint = Math.max(r.hint, g.flagNum('hint.' + p.id));
    }
    const cur = currentPuzzle(g, zone), rec = cur ? s.puzzles[cur.id] : null;
    const wrong = g.mistakes - this.lastMistakes + g.flagNum('inspectResets') - this.lastResets;
    if (wrong > 0 && rec) rec.wrong += wrong;
    this.lastMistakes = g.mistakes; this.lastResets = g.flagNum('inspectResets');
    const replay = g.state === 'replay';
    if (replay && !this.wasReplay && rec) rec.replays++;
    this.wasReplay = replay;
    s.mistakes = g.mistakes;
    if (Math.round(s.playTime) % 30 === 0) this.flush();
  }

  private pct(q: number) {
    let n = 0; for (const c of this.hist) n += c;
    if (!n) return 0;
    let k = 0; for (let i = 0; i < this.hist.length; i++) { k += this.hist[i]; if (k >= n * q) return i; }
    return 100;
  }

  flush() {
    const s = this.s;
    if (!s || s.playTime < 1) return;
    let n = 0; for (const c of this.hist) n += c;
    s.frameMs = { p50: this.pct(0.5), p95: this.pct(0.95), n };
    s.playTime = Math.round(s.playTime * 10) / 10;
    const all = readAll().filter((x) => x.id !== s.id);
    all.push(s);
    try { localStorage.setItem(KEY, JSON.stringify(all.slice(-MAX_SESSIONS))); } catch { /* storage full or blocked: drop it */ }
  }
}
