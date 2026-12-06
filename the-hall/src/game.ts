// Game rules: objectives, pickups, doors, keypads/padlock/levers, valve puzzle, UV lamp and hidden ink,
// clue journal, tapes, ambient blackouts, save/load, ending, demo tour.
import * as THREE from 'three/webgpu';
import { Level, worldUniforms, type AABB, type PickupKind } from './corridorBuilder';
import { BodycamRig, EYE } from './bodycamRig';
import { AudioSystem } from './audioSystem';
import { Hud } from './hud';
import { postUniforms } from './postProcessing';
import { zoneOf, groundY, setPortal, BASEMENT_Y } from './nav';
import { tr, noteLines, TAPES, DISPATCH, pick, type Key } from './i18n';
import { settings, DIFF, writeSave, clearSave, readBest, writeBest, type SaveData } from './settings';
import { STORAGE_CODE } from './content';
import { SAFE_CODE, LOCKER_CODE, BREAKER_CODE, PRESSURE_TARGET, PRESSURE_MAX, CLUE_ORDER, uvU, type ClueId } from './puzzles';
import { fmtTime } from './menu';

type State = 'title' | 'play' | 'paused' | 'ending' | 'tour';

interface Interactable {
  pos: THREE.Vector3;
  obj?: THREE.Object3D; // dynamic position source
  radius: number;
  label: () => string | null;
  action: () => void;
}

/** A code entry UI bound to something in the world. */
interface Pad {
  len: number;
  letters: boolean;
  title: string;
  pos: THREE.Vector3;
  code: string;
  ok: () => void;
  fail: () => void;
  onKey?: (ch: string, typed: string) => void;
}

export const SHOTS: { pos: [number, number, number]; yaw: number; pitch: number; label: string }[] = [
  { pos: [0, EYE, -1.5], yaw: 0, pitch: -0.02, label: 'CAM 02 / CORRIDOR A' },
  { pos: [1.0, EYE, -7.2], yaw: -Math.PI / 2, pitch: 0.04, label: 'CAM 02 / ROOM 1' },
  { pos: [-0.9, EYE, -11.0], yaw: -0.72, pitch: 0.06, label: 'CAM 02 / SECTION B' },
  { pos: [-1.1, EYE, -13.6], yaw: 1.2, pitch: 0.1, label: 'CAM 02 / WINDOW BAY 4' },
  { pos: [-0.85, EYE, -18.5], yaw: -Math.PI / 2, pitch: -0.06, label: 'CAM 02 / VENDING' },
  { pos: [0.2, EYE, -20.6], yaw: -1.12, pitch: 0.05, label: 'CAM 02 / PUMP ROOM 07' },
  { pos: [0.6, EYE, -40.5], yaw: -Math.PI / 2, pitch: 0.0, label: 'CAM 02 / CORRIDOR B' },
  { pos: [11, EYE, -43.3], yaw: -0.25, pitch: -0.08, label: 'CAM 02 / LOCKER ROOM' },
  { pos: [17, EYE, -37.2], yaw: Math.PI, pitch: -0.08, label: 'CAM 02 / SECURITY' },
  { pos: [45.2, BASEMENT_Y + EYE, -40.5], yaw: -Math.PI / 2 + 0.35, pitch: 0.08, label: 'CAM 02 / BOILER ROOM B2' },
  { pos: [-1.6, EYE, -17.5], yaw: Math.PI / 2, pitch: 0.18, label: 'CAM 02 / WINDOW BAY 5' },
  { pos: [23.85, EYE, -40.4], yaw: 0.0, pitch: 0.06, label: 'CAM 02 / CORRIDOR B — SOUTH' },
  // puzzle close-ups (screenshots / tour)
  { pos: [5.6, EYE, -8.9], yaw: 0.12, pitch: -0.22, label: 'CAM 02 / ROOM 1 — SAFE' },
  { pos: [5.0, EYE, -7.4], yaw: Math.PI, pitch: 0.3, label: 'CAM 02 / ROOM 1 — CLOCK' },
  { pos: [6.95, EYE, -24.5], yaw: -Math.PI / 2, pitch: 0.05, label: 'CAM 02 / PUMP 07 — VALVES' },
  { pos: [3.6, EYE, -25.9], yaw: -1.04, pitch: -0.62, label: 'CAM 02 / PUMP 07 — SUMP' },
  { pos: [11.0, EYE, -43.7], yaw: 0, pitch: -0.12, label: 'CAM 02 / LOCKER 17' },
  { pos: [0.3, EYE, -15.6], yaw: -Math.PI / 2, pitch: 0.22, label: 'CAM 02 / BREAKER' },
  { pos: [11.0, EYE, -48.5], yaw: Math.PI / 2, pitch: 0.0, label: 'CAM 02 / LOCKER ROOM — AISLE' },
];

// bodycam auto-gain: darker zones get more sensor gain (and visibly more noise)
const GAIN: Record<string, number> = { A: 1, R1: 1.05, R2: 1.1, J: 1.35, B: 1.35, LOCK: 1.4, SEC: 1.3, STOR: 1.4, STAIR: 1.5, BOIL: 1.45 };
const FOG: Record<string, number> = { A: 0.03, R1: 0.032, R2: 0.034, J: 0.04, B: 0.036, LOCK: 0.046, SEC: 0.03, STOR: 0.04, STAIR: 0.045, BOIL: 0.052 };

export class Game {
  state: State = 'title';
  fusesHeld = 0;
  fusesFound = 0;
  fusesInstalled = 0;
  hasKeycard = false;
  hasUV = false;
  uvMode = false;
  vendingUses = 0;
  powerRestored = false;
  battery = 92;
  flashOn = false;
  flashlight: THREE.SpotLight;
  tapes = new Set<number>();
  clues = new Set<ClueId>();
  mistakes = 0;
  checkpoint = { x: 0, z: -1.5, yaw: 0 };
  lockGrace = 0;
  exposureGain = 1;
  playTime = 0;
  diff: (typeof DIFF)[keyof typeof DIFF] = DIFF[settings.difficulty];
  diffKey: keyof typeof DIFF = settings.difficulty;
  objectiveText = '';
  onPauseRequest: () => void = () => {};
  overlay: HTMLElement;
  private initialPickups = 0;
  private flashDir = new THREE.Vector3(0, 0, -1);
  private interactables: Interactable[] = [];
  private current: Interactable | null = null;
  private blackoutTimer = 45;
  private blackoutLeft = 0;
  private endingT = 0;
  private tourIdx = 0;
  private tourT = 0;
  private tourFrom: { pos: THREE.Vector3; yaw: number; pitch: number } | null = null;
  private rolling: { obj: THREE.Object3D; vel: THREE.Vector3; t: number }[] = [];
  private wetData: ImageData | null = null;
  private frozenShot = -1;
  private lastZone = 'A';
  private pad: Pad | null = null;
  private padCode: string | null = null;
  private valveBusy = false;
  private saveCd = 0;
  private autosave = 30;

  constructor(
    public level: Level,
    public rig: BodycamRig,
    public audio: AudioSystem,
    public hud: Hud,
    public scene: THREE.Scene,
  ) {
    this.overlay = document.getElementById('overlay')!;
    // chest flashlight (white, or ultraviolet once the UV lamp is clipped on)
    const fl = new THREE.SpotLight('#eef6ff', 0, 22, 0.42, 0.45, 1.6);
    fl.castShadow = true; fl.shadow.mapSize.set(1024, 1024); fl.shadow.bias = -0.0004; fl.shadow.camera.near = 0.2;
    scene.add(fl, fl.target);
    this.flashlight = fl;
    this.initialPickups = level.pickups.length;
    this.buildInteractables();
    this.rig.onStep = (i) => this.audio.footstep(i, this.isWet(this.rig.pos.x, this.rig.pos.z));
    const img = level.tex.floorMacro.image as HTMLCanvasElement;
    try { this.wetData = img.getContext('2d')!.getImageData(0, 0, img.width, img.height); } catch { this.wetData = null; }

    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => { if (e.code === 'Tab') this.hud.showLog(null); });
    this.updateObjective();
  }

  get pz() { return this.level.pz; }

  isWet(x: number, z: number) {
    if (x >= 44) return true; // basement floor is soaked
    if (x > 36) return false; // stairs
    if (!this.wetData) return false;
    const r = this.level.floorRect;
    const u = (x - r.X0) / r.W, v = (r.Z0 - z) / r.D;
    const px = Math.floor(u * this.wetData.width), py = Math.floor(v * this.wetData.height);
    if (px < 0 || py < 0 || px >= this.wetData.width || py >= this.wetData.height) return false;
    return this.wetData.data[(py * this.wetData.width + px) * 4] / 255 > (worldUniforms.wetThreshold.value as number) + 0.03;
  }

  // ------------------------------------------------------------------ clues
  addClue(id: ClueId | undefined | null, quiet = false) {
    if (!id || this.clues.has(id)) return;
    this.clues.add(id);
    if (!quiet) setTimeout(() => { if (this.state === 'play') this.hud.message(tr('clueAdded'), 2.2); }, 2600);
    this.updateObjective();
    this.save();
  }

  // ------------------------------------------------------------------ interactions
  private centerOf(o: THREE.Object3D) {
    return new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  }

  private addPickupInteractable(obj: THREE.Object3D, kind: PickupKind) {
    const key = { fuse: 'pickFuse', battery: 'pickBattery', keycard: 'pickKeycard', tape: 'pickTape', uv: 'pickUV' } as const;
    const gate = obj.userData.gate as (() => boolean) | undefined;
    this.interactables.push({
      pos: this.centerOf(obj), obj, radius: (obj.userData.reach as number) ?? 1.6,
      label: () => (obj.visible && (!gate || gate()) ? tr(key[kind]) : null),
      action: () => this.take(obj, kind),
    });
  }

  buildInteractables() {
    const L = this.level, P = this.pz;
    L.pickups.forEach((p) => this.addPickupInteractable(p.obj, p.kind));
    L.notes.forEach((n) => {
      this.interactables.push({
        pos: n.mesh.position, radius: 1.5, label: () => tr('readNote'),
        action: () => { this.hud.showNote(noteLines(n.lines), tr('noteClose')); this.audio.click(0.6); this.addClue(n.clue); },
      });
    });
    for (const e of P.examines) {
      this.interactables.push({ pos: e.pos, radius: e.radius, label: () => tr(e.label), action: () => { this.hud.message(tr(e.msg), 4.5); this.audio.click(0.5); this.addClue(e.clue); } });
    }
    this.interactables.push({ pos: L.vendingPos, radius: 2.2, label: () => tr('vending'), action: () => this.useVending() });
    this.interactables.push({
      pos: L.breakerPos, radius: 1.8,
      label: () => {
        if (this.powerRestored) return tr('breakerOnline');
        if (this.fusesInstalled >= 3) return this.padCode !== null ? null : tr('breakerLevers');
        if (this.fusesHeld > 0) return tr('insertFuse', this.fusesInstalled);
        return tr('breakerMissing', 3 - this.fusesInstalled);
      },
      action: () => (this.fusesInstalled >= 3 ? this.openLevers() : this.insertFuse()),
    });
    this.interactables.push({
      pos: L.secReaderPos, radius: 1.8,
      label: () => (L.secOpening ? null : this.hasKeycard ? tr('swipe') : tr('secDenied')),
      action: () => this.swipeCard(),
    });
    this.interactables.push({
      pos: L.keypadPos, radius: 1.8,
      label: () => (L.storOpening ? null : tr('keypad')),
      action: () => this.openPad({
        len: 4, letters: false, title: tr('kpStor'), pos: L.keypadPos, code: STORAGE_CODE,
        ok: () => { L.storLed.color.setRGB(0.1, 3, 0.3); L.storOpening = true; setPortal('STOR', true); this.hud.message(tr('storOpen'), 2.5); },
        fail: () => {},
      }),
    });
    this.interactables.push({
      pos: P.safePos, radius: 1.7,
      label: () => (P.safeOpen ? null : tr('safePad')),
      action: () => this.openPad({
        len: 4, letters: false, title: tr('kpSafe'), pos: P.safePos, code: SAFE_CODE,
        ok: () => { P.safeOpen = true; P.safeLed.color.setRGB(0.1, 3, 0.3); this.audio.bolt(); this.hud.message(tr('safeOpen'), 2.5); },
        fail: () => {},
      }),
    });
    this.interactables.push({
      pos: P.padlockPos, radius: 1.6,
      label: () => (P.lockerOpen ? null : tr('padlock')),
      action: () => this.openPad({
        len: 3, letters: false, title: tr('kpLock'), pos: P.padlockPos, code: LOCKER_CODE,
        ok: () => { P.lockerOpen = true; this.audio.bolt(); setTimeout(() => this.audio.gateCreak(), 250); this.hud.message(tr('lockerOpen'), 2.5); },
        fail: () => {},
      }),
    });
    const names: Key[] = ['red', 'yellow', 'blue'];
    P.valvePos.forEach((pos, i) => {
      this.interactables.push({
        pos, radius: 1.5,
        label: () => (P.sumpDrained ? tr('valveDone') : tr('valve', tr(names[i]), P.pressure())),
        action: () => this.turnValve(i),
      });
    });
    this.interactables.push({
      pos: L.liftPos, radius: 2.0,
      label: () => (this.powerRestored ? null : tr('liftNoPower')),
      action: () => { this.audio.click(0.4); this.rig.shake = 0.2; },
    });
  }

  take(obj: THREE.Object3D, kind: PickupKind) {
    if (!obj.visible) return;
    const gate = obj.userData.gate as (() => boolean) | undefined;
    if (gate && !gate()) return;
    obj.visible = false;
    this.audio.pickup();
    if (kind === 'battery') {
      this.battery = Math.min(100, this.battery + 40);
      this.hud.message(tr('gotBattery'));
    } else if (kind === 'uv') {
      this.hasUV = true;
      this.hud.message(tr('gotUV'), 5);
    } else if (kind === 'tape') {
      const i = obj.userData.tape as number;
      this.tapes.add(i);
      this.playTape(i);
    } else if (kind === 'keycard') {
      this.hasKeycard = true;
      this.hud.message(tr('gotKeycard'));
    } else {
      this.fusesHeld++; this.fusesFound++;
      this.hud.message(tr('gotFuse', this.fusesFound));
    }
    this.updateObjective();
    this.save(true);
  }

  private playTape(i: number) {
    const tape = TAPES[i];
    this.hud.message(tr('gotTape', this.tapes.size), 3);
    const lines = [{ text: pick(tape.title), secs: 2.2 }, ...tape.lines.map((l) => ({ text: pick(l), secs: l[0] }))];
    this.hud.subtitles(lines);
    this.audio.radio(lines.reduce((a, l) => a + l.secs, 0), 0.05, true);
  }

  playDispatch() {
    const lines = DISPATCH.map((l) => ({ text: pick(l), secs: l[0] }));
    setTimeout(() => {
      if (this.state !== 'play') return;
      this.hud.subtitles(lines);
      this.audio.radio(lines.reduce((a, l) => a + l.secs, 0), 0.06);
    }, 2500);
  }

  swipeCard() {
    const L = this.level;
    if (L.secOpening) return;
    if (!this.hasKeycard) { this.audio.click(0.35); setTimeout(() => this.audio.click(0.35), 120); return; }
    this.audio.click(1.4); this.audio.pickup();
    L.secLed.color.setRGB(0.1, 3, 0.3);
    L.secOpening = true;
    setPortal('SEC', true);
    this.hud.message(tr('granted'), 2);
    this.updateObjective();
    this.save(true);
  }

  // ------------------------------------------------------------------ pump valves
  private turnValve(i: number) {
    const P = this.pz;
    if (P.sumpDrained || this.valveBusy) { this.audio.click(0.4); return; }
    P.valves[i] = (P.valves[i] + 1) % 4;
    this.audio.valve();
    this.rig.shake = Math.max(this.rig.shake, 0.06);
    const p = P.pressure();
    if (p > PRESSURE_MAX) {
      this.valveBusy = true;
      setTimeout(() => {
        this.audio.hiss(); this.hud.flash(); this.rig.shake = 0.5; P.kickNeedle();
        P.valves = [0, 0, 0]; this.mistakes++;
        this.hud.message(tr('relief'), 3);
        this.valveBusy = false;
        this.save(true);
      }, 750);
    } else if (p === PRESSURE_TARGET) {
      this.valveBusy = true;
      setTimeout(() => {
        P.sumpDrained = true;
        this.audio.drain();
        this.hud.message(tr('drained'), 3.5);
        this.valveBusy = false;
        this.updateObjective();
        this.save(true);
      }, 1100);
    }
    this.save();
  }

  // ------------------------------------------------------------------ keypads, padlock, levers
  private openPad(p: Pad) {
    this.pad = p;
    this.padCode = '';
    this.rig.moveLocked = true;
    this.renderPad();
    this.audio.click(0.8);
  }
  private renderPad(state: '' | 'ok' | 'bad' = '', hint?: string) {
    const p = this.pad!;
    this.hud.showKeypad(this.padCode ?? '', hint ?? (p.letters ? tr('leverHint') : tr('keypadHint', p.len)), state, p.len, p.title);
  }
  private closePad() {
    this.pad = null; this.padCode = null;
    this.rig.moveLocked = false;
    this.hud.showKeypad(null);
  }
  private padKey(e: KeyboardEvent) {
    if (this.padCode === null || !this.pad) return false;
    const p = this.pad;
    let ch: string | null = null;
    if (p.letters) { if (e.code === 'KeyA' || e.code === 'KeyB' || e.code === 'KeyC') ch = e.code.slice(3); }
    else ch = e.code.startsWith('Digit') ? e.code.slice(5) : e.code.startsWith('Numpad') && /^\d$/.test(e.code.slice(6)) ? e.code.slice(6) : null;
    if (ch !== null) {
      if (this.padCode.length < p.len && this.padCode !== 'done') {
        this.padCode += ch; this.audio.click(1.1 + (ch.charCodeAt(0) % 10) * 0.04);
        p.onKey?.(ch, this.padCode);
        this.renderPad();
        if (this.padCode.length === p.len) setTimeout(() => this.submitPad(), 280);
      }
    } else if (e.code === 'Backspace' && !p.letters) {
      this.padCode = this.padCode.slice(0, -1); this.audio.click(0.7);
      this.renderPad();
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      this.submitPad();
    } else if (e.code === 'KeyE' || e.code === 'Escape') {
      if (p.letters) this.resetLevers();
      this.closePad();
    } else return false;
    return true;
  }
  private submitPad() {
    const p = this.pad;
    if (!p || this.padCode === null || this.padCode.length < p.len || this.padCode === 'done') return;
    if (this.padCode === p.code) {
      this.renderPad('ok', '✓');
      this.audio.pickup(); this.audio.click(1.5);
      this.padCode = 'done';
      p.ok();
      setTimeout(() => { if (this.pad === p) this.closePad(); }, 700);
      this.updateObjective();
      this.save(true);
    } else {
      this.renderPad('bad', tr('wrongCode'));
      this.audio.click(0.35); setTimeout(() => this.audio.click(0.3), 120);
      this.mistakes++;
      p.fail();
      this.padCode = '';
      setTimeout(() => { if (this.pad === p && this.padCode === '') this.renderPad(); }, 800);
    }
  }

  private openLevers() {
    if (this.powerRestored) return;
    const P = this.pz;
    this.resetLevers();
    this.openPad({
      len: 3, letters: true, title: tr('kpLever'), pos: this.level.breakerPos, code: BREAKER_CODE,
      onKey: (ch) => { P.leverOn['ABC'.indexOf(ch)] = true; this.audio.clunk(); },
      ok: () => { P.leverLeds.forEach((m) => m.color.setRGB(0.1, 3, 0.4)); this.restorePower(); },
      fail: () => {
        // the board trips: everything drops out for a moment
        this.level.powerTarget = 0; this.blackoutLeft = 1.3;
        this.audio.distantBang(); this.hud.flash(); this.rig.shake = 0.6;
        this.hud.message(tr('tripped'), 3);
        setTimeout(() => this.resetLevers(), 350);
      },
    });
  }
  private resetLevers() { if (!this.powerRestored) this.pz.leverOn = [false, false, false]; }

  useVending() {
    this.audio.clunk();
    this.vendingUses++;
    const tray = this.level.vendingTray;
    let obj: THREE.Object3D;
    if (this.vendingUses === 1) {
      obj = this.level.makeBattery(tray.x, tray.y, tray.z);
      this.level.addPickup('battery', obj);
      this.addPickupInteractable(obj, 'battery');
      setTimeout(() => this.hud.message(tr('notDrink'), 3), 1100);
    } else {
      obj = this.level.can(tray.x, tray.y - 0.03, tray.z, true, [0xb3261e, 0x1f4fb0, 0xd8c12a][this.vendingUses % 3]);
      setTimeout(() => this.hud.message(this.vendingUses === 2 ? tr('iceCold') : tr('another'), 3), 1100);
    }
    obj.visible = false;
    setTimeout(() => { obj.visible = true; this.rolling.push({ obj, vel: new THREE.Vector3(-0.9, 0, (Math.random() - 0.5) * 0.3), t: 0 }); }, 900);
  }

  insertFuse() {
    if (this.powerRestored || this.fusesHeld <= 0) { this.audio.click(0.5); return; }
    this.fusesHeld--; this.fusesInstalled++;
    const slot = this.level.fuseSlots[this.fusesInstalled - 1];
    (slot.material as THREE.MeshBasicMaterial).color.setRGB(0.1, 2.2, 0.4);
    this.audio.click(1); this.audio.click(0.7);
    this.rig.shake = 0.25;
    this.level.powerTarget = 0; this.blackoutLeft = 0.6; this.audio.distantBang();
    this.updateObjective();
    this.save(true);
  }

  restorePower(silent = false) {
    const L = this.level;
    this.powerRestored = true;
    this.pz.leverOn = [true, true, true];
    this.pz.leverLeds.forEach((m) => m.color.setRGB(0.1, 3, 0.4));
    L.liftLed.color.setRGB(0.1, 3, 0.3);
    L.liftLight.intensity = 9;
    this.updateObjective();
    if (silent) { L.liftOpening = true; return; }
    L.powerTarget = 0; this.blackoutLeft = 1.6;
    this.audio.powerUp();
    this.hud.message(tr('powerRestored'), 4.5);
    setTimeout(() => { L.liftOpening = true; this.audio.gateCreak(); }, 1800);
    setTimeout(() => { if (this.state === 'play') { this.audio.stinger(0.35); this.hud.message(tr('liftArrived'), 3.5); } }, 6500);
  }

  // ------------------------------------------------------------------ objectives & log
  private nextHint(): Key | null {
    const L = this.level, P = this.pz, c = this.clues;
    if (this.powerRestored) return null;
    if (this.fusesInstalled >= 3) return c.has('uvCab') ? null : 'h_cab';
    if (this.fusesHeld > 0) return null;
    if (!P.safeOpen) return c.has('safe') ? 'h_safe' : 'h_note';
    if (!P.sumpDrained) return 'h_pump';
    if (!L.storOpening) return 'h_stor';
    if (!this.hasUV || (!c.has('uv409') && !this.hasKeycard)) return 'h_uv';
    if (!this.hasKeycard) return 'h_locker';
    if (!L.secOpening) return 'h_sec';
    return null;
  }

  updateObjective() {
    let main: string;
    if (this.powerRestored) main = tr('objLift');
    else if (this.fusesHeld > 0) main = tr('objInsert', this.fusesInstalled);
    else if (this.fusesInstalled >= 3) main = tr('objLevers');
    else main = tr('objFind', this.fusesFound);
    const inv = tr('inv', this.fusesHeld, this.fusesInstalled, this.hasKeycard ? '✓' : '—', this.hasUV ? '✓' : '—', this.tapes.size);
    const h = this.diff.hints ? this.nextHint() : null;
    this.objectiveText = `${main}\n${inv}${h ? `\n${tr('hint', tr(h))}` : ''}`;
    this.hud.setObjective(this.objectiveText);
  }

  private showLog() {
    const esc = (s: string) => s.replace(/</g, '&lt;');
    const clueRows = CLUE_ORDER.filter((id) => this.clues.has(id)).map((id) => `<div>• ${esc(tr(`c_${id}` as Key))}</div>`).join('') || `<div class="dim">${tr('noClues')}</div>`;
    const tapeRows = TAPES.map((t, i) => `<div class="${this.tapes.has(i) ? '' : 'dim'}">${this.tapes.has(i) ? '▶' : '·'} ${this.tapes.has(i) ? pick(t.title) : '— — —'}</div>`).join('');
    const d = settings.lang === 'en' ? this.diff.label[0] : this.diff.label[1];
    this.hud.showLog(`<h3>${tr('logT')}</h3><div>${esc(this.objectiveText).replace(/\n/g, '<br>')}</div><br>`
      + `<div>${tr('cluesT')} ${this.clues.size}/${CLUE_ORDER.length}</div>${clueRows}<br>`
      + `<div>${tr('tapesFound')} ${this.tapes.size}/6</div>${tapeRows}<br><div class="dim">${fmtTime(this.playTime)} · ${d}</div>`);
  }

  // ------------------------------------------------------------------ input
  onKey(e: KeyboardEvent) {
    if (this.state === 'play') {
      if (this.padKey(e)) { e.preventDefault(); return; }
      if (e.code === 'KeyE') {
        if (this.hud.noteOpen) { this.hud.showNote(null); return; }
        if (this.current) this.current.action();
      } else if (e.code === 'KeyF') {
        if (this.battery <= 0) { this.hud.message(tr('battDepleted'), 2); return; }
        this.flashOn = !this.flashOn; this.audio.click(this.flashOn ? 1.2 : 0.8);
      } else if (e.code === 'KeyQ') {
        this.toggleUV();
      } else if (e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) this.showLog();
      } else if (e.code === 'Escape') {
        this.hud.showNote(null);
      }
    }
    if (e.code === 'KeyC' && (this.state === 'play' || this.state === 'tour') && this.padCode === null) this.toggleTour();
  }

  toggleUV() {
    if (!this.hasUV) { this.hud.message(tr('noUV'), 1.5); this.audio.click(0.4); return; }
    this.uvMode = !this.uvMode;
    if (this.uvMode && !this.flashOn && this.battery > 0) this.flashOn = true;
    this.audio.click(this.uvMode ? 1.6 : 0.9);
    this.hud.message(tr(this.uvMode ? 'uvOn' : 'uvOff'), 1.2);
  }

  toggleTour() {
    if (this.state === 'tour') {
      this.state = 'play';
      this.rig.override = null;
      this.rig.enabled = true;
      this.rig.ground = groundY(this.rig.pos.x, this.rig.pos.z);
      this.hud.message(tr('manual'), 1.5);
    } else {
      this.state = 'tour';
      this.rig.enabled = false;
      this.tourIdx = 0; this.tourT = 0;
      this.tourFrom = { pos: this.rig.camera.position.clone(), yaw: this.rig.yaw, pitch: this.rig.pitch };
      this.hud.message(tr('autoPatrol'), 2.5);
    }
  }

  /** Freeze the camera at a reference shot (used for ?shot=N screenshots). */
  freezeShot(i: number) {
    this.frozenShot = i;
    const s = SHOTS[i];
    this.rig.override = { pos: new THREE.Vector3(...s.pos), yaw: s.yaw, pitch: s.pitch };
    this.rig.pos.set(s.pos[0], 0, s.pos[2]);
    this.hud.setCamLabel(s.label);
  }

  // ------------------------------------------------------------------ save / load
  save(force = false) {
    if (this.frozenShot >= 0 || this.state === 'ending' || this.state === 'title') return;
    if (!force && this.saveCd > 0) return;
    this.saveCd = 1;
    const L = this.level, P = this.pz;
    if (this.state === 'play') this.checkpoint = { x: this.rig.pos.x, z: this.rig.pos.z, yaw: this.rig.yaw };
    const taken: number[] = [];
    for (let i = 0; i < this.initialPickups; i++) if (!L.pickups[i].obj.visible) taken.push(i);
    const d: SaveData = {
      taken, fusesHeld: this.fusesHeld, fusesFound: this.fusesFound, fusesInstalled: this.fusesInstalled,
      hasKeycard: this.hasKeycard, secOpen: L.secOpening, storOpen: L.storOpening, vendingUses: this.vendingUses,
      tapes: [...this.tapes], battery: this.battery, hasUV: this.hasUV, checkpoint: this.checkpoint,
      powerRestored: this.powerRestored,
      puzzles: { safe: P.safeOpen, sump: P.sumpDrained, locker: P.lockerOpen, valves: [...P.valves] },
      clues: [...this.clues], mistakes: this.mistakes,
      time: this.playTime, difficulty: this.diffKey,
    };
    writeSave(d);
  }

  load(d: SaveData) {
    const L = this.level, P = this.pz;
    this.diffKey = d.difficulty in DIFF ? d.difficulty : 'normal';
    this.diff = DIFF[this.diffKey];
    for (const i of d.taken) if (L.pickups[i]) L.pickups[i].obj.visible = false;
    this.fusesHeld = d.fusesHeld; this.fusesFound = d.fusesFound; this.fusesInstalled = d.fusesInstalled;
    for (let i = 0; i < this.fusesInstalled; i++) (L.fuseSlots[i].material as THREE.MeshBasicMaterial).color.setRGB(0.1, 2.2, 0.4);
    this.hasKeycard = d.hasKeycard;
    this.hasUV = !!d.hasUV;
    if (d.secOpen) { L.secOpening = true; L.secLed.color.setRGB(0.1, 3, 0.3); setPortal('SEC', true); }
    if (d.storOpen) { L.storOpening = true; L.storLed.color.setRGB(0.1, 3, 0.3); setPortal('STOR', true); }
    const pzs = d.puzzles ?? { safe: false, sump: false, locker: false, valves: [0, 0, 0] };
    if (pzs.safe) { P.safeOpen = true; P.safeT = 1; P.safeLed.color.setRGB(0.1, 3, 0.3); }
    if (pzs.sump) { P.sumpDrained = true; P.waterT = 1; }
    if (pzs.locker) { P.lockerOpen = true; P.lockerT = 1; }
    if (Array.isArray(pzs.valves) && pzs.valves.length === 3) P.valves = pzs.valves.map((v) => ((v | 0) % 4 + 4) % 4);
    this.clues = new Set((d.clues ?? []).filter((c): c is ClueId => (CLUE_ORDER as string[]).includes(c)));
    this.mistakes = d.mistakes ?? 0;
    this.vendingUses = d.vendingUses;
    this.tapes = new Set(d.tapes);
    this.battery = d.battery;
    this.checkpoint = d.checkpoint;
    this.playTime = d.time;
    if (d.powerRestored) this.restorePower(true);
    this.rig.reset(d.checkpoint.x, d.checkpoint.z, d.checkpoint.yaw);
    this.lastZone = zoneOf(d.checkpoint.x, d.checkpoint.z).id;
    this.hud.setCamLabel(`CAM 02 / ${zoneOf(d.checkpoint.x, d.checkpoint.z).label}`);
    this.updateObjective();
  }

  // ------------------------------------------------------------------ main update
  update(dt: number, t: number) {
    const L = this.level;
    if (this.state === 'tour') this.updateTour(dt);
    if (this.frozenShot >= 0) this.freezeShot(this.frozenShot);
    if (this.state === 'play') {
      this.playTime += dt;
      this.autosave -= dt;
      if (this.autosave <= 0) { this.autosave = 30; this.save(true); }
    }
    this.saveCd -= dt;
    this.hud.setUV(this.hasUV, this.uvMode && this.flashOn);

    // brown-outs: the old substation still sags now and then
    if (this.blackoutLeft > 0) {
      this.blackoutLeft -= dt;
      if (this.blackoutLeft <= 0) L.powerTarget = 1;
    } else if (this.state === 'play' && this.fusesFound > 0 && this.frozenShot < 0) {
      this.blackoutTimer -= dt;
      if (this.blackoutTimer <= 0) {
        this.blackoutTimer = ((this.powerRestored ? 25 : 35) + Math.random() * 35) * this.diff.blackout;
        L.powerTarget = 0.0; this.blackoutLeft = 0.6 + Math.random() * 0.9;
        if (Math.random() < 0.5) this.audio.distantBang();
      }
    }

    // zone mood: camera label, fog, rain level
    const zone = zoneOf(this.rig.pos.x, this.rig.pos.z);
    if (this.state !== 'tour' && this.frozenShot < 0 && zone.id !== this.lastZone) {
      this.lastZone = zone.id;
      this.hud.setCamLabel(`CAM 02 / ${zone.label}`);
      this.save();
    }
    const fog = this.scene.fog as THREE.FogExp2;
    fog.density += ((FOG[zone.id] ?? 0.035) - fog.density) * Math.min(1, dt * 1.5);
    this.exposureGain += ((GAIN[zone.id] ?? 1) - this.exposureGain) * Math.min(1, dt * 0.8);
    postUniforms.grain.value = 0.075 * (0.6 + this.exposureGain * 0.4) * settings.grain;
    const px = this.rig.pos.x, pz = this.rig.pos.z;
    let nearWindow = 0.003;
    if (zone.id === 'A') nearWindow = 0.05 + Math.max(0, (-px + 0.5) / 2.7) * 0.08;
    else if (['R1', 'R2', 'J'].includes(zone.id)) nearWindow = 0.02;
    else if (zone.id === 'B' && px > 15 && px < 37) nearWindow = 0.035 + Math.max(0, (pz + 40.5) / -2) * 0.07;
    this.audio.rainLevel = nearWindow;

    // flashlight follows the chest with lag
    const cam = this.rig.camera;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    this.flashDir.lerp(fwd, 1 - Math.exp(-dt * 8)).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    this.flashlight.position.copy(cam.position).addScaledVector(right, 0.12).add(new THREE.Vector3(0, -0.18, 0));
    this.flashlight.target.position.copy(this.flashlight.position).addScaledVector(this.flashDir, 5);
    if (this.flashOn) { this.battery = Math.max(0, this.battery - dt * 0.3 * this.diff.drain); if (this.battery <= 0) this.flashOn = false; }
    const flick = this.battery < 15 && Math.random() < 0.08 ? 0.3 : 1;
    const uv = this.uvMode && this.hasUV;
    this.flashlight.color.set(uv ? '#6a3dff' : '#eef6ff');
    this.flashlight.angle = uv ? 0.36 : 0.42;
    this.flashlight.intensity = this.flashOn ? (uv ? 20 : 38) * flick : 0;
    uvU.on.value = this.flashOn && uv ? flick : 0;
    (uvU.pos.value as THREE.Vector3).copy(this.flashlight.position);
    (uvU.dir.value as THREE.Vector3).copy(this.flashDir);

    // rolling items from the vending machine
    for (const r of this.rolling) {
      if (r.t > 1.2) continue;
      r.t += dt;
      r.obj.position.addScaledVector(r.vel, dt);
      r.vel.multiplyScalar(Math.exp(-dt * 2));
    }

    if (this.state === 'play') this.updatePlay(dt);
    if (this.state === 'ending') this.updateEnding(dt);
    void t;
  }

  private canSee(pt: THREE.Vector3) {
    const cam = this.rig.camera;
    const v = pt.clone().project(cam);
    if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.08 || Math.abs(v.y) > 1.08) return false;
    return this.lineOfSight(cam.position.x, cam.position.z, pt.x, pt.z);
  }

  private lineOfSight(ax: number, az: number, bx: number, bz: number) {
    const boxes: AABB[] = [...this.level.wallColliders, ...this.level.occluders];
    const dx = bx - ax, dz = bz - az;
    for (const b of boxes) {
      if (b.tag === 'gate' || b.enabled === false) continue;
      let t0 = 0, t1 = 1;
      const clip = (p: number, q: number) => {
        if (Math.abs(p) < 1e-9) return q >= 0;
        const r = q / p;
        if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
        else { if (r < t0) return false; if (r < t1) t1 = r; }
        return true;
      };
      if (clip(-dx, ax - b.x0) && clip(dx, b.x1 - ax) && clip(-dz, az - b.z0) && clip(dz, b.z1 - az) && t0 < t1) return false;
    }
    return true;
  }

  /** Has the UV cone just swept over a hidden marking? */
  private checkUvMarks() {
    if (!(uvU.on.value as number)) return;
    this.rig.camera.updateMatrixWorld();
    const from = this.flashlight.position;
    for (const m of this.pz.uvMarks) {
      if (m.seen) continue;
      const p = m.mesh.position;
      const d = p.clone().sub(from);
      const dist = d.length();
      if (dist > 6.5 || d.normalize().dot(this.flashDir) < 0.93) continue;
      if (!this.canSee(p)) continue;
      m.seen = true;
      this.audio.stinger(0.18);
      this.hud.message(tr(m.msg), 4);
      if (m.clue) this.addClue(m.clue);
    }
  }

  private updatePlay(dt: number) {
    const L = this.level, rig = this.rig;
    // interaction target
    let best: Interactable | null = null, bestScore = Infinity;
    const cam = rig.camera;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    for (const it of this.interactables) {
      if (it.obj) { if (!it.obj.visible) continue; it.pos.copy(this.centerOf(it.obj)); }
      const d = it.pos.distanceTo(cam.position);
      if (d > it.radius) continue;
      if (!it.label()) continue;
      const dir = it.pos.clone().sub(cam.position).normalize();
      const dot = dir.dot(fwd);
      if (dot < 0.55) continue;
      const score = d * (1.6 - dot);
      if (score < bestScore) { bestScore = score; best = it; }
    }
    this.current = best;
    this.hud.setPrompt(this.hud.noteOpen || this.padCode !== null ? null : best ? best.label() : null);
    if (this.pad && this.pad.pos.distanceTo(cam.position) > 2.8) { if (this.pad.letters) this.resetLevers(); this.closePad(); }

    this.checkUvMarks();

    this.audio.presence = 0;
    postUniforms.glitch.value = Math.max((postUniforms.glitch.value as number) * Math.exp(-dt * 3), L.power < 0.35 ? 0.15 : 0);
    postUniforms.staticAmt.value = 0; postUniforms.redTint.value = 0;

    // ending: walk into the lift car
    if (this.powerRestored && L.liftOpen > 0.7 && rig.pos.z < -45.3 && rig.pos.x > -1.6 && rig.pos.x < 0.4) this.startEnding();

    // pointer lock lost -> pause
    this.lockGrace -= dt;
    if (!rig.locked && !this.hud.noteOpen && this.frozenShot < 0 && this.lockGrace <= 0) this.pause();
  }

  pause() {
    if (this.state !== 'play') return;
    this.state = 'paused';
    this.hud.showLog(null);
    this.save(true);
    this.onPauseRequest();
  }

  /** Ask for pointer lock; the game only resumes once the browser actually grants it. */
  resume() {
    if (this.state !== 'paused') return;
    this.rig.lock();
  }

  onLockChange(locked: boolean) {
    if (locked && this.state === 'paused') {
      this.state = 'play';
      this.hideOverlay();
      this.lockGrace = 0.5;
    }
  }

  onLockError() {
    if (this.state === 'paused') this.onPauseRequest();
  }

  startEnding() {
    if (this.pad) this.closePad();
    this.state = 'ending';
    this.endingT = 0;
    this.rig.enabled = false;
    this.audio.presence = 0;
    clearSave();
  }

  private rank() {
    let score = this.tapes.size;
    score += this.playTime < 900 ? 3 : this.playTime < 1260 ? 2 : this.playTime < 1800 ? 1 : 0;
    score += this.clues.size >= CLUE_ORDER.length ? 1 : 0;
    score -= Math.min(4, this.mistakes * 0.5);
    score += this.diffKey === 'nightmare' ? 2 : this.diffKey === 'easy' ? -1 : 0;
    return score >= 8 ? 'S' : score >= 6 ? 'A' : score >= 3.5 ? 'B' : score >= 1 ? 'C' : 'D';
  }

  private updateEnding(dt: number) {
    this.endingT += dt;
    const t = this.endingT;
    postUniforms.glitch.value = Math.min(1, t * 0.4);
    postUniforms.staticAmt.value = Math.max(0, (t - 2) * 0.4);
    if (t > 4 && this.overlay.style.display !== 'flex') {
      postUniforms.blackout.value = 1;
      document.exitPointerLock?.();
      const rank = this.rank();
      const best = readBest();
      const order = 'SABCD';
      if (!best || order.indexOf(rank) < order.indexOf(best.rank) || (rank === best.rank && this.playTime < best.time)) writeBest({ time: this.playTime, rank });
      const d = settings.lang === 'en' ? this.diff.label[0] : this.diff.label[1];
      this.showOverlay(`<h1>${tr('endT')}</h1><p>CAM 02 / LIFT B — 03:${String(10 + Math.floor(this.playTime) % 49).padStart(2, '0')}</p>
        <p class="small">${tr('endBody')}</p>
        <p style="margin-top:1.4em">${tr('endStats', fmtTime(this.playTime), this.mistakes, this.tapes.size, this.clues.size, CLUE_ORDER.length, d)}</p>
        <p style="font-size:42px;font-weight:900;margin:.3em 0;text-shadow:2px 0 #ff2a1f,-2px 0 #23d6ff">${tr('rank')} ${rank}</p>
        <p class="small">${tr('playAgain')}</p>`);
    }
  }

  private updateTour(dt: number) {
    const shot = SHOTS[this.tourIdx];
    const from = this.tourFrom!;
    this.tourT += dt;
    const to = new THREE.Vector3(...shot.pos);
    const cut = from.pos.distanceTo(to) > 14; // hard cut between distant areas
    const moveT = cut ? 0.01 : 3.2, holdT = 3.0;
    const k = Math.min(1, this.tourT / moveT);
    const e = k * k * (3 - 2 * k);
    const pos = from.pos.clone().lerp(to, e);
    pos.y += Math.sin(this.tourT * 7) * 0.012 * (1 - Math.abs(2 * e - 1));
    let dy = shot.yaw - from.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.rig.override = { pos, yaw: from.yaw + dy * e, pitch: from.pitch + (shot.pitch - from.pitch) * e };
    if (cut && this.tourT < 0.25) postUniforms.staticAmt.value = 0.6; else if (this.state === 'tour') postUniforms.staticAmt.value = 0;
    if (k >= 1) this.hud.setCamLabel(shot.label);
    if (this.tourT > moveT + holdT) {
      this.tourFrom = { pos: to, yaw: shot.yaw, pitch: shot.pitch };
      this.tourIdx = (this.tourIdx + 1) % SHOTS.length;
      this.tourT = 0;
      this.rig.yaw = this.rig.targetYaw = shot.yaw; this.rig.pitch = this.rig.targetPitch = shot.pitch;
      this.rig.pos.set(to.x, 0, to.z);
    }
  }

  showOverlay(html: string) { this.overlay.innerHTML = html; this.overlay.style.display = 'flex'; }
  hideOverlay() { this.overlay.style.display = 'none'; }
}
