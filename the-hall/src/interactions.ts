// Everything the player can point at and press E on.
import { buildInspection } from './inspection';
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { type PickupKind } from './corridorBuilder';
import { setPortal } from './nav';
import { tr, noteLines, type Key } from './i18n';
import { STORAGE_CODE } from './content';
import { SAFE_CODE, LOCKER_CODE, LIFT_CODE, FUSE_MARKS } from './puzzles';
import { signTex } from './proceduralTextures';
import { buildFootage } from './footage';
import { wireUpper } from './upper';
import { wireDispatch } from './dispatch';
import { buildBoardWriting } from './whiteboard';
import { wireTimeline } from './timeline';
import { wireRoof } from './roof';

export function centerOf(g: Game, o: THREE.Object3D) {
  return new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
}

export function addPickupInteractable(g: Game, obj: THREE.Object3D, kind: PickupKind) {
  const key = { fuse: 'pickFuse', battery: 'pickBattery', keycard: 'pickKeycard', tape: 'pickTape', uv: 'pickUV' } as const;
  const gate = obj.userData.gate as (() => boolean) | undefined;
  g.interactables.push({
    pos: g.centerOf(obj), obj, radius: (obj.userData.reach as number) ?? 1.6,
    label: () => (obj.visible && (!gate || gate()) ? tr(key[kind]) : null),
    action: () => g.take(obj, kind),
  });
}

/** P11: a stamped paper tag lying next to each spare fuse (goes with the fuse when taken). */
function tagFuses(g: Game) {
  const L = g.level;
  // which way the player approaches each fuse from, so the tag lies on the near side ([dx, dz])
  const toward: Record<string, [number, number]> = { 'fuse.security': [0, 1], 'fuse.safe': [0, 1], 'fuse.sump': [-1, 0] };
  for (const p of L.pickups) {
    const m = FUSE_MARKS[p.id];
    if (!m) continue;
    const [dx, dz] = toward[p.id] ?? [0, 1];
    p.obj.rotation.y = dz !== 0 ? 0 : Math.PI / 2; // fuse axis across the approach, tag in front of it
    const mat = new THREE.MeshStandardMaterial({ map: signTex([`${m.pos} · ${m.digit}`], '#4a463d', '#efe8d2', 256, 128), roughness: 0.95 });
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.075), mat);
    p.obj.updateMatrixWorld(true);
    const at = p.obj.getWorldPosition(new THREE.Vector3());
    tag.position.set(at.x + dx * 0.095, at.y - 0.031, at.z + dz * 0.095);
    tag.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, dz) + 0.12); // text reads from the approach side
    L.root.add(tag);
    p.obj.attach(tag);
  }
}

/** P11: service panel inside lift B's car. The shutter only closes (ending) with the fuse-tag code. */
function liftPanel(g: Game) {
  const L = g.level;
  const pos = new THREE.Vector3(0.37, 1.3, -45.6);
  L.box(L.mats.black, 0.34, 0.4, 1.12, 1.48, -45.45, -45.75);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 2.2, 0.5) }));
  led.position.set(0.335, 1.42, -45.6); L.root.add(led);
  const insp = buildInspection(g); // P12
  g.interactables.push({
    pos, radius: 1.4,
    label: () => {
      if (!g.powerRestored || L.liftOpen <= 0.7 || g.state !== 'play' || g.flags.inspected) return null;
      return tr(g.flags.liftCode ? 'inspectPanel' : 'liftPanel');
    },
    action: () => {
      if (g.flags.liftCode) { insp.report(); return; }
      g.openPad({
        len: 3, letters: false, title: tr('kpLift'), pos, code: LIFT_CODE,
        ok: () => { g.flags.liftCode = true; insp.start(); },
        fail: () => {},
      });
    },
  });
}

export function buildInteractables(g: Game) {
  const L = g.level, P = g.pz;
  g.footage = buildFootage(g); // moves fuse 3 into locker 23, so before the tags
  tagFuses(g);
  wireUpper(g, g.level.upper);
  wireDispatch(g, g.level.dispatch);
  buildBoardWriting(g); // P7
  wireTimeline(g); // P8
  wireRoof(g, g.level.roof);
  liftPanel(g);
  L.pickups.forEach((p) => g.addPickupInteractable(p.obj, p.kind));
  L.notes.forEach((n) => {
    g.interactables.push({
      pos: n.mesh.position, radius: 1.5, label: () => tr('readNote'),
      action: () => { g.hud.showNote(noteLines(n.lines), tr('noteClose')); g.audio.click(0.6); g.addClue(n.clue); },
    });
  });
  for (const e of P.examines) {
    g.interactables.push({ pos: e.pos, radius: e.radius, label: () => tr(e.label), action: () => { g.hud.message(tr(e.msg), 4.5); g.audio.click(0.5); g.addClue(e.clue); } });
  }
  g.interactables.push({ pos: L.vendingPos, radius: 2.2, label: () => tr('vending'), action: () => g.useVending() });
  g.interactables.push({
    pos: L.breakerPos, radius: 1.8,
    label: () => {
      if (g.powerRestored) return tr('breakerOnline');
      if (g.fusesInstalled >= g.totalFuses) return g.padCode !== null ? null : g.sched.now < g.boardLockUntil ? tr('boardReset', Math.ceil(g.boardLockUntil - g.sched.now)) : tr('breakerLevers');
      if (g.fusesHeld > 0) return tr('insertFuse', g.fusesInstalled);
      return tr('breakerMissing', g.totalFuses - g.fusesInstalled);
    },
    action: () => (g.fusesInstalled >= g.totalFuses ? g.openLevers() : g.insertFuse()),
  });
  g.interactables.push({
    pos: L.secReaderPos, radius: 1.8,
    label: () => (L.secOpening ? null : g.hasKeycard ? tr('swipe') : tr('secDenied')),
    action: () => g.swipeCard(),
  });
  g.interactables.push({
    pos: L.keypadPos, radius: 1.8,
    label: () => (L.storOpening ? null : tr('keypad')),
    action: () => g.openPad({
      len: 4, letters: false, title: tr('kpStor'), pos: L.keypadPos, code: STORAGE_CODE,
      ok: () => { L.storLed.color.setRGB(0.1, 3, 0.3); L.storOpening = true; setPortal('STOR', true); g.hud.message(tr('storOpen'), 2.5); },
      fail: () => {},
    }),
  });
  g.interactables.push({
    pos: P.safePos, radius: 1.7,
    label: () => (P.safeOpen ? null : tr('safePad')),
    action: () => g.openPad({
      len: 4, letters: false, title: tr('kpSafe'), pos: P.safePos, code: SAFE_CODE,
      ok: () => { P.safeOpen = true; P.safeLed.color.setRGB(0.1, 3, 0.3); g.audio.bolt(); g.hud.message(tr('safeOpen'), 2.5); },
      fail: () => {},
    }),
  });
  g.interactables.push({
    pos: P.padlockPos, radius: 1.6,
    label: () => (P.lockerOpen ? null : tr('padlock')),
    action: () => g.openPad({
      len: 3, letters: false, title: tr('kpLock'), pos: P.padlockPos, code: LOCKER_CODE,
      ok: () => { P.lockerOpen = true; g.audio.bolt(); g.sched.after(0.25, () => g.audio.gateCreak()); g.hud.message(tr('lockerOpen'), 2.5); },
      fail: () => {},
    }),
  });
  const names: Key[] = ['red', 'yellow', 'blue'];
  P.valvePos.forEach((pos, i) => {
    g.interactables.push({
      pos, radius: 1.5,
      label: () => (P.sumpDrained ? tr('valveDone') : tr('valve', tr(names[i]), P.pressure())),
      action: () => g.turnValve(i),
    });
  });
  // lift B call button. Tape 3: "Do not answer lift B." Pressing it is answering.
  g.interactables.push({
    pos: L.liftPos, radius: 2.0,
    label: () => (g.powerRestored ? null : tr('liftCall')),
    action: () => g.pressLiftCall(),
  });
  // the sealed door you came in by: it never opens. With a clean record the way out is up (roof.ts)
  g.interactables.push({
    pos: L.exitDoorPos, radius: 1.8,
    label: () => (g.canLeave() ? tr('exitUp') : tr('exitSealed')),
    action: () => { g.audio.click(0.3); g.rig.shake = 0.15; },
  });
  // incident form in security: who tripped breaker A? (tape 4 blames Sato; the clock and report say otherwise)
  const formPos = new THREE.Vector3(16.6, 0.8, -32.55);
  L.makeNote(formPos.x, 0.785, formPos.z, 0.15);
  g.interactables.push({
    pos: formPos, radius: 1.6,
    label: () => (g.tapes.has(3) && g.flags.exposed === undefined ? tr('formFile') : null),
    action: () => g.openPad({
      len: 1, letters: false, title: tr('kpForm'), hint: tr('formHint'), pos: formPos, code: '2', lockSecs: 0, judgment: true,
      ok: () => { g.flags.exposed = true; g.hud.message(tr('formFiled'), 3); },
      fail: () => { g.flags.exposed = false; g.hud.message(tr('formFiled'), 3); },
    }),
  });
}
