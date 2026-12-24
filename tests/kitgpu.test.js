// The ship kit's two shaders, in a real browser with software GL: they compile, a ship draws in two calls, and what is
// posed, hidden or spent is drawn so: its outline from above is that of the same boxes drawn there to begin with.
// Skipped where there is no Chrome.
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
import { buildKitShip, hurtHull } from './src/render/kitship.js';
import { testHull } from './tests/kithull.js';

const SIZE = 128, renderer = new THREE.WebGLRenderer();
renderer.setSize(SIZE, SIZE);
renderer.info.autoReset = false;
const camera = new THREE.OrthographicCamera(-6, 6, 6, -6, 0.1, 100);
camera.position.set(0, 20, 0);
camera.up.set(0, 0, -1);
camera.lookAt(0, 0, 0);
const gl = renderer.getContext();
const palette = wornPalette(createRng(3), 'compact');
/** What \`draw\` makes, put together and stood by \`then\`, seen from above: its pixels. \`only\`: the flames by themselves. */
function seen(draw, then = () => {}, { only, pose = {}, length = 2.1 } = {}) {
  const k = createKit(), made = draw(k) ?? {}, ship = buildKitShip(k, { palette, radius: 3, flame: made.flame ?? 1.2 });
  then(ship);
  ship.pose({ ...restState(), ...pose }, length);
  if (only) ship.hull.visible = false;
  const scene = new THREE.Scene().add(ship.object, new THREE.AmbientLight(0xffffff, 3));
  renderer.info.reset();
  renderer.render(scene, camera);
  const px = new Uint8Array(SIZE * SIZE * 4);
  gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return { px, calls: renderer.info.render.calls };
}
const lit = ({ px }) => Array.from({ length: SIZE * SIZE }, (_, i) => px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2] > 12);
const count = (a) => lit(a).filter(Boolean).length;
const apart = (a, b) => { const other = lit(b); return lit(a).filter((v, i) => v !== other[i]).length; };
const recoloured = (a, b) => a.px.filter((v, i) => Math.abs(v - b.px[i]) > 8).length;

const armed = (k) => { const made = testHull(k); arm(k, made, { primary: 'massdriver', secondaries: [{ id: 'seeker', charges: 4 }, { id: 'swarm', charges: 2 }] }); return made; };
const whole = seen(armed, undefined, { pose: { spin: 1, kick: 1 } });

const box = (k, size, at) => k.box(size, at, { both: false, cut: 0 });
// An arm that slides and turns with a block riding on it, and a flap on each side that slides out.
const moving = (k) => {
  k.move([0, 0, 0], (s) => ({ slide: [3 * s.act, 0, 0], turn: [0, (s.act * Math.PI) / 2, 0] }), () => {
    box(k, [2, 0.5, 0.5], [0, 0, 0]);
    k.move([0, 0, 2], () => ({}), () => box(k, [0.8, 0.5, 0.8], [0, 0, 2]));
  }, { name: 'arm' });
  k.move([2, 0, 3], (s) => ({ slide: [s.act, 0, 0] }), () => k.box([0.8, 0.4, 0.8], [2, 0, 3], { cut: 0 }));
};
const moved = (k) => { // where \`moving\` stands with \`act\` at 1
  box(k, [0.5, 0.5, 2], [0, 0, -3]);
  box(k, [0.8, 0.5, 0.8], [2, 0, -3]);
  k.box([0.8, 0.4, 0.8], [3, 0, 3], { cut: 0 });
};
const flaps = (k) => k.box([0.8, 0.4, 0.8], [2, 0, 3], { cut: 0 });
const rack = (n) => (k) => { box(k, [1, 0.5, 1], [0, 0, 0]); [[-3, 0, 0], [3, 0, 0]].forEach((at, i) => { if (i < n) k.load(1, i, () => box(k, [1, 0.5, 1], at)); }); };
const stock = (n) => (ship) => ship.moves.stock(1, n);
// An engine on a part that slides aside.
const engine = (x, slides) => (k) => (slides ? k.move([0, 0, 0], (s) => ({ slide: [3 * s.act, 0, 0] }), () => k.bell([0, 0, 0], 0.8), { name: 'engine' }) : k.bell([x, 0, 0], 0.8, 0.8, { both: false }));
const flame = (draw, then) => seen(draw, then, { only: true, pose: { act: 1 }, length: 5.6 });

window.drawn = {
  calls: whole.calls, programs: renderer.info.programs.length, lit: count(whole),
  posed: apart(seen(moving, undefined, { pose: { act: 1 } }), seen(moved)),
  rest: apart(seen(moving), seen(moved)),
  hidden: apart(seen(moving, (s) => s.moves.hide('arm')), seen(flaps)),
  spent: [0, 1, 2].map((n) => apart(seen(rack(2), stock(n)), seen(rack(n)))),
  full: apart(seen(rack(2), stock(0)), seen(rack(2))),
  flame: apart(flame(engine(0, true)), flame(engine(3, false))),
  flameMoved: apart(flame(engine(0, true)), flame(engine(0, false))),
  flameGone: count(flame(engine(0, true), (s) => s.moves.hide('engine'))),
  hurt: recoloured(seen(armed), seen(armed, (s) => { hurtHull(s.hull.material.userData.u, 3); })),
  error: gl.getError(),
};
`;

test('a kit ship\'s shaders compile, draw it in two calls, and draw what moves, is spent or is gone as such', { skip: !chrome && 'no Chrome here' }, async () => {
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
    const near = 12; // pixels of an outline that may differ at its edges
    for (const same of ['posed', 'hidden', 'flame']) assert.ok(drawn[same] <= near, `${same}: ${drawn[same]}`);
    for (const n of drawn.spent) assert.ok(n <= near, `spent: ${drawn.spent}`);
    for (const other of ['rest', 'full', 'flameMoved']) assert.ok(drawn[other] > 60, `${other}: ${drawn[other]}`);
    assert.ok(drawn.flameGone <= near, `the glow of an engine that has come off: ${drawn.flameGone}`);
    assert.ok(drawn.hurt > 300, `hurt: ${drawn.hurt}`);
  } finally {
    await browser.close();
  }
});
