// WebGL renderer, scene and camera. Quality 'high' draws through highframe.js (bloom, at up to 2x); 'low' drops bloom
// and renders at 1x (lowframe.js).
import * as THREE from 'three';
import { createBakes } from './cubebake.js';
import { createHighFrame } from './highframe.js';
import { createLowFrame } from './lowframe.js';
import { createGpuTimer } from './gputimer.js';

/** The view's near plane: with a 24-bit depth buffer, it sets how far apart two surfaces must be to tell which is in front (see capital.js LAYER). */
export const VIEW_NEAR = 0.5;

const WARM = 32; // pixels a side of what a warming draw fills (see gfx.warm)

export function computePixelRatio(dpr, quality) {
  return quality === 'low' ? 1 : Math.min(dpr, 2);
}

export function createRenderer(canvas, { quality = 'high' } = {}) {
  // Each quality draws the scene into a buffer of its own and only whole screens to the canvas: nothing there to smooth or hide.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.debug.checkShaderErrors = true;

  const camera = new THREE.PerspectiveCamera(70, 1, VIEW_NEAR, 20000);

  const frames = { high: createHighFrame(), low: createLowFrame() };

  const bakes = createBakes(canvas, renderer); // after the renderer, whose own listener readies it for them

  const tried = new WeakSet(); // the programs a warming draw has drawn with
  /** The programs that what shows in `part` was last compiled to. */
  const programsOf = (part) => {
    const programs = [];
    part.traverseVisible((o) => { for (const m of [o.material ?? []].flat()) programs.push(renderer.properties.get(m).currentProgram); });
    return programs.filter(Boolean);
  };

  let asked = false, sent = null; // whether anything was compiled since the last fence, and that fence (see compiled)
  let sized = false; // set once a resize has applied a real window size
  let renders = 0;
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
     * would compile again on first use.
     */
    compile(scene = gfx.scene, part = scene) {
      const target = renderer.getRenderTarget();
      renderer.setRenderTarget(frames[gfx.quality].target);
      renderer.compile(part, camera, scene);
      renderer.setRenderTarget(target);
      asked = true;
    },
    /**
     * Whether the GPU has every program asked for so far; one not ready yet would hold up the frame that draws with it.
     * Ask once a frame. The programs themselves are not asked until the GPU has taken in all that was sent it: before
     * then the question waits for the answer.
     */
    compiled() {
      const gl = renderer.getContext();
      if (asked) {
        gl.deleteSync(sent);
        sent = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        asked = false;
        return false;
      }
      if (sent && gl.getSyncParameter(sent, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
      gl.deleteSync(sent);
      sent = null;
      return renderer.info.programs.every((p) => p.isReady());
    },
    /** Whether every program `part` draws with, compiled, has been drawn with before (by `warm`). */
    tried: (part) => programsOf(part).every((p) => tried.has(p)),
    /**
     * Draw `scene`, of which only `parts` show, into a corner of the frame to come, which covers it, so that what they
     * draw with is on the GPU before it is first seen: wherever it is, for the camera is still another view's.
     */
    warm(scene, parts) {
      const culled = [];
      for (const part of parts) part.traverseVisible((o) => { if (o.frustumCulled) culled.push(o); });
      for (const o of culled) o.frustumCulled = false;
      const { target } = frames[gfx.quality];
      target.scissor.set(0, 0, WARM, WARM);
      target.scissorTest = true;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      target.scissorTest = false;
      renderer.setRenderTarget(null);
      for (const o of culled) o.frustumCulled = true;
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
    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      // A window without a size yet (a page booted in the background) would make the aspect NaN, and
      // everything projected through the camera with it; keep the last real size until a resize brings one.
      if (w === 0 || h === 0) return;
      const ratio = computePixelRatio(window.devicePixelRatio || 1, gfx.quality);
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      for (const frame of Object.values(frames)) frame.setSize(renderer.domElement.width, renderer.domElement.height); // one not drawn yet takes no memory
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
  gfx.resize();
  return gfx;
}
