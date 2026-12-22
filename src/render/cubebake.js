// Noise worked out once and kept: what a shader gives for every direction, drawn into a cube map as a sector loads, for
// a body's own shader to read each frame in place of working it out again for each of its pixels.
import * as THREE from 'three';

const FACE = 1024; // a face, in pixels: about 0.0015 of a radian each, so what is kept should be no finer than some 0.02

/**
 * The cube map of `material` (a ShaderMaterial's options) on the inside of `geometry` (a sphere round the origin, whose
 * `position` gives the direction). `texture` is what a shader reads, by direction; `bake(renderer)` draws it, before the
 * first frame and again if the GPU loses it (see renderer.js bake); `dispose()` frees it, the geometry being the caller's.
 */
export function createCubeBake(geometry, material) {
  // Half floats, as the frame it is drawn into: in bytes, dark shades and the edges cut from a noise would step.
  const map = new THREE.WebGLCubeRenderTarget(FACE, { type: THREE.HalfFloatType, depthBuffer: false });
  return {
    texture: map.texture,
    bake(renderer) {
      const drawn = new THREE.ShaderMaterial({ ...material, side: THREE.BackSide, depthTest: false, depthWrite: false });
      const inside = new THREE.Mesh(geometry, drawn);
      inside.frustumCulled = false;
      new THREE.CubeCamera(1, 1e5, map).update(renderer, inside);
      drawn.dispose();
    },
    dispose() { map.dispose(); },
  };
}
