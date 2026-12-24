// The warships' shader in a real browser with software GL: it compiles, a warship draws in two calls, and what is open,
// aimed, spent, lit or gone is drawn so; a wound burns the plate round it and not a pixel more. Skipped where there is no Chrome.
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
import { ARSENAL } from './src/gen/warships/arsenal.js';
import { createWarship } from './src/render/warship.js';

const WIDE = 280, TALL = 120, renderer = new THREE.WebGLRenderer(), gl = renderer.getContext();
renderer.setSize(WIDE, TALL);
renderer.info.autoReset = false;
const camera = new THREE.OrthographicCamera(-140, 140, 60, -60, 1, 2000); // from its right, the bow to the right of the picture, a unit a pixel
camera.position.set(600, 14, 0);
camera.lookAt(0, 14, 0);
let calls = 0, programs = 0;
/** The Arsenal as \`then\` leaves it, from side \`side\`: its pixels. */
function seen(then = () => {}, side = 1) {
  const ship = createWarship(ARSENAL), scene = new THREE.Scene().add(ship.object, new THREE.AmbientLight(0xffffff, 3));
  if (side < 0) ship.object.rotation.y = Math.PI;
  then(ship);
  ship.pose();
  renderer.info.reset();
  renderer.render(scene, camera);
  calls = renderer.info.render.calls;
  programs = renderer.info.programs.length;
  const px = new Uint8Array(WIDE * TALL * 4);
  gl.readPixels(0, 0, WIDE, TALL, gl.RGBA, gl.UNSIGNED_BYTE, px);
  ship.dispose();
  return px;
}
/** How many pixels of \`a\` and \`b\` differ, and the stretch along the ship they lie in: z from \`from\` to \`to\`. */
function apart(a, b) {
  const out = { count: 0, from: 1e3, to: -1e3 };
  for (let i = 0; i < a.length; i += 4) {
    if (Math.max(...[0, 1, 2].map((c) => Math.abs(a[i + c] - b[i + c]))) <= 6) continue;
    const z = 140 - (i / 4) % WIDE;
    out.count++; out.from = Math.min(out.from, z); out.to = Math.max(out.to, z);
  }
  return out;
}
const set = (name, to) => (ship) => Object.assign(ship.fittings[name], to), sound = seen();
window.drawn = {
  calls, lit: sound.filter((v, i) => i % 4 === 0 && v > 12).length,
  again: apart(sound, seen()),
  open: apart(sound, seen(set('frame-2', { open: 1 }))),
  spent: apart(seen(set('frame-2', { open: 1 })), seen(set('frame-2', { open: 1, spent: 1 }))),
  half: apart(seen(set('frame-2', { open: 1 })), seen(set('frame-2', { open: 1, spent: 0.5 }))),
  hot: apart(seen(set('frame-2', { open: 1 })), seen(set('frame-2', { open: 1, heat: 1 }))),
  aimed: apart(sound, seen(set('turret-1', { yaw: -1.5 }))),
  gone: apart(sound, seen(set('frame-2', { gone: true }))),
  hurt: apart(sound, seen((ship) => ship.hurt('rockets-1'))),
  behind: apart(seen(undefined, -1), seen((ship) => ship.hurt('rockets-1'), -1)),
  all: apart(sound, seen((ship) => { for (const s of [...ARSENAL.fittings, ...ARSENAL.scars]) if (s.wound) ship.hurt(s.name); })),
  programs, error: gl.getError(),
};
`;

test('a warship\'s shader compiles, draws it in two calls, and draws its fittings as they stand and its wounds only where they are', { skip: !chrome && 'no Chrome here' }, async () => {
  const { outputFiles: [{ text }] } = await build({ stdin: { contents: PAGE, resolveDir: fileURLToPath(new URL('..', import.meta.url)) }, bundle: true, format: 'iife', write: false, logLevel: 'error' });
  const browser = await chromium.launch({ executablePath: chrome, args: chromeArgs() });
  try {
    const page = await browser.newPage(), errors = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 600)); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setContent('<!DOCTYPE html><html><body></body></html>');
    await page.addScriptTag({ content: text });
    const drawn = await page.evaluate(() => window.drawn), said = JSON.stringify(drawn);
    assert.deepEqual(errors.filter((e) => !/GPU stall|GL Driver Message/.test(e)), []);
    assert.equal(drawn.error, 0);
    assert.equal(drawn.calls, 2);
    assert.equal(drawn.programs, 2);
    assert.ok(drawn.lit > 8000, said);
    assert.equal(drawn.again.count, 0);
    for (const change of ['open', 'spent', 'half', 'hot', 'aimed', 'gone', 'hurt']) assert.ok(drawn[change].count > 20, `${change}: ${said}`);
    assert.ok(drawn.half.count < drawn.spent.count, `its missiles go one by one: ${said}`);
    // The second frame's middle is at z -9 and it is 35 long; the box of rockets at z -93, its wound 13 wide and its soot 20 past that.
    for (const change of ['open', 'spent', 'hot']) assert.ok(drawn[change].from > -45 && drawn[change].to < 27, `${change} at the second frame: ${said}`);
    assert.ok(drawn.hurt.from > -93 - 40 && drawn.hurt.to < -93 + 40, `a wound where it is: ${said}`);
    assert.ok(drawn.behind.count < 40, `and hardly seen from the other side: ${said}`);
    assert.ok(drawn.all.count > 3000, said);
  } finally { await browser.close(); }
});
