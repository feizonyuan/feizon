import { introQuiet, introCovering } from './intro'; // first: the opening sequence starts before three.js and the level are evaluated
import * as THREE from 'three/webgpu';
import { Level, worldUniforms } from './corridorBuilder';
import { buildCity, cityUniforms } from './cityscape';
import { BodycamRig, EYE } from './bodycamRig';
import { createPost, postUniforms } from './postProcessing';
import { AudioSystem } from './audioSystem';
import { Hud } from './hud';
import { Game, SHOTS } from './game';
import { Cctv } from './cctv';
import { Menu } from './menu';
import { settings, onSettingsChange, readSave, clearSave, DIFF, type SaveData } from './settings';
import { tr } from './i18n';
import { installDebug } from './debug';
import { LightZones } from './lightZones';
import { shareMaterials } from './materialLib';
import { mergeStatic, referencedObjects, staticCandidates } from './staticMerge';
import { warmUp } from './warmup';
import { ZoneCull } from './zoneCull';
import { AutoQuality } from './autoQuality';
import { Telemetry } from './telemetry';
import { TitleMask } from './titleMask';

const params = new URLSearchParams(location.search);

async function boot() {
  const bootT: Record<string, number> = {}; let bt = performance.now();
  const mark = (k: string) => { const n = performance.now(); bootT[k] = Math.round(n - bt); bt = n; };
  (window as any).__bootTimes = bootT;
  const app = document.getElementById('app')!;
  const renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: params.has('webgl') });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const baseExposure = { value: 1.0 };
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  app.appendChild(renderer.domElement);
  await renderer.init();
  mark('init');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05080c');
  scene.fog = new THREE.FogExp2('#081016', 0.032);

  const camera = new THREE.PerspectiveCamera(100, window.innerWidth / window.innerHeight, 0.05, 600);
  camera.position.set(0, EYE, -1.5);

  await introQuiet(); // the next steps block the page for a moment: not during the intro's animation
  const level = new Level(scene);
  mark('level');
  const city = buildCity(scene);
  mark('city');
  // Only the flashlight casts shadows. Casters: solid lit meshes. Not: unlit/glowing (signs, bulbs, screens),
  // see-through (glass, water), and floor/ceiling slabs, which can never shade anything a torch at eye height sees.
  const box = new THREE.Box3(), size = new THREE.Vector3();
  level.root.updateMatrixWorld(true);
  level.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.receiveShadow = true;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const unlit = mats.every((x) => (x as THREE.MeshBasicMaterial).isMeshBasicMaterial || x.transparent);
    box.setFromObject(m).getSize(size);
    const slab = size.y < 0.08 && size.x * size.z > 4 && (box.max.y < 0.1 || box.min.y > 3);
    m.castShadow = !unlit && !slab && !m.userData.noShadow;
  });

  const rig = new BodycamRig(camera, renderer.domElement, () => level.colliders);
  const hud = new Hud();
  const audio = new AudioSystem();
  const { pipeline, bloomNode } = createPost(renderer, scene, camera);
  const cctv = new Cctv(level.cctvScreens);
  const game = new Game(level, rig, audio, hud, scene);
  // share identical materials; anything the game recolours at runtime is kept as its own copy (?ownmats: off)
  if (!params.has('ownmats')) {
    const P = level.pz;
    const r = shareMaterials(level.root, [
      level.liftLed, level.exitMat, level.secLed, level.storLed, level.vendingSignMat, ...level.ledMats,
      ...level.fuseSlots.map((m) => m.material as THREE.Material), ...level.lights.map((l) => l.emissive),
      P.safeLed, P.clockFace, ...P.leverLeds,
    ]);
    (window as any).__matShare = r;
  }
  // bake static props/walls per zone x material (?nomerge: off, and expose the candidates for the test)
  {
    const cands = staticCandidates(level.root, referencedObjects([game, level, level.pz, cctv]));
    if (params.has('nomerge')) (window as any).__mergeCandidates = cands;
    else (window as any).__merge = mergeStatic(level.root, cands);
  }
  // draw only the camera's zone and its neighbours (?nocull: draw everything)
  const zoneCull = params.has('nocull') ? null : new ZoneCull(level.root);
  // the floor reflector renders the scene again from a mirror copy of the camera: give it the same mask
  const reflBase = (level.reflector as any)?.reflector;
  if (zoneCull && reflBase?.getVirtualCamera) zoneCull.followers = () => [reflBase.getVirtualCamera(camera)];
  (window as any).__zoneCull = zoneCull;
  // ?alllights: render every light directly (A/B reference for the zone light pool)
  const lightZones = params.has('alllights') ? null : new LightZones(level.root, [game.flashlight]);
  (window as any).__lightZones = lightZones;
  const lzPos = new THREE.Vector3();
  cctv.stage = (i, on) => game.footage?.stage(i, on);
  // each security monitor is lit as if you stood where its camera is
  if (lightZones) {
    let lzSnap: ReturnType<LightZones['snapshot']> = [];
    cctv.beforeFeed = (c) => { lzSnap = lightZones.snapshot(); lightZones.update(c.position, 0); };
    cctv.afterFeed = () => lightZones.restore(lzSnap);
  }
  rig.onLockChange = (l) => game.onLockChange(l);
  rig.onLockError = () => game.onLockError();
  (window as any).__game = game;
  if (import.meta.env.DEV || params.has('debug')) (window as any).__renderer = renderer;
  if (import.meta.env.DEV || params.has('debug')) installDebug(game);
  (window as any).__shotCount = SHOTS.length;

  const telemetry = new Telemetry(game, __VERSION__, () => ((renderer.backend as any).isWebGPUBackend ? 'WebGPU' : 'WebGL2'));
  if (import.meta.env.DEV || params.has('debug')) (window as any).__tel = telemetry;
  // ---------------------------------------------------------- settings
  // adaptive resolution; off for reference shots and automated runs (software rendering is always slow)
  const aq = new AutoQuality();
  const aqAllowed = !params.has('shot') && !navigator.webdriver;
  let aqTold = false;
  if (import.meta.env.DEV || params.has('debug')) (window as any).__aq = aq;
  const applySettings = () => {
    rig.sensitivity = 0.0022 * settings.sensitivity;
    rig.invertY = settings.invertY;
    rig.bobScale = settings.headBob;
    if (camera.fov !== settings.fov) { camera.fov = settings.fov; camera.updateProjectionMatrix(); }
    audio.setVolume(settings.volume);
    baseExposure.value = settings.brightness;
    postUniforms.distortion.value = 0.32 * settings.distortion;
    postUniforms.ca.value = 0.0035 * (0.3 + 0.7 * settings.distortion);
    const dpr = window.devicePixelRatio || 1;
    if (!settings.autoQuality) aq.reset();
    const pr = aq.scale * (settings.quality === 'low' ? 0.7 : settings.quality === 'medium' ? Math.min(dpr, 1.25) : Math.min(dpr, params.has('hq') ? 2 : 1.75));
    if (Math.abs(renderer.getPixelRatio() - pr) > 0.01) { renderer.setPixelRatio(pr); renderer.setSize(window.innerWidth, window.innerHeight); }
    game.flashlight.castShadow = settings.quality !== 'low' && aq.shadows;
    if (game.state !== 'title') game.updateObjective();
  };
  onSettingsChange(applySettings);

  // ---------------------------------------------------------- title / menus
  let humsAdded = false;
  // opening push: on a new game the view slowly narrows on lift B at the far end, the title sweeps
  // across it as a text mask (titleMask.ts), then the view eases back
  const PUSH_IN = 4.5, PUSH_OUT = 2.4;
  let pushPhase: 'none' | 'in' | 'title' | 'out' = 'none', pushT = 0;
  const titleMask = new TitleMask();
  titleMask.scene = renderer.domElement;
  if (import.meta.env.DEV || params.has('debug')) (window as any).__titleMask = titleMask;
  const startGame = (save: SaveData | null) => {
    menu.hideTitle();
    audio.start();
    applySettings();
    if (!humsAdded) {
      humsAdded = true;
      audio.addHum(level.vendingPos, 60, 'sawtooth', 0.08, 300);
      audio.addHum(level.pumpPos, 33, 'sawtooth', 0.22, 220);
      audio.addHum(level.boilerPos, 27, 'sawtooth', 0.35, 160);
      audio.addHum(new THREE.Vector3(17, 1.2, -32.5), 15734 / 128, 'sine', 0.01, 3000);
      audio.addHum(new THREE.Vector3(5.4, 3, -8), 100, 'square', 0.012, 2500);
      audio.addHum(new THREE.Vector3(5.4, 3, -24), 100, 'square', 0.012, 2500);
      audio.addHum(new THREE.Vector3(-3.4, 1.8, -12), 120, 'sawtooth', 0.006, 1800); // facade neon
      audio.addHum(new THREE.Vector3(23.8, 2.5, -49), 120, 'sawtooth', 0.01, 1800); // rooftop sign
    }
    game.state = 'play';
    game.lockGrace = 1.5;
    hud.setVisible(true);
    if (save) { game.load(save); hud.message(tr('rewound'), 3); }
    else {
      clearSave();
      game.diffKey = settings.difficulty; game.diff = DIFF[settings.difficulty];
      game.updateObjective();
      hud.message(tr('intro'), 5);
      game.playDispatch();
      pushPhase = 'in'; pushT = 0; // new game: a slow push down the wing towards lift B
    }
    telemetry.begin();
    rig.lock();
  };
  const menu = new Menu({
    newGame: () => startGame(null),
    continueGame: () => startGame(readSave()),
    resume: () => { overlayEl.innerHTML = `<h1>${tr('paused')}</h1><p>${tr('resuming')}</p>`; game.resume(); },
    quitToTitle: () => { game.save(true); location.reload(); },
  });
  const overlayEl = document.getElementById('overlay')!;
  game.onPauseRequest = () => menu.showPause();
  game.onLockError = () => { if (game.state === 'paused') menu.showPause(`<p class="small">${tr('cooldown')}</p>`); };
  rig.onLockError = () => game.onLockError();
  overlayEl.addEventListener('click', () => {
    if (game.state === 'ending') location.reload();
  });
  renderer.domElement.addEventListener('click', () => { if (game.state === 'play' && !rig.locked) rig.lock(); });
  applySettings();
  // compile every pipeline now, behind the loading screen (?nowarm: skip, to compare)
  if (!params.has('nowarm')) {
    camera.updateMatrixWorld();
    lightZones?.update(camera.getWorldPosition(lzPos), 0);
    camera.layers.enableAll();
    await introQuiet();
    const ms = warmUp({ renderer, scene, torch: game.flashlight, render: () => pipeline.render(), extra: () => cctv.renderAll(renderer, scene) });
    (window as any).__warmMs = ms;
    zoneCull?.invalidate();
    mark('warm');
  }
  menu.showTitle();
  document.getElementById('loading')?.remove();
  (window as any).__ready = true;
  dispatchEvent(new Event('thehall:ready')); // the opening sequence waits for this

  // ---------------------------------------------------------- screenshot / reference modes
  const shot = params.get('shot');
  if (shot !== null) {
    menu.hideTitle();
    hud.setVisible(true);
    game.state = 'play';
    level.steadyLights = true;
    const cam = params.get('cam');
    if (cam) { const [x, y, z, yaw, pitch] = cam.split(',').map(Number); SHOTS.push({ pos: [x, y, z], yaw, pitch: pitch || 0, label: 'BC-06 · TEST' }); }
    game.freezeShot(cam ? SHOTS.length - 1 : Math.max(0, Math.min(SHOTS.length - 1, parseInt(shot, 10) || 0)));
    if (params.has('flash')) game.flashOn = true;
    if (params.has('uv')) { game.hasUV = true; game.uvMode = true; game.flashOn = true; }
  }
  if (params.has('debug')) buildDebugPanel(baseExposure, scene, level, bloomNode);

  // ---------------------------------------------------------- resize
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---------------------------------------------------------- loop
  const pushDir = new THREE.Vector3();
  let last = performance.now(), elapsed = 0;
  let fpsAcc = 0, fpsN = 0;
  const fpsEl = document.getElementById('fps');
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const frame = (now - last) / 1000;
    if (aqAllowed && settings.autoQuality) {
      const r = aq.update(frame, game.state === 'play' || game.state === 'replay');
      if (r) { applySettings(); if (r < 0 && !aqTold) { aqTold = true; hud.message(tr('autoDown', Math.round(aq.scale * 100)), 4); } }
    }
    const dt = Math.min(0.05, frame) * ((window as any).__timeScale ?? 1); last = now; elapsed += dt;
    const t = elapsed;
    if (game.state !== 'title' && game.state !== 'paused') {
      rig.update(dt);
      game.update(dt, t);
      if (pushPhase !== 'none' && game.state === 'play') {
        // narrow the view while the player still faces down the wing (-z), hold it under the title, then hand it back
        pushT += dt;
        const ease = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
        if (pushPhase === 'in' && pushT >= PUSH_IN) { pushPhase = 'title'; pushT = 0; titleMask.start(); }
        if (pushPhase === 'title') titleMask.update(dt);
        if (pushPhase === 'title' && titleMask.releasing) { pushPhase = 'out'; pushT = 0; }
        if (pushPhase === 'out') titleMask.update(dt);
        const amt = pushPhase === 'in' ? ease(pushT / PUSH_IN) : pushPhase === 'title' ? 1 : 1 - ease(pushT / PUSH_OUT);
        if (pushPhase === 'out' && pushT >= PUSH_OUT && !titleMask.active) pushPhase = 'none';
        camera.getWorldDirection(pushDir);
        const facing = Math.pow(Math.max(0, -pushDir.z), 6);
        const fov = settings.fov - (settings.fov - 38) * amt * facing;
        if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
      }
    } else if (game.state === 'title') {
      // slow idle drift on the title screen
      camera.position.set(Math.sin(t * 0.1) * 0.15, EYE, -1.5);
      camera.rotation.set(-0.02, Math.sin(t * 0.13) * 0.12, 0, 'YXZ');
    }
    telemetry.update(dt, frame);
    level.update(dt, t);
    city.update(dt);
    audio.updateListener(camera, dt);
    hud.update(dt, audio.levels(), game.battery, renderer.domElement.height);
    renderer.toneMappingExposure = baseExposure.value * game.exposureGain;
    if (settings.photosensitive) { // cap full-screen glitch/static so nothing strobes
      postUniforms.glitch.value = Math.min(postUniforms.glitch.value as number, 0.12);
      postUniforms.staticAmt.value = Math.min(postUniforms.staticAmt.value as number, 0.15);
    }
    cctv.update(dt, renderer, scene, rig.pos);
    camera.updateMatrixWorld();
    zoneCull?.update(camera, camera.getWorldPosition(lzPos));
    lightZones?.update(camera.getWorldPosition(lzPos), game.state === 'play' || game.state === 'replay' ? dt : 0);
    if (!introCovering()) pipeline.render(); // nothing to see under the opening sequence
    if (fpsEl) { fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { fpsEl.textContent = `${Math.round(fpsN / fpsAcc)} FPS · ${(renderer.backend as any).isWebGPUBackend ? 'WebGPU' : 'WebGL2'}`; fpsAcc = 0; fpsN = 0; } }
  });
}

function buildDebugPanel(baseExposure: { value: number }, scene: THREE.Scene, level: Level, bloomNode: any) {
  const panel = document.createElement('div');
  panel.id = 'debug';
  document.body.appendChild(panel);
  const fog = scene.fog as THREE.FogExp2;
  const warm = level.lights.filter((l) => l.light.color.r > l.light.color.b);
  const cool = level.lights.filter((l) => l.light.color.r <= l.light.color.b);
  const warmBase = warm.map((l) => l.base), coolBase = cool.map((l) => l.base);
  const add = (label: string, min: number, max: number, step: number, get: () => number, set: (v: number) => void) => {
    const row = document.createElement('label');
    const val = document.createElement('span');
    const input = document.createElement('input');
    input.type = 'range'; input.min = String(min); input.max = String(max); input.step = String(step); input.value = String(get());
    val.textContent = get().toFixed(3);
    input.oninput = () => { set(parseFloat(input.value)); val.textContent = parseFloat(input.value).toFixed(3); };
    row.append(label, input, val);
    panel.appendChild(row);
  };
  add('exposure', 0.3, 2, 0.01, () => baseExposure.value, (v) => (baseExposure.value = v));
  add('fog density', 0, 0.08, 0.001, () => fog.density, (v) => (fog.density = v));
  add('puddle threshold', 0.3, 0.8, 0.005, () => worldUniforms.wetThreshold.value as number, (v) => (worldUniforms.wetThreshold.value = v));
  add('reflection', 0, 2, 0.01, () => worldUniforms.reflectStrength.value as number, (v) => (worldUniforms.reflectStrength.value = v));
  add('ripple', 0, 0.02, 0.0005, () => worldUniforms.rippleAmount.value as number, (v) => (worldUniforms.rippleAmount.value = v));
  add('bloom strength', 0, 2, 0.01, () => bloomNode.strength.value, (v) => (bloomNode.strength.value = v));
  add('bloom threshold', 0, 2, 0.01, () => bloomNode.threshold.value, (v) => (bloomNode.threshold.value = v));
  add('fisheye', 0, 1, 0.01, () => postUniforms.distortion.value as number, (v) => (postUniforms.distortion.value = v));
  add('chromatic', 0, 0.02, 0.0005, () => postUniforms.ca.value as number, (v) => (postUniforms.ca.value = v));
  add('grain', 0, 0.3, 0.005, () => postUniforms.grain.value as number, (v) => (postUniforms.grain.value = v));
  add('vignette', 0, 1, 0.01, () => postUniforms.vignette.value as number, (v) => (postUniforms.vignette.value = v));
  add('city windows', 0, 4, 0.05, () => cityUniforms.windowGain.value as number, (v) => (cityUniforms.windowGain.value = v));
  add('warm lights ×', 0, 3, 0.01, () => 1, (v) => warm.forEach((l, i) => (l.base = warmBase[i] * v)));
  add('cool lights ×', 0, 3, 0.01, () => 1, (v) => cool.forEach((l, i) => (l.base = coolBase[i] * v)));
  const fps = document.createElement('div'); fps.id = 'fps'; panel.appendChild(fps);
}

boot().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f66;position:fixed;top:0;left:0;z-index:99">${String(e?.stack ?? e)}</pre>`);
});
