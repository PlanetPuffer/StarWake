// The ship kit's two shaders compile and draw, in a real browser with software GL. Skipped where there is no Chrome.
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
import { createRng } from './src/core/rng.js';
import { createKit } from './src/gen/shipkit/kit.js';
import { arm } from './src/gen/shipkit/arsenal.js';
import { restState } from './src/gen/shipkit/motion.js';
import { wornPalette } from './src/gen/palettes.js';
import { buildKitShip } from './src/render/kitship.js';
import { testHull } from './tests/kithull.js';

const renderer = new THREE.WebGLRenderer();
renderer.setSize(128, 128);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100), k = createKit();
camera.position.set(0, 4, 12);
camera.lookAt(0, 0, 0);
const made = testHull(k);
arm(k, made, { primary: 'massdriver', secondaries: [{ id: 'seeker', charges: 4 }, { id: 'swarm', charges: 2 }] });
const ship = buildKitShip(k, { palette: wornPalette(createRng(3), 'compact'), radius: 3, flame: made.flame });
ship.hull.material.userData.u.uHurt.value = 3;
ship.moves.stock(0, 1);
ship.pose({ ...restState(), spin: 1, kick: 1 }, 2.1);
scene.add(ship.object, new THREE.AmbientLight(0xffffff, 2));
renderer.info.autoReset = false;
renderer.render(scene, camera);
const gl = renderer.getContext(), px = new Uint8Array(128 * 128 * 4);
gl.readPixels(0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, px);
let lit = 0;
for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 30) lit++;
window.drawn = { calls: renderer.info.render.calls, programs: renderer.info.programs.length, lit, error: gl.getError() };
`;

test('both of a kit ship\'s shaders compile, and it draws in two calls', { skip: !chrome && 'no Chrome here' }, async () => {
  const { outputFiles: [{ text }] } = await build({ stdin: { contents: PAGE, resolveDir: fileURLToPath(new URL('..', import.meta.url)) }, bundle: true, format: 'iife', write: false, logLevel: 'error' });
  const browser = await chromium.launch({ executablePath: chrome, args: chromeArgs() });
  try {
    const page = await browser.newPage(), errors = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 600)); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setContent('<!DOCTYPE html><html><body></body></html>');
    await page.addScriptTag({ content: text });
    const drawn = await page.evaluate(() => window.drawn);
    assert.deepEqual(errors.filter((e) => !/GPU stall|GL Driver Message/.test(e)), []);
    assert.equal(drawn.error, 0);
    assert.equal(drawn.calls, 2);
    assert.equal(drawn.programs, 2);
    assert.ok(drawn.lit > 500, `${drawn.lit} pixels drawn`);
  } finally {
    await browser.close();
  }
});
