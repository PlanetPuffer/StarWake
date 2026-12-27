// WebGL renderer, scene and camera. Quality 'high' draws through highframe.js (bloom, at up to MOST_POINTS); 'low' drops
// bloom and renders at 1x, or a little more where fewer frames pay for it (lowframe.js; see gfx.setSpare).
import { addLightOnly } from './addedlight.js';
import * as THREE from 'three';
import { createBakes } from './cubebake.js';
import { createReadiness, unculled } from './warmup.js';
import { createHighFrame } from './highframe.js';
import { createLowFrame } from './lowframe.js';
import { createGpuTimer } from './gputimer.js';

/** The view's near plane: with a 24-bit depth buffer, it sets how far apart two surfaces must be to tell which is in front (see capital.js LAYER). */
export const VIEW_NEAR = 0.5;

const WARM = 32; // pixels a side of what a warming draw fills (see gfx.warm)

/** The most pixels a point of the window is drawn with each way: on a display of 2, High's output sharpens what that leaves out (highframe.js). */
export const MOST_POINTS = 1.75;
/** The most pixels to a point Low draws where it has frames to spare. */
export const SPARE_RATIO = 1.4;
const SHOWN_POINTS = 2; // the densest display either is drawn for

/** The pixels drawn to a point of the window on a display of `dpr`; `spare`: see gfx.setSpare. */
export function computePixelRatio(dpr, quality, spare = false) {
  return quality === 'low' ? (spare ? Math.max(1, Math.min(dpr, SPARE_RATIO)) : 1) : Math.min(dpr, MOST_POINTS);
}

export function createRenderer(canvas, { quality = 'high' } = {}) {
  // Each quality draws the scene into a buffer of its own and only whole screens to the canvas: nothing there to smooth or hide.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' });
  addLightOnly(renderer);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.debug.checkShaderErrors = true;
  Object.assign(renderer.shadowMap, { enabled: true, type: THREE.PCFSoftShadowMap, autoUpdate: false }); // cast by your base's sun alone, and drawn when that asks for it (base.js)

  const camera = new THREE.PerspectiveCamera(70, 1, VIEW_NEAR, 20000);

  const frames = { high: createHighFrame(), low: createLowFrame() };

  const bakes = createBakes(canvas, renderer); // after the renderer, whose own listener readies it for them

  const met = new WeakSet(); // the programs asked what is asked of each once (see meet)
  const tried = new WeakSet(); // the programs a warming draw has drawn with
  /** The programs that what shows in `part` was last compiled to. */
  const programsOf = (part) => {
    const programs = [];
    part.traverseVisible((o) => { for (const m of [o.material ?? []].flat()) programs.push(renderer.properties.get(m).currentProgram); });
    return programs.filter(Boolean);
  };

  const readiness = createReadiness(renderer.getContext(), () => renderer.info.programs);
  let sized = false; // set once a resize has applied a real window size
  let renders = 0;
  let spare = false; // see setSpare
  let gpuTimer = null; // only while the frame probe is on
  const gfx = {
    renderer, camera, quality,
    /** The scene on screen: the view's that entered last (see view.js). */
    scene: new THREE.Scene(),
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
     * Compile every material in `part` of `scene` (all of it, unless told), hidden ones included, for the target
     * `render` draws into (the quality's own buffer): a shader compiled for another target is a different program, and
     * would compile again on first use. Returns how many new programs the GPU was sent for it.
     */
    compile(scene = gfx.scene, part = scene) {
      const target = renderer.getRenderTarget(), { programs } = renderer.info, had = programs.length;
      renderer.setRenderTarget(frames[gfx.quality].target);
      renderer.compile(part, camera, scene);
      renderer.setRenderTarget(target);
      readiness.sent();
      return programs.length - had;
    },
    /** Whether the GPU has every program asked for so far, asked once a frame; one not ready yet would hold up the frame that draws with it. */
    compiled: readiness.now,
    /** Ask one program not yet met what three asks at its first draw, its errors and its uniforms: a question each, and each waits for the GPU's process. False with none left. */
    meet() {
      const program = renderer.info.programs.find((p) => !met.has(p));
      if (!program || renderer.getContext().isContextLost()) return false; // lost, it has no answers
      met.add(program);
      program.getUniforms();
      return true;
    },
    /** Whether every program `part` draws with, compiled, has been drawn with before (by `warm`). */
    tried: (part) => programsOf(part).every((p) => tried.has(p)),
    /**
     * Draw `scene`, of which only `parts` show, into a corner of the frame to come, which covers it, so that what they
     * draw with is on the GPU before it is first seen: wherever it is, for the camera is still another view's.
     */
    warm(scene, parts) {
      const { target } = frames[gfx.quality];
      target.scissor.set(0, 0, WARM, WARM);
      target.scissorTest = true;
      renderer.setRenderTarget(target);
      unculled(parts, () => renderer.render(scene, camera));
      target.scissorTest = false;
      renderer.setRenderTarget(null);
      for (const part of parts) for (const p of programsOf(part)) tried.add(p);
    },
    /** Draw something kept in a texture, now and whenever it is lost (see createBakes). */
    bake: bakes.add,
    setQuality(q) {
      if (q !== gfx.quality) frames[gfx.quality].target.dispose(); // the largest buffer by far; drawn into again, it is made again
      gfx.quality = q;
      gfx.resize();
      gfx.compile(); // the other quality draws into another target, which needs its own programs
    },
    /** Whether Low draws fewer frames here than High would (see platform/loop.js COOL_RATE): what that saves pays for a sharper picture. */
    setSpare(is) {
      if (is === spare) return;
      spare = is;
      if (gfx.quality === 'low') gfx.resize();
    },
    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      // A window without a size yet (a page booted in the background) would make the aspect NaN, and
      // everything projected through the camera with it; keep the last real size until a resize brings one.
      if (w === 0 || h === 0) return;
      const dpr = window.devicePixelRatio || 1, ratio = computePixelRatio(dpr, gfx.quality, spare), { domElement } = renderer;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      const shown = Math.max(ratio, Math.min(dpr, SHOWN_POINTS));
      for (const frame of Object.values(frames)) frame.setSize(domElement.width, domElement.height, ratio, shown); // one not drawn yet takes no memory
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
        frames[gfx.quality].render(renderer, gfx.scene, camera);
      } finally {
        gpuTimer?.end(); // a throwing render must not leave the query open, or every later begin is refused
      }
      gfx.drawMs = performance.now() - t0;
    },
  };
  window.addEventListener('resize', gfx.resize);
  // A window moved to a screen of another density may keep its size and hear no resize: asked of the density itself.
  // Told on as a resize: resizing clears the canvas, and a picture standing still is redrawn on that (main.js redrawIfStill).
  const watchDensity = () => window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`).addEventListener('change', () => { window.dispatchEvent(new Event('resize')); watchDensity(); }, { once: true });
  watchDensity();
  gfx.resize();
  return gfx;
}
