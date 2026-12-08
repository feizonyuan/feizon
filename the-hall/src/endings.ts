// Endings and the record-completeness grade.
import type { Game } from './game';
import { postUniforms } from './postProcessing';
import { tr } from './i18n';
import { settings, clearSave, readBest, writeBest } from './settings';
import { CLUE_ORDER } from './puzzles';
import { fmtTime } from './menu';

export function startEnding(g: Game, kind: 'lift' | 'leave' | 'record' = 'lift') {
  if (g.pad) g.closePad();
  g.endingKind = kind;
  g.sched.clear();
  g.hud.subtitles([]); g.hud.clearMessage(); g.hud.setPrompt(null);
  g.state = 'ending';
  g.endingT = 0;
  g.rig.enabled = false;
  g.audio.presence = 0;
  clearSave();
}

export function recordPct(g: Game) {
  const parts = [g.clues.size / CLUE_ORDER.length, g.tapes.size / g.totalTapes, g.flags.heardAgain ? 1 : 0, g.flags.exposed ? 1 : 0];
  const w = [0.4, 0.3, 0.15, 0.15];
  return Math.round(100 * parts.reduce((a, p, i) => a + p * w[i], 0));
}

export function rank(g: Game) {
  const r = g.recordPct();
  return r >= 95 ? 'S' : r >= 80 ? 'A' : r >= 60 ? 'B' : r >= 40 ? 'C' : 'D';
}

export function updateEnding(g: Game, dt: number) {
  g.endingT += dt;
  const t = g.endingT;
  postUniforms.glitch.value = Math.min(1, t * 0.4);
  postUniforms.staticAmt.value = Math.max(0, (t - 2) * 0.4);
  if (t > 4 && g.overlay.style.display !== 'flex') {
    postUniforms.blackout.value = 1;
    document.exitPointerLock?.();
    const rank = g.rank();
    const best = readBest();
    const order = 'SABCD';
    if (!best || order.indexOf(rank) < order.indexOf(best.rank) || (rank === best.rank && g.playTime < best.time)) writeBest({ time: g.playTime, rank });
    const d = settings.lang === 'en' ? g.diff.label[0] : g.diff.label[1];
    const k = g.endingKind;
    const title = k === 'lift' ? tr('endT') : k === 'leave' ? tr('endLeaveT') : tr('endRecordT');
    const name = k === 'lift' ? tr('endLiftName') : k === 'leave' ? tr('endLeaveName') : tr('endRecordName');
    const body = k === 'lift' ? tr('endBody') : k === 'leave' ? tr('endLeaveBody') : tr('endRecordBody');
    g.showOverlay(`<h1>${title}</h1><p>CAM 02 / ${k === 'lift' ? 'LIFT B' : 'CORRIDOR A'} — 03:${String(10 + Math.floor(g.playTime) % 49).padStart(2, '0')}</p>
      <p class="small">${body}</p>
      <p style="margin-top:1.2em;letter-spacing:.2em">${name}</p>
      <p>${tr('endStats', fmtTime(g.playTime), g.mistakes, g.tapes.size, g.clues.size, CLUE_ORDER.length, g.flagNum('hintsUsed'), d)}</p>
      <p style="font-size:42px;font-weight:900;margin:.3em 0;text-shadow:2px 0 #ff2a1f,-2px 0 #23d6ff">${tr('recordPct', g.recordPct())} · ${rank === 'D' ? tr('rankD') : `${tr('rank')} ${rank}`}</p>
      <p class="small">${tr('playAgain')}</p>`);
  }
}
