import { settings } from './settings';
// Bodycam overlay HUD + game text layers.
export class Hud {
  root: HTMLElement;
  private recDot: HTMLElement;
  private clock: HTMLElement;
  private res: HTMLElement;
  private batt: HTMLElement;
  private battFill: HTMLElement;
  private meterL: HTMLElement;
  private meterR: HTMLElement;
  private prompt: HTMLElement;
  private objective: HTMLElement;
  private msg: HTMLElement;
  private note: HTMLElement;
  private camLabel: HTMLElement;
  private start = new Date(2026, 10, 21, 2, 51, 18).getTime();
  private t0 = performance.now();
  private msgTimer = 0;

  constructor() {
    this.root = document.getElementById('hud')!;
    this.root.innerHTML = `
      <div class="tl">BODYCAM V3.2.1<br>UNIT 4417</div>
      <div class="tr"><span class="rec"><i id="recdot"></i><span id="recword">REC</span></span><br><span id="clock"></span><br><span id="camlabel">CAM 02 / CORRIDOR A</span></div>
      <div class="bl"><span class="batt"><span class="battbody"><span id="battfill"></span></span><span class="battcap"></span></span> <span id="batt">92%</span> &nbsp;<span id="flashcnt"></span><br><span id="res"></span><br>FOV 110°<br>ISO 800</div>
      <div class="br"><div>L <span id="meterL" class="meter"></span></div><div>R <span id="meterR" class="meter"></span></div></div>
      <div id="objective"></div>
      <div id="prompt"></div>
      <div id="msg"></div>
      <div id="note"></div>
      <div id="sub"></div>
      <div id="keypad"><div class="kp-title" id="kp-title">STORAGE · 倉庫</div><div id="kp-disp">_ _ _ _</div><div id="kp-hint"></div></div>
      <div id="log"></div>
      <div id="flashfx"></div>
      <div class="crosshair"></div>`;
    const q = (id: string) => document.getElementById(id)!;
    this.recDot = q('recdot'); this.clock = q('clock'); this.res = q('res'); this.batt = q('batt'); this.battFill = q('battfill');
    this.meterL = q('meterL'); this.meterR = q('meterR'); this.prompt = q('prompt'); this.objective = q('objective');
    this.msg = q('msg'); this.note = q('note'); this.camLabel = q('camlabel');
    this.sub = q('sub'); this.keypadEl = q('keypad'); this.kpDisp = q('kp-disp'); this.kpHint = q('kp-hint'); this.kpTitle = q('kp-title');
    this.logEl = q('log');
    this.flashCnt = q('flashcnt'); this.flashFx = q('flashfx');
  }
  private sub: HTMLElement;
  private keypadEl: HTMLElement;
  private kpDisp: HTMLElement;
  private kpHint: HTMLElement;
  private kpTitle: HTMLElement;
  private logEl: HTMLElement;
  private flashCnt: HTMLElement;
  private flashFx: HTMLElement;
  private subQueue: { text: string; secs: number }[] = [];
  private subT = 0;

  /** Queue subtitle lines (radio dispatch, tapes). */
  subtitles(lines: { text: string; secs: number }[], replace = true) {
    if (replace) { this.subQueue = []; this.subT = 0; }
    this.subQueue.push(...lines);
  }
  get subtitlesPlaying() { return this.subQueue.length > 0; }
  private subLast = performance.now();
  private updateSubs(_dt: number) {
    const now = performance.now(), dt = Math.min(0.5, (now - this.subLast) / 1000); this.subLast = now;
    if (!this.subQueue.length) { this.sub.classList.remove('show'); return; }
    const cur = this.subQueue[0];
    if (this.sub.textContent !== cur.text) this.sub.textContent = cur.text;
    this.sub.classList.add('show');
    this.subT += dt;
    if (this.subT >= cur.secs) { this.subT = 0; this.subQueue.shift(); }
  }
  showKeypad(code: string | null, hint = '', state: '' | 'ok' | 'bad' = '', len = 4, title = '') {
    if (code === null) { this.keypadEl.classList.remove('show'); return; }
    this.keypadEl.classList.add('show');
    if (title) this.kpTitle.textContent = title;
    this.kpDisp.textContent = (code + '_'.repeat(len)).slice(0, len).split('').join(' ');
    this.kpDisp.className = state;
    this.kpHint.textContent = hint;
  }
  get keypadOpen() { return this.keypadEl.classList.contains('show'); }
  showLog(html: string | null) {
    if (html === null) { this.logEl.classList.remove('show'); return; }
    this.logEl.innerHTML = html; this.logEl.classList.add('show');
  }
  /** UV lamp indicator next to the battery: hidden until the lamp is found. */
  setUV(has: boolean, on: boolean) {
    const txt = has ? (on ? 'UV ●' : 'UV ○') : '';
    if (this.flashCnt.textContent !== txt) this.flashCnt.textContent = txt;
    this.flashCnt.style.color = on ? '#b58cff' : '';
    this.flashCnt.style.textShadow = on ? '0 0 6px #8a5cff' : '';
  }
  /** Brief white-out (relief valve blowing, breaker trip). */
  flash() {
    if (settings.photosensitive) return;
    this.flashFx.style.transition = 'none'; this.flashFx.style.opacity = '0.6';
    requestAnimationFrame(() => requestAnimationFrame(() => { this.flashFx.style.transition = 'opacity 0.9s ease-out'; this.flashFx.style.opacity = '0'; }));
  }

  /** The bodycam's clock (what the HUD shows). It runs fast: see timeline.ts. */
  clockTime() { return new Date(this.start + (performance.now() - this.t0)); }

  update(dt: number, levels: [number, number], battery: number, canvasH: number) {
    const now = performance.now();
    this.recDot.style.opacity = Math.floor(now / 500) % 2 ? '0.15' : '1';
    const d = new Date(this.start + (now - this.t0));
    const p = (n: number) => String(n).padStart(2, '0');
    this.clock.textContent = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    this.res.textContent = `${canvasH}P`;
    const b = Math.max(0, Math.round(battery));
    this.batt.textContent = `${b}%`;
    this.battFill.style.width = `${b}%`;
    this.battFill.style.background = b < 20 ? '#ff4a3a' : '#fff';
    const bar = (v: number) => {
      const n = Math.max(0, Math.min(10, Math.round(Math.sqrt(v) * 22)));
      return '█'.repeat(n) + '░'.repeat(10 - n);
    };
    this.meterL.textContent = bar(levels[0]);
    this.meterR.textContent = bar(levels[1]);
    if (this.msgTimer > 0) { this.msgTimer -= dt; if (this.msgTimer <= 0) this.msg.classList.remove('show'); }
    this.updateSubs(dt);
  }

  setPrompt(s: string | null) { this.prompt.textContent = s ?? ''; this.prompt.style.opacity = s ? '1' : '0'; }
  setObjective(s: string) { this.objective.textContent = s; }
  setCamLabel(s: string) { this.camLabel.textContent = s; }
  setPlayback(on: boolean) { document.getElementById('recword')!.textContent = on ? '◀◀ PLAY' : 'REC'; this.root.classList.toggle('playback', on); }
  clearMessage() { this.msg.classList.remove('show'); this.msgTimer = 0; }
  message(s: string, secs = 4) {
    this.msg.textContent = s; this.msg.classList.add('show'); this.msgTimer = secs;
  }
  showNote(lines: string[] | null, close = '[E] close') {
    if (!lines) { this.note.classList.remove('show'); return; }
    this.note.innerHTML = lines.map((l) => `<div>${l.replace(/</g, '&lt;') || '&nbsp;'}</div>`).join('') + `<div class="hint">${close}</div>`;
    this.note.classList.add('show');
  }
  get noteOpen() { return this.note.classList.contains('show'); }
  setVisible(v: boolean) { this.root.style.display = v ? 'block' : 'none'; }
}
