// Noise worked out once and kept: what a shader gives for every direction, drawn into a cube map as a sector loads, for
// a body's own shader to read each frame in place of working it out again for each of its pixels.
import * as THREE from 'three';

const FACE = 1024; // a face, in pixels: about 0.0015 of a radian each, so what is kept should be no finer than some 0.02

const kept = new WeakMap(); // by renderer (the dock's preview has its own), and by its shader, the first material baked with it, never let go: its program stays compiled for the next sector's bake, which would wait for it

/**
 * The cube map of `material` (a ShaderMaterial's options) on the inside of `geometry` (a sphere round the origin, whose
 * `position` gives the direction). `texture` is what a shader reads, by direction; `bake(renderer)` draws it, before the
 * first frame and again if the GPU loses it (see createBakes); `dispose()` frees it, the geometry being the caller's. `over`,
 * if any, is drawn into it on top, as the caller has made it. `face` and `options` (its render target's) for a map of another kind.
 */
export function createCubeBake(geometry, material, over = null, { face = FACE, ...options } = {}) {
  // Half floats, as the frame it is drawn into: in bytes, dark shades and the edges cut from a noise would step.
  const map = new THREE.WebGLCubeRenderTarget(face, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
  return {
    texture: map.texture,
    /** Whether `renderer` has it drawn: it has not before the first `bake`, once let go, or once its context was lost. */
    drawnIn: (renderer) => renderer.properties.get(map).__webglFramebuffer !== undefined,
    bake(renderer) {
      const drawn = new THREE.ShaderMaterial({ ...material, side: THREE.BackSide, depthTest: false, depthWrite: false });
      const inside = new THREE.Mesh(geometry, drawn);
      inside.frustumCulled = false;
      new THREE.CubeCamera(1, 1e5, map).update(renderer, over ? new THREE.Group().add(inside, over) : inside);
      if (!kept.has(renderer)) kept.set(renderer, new Map());
      const its = kept.get(renderer);
      if (its.has(material.fragmentShader)) drawn.dispose();
      else its.set(material.fragmentShader, drawn);
    },
    dispose() { map.dispose(); },
  };
}

/**
 * What is drawn once by `renderer` and kept in a texture. A lost context takes its pixels with it, and only three's own
 * textures come back by themselves, so `add(draw)` runs `draw(renderer)` now and again each time `canvas` has its context
 * back; it returns what forgets it, and only that: two views of a jump may each add the same one. Made after the renderer: listeners run in turn, and three's own has to come first.
 */
export function createBakes(canvas, renderer) {
  const bakes = new Set();
  canvas.addEventListener('webglcontextrestored', () => { for (const { draw } of bakes) draw(renderer); });
  return {
    add(draw) {
      const entry = { draw };
      bakes.add(entry);
      draw(renderer);
      return () => bakes.delete(entry);
    },
  };
}
