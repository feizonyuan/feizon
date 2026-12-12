// Objective line, TAB field log, and the dispatcher hint radio (H).
import type { Game } from './game';
import { tr, TAPES, pick, type Key } from './i18n';
import { settings } from './settings';
import { CLUE_ORDER } from './puzzles';
import { fmtTime } from './menu';
import { currentPuzzle, PUZZLES } from './hints';

export function callDispatch(g: Game) {
  const e = currentPuzzle(g, g.zoneHere().id);
  let line: string;
  if (!e) line = tr('dispNothing');
  else if (g.sched.now < g.hintReadyAt) { line = tr('dispWait'); g.audio.radio(2.5, 0.1); g.hud.subtitles([{ text: line, secs: 2.5 }]); return; }
  else {
    const k = `hint.${e.id}`, lvl = Math.min(2, g.flagNum(k));
    line = pick(e.hints[lvl]);
    if (g.flagNum(k) < 3) { g.flags[k] = lvl + 1; g.flags.hintsUsed = g.flagNum('hintsUsed') + 1; }
    g.hintReadyAt = g.sched.now + g.diff.hintWait;
    g.save();
  }
  const secs = Math.max(3, line.length * (settings.lang === 'en' ? 0.06 : 0.16));
  g.hud.subtitles([{ text: line, secs }]);
  g.rec.note(g.sched.now, line, secs);
  g.audio.radio(secs, 0.07);
}

export function updateObjective(g: Game) {
  let main: string;
  if (g.powerRestored) main = tr('objLift');
  else if (g.fusesHeld > 0) main = tr('objInsert', g.fusesInstalled);
  else if (g.fusesInstalled >= g.totalFuses) main = tr('objLevers');
  else main = tr('objFind', g.fusesFound);
  const inv = tr('inv', g.fusesHeld, g.fusesInstalled, g.hasKeycard ? '✓' : '—', g.hasUV ? '✓' : '—', g.tapes.size);
  const e = g.diff.hints ? currentPuzzle(g, g.zoneHere().id) : null;
  const h = e ? pick(e.hints[0]).replace(/^[^:：]+[:：]\s*/, '') : null;
  g.objectiveText = `${main}\n${inv}${h ? `\n${tr('hint', h)}` : ''}`;
  g.hud.setObjective(g.objectiveText);
}

export function showLog(g: Game) {
  const esc = (s: string) => s.replace(/</g, '&lt;');
  const clueRows = CLUE_ORDER.filter((id) => g.clues.has(id)).map((id) => `<div>• ${esc(tr(`c_${id}` as Key))}</div>`).join('') || `<div class="dim">${tr('noClues')}</div>`;
  const tapeRows = TAPES.map((t, i) => `<div class="${g.tapes.has(i) ? '' : 'dim'}">${g.tapes.has(i) ? '▶' : '·'} ${g.tapes.has(i) ? pick(t.title) : '— — —'}</div>`).join('');
  const hintRows = PUZZLES.filter((p) => g.flagNum(`hint.${p.id}`) > 0 && p.active(g))
    .map((p) => `<div class="dim">› ${esc(pick(p.hints[Math.min(3, g.flagNum(`hint.${p.id}`)) - 1]))}</div>`).join('');
  const d = settings.lang === 'en' ? g.diff.label[0] : g.diff.label[1];
  g.hud.showLog(`<h3>${tr('logT')}</h3><div>${esc(g.objectiveText).replace(/\n/g, '<br>')}</div><br>`
    + `<div>${tr('cluesT')} ${g.clues.size}/${CLUE_ORDER.length}</div>${clueRows}<br>`
    + (hintRows ? `<div>${tr('hintsT')}</div>${hintRows}<br>` : '')
    + `<div>${tr('tapesFound')} ${g.tapes.size}/${g.totalTapes}</div>${tapeRows}<br><div class="dim">${fmtTime(g.playTime)} · ${d}</div>`);
}
