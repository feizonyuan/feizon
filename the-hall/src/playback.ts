// Bodycam playback controller (R) on top of the Recorder in replay.ts.
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { postUniforms } from './postProcessing';
import { tr } from './i18n';

export function startReplay(g: Game) {
  if (g.state !== 'play' || g.padCode !== null) return;
  if (g.rec.span < 4) { g.hud.message(tr('replayEmpty'), 1.6); return; }
  if (g.battery < 5) { g.hud.message(tr('replayLow'), 1.6); return; }
  g.battery -= 3;
  g.state = 'replay';
  g.replay = { t: g.rec.start(), last: g.rec.start(), from: { x: g.rig.pos.x, z: g.rig.pos.z, yaw: g.rig.yaw, pitch: g.rig.pitch }, flash: g.flashOn, uv: g.uvMode };
  g.rig.enabled = false;
  g.hud.setPlayback(true);
  g.hud.setPrompt(null);
  g.hud.message(tr('replayHelp'), 3);
  postUniforms.staticAmt.value = 0.7;
  g.audio.click(0.5);
}

export function scrub(g: Game, d: number) {
  if (!g.replay) return;
  g.replay.t = Math.max(g.rec.start(), Math.min(g.rec.end(), g.replay.t + d));
  g.replay.last = g.replay.t; // don't replay lines we skipped over
  postUniforms.staticAmt.value = 0.5;
}

export function stopReplay(g: Game) {
  const r = g.replay;
  if (!r) return;
  g.replay = null;
  g.state = 'play';
  g.rig.override = null;
  g.rig.enabled = true;
  g.rig.yaw = g.rig.targetYaw = r.from.yaw; g.rig.pitch = g.rig.targetPitch = r.from.pitch;
  g.flashOn = r.flash; g.uvMode = r.uv;
  g.hud.setPlayback(false);
  g.hud.setCamLabel(`CAM 02 / ${g.zoneHere().label}`);
  g.hud.subtitles([]);
  postUniforms.staticAmt.value = 0.6;
  g.lockGrace = 0.5;
}

export function updateReplay(g: Game, dt: number) {
  const r = g.replay!;
  r.t += dt;
  const end = g.rec.end();
  if (r.t >= end) { g.stopReplay(); return; }
  const p = g.rec.sample(r.t)!;
  g.rig.override = { pos: new THREE.Vector3(p.x, p.y, p.z), yaw: p.yaw, pitch: p.pitch };
  g.flashOn = p.flash; g.uvMode = p.uv;
  for (const ev of g.rec.events) {
    if (ev.t > r.last && ev.t <= r.t) {
      g.hud.subtitles([{ text: ev.full ?? ev.text, secs: ev.secs }], false);
      g.audio.radio(ev.secs, ev.full ? 0.05 : 0.04);
      if (ev.full) { g.flags.heardAgain = true; g.hud.message(tr('heardAgain'), 3); }
    }
  }
  r.last = r.t;
  const left = end - r.t;
  g.hud.setCamLabel(`PLAYBACK −${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`);
  postUniforms.staticAmt.value = Math.max(0.04, (postUniforms.staticAmt.value as number) * Math.exp(-dt * 4));
}
