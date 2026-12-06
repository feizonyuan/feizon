// Player settings, persisted in localStorage (wrapped: storage can be unavailable).
export type Lang = 'zh' | 'en';
export type Difficulty = 'easy' | 'normal' | 'nightmare';
export type Quality = 'low' | 'medium' | 'high';

export interface Settings {
  sensitivity: number; // 0.4 .. 2.0 (multiplier)
  volume: number; // 0 .. 1
  brightness: number; // 0.6 .. 1.6 (exposure multiplier)
  quality: Quality;
  distortion: number; // 0 .. 1 (bodycam lens)
  grain: number; // 0 .. 1.5
  lang: Lang;
  difficulty: Difficulty;
  invertY: boolean;
}

const KEY = 'thehall.settings.v1';
const DEFAULTS: Settings = {
  sensitivity: 1, volume: 0.85, brightness: 1, quality: 'medium', distortion: 1, grain: 1, lang: 'zh', difficulty: 'normal', invertY: false,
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

export const DIFF = {
  easy: { monster: 0.75, drain: 0.6, blackout: 1.5, flash: 2, label: ['EASY', '简单'] },
  normal: { monster: 1, drain: 1, blackout: 1, flash: 1, label: ['NORMAL', '普通'] },
  nightmare: { monster: 1.3, drain: 1.5, blackout: 0.65, flash: 0, label: ['NIGHTMARE', '噩梦'] },
} as const;

// ------------------------------------------------------------------ save game (checkpoint)
const SAVE = 'thehall.save.v1';
export interface SaveData {
  taken: number[];
  fusesHeld: number; fusesFound: number; fusesInstalled: number;
  hasKeycard: boolean; secOpen: boolean; storOpen: boolean; vendingUses: number;
  tapes: number[]; flashCharges: number; battery: number;
  checkpoint: { x: number; z: number; yaw: number };
  powerRestored: boolean;
  time: number; deaths: number; difficulty: Difficulty;
}
export function writeSave(d: SaveData) { try { localStorage.setItem(SAVE, JSON.stringify(d)); } catch { /* ignore */ } }
export function readSave(): SaveData | null {
  try { const r = localStorage.getItem(SAVE); return r ? JSON.parse(r) : null; } catch { return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE); } catch { /* ignore */ } }

const BEST = 'thehall.best.v1';
export function readBest(): { time: number; rank: string } | null {
  try { const r = localStorage.getItem(BEST); return r ? JSON.parse(r) : null; } catch { return null; }
}
export function writeBest(b: { time: number; rank: string }) { try { localStorage.setItem(BEST, JSON.stringify(b)); } catch { /* ignore */ } }
