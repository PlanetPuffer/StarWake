// The Low frame's buffers, without a GPU: the scene drawn once into a multisampled buffer shaded as the screen is, then
// copied to the canvas, which smooths nothing itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLowFrame } from '../src/render/lowframe.js';

test('the scene is drawn once, smoothed and shaded for the screen, and copied to the canvas as it is', () => {
  const frame = createLowFrame(), draws = [], scene = new THREE.Scene();
  let target = null;
  const renderer = { setRenderTarget(t) { target = t; }, render(what) { draws.push({ what, target }); } };
  frame.setSize(1728, 1000);
  frame.render(renderer, scene, new THREE.PerspectiveCamera());
  assert.deepEqual(draws.map((d) => d.target), [frame.target, null]);
  assert.equal(draws[0].what, scene);
  assert.deepEqual([frame.target.width, frame.target.height, frame.target.samples, frame.target.resolveDepthBuffer], [1728, 1000, 4, false]);
  // Shaded and stored as the canvas is, or the picture's tones would change (see lowframe.js).
  assert.deepEqual([frame.target.isXRRenderTarget, frame.target.texture.colorSpace, frame.target.texture.internalFormat], [true, THREE.SRGBColorSpace, 'RGBA8']);
  const copy = draws[1].what.material;
  assert.equal(copy.uniforms.tFrame.value, frame.target.texture);
  assert.equal(copy.blending, THREE.NoBlending);
});
