// WebGL renderer, scene and camera. Quality 'high' draws through highframe.js (bloom, at up to 2x); 'low' drops bloom
// and renders at 1x, straight to the canvas.
import * as THREE from 'three';
import { createHighFrame } from './highframe.js';
import { createGpuTimer } from './gputimer.js';

/** The view's near plane: with a 24-bit depth buffer, it sets how far apart two surfaces must be to tell which is in front (see capital.js LAYER). */
export const VIEW_NEAR = 0.5;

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
  const camera = new THREE.PerspectiveCamera(70, 1, VIEW_NEAR, 20000);

  const high = createHighFrame();

  // What is drawn once and kept (see `bake`): a lost context takes its pixels with it, and only three's own textures come
  // back by themselves. three listens on the canvas first, so by this listener the renderer is ready again.
  const bakes = new Set();
  canvas.addEventListener('webglcontextrestored', () => { for (const draw of bakes) draw(renderer); });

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
     * high frame's buffer on high quality, the screen on low): a shader compiled for another target is a
     * different program, and would compile again on first use.
     */
    compile() {
      const target = renderer.getRenderTarget();
      renderer.setRenderTarget(gfx.quality === 'high' ? high.target : null);
      renderer.compile(scene, camera);
      renderer.setRenderTarget(target);
    },
    /** Run `draw(renderer)` now, to draw something kept in a texture, and again after a lost context; returns what forgets it. */
    bake(draw) {
      bakes.add(draw);
      draw(renderer);
      return () => bakes.delete(draw);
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
      high.setSize(renderer.domElement.width, renderer.domElement.height);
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
        if (gfx.quality === 'high') high.render(renderer, scene, camera);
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
