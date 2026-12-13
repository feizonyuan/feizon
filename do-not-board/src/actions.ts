// World actions: pickups, tapes, doors, valves, breaker, vending, power.
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { type PickupKind } from './corridorBuilder';
import { postUniforms } from './postProcessing';
import { setPortal } from './nav';
import { tr, TAPES, DISPATCH, pick } from './i18n';
import { BREAKER_CODE, PRESSURE_TARGET, PRESSURE_MAX, FUSE_MARKS, type ClueId } from './puzzles';
import { fx } from './rng';

export function take(g: Game, obj: THREE.Object3D, kind: PickupKind) {
  if (!obj.visible) return;
  const gate = obj.userData.gate as (() => boolean) | undefined;
  if (gate && !gate()) return;
  obj.visible = false;
  g.audio.pickup();
  if (kind === 'battery') {
    g.battery = Math.min(100, g.battery + 40);
    g.hud.message(tr('gotBattery'));
  } else if (kind === 'uv') {
    g.hasUV = true;
    g.hud.message(tr('gotUV'), 5);
  } else if (kind === 'tape') {
    const i = obj.userData.tape as number;
    g.tapes.add(i);
    g.playTape(i);
  } else if (kind === 'keycard') {
    g.hasKeycard = true;
    g.hud.message(tr('gotKeycard'));
  } else {
    g.fusesHeld++; g.fusesFound++;
    const mark = FUSE_MARKS[obj.userData.pickupId as string];
    if (mark) { g.hud.message(tr('gotFuseMark', g.fusesFound, `${mark.pos} · ${mark.digit}`), 4); g.addClue(`fuse${mark.pos}` as ClueId, true); }
    else g.hud.message(tr('gotFuse', g.fusesFound));
  }
  g.updateObjective();
  g.save(true);
}

export function playTape(g: Game, i: number) {
  const tape = TAPES[i];
  g.hud.message(tr('gotTape', g.tapes.size), 3);
  const lines = [{ text: pick(tape.title), secs: 2.2 }, ...tape.lines.map((l) => ({ text: pick(l), secs: l[0] }))];
  g.hud.subtitles(lines);
  g.audio.radio(lines.reduce((a, l) => a + l.secs, 0), 0.05, true);
}

export function playDispatch(g: Game) {
  const lines = DISPATCH.map((l) => ({ text: pick(l), secs: l[0] }));
  g.sched.after(2.5, () => {
    if (g.state !== 'play') return;
    g.hud.subtitles(lines);
    let at = g.sched.now; for (const l of lines) { g.rec.note(at, l.text, l.secs); at += l.secs; }
    const total = lines.reduce((a, l) => a + l.secs, 0);
    g.audio.radio(total, 0.06);
    g.sched.after(total + 1, () => g.hud.message(tr('radioTip'), 4));
  });
}

export function swipeCard(g: Game) {
  const L = g.level;
  if (L.secOpening) return;
  if (!g.hasKeycard) { g.audio.click(0.35); g.sched.after(0.12, () => g.audio.click(0.35)); return; }
  g.audio.click(1.4); g.audio.pickup();
  L.secLed.color.setRGB(0.1, 3, 0.3);
  L.secOpening = true;
  setPortal('SEC', true);
  g.hud.message(tr('granted'), 2);
  g.updateObjective();
  g.save(true);
}

export function turnValve(g: Game, i: number) {
  const P = g.pz;
  if (P.sumpDrained || g.valveBusy) { g.audio.click(0.4); return; }
  P.valves[i] = (P.valves[i] + 1) % 4;
  g.audio.valve();
  g.rig.shake = Math.max(g.rig.shake, 0.06);
  const p = P.pressure();
  if (p > PRESSURE_MAX) {
    g.valveBusy = true;
    g.sched.after(0.75, () => {
      g.audio.hiss(); g.hud.flash(); g.rig.shake = 0.5; P.kickNeedle();
      P.valves = [0, 0, 0]; g.mistakes++;
      g.hud.message(tr('relief'), 3);
      g.valveBusy = false;
      g.save(true);
    });
  } else if (p === PRESSURE_TARGET) {
    g.valveBusy = true;
    g.sched.after(1.1, () => {
      P.sumpDrained = true;
      g.audio.drain();
      g.hud.message(tr('drained'), 3.5);
      g.valveBusy = false;
      g.updateObjective();
      g.save(true);
    });
  }
  g.save();
}

export function openLevers(g: Game) {
  if (g.powerRestored) return;
  if (g.sched.now < g.boardLockUntil) { g.audio.click(0.35); g.hud.message(tr('boardReset', Math.ceil(g.boardLockUntil - g.sched.now)), 1.5); return; }
  const P = g.pz;
  g.resetLevers();
  g.openPad({
    len: 3, letters: true, title: tr('kpLever'), pos: g.level.breakerPos, code: BREAKER_CODE, lockSecs: 0,
    onKey: (ch) => { P.leverOn['ABC'.indexOf(ch)] = true; g.audio.clunk(); },
    ok: () => { P.leverLeds.forEach((m) => m.color.setRGB(0.1, 3, 0.4)); g.restorePower(); },
    fail: (typed) => {
      // the board trips: everything drops out and it takes a while to reset.
      // Feedback is coarse (how many levers were in the right slot), so each try teaches something.
      const right = [...typed].filter((c, i) => BREAKER_CODE[i] === c).length;
      const wait = 12 + Math.min(8, g.flagNum('leverTrips') * 2);
      g.flags.leverTrips = g.flagNum('leverTrips') + 1;
      g.boardLockUntil = g.sched.now + wait;
      g.level.powerTarget = 0; g.blackoutLeft = 1.3;
      g.audio.distantBang(); g.hud.flash(); g.rig.shake = 0.6;
      g.hud.message(tr('tripped', right), 4);
      g.closePad();
      g.sched.after(0.35, () => g.resetLevers());
    },
  });
}

export function useVending(g: Game) {
  g.audio.clunk();
  g.vendingUses++;
  const tray = g.level.vendingTray;
  let obj: THREE.Object3D;
  if (g.vendingUses === 1) {
    obj = g.level.makeBattery(tray.x, tray.y, tray.z);
    g.level.addPickup('battery', obj, `battery.vending${g.vendingUses}`);
    g.addPickupInteractable(obj, 'battery');
    g.sched.after(1.1, () => g.hud.message(tr('notDrink'), 3));
  } else {
    obj = g.level.can(tray.x, tray.y - 0.03, tray.z, true, [0xb3261e, 0x1f4fb0, 0xd8c12a][g.vendingUses % 3]);
    g.sched.after(1.1, () => g.hud.message(g.vendingUses === 2 ? tr('iceCold') : tr('another'), 3));
  }
  obj.visible = false;
  g.sched.after(0.9, () => { obj.visible = true; g.rolling.push({ obj, vel: new THREE.Vector3(-0.9, 0, (fx() - 0.5) * 0.3), t: 0 }); });
}

export function insertFuse(g: Game) {
  if (g.powerRestored || g.fusesHeld <= 0) { g.audio.click(0.5); return; }
  g.fusesHeld--; g.fusesInstalled++;
  const slot = g.level.fuseSlots[g.fusesInstalled - 1];
  (slot.material as THREE.MeshBasicMaterial).color.setRGB(0.1, 2.2, 0.4);
  g.audio.click(1); g.audio.click(0.7);
  g.rig.shake = 0.25;
  g.level.powerTarget = 0; g.blackoutLeft = 0.6; g.audio.distantBang();
  // every fuse also feeds lift B's standby circuit: it answers from somewhere below
  const n = g.fusesInstalled;
  g.sched.after(3.5, () => g.chime(new THREE.Vector3(-0.6, -9 + n * 2.5, -46), 0.1 + n * 0.07));
  g.updateObjective();
  g.save(true);
}

export function restorePower(g: Game, silent = false) {
  const L = g.level;
  g.powerRestored = true;
  g.pz.leverOn = [true, true, true];
  g.pz.leverLeds.forEach((m) => m.color.setRGB(0.1, 3, 0.4));
  L.liftLed.color.setRGB(0.1, 3, 0.3);
  const t6 = L.pickups.find((p) => p.id === 'tape.6');
  if (t6 && !g.tapes.has(5)) t6.obj.visible = true;
  L.liftLight.color.set('#A8C96A'); L.liftLamp.emissiveBase?.set('#A8C96A').multiplyScalar(3); // sealed red -> sickly green: it is live now (inspection.ts expects green)
  L.liftLight.intensity = 9;
  g.updateObjective();
  if (silent) { L.liftOpening = true; g.flags.liftArrived = true; return; }
  L.powerTarget = 0; g.blackoutLeft = 1.6;
  g.audio.powerUp();
  g.hud.message(tr('powerRestored'), 4.5);
  g.sched.after(1.6, () => { g.flags.liftArrived = true; g.chime(new THREE.Vector3(-0.6, 1.5, -46), 0.5); });
  g.sched.after(2.4, () => { L.liftOpening = true; g.audio.gateCreak(); });
  g.sched.after(6.5, () => { if (g.state === 'play') { g.audio.stinger(0.35); g.hud.message(tr('liftArrived'), 3.5); } });
  // the first "again": lost in static live, clear on playback (plan anchor #8); then dispatch teaches playback
  g.sched.after(10, () => {
    const live = tr('dispAgainLive');
    g.hud.subtitles([{ text: live, secs: 4.5 }]);
    g.rec.note(g.sched.now, live, 4.5, tr('dispAgainFull'));
    g.audio.radio(4.5, 0.12);
    postUniforms.glitch.value = 0.6;
  });
  g.sched.after(17, () => {
    if (g.flags.heardAgain) return;
    const l = tr('dispReplay');
    g.hud.subtitles([{ text: l, secs: 5 }], false);
    g.rec.note(g.sched.now, l, 5);
    g.audio.radio(5, 0.06);
  });
}
