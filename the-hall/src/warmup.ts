// Shader warm-up (plan phase 2 ①). Pipelines are compiled the first time an object is drawn, which
// shows up as a stall the first time you look into each room, switch the torch on or walk past the
// security monitors. During loading we draw a few real frames through the actual post-processing
// pipeline with frustum culling off and hidden objects shown, so every pipeline the game can need is
// compiled before the title appears. (renderer.compileAsync only compiles what one camera sees and
// targets the default framebuffer, not the pass the game draws into, so it would miss most of these.)
import * as THREE from 'three/webgpu';

export interface WarmUpParts {
  renderer: THREE.WebGPURenderer;
  scene: THREE.Scene;
  render: () => void;
  /** Extra renders that use other targets (CCTV feeds), called once. */
  extra?: () => void;
  torch: THREE.SpotLight;
}

export function warmUp(p: WarmUpParts) {
  const t0 = performance.now();
  const culled: THREE.Object3D[] = [], hidden: THREE.Object3D[] = [];
  p.scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.frustumCulled) { o.frustumCulled = false; culled.push(o); }
    // show hidden meshes and groups (pickups that appear later, open doors, UV writing...), never lights:
    // hidden lights are the zone pool's sources and showing them would change the light count
    if (!o.visible && !(o as THREE.Light).isLight) { o.visible = true; hidden.push(o); }
  });
  const torch = { i: p.torch.intensity, a: p.torch.shadow.autoUpdate };
  p.torch.intensity = 1; p.torch.shadow.autoUpdate = true; // shadow-pass pipelines
  try {
    p.render();
    p.extra?.();
    p.render();
  } finally {
    for (const o of culled) o.frustumCulled = true;
    for (const o of hidden) o.visible = false;
    p.torch.intensity = torch.i; p.torch.shadow.autoUpdate = torch.a;
  }
  return Math.round(performance.now() - t0);
}
