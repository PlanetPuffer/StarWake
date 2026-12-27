// The High frame in a real browser with software GL: see-through layers too faint to see one by one add up over a bright
// ground, the glow from its small buffers is the one half floats give, and the brightest light there can be stays white.
// Skipped where there is no Chrome. `REAL_GPU=1` draws it on this machine's own GPU.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../scripts/shot-lib.mjs';

let chrome = null;
try { chrome = findChrome(); } catch { /* none here: the test says so */ }

const PAGE = `
import * as THREE from 'three';
import { createHighFrame } from './src/render/highframe.js';

const SIZE = 256, renderer = new THREE.WebGLRenderer({ depth: false }), gl = renderer.getContext();
renderer.setSize(SIZE, SIZE);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
const targets = new Set(), materials = new Set(), setTarget = renderer.setRenderTarget.bind(renderer), render = renderer.render.bind(renderer);
renderer.setRenderTarget = (t, ...a) => { if (t) targets.add(t); setTarget(t, ...a); };
renderer.render = (what, ...a) => { if (what.material) materials.add(what.material); render(what, ...a); };
/** A square \`wide\` (2 is the whole view) at x of \`light\`, or \`n\` see-through ones. */
const squares = (light, wide, x, n = 1, look = {}) => Array.from({ length: n }, (_, i) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide), new THREE.MeshBasicMaterial({ color: new THREE.Color(...light), depthTest: false, toneMapped: false, ...look }));
  m.position.set(x, 0, -1);
  m.renderOrder = i + 1;
  return m;
});
/** What High makes of \`meshes\`: its frame's red across the middle, and the canvas. \`wide\`: every buffer in half floats, and the light weighted by its alpha as it is added, as three has it. */
function seen(meshes, wide = false, dense = false) {
  const frame = createHighFrame(), scene = new THREE.Scene().add(...meshes);
  frame.setSize(SIZE, SIZE, ...(dense ? [1.75, 2] : []));
  if (wide) {
    targets.clear(); materials.clear();
    frame.render(renderer, scene, camera);
    for (const t of targets) { t.dispose(); Object.assign(t.texture, { format: THREE.RGBAFormat, internalFormat: null }); }
    for (const m of materials) { m.fragmentShader = m.fragmentShader.replace(/gl_FragColor.rgb = uintBitsToFloat[^;]*;/, '').replace('gl_FragColor.rgb *= gl_FragColor.a;', '').replace('texture2D( tLight, vUv ).rgb', 'texture2D( tLight, vUv ).rgb * texture2D( tLight, vUv ).a'); m.needsUpdate = true; }
  }
  frame.render(renderer, scene, camera);
  const canvas = new Uint8Array(SIZE * SIZE * 4), row = new Uint16Array(SIZE * 4);
  gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  renderer.readRenderTargetPixels(frame.target, 0, SIZE / 2, SIZE, 1, row);
  return { canvas, at: (x) => THREE.DataUtils.fromHalfFloat(row[Math.round((x + 1) / 2 * SIZE) * 4]) };
}

const faint = { transparent: true, depthWrite: false }, added = { ...faint, blending: THREE.AdditiveBlending };
const layers = seen([...squares([1, 1, 1], 2, 0), ...squares([0.01, 0.01, 0.01], 0.4, -0.6, 30, added), ...squares([1, 1, 1], 0.4, 0, 10, { ...faint, opacity: 0.001 }), ...squares([0, 0, 0], 0.4, 0.6, 10, { ...faint, opacity: 0.001 })]);
const lamps = () => [...squares([3, 1.4, 0.6], 0.2, -0.5), ...squares([0.9, 1.1, 6], 0.05, 0.4)];
const small = seen(lamps()).canvas, whole = seen(lamps(), true).canvas;
const blinding = seen(squares([65504, 65504, 65504], 1, 0)).canvas;
// Bars of two greys, too dark to glow, four pixels each, their edges soft; and one light past all a number holds.
const bars = () => Array.from({ length: 64 }, (_, i) => squares(i % 2 ? [0.3, 0.3, 0.3] : [0.1, 0.1, 0.1], 0.0315, -1 + (i + 0.4) / 32)[0]);
const rows = (canvas) => Array.from({ length: SIZE }, (_, x) => canvas[(SIZE / 2 * SIZE + x) * 4]);
const spot = seen([...squares([0.2, 0.2, 0.2], 2, 0), ...squares([Infinity, Infinity, Infinity], 0.02, 0)], false, true).canvas;
// Ground with a small light on one side of one of its pixels and pixels that are no number on the other: sharpened, what that
// pixel shows. Counted as black, such a neighbour would let the pixel be taken darker than any it really has.
const between = (broken) => seen([...squares([0.05, 0.05, 0.05], 2, 0), ...squares([3, 3, 3], 2 / 128, -2 / 128), ...(broken ? squares([NaN, NaN, NaN], 8 / 128, 4 / 128) : [])], false, true).canvas[(SIZE / 2 * SIZE + SIZE / 2 - 1) * 4];
window.drawn = {
  unbroken: between(false), besideBroken: between(true),
  soft: rows(seen(bars()).canvas), sharp: rows(seen(bars(), false, true).canvas), flat: rows(seen(squares([0.2, 0.2, 0.2], 2, 0)).canvas)[9], flatSharp: rows(seen(squares([0.2, 0.2, 0.2], 2, 0), false, true).canvas)[9],
  black: spot.filter((v, i) => i % 4 === 0 && v < 20).length,
  added: layers.at(-0.6), same: layers.at(0), dimmed: layers.at(0.6), ground: layers.at(0.9),
  apart: small.reduce((most, v, i) => Math.max(most, Math.abs(v - whole[i])), 0),
  off: small.reduce((sum, v, i) => sum + v - whole[i], 0) / small.length,
  lit: small.filter((v, i) => i % 4 < 3 && v > 8).length / (SIZE * SIZE * 3),
  dark: blinding.filter((v) => v < 250).length, error: gl.getError(),
};
`;

test('faint layers add up in the frame, and its small buffers lose no glow', { skip: !chrome && 'no Chrome here' }, async () => {
  const { outputFiles: [{ text }] } = await build({ stdin: { contents: PAGE, resolveDir: fileURLToPath(new URL('..', import.meta.url)) }, bundle: true, format: 'iife', write: false, logLevel: 'error' });
  const browser = await chromium.launch({ executablePath: chrome, args: chromeArgs({ gpu: process.env.REAL_GPU === '1' }) });
  try {
    const page = await browser.newPage(), errors = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 600)); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setContent('<!DOCTYPE html><html><body></body></html>');
    await page.addScriptTag({ content: text });
    const drawn = await page.evaluate(() => window.drawn);
    assert.deepEqual(errors.filter((e) => !/GPU stall|GL Driver Message/.test(e)), []);
    assert.equal(drawn.error, 0);
    assert.equal(drawn.ground, 1);
    const steps = (row) => row.slice(20, 236).reduce((sum, v, i, all) => sum + (i ? (v - all[i - 1]) ** 2 : 0), 0);
    assert.ok(steps(drawn.sharp) > 1.02 * steps(drawn.soft), `a dense display's edges are no crisper: ${steps(drawn.sharp)}, ${steps(drawn.soft)} unsharpened`);
    const ends = (row) => [Math.min(...row.slice(20, 236)), Math.max(...row.slice(20, 236))];
    assert.deepEqual(ends(drawn.sharp).map((v, i) => Math.abs(v - ends(drawn.soft)[i]) <= 1), [true, true], `rims: ${ends(drawn.sharp)}, ${ends(drawn.soft)} unsharpened`);
    assert.ok(Math.abs(drawn.flat - drawn.flatSharp) <= 1, 'what is even stays as it was');
    assert.equal(drawn.black, 0, 'a light past all numbers leaves black beside it');
    // A GPU reads one pixel at its middle; software GL takes the next one in too, so there the pixel is broken before any sharpening.
    if (process.env.REAL_GPU === '1') assert.ok(drawn.besideBroken >= drawn.unbroken - 3, `a broken pixel darkens the one beside it: ${drawn.besideBroken}, ${drawn.unbroken} without`);
    assert.ok(Math.abs(drawn.added - 1.3) < 0.02, `30 layers of a hundredth over 1 give ${drawn.added}`);
    assert.ok(Math.abs(drawn.same - 1) < 0.01, `ten thin layers of the ground's own colour give ${drawn.same}`);
    assert.ok(Math.abs(drawn.dimmed - 0.99) < 0.01, `ten layers of a thousandth of black give ${drawn.dimmed}`);
    assert.ok(drawn.lit > 0.5, `the lamps' glow covers ${drawn.lit} of the view`);
    assert.ok(drawn.apart <= 3 && Math.abs(drawn.off) < 0.25, `the glow is up to ${drawn.apart} of 255 off, ${drawn.off} on average`);
    assert.equal(drawn.dark, 0, 'the brightest light there can be is black somewhere');
  } finally {
    await browser.close();
  }
});
