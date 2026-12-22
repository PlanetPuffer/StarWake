// The High frame's buffers, without a GPU: which are multisampled, how often the scene's is drawn into (each time, a
// tiled GPU resolves all of it again), and what the output puts together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHighFrame } from '../src/render/highframe.js';

/** A renderer that only writes down what is drawn into what. */
function recorder() {
  const draws = [];
  let target = null;
  return {
    draws, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1, outputColorSpace: THREE.SRGBColorSpace,
    setRenderTarget(t) { target = t; },
    render(what) { draws.push({ what, target, material: what.material }); },
  };
}

function drawn() {
  const frame = createHighFrame(), renderer = recorder(), scene = new THREE.Scene();
  frame.setSize(3456, 2000);
  frame.render(renderer, scene, new THREE.PerspectiveCamera());
  return { frame, scene, draws: renderer.draws };
}

test('the scene is drawn once into the only multisampled buffer, and nothing else ever is', () => {
  const { frame, scene, draws } = drawn();
  assert.equal(frame.target.samples, 4, 'the edges are no longer smoothed');
  assert.equal(frame.target.resolveDepthBuffer, false, 'the depth is resolved for nobody');
  assert.deepEqual(draws.filter((d) => d.target === frame.target).map((d) => d.what), [scene], 'a second draw resolves the whole buffer again');
  const others = new Set(draws.map((d) => d.target).filter((t) => t && t !== frame.target));
  assert.ok(others.size >= 10, `the bloom's buffers were not drawn (${others.size})`);
  for (const t of others) assert.deepEqual([t.samples, t.depthBuffer], [0, false], `${t.texture.name} is multisampled or has a depth`);
  for (const t of others) assert.ok(t.width <= 1728 && t.height <= 1000, `${t.texture.name} is larger than half the frame`);
});

test('the output comes last, on the canvas, from the resolved frame and the bloom', () => {
  const { frame, draws } = drawn();
  const last = draws.at(-1);
  assert.equal(last.target, null);
  assert.equal(draws.filter((d) => d.target === null).length, 1, 'the canvas is drawn more than once');
  assert.equal(last.material.uniforms.tDiffuse.value, frame.target.texture);
  assert.equal(last.material.uniforms.tLight.value, draws.at(-2).target.texture, 'not the light the bloom drew last');
  const fs = last.material.fragmentShader;
  const read = fs.indexOf('texture2D( tDiffuse'), light = fs.indexOf('light.rgb * light.a'), tone = fs.indexOf('ACESFilmicToneMapping( gl_FragColor');
  assert.ok(read > 0 && light > read && tone > light, 'the light is not added before the tone mapping');
});
