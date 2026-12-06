// Title screen, settings panel and pause menu (DOM). Settings persist via settings.ts.
import { settings, saveSettings, readSave, readBest, DIFF, type Difficulty, type Quality, type Lang } from './settings';
import { tr } from './i18n';

export interface MenuHooks {
  newGame: () => void;
  continueGame: () => void;
  resume: () => void;
  restart: () => void;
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
    t.innerHTML = `<div class="glitchline"></div><h1>THE HALL</h1><p>BLOCK 14 · CORRIDOR A · 夜間巡回</p>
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
    slider(tr('sDist'), 0, 1, 0.01, () => settings.distortion, (v) => (settings.distortion = v), (v) => `${Math.round(v * 100)}%`);
    slider(tr('sGrain'), 0, 1.5, 0.01, () => settings.grain, (v) => (settings.grain = v), (v) => `${Math.round(v * 100)}%`);
    seg<Difficulty>(tr('sDiff'), (['easy', 'normal', 'nightmare'] as Difficulty[]).map((d) => [d, settings.lang === 'en' ? DIFF[d].label[0] : DIFF[d].label[1]] as [Difficulty, string]), () => settings.difficulty, (v) => (settings.difficulty = v), '');
    seg<Lang>(tr('sLang'), [['zh', '中文'], ['en', 'English']], () => settings.lang, (v) => (settings.lang = v));
    host.appendChild(grid);
    const note = document.createElement('p'); note.className = 'small'; note.textContent = tr('sDiffNote'); host.appendChild(note);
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
      this.btn(tr('restart'), () => this.hooks.restart()),
      this.btn(tr('quitTitle'), () => this.hooks.quitToTitle()),
    );
    o.appendChild(menu);
  }
}
