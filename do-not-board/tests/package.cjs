// itch.io package: production build, then dist/ zipped with index.html at the zip's root
// (itch's HTML5 upload wants exactly that). Output: release/do-not-board-web-<version>.zip (not in git).
// Then the build is checked in an itch-like iframe: tests/itch.cjs.
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'release');
const { version } = require(path.join(ROOT, 'package.json'));

execSync('npx tsc --noEmit && npx vite build', { cwd: ROOT, stdio: 'inherit' });

// itch serves the zip's files as-is from a subfolder: every URL in the build must be relative
const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const abs = [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map((m) => m[1]);
if (abs.length) { console.error('absolute URLs in dist/index.html (itch serves from a subfolder):', abs); process.exit(1); }

// itch's limits: 1000 files, 200 MB unzipped per file (keep far below)
const files = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : files.push(path.join(d, e.name))));
walk(DIST);
const bytes = files.reduce((n, f) => n + fs.statSync(f).size, 0);

fs.mkdirSync(OUT, { recursive: true });
const zip = path.join(OUT, `do-not-board-web-${version}.zip`);
fs.rmSync(zip, { force: true });
try { execSync(`zip -r -q -X "${zip}" .`, { cwd: DIST }); }
catch { console.error('the `zip` command is needed (or zip the contents of dist/ by hand, index.html at the root)'); process.exit(1); }
console.log(`${files.length} files, ${(bytes / 1048576).toFixed(2)} MB unpacked -> ${path.relative(ROOT, zip)} (${(fs.statSync(zip).size / 1048576).toFixed(2)} MB)`);
