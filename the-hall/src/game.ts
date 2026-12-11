// Game state and the main update loop: input, zone mood, flashlight/UV, ambient blackouts, play/pause.
// The rest lives in modules that take the Game as their first argument:
//   actions (pickups, doors, valves, breaker, power)   interactions (what E does)   pads (code entry)
//   journal (objective, TAB log, dispatcher hints)     threat (lift B, exit door)   playback (R)
//   saveGame (save/load)   endings (endings, record %)   tour (auto patrol, reference shots)
import { buildFootage, FOOTAGE_FEED } from './footage';
import * as THREE from 'three/webgpu';
import { Level, worldUniforms, type AABB, type PickupKind } from './corridorBuilder';
import { BodycamRig } from './bodycamRig';
import { AudioSystem } from './audioSystem';
import { Hud } from './hud';
import { postUniforms } from './postProcessing';
import { zoneOf, L0_TOP } from './nav';
import { tr, TOTALS } from './i18n';
import { settings, DIFF, type SaveData } from './settings';
import { uvU, type ClueId } from './puzzles';
import { Scheduler } from './scheduler';
import { rng, fx } from './rng';
import { Director } from './director';
import { Recorder } from './replay';
import * as pads from './pads';
import * as actions from './actions';
import * as interactions from './interactions';
import * as journal from './journal';
import * as threat from './threat';
import * as playback from './playback';
import * as saveGame from './saveGame';
import * as endings from './endings';
import * as tour from './tour';


type State = 'title' | 'play' | 'paused' | 'ending' | 'tour' | 'replay';

export interface Interactable {
  pos: THREE.Vector3;
  obj?: THREE.Object3D; // dynamic position source
  radius: number;
  label: () => string | null;
  action: () => void;
}

/** A code entry UI bound to something in the world. */
export interface Pad {
  len: number;
  letters: boolean;
  title: string;
  pos: THREE.Vector3;
  code: string;
  ok: () => void;
  fail: (typed: string) => void;
  /** Seconds the pad refuses input after a wrong entry. */
  lockSecs?: number;
  /** A judgement, not a lock: a wrong answer is accepted quietly (no mistake, no buzz). */
  judgment?: boolean;
  hint?: string;
  onKey?: (ch: string, typed: string) => void;
}

export { SHOTS } from './tour';

// bodycam auto-gain: darker zones get more sensor gain (and visibly more noise)
const GAIN: Record<string, number> = { RST: 1.4, ROOF: 1.15, DISP: 1.2, FIRE: 1.45, L1H: 1.25, L1C: 1.35, A: 1, R1: 1.05, R2: 1.1, J: 1.35, B: 1.35, LOCK: 1.4, SEC: 1.3, STOR: 1.4, STAIR: 1.5, BOIL: 1.45 };
const FOG: Record<string, number> = { RST: 0.04, ROOF: 0.022, DISP: 0.028, FIRE: 0.045, L1H: 0.03, L1C: 0.036, A: 0.03, R1: 0.032, R2: 0.034, J: 0.04, B: 0.036, LOCK: 0.046, SEC: 0.03, STOR: 0.04, STAIR: 0.045, BOIL: 0.052 };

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
  /** Open-ended flags for story beats and new puzzles (saved as-is). */
  flags: Record<string, number | boolean | string> = {};
  checkpoint: { x: number; z: number; yaw: number; y?: number } = { x: 0, z: -1.5, yaw: 0 };
  lockGrace = 0;
  exposureGain = 1;
  playTime = 0;
  diff: (typeof DIFF)[keyof typeof DIFF] = DIFF[settings.difficulty];
  diffKey: keyof typeof DIFF = settings.difficulty;
  objectiveText = '';
  /** Delayed effects on the game clock (frozen while paused). */
  sched = new Scheduler();
  onPauseRequest: () => void = () => {};
  overlay: HTMLElement;
  initialPickups = 0;
  flashDir = new THREE.Vector3(0, 0, -1);
  interactables: Interactable[] = [];
  current: Interactable | null = null;
  blackoutTimer = 45;
  blackoutLeft = 0;
  endingT = 0;
  tourIdx = 0;
  tourT = 0;
  tourFrom: { pos: THREE.Vector3; yaw: number; pitch: number } | null = null;
  rolling: { obj: THREE.Object3D; vel: THREE.Vector3; t: number }[] = [];
  wetData: ImageData | null = null;
  frozenShot = -1;
  lastZone = 'A';
  pad: Pad | null = null;
  padCode: string | null = null;
  padLockUntil = 0;
  boardLockUntil = 0;
  valveBusy = false;
  saveCd = 0;
  autosave = 30;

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
    TOTALS.F = this.totalFuses; TOTALS.T = this.totalTapes;
    // tape 6 only turns up in B2 once the building has full power (second visit)
    const t6 = level.pickups.find((p) => p.id === 'tape.6');
    if (t6) { t6.obj.visible = false; t6.obj.userData.gate = () => this.powerRestored; }
    this.buildInteractables();
    this.rig.onStep = (i) => this.audio.footstep(i, this.isWet(this.rig.pos.x, this.rig.pos.z));
    const img = level.tex.floorMacro.image as HTMLCanvasElement;
    try { this.wetData = img.getContext('2d')!.getImageData(0, 0, img.width, img.height); } catch { this.wetData = null; }

    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => { if (e.code === 'Tab') this.hud.showLog(null); });
    this.director = new Director(this);
    this.updateObjective();
  }

  director: Director;
  /** P5 security footage (built with the interactables). */
  footage?: ReturnType<typeof buildFootage>;
  /** Rolling bodycam record for playback (R). */
  rec = new Recorder(90);
  replay: { t: number; last: number; from: { x: number; z: number; yaw: number; pitch: number }; flash: boolean; uv: boolean } | null = null;

  get pz() { return this.level.pz; }
  /** Zone the player is standing in (height-aware). */
  zoneHere() { return zoneOf(this.rig.pos.x, this.rig.pos.z, this.rig.ground + 1); }
  get totalFuses() { return this.level.fuseSlots.length; }
  get totalTapes() { return this.level.pickups.filter((p) => p.kind === 'tape').length; }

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
    if (!quiet) this.sched.after(2.6, () => { if (this.state === 'play') this.hud.message(tr('clueAdded'), 2.2); });
    this.updateObjective();
    this.save();
  }

  // ------------------------------------------------------------------ interactions
  centerOf(o: THREE.Object3D) { return interactions.centerOf(this, o); }

  addPickupInteractable(obj: THREE.Object3D, kind: PickupKind) { return interactions.addPickupInteractable(this, obj, kind); }

  buildInteractables() { return interactions.buildInteractables(this); }

  take(obj: THREE.Object3D, kind: PickupKind) { return actions.take(this, obj, kind); }

  playTape(i: number) { return actions.playTape(this, i); }

  playDispatch() { return actions.playDispatch(this); }

  swipeCard() { return actions.swipeCard(this); }

  // ------------------------------------------------------------------ pump valves
  turnValve(i: number) { return actions.turnValve(this, i); }

  // ------------------------------------------------------------------ keypads, padlock, levers
  openPad(p: Pad) { return pads.openPad(this, p); }
  renderPad(state: '' | 'ok' | 'bad' = '', hint?: string) { return pads.renderPad(this, state, hint); }
  closePad() { return pads.closePad(this); }
  padKey(e: KeyboardEvent) { return pads.padKey(this, e); }
  submitPad() { return pads.submitPad(this); }

  openLevers() { return actions.openLevers(this); }
  flagNum(k: string) { const v = this.flags[k]; return typeof v === 'number' ? v : 0; }
  resetLevers() { if (!this.powerRestored) this.pz.leverOn = [false, false, false]; }

  useVending() { return actions.useVending(this); }

  insertFuse() { return actions.insertFuse(this); }

  restorePower(silent = false) { return actions.restorePower(this, silent); }

  // ------------------------------------------------------------------ endings
  canLeave() { return threat.canLeave(this); }
  pressLiftCall() { return threat.pressLiftCall(this); }

  // ------------------------------------------------------------------ progress = threat
  chimeT = 0;
  /** Lift B's chime, with a caption for players who can't hear it. */
  chime(pos: THREE.Vector3, vol: number) { return threat.chime(this, pos, vol); }
  updateThreat(dt: number) { return threat.updateThreat(this, dt); }

  // ------------------------------------------------------------------ objectives & log
  // ------------------------------------------------------------------ dispatcher hints
  hintReadyAt = 0;
  /** H: ask dispatch about the puzzle in front of you. Each call goes one tier more specific. */
  callDispatch() { return journal.callDispatch(this); }

  updateObjective() { return journal.updateObjective(this); }

  showLog() { return journal.showLog(this); }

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
      } else if (e.code === 'KeyR') {
        if (!e.repeat && !this.hud.noteOpen) this.startReplay();
      } else if (e.code === 'KeyH') {
        if (!e.repeat) this.callDispatch();
      } else if (e.code === 'KeyQ') {
        this.toggleUV();
      } else if (e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) this.showLog();
      } else if (e.code === 'Escape') {
        this.hud.showNote(null);
      }
    }
    else if (this.state === 'replay') {
      if (e.code === 'KeyR' || e.code === 'Escape') this.stopReplay();
      else if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.scrub(-5);
      else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.scrub(5);
      return;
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

  toggleTour() { return tour.toggleTour(this); }

  /** Freeze the camera at a reference shot (used for ?shot=N screenshots). */
  freezeShot(i: number) { return tour.freezeShot(this, i); }

  // ------------------------------------------------------------------ bodycam playback
  startReplay() { return playback.startReplay(this); }
  scrub(d: number) { return playback.scrub(this, d); }
  stopReplay() { return playback.stopReplay(this); }
  updateReplay(dt: number) { return playback.updateReplay(this, dt); }

  // ------------------------------------------------------------------ save / load
  save(force = false) { return saveGame.save(this, force); }

  load(d: SaveData) { return saveGame.load(this, d); }

  // ------------------------------------------------------------------ main update
  update(dt: number, t: number) {
    const L = this.level;
    if (this.state !== 'replay') this.sched.update(dt);
    if (this.state === 'replay') this.updateReplay(dt);
    if (this.state === 'tour') this.updateTour(dt);
    if (this.frozenShot >= 0) this.freezeShot(this.frozenShot);
    if (this.state === 'play') {
      const c = this.rig.camera.position;
      this.rec.record(dt, this.sched.now, c.x, c.y, c.z, this.rig.yaw, this.rig.pitch, this.flashOn, this.uvMode && this.hasUV);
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
        this.blackoutTimer = ((this.powerRestored ? 25 : 35) + rng.range(0, 35)) * this.diff.blackout;
        L.powerTarget = 0.0; this.blackoutLeft = rng.range(0.6, 1.5);
        if (rng.chance(0.5)) this.audio.distantBang();
      }
    }

    // zone mood: camera label, fog, rain level
    const zone = this.zoneHere();
    if (this.state !== 'tour' && this.frozenShot < 0 && zone.id !== this.lastZone) {
      this.lastZone = zone.id;
      this.hud.setCamLabel(`CAM 02 / ${zone.label}`);
      if (this.diff.hints) this.updateObjective();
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
    if (this.flashOn && this.state !== 'replay') { this.battery = Math.max(0, this.battery - dt * 0.3 * this.diff.drain); if (this.battery <= 0) this.flashOn = false; }
    const flick = this.battery < 15 && !settings.photosensitive && fx() < 0.08 ? 0.3 : 1;
    const uv = this.uvMode && this.hasUV;
    this.flashlight.color.set(uv ? '#6a3dff' : '#eef6ff');
    this.flashlight.angle = uv ? 0.36 : 0.42;
    this.flashlight.intensity = this.flashOn ? (uv ? 20 : 38) * flick : 0;
    // no shadow pass while the torch is off (castShadow itself stays on: toggling it recompiles shaders)
    this.flashlight.shadow.autoUpdate = this.flashlight.intensity > 0;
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

    this.updateThreat(dt);
    this.director.update(dt);
    if (this.state === 'play') this.updatePlay(dt);
    if (this.state === 'ending') this.updateEnding(dt);
    void t;
  }

  canSee(pt: THREE.Vector3) {
    const cam = this.rig.camera;
    cam.updateMatrixWorld();
    const v = pt.clone().project(cam);
    if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.08 || Math.abs(v.y) > 1.08) return false;
    return this.lineOfSight(cam.position.x, cam.position.z, pt.x, pt.z, cam.position.y);
  }

  /** 2D sight test against walls/occluders; boxes with a height range only block at eye height `y`. */
  lineOfSight(ax: number, az: number, bx: number, bz: number, y?: number) {
    const boxes: AABB[] = [...this.level.wallColliders, ...this.level.occluders];
    const dx = bx - ax, dz = bz - az;
    for (const b of boxes) {
      if (b.tag === 'gate' || b.enabled === false) continue;
      if (y !== undefined && (y > (b.y1 ?? L0_TOP) || y < (b.y0 ?? -Infinity))) continue;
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
  checkUvMarks() {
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

  updatePlay(dt: number) {
    this.footage?.check(this.level.cctvScreens[FOOTAGE_FEED]);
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

  endingKind: 'lift' | 'leave' | 'record' = 'lift';
  startEnding(kind: 'lift' | 'leave' | 'record' = 'lift') { return endings.startEnding(this, kind); }

  /** How much of the night got on the record: clues, tapes, the word on playback, seeing through tape 4. */
  recordPct() { return endings.recordPct(this); }
  rank() { return endings.rank(this); }

  updateEnding(dt: number) { return endings.updateEnding(this, dt); }

  updateTour(dt: number) { return tour.updateTour(this, dt); }

  showOverlay(html: string) { this.overlay.innerHTML = html; this.overlay.style.display = 'flex'; }
  hideOverlay() { this.overlay.style.display = 'none'; }
}
