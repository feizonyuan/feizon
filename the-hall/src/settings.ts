// Player settings, persisted in localStorage (wrapped: storage can be unavailable).
export type Lang = 'zh' | 'en';
export type Difficulty = 'easy' | 'normal' | 'nightmare';
export type Quality = 'low' | 'medium' | 'high';

export interface Settings {
  sensitivity: number; // 0.4 .. 2.0 (multiplier)
  volume: number; // 0 .. 1
  brightness: number; // 0.6 .. 1.6 (exposure multiplier)
  quality: Quality;
  autoQuality: boolean; // lower the render resolution by itself when frames are slow
  intro: boolean; // play the opening sequence before the title screen
  distortion: number; // 0 .. 1 (bodycam lens)
  grain: number; // 0 .. 1.5
  lang: Lang;
  difficulty: Difficulty;
  invertY: boolean;
  // comfort & accessibility
  headBob: number; // 0 .. 1 (walk bob, sway and camera shake)
  fov: number; // vertical degrees, 70 .. 110
  photosensitive: boolean; // no full-screen flashes, lights never flicker faster than ~3 Hz
  captions: boolean; // sound descriptions for important sounds
}

const KEY = 'thehall.settings.v1';
const DEFAULTS: Settings = {
  sensitivity: 1, volume: 0.85, brightness: 1, quality: 'medium', autoQuality: true, intro: true, distortion: 1, grain: 1, lang: 'zh', difficulty: 'normal', invertY: false,
  headBob: 0.6, fov: 100, photosensitive: false, captions: true,
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...DEFAULTS };
}

export const settings: Settings = load();
const listeners: (() => void)[] = [];
export function onSettingsChange(f: () => void) { listeners.push(f); }
export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  for (const f of listeners) f();
}

// Difficulty: torch drain, how often the building browns out, whether the objective line
// carries a nudge toward the next puzzle, and how long dispatch makes you wait between hints. The 'nightmare' key is kept for old saves; it is shown as HARD.
export const DIFF = {
  easy: { drain: 0.5, blackout: 1.6, hints: true, hintWait: 10, label: ['EASY', '简单'] },
  normal: { drain: 1, blackout: 1, hints: false, hintWait: 40, label: ['NORMAL', '普通'] },
  nightmare: { drain: 1.6, blackout: 0.6, hints: false, hintWait: 75, label: ['HARD', '困难'] },
} as const;

// ------------------------------------------------------------------ save game (checkpoint)
// v3: versioned, pickups referenced by stable id. v2 saves (index-based) are migrated on read.
export const SAVE_VERSION = 3;
const SAVE = 'thehall.save.v3';
const SAVE_V2 = 'thehall.save.v2';
const SAVE_BAK = 'thehall.save.v3.bak';
/** Construction order of pickups in the v2 build, used to translate v2 indices into ids. */
const V2_PICKUP_ORDER = ['battery.pump', 'battery.locker', 'fuse.security', 'battery.storage', 'tape.1', 'tape.2', 'tape.3', 'tape.4', 'tape.5', 'tape.6', 'uv.lamp', 'fuse.safe', 'fuse.sump', 'keycard.locker17'];

export interface SaveData {
  v: number;
  taken: string[];
  fusesHeld: number; fusesFound: number; fusesInstalled: number;
  hasKeycard: boolean; secOpen: boolean; storOpen: boolean; vendingUses: number;
  tapes: number[]; battery: number; hasUV: boolean;
  checkpoint: { x: number; z: number; yaw: number; y?: number }; // y: floor height (optional, added with L1)
  powerRestored: boolean;
  puzzles: { safe: boolean; sump: boolean; locker: boolean; valves: number[] };
  clues: string[]; mistakes: number;
  /** Open-ended story/puzzle flags; new content adds keys here instead of new fields. */
  flags: Record<string, number | boolean | string>;
  rng: number;
  time: number; difficulty: Difficulty;
}

/** Upgrade any older save shape to the current version. Returns null if unreadable. */
export function migrateSave(raw: any): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = { ...raw };
  if (!d.v || d.v < 3) {
    d.taken = (Array.isArray(d.taken) ? d.taken : []).map((i: number) => V2_PICKUP_ORDER[i]).filter(Boolean);
    d.flags = {};
    d.rng = 0;
    d.v = 3;
  }
  if (d.v > SAVE_VERSION) return null; // written by a newer build
  d.flags ??= {};
  d.clues ??= [];
  d.mistakes ??= 0;
  d.puzzles ??= { safe: false, sump: false, locker: false, valves: [0, 0, 0] };
  return d as SaveData;
}

export function writeSave(d: SaveData) {
  try {
    // keep the previous good save as a fallback in case this write is interrupted or corrupt
    const prev = localStorage.getItem(SAVE);
    if (prev && parseSave(prev)) localStorage.setItem(SAVE_BAK, prev);
    localStorage.setItem(SAVE, JSON.stringify({ ...d, savedAt: Date.now() }));
    localStorage.removeItem(SAVE_V2);
  } catch { /* ignore */ }
}
function parseSave(r: string | null): SaveData | null {
  if (!r) return null;
  try { return migrateSave(JSON.parse(r)); } catch { return null; }
}
export function readSave(): SaveData | null {
  try {
    return parseSave(localStorage.getItem(SAVE)) ?? parseSave(localStorage.getItem(SAVE_V2)) ?? parseSave(localStorage.getItem(SAVE_BAK));
  } catch { return null; }
}
/** Save as a downloadable file (localStorage can be evicted, e.g. Safari after 7 days). */
export function exportSave(): string | null { const d = readSave(); return d ? JSON.stringify(d, null, 1) : null; }
export function importSave(text: string): boolean {
  const d = parseSave(text);
  if (!d || !Array.isArray(d.taken) || !d.checkpoint) return false;
  writeSave(d);
  return true;
}
export function hasSave() { return readSave() !== null; }
export function clearSave() { try { localStorage.removeItem(SAVE); localStorage.removeItem(SAVE_V2); localStorage.removeItem(SAVE_BAK); } catch { /* ignore */ } }

const BEST = 'thehall.best.v1';
export function readBest(): { time: number; rank: string } | null {
  try { const r = localStorage.getItem(BEST); return r ? JSON.parse(r) : null; } catch { return null; }
}
export function writeBest(b: { time: number; rank: string }) { try { localStorage.setItem(BEST, JSON.stringify(b)); } catch { /* ignore */ } }
