// The warships' shader in a real browser with software GL: it compiles, a warship draws in two calls, doors swing out, guns
// turn the way they are told, lamps light in turn, wrecks stand where fittings were, and a wound burns a hole of its own
// size and touches nothing past its soot. Skipped where there is no Chrome.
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
import { GHOST } from './src/gen/warships/ghost.js';
import { bank, face, twinGun } from './src/gen/warships/fittings.js';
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

// One fitting at a time, alone on nothing, 10 units to the kit's and a pixel a unit, in a light that falls from the camera's side only.
const SIZE = 200, close = new THREE.OrthographicCamera(-100, 100, 100, -100, 1, 2000);
/** What \`draw(k, rig)\` makes, as \`then\` leaves it, seen from \`from\` with \`up\` up: each pixel's brightness, and the lit ones' reach right and up of the middle. */
function alone(draw, from, up, then = () => {}, wound = null) {
  const design = { id: 'one', name: 'one', unit: 10, fittings: [{ name: 'it', wound }], scars: [], draw, look: ARSENAL.look }, ship = createWarship(design), light = new THREE.DirectionalLight(0xffffff, 3);
  light.position.set(...from);
  close.position.set(...from).multiplyScalar(500); close.up.set(...up); close.lookAt(0, 0, 0);
  const scene = new THREE.Scene().add(ship.object, light);
  then(ship);
  ship.pose();
  renderer.setSize(SIZE, SIZE);
  renderer.render(scene, close);
  const px = new Uint8Array(SIZE * SIZE * 4), out = { light: [], left: 1e3, right: -1e3, low: 1e3, high: -1e3, x: 0, y: 0, count: 0 };
  gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const v = px[4 * i] + px[4 * i + 1] + px[4 * i + 2], x = (i % SIZE) - 100, y = Math.floor(i / SIZE) - 100;
    out.light.push(v);
    if (v < 12) continue;
    out.count++; out.x += x; out.y += y;
    out.left = Math.min(out.left, x); out.right = Math.max(out.right, x); out.low = Math.min(out.low, y); out.high = Math.max(out.high, y);
  }
  out.x /= out.count; out.y /= out.count;
  ship.dispose();
  return out;
}
/** The mean light of picture \`p\` over the pixels \`where(x, y)\` picks. */
const mean = (p, where) => { let sum = 0, n = 0; p.light.forEach((v, i) => { if (where((i % SIZE) - 100, Math.floor(i / SIZE) - 100)) { sum += v; n++; } }); return sum / n; };
const FORE = [0, 0, -1], TOP = [0, 1, 0], RIGHT = [1, 0, 0], brief = ({ light, ...rest }) => rest;
const doors = (k, rig) => bank(k, rig, 'it', face([0, 0, 0], FORE, TOP), { L: 8, H: 6, D: 1.2 }); // facing right
const shut = alone(doors, TOP, FORE), wide = alone(doors, TOP, FORE, set('it', { open: 1 }));
const gun = (up) => (k, rig) => twinGun(k, rig, 'it', [0, 0, 0], 2, up);
const guns = [1, -1].map((up) => ({
  yaw: [0, -1.5].map((yaw) => brief(alone(gun(up), [0, up, 0], FORE, set('it', { yaw })))), pitch: [0, 0.8].map((pitch) => brief(alone(gun(up), RIGHT, TOP, set('it', { pitch })))),
}));
const lamps = (k, rig) => [0, 1].forEach((delay) => rig.act('it', { delay }, () => k.box([1, 1, 1], [0, 0, delay ? 4 : -4], { paint: 'lamp', both: false })));
const slab = (k) => k.box([2, 19, 19], [0, 0, 0], { both: false }), burn = { at: [10, 0, 0], out: [1, 0, 0], r: 30, long: 10 };
const sheet = alone(slab, RIGHT, TOP, undefined, burn), holed = alone(slab, RIGHT, TOP, (ship) => ship.hurt('it'), burn), ring = (a, b) => (x, y) => Math.hypot(x, y) >= a && Math.hypot(x, y) < b;
const changed = sheet.light.map((v, i) => (Math.abs(v - holed.light[i]) > 12 ? Math.hypot((i % SIZE) - 100, Math.floor(i / SIZE) - 100) : 0));
const small = {
  shut: brief(shut), wide: brief(wide), lids: mean(wide, (x, y) => x > shut.right + 3 && x < wide.right - 3 && Math.abs(y) < 25), guns,
  lamps: [0, 0.5, 1].map((heat) => { const p = alone(lamps, RIGHT, TOP, set('it', { heat })); return [mean(p, (x, y) => Math.abs(x - 40) < 3 && Math.abs(y) < 3), mean(p, (x, y) => Math.abs(x + 40) < 3 && Math.abs(y) < 3)]; }),
  wreck: brief(alone(gun(1), RIGHT, TOP, set('it', { gone: true }))), bare: brief(alone((k, rig) => k.drum([0, 0], [[-1.4, 3.1, 3.1, 'body'], [0.4, 2.76, 2.76, 'body']], { stand: [0, 0], seg: 16, both: false }), RIGHT, TOP)),
  sound: mean(sheet, ring(0, 15)), hole: [0, 0.2, 0.5, 0.9].map((share) => holed.light.filter((v, i) => ring(0, 24)((i % SIZE) - 100, Math.floor(i / SIZE) - 100)).sort((a, b) => a - b)[Math.floor(share * 1789)]), soot: [mean(sheet, ring(32, 38)), mean(holed, ring(32, 38))], reach: Math.max(...changed),
};
renderer.setSize(WIDE, TALL);
// The Ghost under its veil, from its right, four pixels a unit: how light its fore and its after half are, and its calls.
const veiled = [null, [-45], [8], [1e3], [1e3, 1]].map((at) => {
  const ship = createWarship(GHOST), scene = new THREE.Scene().add(ship.object, new THREE.AmbientLight(0xffffff, 3)), side = new THREE.OrthographicCamera(-35, 35, 15, -15, 1, 2000);
  side.position.set(600, 0, 0);
  side.lookAt(0, 0, 0);
  ship.flame.visible = false;
  ship.veil(...(at ?? [null]));
  ship.pose();
  renderer.info.reset();
  renderer.render(scene, side);
  const px = new Uint8Array(WIDE * TALL * 4), light = [0, 0];
  gl.readPixels(0, 0, WIDE, TALL, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (let i = 0; i < px.length; i += 4) light[(i / 4) % WIDE < WIDE / 2 ? 1 : 0] += px[i] + px[i + 1] + px[i + 2]; // its bow is to the right
  ship.dispose();
  return { light, calls: renderer.info.render.calls };
});
window.drawn = {
  small,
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
  programs, veiled, error: gl.getError(),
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

    const [bare, off, half, under, out] = drawn.veiled, hidden = JSON.stringify(drawn.veiled), near = (a, b) => Math.abs(a - b) < 0.03 * b;
    assert.ok(near(off.light[0], bare.light[0]) && near(off.light[1], bare.light[1]), `a veil that has not come yet changes nothing: ${hidden}`);
    assert.ok(half.light[0] < 0.6 * bare.light[0] && half.light[1] > 0.9 * bare.light[1], `it comes from the nose aft: ${hidden}`);
    for (const end of [0, 1]) assert.ok(under.light[end] < 0.35 * bare.light[end] && under.light[end] > 0, `under it only its edges show: ${hidden}`);
    assert.deepEqual([bare.calls, under.calls, out.calls, out.light], [1, 2, 0, [0, 0]], `and out, nothing: ${hidden}`);

    const { small } = drawn, told = JSON.stringify(small);
    assert.ok(small.wide.right > small.shut.right + 15 && small.wide.left > small.shut.left - 3, `its doors swing out of the ship, not into it: ${told}`);
    assert.ok(small.lids > 200, `and take the light on the side they turn to it: ${told}`);
    const [stood, hung] = small.guns; // the hung one is seen from under it, so its right is the picture's left
    assert.ok(stood.yaw[1].right > stood.yaw[0].right + 15 && hung.yaw[1].left < hung.yaw[0].left - 15, `a gun told to look right does, stood or hung: ${told}`);
    for (const { pitch: [level, raised] } of small.guns) assert.ok(raised.high > level.high + 12 && raised.low >= level.low, `and up: ${told}`);
    const [[dark], [first, second]] = small.lamps;
    assert.ok(dark < 150 && first > 450 && second < 250, `the lamps of a fitting half hot light in turn: ${told}`);
    assert.ok(small.wreck.high > small.bare.high + 12, `its wreck stands where it was: ${told}`);
    const [pit, , , rib] = small.hole;
    assert.ok(pit < 0.35 * small.sound && rib > 2 * pit, `a wound is a hole with the ship's frame across it: ${told}`);
    assert.ok(small.soot[1] < 0.85 * small.soot[0] && small.soot[1] > 0.4 * small.soot[0], `soot round it: ${told}`);
    assert.ok(small.reach > 36 && small.reach < 50, `and past that nothing: ${told}`);
  } finally { await browser.close(); }
});
