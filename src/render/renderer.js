// WebGL renderer, scene, camera and bloom. Quality 'low' drops bloom and renders at 1x.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function computePixelRatio(dpr, quality) {
  return quality === 'low' ? 1 : Math.min(dpr, 2);
}

export function createRenderer(canvas, { quality = 'high' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.debug.checkShaderErrors = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.5, 20000);

  // The canvas's own antialiasing does not reach the composer's offscreen buffers, so they multisample themselves.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, 0.72);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let sized = false; // set once a resize has applied a real window size
  const gfx = {
    renderer, scene, camera, quality,
    setQuality(q) {
      gfx.quality = q;
      gfx.resize();
    },
    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      // A window without a size yet (a page booted in the background) would make the aspect NaN, and
      // everything projected through the camera with it; keep the last real size until a resize brings one.
      if (w === 0 || h === 0) return;
      const ratio = computePixelRatio(window.devicePixelRatio || 1, gfx.quality);
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(ratio);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      sized = true;
    },
    render() {
      // A page can boot before its window has a size; there is nothing to draw into until it does.
      if (!sized) return;
      if (gfx.quality === 'high') composer.render();
      else renderer.render(scene, camera);
    },
  };
  window.addEventListener('resize', gfx.resize);
  gfx.resize();
  return gfx;
}
