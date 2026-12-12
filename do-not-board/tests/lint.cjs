// Repo rules that a type checker can't see. Run as part of `npm run check`.
const fs = require('fs');
const path = require('path');
const SRC = path.resolve(__dirname, '..', 'src');
let failed = 0;
const fail = (m) => { failed++; console.log(' FAIL  ' + m); };

// 1. Gameplay code must use the seeded rng (src/rng.ts), never Math.random.
const GAMEPLAY = ['game.ts', 'director.ts', 'hints.ts', 'replay.ts', 'scheduler.ts', 'settings.ts', 'debug.ts', 'puzzles.ts'];
for (const f of GAMEPLAY) {
  const p = path.join(SRC, f);
  if (!fs.existsSync(p)) continue;
  fs.readFileSync(p, 'utf8').split('\n').forEach((l, i) => {
    if (/Math\.random\(/.test(l) && !/cosmetic|texture|tex\(/i.test(l)) fail(`${f}:${i + 1} uses Math.random — use rng (gameplay) or fx (cosmetic) from rng.ts`);
  });
}
// puzzles.ts builds canvas textures; Math.random is fine there only inside *Tex functions — checked loosely above.

// 2. File size: plan target is <= 400 lines per file. Report; fail only on runaway growth.
for (const f of fs.readdirSync(SRC).filter((f) => f.endsWith('.ts'))) {
  const n = fs.readFileSync(path.join(SRC, f), 'utf8').split('\n').length;
  if (n > 1400) fail(`${f} has ${n} lines (hard limit 1400) — split it`);
  else if (n > 400) console.log(` note  ${f}: ${n} lines (target <= 400)`);
}
console.log(failed ? `\nlint: ${failed} failed` : 'lint: ok');
process.exit(failed ? 1 : 0);
