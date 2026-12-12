// itch-like check of the production build (run tests/package.cjs first, or `npm run package`).
// itch puts HTML5 games in an iframe on another origin (*.hwcdn.net / html-classic.itch.zone) and serves
// the zip from a subfolder. Here: dist/ is served under /html/123/ on 127.0.0.1, the host page on localhost
// (a different site), the iframe sandboxed. Fails on console errors, failed requests, or a save that
// doesn't survive a reload of the frame.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const GAME_PORT = 5201, HOST_PORT = 5202, SUB = '/html/123/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.ico': 'image/x-icon' };
const IGNORE = [/GPU stall/i, /adapter/i, /WebGL2 backend/i, /THREE\.WebGPURenderer/i, /Automatic fallback/i];

const serve = (port, handler) => new Promise((r) => { const s = http.createServer(handler); s.listen(port, '127.0.0.1', () => r(s)); });

(async () => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('no dist/: run `npm run package` first'); process.exit(1); }
  const game = await serve(GAME_PORT, (req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    if (!u.startsWith(SUB)) { res.writeHead(404); return res.end(); }
    const f = path.join(DIST, u.slice(SUB.length) || 'index.html');
    if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  const host = await serve(HOST_PORT, (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<!doctype html><title>host</title><body style="margin:0;background:#222">
      <iframe id="g" width="960" height="540" allowfullscreen allow="autoplay; fullscreen *; gamepad"
        sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups allow-downloads"
        src="http://127.0.0.1:${GAME_PORT}${SUB}index.html"></iframe></body>`);
  });

  const browser = await chromium.launch();
  const res = [];
  const ok = (label, cond, detail = '') => { res.push(!!cond); console.log(`${cond ? '  ok  ' : ' FAIL '} ${label}${cond || !detail ? '' : '\n        ' + detail}`); };
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
    const errs = [], bad = [];
    page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.some((r) => r.test(m.text()))) errs.push(m.text().slice(0, 200)); });
    page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
    page.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
    page.on('requestfailed', (r) => bad.push('failed ' + r.url()));
    const load = async () => {
      await page.goto(`http://localhost:${HOST_PORT}/`);
      const frame = page.frames().find((f) => f.url().includes(SUB)) ?? (await (await page.$('#g')).contentFrame());
      await frame.waitForFunction(() => window.__game && window.__game.level, null, { timeout: 90000 });
      return frame;
    };
    let frame = await load();
    ok('loads inside a cross-site sandboxed iframe', true);
    ok('every request served from the subfolder', bad.length === 0, bad.join('\n        '));
    ok('start screen shown', await frame.evaluate(() => getComputedStyle(document.getElementById('title')).display !== 'none'));
    ok('pointer lock request does not throw', await frame.evaluate(() => { try { window.__game.rig.lock(); return true; } catch { return false; } }));
    // a save survives reloading the iframe (third-party storage, partitioned by the host site)
    const saved = await frame.evaluate(() => {
      const g = window.__game; g.hideOverlay(); g.state = 'play'; g.save(true);
      try { return !!localStorage.getItem('thehall.save.v3'); } catch (e) { return 'storage: ' + e.message; }
    });
    ok('save written in the iframe', saved === true, saved);
    frame = await load();
    ok('save still there after reload', await frame.evaluate(() => { try { return !!localStorage.getItem('thehall.save.v3'); } catch { return false; } }));
    await page.waitForTimeout(1500);
    ok('no console errors', errs.length === 0, errs.join('\n        '));
  } catch (e) { res.push(false); console.error(e); }
  finally { await browser.close(); game.close(); host.close(); }
  const failed = res.filter((r) => !r).length;
  console.log(failed ? `\n${failed} failed` : '\nall passed');
  process.exit(failed ? 1 : 0);
})();
