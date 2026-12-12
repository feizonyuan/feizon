// Code-entry panel (keypads, padlock, lever order, incident form): input, lockouts, submit.
import type { Game, Pad } from './game';
import { tr } from './i18n';

export function openPad(g: Game, p: Pad) {
  g.pad = p;
  g.padCode = '';
  g.rig.moveLocked = true;
  g.renderPad();
  g.audio.click(0.8);
}

export function renderPad(g: Game, state: '' | 'ok' | 'bad' = '', hint?: string) {
  const p = g.pad!;
  g.hud.showKeypad(g.padCode ?? '', hint ?? p.hint ?? (p.letters ? tr('leverHint') : tr('keypadHint', p.len)), state, p.len, p.title);
}

export function closePad(g: Game) {
  g.pad = null; g.padCode = null;
  g.rig.moveLocked = false;
  g.hud.showKeypad(null);
}

export function padKey(g: Game, e: KeyboardEvent) {
  if (g.padCode === null || !g.pad) return false;
  const p = g.pad;
  let ch: string | null = null;
  if (p.letters) { if (e.code === 'KeyA' || e.code === 'KeyB' || e.code === 'KeyC') ch = e.code.slice(3); }
  else ch = e.code.startsWith('Digit') ? e.code.slice(5) : e.code.startsWith('Numpad') && /^\d$/.test(e.code.slice(6)) ? e.code.slice(6) : null;
  if (ch !== null && g.sched.now < g.padLockUntil) {
    g.audio.click(0.3);
    g.renderPad('bad', tr('padLocked', Math.ceil(g.padLockUntil - g.sched.now)));
  } else if (ch !== null) {
    if (g.padCode.length < p.len && g.padCode !== 'done') {
      g.padCode += ch; g.audio.click(1.1 + (ch.charCodeAt(0) % 10) * 0.04);
      p.onKey?.(ch, g.padCode);
      g.renderPad();
      if (g.padCode.length === p.len) g.sched.after(0.28, () => g.submitPad());
    }
  } else if (e.code === 'Backspace' && !p.letters) {
    g.padCode = g.padCode.slice(0, -1); g.audio.click(0.7);
    g.renderPad();
  } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
    g.submitPad();
  } else if (e.code === 'KeyE' || e.code === 'Escape') {
    if (p.letters) g.resetLevers();
    g.closePad();
  } else return false;
  return true;
}

export function submitPad(g: Game) {
  const p = g.pad;
  if (!p || g.padCode === null || g.padCode.length < p.len || g.padCode === 'done') return;
  if (g.padCode === p.code) {
    g.renderPad('ok', '✓');
    g.audio.pickup(); g.audio.click(1.5);
    g.padCode = 'done';
    p.ok();
    g.sched.after(0.7, () => { if (g.pad === p) g.closePad(); });
    g.updateObjective();
    g.save(true);
  } else if (p.judgment) {
    g.renderPad('ok', '✓');
    g.audio.click(1.2);
    g.padCode = 'done';
    p.fail(g.padCode);
    g.sched.after(0.7, () => { if (g.pad === p) g.closePad(); });
    g.save(true);
  } else {
    g.renderPad('bad', tr('wrongCode'));
    g.audio.click(0.35); g.sched.after(0.12, () => g.audio.click(0.3));
    g.mistakes++;
    const typed = g.padCode;
    g.padCode = '';
    const lock = p.lockSecs ?? 3;
    g.padLockUntil = g.sched.now + lock;
    p.fail(typed);
    if (g.pad === p) {
      g.renderPad('bad', tr('padLocked', Math.ceil(lock)));
      g.sched.after(lock, () => { if (g.pad === p && g.padCode === '') g.renderPad(); });
    }
  }
}
