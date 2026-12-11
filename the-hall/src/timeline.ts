// P8 — timeline reconstruction at the dispatch desk (plan §4, simplified version).
//
// A sheet on the desk lists six events from 11/21, scrambled, each with the clock that recorded it
// but not the time. The times are out in the building:
//   6 Tanaka's last radio check  02:05  radio log (this desk)
//   4 locker 23 open on CAM 05   02:12  CCTV stamp (security monitors)
//   3 circuit A trips            02:14  every stopped wall clock
//   1 pump 07 auto-start         02:16  pump controller log (pump room)
//   5 4417 arrives, REC starts   02:51 by the bodycam clock - which runs 15 min fast: 02:36
//   2 call-out to unit 4417      02:44  radio log
// The dispatch wall clock is on the L1 circuit and still running; next to the HUD it shows the camera
// is fast. Without that correction the second group comes out wrong: you were here before the call.
//
// Entered three at a time (the Obra Dinn rule of three): a correct group locks in. A wrong group costs a
// mistake and a short lockout, and says how many cards were in the right place.
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import type { Level } from './corridorBuilder';
import { L1_Y } from './nav';
import { tr } from './i18n';

export const TIMELINE = ['643', '152'];
/** Minutes the bodycam clock runs ahead of the building's clocks. */
export const CAM_FAST_MIN = 15;
const CLOCK = new THREE.Vector3(3.02, L1_Y + 2.55, -27.3);

export function buildTimelineProps(L: Level) {
  const Y = L1_Y;
  L.notes.push({ mesh: L.makeNote(3.85, Y + 0.785, -28.15, 0.1), clue: 'timeSheet', lines: [
    'RECONSTRUCTION — 11/21', 'For corporate. In order.', 'Each has its own clock.', '',
    '1  Pump 07 auto-start', '     (pump controller)', '2  Call-out: unit 4417', '     (radio log)',
    '3  Circuit A trips', '     (stopped wall clocks)', '4  Locker 23 open, CAM 05', '     (CCTV stamp)',
    '5  4417 arrives, REC on', '     (bodycam clock)', '6  Tanaka: last radio check', '     (radio log)' ] });
  L.notes.push({ mesh: L.makeNote(3.85, Y + 0.812, -29.5, -0.15), clue: 'radioLog', lines: [
    'RADIO LOG — 11/21', '', '01:50  T. — round start', '02:05  T. — radio check, OK', '02:44  CALL-OUT: UNIT 4417', '       BLOCK 14, CORRIDOR A', '', '(no further entries)' ] });
  // pump 07 controller on the pump room's east wall, its event log on top
  L.box(L.mats.darkMetal, 7.85, 8.2, 0.95, 1.5, -23.0, -23.6, { collide: true });
  const lcd = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.9, 0.4) });
  L.box(lcd, 7.84, 7.85, 1.25, 1.35, -23.15, -23.45);
  L.notes.push({ mesh: L.makeNote(8.02, 1.505, -23.3, 0.1), clue: 'pumpLog', lines: [
    'PUMP 07 — CONTROLLER LOG', '', '11/21 02:14  MAINS LOST', '11/21 02:16  AUTO START', '             (no operator)', '11/21 02:16  PRESSURE OK' ] });
}

export function wireTimeline(g: Game) {
  const L = g.level;
  // the dispatch wall clock is running (L1 circuit): hands follow the HUD clock minus the camera's error
  const hands = new THREE.Group(); hands.position.copy(CLOCK).add(new THREE.Vector3(0.012, 0, 0)); L.root.add(hands);
  const handMat = new THREE.MeshBasicMaterial({ color: 0x151515 });
  const mk = (len: number, w: number) => {
    const piv = new THREE.Group(); hands.add(piv);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.004, len, w), handMat); m.position.y = len / 2 - 0.01; piv.add(m);
    return piv;
  };
  const hour = mk(0.09, 0.012), minute = mk(0.13, 0.008);
  const real = () => new Date(g.hud.clockTime().getTime() - CAM_FAST_MIN * 60000);
  const fmt = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  L.extraUpdates.push(() => {
    const d = real(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
    // face looks along +x: rotating about x turns the hands clockwise as seen from the room
    minute.rotation.x = (m / 60) * Math.PI * 2;
    hour.rotation.x = (h / 12) * Math.PI * 2;
    if (!g.flags.camFast && g.state === 'play' && g.zoneHere().id === 'DISP'
      && g.rig.camera.position.distanceTo(CLOCK) < 5 && g.canSee(CLOCK)) {
      g.flags.camFast = true;
      g.addClue('camFast');
      g.hud.message(tr('camFast', fmt(d), fmt(g.hud.clockTime())), 4.5);
    }
  });

  const pos = new THREE.Vector3(3.85, L1_Y + 0.9, -27.7);
  g.interactables.push({
    pos, radius: 1.6,
    label: () => (g.flags.timeline ? null : tr('timelineUse')),
    action: () => {
      const stage = g.flagNum('timelineStage');
      g.openPad({
        len: 3, letters: false, pos, code: TIMELINE[stage], lockSecs: 4,
        title: tr(stage === 0 ? 'kpTimeline1' : 'kpTimeline2'), hint: tr('timelineHint'),
        ok: () => {
          if (stage === 0) { g.flags.timelineStage = 1; g.hud.message(tr('timelineHalf'), 3); }
          else { g.flags.timeline = true; g.addClue('timeline'); g.hud.message(tr('timelineDone'), 4.5); }
        },
        fail: (typed) => {
          const right = [...typed].filter((c, i) => TIMELINE[stage][i] === c).length;
          g.hud.message(tr('timelineWrong', right), 3);
        },
      });
    },
  });
}
