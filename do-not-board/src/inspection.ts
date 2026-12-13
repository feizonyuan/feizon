// P12 — lift lobby inspection (plan §4; an Exit 8-style loop, kept small).
//
// With the service code entered, lift B doesn't just leave. The shutter closes and opens again on
// "the same" lobby, again and again; each time you report from the car panel whether the lobby matches
// the inspection plate inside the car. ROUNDS correct reports in a row and the car goes (the lift
// ending). A wrong report starts the count over: no death, no lost progress outside this loop.
//
// Every possible change is listed on the plate (fairness: no anomaly without a readable reference),
// changes only things that already exist (no new geometry, no shader recompiles), and is undone
// when the shutter closes.
import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { tr } from './i18n';
import { rng } from './rng';
import * as T from './proceduralTextures';

export const ROUNDS = 4;
export const LOBBY_CHANGES = ['indicator', 'gate', 'sign', 'lamp'] as const;
type Change = (typeof LOBBY_CHANGES)[number];

export function buildInspection(g: Game) {
  const L = g.level;
  // the plate everyone was supposed to read before signing the lobby off
  const tex = T.plateTex('B号機 乗場点検', [['INDICATOR', '1'], ['GATE', 'OPEN'], ['SIGN', 'LIFT B'], ['LAMP', 'GREEN']], 'ANY DIFFERENCE → 2');
  // faintly backlit, so it stays readable in the dark car
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5),
    new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color(0.35, 0.35, 0.33), roughness: 0.8 }));
  plate.position.set(-1.585, 1.5, -46.0); plate.rotation.y = Math.PI / 2; L.root.add(plate);
  const signNormal = (L.liftSign.material as THREE.MeshStandardMaterial).map!;
  const signOdd = T.warningSign('LIFT 6417', '関係者以外立入禁止');
  // the lamp starts red while the lift is sealed and turns green with the power (actions.ts restorePower); P12 runs after that
  const lightGreen = new THREE.Color('#A8C96A'), lampGreen = lightGreen.clone().multiplyScalar(3);
  const red = new THREE.Color('#ff3a2a');
  let applied: Change | '' = '';

  const apply = (c: Change | '', on: boolean) => {
    if (!c) return;
    if (c === 'gate') L.gate.rotation.y = on ? -0.05 : -1.35;
    if (c === 'sign') { const m = L.liftSign.material as THREE.MeshStandardMaterial; m.map = on ? signOdd : signNormal; m.needsUpdate = true; }
    if (c === 'lamp') { L.liftLamp.emissiveBase!.copy(on ? red.clone().multiplyScalar(3) : lampGreen); L.liftLamp.light.color.copy(on ? red : lightGreen); }
    // 'indicator' is read by threat.ts from the flag
  };
  // keep the world in step with the saved flag (also after loading mid-inspection)
  L.extraUpdates.push(() => {
    const want = (g.flags.p12Anom as Change | undefined) ?? '';
    if (want !== applied) { apply(applied, false); apply(want, true); applied = want; }
  });

  const round = () => {
    // shutter down, change (or not), shutter up
    L.liftOpening = false; L.liftClosing = true; g.audio.gateCreak();
    g.sched.after(3, () => {
      const prev = g.flags.p12Anom as string | undefined;
      let next: Change | '' = '';
      if (rng.next() < 0.5) {
        const pool = LOBBY_CHANGES.filter((c) => c !== prev);
        next = pool[Math.floor(rng.next() * pool.length)];
      }
      g.flags.p12Anom = next;
      L.liftClosing = false; L.liftOpening = true; g.audio.gateCreak();
      g.chime(new THREE.Vector3(-0.6, 2.2, -45.5), 0.35);
      g.hud.message(tr('inspectRound', g.flagNum('p12Round') + 1, ROUNDS), 3);
      g.save(true);
    });
  };

  return {
    /** Called when the service code is accepted. */
    start() { g.flags.p12Round = 0; g.flags.p12Anom = ''; g.hud.message(tr('inspectStart'), 4); round(); },
    /** Car panel, once the code is in: report this lobby. */
    report() {
      const pos = new THREE.Vector3(0.37, 1.3, -45.6);
      const odd = !!g.flags.p12Anom;
      g.openPad({
        len: 1, letters: false, title: tr('kpInspect'), hint: tr('inspectHint'), pos, code: odd ? '2' : '1', lockSecs: 0, judgment: true,
        ok: () => {
          g.flags.p12Round = g.flagNum('p12Round') + 1;
          if (g.flagNum('p12Round') >= ROUNDS) {
            g.flags.inspected = true; g.flags.p12Anom = '';
            g.hud.message(tr('liftGo'), 2.5);
            L.liftOpening = false; L.liftClosing = true; g.audio.gateCreak();
            g.sched.after(2.2, () => g.startEnding('lift'));
          } else { g.hud.message(tr('inspectOk', g.flagNum('p12Round'), ROUNDS), 2.5); round(); }
        },
        fail: () => {
          g.flags.p12Round = 0;
          g.flags.inspectResets = g.flagNum('inspectResets') + 1;
          g.audio.stinger(0.2);
          g.hud.message(tr('inspectFail'), 3.5);
          round();
        },
      });
    },
  };
}
