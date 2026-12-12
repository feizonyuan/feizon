// window.__debug: console helpers for testing and playtest support.
//   __debug.state()            summary of progress
//   __debug.tp('LOCK')         teleport to a named spot (or tp(x, z, yaw))
//   __debug.give('uv')         fuse | uv | keycard | tapes | clues | battery
//   __debug.solve('safe')      safe | sump | storage | locker | security | fuses | power | all
//   __debug.flag('k', v)       set a story flag
//   __debug.skipTo('padlock')  set everything a puzzle node depends on and go there
//   __debug.noclip() / timeScale(4) / dumpStats() / listFlags()
//   __debug.anom('vendingRed') force an anomaly; __debug.anomLog() lists what fired
import type { Game } from './game';
import { setPortal } from './nav';
import { CLUE_ORDER } from './puzzles';
import { rng } from './rng';

const SPOTS: Record<string, [number, number, number] | [number, number, number, number]> = {
  start: [0, -1.5, 0],
  R1: [4.6, -7.2, Math.PI],
  pump: [7.0, -24.5, -Math.PI / 2],
  breaker: [0.6, -15.6, -Math.PI / 2],
  lift: [-0.6, -44.5, 0],
  B: [6, -40.5, -Math.PI / 2],
  LOCK: [11, -44.5, 0],
  SEC: [18.45, -36, 0],
  STOR: [29, -35, 0],
  BOIL: [45.2, -40.5, -Math.PI / 2],
  FIRE: [22, -37.5, 0],
  L1: [22.5, -27.5, Math.PI / 2, 4],
  DISP: [8.4, -27.2, Math.PI / 2, 4],
  ROOF: [30, -24, Math.PI / 2, 7.9],
};

export function installDebug(g: Game) {
  const G = g as any;
  const L = g.level, P = g.level.pz;
  const pickup = (id: string) => L.pickups.find((p) => p.id === id);
  const take = (id: string) => { const p = pickup(id); if (p && p.obj.visible) { p.obj.userData.gate = undefined; g.take(p.obj, p.kind); } };
  const api = {
    seed: rng.seed,
    state() {
      return {
        fuses: { found: g.fusesFound, held: g.fusesHeld, installed: g.fusesInstalled }, power: g.powerRestored,
        uv: g.hasUV, keycard: g.hasKeycard, tapes: [...g.tapes], clues: [...g.clues], mistakes: g.mistakes,
        puzzles: { safe: P.safeOpen, sump: P.sumpDrained, locker: P.lockerOpen, valves: [...P.valves], storage: L.storOpening, security: L.secOpening },
        flags: { ...g.flags }, time: Math.round(g.playTime), pos: [+g.rig.pos.x.toFixed(2), +g.rig.pos.z.toFixed(2)], ground: +g.rig.ground.toFixed(2),
      };
    },
    tp(a: string | number, z?: number, yaw = 0, y = 0) {
      const s = typeof a === 'string' ? SPOTS[a] : [a, z ?? 0, yaw, y];
      if (!s) return Object.keys(SPOTS);
      g.rig.reset(s[0], s[1], s[2], s[3] ?? 0);
      return s;
    },
    give(what: string) {
      if (what === 'fuse') { g.fusesHeld++; g.fusesFound++; }
      else if (what === 'uv') take('uv.lamp');
      else if (what === 'keycard') { g.hasKeycard = true; const p = pickup('keycard.locker17'); if (p) p.obj.visible = false; }
      else if (what === 'tapes') L.pickups.filter((p) => p.kind === 'tape').forEach((p) => take(p.id));
      else if (what === 'clues') CLUE_ORDER.forEach((c) => g.addClue(c, true));
      else if (what === 'battery') g.battery = 100;
      g.updateObjective();
      return api.state();
    },
    solve(what: string) {
      const all = what === 'all';
      if (all || what === 'safe') { P.safeOpen = true; P.safeT = 1; take('fuse.safe'); }
      if (all || what === 'sump') { P.sumpDrained = true; P.waterT = 1; take('fuse.sump'); }
      if (all || what === 'storage') { L.storOpening = true; setPortal('STOR', true); take('uv.lamp'); }
      if (all || what === 'locker') { P.lockerOpen = true; P.lockerT = 1; take('keycard.locker17'); }
      if (all || what === 'security') { g.hasKeycard = true; L.secOpening = true; setPortal('SEC', true); take('fuse.security'); }
      if (all || what === 'fuses') { while (g.fusesHeld > 0 && g.fusesInstalled < g.totalFuses) g.insertFuse(); }
      if (all || what === 'power') { while (g.fusesInstalled < g.totalFuses) { if (!g.fusesHeld) { g.fusesHeld++; g.fusesFound++; } g.insertFuse(); } g.restorePower(); }
      g.updateObjective();
      return api.state();
    },
    anom(id: string) { return g.director.force(id); },
    anomLog() { return g.director.log; },
    /** Jump to just before a puzzle node: set everything it depends on, then teleport there. */
    skipTo(node: string) {
      const order = ['log', 'safe', 'pump', 'storage', 'lamp', 'uv17', 'padlock', 'security', 'cctv', 'insert', 'levers', 'board', 'timeline', 'lift', 'inspect'];
      const i = order.indexOf(node);
      if (i < 0) return order;
      const past = (n: string) => i > order.indexOf(n);
      if (past('log')) { g.addClue('safe', true); g.addClue('report', true); }
      if (past('safe')) { P.safeOpen = true; P.safeT = 1; take('fuse.safe'); g.addClue('clock', true); }
      if (past('pump')) { P.sumpDrained = true; P.waterT = 1; take('fuse.sump'); }
      if (past('storage')) { L.storOpening = true; setPortal('STOR', true); g.addClue('stor', true); }
      if (past('lamp')) take('uv.lamp');
      if (past('uv17')) g.addClue('uv17', true);
      if (past('padlock')) { P.lockerOpen = true; P.lockerT = 1; take('keycard.locker17'); g.addClue('uv409', true); }
      if (past('security')) { L.secOpening = true; setPortal('SEC', true); }
      if (past('cctv')) { g.flags.sawFootage = true; g.flags.l23Open = true; g.addClue('footage', true); take('fuse.security'); }
      if (past('insert')) while (g.fusesHeld > 0 && g.fusesInstalled < g.totalFuses) g.insertFuse();
      if (past('levers')) g.restorePower();
      if (node === 'board' || past('board')) { g.flags.fireDoor = true; g.flags.dispSeen = true; }
      const l1 = node === 'board' || node === 'timeline';
      if (past('board')) { g.flags.sawSymbols = true; g.addClue('symbols', true); }
      if (past('timeline')) { g.flags.timeline = true; g.flags.timelineStage = 1; g.flags.camFast = true; g.addClue('timeline', true); }
      if (past('lift')) { g.flags.liftCode = true; g.flags.p12Round = 0; g.flags.p12Anom = ''; }
      const at: Record<string, string | [number, number, number]> = {
        log: 'R1', safe: 'R1', pump: 'pump', storage: [29, -40.3, 0], lamp: 'STOR', uv17: 'STOR', padlock: 'LOCK',
        security: [18.45, -40.3, 0], cctv: 'SEC', insert: 'breaker', levers: 'breaker', board: 'DISP', timeline: [5.2, -27.7, Math.PI / 2], lift: 'lift', inspect: 'lift',
      };
      const a = at[node];
      if (typeof a === 'string') api.tp(a); else api.tp(a[0], a[1], a[2], l1 ? 4 : 0);
      g.updateObjective();
      return api.state();
    },
    listFlags() { return { ...g.flags }; },
    noclip(on = true) { g.rig.noclip = on; return on; },
    timeScale(k = 1) { (window as any).__timeScale = k; return k; },
    dumpStats() {
      let meshes = 0, lights = 0, activeLights = 0, casters = 0;
      const mats = new Set<string>();
      L.root.parent!.traverse((o: any) => {
        if (o.isMesh) { meshes++; if (o.castShadow) casters++; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: any) => mats.add(m.uuid)); }
        // lights = what the shaders loop over (visible); pool sources are invisible and counted apart
        if (o.isLight && !o.isAmbientLight && o.visible) { lights++; if (o.intensity > 0) activeLights++; }
      });
      const lz = (window as any).__lightZones;
      return { meshes, materials: mats.size, lights, activeLights, pickups: L.pickups.length, lightZone: lz?.zone ?? '', lightSources: lz?.managed ?? 0, casters, drawCalls: (window as any).__renderer?.info.render.drawCalls ?? 0 };
    },
    flag(k: string, v: number | boolean | string = true) { g.flags[k] = v; return g.flags; },
    /** Advance the game clock without rendering (tests). */
    step(secs: number, dt = 0.05) { for (let t = 0; t < secs; t += dt) { g.update(dt, G.sched.now); g.level.update(dt, G.sched.now); } },
  };
  (window as any).__debug = api;
  return api;
}
