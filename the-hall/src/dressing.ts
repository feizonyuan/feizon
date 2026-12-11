// Cyberpunk set dressing layered over the brutalist shell: corridor B's window band and the
// roof terrace beyond it, neon signs hanging off the facade, interior ad screens, sagging cable
// bundles and street posters. Exterior neon is not on the building's breaker, so it keeps
// glowing through blackouts.
import { settings } from './settings';
import * as THREE from 'three/webgpu';
import type { Level } from './corridorBuilder';
import { neonSignTexture, wallScreenMaterial } from './cityscape';

const PI = Math.PI;
const FONT = '"Noto Sans JP","Hiragino Kaku Gothic ProN","Yu Gothic","Microsoft YaHei","PingFang SC","WenQuanYi Zen Hei",sans-serif';

function verticalNeon(text: string, color: string, bg = '#07040a') {
  const W = 192, H = 768;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = color; g.lineWidth = 7; g.shadowColor = color; g.shadowBlur = 22;
  g.strokeRect(14, 14, W - 28, H - 28);
  const chars = [...text];
  const step = (H - 80) / chars.length;
  const size = Math.min(130, step * 0.86);
  g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  chars.forEach((ch, k) => {
    const y = 40 + step * (k + 0.5);
    for (const [blur, a, f] of [[30, 0.9, color], [10, 1, color], [0, 0.8, '#ffffff']] as const) {
      g.shadowBlur = blur; g.globalAlpha = a; g.fillStyle = f; g.fillText(ch, W / 2, y);
    }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function poster(kind: number) {
  const W = 360, H = 520;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const txt = (s: string, x: number, y: number, size: number, col: string, w = 900, align: CanvasTextAlign = 'center') => {
    g.font = `${w} ${size}px ${FONT}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
  };
  if (kind === 0) { // missing person
    g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, W, H);
    txt('MISSING', W / 2, 52, 58, '#b01818');
    txt('行方不明', W / 2, 104, 36, '#141414');
    g.fillStyle = '#2b2b2b'; g.fillRect(70, 135, 220, 220);
    g.fillStyle = '#6b6b6b'; g.beginPath(); g.arc(180, 220, 52, 0, PI * 2); g.fill(); g.fillRect(105, 280, 150, 75);
    txt('TANAKA KENJI · 田中健二', W / 2, 382, 22, '#141414', 700);
    txt('SECURITY / NIGHT SHIFT', W / 2, 410, 18, '#141414', 700);
    txt('LAST SEEN: CORRIDOR B, 02:40', W / 2, 440, 16, '#141414', 400);
    txt('見かけた方はご連絡ください', W / 2, 474, 18, '#b01818', 700);
  } else if (kind === 1) { // curfew PSA
    g.fillStyle = '#101418'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f2c100'; g.fillRect(0, 0, W, 90);
    txt('CURFEW', W / 2, 48, 60, '#101418');
    txt('外出禁止令', W / 2, 150, 48, '#f2c100');
    txt('23:00 — 05:00', W / 2, 220, 40, '#ffffff', 700);
    txt('BLOCK 14 · SECTOR 4', W / 2, 280, 22, '#9aa4ad', 700);
    txt('違反者は企業警備により', W / 2, 340, 22, '#ffffff', 700);
    txt('拘束されます', W / 2, 372, 22, '#ffffff', 700);
    g.strokeStyle = '#f2c100'; g.lineWidth = 6; g.strokeRect(20, 410, W - 40, 80);
    txt('TOKKYU-SEC', W / 2, 450, 34, '#f2c100');
  } else if (kind === 2) { // neurolink
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0a0030'); gr.addColorStop(1, '#ff2f8f');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#5ff0ff'; g.lineWidth = 3;
    for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(W / 2, 210, 30 + k * 18, 0, PI * 2); g.globalAlpha = 1 - k * 0.12; g.stroke(); }
    g.globalAlpha = 1;
    txt('NEUROLINK', W / 2, 70, 52, '#5ff0ff');
    txt('UPGRADE YOUR', W / 2, 380, 30, '#ffffff');
    txt('NERVOUS SYSTEM', W / 2, 416, 30, '#ffffff');
    txt('神経を、つなげ。', W / 2, 470, 28, '#ffffff', 700);
  } else { // band gig flyer
    g.fillStyle = '#111'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ff3a2a'; g.beginPath(); g.moveTo(0, H); g.lineTo(W, 180); g.lineTo(W, H); g.fill();
    txt('SAMURAI', W / 2, 80, 64, '#ffffff');
    txt('GHOST', W / 2, 150, 64, '#ff3a2a');
    txt('LIVE · 鬼火', W / 2, 260, 40, '#ffffff', 700);
    txt('THE LOTUS CLUB', W / 2, 420, 30, '#111', 900);
    txt('FRI 23:00', W / 2, 460, 30, '#111', 900);
  }
  // wear
  g.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${120 + Math.random() * 60},${110 + Math.random() * 50},90,${Math.random() * 0.25})`; g.fillRect(Math.random() * W, Math.random() * H, 4 + Math.random() * 40, 2 + Math.random() * 20); }
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildDressing(L: Level) {
  const c2 = L.mats.concrete2, dm = L.mats.darkMetal, blk = L.mats.black;

  // ================================================================ corridor B window band (looks south)
  {
    const z0 = -42.5, z1 = -42.9;
    const bays: [number, number][] = [];
    const xs = [18, 21.9, 25.8, 29.7, 33.6];
    for (const x of xs) L.box(c2, x - 0.25, x + 0.25, 0, 3.6, z0 + 0.12, z1 - 0.12, { occlude: true });
    for (let i = 0; i < xs.length - 1; i++) bays.push([xs[i] + 0.25, xs[i + 1] - 0.25]);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x8aa0b0, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.1, depthWrite: false });
    const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9AEBFF').multiplyScalar(3.0) });
    const bars: THREE.Matrix4[] = [];
    for (const [xa, xb] of bays) {
      L.box(c2, xa, xb, 0, 0.88, z0, z1);
      L.box(c2, xa, xb, 3.25, 3.6, z0, z1);
      L.box(c2, xa, xb, 0.88, 0.97, z0 + 0.12, z1 + 0.05);
      const span = xb - xa;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(span, 2.28), glassMat);
      glass.position.set((xa + xb) / 2, 2.1, -42.72); L.root.add(glass);
      for (let k = 0; k <= 4; k++) bars.push(new THREE.Matrix4().compose(new THREE.Vector3(xa + (span * k) / 4, 2.1, -42.72), new THREE.Quaternion(), new THREE.Vector3(k === 0 || k === 4 ? 0.1 : 0.04, 2.3, 0.06)));
      for (let r = 0; r <= 3; r++) bars.push(new THREE.Matrix4().compose(new THREE.Vector3((xa + xb) / 2, 0.97 + (2.28 * r) / 3, -42.72), new THREE.Quaternion(), new THREE.Vector3(span, r === 0 || r === 3 ? 0.08 : 0.04, 0.06)));
      L.box(ledMat, (xa + xb) / 2 - 0.7, (xa + xb) / 2 + 0.7, 0.42, 0.48, z0 + 0.03, z0);
    }
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), blk, bars.length);
    bars.forEach((m, i) => inst.setMatrixAt(i, m));
    L.root.add(inst);
    const col = { x0: 17.75, x1: 33.85, z0: -42.9, z1: -42.5 };
    L.colliders.push(col); L.wallColliders.push(col);
    for (const x of [21, 29]) { L.can(x, 0.97, -42.6, x === 29); }
  }

  // ================================================================ roof terrace outside corridor B
  {
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1a1d20, roughness: 0.32, metalness: 0.15 });
    L.box(roofMat, 16.4, 36.3, -0.4, 0.03, -42.9, -51.5);
    L.box(c2, 16.4, 36.3, 0, 1.1, -51.2, -51.5);
    L.box(c2, 36, 36.3, 0, 1.1, -42.9, -51.5);
    L.box(dm, 16.4, 36.3, 1.1, 1.16, -51.15, -51.55);
    // AC units
    for (const [x, z, r] of [[19.4, -46.2, 0.1], [22.8, -49.8, -0.2], [33.6, -45.2, 0.3], [34.2, -48.6, 0]] as const) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 0.85), dm); body.position.y = 0.5; g.add(body);
      const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 20), blk); grille.rotation.x = PI / 2; grille.position.set(0.2, 0.5, 0.43); g.add(grille);
      const fan = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.06), dm); fan.position.set(0.2, 0.5, 0.45); g.add(fan);
      L.extraUpdates.push((dt) => { fan.rotation.z += dt * 9; });
      L.root.add(g);
    }
    // water tank on legs
    {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.9, 24), L.mats.metal);
      tank.position.set(30.5, 2.25, -49.6); L.root.add(tank);
      for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.1), dm); leg.position.set(30.5 + dx, 0.65, -49.6 + dz); L.root.add(leg);
      }
    }
    // antenna mast with a blinking aviation light
    {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 10, 6), dm); mast.position.set(35.2, 5, -50.7); L.root.add(mast);
      for (let k = 1; k < 5; k++) { const x = new THREE.Mesh(new THREE.BoxGeometry(0.9 - k * 0.12, 0.03, 0.03), dm); x.position.set(35.2, k * 2.1, -50.7); L.root.add(x); }
      const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.3, 0.2) });
      bm.userData.dynamic = true;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), bm); b.position.set(35.2, 10.1, -50.7); L.root.add(b);
      L.extraUpdates.push((_, t) => bm.color.setRGB(Math.sin(t * 2.2) > 0.6 ? 7 : 0.05, 0.25, 0.15));
    }
    // pipes along the parapet
    for (const [y, r] of [[0.25, 0.08], [0.48, 0.05]] as const) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 19.6, 8), L.mats.metal);
      p.rotation.z = PI / 2; p.position.set(26.2, y, -50.95); L.root.add(p);
    }
    // the hotel's rooftop sign, facing the corridor windows
    {
      const fr = new THREE.Group();
      for (const x of [18.8, 23.8, 28.8]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.2, 0.12), blk); post.position.set(x, 2.6, -50.9); fr.add(post); }
      for (const y of [1.6, 3.4, 5.1]) { const beam = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.1, 0.1), blk); beam.position.set(23.8, y, -50.95); fr.add(beam); }
      L.root.add(fr);
      const tex = neonSignTexture(['夜光'], '#ff2f7a', 1024, 300, 'HOTEL YAKOU · ホテル');
      const sm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: new THREE.Color(2.4, 2.4, 2.4) });
      sm.userData.dynamic = true;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.93), sm);
      sign.position.set(23.8, 3.35, -50.75); L.root.add(sign);
      const light = new THREE.PointLight("#ff3f8f", 22, 20, 1.6);
      light.position.set(23.8, 3.0, -48.2); L.root.add(light);
      L.extraUpdates.push((_, t) => {
        const f = !settings.photosensitive && Math.sin(t * 0.9) * Math.sin(t * 2.3) > 0.93 ? (Math.random() < 0.5 ? 0.15 : 1) : 1;
        sm.color.setScalar(2.4 * f); light.intensity = 22 * f;
      });
    }
  }

  // ================================================================ facade neon hanging outside corridor A
  {
    const hang = (z: number, text: string, color: string, lightCol: string, y0: number, h: number) => {
      const tex = verticalNeon(text, color);
      const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(2.2, 2.2, 2.2), side: THREE.DoubleSide });
      mat.userData.dynamic = true;
      const w = h / 4;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      sign.position.set(-3.05 - w / 2, y0 + h / 2, z); sign.rotation.y = 0; L.root.add(sign);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.12), blk);
      frame.position.set(-3.05 - w / 2, y0 + h / 2, z - 0.08); L.root.add(frame);
      for (const yy of [y0 + 0.4, y0 + h - 0.4]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), dm); arm.position.set(-2.85, yy, z); L.root.add(arm); }
      const light = new THREE.PointLight(lightCol, 7, 9, 1.8);
      light.position.set(-3.4, 1.9, z + (z > -20 ? -1.2 : 1.2)); L.root.add(light);
      L.extraUpdates.push((_, t) => {
        const f = !settings.photosensitive && Math.sin(t * 1.7 + z) * Math.sin(t * 3.1) > 0.95 ? 0.2 : 1;
        mat.color.setScalar(2.2 * f); light.intensity = 7 * f;
      });
    };
    hang(-12.0, 'ホテル夜光', '#ff3f8f', '#ff4f9a', -5.5, 9.5);
    hang(-28.0, '電脳通り', '#3fe6ff', '#45d8ff', -4.8, 8.2);
  }

  // ================================================================ interior ad screens
  {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.4, metalness: 0.7 });
    const screen = (x: number, y: number, z: number, rotY: number, w: number, h: number, phase: number, lc: string) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY;
      const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.06), frameMat); fr.position.z = -0.03; g.add(fr);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallScreenMaterial(phase)); sc.position.z = 0.002; g.add(sc);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3.6 - y - h / 2, 5), blk);
      cable.position.set(w * 0.35, h / 2 + (3.6 - y - h / 2) / 2, -0.04); g.add(cable);
      L.root.add(g);
      const l = new THREE.PointLight(lc, 1.6, 4.5, 2);
      l.position.copy(new THREE.Vector3(0, 0, 0.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(g.position));
      L.addLight(l, 'buzz', undefined);
    };
    screen(2.18, 1.85, -2.9, -PI / 2, 1.3, 0.73, 0.2, '#b8d8ff');
    screen(2.18, 1.85, -31.6, -PI / 2, 1.3, 0.73, 3.7, '#ffb8d8');
    screen(22.2, 1.9, -38.52, PI, 1.6, 0.9, 5.1, '#b8fff0');
  }

  // ================================================================ sagging cable bundles
  {
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.6 });
    const bundle = (a: THREE.Vector3, b: THREE.Vector3, sag: number, n = 3) => {
      for (let k = 0; k < n; k++) {
        const off = new THREE.Vector3(0, -k * 0.05, (k - 1) * 0.06);
        const mid = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, -sag - k * 0.07, 0)).add(off);
        const curve = new THREE.QuadraticBezierCurve3(a.clone().add(off), mid, b.clone().add(off));
        const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.014 + k * 0.004, 5), cableMat);
        L.root.add(m);
      }
    };
    for (const z of [-4.6, -13.3, -19.7, -29.4]) bundle(new THREE.Vector3(-1.95, 3.42, z), new THREE.Vector3(1.95, 3.4, z - 0.5), 0.32 + (z % 3) * 0.03);
    for (const x of [5.5, 13.2, 25, 32.4]) bundle(new THREE.Vector3(x, 3.38, -38.7), new THREE.Vector3(x + 0.6, 3.38, -42.3), 0.28);
  }

  // ================================================================ posters
  {
    const put = (kind: number, x: number, y: number, z: number, rotY: number, tilt = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.6), new THREE.MeshStandardMaterial({ map: poster(kind), roughness: 0.85 }));
      m.position.set(x, y, z); m.rotation.set(0, rotY, tilt); L.root.add(m);
    };
    put(0, -1.99, 1.55, -8.0, PI / 2, 0.03);
    put(1, -1.99, 1.6, -20.0, PI / 2, -0.02);
    put(2, 2.19, 1.5, -34.0, -PI / 2, 0.02);
    put(3, -1.99, 1.45, -32.0, PI / 2, 0.05);
    put(0, 8.5, 1.55, -38.52, PI, -0.03);
    put(1, 16.9, 1.6, -42.48, 0, 0.02);
  }
}
