// The cruisers' shader in a real browser with software GL: it compiles, a ship draws in two calls, what is broken is
// gone, and each piece of one breaking up keeps its own stretch of the hull. Skipped where there is no Chrome.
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
import { DYING } from './src/gen/cruiserplan.js';
import { createCruiser } from './src/render/cruiser.js';

const SIZE = 160, renderer = new THREE.WebGLRenderer(), gl = renderer.getContext();
renderer.setSize(SIZE, SIZE);
renderer.info.autoReset = false;
const camera = new THREE.OrthographicCamera(-200, 200, 200, -200, 1, 2000); // from above, the bow up the picture
camera.position.set(0, 600, 0);
camera.up.set(0, 0, -1);
camera.lookAt(0, 0, 0);
function seen(ship) {
  const scene = new THREE.Scene().add(ship.object, new THREE.AmbientLight(0xffffff, 3), new THREE.DirectionalLight(0xffffff, 2));
  renderer.info.reset();
  renderer.render(scene, camera);
  const px = new Uint8Array(SIZE * SIZE * 4);
  gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return { px, calls: renderer.info.render.calls };
}
const rows = ({ px }) => Array.from({ length: SIZE }, (_, y) => { let n = 0; for (let x = 0; x < SIZE; x++) { const i = (y * SIZE + x) * 4; if (px[i] + px[i + 1] + px[i + 2] > 12) n++; } return n; }).reverse(); // bow first
const changed = (a, b) => a.px.filter((v, i) => Math.abs(v - b.px[i]) > 8).length;
window.drawn = {};
for (const design of ['vigil', 'bombard']) {
  const ship = createCruiser(design), eye = new THREE.Vector3(0, 600, 0), whole = seen(ship);
  const sound = changed(whole, seen(ship));
  for (const p of ship.plan.parts) if (p.vital) ship.hurt(p.name);
  const hurt = seen(ship);
  if (design === 'vigil') window.drawn.lamps = [whole, hurt].map(({ px }) => { // the lamps' blue light, ahead of the stern (the engines' is as blue)
    let n = 0;
    for (let i = 28 * SIZE * 4; i < px.length; i += 4) if (px[i + 2] > 1.4 * px[i] + 20 && px[i + 1] > 1.2 * px[i] + 20 && px[i + 1] > 200) n++;
    return n;
  });
  ship.breakUp();
  for (let t = 0; t <= DYING; t += 0.1) ship.update(0.1, eye, () => {});
  const broken = seen(ship), pieces = ship.object.children.filter((o) => o.visible), alone = pieces.map((mine) => { for (const o of pieces) o.visible = o === mine; return rows(seen(ship)); });
  window.drawn[design] = { calls: whole.calls, rows: rows(whole), sound, hurt: changed(whole, hurt), pieces: broken.calls, alone, breaks: ship.plan.breaks };
}
window.drawn.programs = renderer.info.programs.length;
window.drawn.error = gl.getError();
`;

test('the cruisers\' shader compiles, and draws one whole, hurt and in three pieces', { skip: !chrome && 'no Chrome here' }, async () => {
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
    assert.equal(drawn.programs, 2, 'the hull\'s and the flames\', the pieces\' the same as the hull\'s');
    assert.ok(drawn.lamps[0] > 2 && drawn.lamps[1] === 0, `lamps lit, whole and broken: ${drawn.lamps}`);
    for (const design of ['vigil', 'bombard']) {
      const d = drawn[design], row = (z) => 80 + z / 2.5;
      assert.equal(d.calls, 2);
      assert.equal(d.pieces, 3);
      assert.equal(d.sound, 0);
      assert.ok(d.rows.filter(Boolean).length > 120, `${design}: ${d.rows.filter(Boolean).length} rows of it drawn`);
      assert.ok(d.hurt > 300, `${design} hurt: ${d.hurt}`);
      const [fore, aft] = d.breaks.map(row), sum = (r, a, b) => r.slice(Math.max(0, Math.round(a)), Math.round(b)).reduce((x, y) => x + y, 0), [bow, middle, stern] = d.alone;
      const past = 12; // a torn edge wanders, and the decks inside stand out past it
      assert.ok(sum(bow, 0, fore) > 100 && sum(bow, fore + past, 160) === 0, `${design}'s bow`);
      assert.ok(sum(middle, fore, aft) > 100 && sum(middle, 0, fore - past) + sum(middle, aft + past, 160) === 0, `${design}'s middle`);
      assert.ok(sum(stern, aft, 160) > 100 && sum(stern, 0, aft - past) === 0, `${design}'s stern`);
    }
  } finally {
    await browser.close();
  }
});
