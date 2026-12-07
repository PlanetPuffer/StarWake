// WebGL renderer, scene, camera and bloom. Quality 'low' drops bloom and renders at 1x.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createGpuTimer } from './gputimer.js';

/** The view's near plane: with a 24-bit depth buffer, it sets how far apart two surfaces must be to tell which is in front (see capital.js LAYER). */
export const VIEW_NEAR = 0.5;

/** The bloom's luminance threshold: light above it glows over its surroundings (see UnrealBloomPass). */
export const BLOOM_THRESHOLD = 0.72;

export function computePixelRatio(dpr, quality) {
  return quality === 'low' ? 1 : Math.min(dpr, 2);
}

// The bloom's high pass reads every pixel of the frame; there a texel that is not a finite number (NaN or an infinity:
// all its exponent bits set, tested on the bits so no compiler's fast maths can drop it) counts as black. Unguarded,
// one such pixel from anywhere in the scene is blurred down the bloom's mips into a block, and the tone mapping turns
// the block black: a black square over the view.
const HIGH_PASS_READ = 'vec4 texel = texture2D( tDiffuse, vUv );';
const FINITE_GUARD = 'if (any(equal(floatBitsToUint(texel) & uvec4(0x7f800000u), uvec4(0x7f800000u)))) texel = vec4(0.0);';

/** `bloom` (an UnrealBloomPass) guarded against pixels that are not finite numbers, as above. Returns it. */
export function guardBloom(bloom) {
  const material = bloom.materialHighPassFilter;
  if (!material.fragmentShader.includes(HIGH_PASS_READ)) throw new Error("three's bloom high pass no longer reads its texel as guardBloom expects");
  material.fragmentShader = material.fragmentShader.replace(HIGH_PASS_READ, `${HIGH_PASS_READ}\n\t\t\t${FINITE_GUARD}`);
  material.needsUpdate = true;
  return bloom;
}

/** The view's bloom: its strength, radius and threshold, guarded (see guardBloom). */
export function createBloom() {
  return guardBloom(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, BLOOM_THRESHOLD));
}

export function createRenderer(canvas, { quality = 'high' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.debug.checkShaderErrors = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(70, 1, VIEW_NEAR, 20000);

  // The canvas's own antialiasing does not reach the composer's offscreen buffers, so they multisample themselves.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(createBloom());
  composer.addPass(new OutputPass());

  let sized = false; // set once a resize has applied a real window size
  let renders = 0;
  let gpuTimer = null; // only while the frame probe is on
  const gfx = {
    renderer, scene, camera, quality,
    /** The CPU time of the last render, in ms. */
    drawMs: 0,
    /** How many frames have been rendered; the last one's id is `renders - 1`. */
    get renders() { return renders; },
    /** Frame probe: also time each render on the GPU, where the browser allows it. */
    probeGpu(on) {
      gpuTimer?.dispose();
      gpuTimer = on ? createGpuTimer(renderer.getContext()) : null;
      return !!gpuTimer?.available;
    },
    /** GPU times measured since the last call, `[{ id, ms }]`, by render id. */
    pollGpu() {
      return gpuTimer ? gpuTimer.poll() : [];
    },
    /**
     * Compile every material in the scene, hidden ones included, for the target `render` draws into (the
     * bloom composer's buffer on high quality, the screen on low): a shader compiled for another target is a
     * different program, and would compile again on first use.
     */
    compile() {
      const target = renderer.getRenderTarget();
      renderer.setRenderTarget(gfx.quality === 'high' ? composer.readBuffer : null);
      renderer.compile(scene, camera);
      renderer.setRenderTarget(target);
    },
    setQuality(q) {
      gfx.quality = q;
      gfx.resize();
      gfx.compile(); // the other quality draws into another target, which needs its own programs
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
      const t0 = performance.now();
      gpuTimer?.begin(renders++);
      try {
        if (gfx.quality === 'high') composer.render();
        else renderer.render(scene, camera);
      } finally {
        gpuTimer?.end(); // a throwing render must not leave the query open, or every later begin is refused
      }
      gfx.drawMs = performance.now() - t0;
    },
  };
  window.addEventListener('resize', gfx.resize);
  gfx.resize();
  return gfx;
}
