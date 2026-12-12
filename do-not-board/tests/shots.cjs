// Reference-shot check: loads every ?shot=N camera, fails on console errors / page errors and on
// scene stats over budget, and writes screenshots to tests/out/ for a human to compare.
// FPS is not measured here (software rendering in CI says nothing about real GPUs).
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PORT = 5198;
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'out');
// Budgets from the plan's baseline (~1016 meshes, 31 point lights); raise deliberately, not by accident.
// lights: lights the shaders loop over (zone pool slots + exterior + flashlight/sky); activeLights: of those, lit.
// drawCalls: per frame, all passes, worst shot (corridor A: ~2050 originally, ~1300 after merging, ~1020 with zone culling)
const BUDGET = { meshes: 1400, lights: 30, materials: 450, activeLights: 28, drawCalls: 1200 };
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
  let failed = 0;
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    let errs = [];
    page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.some((r) => r.test(m.text()))) errs.push(m.text().slice(0, 200)); });
    page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
    const base = `http://127.0.0.1:${PORT}/?webgl&seed=1`;
    await page.goto(base + '&shot=0');
    await page.waitForFunction(() => window.__debug, null, { timeout: 90000 });
    const n = await page.evaluate(() => window.__shotCount ?? 19);
    const stats = await page.evaluate(() => window.__debug.dumpStats());
    const over = Object.entries(BUDGET).filter(([k, v]) => stats[k] > v);
    console.log(`${over.length ? ' FAIL ' : '  ok  '} scene stats ${JSON.stringify(stats)}${over.length ? ' over budget: ' + over.map(([k]) => k).join(',') : ''}`);
    if (over.length) failed++;
    const only = process.env.SHOT !== undefined ? +process.env.SHOT : -1; // SHOT=N: just that camera
    for (let i = 0; i < n; i++) {
      if (only >= 0 && i !== only) continue;
      errs = [];
      await page.goto(`${base}&shot=${i}`);
      await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
      await page.waitForTimeout(1800);
      const label = await page.evaluate(() => document.getElementById('camlabel').textContent);
      await page.screenshot({ path: path.join(OUT, `shot-${String(i).padStart(2, '0')}.png`) });
      const st = await page.evaluate(() => window.__debug.dumpStats());
      if (st.activeLights > BUDGET.activeLights) errs.push(`${st.activeLights} lights on (budget ${BUDGET.activeLights})`);
      if (st.drawCalls > BUDGET.drawCalls) errs.push(`${st.drawCalls} draw calls (budget ${BUDGET.drawCalls})`);
      const ok = errs.length === 0;
      if (!ok) failed++;
      console.log(`${ok ? '  ok  ' : ' FAIL '} shot ${i} ${label} [${st.lightZone} ${st.activeLights} lights, ${st.drawCalls} draws]${ok ? '' : '\n        ' + errs.join('\n        ')}`);
    }
  } catch (e) { failed++; console.error(e); }
  finally { await browser.close(); try { process.kill(-server.pid); } catch { server.kill(); } }
  console.log(failed ? `\n${failed} failed` : `\nall passed — screenshots in ${path.relative(process.cwd(), OUT)}/`);
  process.exit(failed ? 1 : 0);
})();
