// The High frame's buffers, without a GPU: which are multisampled, how often the scene's is drawn into (each time, a
// tiled GPU resolves all of it again), and what the output puts together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BEND, MARKS, blurWeights, createHighFrame } from '../src/render/highframe.js';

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
  const read = fs.indexOf('texture2D( tDiffuse'), light = fs.indexOf('texture2D( tLight, vUv ).rgb * uLight'), tone = fs.indexOf('ACESFilmicToneMapping( gl_FragColor');
  assert.ok(read > 0 && light > read && tone > light, 'the light is not added before the tone mapping');
});

test('its buffers hold 4 bytes a pixel, and the scene\'s an alpha only while a front of sound may mark it: made anew then, once', () => {
  const { frame, scene, draws } = drawn(), { target } = frame;
  const small = (t) => t.texture.internalFormat === 'R11F_G11F_B10F' && t.texture.format === THREE.RGBFormat && t.texture.type === THREE.HalfFloatType;
  for (const t of new Set(draws.map((d) => d.target).filter(Boolean))) assert.ok(small(t), t.texture.name);
  let made = 0;
  target.addEventListener('dispose', () => made++);
  const draw = () => frame.render(recorder(), scene, new THREE.PerspectiveCamera());
  draw();
  assert.equal(made, 0);
  MARKS.kept = true;
  draw();
  draw();
  assert.deepEqual([made, target.texture.format, target.texture.internalFormat], [1, THREE.RGBAFormat, null]);
  MARKS.kept = false;
  draw();
  assert.ok(made === 2 && small(target));
});

test('what is written there is the nearest step to it, never the one under: a light a hair over what glows still glows', () => {
  const nearest = (rgb) => `uintBitsToFloat( floatBitsToUint( ${rgb} ) + uvec3( 0x10000u, 0x10000u, 0x20000u ) )`;
  const { colorspace_pars_fragment: chunk, colorspace_fragment } = THREE.ShaderChunk, linear = chunk.indexOf('LinearTransferOETF'), other = chunk.indexOf('sRGBTransfer');
  assert.ok(chunk.slice(linear, other).includes(`#if __VERSION__ >= 300\n\tvalue.rgb = ${nearest('value.rgb')};\n#endif`), 'what is drawn in the scene, whose colours are linear');
  assert.ok(!(chunk.slice(other) + colorspace_fragment).includes('floatBitsToUint'), 'and nothing drawn in the screen\'s own: Low, a preview');
  const quads = drawn().draws.map((d) => d.material).filter(Boolean);
  for (const m of quads.slice(0, -1)) assert.ok(m.fragmentShader.trimEnd().endsWith(`gl_FragColor.rgb = ${nearest('gl_FragColor.rgb')};\n}`), 'the last thing each of the bloom\'s does');
  assert.ok(!quads.at(-1).fragmentShader.includes('floatBitsToUint'), 'the canvas has steps of its own');
});

test('the light is added as strongly as three\'s own composite weighs it', () => {
  const { uniforms } = drawn().draws.at(-1).material;
  assert.ok(Math.abs(uniforms.uLight.value - 0.85 * 3) < 1e-9, 'its strength, and its five blurs weighed 3 together');
});

test('a front of sound bends what is seen through it as the frame goes out, by what it took from the alpha; the canvas has none of that', () => {
  const { uniforms, fragmentShader } = drawn().draws.at(-1).material;
  assert.equal(uniforms.uBend, BEND.uBend, 'told by organsound.js');
  assert.equal(BEND.uBend.value, 0, 'and not at all without one');
  assert.match(fragmentShader, /if \(uBend \* over > 0\.0\)[^}]*if \(bent\.a < 0\.99\) seen = bent;/, 'and only by what is itself seen through one: a hull standing before it or beside it keeps its edge');
  assert.match(fragmentShader, /gl_FragColor = vec4\(seen\.rgb, 1\.0\)/);
});

test('its wide blurs die away before they end, so a very bright light has no square glow, and spread light as far as three\'s own', () => {
  const spread = (weights) => { let all = 0, sum = 0; weights.forEach((w, i) => { all += w * (i ? 2 : 1); sum += 2 * w * i * i; }); return Math.sqrt(sum / all); };
  for (const radius of [7, 9, 11]) {
    const weights = blurWeights(radius), threes = Array.from({ length: radius }, (_, i) => Math.exp((-0.5 * i * i) / radius ** 2));
    assert.ok(weights.at(-1) < 0.03, `${radius}: ends at ${weights.at(-1).toFixed(3)}`);
    assert.ok(Math.abs(spread(weights) / spread(threes) - 1) < 0.05, `${radius}: ${spread(weights).toFixed(2)}, three's ${spread(threes).toFixed(2)}`);
  }
  const blurs = drawn().draws.map((d) => d.material).filter((m) => m?.uniforms?.gaussianCoefficients);
  assert.ok(blurs.length >= 10);
  for (const m of blurs) assert.equal(m.uniforms.gaussianCoefficients.value.length, m.defines.KERNEL_RADIUS, 'each has a weight for every step');
  const each = [...new Set(blurs)];
  assert.deepEqual(each.slice(2).map((m) => m.uniforms.gaussianCoefficients.value), [7, 9, 11].map(blurWeights));
  assert.deepEqual(each.slice(0, 2).map((m) => m.defines.KERNEL_RADIUS), [3, 5], 'the narrow ones as they were');
});
