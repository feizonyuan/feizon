// Opening sequence (src/intro.ts): plays it through once with screenshots of each phase
// (tests/out/intro-*.png, for a person to look at), then checks hold-to-skip, the [P] photosensitive
// toggle, that it hands over to the title screen only once the game is loaded, and that it stays
// away from automated runs without ?intro.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PORT = 5203;
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'out');
const IGNORE = [/GPU stall/i, /adapter/i, /WebGL2 backend/i, /THREE\.WebGPURenderer/i, /Automatic fallback/i];

function startServer() {
  return new Promise((resolve, reject) => {
    const p = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const t = setTimeout(() => reject(new Error('vite did not start')), 30000);
    p.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); resolve(p); } });
    p.on('exit', (c) => reject(new Error('vite exited ' + c)));
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  const res = [];
  const ok = (label, cond, detail = '') => { res.push(!!cond); console.log(`${cond ? '  ok  ' : ' FAIL '} ${label}${cond || !detail ? '' : '\n        ' + detail}`); };
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.some((r) => r.test(m.text()))) errs.push(m.text().slice(0, 200)); });
    page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
    const base = `http://127.0.0.1:${PORT}/?webgl&seed=1`;
    const shot = (n) => page.screenshot({ path: path.join(OUT, `intro-${n}.png`) });
    const has = (sel) => page.evaluate((s) => !!document.querySelector(s), sel);

    // without ?intro, automated runs never see it
    await page.goto(base, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
    ok('no intro for automated runs', !(await has('#intro')));

    // full run
    await page.goto(base + '&intro', { waitUntil: 'commit' });
    await page.waitForSelector('#intro .warn', { timeout: 60000 });
    await page.waitForTimeout(400); await shot('0-warning');
    ok('warning screen first', await has('#intro .warn .press'));
    const photo = () => page.evaluate(() => JSON.parse(localStorage.getItem('thehall.settings.v1') || '{}').photosensitive === true);
    await page.keyboard.press('KeyP');
    ok('[P] turns photosensitive mode on', (await photo()) && (await has('#intro.calm')));
    await page.keyboard.press('KeyP');
    ok('[P] again turns it off', !(await photo()) && !(await has('#intro.calm')));
    await page.keyboard.press('Space');
    // the press may queue behind a loading step
    await page.waitForSelector('#intro .studio .name.on', { timeout: 30000 }); await page.waitForTimeout(1800); await shot('1-studio');
    ok('studio card, letterboxed', await has('#intro.letterbox .studio'));
    await page.waitForSelector('#intro .boot .rec.on', { timeout: 15000 }); await page.waitForTimeout(300); await shot('2-boot');
    ok('bodycam boot terminal', (await page.evaluate(() => document.querySelectorAll('#intro .boot .l').length)) >= 10);
    await page.waitForSelector('#intro .ttl h1.on', { timeout: 10000 }); await page.waitForTimeout(1700); await shot('3-title');
    ok('title card', await has('#intro .ttl .sub.on'));
    await page.waitForSelector('#intro .brief', { timeout: 10000 }); await page.waitForTimeout(2600); await shot('4-briefing');
    ok('briefing: four cards', (await page.evaluate(() => document.querySelectorAll('#intro .card.on').length)) === 4);
    await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
    await page.waitForSelector('#intro .go.ready', { timeout: 5000 });
    ok('title screen waiting underneath', await page.evaluate(() => getComputedStyle(document.getElementById('title')).display !== 'none'));
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 5000 });
    ok('a key hands over to the title screen', await page.evaluate(() => window.__game.state === 'title'));

    // hold to skip: straight to the briefing
    await page.goto(base + '&intro', { waitUntil: 'commit' });
    await page.waitForSelector('#intro .warn', { timeout: 60000 });
    await page.keyboard.press('Space'); await page.waitForTimeout(1200);
    await page.keyboard.down('Space'); await page.waitForTimeout(400);
    ok('a short hold does not skip', !(await has('#intro .brief')));
    await page.waitForTimeout(700); await page.keyboard.up('Space'); await page.waitForTimeout(300);
    ok('holding skips to the briefing', await has('#intro .brief'));
    await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
    await page.waitForTimeout(2500);
    await page.mouse.click(640, 360);
    await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 5000 }).catch(() => {});
    ok('a click also continues', !(await has('#intro')));
    ok('no console errors', errs.length === 0, errs.join('\n        '));
  } catch (e) { res.push(false); console.error(e); }
  finally { await browser.close(); try { process.kill(-server.pid); } catch { server.kill(); } }
  const failed = res.filter((r) => !r).length;
  console.log(failed ? `\n${failed} failed` : '\nall passed — screenshots in tests/out/intro-*.png');
  process.exit(failed ? 1 : 0);
})();
