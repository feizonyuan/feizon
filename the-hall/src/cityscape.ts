// Night city around the building: stepped megatowers with procedural window grids, neon trims,
// animated ad screens, elevated highways with streaming traffic, flying cars, a giant hologram,
// searchlights, smog clouds and street glow. Visible from corridor A (west windows) and
// corridor B (south windows). Everything is generated in code; brand names are fictional.
import * as THREE from 'three/webgpu';
import {
  positionWorld, normalWorld, cameraPosition, instanceIndex, hash, float, vec2, vec3, vec4, floor, fract, step,
  abs, select, mix, exp, length, smoothstep, time, sin, cos, positionLocal, normalize, uniform, max, min, uv, texture,
  instancedBufferAttribute, normalView, mx_fractal_noise_float, mod, pow, clamp,
} from 'three/tsl';
import { mulberry32 } from './proceduralTextures';

export const cityUniforms = {
  fogDensity: uniform(0.0135),
  windowGain: uniform(1.15),
  adGain: uniform(2.3),
};

const PI = Math.PI;
const FONT = '"Noto Sans JP","Hiragino Kaku Gothic ProN","Yu Gothic","Microsoft YaHei","PingFang SC","WenQuanYi Zen Hei",sans-serif';

// shared haze: pink/orange smog lit by the streets below, deep teal above
const HAZE_LOW = vec3(0.22, 0.085, 0.13);
const HAZE_MID = vec3(0.075, 0.07, 0.115);
const HAZE_HIGH = vec3(0.018, 0.04, 0.07);
function hazeColor(y: any) {
  return mix(mix(HAZE_LOW, HAZE_MID, smoothstep(-55, 10, y)), HAZE_HIGH, smoothstep(10, 160, y));
}
function cityFog(col: any, extra: any = float(0)) {
  const d = length(positionWorld.sub(cameraPosition));
  const f = float(1).sub(exp(d.mul(cityUniforms.fogDensity).negate())).add(extra).min(0.985);
  return mix(col, hazeColor(positionWorld.y), f);
}

type Tower = { x: number; z: number; w: number; d: number; top: number; style: number; face: 'x' | 'z'; dist: number };

// ------------------------------------------------------------------ canvas ad atlases
let wideCache: THREE.Texture | null = null;
export function adAtlasWide() {
  if (wideCache) return wideCache;
  const W = 512, H = 256;
  const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 4;
  const g = c.getContext('2d')!;
  const tile = (i: number, draw: (x: number, y: number) => void) => {
    const x = (i % 2) * W, y = Math.floor(i / 2) * H;
    g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); draw(x, y); g.restore();
  };
  const text = (s: string, x: number, y: number, size: number, color: string, weight = 900, align: CanvasTextAlign = 'left', glow = 18) => {
    g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = glow; g.fillStyle = color; g.fillText(s, x, y); g.shadowBlur = 0;
  };
  // 0 KAGE RAMEN
  tile(0, (x, y) => {
    const gr = g.createLinearGradient(x, y, x, y + H); gr.addColorStop(0, '#3a0408'); gr.addColorStop(1, '#a3101a');
    g.fillStyle = gr; g.fillRect(x, y, W, H);
    g.fillStyle = '#ffcf3a'; g.beginPath(); g.arc(x + 400, y + 140, 78, 0, PI); g.fill();
    g.strokeStyle = '#fff3c4'; g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + 370 + k * 28, y + 120); g.bezierCurveTo(x + 350 + k * 28, y + 90, x + 395 + k * 28, y + 70, x + 375 + k * 28, y + 40); g.stroke(); }
    text('影ラーメン', x + 26, y + 92, 74, '#ffe14a');
    text('KAGE RAMEN · 24H', x + 30, y + 176, 30, '#ffffff', 700);
    text('¥680', x + 30, y + 222, 34, '#ffcf3a', 900);
  });
  // 1 NEUROLINK
  tile(1, (x, y) => {
    g.fillStyle = '#020a1c'; g.fillRect(x, y, W, H);
    g.strokeStyle = '#1fd6ff'; g.lineWidth = 2; g.globalAlpha = 0.5;
    for (let k = 0; k < 9; k++) { g.beginPath(); for (let i = 0; i <= 64; i++) { const px = x + i * 8, py = y + 200 + Math.sin(i * 0.35 + k) * (8 + k * 3); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
    g.globalAlpha = 1;
    text('NEUROLINK', x + 30, y + 80, 76, '#5ff0ff');
    text('神経を、つなげ。', x + 32, y + 148, 40, '#ffffff', 700);
    g.fillStyle = '#ff2fa0'; g.fillRect(x + 32, y + 178, 120, 6);
  });
  // 2 ORBITAL AIR
  tile(2, (x, y) => {
    const gr = g.createLinearGradient(x, y, x, y + H); gr.addColorStop(0, '#1a0630'); gr.addColorStop(0.6, '#d2462a'); gr.addColorStop(1, '#ffb347');
    g.fillStyle = gr; g.fillRect(x, y, W, H);
    g.fillStyle = '#ffe6b0'; g.beginPath(); g.arc(x + 390, y + 110, 70, 0, PI * 2); g.fill();
    g.strokeStyle = '#ffe6b0'; g.lineWidth = 4; g.beginPath(); g.ellipse(x + 390, y + 110, 120, 22, -0.25, 0, PI * 2); g.stroke();
    text('ORBITAL AIR', x + 26, y + 70, 60, '#ffffff');
    text('月まで、3時間。', x + 28, y + 140, 40, '#fff0d0', 700, 'left', 8);
  });
  // 3 SYNTH SAKE
  tile(3, (x, y) => {
    g.fillStyle = '#16001a'; g.fillRect(x, y, W, H);
    g.fillStyle = '#ff3fd0'; g.beginPath(); g.roundRect(x + 380, y + 40, 70, 190, 18); g.fill();
    g.fillStyle = '#16001a'; g.fillRect(x + 392, y + 120, 46, 70);
    text('SYNTH//SAKE', x + 24, y + 86, 56, '#ff5ae0');
    text('合成酒 · 二日酔いゼロ', x + 26, y + 160, 32, '#ffffff', 700);
  });
  // 4 BLUE KOI
  tile(4, (x, y) => {
    const gr = g.createRadialGradient(x + 360, y + 128, 10, x + 360, y + 128, 260); gr.addColorStop(0, '#0b6f7a'); gr.addColorStop(1, '#021418');
    g.fillStyle = gr; g.fillRect(x, y, W, H);
    g.fillStyle = '#ff7a2a'; g.beginPath(); g.ellipse(x + 360, y + 128, 95, 38, 0.15, 0, PI * 2); g.fill();
    g.beginPath(); g.moveTo(x + 270, y + 115); g.lineTo(x + 205, y + 70); g.lineTo(x + 225, y + 128); g.lineTo(x + 205, y + 190); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x + 380, y + 118, 32, 16, 0.2, 0, PI * 2); g.fill();
    text('青鯉', x + 26, y + 84, 84, '#7ff6ff');
    text('BLUE KOI LOUNGE', x + 28, y + 170, 30, '#ffffff', 700);
  });
  // 5 YAKOU HOTEL
  tile(5, (x, y) => {
    g.fillStyle = '#25000f'; g.fillRect(x, y, W, H);
    g.strokeStyle = '#ff2f7a'; g.lineWidth = 8; g.shadowColor = '#ff2f7a'; g.shadowBlur = 20; g.strokeRect(x + 16, y + 16, W - 32, H - 32); g.shadowBlur = 0;
    text('夜光', x + W / 2, y + 100, 110, '#ff4f8f', 900, 'center');
    text('HOTEL YAKOU · ROOMS ¥4,800/H', x + W / 2, y + 196, 26, '#ffd0e0', 700, 'center');
  });
  // 6 KUSURI pharmacy
  tile(6, (x, y) => {
    g.fillStyle = '#001a08'; g.fillRect(x, y, W, H);
    g.fillStyle = '#39ff6a'; g.shadowColor = '#39ff6a'; g.shadowBlur = 24;
    g.fillRect(x + 380, y + 60, 46, 136); g.fillRect(x + 335, y + 105, 136, 46); g.shadowBlur = 0;
    text('薬 KUSURI', x + 28, y + 90, 64, '#7dff9a');
    text('処方箋なしOK · 義体用も', x + 30, y + 162, 30, '#ffffff', 700);
  });
  // 7 TOKKYU security
  tile(7, (x, y) => {
    g.fillStyle = '#e0b800'; g.fillRect(x, y, W, H);
    g.fillStyle = '#111'; for (let k = -4; k < 20; k++) { g.beginPath(); g.moveTo(x + k * 40, y + H); g.lineTo(x + k * 40 + 20, y + H); g.lineTo(x + k * 40 + 60, y + H - 40); g.lineTo(x + k * 40 + 40, y + H - 40); g.fill(); }
    text('TOKKYU-SEC', x + 26, y + 76, 66, '#111111', 900, 'left', 0);
    text('安全は、買える。', x + 28, y + 150, 44, '#111111', 900, 'left', 0);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  wideCache = t;
  return t;
}

/** Interior wall screen: cycles through the ad atlas with LED dots, scanlines and glitchy change-overs. */
export function wallScreenMaterial(phase: number, gain = 1.5) {
  const atlas = adAtlasWide();
  const sm = new THREE.MeshBasicNodeMaterial();
  const cols = 2, rows = 4;
  const cyc = time.div(7).add(phase);
  const tileI = mod(floor(cyc).add(phase * 3), cols * rows);
  const col = mod(tileI, cols), row = floor(tileI.div(cols));
  const u0 = uv();
  const ph = fract(cyc);
  const glitch = step(0.95, ph);
  const slice = hash(floor(u0.y.mul(30)).add(floor(time.mul(30)))).sub(0.5).mul(0.2).mul(glitch);
  const auv = vec2(fract(u0.x.add(slice)).add(col).div(cols), u0.y.add(float(rows - 1).sub(row)).div(rows));
  const img = texture(atlas, auv).rgb;
  const px = fract(u0.mul(vec2(256, 128)));
  const grid = step(0.12, px.x).mul(step(0.12, px.y)).mul(0.35).add(0.65);
  const scan = sin(u0.y.mul(220).sub(time.mul(8))).mul(0.05).add(0.95);
  const roll = smoothstep(0.0, 0.08, fract(u0.y.sub(time.mul(0.15)))).mul(0.12).add(0.88);
  const noise = hash(u0.x.mul(913).add(u0.y.mul(7771)).add(time.mul(60))).mul(0.06);
  sm.colorNode = img.mul(grid).mul(scan).mul(roll).add(noise).add(vec3(0.3, 0.9, 1).mul(glitch).mul(0.4)).mul(gain);
  return sm;
}

function adAtlasTall() {
  const W = 128, H = 512;
  const words: [string, string, string][] = [
    ['ホテル夜光', '#ff3f8a', '#2a0010'], ['影ラーメン', '#ffd23a', '#2a0800'], ['薬局24時', '#4dff7a', '#00160a'], ['電脳通り', '#41e8ff', '#001620'],
    ['カラオケ', '#c86bff', '#14002a'], ['青鯉', '#5ff6ff', '#001a1c'], ['義体修理', '#ff6a2a', '#200800'], ['酒場', '#ff3a3a', '#200000'],
  ];
  const c = document.createElement('canvas'); c.width = W * 8; c.height = H;
  const g = c.getContext('2d')!;
  words.forEach(([w, col, bg], i) => {
    const x = i * W;
    g.fillStyle = bg; g.fillRect(x, 0, W, H);
    g.strokeStyle = col; g.lineWidth = 6; g.shadowColor = col; g.shadowBlur = 16; g.strokeRect(x + 10, 10, W - 20, H - 20);
    const chars = [...w];
    const size = Math.min(96, (H - 60) / chars.length);
    g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col;
    chars.forEach((ch, k) => g.fillText(ch, x + W / 2, 34 + size * 0.55 + k * ((H - 68) / chars.length)));
    g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.globalAlpha = 0.55;
    chars.forEach((ch, k) => g.fillText(ch, x + W / 2, 34 + size * 0.55 + k * ((H - 68) / chars.length)));
    g.globalAlpha = 1;
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function neonSignTexture(lines: string[], color: string, w = 1024, h = 256, sub?: string) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, w, h);
  const size = Math.floor(h * (sub ? 0.5 : 0.66) / lines.length);
  g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    const y = h * (sub ? 0.38 : 0.5) + (i - (lines.length - 1) / 2) * size * 1.05;
    for (const [blur, alpha, fill] of [[34, 0.9, color], [12, 1, color], [0, 0.85, '#ffffff']] as const) {
      g.shadowColor = color; g.shadowBlur = blur; g.globalAlpha = alpha; g.fillStyle = fill; g.fillText(ln, w / 2, y);
    }
  });
  if (sub) {
    g.globalAlpha = 1; g.shadowBlur = 10; g.shadowColor = color; g.fillStyle = '#ffffff';
    g.font = `700 ${Math.floor(h * 0.16)}px ${FONT}`; g.fillText(sub, w / 2, h * 0.82);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ------------------------------------------------------------------ main
export function buildCity(scene: THREE.Scene) {
  const group = new THREE.Group();
  scene.add(group);
  const rnd = mulberry32(2077);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const BASE = -62;

  // ---------------------------------------------------------- tower placement
  const towers: Tower[] = [];
  const westBands = [
    { x: [-20, -36], n: 14, top: [-34, -6], w: [10, 16] },
    { x: [-46, -95], n: 30, top: [8, 120], w: [10, 18] },
    { x: [-150, -330], n: 44, top: [45, 150], w: [14, 30] },
  ];
  for (const b of westBands) for (let i = 0; i < b.n; i++) {
    const w = b.w[0] + rnd() * (b.w[1] - b.w[0]), d = b.w[0] + rnd() * (b.w[1] - b.w[0]);
    const x = b.x[0] + (b.x[1] - b.x[0]) * rnd();
    const z = 70 - rnd() * 250;
    if (b.top[1] > 0 && x > -140 && z < 12 && z > -50) continue; // keep an avenue open in front of the windows
    towers.push({ x, z, w, d, top: b.top[0] + rnd() * (b.top[1] - b.top[0]), style: Math.floor(rnd() * 3), face: 'x', dist: -x });
  }
  const southBands = [
    { z: [-62, -78], n: 10, top: [-34, -8], w: [10, 16] },
    { z: [-86, -135], n: 24, top: [8, 120], w: [10, 18] },
    { z: [-170, -340], n: 36, top: [45, 150], w: [14, 30] },
  ];
  for (const b of southBands) for (let i = 0; i < b.n; i++) {
    const w = b.w[0] + rnd() * (b.w[1] - b.w[0]), d = b.w[0] + rnd() * (b.w[1] - b.w[0]);
    const z = b.z[0] + (b.z[1] - b.z[0]) * rnd();
    const x = -15 + rnd() * 210;
    if (x < 6 && z > -100) continue; // keep the corner open (overlaps the west set)
    if (b.top[1] > 0 && z > -150 && x > 4 && x < 52) continue; // avenue in front of the east wing
    towers.push({ x, z, w, d, top: b.top[0] + rnd() * (b.top[1] - b.top[0]), style: Math.floor(rnd() * 3), face: 'z', dist: -z });
  }
  // the two hero towers: one per view, with a hologram on top
  towers.push({ x: -158, z: -20, w: 36, d: 34, top: 74, style: 1, face: 'x', dist: 158 });
  towers.push({ x: 28, z: -178, w: 36, d: 30, top: 70, style: 1, face: 'z', dist: 178 });

  // ---------------------------------------------------------- tower boxes (tiers)
  type Box = { cx: number; cz: number; w: number; d: number; y0: number; y1: number; style: number; seed: number };
  const boxes: Box[] = [];
  const crowns: { x: number; y: number; z: number; t: Tower }[] = [];
  for (const t of towers) {
    const seed = rnd() * 100;
    const tiers = t.top > 150 ? 3 : t.top > 70 ? 2 : 1;
    let y0 = BASE, w = t.w, d = t.d;
    for (let k = 0; k < tiers; k++) {
      const y1 = k === tiers - 1 ? t.top : BASE + (t.top - BASE) * (k === 0 ? 0.55 + rnd() * 0.15 : 0.8 + rnd() * 0.08);
      boxes.push({ cx: t.x, cz: t.z, w, d, y0, y1, style: t.style, seed: seed + k * 7 });
      y0 = y1; w *= 0.68 + rnd() * 0.14; d *= 0.68 + rnd() * 0.14;
    }
    crowns.push({ x: t.x, y: t.top, z: t.z, t });
    // spire on some tall ones
    if (t.top > 120 && rnd() < 0.6) boxes.push({ cx: t.x, cz: t.z, w: 1.2, d: 1.2, y0: t.top, y1: t.top + 14 + rnd() * 22, style: 2, seed: seed + 99 });
  }

  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const attr = new Float32Array(boxes.length * 2);
  boxes.forEach((b, i) => { attr[i * 2] = b.style; attr[i * 2 + 1] = b.seed; });
  const bAttr: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(attr, 2));
  const mat = new THREE.MeshBasicNodeMaterial();
  mat.fog = false;
  {
    const wp = positionWorld, n = normalWorld;
    const style = bAttr.x, seed = bAttr.y;
    const horiz = select(abs(n.x).greaterThan(0.5), wp.z, wp.x);
    const isSide = step(abs(n.y), 0.5);
    // --- residential megablock: small windows, mixed warm/cool, lots of lit
    const gA = vec2(horiz.div(1.7), wp.y.div(3.1));
    const cA = floor(gA), lA = fract(gA);
    const hA = hash(cA.x.mul(13.13).add(cA.y.mul(71.71)).add(seed.mul(17.3)));
    const densA = hash(seed.mul(9.1)).mul(0.3).add(0.28);
    const litA = step(float(1).sub(densA), hA);
    const shapeA = step(0.2, lA.x).mul(step(lA.x, 0.8)).mul(step(0.28, lA.y)).mul(step(lA.y, 0.8));
    const tint = hash(cA.x.add(cA.y.mul(3.3)).add(seed));
    const cAmber = vec3(1.0, 0.62, 0.28), cWhite = vec3(0.9, 0.92, 1.0), cCyan = vec3(0.3, 0.95, 1.0), cMag = vec3(1.0, 0.3, 0.75), cGreen = vec3(0.5, 1.0, 0.55);
    const colA = select(tint.lessThan(0.42), cAmber, select(tint.lessThan(0.66), cWhite, select(tint.lessThan(0.82), cCyan, select(tint.lessThan(0.94), cMag, cGreen))));
    const winA = colA.mul(litA.mul(shapeA)).mul(hash(cA.x.mul(1.7).add(cA.y)).mul(0.6).add(0.45));
    const slabA = step(fract(wp.y.div(3.1)), 0.1).mul(0.018);
    // --- corporate glass: strip windows, whole floors lit cold
    const gB = vec2(horiz.div(0.95), wp.y.div(3.8));
    const cB = floor(gB), lB = fract(gB);
    const rowLit = step(0.58, hash(cB.y.mul(7.77).add(seed.mul(31.1))));
    const cellLit = step(0.8, hash(cB.x.mul(5.1).add(cB.y.mul(17.7)).add(seed)));
    const shapeB = step(0.06, lB.x).mul(step(lB.x, 0.94)).mul(step(0.14, lB.y)).mul(step(lB.y, 0.9));
    const colB = mix(vec3(0.75, 0.88, 1.0), vec3(0.4, 0.95, 1.0), hash(cB.y.add(seed)).mul(0.8));
    const winB = colB.mul(max(rowLit.mul(0.75), cellLit).mul(shapeB)).mul(0.7);
    // --- industrial: dark mass with sparse amber slits
    const gC = vec2(horiz.div(3.2), wp.y.div(4.2));
    const cC = floor(gC), lC = fract(gC);
    const litC = step(0.82, hash(cC.x.mul(3.3).add(cC.y.mul(9.9)).add(seed)));
    const shapeC = step(0.42, lC.x).mul(step(lC.x, 0.58)).mul(step(0.2, lC.y)).mul(step(lC.y, 0.85));
    const winC = vec3(1.0, 0.55, 0.2).mul(litC.mul(shapeC)).mul(0.9);

    const isA = step(style, 0.5), isB = step(0.5, style).mul(step(style, 1.5)), isC = step(1.5, style);
    const flick = step(0.996, hash(cA.x.add(cA.y).add(floor(time.mul(2)).mul(0.13)).add(seed)));
    const win = winA.mul(isA).add(winB.mul(isB)).add(winC.mul(isC)).mul(isSide).mul(float(1).sub(flick)).mul(cityUniforms.windowGain);
    const facade = mix(vec3(0.03, 0.032, 0.042), vec3(0.018, 0.03, 0.05), isB).add(slabA.mul(isA))
      .mul(hash(floor(horiz.div(6)).add(floor(wp.y.div(9)).mul(3.1)).add(seed)).mul(0.5).add(0.75));
    // underlit by the street glow
    const uplight = vec3(0.16, 0.06, 0.08).mul(smoothstep(-20, -62, wp.y)).mul(isSide);
    mat.colorNode = cityFog(facade.add(win).add(uplight));
  }
  const inst = new THREE.InstancedMesh(geo, mat, boxes.length);
  boxes.forEach((b, i) => {
    m.compose(v.set(b.cx, b.y0, b.cz), q.identity(), s.set(b.w, b.y1 - b.y0, b.d));
    inst.setMatrixAt(i, m);
  });
  inst.frustumCulled = false;
  group.add(inst);

  // ---------------------------------------------------------- neon trims (corner strips, tier bands)
  const NEON = [new THREE.Color(3.2, 0.35, 1.9), new THREE.Color(0.3, 2.6, 3.2), new THREE.Color(3.2, 2.1, 0.35), new THREE.Color(3.4, 0.4, 0.25), new THREE.Color(1.6, 0.6, 3.4)];
  const trims: { p: THREE.Vector3; s: THREE.Vector3; c: THREE.Color }[] = [];
  for (const b of boxes) {
    if (b.w < 3) continue;
    const r = mulberry32(Math.floor(b.seed * 1000))();
    if (r > 0.45) continue;
    const col = NEON[Math.floor(r * 100) % NEON.length];
    const h = b.y1 - b.y0;
    // vertical corner strips on the two street-facing corners
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1]] as const) {
      if (r < 0.2 && sx < 0) continue;
      trims.push({ p: new THREE.Vector3(b.cx + sx * b.w / 2, b.y0 + h / 2, b.cz + sz * b.d / 2), s: new THREE.Vector3(0.35, h, 0.35), c: col });
    }
    // band around the top of the tier
    const y = b.y1 - 0.6;
    trims.push({ p: new THREE.Vector3(b.cx, y, b.cz + b.d / 2), s: new THREE.Vector3(b.w + 0.1, 0.4, 0.3), c: col });
    trims.push({ p: new THREE.Vector3(b.cx, y, b.cz - b.d / 2), s: new THREE.Vector3(b.w + 0.1, 0.4, 0.3), c: col });
    trims.push({ p: new THREE.Vector3(b.cx + b.w / 2, y, b.cz), s: new THREE.Vector3(0.3, 0.4, b.d + 0.1), c: col });
    trims.push({ p: new THREE.Vector3(b.cx - b.w / 2, y, b.cz), s: new THREE.Vector3(0.3, 0.4, b.d + 0.1), c: col });
  }
  {
    const tm = new THREE.MeshBasicNodeMaterial(); tm.fog = false;
    const pulse = sin(time.mul(1.3).add(float(instanceIndex).mul(0.37))).mul(0.12).add(0.88);
    const ca = new Float32Array(trims.length * 3);
    trims.forEach((t, i) => { ca[i * 3] = t.c.r; ca[i * 3 + 1] = t.c.g; ca[i * 3 + 2] = t.c.b; });
    const tc: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(ca, 3));
    tm.colorNode = cityFog(tc.mul(pulse));
    const ti = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), tm, trims.length);
    trims.forEach((t, i) => { m.compose(t.p, q.identity(), t.s); ti.setMatrixAt(i, m); });
    ti.frustumCulled = false;
    group.add(ti);
  }

  // ---------------------------------------------------------- rooftop beacons
  {
    const tall = crowns.filter((c) => c.y > 60);
    const bm = new THREE.MeshBasicNodeMaterial(); bm.fog = false;
    bm.colorNode = vec3(5, 0.25, 0.15).mul(step(0.0, sin(time.mul(2.6).add(float(instanceIndex).mul(1.7)))).mul(0.95).add(0.05));
    const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 8, 6), bm, tall.length);
    tall.forEach((c, i) => { m.makeTranslation(c.x, c.y + 1, c.z); beacons.setMatrixAt(i, m); });
    beacons.frustumCulled = false;
    group.add(beacons);
  }

  // ---------------------------------------------------------- ad screens on facades
  const wideTex = adAtlasWide(), tallTex = adAtlasTall();
  const screenMat = (atlas: THREE.Texture, cols: number, rows: number, res: [number, number], aAttr: any) => {
    const sm = new THREE.MeshBasicNodeMaterial(); sm.fog = false;
    const tileBase = aAttr.x, phase = aAttr.y;
    const cyc = time.div(9).add(phase);
    const tileI = mod(tileBase.add(floor(cyc)), cols * rows);
    const col = mod(tileI, cols), row = floor(tileI.div(cols));
    const u0 = uv();
    // glitch slice near the change-over
    const ph = fract(cyc);
    const glitch = step(0.965, ph);
    const slice = hash(floor(u0.y.mul(24)).add(floor(time.mul(30)))).sub(0.5).mul(0.12).mul(glitch);
    const tu = vec2(fract(u0.x.add(slice)), u0.y);
    const auv = vec2(tu.x.add(col).div(cols), tu.y.add(float(rows - 1).sub(row)).div(rows));
    const img = texture(atlas, auv).rgb;
    const px = fract(u0.mul(vec2(res[0], res[1])));
    const dots = smoothstep(0.55, 0.15, length(px.sub(0.5))).mul(0.45).add(0.6);
    const scan = sin(u0.y.mul(res[1] * 0.25).sub(time.mul(4))).mul(0.06).add(0.94);
    const flick = float(1).sub(step(0.985, hash(floor(time.mul(14)).add(phase.mul(91)))).mul(0.6));
    const fadeIn = smoothstep(0.0, 0.04, ph).mul(0.7).add(0.3);
    const c = img.mul(dots).mul(scan).mul(flick).mul(fadeIn).mul(cityUniforms.adGain).add(vec3(0.3, 0.9, 1.0).mul(glitch).mul(hash(u0.y.mul(99).add(time)).mul(0.3)));
    sm.colorNode = cityFog(c);
    return sm;
  };
  const wideList: { p: THREE.Vector3; r: number; w: number; h: number }[] = [];
  const tallList: { p: THREE.Vector3; r: number; w: number; h: number }[] = [];
  for (const t of towers) {
    if (t.dist > 160 || t.top < -6) continue;
    const roll = rnd();
    const near = t.dist < 80;
    if (roll > (near ? 0.75 : 0.45)) continue;
    const tallOne = roll < 0.3;
    const facing = t.face === 'x' ? PI / 2 : 0;
    const off = (t.face === 'x' ? t.w : t.d) / 2 + 0.25;
    const across = (t.face === 'x' ? t.d : t.w);
    const lat = (rnd() - 0.5) * across * 0.3;
    const top = Math.min(t.top - 4, BASE + (t.top - BASE) * 0.5);
    if (tallOne) {
      const w = Math.min(across * 0.3, 5 + rnd() * 3), h = w * 4;
      const y = Math.max(-30, Math.min(top - h / 2, 4 + rnd() * 35));
      const p = t.face === 'x' ? new THREE.Vector3(t.x + off, y, t.z + lat) : new THREE.Vector3(t.x + lat, y, t.z + off);
      tallList.push({ p, r: facing, w, h });
    } else {
      const w = Math.min(across * 0.8, 12 + rnd() * 14), h = w / 2;
      const y = Math.max(-34, Math.min(top - h / 2, -8 + rnd() * 50));
      const p = t.face === 'x' ? new THREE.Vector3(t.x + off, y, t.z + lat) : new THREE.Vector3(t.x + lat, y, t.z + off);
      wideList.push({ p, r: facing, w, h });
    }
  }
  const addScreens = (list: typeof wideList, atlas: THREE.Texture, cols: number, rows: number, res: [number, number]) => {
    const a = new Float32Array(list.length * 2);
    list.forEach((_, i) => { a[i * 2] = Math.floor(rnd() * cols * rows); a[i * 2 + 1] = rnd() * 7; });
    const node: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(a, 2));
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), screenMat(atlas, cols, rows, res, node), list.length);
    list.forEach((sc, i) => { m.compose(sc.p, q.setFromEuler(new THREE.Euler(0, sc.r, 0)), s.set(sc.w, sc.h, 1)); im.setMatrixAt(i, m); });
    im.frustumCulled = false;
    group.add(im);
  };
  wideList.push({ p: new THREE.Vector3(-158 + 18.3, 34, -20), r: PI / 2, w: 30, h: 15 });
  wideList.push({ p: new THREE.Vector3(28, 30, -178 + 15.3), r: 0, w: 30, h: 15 });
  tallList.push({ p: new THREE.Vector3(-158 + 18.3, 8, -5), r: PI / 2, w: 6, h: 24 });
  tallList.push({ p: new THREE.Vector3(14, 6, -178 + 15.3), r: 0, w: 6, h: 24 });
  addScreens(wideList, wideTex, 2, 4, [160, 80]);
  addScreens(tallList, tallTex, 8, 1, [32, 128]);

  // ---------------------------------------------------------- elevated highways with traffic
  const deckMat = new THREE.MeshBasicNodeMaterial(); deckMat.fog = false;
  deckMat.colorNode = cityFog(vec3(0.03, 0.03, 0.036).add(vec3(0.12, 0.05, 0.06).mul(step(normalWorld.y, -0.5))));
  const railMat = new THREE.MeshBasicNodeMaterial(); railMat.fog = false;
  railMat.colorNode = cityFog(vec3(3.0, 1.5, 0.45));
  const highway = (alongZ: boolean, cross: number, y: number, a0: number, a1: number) => {
    const L = a1 - a0, mid = (a0 + a1) / 2;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? 15 : L, 1.4, alongZ ? L : 15), deckMat);
    deck.position.set(alongZ ? cross : mid, y - 0.7, alongZ ? mid : cross);
    group.add(deck);
    for (const side of [-1, 1]) {
      const wallM = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? 0.3 : L, 0.9, alongZ ? L : 0.3), deckMat);
      wallM.position.set(alongZ ? cross + side * 7.4 : mid, y + 0.45, alongZ ? mid : cross + side * 7.4);
      group.add(wallM);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? 0.12 : L, 0.12, alongZ ? L : 0.12), railMat);
      rail.position.set(alongZ ? cross + side * 7.4 : mid, y + 0.95, alongZ ? mid : cross + side * 7.4);
      group.add(rail);
    }
    // pillars
    const pil = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 1, 3), deckMat, Math.ceil(L / 34));
    for (let i = 0; i < pil.count; i++) {
      const a = a0 + 17 + i * 34;
      m.compose(v.set(alongZ ? cross : a, (y - 1.4 + BASE) / 2, alongZ ? a : cross), q.identity(), s.set(1, y - 1.4 - BASE, 1));
      pil.setMatrixAt(i, m);
    }
    pil.frustumCulled = false; group.add(pil);
    // traffic: two lanes each way, light bars animated along the deck
    const lanes = [
      { off: -4.6, dir: 1, col: vec3(4.5, 0.25, 0.12), sp: 19 },
      { off: -1.8, dir: 1, col: vec3(4.0, 0.3, 0.15), sp: 26 },
      { off: 1.8, dir: -1, col: vec3(3.6, 3.6, 3.2), sp: 24 },
      { off: 4.6, dir: -1, col: vec3(3.2, 3.4, 3.6), sp: 17 },
    ];
    for (const ln of lanes) {
      const N = 26;
      const cm = new THREE.MeshBasicNodeMaterial(); cm.fog = false;
      const id = float(instanceIndex);
      const sp = hash(id.mul(3.1)).mul(0.3).add(0.85).mul(ln.sp);
      const along = fract(time.mul(sp).div(L).add(hash(id.mul(7.3)))).mul(L).mul(ln.dir);
      cm.positionNode = positionLocal.add(alongZ ? vec3(0, 0, along) : vec3(along, 0, 0));
      cm.colorNode = cityFog(ln.col.mul(hash(id).mul(0.4).add(0.8)));
      const geoC = new THREE.BoxGeometry(alongZ ? 1.7 : 0.35, 0.28, alongZ ? 0.35 : 1.7);
      const cars = new THREE.InstancedMesh(geoC, cm, N);
      const start = ln.dir > 0 ? a0 : a1;
      for (let i = 0; i < N; i++) {
        m.makeTranslation(alongZ ? cross + ln.off : start, y + 0.55, alongZ ? start : cross + ln.off);
        cars.setMatrixAt(i, m);
      }
      cars.frustumCulled = false; group.add(cars);
    }
  };
  highway(true, -31, -9, -230, 90);
  highway(false, -66, -7, -120, 220);
  highway(true, -120, 18, -260, 80); // a higher, distant one

  // ---------------------------------------------------------- street glow far below
  {
    const gm = new THREE.MeshBasicNodeMaterial(); gm.fog = false;
    const wp = positionWorld;
    const gx = abs(fract(wp.x.div(38)).sub(0.5)), gz = abs(fract(wp.z.div(38)).sub(0.5));
    const street = max(smoothstep(0.06, 0.0, gx), smoothstep(0.06, 0.0, gz));
    const fleck = step(0.93, hash(floor(wp.x.div(2)).add(floor(wp.z.div(2)).mul(77)).add(floor(time.mul(3)))));
    gm.colorNode = cityFog(vec3(1.4, 0.55, 0.25).mul(street).mul(fleck.mul(1.5).add(0.6)).add(vec3(0.02, 0.015, 0.02)));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), gm);
    ground.rotation.x = -PI / 2; ground.position.set(0, BASE, -80);
    group.add(ground);
  }

  // ---------------------------------------------------------- sky dome + smog clouds
  {
    const skyMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }); skyMat.fog = false;
    const dir = normalize(positionLocal);
    const top = vec3(0.006, 0.01, 0.022), horizon = vec3(0.16, 0.075, 0.12), band = vec3(0.3, 0.12, 0.1);
    const c = mix(horizon, top, smoothstep(0.0, 0.42, dir.y)).add(band.mul(smoothstep(0.12, 0.0, abs(dir.y.sub(0.02)))).mul(0.5));
    skyMat.colorNode = c;
    group.add(new THREE.Mesh(new THREE.SphereGeometry(520, 32, 16), skyMat));

    const cm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); cm.fog = false;
    const p = positionWorld.xz.mul(0.0045);
    const n = mx_fractal_noise_float(vec3(p.x.add(time.mul(0.004)), p.y, time.mul(0.012)), 4, 2.0, 0.5, 1.0);
    const dens = smoothstep(-0.05, 0.45, n);
    const dist = length(positionWorld.xz.sub(cameraPosition.xz));
    const under = mix(vec3(0.05, 0.05, 0.09), vec3(0.42, 0.16, 0.2), smoothstep(0.1, 0.7, n));
    cm.colorNode = under;
    cm.opacityNode = dens.mul(0.85).mul(smoothstep(900, 250, dist));
    const clouds = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), cm);
    clouds.rotation.x = PI / 2; clouds.position.y = 175;
    group.add(clouds);
  }

  // ---------------------------------------------------------- searchlights
  const searchlights: THREE.Object3D[] = [];
  {
    const sm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); sm.fog = false;
    const along = uv().y; // 1 at apex (base), 0 at the far end
    const edge = pow(abs(normalView.z), 2.0);
    sm.colorNode = vec3(0.55, 0.65, 0.9);
    sm.opacityNode = smoothstep(0.0, 1.0, along).mul(edge).mul(0.09);
    const coneGeo = new THREE.ConeGeometry(9, 260, 24, 1, true);
    coneGeo.translate(0, -130, 0); // apex at origin, opening downward along -y
    coneGeo.rotateX(PI); // now opening toward +y
    for (const [x, y, z] of [[-150, 40, -60], [-90, 30, 40], [70, 40, -210]] as const) {
      const piv = new THREE.Object3D(); piv.position.set(x, y, z);
      piv.add(new THREE.Mesh(coneGeo, sm));
      group.add(piv); searchlights.push(piv);
    }
  }

  // ---------------------------------------------------------- holograms on the hero towers
  const holos: THREE.Object3D[] = [];
  const holoMat = (a: THREE.Color, b: THREE.Color, strength = 1) => {
    const hm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); hm.fog = false;
    const fr = float(1).sub(abs(normalView.z));
    const scan = sin(positionWorld.y.mul(3.0).sub(time.mul(5))).mul(0.5).add(0.5);
    const flick = float(1).sub(step(0.97, hash(floor(time.mul(12)))).mul(0.5));
    const col = mix(vec3(a.r, a.g, a.b), vec3(b.r, b.g, b.b), uv().y);
    const d = length(positionWorld.sub(cameraPosition));
    const att = exp(d.mul(cityUniforms.fogDensity).mul(-0.55));
    hm.colorNode = col.mul(fr.mul(1.6).add(0.12)).mul(scan.mul(0.5).add(0.6)).mul(flick).mul(att).mul(strength);
    return hm;
  };
  {
    // giant jellyfish drifting above the west hero tower
    const jelly = new THREE.Group();
    const bellMat = holoMat(new THREE.Color(0.2, 1.6, 2.4), new THREE.Color(2.2, 0.3, 1.8), 1.2);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 18, 0, PI * 2, 0, PI * 0.52), bellMat);
    bell.scale.set(16, 11, 16); jelly.add(bell);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, 0, PI * 0.5), holoMat(new THREE.Color(2.4, 0.4, 1.6), new THREE.Color(0.3, 1.2, 2.4), 0.7));
    inner.scale.set(8, 6, 8); inner.position.y = -1; jelly.add(inner);
    const tentMat = holoMat(new THREE.Color(0.3, 1.4, 2.6), new THREE.Color(1.8, 0.4, 2.0), 1.4);
    const sway = sin(time.mul(1.1).add(positionLocal.y.mul(0.12))).mul(positionLocal.y.negate().mul(0.07));
    tentMat.positionNode = positionLocal.add(vec3(sway, 0, cos(time.mul(0.9).add(positionLocal.y.mul(0.1))).mul(positionLocal.y.negate().mul(0.05))));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2, r = 9 + (i % 3) * 3;
      const len = 30 + (i % 4) * 9;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 10; k++) pts.push(new THREE.Vector3(Math.cos(a) * r * (1 - k * 0.04), -k * len / 10, Math.sin(a) * r * (1 - k * 0.04)));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, i % 2 ? 0.25 : 0.45, 5), tentMat);
      jelly.add(tube);
    }
    jelly.position.set(-158, 122, -20); jelly.scale.setScalar(1.5);
    group.add(jelly); holos.push(jelly);
    // projector glow on the roof
    const ring = new THREE.Mesh(new THREE.TorusGeometry(10, 0.5, 8, 48), railMat);
    ring.rotation.x = PI / 2; ring.scale.setScalar(1.5); ring.position.set(-158, 74.5, -20); group.add(ring);

    // rotating holo logo above the south hero tower
    const logo = new THREE.Group();
    const lm = holoMat(new THREE.Color(2.6, 1.8, 0.3), new THREE.Color(2.6, 0.4, 0.6), 1.3);
    for (let i = 0; i < 3; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(14 - i * 4, 0.8, 8, 64), lm);
      t.rotation.x = PI / 2 + i * 0.5; logo.add(t);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(5, 0), lm); logo.add(core);
    logo.position.set(28, 104, -178); logo.scale.setScalar(1.4);
    group.add(logo); holos.push(logo);
  }

  // ---------------------------------------------------------- flying cars
  type AV = { obj: THREE.Group; p0: THREE.Vector3; dir: THREE.Vector3; len: number; speed: number; t: number; strobe: THREE.MeshBasicMaterial };
  const avs: AV[] = [];
  {
    const bodyMat = new THREE.MeshBasicNodeMaterial(); bodyMat.fog = false;
    bodyMat.colorNode = cityFog(vec3(0.02, 0.022, 0.03).add(vec3(0.25, 0.1, 0.12).mul(step(normalWorld.y, -0.5))));
    const head = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4, 3.6), fog: false });
    const tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.3, 0.2), fog: false });
    const under = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.15, 0.7, 1.0), fog: false });
    const bodyGeo = new THREE.BoxGeometry(2.0, 0.7, 4.4);
    const cabGeo = new THREE.BoxGeometry(1.5, 0.55, 1.9);
    const lightGeo = new THREE.BoxGeometry(0.3, 0.1, 0.06);
    const routes: [number, number, number, number, number, number][] = [
      // x0,y,z0, x1,z1, speed  (west view: along z; south view: along x)
      [-36, 16, 60, -36, -200, 22], [-38, 26, -200, -38, 60, 28], [-52, 40, 70, -52, -220, 34],
      [-44, 9, -210, -44, 70, 18], [-70, 55, 70, -70, -230, 30], [-46, 70, -230, -46, 80, 38],
      [-200, 30, -6, 40, -6, 40], [-210, 48, -30, 30, -30, 32],
      [-60, 12, -48, 200, -48, 26], [210, 24, -58, -70, -58, 30], [-80, 36, -95, 220, -95, 36],
      [220, 52, -112, -80, -112, 28], [-90, 18, -70, 230, -70, 22], [230, 64, -140, -80, -140, 40],
    ];
    for (const [x0, y, z0, x1, z1, sp] of routes) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(bodyGeo, bodyMat));
      const cab = new THREE.Mesh(cabGeo, bodyMat); cab.position.set(0, 0.5, -0.3); g.add(cab);
      for (const sx of [-0.7, 0.7]) {
        const h = new THREE.Mesh(lightGeo, head); h.position.set(sx, 0.05, -2.22); g.add(h);
        const t = new THREE.Mesh(lightGeo, tail); t.position.set(sx, 0.08, 2.22); g.add(t);
      }
      const u = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 2.4), under); u.position.y = -0.37; g.add(u);
      const strobe = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.2, 0.2), fog: false });
      const st = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 4), strobe); st.position.set(0, 0.85, 0.6); g.add(st);
      g.scale.setScalar(1.3);
      const p0 = new THREE.Vector3(x0, y, z0), p1 = new THREE.Vector3(x1, y, z1);
      const dir = p1.clone().sub(p0); const len = dir.length(); dir.normalize();
      g.rotation.y = Math.atan2(-dir.x, -dir.z);
      group.add(g);
      avs.push({ obj: g, p0, dir, len, speed: sp, t: rnd() * len, strobe });
    }
  }

  // ---------------------------------------------------------- rain outside both window walls
  {
    const rainMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); rainMat.fog = false;
    const rid = float(instanceIndex);
    const fallH = 16;
    const yOff = fract(time.mul(0.85).add(hash(rid))).mul(fallH);
    rainMat.positionNode = positionLocal.add(vec3(yOff.mul(-0.1), yOff.negate(), yOff.mul(0.04)));
    rainMat.colorNode = vec3(0.6, 0.62, 0.8);
    rainMat.opacityNode = float(0.2);
    const N = 2600;
    const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.6, 0.008), rainMat, N);
    for (let i = 0; i < N; i++) {
      if (i < 1700) m.makeTranslation(-2.9 - rnd() * 10, 6 + rnd() * 6, 6 - rnd() * 50);
      else m.makeTranslation(15 + rnd() * 23, 6 + rnd() * 6, -43.4 - rnd() * 11);
      rain.setMatrixAt(i, m);
    }
    rain.frustumCulled = false;
    group.add(rain);
  }

  // ---------------------------------------------------------- per-frame
  let tAcc = 0;
  const update = (dt: number) => {
    tAcc += dt;
    for (const a of avs) {
      a.t = (a.t + a.speed * dt) % a.len;
      a.obj.position.copy(a.p0).addScaledVector(a.dir, a.t);
      a.obj.position.y += Math.sin(tAcc * 0.7 + a.len) * 0.6;
      a.strobe.color.setRGB(Math.sin(tAcc * 9 + a.len) > 0.85 ? 8 : 0.05, 0.15, 0.1);
    }
    searchlights.forEach((sl, i) => {
      sl.rotation.set(0.35 + Math.sin(tAcc * 0.13 + i * 2) * 0.25, 0, Math.sin(tAcc * 0.21 + i * 1.3) * 0.45);
    });
    const [jelly, logo] = holos;
    jelly.position.y = 122 + Math.sin(tAcc * 0.35) * 3;
    jelly.rotation.y = tAcc * 0.05;
    const pulse = 1 + Math.sin(tAcc * 1.1) * 0.06;
    jelly.children[0].scale.set(16 * pulse, 11 / pulse, 16 * pulse);
    logo.rotation.y = tAcc * 0.25;
    logo.children.forEach((c, i) => { if (i < 3) c.rotation.z = tAcc * (0.3 + i * 0.2); });
  };

  void vec4; void min; void clamp;
  return { group, update };
}
