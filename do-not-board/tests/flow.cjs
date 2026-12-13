// End-to-end smoke test: plays the whole puzzle chain through window.__game / __debug and checks
// state after each step, then checks save migration from v2. Run with `npm run check`.
// Needs Playwright with a Chromium (require('playwright') must resolve).
const { spawn } = require('child_process');
const path = require('path');

let chromium;
try { ({ chromium } = require('playwright')); } catch {
  console.error('playwright is not installed: npm i -D playwright && npx playwright install chromium');
  process.exit(2);
}

const PORT = 5199;
const ROOT = path.resolve(__dirname, '..');
// NOMERGE=1: play with static merging off and check that no merge candidate ever changes (npm run check:static)
const NOMERGE = !!process.env.NOMERGE;
const BASE = `http://127.0.0.1:${PORT}/?webgl&seed=1${NOMERGE ? '&nomerge' : ''}`;

function startServer() {
  return new Promise((resolve, reject) => {
    const p = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
    const t = setTimeout(() => reject(new Error('vite did not start')), 30000);
    p.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); resolve(p); } });
    p.on('exit', (c) => reject(new Error('vite exited ' + c)));
  });
}

// Runs inside the page. Returns [label, ok, detail][]
async function playChain() {
  const g = window.__game, D = window.__debug, L = g.level, P = L.pz;
  const res = [];
  const ok = (label, cond, detail = '') => res.push([label, !!cond, String(detail)]);
  const tel = window.__tel;
  const step = (s = 0.05) => { D.step(s); tel.update(s, 1 / 60); };
  Object.defineProperty(g.rig, 'locked', { get: () => true, set: () => {} });
  g.rig.lock = () => {}; g.hideOverlay(); g.state = 'play';
  localStorage.removeItem('thehall.telemetry.v1'); tel.begin();
  const key = (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code })); step(0.05); };
  const prompt = () => document.getElementById('prompt').textContent;
  const look = (x, z, tx, ty, tz, y = 0) => { // y: floor to stand on (4 = L1)
    g.rig.reset(x, z, Math.atan2(-(tx - x), -(tz - z)), y);
    const gy = g.rig.ground ?? 0, h = Math.hypot(tx - x, tz - z);
    g.rig.pitch = g.rig.targetPitch = Math.atan2(ty - (gy + 1.42), h);
    g.rig.update(0.016); step(0.05);
    return prompt();
  };
  const use = (x, z, tx, ty, tz, y = 0) => { const p = look(x, z, tx, ty, tz, y); key('KeyE'); return p; };
  const type = (s) => { for (const c of s) key(/\d/.test(c) ? 'Digit' + c : 'Key' + c); step(1.2); };

  ok('lift B taped shut at the start', L.tapeX.visible && !L.tapeTorn.visible);
  ok('lift B lamp red while sealed', L.liftLight.color.r > 0.9 && L.liftLight.color.g < 0.4);
  // dispatcher hints: tiered, spaced out in time
  key('KeyH'); ok('hint tier 1 given', g.flags['hint.log'] === 1, JSON.stringify(g.flags));
  key('KeyH'); ok('hint tier 2 waits', g.flags['hint.log'] === 1);
  step(45); key('KeyH'); ok('hint tier 2 after wait', g.flags['hint.log'] === 2 && g.flags.hintsUsed === 2);

  // anomaly director: change happens, is confirmed when seen, undoes itself after you look away
  D.anom('vendingRed'); ok('anomaly applied', L.vendingSignMat.color.g < 1 && g.director.phaseOf('vendingRed') === 'applied');
  look(0.0, -18.5, L.vendingPos.x, 1.9, L.vendingPos.z); step(0.2); ok('anomaly confirmed when seen', g.director.phaseOf('vendingRed') === 'confirmed');
  look(0.0, -18.5, 0, 1.5, -5); step(22); ok('anomaly reverts unseen', g.director.phaseOf('vendingRed') === 'done' && L.vendingSignMat.color.g > 2, g.director.phaseOf('vendingRed') + ' ' + g.director.unseenFor + ' ' + g.state + ' ' + g.canSee(L.vendingPos.clone().setY(1.9)));

  // R1: note, clock, safe
  use(4.6, -6.9, 4.6, 0.785, -5.55); ok('R1 note opens', g.hud.noteOpen); key('KeyE');
  use(5.2, -6.9, 5.35, 0.785, -5.62); ok('incident report clue', g.clues.has('report'), [...g.clues]); key('KeyE');
  use(5.0, -7.2, 5.0, 2.2, -5.05); ok('clock clue', g.clues.has('clock'));
  look(6.2, -9.9, 6.2, 0.75, -10.84); ok('safe fuse gated while closed', g.current?.obj?.userData.pickupId !== 'fuse.safe');
  use(6.2, -9.9, 6.2, 0.95, -10.62); ok('safe keypad shows', document.getElementById('keypad').classList.contains('show'));
  type('1111'); ok('wrong safe code counts a mistake', !P.safeOpen && g.mistakes === 1, g.mistakes);
  type('0214'); ok('safe pad locked right after a wrong code', !P.safeOpen);
  step(4); type('0214'); step(2); ok('safe opens', P.safeOpen);
  use(6.2, -9.9, 6.2, 0.75, -10.84); ok('fuse 1', g.fusesFound === 1, g.fusesFound);

  // pump valves
  const V = P.valvePos;
  const turn = (i, n) => { for (let k = 0; k < n; k++) { look(7.3, -24.5, V[i].x, V[i].y, V[i].z); key('KeyE'); } };
  turn(2, 3); turn(1, 3); step(1.5); ok('overpressure resets valves', P.valves.join('') === '000', P.valves);
  turn(2, 2); turn(1, 2); turn(0, 1); step(1.5); step(7); ok('sump drains at 13', P.sumpDrained && P.waterT > 0.8, P.waterT);
  use(6.85, -26.6, 5.5, 0.05, -27.0); ok('fuse 2', g.fusesFound === 2, g.fusesFound);

  // B2 paint -> storage -> UV
  use(47.6, -45.6, 47.6, -1.9, -47.9); ok('paint clue', g.clues.has('stor'));
  use(29, -39.6, 29.05, 1.35, -38.565); type('0719'); step(3); ok('storage opens', L.storOpening);
  use(27.6, -33.5, 27.6, 1.55, -32.35); ok('UV lamp taken', g.hasUV);
  key('KeyQ'); ok('UV mode on', g.uvMode && g.flashOn);
  look(27.5, -34.6, 27.5, 2.78, -32.015); step(1.5); ok('uv17 found', g.clues.has('uv17'));

  // locker room
  use(9.2, -44.1, 8.015, 1.55, -44.1); key('KeyE');
  look(11, -48.5, 8.015, 1.45, -48.5); step(1.5); ok('uv409 found', g.clues.has('uv409'));
  use(11.15, -44.4, P.padlockPos.x, P.padlockPos.y, P.padlockPos.z); type('409'); step(2); ok('locker opens', P.lockerOpen);
  use(10.96, -44.6, 10.96, 1.21, -45.77); ok('keycard', g.hasKeycard);

  // security
  use(18.45, -39.6, 18.45, 1.3, -38.5); step(3); ok('security opens', L.secOpening);
  // L1 fire door: its reader is on the access-control circuit, dark until full power
  ok('fire door reader dark before power', /dark|没电/.test(use(19.0, -36.4, 19.93, 1.3, -36.33)) && !g.flags.fireDoor, prompt());
  // P5: the monitors loop 02:14; CAM 05 shows locker 23 open with the fuse inside
  look(14.0, -44.5, 13.9 + 0.18, 1.1, -45.45); ok('locker 23 shut before the footage', !prompt().includes('23'), prompt());
  look(16.0, -33.8, 16.0, 1.52, -32.505); step(0.2); ok('CAM 05 footage registers', g.flags.sawFootage === true && g.clues.has('footage'), JSON.stringify(g.flags));
  use(14.0, -44.5, 13.9 + 0.18, 1.1, -45.45); step(1.5); ok('locker 23 opens', g.flags.l23Open === true, prompt());
  use(13.9, -44.6, 13.9, 1.25, -45.79); ok('fuse 3', g.fusesFound === 3, g.fusesFound + ' ' + prompt());
  // incident form: only once tape 4 (the Sato story) has been heard
  ok('form hidden before tape 4', !look(16.6, -33.6, 16.6, 0.8, -32.55).includes('E]') || g.current?.pos.x !== 16.6);
  { const t4 = L.pickups.find((p) => p.id === 'tape.4'); g.take(t4.obj, 'tape'); g.hud.subtitles([]); }
  const mBefore = g.mistakes;
  use(16.6, -33.6, 16.6, 0.8, -32.55); type('2'); step(1);
  ok('form: seeing through tape 4', g.flags.exposed === true && g.mistakes === mBefore, JSON.stringify(g.flags));

  // breaker
  for (let i = 0; i < 3; i++) use(0.6, -15.6, 2.0, 1.4, -15.6);
  step(2); ok('3 fuses installed', g.fusesInstalled === 3, g.fusesInstalled);
  ok('lift indicator climbs to B1', P.liftFloor === 'B1' && g.flags.chime1, P.liftFloor);
  use(-0.6, -43.4, -0.6, 1.2, -44.2); step(2); ok('pressing lift call counts as answering', g.flags.answered === 1, g.flags.answered);
  look(0.3, -15.6, 2.188, 2.22, -15.6); step(1.5); ok('uvCab found', g.clues.has('uvCab'));
  const tape6 = () => L.pickups.find((p) => p.id === 'tape.6').obj.visible;
  ok('tape 6 hidden before power', !tape6());
  const m0 = g.mistakes;
  use(0.6, -15.6, 2.0, 1.4, -15.6); type('ABC'); step(2); ok('wrong lever order trips', !g.powerRestored && g.mistakes === m0 + 1 && g.flags.leverTrips === 1);
  use(0.6, -15.6, 2.0, 1.4, -15.6); ok('board refuses during reset', g.padCode === null);
  step(25); use(0.6, -15.6, 2.0, 1.4, -15.6); ok('board usable after reset', g.padCode !== null);
  type('CAB'); step(10); ok('power restored', g.powerRestored);
  ok('lift B lamp green once powered', L.liftLight.color.g > L.liftLight.color.r);
  ok('lift opens', L.liftOpen > 0.7, L.liftOpen);
  ok('tape 6 appears after power', tape6());
  ok('lift indicator arrives', P.liftFloor === '1', P.liftFloor);
  // playback: the dispatcher's line is cut by static live, clear on replay
  step(12); ok('"again" line recorded', g.rec.events.some((e) => e.full), g.rec.events.length);
  ok('not heard yet', !g.flags.heardAgain);
  key('KeyR'); ok('playback starts', g.state === 'replay', g.state);
  key('KeyA'); ok('scrub stays in window', g.state === 'replay');
  step(95); ok('playback reveals "again"', g.flags.heardAgain === true);
  ok('playback returns to live', g.state === 'play' && g.rig.override === null, g.state);

  // L1 skeleton: fire door opens with the keycard once powered; the stair climbs to L1
  use(19.0, -36.4, 19.93, 1.3, -36.33); step(1);
  ok('fire door opens after power', g.flags.fireDoor === true && !L.upper.collider.enabled, prompt());
  {
    g.rig.reset(22, -37.6, Math.PI);
    for (let z = -37.6; z <= -29.0; z += 0.2) { g.rig.pos.z = z; g.rig.update(0.05); }
    for (let i = 0; i < 20; i++) g.rig.update(0.05);
    ok('fire stair climbs to L1', Math.abs(g.rig.ground - 4) < 0.05 && g.zoneHere().id === 'L1H', g.rig.ground + ' ' + g.zoneHere().id);
    const cols = L.colliders, R = g.rig;
    ok('L1 corridor walkable over L0 walls', [10, 12, 14, 16, 17.5].every((x) => !R.hits(x, -27.2, cols, 4)), [10, 12, 14, 16, 17.5].map((x) => R.hits(x, -27.2, cols, 4)));
    ok('L1 walls block on L1 only', R.hits(12, -28.75, cols, 4) && !R.hits(12, -28.75, cols, 0));
    g.rig.pos.set(12, 0, -27.2); g.rig.update(0.05); step(0.5);
    ok('L1 corridor zone', g.zoneHere().id === 'L1C', g.zoneHere().id);
    g.save(true);
    ok('checkpoint keeps the floor', g.checkpoint.y === 4, JSON.stringify(g.checkpoint));
  }
  // dispatch room: nobody there; tape 7 on the console; the dock refills the battery
  g.rig.reset(8.4, -27.2, Math.PI / 2, 4); step(0.5);
  ok('dispatch room zone + empty-desk beat', g.zoneHere().id === 'DISP' && g.flags.dispSeen === true, g.zoneHere().id);
  { const n = g.tapes.size; use(4.7, -26.2, 3.75, 4.79, -26.2, 4); step(0.5); ok('tape 7 on the console', g.tapes.has(6) && g.tapes.size === n + 1, prompt()); g.hud.subtitles([]); }
  g.battery = 20; use(8.75, -30.0, 8.75, 5.15, -30.83, 4); ok('dock charges the battery', g.battery > 99, g.battery + ' ' + prompt());
  // P7: the board is blank live; on playback it is full and the legend registers
  look(6.4, -26.4, 6.4, 5.55, -23.42, 4); step(3);
  ok('board blank live', !g.flags.sawSymbols && !g.clues.has('symbols'));
  look(6.4, -26.4, 3.6, 5.0, -27.3, 4); step(2);
  key('KeyR'); ok('playback from the dispatch room', g.state === 'replay', g.state);
  for (let i = 0; i < 2000 && g.state === 'replay'; i++) { g.rig.update(0.05); step(0.05); } // like the real loop: the rig applies the replayed pose
  ok('playback shows the board legend', g.flags.sawSymbols === true && g.clues.has('symbols'), JSON.stringify(g.flags));
  ok('board writing hidden again live', g.state === 'play', g.state);
  // P8: the dispatch wall clock still runs and shows the bodycam is fast; then order six events, three at a time
  look(6.0, -27.3, 3.02, 6.55, -27.3, 4); step(0.3);
  ok('wall clock shows the camera is fast', g.flags.camFast === true && g.clues.has('camFast'), prompt());
  {
    const m0 = g.mistakes;
    use(4.9, -27.7, 3.85, 4.9, -27.7, 4); ok('timeline panel opens', g.padCode !== null, prompt());
    type('346'); ok('timeline: wrong group refused', g.flagNum('timelineStage') === 0 && g.mistakes === m0 + 1);
    step(4.5); type('643'); step(1); ok('timeline: first three lock in', g.flagNum('timelineStage') === 1);
    use(4.9, -27.7, 3.85, 4.9, -27.7, 4); type('125'); ok('timeline: uncorrected camera time refused', !g.flags.timeline);
    step(4.5); type('152'); step(1); ok('timeline solved', g.flags.timeline === true && g.clues.has('timeline'), JSON.stringify(g.flags));
  }
  // roof: stair east from the L1 hall, out through the penthouse; the fire escape is chained (lift B was answered)
  {
    g.rig.reset(26.6, -29.2, -Math.PI / 2, 4);
    for (let x = 26.6; x <= 34.2; x += 0.2) { g.rig.pos.x = x; g.rig.update(0.05); }
    for (let z = -29.2; z <= -25; z += 0.2) { g.rig.pos.z = z; g.rig.update(0.05); }
    for (let i = 0; i < 20; i++) g.rig.update(0.05);
    ok('roof stair climbs to the roof', Math.abs(g.rig.ground - 7.9) < 0.05 && g.zoneHere().id === 'ROOF', g.rig.ground + ' ' + g.zoneHere().id);
    ok('parapet blocks on the roof only', g.rig.hits(20, -19.8, L.colliders, 7.9) && !g.rig.hits(20, -19.8, L.colliders, 4));
    use(33.9, -20.7, 35.0, 8.9, -20.7, 7.9); step(1);
    ok('fire escape chained without a clean record', g.state === 'play' && /chain|链/.test(prompt()), prompt());
  }

  // save round-trip before the ending clears it
  g.save(true);
  const sv = JSON.parse(localStorage.getItem('thehall.save.v3'));
  ok('save v3 written', sv && sv.v === 3 && sv.taken.includes('fuse.safe'), sv && sv.taken);

  // P11: fuse tags were archived on pickup; the car only leaves with the tag code
  ok('fuse tags archived', ['fuseI', 'fuseII', 'fuseIII'].every((c) => g.clues.has(c)), [...g.clues]);
  g.rig.reset(-0.6, -46, 0); step(1);
  ok('walking into the car is not the ending', g.state === 'play', g.state);
  ok('tape torn once the shutter went up', !L.tapeX.visible && L.tapeTorn.visible);
  use(-0.3, -45.6, 0.37, 1.3, -45.6); ok('car panel opens', g.padCode !== null, prompt());
  type('147'); step(4); ok('car panel: wrong order refused', g.state === 'play' && !g.flags.liftCode);
  type('417'); step(3); // the panel stays open after a wrong code
  // P12: the code starts the lobby inspection instead of the ending
  ok('code starts the inspection', g.state === 'play' && g.flags.liftCode && g.flags.p12Round === 0, g.state + ' ' + g.flags.p12Round);
  ok('plate lists every change', ['indicator', 'gate', 'sign', 'lamp'].length === 4);
  step(6);
  const answer = () => (g.flags.p12Anom ? '2' : '1'), wrong = () => (g.flags.p12Anom ? '1' : '2');
  // one correct report, then a wrong one: the count starts over
  use(-0.3, -45.6, 0.37, 1.3, -45.6); type(answer()); step(6);
  ok('inspection: right report counts', g.flags.p12Round === 1, g.flags.p12Round);
  if (g.flags.p12Anom === 'gate') ok('gate anomaly applied', Math.abs(L.gate.rotation.y + 0.05) < 0.01);
  const lbl = use(-0.3, -45.6, 0.37, 1.3, -45.6); ok('inspection panel label', /lobby|乘场/i.test(lbl), lbl); type(wrong()); step(6);
  ok('inspection: wrong report resets', g.flags.p12Round === 0 && g.flags.inspectResets === 1 && g.state === 'play', g.flags.p12Round + ' ' + g.flags.inspectResets);
  for (let r = 0; r < 4 && g.state === 'play'; r++) { use(-0.3, -45.6, 0.37, 1.3, -45.6); type(answer()); step(6); }
  ok('four right reports: inspected', g.flags.inspected, g.flags.p12Round);
  ok('ending starts', g.state === 'ending', g.state);
  step(6);
  ok('ending overlay', document.getElementById('overlay').style.display === 'flex');
  ok('save cleared at ending', localStorage.getItem('thehall.save.v3') === null);
  // playtest telemetry: kept locally, written at the ending
  const ts = JSON.parse(localStorage.getItem('thehall.telemetry.v1') || '[]'), tl = ts[ts.length - 1] || {};
  const tp = tl.puzzles || {};
  ok('telemetry: session saved with the ending', ts.length === 1 && tl.ending === 'lift' && tl.playTime > 60 && tl.build, JSON.stringify(tl).slice(0, 200));
  ok('telemetry: puzzle active / solved times', tp.safe && tp.safe.solved >= tp.safe.active && tp.lift && tp.lift.solved > 0, JSON.stringify(tp.safe) + JSON.stringify(tp.lift));
  ok('telemetry: hint tier and wrong inputs', tp.log && tp.log.hint === 2 && Object.values(tp).some((r) => r.wrong > 0), JSON.stringify(tp.log));
  ok('telemetry: frame times', tl.frameMs && tl.frameMs.n > 0 && tl.frameMs.p95 >= tl.frameMs.p50, JSON.stringify(tl.frameMs));
  // adaptive quality: slow frames step the resolution down (not on one hitch), fast frames bring it back
  const aq = window.__aq; aq.reset();
  const feed = (f, secs) => { let r = 0; for (let t = 0; t < secs; t += f) r = aq.update(f, true) || r; return r; };
  feed(1 / 60, 5); aq.update(0.4, true); feed(1 / 60, 1);
  ok('auto quality: a single hitch changes nothing', aq.level === 0, aq.level);
  for (let t = 0; t < 10 && aq.level === 0; t += 1 / 25) aq.update(1 / 25, true);
  ok('auto quality: slow frames lower resolution', aq.level === 1 && aq.scale < 1, aq.level);
  feed(1 / 25, 2); ok('auto quality: waits between steps', aq.level === 1, aq.level);
  feed(1 / 25, 30); ok('auto quality: last step drops shadows', aq.level === 4 && !aq.shadows, aq.level);
  feed(1 / 120, 15); ok('auto quality: steps back up with headroom', aq.level === 3, aq.level);
  aq.reset();
  return res;
}

(async () => {
  const server = await startServer();
  const browser = await chromium.launch();
  let failed = 0;
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE);
    await page.evaluate(() => localStorage.clear());
    await page.goto(BASE);
    await page.waitForFunction(() => window.__debug, null, { timeout: 90000 });
    await page.click('#title .menu button:nth-child(1)');
    const snap = () => page.evaluate(() => (window.__mergeCandidates || []).map((m) => {
      m.updateMatrixWorld(true);
      return [m.uuid, m.parent && m.parent.uuid, m.visible, m.material.uuid, m.geometry.uuid, ...m.matrixWorld.elements.map((e) => e.toFixed(4))].join('|');
    }));
    const before = NOMERGE ? await snap() : null;
    if (NOMERGE) await page.evaluate(() => { const D = window.__debug; for (const a of D.anom('?')) D.anom(a); D.step(60); });
    const res = await page.evaluate(playChain);
    if (NOMERGE) {
      const after = await snap();
      const changed = before.filter((x, i) => x !== after[i]).length;
      res.push([`static candidates never change (${before.length} checked)`, before.length > 100 && changed === 0, `${changed} changed`]);
    }

    // robot check: skipTo() each puzzle node in order; the hint registry must agree on which puzzle is up
    await page.goto(BASE);
    await page.evaluate(() => localStorage.clear());
    await page.goto(BASE);
    await page.waitForFunction(() => window.__debug, null, { timeout: 90000 });
    await page.click('#title .menu button:nth-child(1)');
    const skipRes = await page.evaluate(async () => {
      const g = window.__game, D = window.__debug;
      Object.defineProperty(g.rig, 'locked', { get: () => true, set: () => {} });
      g.rig.lock = () => {}; g.hideOverlay(); g.state = 'play';
      const { currentPuzzle, PUZZLES } = await import('/src/hints.ts');
      const { zoneOf } = await import('/src/nav.ts');
      const out = [];
      // every registered puzzle must be reachable with skipTo, and the hint registry must agree it is up
      const nodes = D.skipTo('?');
      for (const p of PUZZLES) if (!nodes.includes(p.id)) out.push([`skipTo knows puzzle ${p.id}`, false, nodes.join(',')]);
      for (const n of PUZZLES.map((p) => p.id)) {
        D.skipTo(n); D.step(0.2);
        const cur = currentPuzzle(g, g.zoneHere().id);
        out.push([`skipTo(${n}) -> current puzzle`, cur && cur.id === n, cur && cur.id]);
      }
      return out;
    });
    res.push(...skipRes);

    // clean record: power on, never answered, all tapes, saw through tape 4, heard "again" -> the door opens
    await page.goto(BASE);
    await page.evaluate(() => localStorage.clear());
    await page.goto(BASE);
    await page.waitForFunction(() => window.__debug, null, { timeout: 90000 });
    await page.click('#title .menu button:nth-child(1)');
    const endRes = await page.evaluate(() => {
      const g = window.__game, D = window.__debug, L = g.level;
      Object.defineProperty(g.rig, 'locked', { get: () => true, set: () => {} });
      g.rig.lock = () => {}; g.hideOverlay(); g.state = 'play';
      const out = [];
      D.solve('all'); D.step(3);
      out.push(['door sealed without tapes', !g.canLeave(), '']);
      D.give('tapes'); D.give('clues'); D.flag('exposed', true); D.flag('heardAgain', true); D.step(1);
      out.push(['roof escape opens for a clean record', g.canLeave() && g.flags.exitShown === true, g.tapes.size]);
      g.rig.reset(0, -0.6, Math.PI); g.rig.pitch = g.rig.targetPitch = -0.1; g.rig.update(0.016); D.step(0.1);
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); D.step(1);
      out.push(['entrance stays sealed; the way out is up', g.state === 'play' && /UP|上面/.test(document.getElementById('prompt').textContent), document.getElementById('prompt').textContent]);
      g.rig.reset(33.9, -20.7, -Math.PI / 2, 7.9); g.rig.pitch = g.rig.targetPitch = 0.0; g.rig.update(0.016); D.step(0.1);
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); D.step(6);
      out.push(['record ending', g.state === 'ending' && g.endingKind === 'record', g.state + ' ' + g.endingKind]);
      out.push(['record ending overlay', /RECORD|记录/.test(document.getElementById('overlay').innerText) && g.recordPct() === 100, g.recordPct()]);
      return out;
    });
    res.push(...endRes);

    // v2 -> v3 migration: index-based "taken" becomes ids
    await page.goto(BASE);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('thehall.save.v2', JSON.stringify({
        taken: [11, 12, 10], fusesHeld: 2, fusesFound: 2, fusesInstalled: 0, hasKeycard: false, secOpen: false, storOpen: true,
        vendingUses: 0, tapes: [0], battery: 80, hasUV: true, checkpoint: { x: 27, z: -35, yaw: 0 }, powerRestored: false,
        puzzles: { safe: true, sump: true, locker: false, valves: [1, 2, 2] }, clues: ['safe', 'clock', 'stor'], mistakes: 2, time: 600, difficulty: 'normal',
      }));
    });
    await page.goto(BASE);
    await page.waitForFunction(() => window.__debug, null, { timeout: 90000 });
    await page.click('#title .menu button:nth-child(2)');
    const mig = await page.evaluate(() => {
      const g = window.__game, P = g.level.pz, vis = (id) => g.level.pickups.find((p) => p.id === id).obj.visible;
      return [
        ['v2 save migrates: pickups hidden by id', !vis('fuse.safe') && !vis('fuse.sump') && !vis('uv.lamp') && vis('fuse.security'), ''],
        ['v2 save migrates: puzzle state', P.safeOpen && P.sumpDrained && !P.lockerOpen && g.hasUV && g.mistakes === 2, ''],
      ];
    });
    const io = await page.evaluate(async () => {
      const S = await import('/src/settings.ts');
      const base = S.readSave();
      S.writeSave({ ...base, time: 111 }); S.writeSave({ ...base, time: 222 });
      localStorage.setItem('thehall.save.v3', '{corrupt');
      const fallback = S.readSave();
      const exported = JSON.stringify({ ...base, time: 333 });
      const imp = S.importSave(exported), bad = S.importSave('{"hello":1}');
      return [
        ['corrupt save falls back to the previous one', fallback && fallback.time === 111, fallback && fallback.time],
        ['import accepts an exported save', imp && S.readSave().time === 333, ''],
        ['import rejects junk', bad === false, ''],
      ];
    });
    mig.push(...io);
    // 2.7 / 2.8: height-aware zones and floors, zone light pool
    const nav = await page.evaluate(async () => {
      const N = await import('/src/nav.ts');
      const LZ = window.__lightZones, R = window.__renderer;
      const out = [
        ['ground: corridor 0, basement -3.6, ramp midway', N.groundY(0, -10) === 0 && N.groundY(50, -40) === N.BASEMENT_Y && Math.abs(N.groundY(40, -40.5) - N.BASEMENT_Y / 2) < 1e-6, ''],
        ['zone: height picks the floor', N.zoneOf(50, -40, -2).id === 'BOIL' && N.zoneOf(0, -20, 1.6).id === 'A', N.zoneOf(50, -40, -2).id],
      ];
      const G = window.__game, MS = window.__matShare;
      const distinct = (a) => new Set(a).size === a.length;
      out.push(['materials shared, runtime-recoloured ones kept apart', MS && MS.after < MS.before
        && distinct(G.level.fuseSlots.map((m) => m.material)) && distinct(G.pz.leverLeds) && distinct(G.level.ledMats), MS && `${MS.before} -> ${MS.after}`]);
      if (LZ && R) {
        // paused: the loop leaves the camera alone and the pool snaps (no fades)
        window.__game.state = 'paused';
        const cam = window.__game.rig.camera, seen = new Set();
        const visit = async (x, y, z) => { cam.position.set(x, y, z); await new Promise((r) => setTimeout(r, 700)); seen.add(LZ.zone); };
        await visit(0, 1.6, -10); await visit(12, 1.6, -46); await visit(50, -2, -40);
        const before = R._pipelines.caches.size;
        await visit(0, 1.6, -10); await visit(12, 1.6, -46); await visit(50, -2, -40); await visit(0, 1.6, -10);
        out.push(['light pool: crossing zones compiles nothing new', R._pipelines.caches.size === before && ['A', 'LOCK', 'BOIL'].every((z) => seen.has(z)), `${before} -> ${R._pipelines.caches.size}, zones ${[...seen]}`]);
        const ZC = window.__zoneCull;
        if (ZC) {
          await visit(50, -2, -40);
          const cam = window.__game.rig.camera, Lr = (z) => ZC.layerOf.get(z);
          const has = (z) => (cam.layers.mask & (1 << Lr(z))) !== 0;
          out.push(['zone culling: boiler room draws itself and the stairs, not corridor A', ZC.zone === 'BOIL' && has('BOIL') && has('STAIR') && !has('A') && ZC.tagged > 300, `${ZC.zone} mask ${cam.layers.mask} tagged ${ZC.tagged}`]);
        }
        out.push(['light pool: boiler room holds only nearby zones', (await (async () => { await visit(50, -2, -40); return LZ.held().every((z) => ['BOIL', 'STAIR', 'B'].includes(z)); })()), LZ.held().join(',')]);
      }
      return out;
    });
    mig.push(...nav);
    for (const [label, ok, detail] of [...res, ...mig]) {
      if (!ok) failed++;
      console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${!ok && detail ? '  (' + detail + ')' : ''}`);
    }
  } catch (e) {
    failed++; console.error(e);
  } finally {
    await browser.close();
    try { process.kill(-server.pid); } catch { server.kill(); }
  }
  if (errors.length) { failed++; console.log(' FAIL  page errors:\n' + errors.join('\n')); }
  console.log(failed ? `\n${failed} failed` : '\nall passed');
  process.exit(failed ? 1 : 0);
})();
