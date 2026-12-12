// Title screen, settings panel and pause menu (DOM). Settings persist via settings.ts.
import { exportTelemetry, clearTelemetry } from './telemetry';
import { settings, saveSettings, readSave, readBest, exportSave, importSave, DIFF, type Difficulty, type Quality, type Lang } from './settings';
import { tr } from './i18n';

export interface MenuHooks {
  newGame: () => void;
  continueGame: () => void;
  resume: () => void;
  quitToTitle: () => void;
}

function fmtTime(s: number) {
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
export { fmtTime };

export class Menu {
  title = document.getElementById('title')!;
  overlay = document.getElementById('overlay')!;
  constructor(private hooks: MenuHooks) {}

  private btn(label: string, fn: () => void, disabled = false) {
    const b = document.createElement('button');
    b.textContent = label; b.disabled = disabled;
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    return b;
  }

  showTitle() {
    const t = this.title;
    t.style.display = 'flex';
    const save = readSave();
    const best = readBest();
    t.innerHTML = `<div class="glitchline"></div><h1>DO NOT BOARD</h1><p>BLOCK 14 · WEST WING · 夜間巡回</p>
      <p class="small">${tr('tagline')}</p>`;
    const menu = document.createElement('div'); menu.className = 'menu';
    menu.append(
      this.btn(tr('newGame'), () => this.hooks.newGame()),
      this.btn(tr('cont'), () => this.hooks.continueGame(), !save),
      this.btn(tr('settingsT'), () => this.showSettings(t, () => this.showTitle())),
    );
    t.appendChild(menu);
    const keys = document.createElement('div'); keys.className = 'keys'; keys.innerHTML = tr('keys');
    t.appendChild(keys);
    if (best) { const b = document.createElement('div'); b.className = 'best'; b.textContent = `${tr('best')}: ${fmtTime(best.time)} · ${tr('rank')} ${best.rank}`; t.appendChild(b); }
  }
  hideTitle() { this.title.style.display = 'none'; }

  showSettings(host: HTMLElement, back: () => void) {
    host.innerHTML = `<h1 style="font-size:clamp(28px,5vw,60px)">${tr('settingsT')}</h1>`;
    const grid = document.createElement('div'); grid.className = 'settings';
    const slider = (label: string, min: number, max: number, step: number, get: () => number, set: (v: number) => void, fmt = (v: number) => v.toFixed(2)) => {
      const l = document.createElement('div'); l.textContent = label;
      const i = document.createElement('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = String(step); i.value = String(get());
      const v = document.createElement('div'); v.className = 'val'; v.textContent = fmt(get());
      i.addEventListener('input', () => { set(parseFloat(i.value)); v.textContent = fmt(parseFloat(i.value)); saveSettings(); });
      i.addEventListener('click', (e) => e.stopPropagation());
      grid.append(l, i, v);
    };
    const seg = <T extends string>(label: string, opts: [T, string][], get: () => T, set: (v: T) => void, note = '') => {
      const l = document.createElement('div'); l.textContent = label;
      const box = document.createElement('div'); box.className = 'seg';
      const render = () => box.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', opts[k][0] === get()));
      for (const [val, txt] of opts) {
        const b = document.createElement('button'); b.textContent = txt;
        b.addEventListener('click', (e) => { e.stopPropagation(); set(val); saveSettings(); render(); if (label === tr('sLang') || val === 'zh' || val === 'en') this.showSettings(host, back); });
        box.appendChild(b);
      }
      render();
      const n = document.createElement('div'); n.className = 'val'; n.textContent = note;
      grid.append(l, box, n);
    };
    slider(tr('sSens'), 0.3, 2.5, 0.05, () => settings.sensitivity, (v) => (settings.sensitivity = v));
    seg<'y' | 'n'>(tr('sInvert'), [['n', tr('off')], ['y', tr('on')]], () => (settings.invertY ? 'y' : 'n'), (v) => (settings.invertY = v === 'y'));
    slider(tr('sVol'), 0, 1, 0.01, () => settings.volume, (v) => (settings.volume = v), (v) => `${Math.round(v * 100)}%`);
    slider(tr('sBright'), 0.6, 1.8, 0.01, () => settings.brightness, (v) => (settings.brightness = v));
    seg<Quality>(tr('sQuality'), [['low', tr('low')], ['medium', tr('medium')], ['high', tr('high')]], () => settings.quality, (v) => (settings.quality = v));
    seg<'y' | 'n'>(tr('sAutoQ'), [['n', tr('off')], ['y', tr('on')]], () => (settings.autoQuality ? 'y' : 'n'), (v) => (settings.autoQuality = v === 'y'));
    seg<'y' | 'n'>(tr('sIntro'), [['n', tr('off')], ['y', tr('on')]], () => (settings.intro ? 'y' : 'n'), (v) => (settings.intro = v === 'y'));
    slider(tr('sDist'), 0, 1, 0.01, () => settings.distortion, (v) => (settings.distortion = v), (v) => `${Math.round(v * 100)}%`);
    slider(tr('sGrain'), 0, 1.5, 0.01, () => settings.grain, (v) => (settings.grain = v), (v) => `${Math.round(v * 100)}%`);
    slider(tr('sBob'), 0, 1, 0.05, () => settings.headBob, (v) => (settings.headBob = v), (v) => `${Math.round(v * 100)}%`);
    slider(tr('sFov'), 70, 110, 1, () => settings.fov, (v) => (settings.fov = v), (v) => `${Math.round(v)}°`);
    seg<'y' | 'n'>(tr('sPhoto'), [['n', tr('off')], ['y', tr('on')]], () => (settings.photosensitive ? 'y' : 'n'), (v) => (settings.photosensitive = v === 'y'));
    seg<'y' | 'n'>(tr('sCaptions'), [['n', tr('off')], ['y', tr('on')]], () => (settings.captions ? 'y' : 'n'), (v) => (settings.captions = v === 'y'));
    seg<Difficulty>(tr('sDiff'), (['easy', 'normal', 'nightmare'] as Difficulty[]).map((d) => [d, settings.lang === 'en' ? DIFF[d].label[0] : DIFF[d].label[1]] as [Difficulty, string]), () => settings.difficulty, (v) => (settings.difficulty = v), '');
    seg<Lang>(tr('sLang'), [['zh', '中文'], ['en', 'English']], () => settings.lang, (v) => (settings.lang = v));
    host.appendChild(grid);
    const note = document.createElement('p'); note.className = 'small'; note.textContent = tr('sDiffNote'); host.appendChild(note);
    const io = document.createElement('div'); io.className = 'menu'; io.style.cssText = 'flex-direction:row;gap:12px;min-width:0';
    const msg = document.createElement('p'); msg.className = 'small';
    io.append(
      this.btn(tr('saveExport'), () => {
        const txt = exportSave();
        if (!txt) { msg.textContent = tr('saveNone'); return; }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
        a.download = `do-not-board-save-${new Date().toISOString().slice(0, 10)}.json`;
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }),
      this.btn(tr('saveImport'), () => {
        const f = document.createElement('input'); f.type = 'file'; f.accept = 'application/json,.json';
        f.onchange = async () => {
          const file = f.files?.[0]; if (!file) return;
          const ok = importSave(await file.text());
          msg.textContent = ok ? tr('saveImported') : tr('saveBad');
          if (ok && host === this.title) setTimeout(() => this.showTitle(), 900);
        };
        f.click();
      }),
    );
    const tel = document.createElement('div'); tel.className = 'menu'; tel.style.cssText = 'flex-direction:row;gap:12px;min-width:0';
    tel.append(
      this.btn(tr('telExport'), () => {
        const txt = exportTelemetry();
        if (!txt) { msg.textContent = tr('telNone'); return; }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
        a.download = `do-not-board-playtest-${new Date().toISOString().slice(0, 10)}.json`;
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }),
      this.btn(tr('telClear'), () => { clearTelemetry(); msg.textContent = tr('telCleared'); }),
    );
    const telNote = document.createElement('p'); telNote.className = 'small'; telNote.textContent = tr('telNote');
    host.append(io, tel, telNote, msg);
    const menu = document.createElement('div'); menu.className = 'menu'; menu.style.minWidth = '200px';
    menu.append(this.btn(tr('back'), back));
    host.appendChild(menu);
  }

  showPause(extra = '') {
    const o = this.overlay;
    o.style.display = 'flex';
    o.innerHTML = `<h1>${tr('paused')}</h1>${extra}`;
    const menu = document.createElement('div'); menu.className = 'menu';
    menu.append(
      this.btn(tr('resume'), () => this.hooks.resume()),
      this.btn(tr('settingsT'), () => this.showSettings(o, () => this.showPause())),
      this.btn(tr('quitTitle'), () => this.hooks.quitToTitle()),
    );
    o.appendChild(menu);
  }
}
