// The Low frame's buffers, without a GPU: the scene drawn once into a multisampled buffer shaded as the screen is, then
// copied to the canvas, which smooths nothing itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLowFrame } from '../src/render/lowframe.js';
import { sharpness } from '../src/render/sharpen.js';
import { computePixelRatio } from '../src/render/renderer.js';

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

test('its copy sets pixels off only where it draws more than one to a point and fewer than the display has, as the window moves between screens', () => {
  const frame = createLowFrame(), draws = [], renderer = { setRenderTarget() {}, render: (what) => draws.push(what) };
  const on = (dpr, spare) => {
    const ratio = computePixelRatio(dpr, 'low', spare);
    frame.setSize(Math.floor(1000 * ratio), Math.floor(600 * ratio), ratio, Math.max(ratio, Math.min(dpr, 2)));
    frame.render(renderer, new THREE.Scene(), new THREE.PerspectiveCamera());
    const { x, y, z } = draws.at(-1).material.uniforms.uSharp.value;
    assert.deepEqual([frame.target.width, frame.target.height], [Math.floor(1000 * ratio), Math.floor(600 * ratio)]);
    assert.deepEqual([x, y], [1 / frame.target.width, 1 / frame.target.height], 'a pixel of the buffer as it now is');
    return z;
  };
  const all = sharpness(2);
  assert.ok(all > 0);
  assert.equal(on(2, true), all, 'a dense display');
  assert.equal(on(1, true), 0, 'moved to a display of 1');
  const half = on(1.5, true);
  assert.ok(half > 0 && half < all, `one of 1.5 is stretched less: ${half}`);
  assert.equal(on(2, false), 0, 'at one pixel a point, as ever');
  assert.equal(on(2, true), all, 'and back');
});
