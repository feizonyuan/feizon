// P7 — bodycam playback as evidence. The dispatch whiteboard is wiped clean when you look at it.
// The bodycam recorded something else: on playback (R) the board is full, with a symbol legend for
// the B3 substation gate (P9 reads it with the key table from the dispatch desk, P8).
//
// The writing is a separate mesh that is only drawn during playback. It registers when the replayed
// camera actually has the board in frame, so you have to have looked at it and then rewind to it.
// Nothing to brute-force: there is no input here, only noticing.
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { tr } from './i18n';
import { L1_Y } from './nav';

/** Symbol legend for the B3 gate (P9). Index = glyph, value = what it stands for. */
export const GATE_GLYPHS = ['circle', 'triangle', 'square', 'diamond', 'cross', 'wave'] as const;
export const GATE_LEGEND = [3, 1, 6, 2, 5, 4];

const BOARD = { x: 6.4, y: L1_Y + 1.55, z: -23.42, w: 3.2, h: 1.2 };

export function buildBoardWriting(g: Game) {
  const L = g.level;
  const mat = new THREE.MeshBasicMaterial({ map: writingTex(), transparent: true, depthWrite: false, color: new THREE.Color(0.9, 0.9, 0.9) });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), mat);
  m.rotation.y = Math.PI; m.position.set(BOARD.x, BOARD.y, BOARD.z + 0.006); m.visible = false;
  L.root.add(m);
  const center = new THREE.Vector3(BOARD.x, BOARD.y, BOARD.z);
  let said = false;

  L.extraUpdates.push(() => {
    m.visible = g.state === 'replay';
    if (m.visible && !g.flags.sawSymbols) {
      // the replayed camera is the rig camera (override): it has to be close and looking at it
      const cam = g.rig.camera;
      if (cam.position.distanceTo(center) < 6 && g.canSee(center)) {
        g.flags.sawSymbols = true;
        g.addClue('symbols');
        g.hud.message(tr('sawSymbols'), 3.5);
      }
    }
    // first time in the room: dispatch notices the board before you do (and it goes on the recording)
    if (!said && g.flags.dispSeen && g.state === 'play') {
      said = true;
      if (g.flags.sawSymbols) return;
      g.sched.after(5, () => {
        if (g.flags.sawSymbols) return;
        const l = tr('dispBoard');
        g.hud.subtitles([{ text: l, secs: 5 }], false);
        g.rec.note(g.sched.now, l, 5);
        g.audio.radio(5, 0.06);
      });
    }
  });
  return { writing: m };
}

function writingTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384;
  const x = c.getContext('2d')!;
  x.clearRect(0, 0, 1024, 384);
  x.strokeStyle = x.fillStyle = '#1d3f9a'; x.lineCap = 'round'; x.lineJoin = 'round';
  x.font = '700 34px "Comic Sans MS", "Segoe Print", cursive';
  x.fillText('B3 変電所 GATE — 記号', 40, 56);
  x.lineWidth = 3; x.beginPath(); x.moveTo(36, 68); x.lineTo(520, 72); x.stroke();
  const glyph = (k: number, cx: number, cy: number, r: number) => {
    x.lineWidth = 5; x.beginPath();
    switch (GATE_GLYPHS[k]) {
      case 'circle': x.arc(cx, cy, r, 0, Math.PI * 2); break;
      case 'triangle': x.moveTo(cx, cy - r); x.lineTo(cx + r, cy + r * 0.8); x.lineTo(cx - r, cy + r * 0.8); x.closePath(); break;
      case 'square': x.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7); break;
      case 'diamond': x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath(); break;
      case 'cross': x.moveTo(cx - r, cy - r); x.lineTo(cx + r, cy + r); x.moveTo(cx + r, cy - r); x.lineTo(cx - r, cy + r); break;
      case 'wave': x.moveTo(cx - r, cy); x.bezierCurveTo(cx - r * 0.5, cy - r, cx, cy + r, cx + r * 0.2, cy); x.bezierCurveTo(cx + r * 0.5, cy - r, cx + r, cy, cx + r, cy); break;
    }
    x.stroke();
  };
  GATE_GLYPHS.forEach((_, k) => {
    const col = k % 3, row = Math.floor(k / 3);
    const cx = 90 + col * 300, cy = 150 + row * 120;
    glyph(k, cx, cy, 30);
    x.font = '700 52px "Comic Sans MS", "Segoe Print", cursive';
    x.fillText('= ' + GATE_LEGEND[k], cx + 52, cy + 18);
  });
  x.fillStyle = '#a3241c'; x.font = '700 28px "Comic Sans MS", cursive';
  x.fillText('消すな  DON\'T WIPE — T.', 640, 360);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
