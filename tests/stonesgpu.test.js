// The stones of space in a real browser with software GL: what is drawn of a rock is what the sim says is hit, and a
// stone is drawn once, again when its maps were let go. Skipped where there is no Chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../scripts/shot-lib.mjs';
import { ROCK_EXTENT, ROCK_MATERIALS } from '../src/gen/scene.js';

let chrome = null;
try { chrome = findChrome(); } catch { /* none here: the test says so */ }

const PAGE = `
import * as THREE from 'three';
import { takeStones } from './src/render/stones.js';
import { createGasSky } from './src/render/gas.js';
const renderer = new THREE.WebGLRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
renderer.setSize(64, 64);
camera.position.z = 5;
createGasSky(1).bake(renderer);
scene.add(new THREE.AmbientLight(0xffffff, 3), new THREE.DirectionalLight(0xffffff, 2));
const out = {};
/** The middle of the picture of \`stone\` on its own: its colour. */
function middle(stone) {
  const mesh = new THREE.Mesh(stone.fine, stone.material), px = new Uint8Array(4), gl = renderer.getContext();
  scene.add(mesh);
  renderer.render(scene, camera);
  gl.readPixels(32, 32, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  scene.remove(mesh);
  return [...px];
}
/** The same as the field draws it: one of many, in a nebula's fog. */
function many(stone) {
  const mesh = new THREE.InstancedMesh(stone.fine, stone.material, 1), px = new Uint8Array(4), gl = renderer.getContext();
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([1, 0, 0.5]), 3);
  scene.fog = new THREE.FogExp2(0x000000, 0.0001);
  scene.add(mesh);
  renderer.render(scene, camera);
  gl.readPixels(32, 32, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  scene.remove(mesh);
  scene.fog = null;
  return [...px];
}
for (const stuff of ${JSON.stringify(ROCK_MATERIALS)}) {
  const { stones, release } = takeStones(stuff);
  out[stuff] = stones.map((s) => {
    s.bake(renderer);
    return [s.fine, s.plain].map((g) => { const p = g.attributes.position; return Array.from({ length: p.count }, (_, i) => Math.hypot(p.getX(i), p.getY(i), p.getZ(i))).sort((a, b) => a - b); }).map((r) => ({ least: r[0], middle: r[r.length >> 1], most: r.at(-1) }));
  });
  (out.many ??= {})[stuff] = [middle(stones[0]), many(stones[0])];
  if (stuff === 'ice') {
    const calls = () => renderer.info.render.frame, first = middle(stones[0]), before = calls();
    stones[0].bake(renderer);
    out.again = calls() - before;
    stones[0].letGo();
    const gone = middle(stones[0]);
    stones[0].bake(renderer);
    out.colours = { first, gone, back: middle(stones[0]) };
  }
  release();
}
out.errors = renderer.info.programs.filter((p) => p.diagnostics && !p.diagnostics.runnable).length;
window.result = out;
`;

test('every stone of space fills the sphere the sim hits, and none reaches past what the planner keeps clear', { skip: chrome ? false : 'no Chrome here' }, async () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const { outputFiles: [{ text }] } = await build({ stdin: { contents: PAGE, resolveDir: root }, bundle: true, format: 'iife', write: false, logLevel: 'error' });
  const browser = await chromium.launch({ executablePath: chrome, args: chromeArgs() });
  try {
    const page = await browser.newPage();
    const broken = [];
    page.on('pageerror', (e) => broken.push(String(e)));
    await page.setContent('<!doctype html><body></body>');
    await page.addScriptTag({ content: text });
    await page.waitForFunction('window.result', null, { timeout: 120000 });
    const out = await page.evaluate('window.result');
    assert.deepEqual(broken, []);
    assert.equal(out.errors, 0);
    for (const stuff of ROCK_MATERIALS) {
      out[stuff].forEach((shapes, v) => shapes.forEach(({ least, middle, most }, k) => {
        const which = `${stuff} ${v}${k ? ', from far off' : ''}`;
        assert.ok(middle >= 0.88, `${which}: median surface at ${middle.toFixed(2)} of the collider`);
        assert.ok(least >= 0.68, `${which}: deepest point at ${least.toFixed(2)}`);
        assert.ok(most <= ROCK_EXTENT, `${which}: a bump reaches ${most.toFixed(2)}, past the planner's ${ROCK_EXTENT}`);
      }));
    }
    for (const [stuff, [one, field]] of Object.entries(out.many)) assert.ok(field[0] + field[1] + field[2] > 0 && one.every((c, i) => Math.abs(c - field[i]) <= 6), `${stuff}: as one of a field in the fog it is ${field}, alone ${one}`);
    assert.equal(out.again, 0, 'a stone already drawn is drawn again');
    assert.deepEqual(out.colours.back, out.colours.first, 'let go and drawn again, it is another stone');
    assert.notDeepEqual(out.colours.gone, out.colours.first, 'its maps were not let go');
  } finally { await browser.close(); }
});
