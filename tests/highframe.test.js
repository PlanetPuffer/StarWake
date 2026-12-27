// The High frame's buffers, without a GPU: which are multisampled, how often the scene's is drawn into (each time, a
// tiled GPU resolves all of it again), and what the output puts together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BEND, blurWeights, createHighFrame } from '../src/render/highframe.js';
import { computePixelRatio } from '../src/render/renderer.js';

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
  const read = fs.indexOf('texture2D( tDiffuse'), light = fs.indexOf('texture2D( tLight'), tone = fs.indexOf('ACESFilmicToneMapping( gl_FragColor');
  assert.ok(read > 0 && light > read && tone > light, 'the light is not added before the tone mapping');
});

test('what is blended into is held in half floats with an alpha, what whole screens are written to in 4 bytes a pixel, and none of those is blended', () => {
  const { frame, draws } = drawn(), { texture } = frame.target;
  assert.deepEqual([texture.type, texture.format, texture.internalFormat], [THREE.HalfFloatType, THREE.RGBAFormat, null], 'faint layers are lost in anything smaller');
  const bloom = draws.filter((d) => d.target && d.target !== frame.target);
  for (const { target, material } of bloom) {
    assert.equal(target.texture.internalFormat, 'R11F_G11F_B10F', target.texture.name);
    assert.ok(!material.transparent && material.blending === THREE.NormalBlending, 'three blends nothing for a solid of the normal kind');
    assert.match(material.fragmentShader, /gl_FragColor\.rgb = uintBitsToFloat\([^;]*;\s*}$/, 'the nearest step, last thing it does');
  }
  assert.ok(!draws.at(-1).material.fragmentShader.includes('uintBitsToFloat'), 'the canvas has steps of its own');
});

test('a front of sound bends what is seen through it as the frame goes out, by what it took from the alpha; the canvas has none of that', () => {
  const { uniforms, fragmentShader } = drawn().draws.at(-1).material;
  assert.equal(uniforms.uBend, BEND.uBend, 'told by organsound.js');
  assert.equal(BEND.uBend.value, 0, 'and not at all without one');
  assert.match(fragmentShader, /if \(uBend \* over > 0\.0\)[^}]*if \(bent\.a < 0\.99\) \{ seen = bent; at = leant;/, 'and only by what is itself seen through one: a hull standing before it or beside it keeps its edge');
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

test('a dense display is drawn with fewer pixels and 2 samples, sharpened, its glow as wide as before; any other as it was', () => {
  const sized = (dpr) => {
    const frame = createHighFrame(), ratio = computePixelRatio(dpr, 'high'), renderer = recorder(), { draws } = renderer;
    frame.setSize(1728 * ratio, 1000 * ratio, ratio, dpr);
    frame.render(renderer, new THREE.Scene(), new THREE.PerspectiveCamera());
    return { ratio, samples: frame.target.samples, width: frame.target.width, glow: draws[1].target.width, sharp: draws.at(-1).material.uniforms.uSharp.value.z > 0 };
  };
  assert.deepEqual(sized(2), { ratio: 1.75, samples: 2, width: 3024, glow: 1728, sharp: true });
  assert.deepEqual(sized(1), { ratio: 1, samples: 4, width: 1728, glow: 864, sharp: false });
  assert.deepEqual(sized(1.5), { ratio: 1.5, samples: 4, width: 2592, glow: 1296, sharp: false });
});

test('at the same size but another density, the frame is made anew with its own samples; a little denser is sharpened a little', () => {
  const frame = createHighFrame();
  let made = 0;
  frame.target.addEventListener('dispose', () => { made++; });
  frame.setSize(1750, 1000, 1.75, 2);
  const before = made;
  frame.setSize(1750, 1000, 1.5, 1.5);
  assert.deepEqual([made, frame.target.samples], [before + 1, 4]);
  const sharp = (dpr) => { const r = recorder(); frame.setSize(1750, 1000, computePixelRatio(dpr, 'high'), Math.min(dpr, 2)); frame.render(r, new THREE.Scene(), new THREE.PerspectiveCamera()); return r.draws.at(-1).material.uniforms.uSharp.value.z; };
  assert.ok(sharp(1.75) === 0 && sharp(1.8) > 0 && sharp(1.8) < 0.3 * sharp(2), `${sharp(1.8)} at 1.8, ${sharp(2)} at 2`);
});
