// Save / load (format v3, see settings.ts).
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { zoneOf, setPortal } from './nav';
import { DIFF, SAVE_VERSION, writeSave, type SaveData } from './settings';
import { CLUE_ORDER, type ClueId } from './puzzles';
import { rng } from './rng';

export function save(g: Game, force = false) {
  if (g.frozenShot >= 0 || g.state === 'ending' || g.state === 'title') return;
  if (!force && g.saveCd > 0) return;
  g.saveCd = 1;
  const L = g.level, P = g.pz;
  if (g.state === 'play') g.checkpoint = { x: g.rig.pos.x, z: g.rig.pos.z, yaw: g.rig.yaw, y: Math.round(g.rig.ground * 100) / 100 };
  const taken = L.pickups.slice(0, g.initialPickups).filter((p) => !p.obj.visible).map((p) => p.id);
  const d: SaveData = {
    v: SAVE_VERSION, taken, flags: { ...g.flags, ...Object.fromEntries(Object.entries(g.director.state).map(([k, v]) => [`anom.${k}`, v])) }, rng: rng.state, fusesHeld: g.fusesHeld, fusesFound: g.fusesFound, fusesInstalled: g.fusesInstalled,
    hasKeycard: g.hasKeycard, secOpen: L.secOpening, storOpen: L.storOpening, vendingUses: g.vendingUses,
    tapes: [...g.tapes], battery: g.battery, hasUV: g.hasUV, checkpoint: g.checkpoint,
    powerRestored: g.powerRestored,
    puzzles: { safe: P.safeOpen, sump: P.sumpDrained, locker: P.lockerOpen, valves: [...P.valves] },
    clues: [...g.clues], mistakes: g.mistakes,
    time: g.playTime, difficulty: g.diffKey,
  };
  writeSave(d);
}

export function load(g: Game, d: SaveData) {
  const L = g.level, P = g.pz;
  g.diffKey = d.difficulty in DIFF ? d.difficulty : 'normal';
  g.diff = DIFF[g.diffKey];
  g.sched.clear();
  const taken = new Set(d.taken);
  for (const p of L.pickups) if (taken.has(p.id)) p.obj.visible = false;
  g.flags = Object.fromEntries(Object.entries(d.flags).filter(([k]) => !k.startsWith('anom.')));
  g.director.restore(Object.fromEntries(Object.entries(d.flags).filter(([k]) => k.startsWith('anom.')).map(([k, v]) => [k.slice(5), v])) as any);
  if (d.rng) rng.state = d.rng;
  g.fusesHeld = d.fusesHeld; g.fusesFound = d.fusesFound; g.fusesInstalled = d.fusesInstalled;
  for (let i = 0; i < g.fusesInstalled; i++) (L.fuseSlots[i].material as THREE.MeshBasicMaterial).color.setRGB(0.1, 2.2, 0.4);
  g.hasKeycard = d.hasKeycard;
  g.hasUV = !!d.hasUV;
  if (d.secOpen) { L.secOpening = true; L.secLed.color.setRGB(0.1, 3, 0.3); setPortal('SEC', true); }
  if (d.storOpen) { L.storOpening = true; L.storLed.color.setRGB(0.1, 3, 0.3); setPortal('STOR', true); }
  const pzs = d.puzzles ?? { safe: false, sump: false, locker: false, valves: [0, 0, 0] };
  if (pzs.safe) { P.safeOpen = true; P.safeT = 1; P.safeLed.color.setRGB(0.1, 3, 0.3); }
  if (pzs.sump) { P.sumpDrained = true; P.waterT = 1; }
  if (pzs.locker) { P.lockerOpen = true; P.lockerT = 1; }
  if (Array.isArray(pzs.valves) && pzs.valves.length === 3) P.valves = pzs.valves.map((v) => ((v | 0) % 4 + 4) % 4);
  g.clues = new Set((d.clues ?? []).filter((c): c is ClueId => (CLUE_ORDER as string[]).includes(c)));
  g.mistakes = d.mistakes ?? 0;
  g.vendingUses = d.vendingUses;
  g.tapes = new Set(d.tapes);
  g.battery = d.battery;
  g.checkpoint = d.checkpoint;
  g.playTime = d.time;
  if (d.powerRestored) g.restorePower(true);
  g.rig.reset(d.checkpoint.x, d.checkpoint.z, d.checkpoint.yaw, d.checkpoint.y ?? 0);
  const zone = zoneOf(d.checkpoint.x, d.checkpoint.z, g.rig.ground + 1);
  g.lastZone = zone.id;
  g.hud.setCamLabel(`CAM 02 / ${zone.label}`);
  g.updateObjective();
}
