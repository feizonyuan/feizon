// Opening sequence: plays over the page while the game loads behind it (renderer init, level build and
// shader warm-up take several seconds on a cold start, so this hides most of that wait).
//
//   0  content & photosensitivity warning: any key continues (and unlocks audio); [P] toggles the mode
//   1  studio card
//   2  bodycam power-on: CRT line, self-test terminal, REC
//   3  static burst, title slam
//   4  briefing: the situation in two lines, four cards for the controls, "press any key" once loaded
//
// Holding a key / the mouse (or Esc) skips straight to the briefing; the briefing waits for the game.
// Settings → "Opening sequence" turns it off. Never shown for reference shots or automated runs unless
// the URL has ?intro. Sounds are synthesised here and follow the volume setting; photosensitive mode
// removes the white CRT flash, the big static burst and the title twitches.
import './intro.css';
import { settings, saveSettings } from './settings';
import { tr, type Key } from './i18n';
import { fx } from './rng';

const STUDIO = 'FEIZON';
const HOLD_SECS = 0.85;

const params = new URLSearchParams(location.search);
let ready = false;
addEventListener('thehall:ready', () => { ready = true; });

// The loader blocks the page for a moment at two points (level build, shader warm-up). It does that
// only while the intro shows something static, so the animated part never freezes: see introQuiet().
type Phase = 'off' | 'gate' | 'cine' | 'brief' | 'done';
let phase: Phase = 'off';
let quietAt = 0; // briefing: cards are still sliding in until then
const waiters: (() => void)[] = [];
function setPhase(p: Phase) { phase = p; flushQuiet(); }
function flushQuiet() {
  if (phase === 'cine' || performance.now() < quietAt) return;
  waiters.splice(0).forEach((r) => r());
}
/** Resolves when blocking the main thread won't freeze an animation (at once if there is no intro). */
export function introQuiet(): Promise<void> {
  return new Promise((r) => { waiters.push(r); flushQuiet(); });
}

/** True while the intro hides the whole page: the game need not draw frames nobody sees. */
export function introCovering() { return phase === 'gate' || phase === 'cine' || phase === 'brief'; }

/** Should the intro run on this load? */
export function introWanted() {
  if (params.has('intro')) return true;
  if (params.has('shot') || params.has('nointro') || navigator.webdriver) return false;
  return settings.intro;
}

// ---------------------------------------------------------------- tiny synth
class Sfx {
  ctx: AudioContext | null = null;
  out!: GainNode;
  start() {
    try {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain(); this.out.gain.value = 0.55 * settings.volume; this.out.connect(this.ctx.destination);
    } catch { this.ctx = null; }
  }
  private env(g: GainNode, v: number, a: number, d: number) {
    const t = this.ctx!.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  beep(f = 1400, d = 0.05, v = 0.09) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'square'; o.frequency.value = f; o.connect(g); g.connect(this.out);
    this.env(g, v, 0.003, d); o.start(); o.stop(this.ctx.currentTime + d + 0.05);
  }
  noise(d = 0.6, v = 0.25, f = 2500, q = 0.7) {
    if (!this.ctx) return;
    const n = Math.floor(this.ctx.sampleRate * d), b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = fx() * 2 - 1;
    const s = this.ctx.createBufferSource(), bp = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = b; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    s.connect(bp); bp.connect(g); g.connect(this.out); this.env(g, v, 0.01, d); s.start();
  }
  /** Low hit for the title: a falling sine plus a dull thud of filtered noise. */
  boom() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.6);
    o.connect(g); g.connect(this.out); this.env(g, 0.9, 0.01, 2.6); o.start(); o.stop(t + 3);
    this.noise(0.9, 0.35, 180, 0.5);
  }
  /** Rising whine of the camera powering on. */
  whine() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(400, t); o.frequency.exponentialRampToValueAtTime(9000, t + 1.2);
    o.connect(g); g.connect(this.out); this.env(g, 0.03, 0.2, 1.2); o.start(); o.stop(t + 1.6);
  }
  stop() { const c = this.ctx; this.ctx = null; if (c) setTimeout(() => c.close().catch(() => {}), 3000); }
}

// ---------------------------------------------------------------- sequence
export function runIntro(): Promise<void> {
  if (!introWanted()) return Promise.resolve();
  const sfx = new Sfx();
  const root = el('div', '', ''); root.id = 'intro';
  const calm = () => root.classList.toggle('calm', settings.photosensitive);
  calm();
  const grain = document.createElement('canvas'); grain.className = 'grain'; grain.width = 320; grain.height = 180;
  const stage = el('div', 'stage', '');
  const bars = [el('div', 'bar top', ''), el('div', 'bar bot', '')];
  const skip = el('div', 'skip', `<svg viewBox="0 0 26 26"><circle class="bg" cx="13" cy="13" r="11"/><circle class="fg" cx="13" cy="13" r="11"/></svg><span>${tr('introHold')}</span>`);
  root.append(stage, grain, el('div', 'scan', ''), el('div', 'vig', ''), ...bars, skip);
  document.body.appendChild(root);
  const ring = skip.querySelector('.fg') as SVGCircleElement;

  // film grain, ~12 fps (a burst during the static cut)
  const gx = grain.getContext('2d')!, img = gx.createImageData(320, 180);
  let grainOn = true, lastGrain = 0;
  const drawGrain = (now: number) => {
    if (!grainOn) return;
    if (now - lastGrain > 80) {
      lastGrain = now;
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) { const v = fx() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      gx.putImageData(img, 0, 0);
    }
    requestAnimationFrame(drawGrain);
  };
  requestAnimationFrame(drawGrain);

  // waits that end early when the cinematic is skipped
  let skipped = false;
  const pending = new Set<() => void>();
  const wait = (ms: number) => new Promise<void>((r) => {
    if (skipped) return r();
    const done = () => { pending.delete(done); r(); };
    pending.add(done); setTimeout(done, ms);
  });
  const doSkip = () => { if (skipped) return; skipped = true; [...pending].forEach((f) => f()); };

  // input: phase 'gate' / 'brief' take a press; 'cine' takes a hold (or Esc)
  setPhase('gate');
  let onPress: (() => void) | null = null;
  let holdT = -1;
  const holdTick = (now: number) => {
    if (holdT < 0 || phase !== 'cine') { ring.style.strokeDashoffset = '69.1'; skip.classList.remove('held'); return; }
    const k = Math.min(1, (now - holdT) / 1000 / HOLD_SECS);
    ring.style.strokeDashoffset = String(69.1 * (1 - k)); skip.classList.add('held');
    if (k >= 1) { holdT = -1; doSkip(); ring.style.strokeDashoffset = '69.1'; skip.classList.remove('held'); return; }
    requestAnimationFrame(holdTick);
  };
  const down = (e: KeyboardEvent | PointerEvent) => {
    if (phase === 'done') return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e instanceof KeyboardEvent && e.repeat) return;
    if (phase === 'gate' && e instanceof KeyboardEvent && e.code === 'KeyP') {
      settings.photosensitive = !settings.photosensitive; saveSettings(); calm(); renderGate(); return;
    }
    if (phase === 'cine') {
      if (e instanceof KeyboardEvent && e.code === 'Escape') { doSkip(); return; }
      if (holdT < 0) { holdT = performance.now(); requestAnimationFrame(holdTick); }
      return;
    }
    onPress?.();
  };
  const up = (e: KeyboardEvent | PointerEvent) => { if (phase === 'done') return; e.stopImmediatePropagation(); holdT = -1; };
  addEventListener('keydown', down, true); addEventListener('keyup', up, true);
  root.addEventListener('pointerdown', down); root.addEventListener('pointerup', up); root.addEventListener('pointerleave', up);
  const press = () => new Promise<void>((r) => { onPress = () => { onPress = null; r(); }; });

  // 0. warning
  const renderGate = () => {
    stage.innerHTML = `<div class="warn fade on"><h2>${tr('introWarnT')}</h2><p>${tr('introWarn1')}</p><p>${tr('introWarn2')}</p>
      <p class="opt">${tr('introPhoto', tr(settings.photosensitive ? 'on' : 'off'))}</p><p class="opt">${tr('introPhones')}</p>
      <div class="press">${tr('introPress')}</div></div>`;
  };

  const run = async () => {
    renderGate();
    await press();
    sfx.start(); sfx.beep(900, 0.06);
    setPhase('cine');
    stage.innerHTML = '';
    await wait(500);
    skip.classList.add('on');

    // 1. studio
    if (!skipped) {
      root.classList.add('letterbox');
      stage.innerHTML = `<div class="studio"><div class="rule"></div><div class="name">${STUDIO}</div><div class="pres">${tr('introPresents')}</div></div>`;
      await wait(60);
      stage.querySelectorAll('.studio > *').forEach((n) => n.classList.add('on'));
      sfx.noise(2.2, 0.05, 600, 0.4);
      await wait(2900);
      fadeOut(stage.firstElementChild); await wait(900);
      root.classList.remove('letterbox');
      stage.innerHTML = '';
    }

    // 2. bodycam power-on
    if (!skipped) {
      const crt = el('div', 'crt', ''); stage.appendChild(crt);
      sfx.whine(); await wait(300);
      crt.classList.add('on'); sfx.noise(0.35, 0.2, 5000, 1.2);
      await wait(600);
      const boot = el('div', 'boot', ''), tr2 = el('div', 'hudtr', ''), frame = el('div', 'frame', '<i></i><i></i><i></i><i></i>');
      stage.append(frame, boot, tr2);
      frame.classList.add('on');
      const clock = () => { const d = new Date(Date.UTC(2026, 10, 21, 2, 51, Math.floor(performance.now() / 1000) % 60)); return `2026-11-21 ${d.toISOString().slice(11, 19)}`; };
      tr2.innerHTML = `<div>${clock()}</div><div class="dim">540P · ISO 800</div>`;
      const tick = setInterval(() => { if (tr2.isConnected) tr2.firstElementChild!.textContent = clock(); }, 250);
      const lines: [string, string, string][] = [
        ['head', 'BODYCAM V3.2.1 — FIRMWARE 2019.04', ''],
        ['', 'UNIT ............... ', '<span class="ok">4417</span>'],
        ['', 'SELF-TEST .......... ', '<span class="ok">OK</span>'],
        ['', 'IMAGE SENSOR ....... ', '<span class="ok">OK</span>'],
        ['', 'MICROPHONE ......... ', '<span class="ok">OK</span>'],
        ['', 'BATTERY ............ ', '<span class="ok">92%</span>'],
        ['', 'CLOCK SYNC ......... ', '<span class="bad">DRIFT +15 MIN</span>'],
        ['', 'STORAGE ............ ', '<span class="ok">1 FILE RECOVERED</span>'],
        ['dim', 'DISPATCH LINK ...... ', 'BLOCK 14 / CORRIDOR A'],
      ];
      for (const [cls, a, b] of lines) {
        if (skipped) break;
        const l = el('div', 'l ' + cls, `${a}${b}`); boot.appendChild(l);
        await wait(16); l.classList.add('on');
        sfx.beep(cls === 'head' ? 700 : 1500 + fx() * 300, 0.035, 0.05);
        await wait(cls === 'head' ? 600 : 330);
      }
      if (!skipped) {
        const rec = el('div', 'l rec', `<i></i>REC`); boot.appendChild(rec); await wait(16); rec.classList.add('on');
        sfx.beep(1000, 0.12, 0.08); await wait(160); sfx.beep(1000, 0.12, 0.08);
        const u = el('div', 'l dim', tr('introUnit')); boot.appendChild(u); await wait(16); u.classList.add('on');
        await wait(1500);
      }
      clearInterval(tick);
      stage.innerHTML = '';
    }

    // 3. static, title
    if (!skipped) {
      grain.classList.add('burst'); sfx.noise(0.7, 0.3, 3000, 0.3);
      await wait(650);
      grain.classList.remove('burst');
      root.classList.add('letterbox');
      const letters = [...'THE HALL'].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
      stage.innerHTML = `<div class="ttl"><h1>${letters}</h1><div class="streak"></div><div class="sub">BLOCK 14 · CORRIDOR A · 夜間巡回</div></div>`;
      await wait(40);
      const h = stage.querySelector('h1')!;
      h.classList.add('on'); sfx.boom();
      await wait(500);
      stage.querySelector('.streak')!.classList.add('on');
      await wait(700);
      stage.querySelector('.sub')!.classList.add('on'); h.classList.add('glitch');
      await wait(2600);
      fadeOut(stage.firstElementChild); await wait(900);
    }

    // 4. briefing
    quietAt = performance.now() + 3200; setTimeout(flushQuiet, 3300); // after the cards are in
    setPhase('brief'); holdT = -1;
    skip.classList.remove('on'); root.classList.remove('letterbox');
    const card = (i: number, key: Key, keys: Key) => {
      const [t, p] = tr(key).split('|');
      const k = tr(keys).split('|').map((x) => `<kbd>${x}</kbd>`).join('');
      return `<div class="card"><div class="n">0${i}</div><div class="t">${t}</div><div class="k">${k}</div><p>${p}</p></div>`;
    };
    stage.className = 'stage brief';
    stage.innerHTML = `<div class="head">${tr('introBriefT')}</div><div class="lead">${tr('introLead')}</div>
      <div class="cards">${card(1, 'introC1', 'introC1k')}${card(2, 'introC2', 'introC2k')}${card(3, 'introC3', 'introC3k')}${card(4, 'introC4', 'introC4k')}</div>
      <div class="foot"><div class="line">${tr('introFoot')}</div><div class="go"></div></div>`;
    const step = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)); // not skippable: it's short
    await step(60);
    stage.querySelector('.lead')!.classList.add('on'); sfx.beep(600, 0.08, 0.04);
    await step(700);
    for (const c of stage.querySelectorAll('.card')) { c.classList.add('on'); sfx.noise(0.18, 0.05, 1800 + fx() * 800, 1.5); await step(260); }
    await step(400);
    stage.querySelector('.foot .line')!.classList.add('on');
    const go = stage.querySelector('.go') as HTMLElement;
    go.classList.add('on');
    let pressed = false;
    onPress = () => { pressed = true; };
    while (!ready) { go.innerHTML = `${tr('introLoading')}<span class="ld"></span>`; await step(200); }
    go.textContent = tr('introGo'); go.classList.add('ready');
    if (!pressed) await press();
    onPress = null;

    // out
    setPhase('done');
    sfx.beep(500, 0.18, 0.06); sfx.stop();
    root.classList.add('out');
    await step(850);
    grainOn = false;
    removeEventListener('keydown', down, true); removeEventListener('keyup', up, true);
    root.remove();
  };
  return run();
}

/** Starts as soon as this module is evaluated: main.ts imports it first, before three.js and the level. */
export const introDone = runIntro();

function el(tag: string, cls: string, html: string) {
  const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e;
}
function fadeOut(e: Element | null) {
  if (!(e instanceof HTMLElement)) return;
  e.style.transition = 'opacity .8s ease'; e.style.opacity = '0';
}
