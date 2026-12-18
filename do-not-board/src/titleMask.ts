// Opening title, shown once on a new game right after the push down the wing.
// A text mask: the screen goes black except inside the letters of DO NOT BOARD, so the live corridor
// (and lift B at its end) shows only through them. The letters sweep in, settle, darken into a black
// title card with the Chinese title, then the card fades back to the game. Canvas only, no footage.
import { tr } from './i18n';

const SWEEP = 1.6, HOLD = 1.5, DARK = 1.2, CARD = 1.9, FADE = 1.1;
const TOTAL = SWEEP + HOLD + DARK + CARD + FADE;
// heavy, condensed system faces: the thicker the strokes, the more of the scene shows through
const MASK_FONT = '"Impact", "Haettenschweiler", "Arial Black", "Helvetica Neue", "Noto Sans", sans-serif';
const CARD_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC", sans-serif';

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

export class TitleMask {
  private cv: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private t = -1;

  /** true while the title is on screen (the caller holds the camera push meanwhile). */
  get active() { return this.t >= 0; }
  /** 0..1 through the whole title; the camera push holds until the card starts fading. */
  get progress() { return this.t < 0 ? 1 : this.t / TOTAL; }
  get releasing() { return this.t >= SWEEP + HOLD + DARK + CARD; }

  /** The 3D canvas: lifted a little while it shows through the letters, so the corridor reads. */
  scene: HTMLElement | null = null;

  start() {
    if (!this.cv) {
      const cv = document.createElement('canvas');
      cv.id = 'titlemask';
      cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:none';
      // above the HUD, below the title screen and the pause overlay (DOM order)
      document.body.insertBefore(cv, document.getElementById('title'));
      this.cv = cv; this.ctx = cv.getContext('2d');
    }
    this.t = 0;
    this.cv.style.display = 'block';
  }

  stop() {
    this.t = -1;
    if (this.cv) this.cv.style.display = 'none';
    if (this.scene) this.scene.style.filter = '';
  }

  update(dt: number) {
    if (this.t < 0 || !this.cv || !this.ctx) return;
    this.t += dt;
    if (this.t >= TOTAL) { this.stop(); return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(window.innerWidth * dpr), H = Math.round(window.innerHeight * dpr);
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    const c = this.ctx, t = this.t;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, W, H);
    // the last part fades the whole card away and hands the screen back to the game
    const fadeOut = 1 - smooth((t - (SWEEP + HOLD + DARK + CARD)) / FADE);
    this.cv.style.opacity = String(fadeOut);

    // black everywhere
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);

    const tDark = t - SWEEP - HOLD;
    const see = 1 - smooth(tDark / DARK); // how much of the scene the letters still let through
    if (this.scene) this.scene.style.filter = see > 0.001 ? `brightness(${1 + 0.9 * see}) contrast(${1 + 0.15 * see})` : '';
    if (see > 0.001) {
      // sweep: in from the right, oversized, sliding and shrinking to rest a little left of centre
      const k = ease(t / SWEEP);
      const drift = (t - SWEEP) * 0.012; // a slow push once settled, so it never quite stops
      const size = Math.min(H * 0.5, W * 0.215) * (1.55 - 0.55 * k + Math.max(0, drift));
      const x = W * (0.5 + 0.95 * (1 - k));
      c.font = `900 ${size}px ${MASK_FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      // fit the line to the screen width once settled, then stretch it tall: the letters are windows,
      // so the taller they stand the more of the corridor shows (and it evens out fallback fonts)
      const m = c.measureText('DO NOT BOARD');
      const fit = Math.min(1, (W * 0.94) / m.width);
      const glyphH = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || size * 0.72;
      const stretch = Math.min(2.6, Math.max(1.1, (H * 0.46 * (1.55 - 0.55 * k)) / (glyphH * fit)));
      c.save();
      c.translate(x, H * 0.5);
      c.scale(fit, fit * stretch);
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = see;
      c.fillText('DO NOT BOARD', 0, 0);
      c.restore();
    }

    // the card: the Chinese title on black, fading in as the letters close
    const card = smooth((tDark - DARK * 0.55) / 0.9);
    if (card > 0.001) {
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = card;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#e9e9e4';
      const big = Math.min(H * 0.16, W * 0.13);
      c.font = `900 ${big}px ${CARD_FONT}`;
      if ('letterSpacing' in c) (c as any).letterSpacing = `${Math.round(big * 0.12)}px`;
      c.fillText(tr('titleCard'), W / 2, H * 0.47);
      const small = Math.max(11 * dpr, big * 0.13);
      c.font = `500 ${small}px ${MASK_FONT}`;
      if ('letterSpacing' in c) (c as any).letterSpacing = `${Math.round(small * 0.5)}px`;
      c.globalAlpha = card * 0.7;
      c.fillText(tr('titleCardSub'), W / 2, H * 0.47 + big * 0.85);
      if ('letterSpacing' in c) (c as any).letterSpacing = '0px';
    }
  }
}
