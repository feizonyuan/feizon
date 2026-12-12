// Anomaly director v0 (plan §5 "违和导演"). No monster: small, one-off changes to the building that
// happen off-screen, can be confirmed once, and quietly undo themselves after you look away,
// so the player is left with "did I see that?".
//
// Budget: each zone has a few points; micro events cost 1, medium 2–3, heavy 5. Budgets refill slowly.
// Cooldowns: >= 150 s between any two events, >= 12 min between heavy ones. Nothing fires while a
// keypad, note or radio message is up. All randomness is seeded and every event is logged to flags.
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { rng } from './rng';

interface Anomaly {
  id: string;
  zones: string[];
  cost: number;
  /** World point the player has to see for the change to count as confirmed (none = sound only). */
  point?: THREE.Vector3;
  when?: (g: Game) => boolean;
  apply: (g: Game) => void;
  revert?: (g: Game) => void;
}

type Phase = 'idle' | 'applied' | 'confirmed' | 'done';

const BUDGET: Record<string, number> = { A: 6, R1: 3, R2: 3, J: 3, B: 4, LOCK: 4, SEC: 3, STOR: 3, STAIR: 2, BOIL: 4, FIRE: 1, L1H: 2, L1C: 2, DISP: 2, RST: 1, ROOF: 2 };

export class Director {
  private list: Anomaly[] = [];
  private phase: Record<string, Phase> = {};
  private budget: Record<string, number> = { ...BUDGET };
  private cooldown = 0;
  private heavyCd = 0;
  private tick = 0;
  unseenFor = 0;
  private echoLeft = 0;
  /** Event log for playtest analysis: [game seconds, id, phase]. */
  log: [number, string, Phase][] = [];

  constructor(private g: Game) {
    const L = g.level, P = g.pz;
    const lightNear = (x: number, z: number) => {
      let best = L.lights[0], bd = Infinity;
      for (const l of L.lights) { const d = Math.hypot(l.light.position.x - x, l.light.position.z - z); if (d < bd) { bd = d; best = l; } }
      return best;
    };
    const lightOut = (id: string, zones: string[], x: number, z: number): Anomaly => {
      const fl = lightNear(x, z);
      let base = 0;
      return {
        id, zones, cost: 1, point: fl.light.position.clone(),
        apply: () => { base = fl.base; fl.base = 0; },
        revert: () => { fl.base = base; },
      };
    };
    this.list = [
      {
        // the stopped clock has moved on by a minute (only once the safe no longer depends on it)
        id: 'clockTick', zones: ['R1'], cost: 1, point: new THREE.Vector3(5.0, 2.2, -5.02),
        when: (g) => g.pz.safeOpen,
        apply: () => P.setClockMinute(15), revert: () => P.setClockMinute(14),
      },
      {
        id: 'vendingRed', zones: ['A'], cost: 1, point: L.vendingPos.clone().setY(1.9),
        apply: () => L.vendingSignMat.color.setRGB(2.8, 0.35, 0.25), revert: () => L.vendingSignMat.color.setRGB(2.6, 2.6, 2.6),
      },
      lightOut('lightA', ['A', 'J'], 0, -30),
      lightOut('lightB', ['B', 'LOCK'], 12, -40.5),
      {
        id: 'doorFar', zones: ['A', 'B', 'J', 'LOCK', 'STOR'], cost: 2,
        apply: (g) => { g.audio.gateCreak(); g.sched.after(1.2, () => g.audio.distantBang()); },
      },
      {
        // heavy: for a little while, every step gets a second, softer one just behind it
        id: 'echoSteps', zones: ['B', 'A'], cost: 5, when: (g) => g.fusesInstalled >= 1,
        apply: () => { this.echoLeft = 22; },
      },
    ];
    for (const a of this.list) this.phase[a.id] = 'idle';
    // wrap the footstep hook for the echo
    const step = g.rig.onStep;
    g.rig.onStep = (i) => {
      step?.(i);
      if (this.echoLeft > 0) g.sched.after(rng.range(0.12, 0.25), () => g.audio.footstep(i * 0.55, false));
    };
  }

  /** Saved with the game: which events already ran. */
  get state() { return Object.fromEntries(Object.entries(this.phase).filter(([, p]) => p !== 'idle')); }
  restore(s: Record<string, Phase> | undefined) {
    if (!s) return;
    for (const [id, p] of Object.entries(s)) if (id in this.phase) this.phase[id] = p === 'applied' || p === 'confirmed' ? 'done' : p;
  }

  /** Debug/test: fire an event now, ignoring budget and cooldowns. */
  force(id: string) {
    const a = this.list.find((x) => x.id === id);
    if (!a) return this.list.map((x) => x.id);
    a.apply(this.g); this.set(a, a.point ? 'applied' : 'done');
    return this.phase[id];
  }
  phaseOf(id: string) { return this.phase[id]; }

  private set(a: Anomaly, p: Phase) {
    this.phase[a.id] = p;
    this.log.push([Math.round(this.g.playTime), a.id, p]);
  }

  update(dt: number) {
    const g = this.g;
    if (g.state !== 'play') return;
    this.cooldown -= dt; this.heavyCd -= dt;
    if (this.echoLeft > 0) this.echoLeft -= dt;
    for (const z in this.budget) this.budget[z] = Math.min(BUDGET[z], this.budget[z] + dt / 300);

    // confirm / undo active state changes
    for (const a of this.list) {
      const ph = this.phase[a.id];
      if (!a.point || (ph !== 'applied' && ph !== 'confirmed')) continue;
      const seen = g.canSee(a.point) && a.point.distanceTo(g.rig.camera.position) < 9;
      if (ph === 'applied' && seen) { this.set(a, 'confirmed'); this.unseenFor = 0; }
      else if (ph === 'applied' && this.g.playTime - this.appliedAt > 360) { a.revert?.(g); this.set(a, 'done'); } // never noticed: let it go
      else if (ph === 'confirmed') {
        this.unseenFor = seen ? 0 : this.unseenFor + dt;
        if (this.unseenFor > 20) { a.revert?.(g); this.set(a, 'done'); }
      }
    }

    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick = 5;
    if (g.playTime < 240 || this.cooldown > 0) return;
    if (g.padCode !== null || g.hud.noteOpen || g.hud.subtitlesPlaying) return;
    if (this.list.some((a) => this.phase[a.id] === 'applied')) return; // one open change at a time
    const zone = g.zoneHere().id;
    const cands = this.list.filter((a) =>
      this.phase[a.id] === 'idle' && a.zones.includes(zone) && (this.budget[zone] ?? 0) >= a.cost
      && (a.cost < 5 || (this.heavyCd <= 0 && g.playTime > 900)) && (!a.when || a.when(g))
      && (!a.point || (!g.canSee(a.point) && a.point.distanceTo(g.rig.camera.position) > 3)));
    if (!cands.length || !rng.chance(0.35)) return;
    const a = rng.pick(cands);
    a.apply(g);
    this.budget[zone] -= a.cost;
    this.cooldown = rng.range(150, 200);
    if (a.cost >= 5) this.heavyCd = 720;
    this.appliedAt = g.playTime;
    this.set(a, a.point ? 'applied' : 'done');
  }
  private appliedAt = 0;
}
