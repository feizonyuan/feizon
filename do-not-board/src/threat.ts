// Progress = threat: lift B indicator and chimes, the call button, the sealed exit.
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { tr } from './i18n';
import { settings } from './settings';
import { rng } from './rng';

export function canLeave(g: Game) { return g.powerRestored && g.flagNum('answered') === 0 && g.tapes.size >= g.totalTapes; }

export function pressLiftCall(g: Game) {
  g.audio.click(0.5); g.rig.shake = 0.15;
  if (g.fusesInstalled === 0) { g.hud.message(tr('liftDead'), 2); return; }
  g.flags.answered = g.flagNum('answered') + 1;
  g.sched.after(1.4, () => { g.chime(new THREE.Vector3(-0.6, 0.4, -46), 0.3); g.rig.shake = 0.3; g.hud.message(tr('liftAnswered'), 3.5); });
  g.save(true);
}

export function chime(g: Game, pos: THREE.Vector3, vol: number) {
  g.audio.liftChime(pos, vol);
  if (settings.captions && !g.hud.subtitlesPlaying) g.hud.subtitles([{ text: tr(pos.y < 0 ? 'sndChimeBelow' : 'sndChime'), secs: 2.6 }], false);
}

export function updateThreat(g: Game, dt: number) {
  const P = g.pz;
  if (g.canLeave() && !g.flags.exitShown && g.state === 'play') { g.flags.exitShown = true; g.audio.bolt(); g.hud.message(tr('exitUnlocked'), 4); }
  g.level.exitMat.color.setRGB(0.25, 0.02, 0.02); // the way you came in stays shut; the roof gate lights instead
  P.setLiftFloor(g.flags.p12Anom === 'indicator' ? 'B3' : g.powerRestored ? (g.flags.liftArrived ? '1' : 'B1') : ['', 'B3', 'B2', 'B1'][Math.min(3, g.fusesInstalled)]);
  if (g.state !== 'play' || g.powerRestored || g.frozenShot >= 0) return;
  // the first chime comes early, with no picture (plan anchor #2); then more often as power returns
  if (!g.flags.chime1) {
    if (g.playTime > 600 || g.fusesInstalled > 0) { g.flags.chime1 = true; g.chime(new THREE.Vector3(-0.6, -14, -46), 0.09); g.chimeT = rng.range(150, 260); }
    return;
  }
  if (g.fusesInstalled === 0) return;
  g.chimeT -= dt;
  if (g.chimeT <= 0) {
    g.chimeT = rng.range(200, 320) / g.fusesInstalled;
    g.chime(new THREE.Vector3(-0.6, -9 + g.fusesInstalled * 2.5, -46), 0.06 + g.fusesInstalled * 0.05);
  }
}
