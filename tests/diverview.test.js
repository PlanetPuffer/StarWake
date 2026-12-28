// The diving warship in the picture (src/render/diverview.js): stood where the sim has it, its warnings on it, and its end drawn as it happens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Scene, Vector3 } from 'three';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { DIVER } = await import('../src/gen/diverplan.js');
const { FLANKS } = await import('../src/gen/divers/hull.js');
const { DIVERS } = await import('../src/gen/divers/index.js');
const { hasDiver } = await import('../src/gen/diverloop.js');
const { RAIDER_ROLES, buildersFor } = await import('../src/gen/shipkit/raiders.js');
const { get, peek, pending, raiderSpec, use } = await import('../src/render/kitbuild.js');
const { createActors } = await import('../src/render/actors.js');
const { createDiverView, diverShapes, wantDiver } = await import('../src/render/diverview.js');
const { diverLines } = await import('../src/render/shadowcasters.js');
const { ATTACKS } = await import('../src/sim/diverattacks.js');
const { SINKS } = await import('../src/sim/diverfight.js');
const { beside, emptySea, strike, until } = await import('./diverkit.js');
const { DT, controls } = await import('./simkit.js');

setFlagsFromString('--expose_gc');
const gc = runInNewContext('gc');
const SUN = new Vector3(300, 800, 200), eye = new Vector3();

/** The picture of `sim`, drawn as the game does: `step()` a step and its frame. */
function shown(sim) {
  const scene = new Scene(), actors = createActors(sim, scene), view = createDiverView(sim, scene, SUN, actors.effects);
  const draw = (dt = DT) => { eye.copy(sim.diver.body.flight.position).add(new Vector3(120, 90, 160)); view.sync(dt, sim.time, 'high', eye); };
  const step = () => { sim.step(DT, controls(sim)); actors.sync(DT, 1, sim.time); draw(); };
  /** …with you held at `at()`. */
  const held = (at) => { const p = sim.player; p.flight.position.copy(at()); p.flight.velocity.set(0, 0, 0); p.dmg.hull = p.dmg.hullMax; step(); };
  draw(0);
  return { scene, actors, view, draw, step, held };
}
const placed = (sim, view) => view.ship.object.position.distanceTo(sim.diver.body.flight.position);

test('it is drawn where the sim has it, its guns as they are laid, the water about it by what it does', () => {
  const sim = emptySea(), at = beside(sim, 330, Math.PI / 2, 90), { view, held } = shown(sim), { sea, columns } = view.water, seen = {};
  for (let t = 0; t < 34; t += DT) {
    if (sim.diver.stage === 'guns' && sim.diver.mode === 'work') strike(sim, sim.diver.core, 1);
    held(at);
    assert.ok(placed(sim, view) < 0.01);
    const { fittings: fit } = view.ship, { lit } = sim.diver.attacks;
    DIVER.houses.forEach((g, i) => assert.equal(fit[g.name].yaw, sim.diver.aim[i].yaw));
    if (sim.diver.depth === 1) { seen.down = true; assert.ok(sea.depth === 1 && sea.pour < 0.01 && view.ship.fires.length === 0); }
    if (sea.boil > 0.4 && sim.diver.depth === 1) seen.boil = true; // before it stirs
    if (sim.diver.stage !== 'under') assert.ok(sea.boil < 1);
    if (sea.pour === 1 && sim.diver.depth < 0.1) seen.pour = true;
    if (sea.ring > 0.8) { seen.rings = true; assert.ok(sim.diver.under && lit.missiles > 0); }
    if (columns.some((c) => c.mesh.visible && c.t > 0)) seen.swell = true;
    if (columns.some((c) => c.mesh.visible && c.u.uTall.value > ATTACKS.spout.tall)) seen.column = true;
    if (fit.lids.open > 0.95 && fit.core.heat > 0.6) seen.vents = true;
    if (lit.steam > 0.5 && fit.lids.open < 0.97) seen.shake = true;
    if (sim.diver.attacks.steam && sea.blast > 0.5) seen.blast = true;
    if (lit.shells > 0.9 && fit.fore.heat > 0.4) seen.lamps = true;
    if (fit['door-1'].open > 0.9 && fit['door-1'].heat > 0.9) seen.doors = true;
  }
  assert.deepEqual(Object.keys(seen).sort(), ['blast', 'boil', 'column', 'doors', 'down', 'lamps', 'pour', 'rings', 'shake', 'swell', 'vents']);
  view.dispose();
});

test('a gun house shot out is a burning wreck on it, and its hull opens as its core is worn down', () => {
  const sim = emptySea(), at = beside(sim, 330), { view, held, step } = shown(sim);
  until(sim, () => sim.diver.stage === 'guns' && !sim.diver.under, at);
  strike(sim, sim.diver.houses[0], 1);
  held(at); held(at); held(at);
  strike(sim, sim.diver.houses[0], 1e5);
  while (sim.diver.houses[0].alive) held(at);
  assert.ok(view.ship.fittings.fore.gone && !view.ship.fittings.aft.gone && view.ship.fires.length > 0);
  const before = view.ship.fires.length;
  sim.diver.core.dmg.hull = sim.diver.core.dmg.hullMax * 0.4;
  step();
  assert.equal(view.ship.fires.length, before + 2);
  view.dispose();
});

test('sunk by your own shot, its back breaks and both halves go under, and oil and foam are left', () => {
  const sim = emptySea(), at = beside(sim, 330), { scene, view, held, step } = shown(sim), halves = () => scene.children.filter((o) => / piece$/.test(o.name));
  until(sim, () => sim.diver.stage === 'guns' && !sim.diver.under, at);
  strike(sim, sim.diver.houses[0], 1);
  until(sim, () => sim.diver.open, at);
  strike(sim, sim.diver.core, 1e5);
  while (sim.diver.core.alive) held(at); // drawn through the shot that does it
  assert.equal(sim.diver.mode, 'dead');
  assert.equal(halves().length, 0);
  const began = sim.time;
  while (sim.time < began + 3) step();
  assert.equal(halves().length, 2);
  const [bow, stern] = halves(), ahead = (o) => new Vector3(0, 0, -1).applyQuaternion(o.quaternion).y;
  assert.ok(ahead(bow) > 0.1 && ahead(stern) < -0.1, 'both ends go up'); // (the stern's own way ahead points down)
  while (sim.time < began + SINKS.lasts + 1) step();
  assert.ok(!bow.visible && !stern.visible && !view.ship.object.visible && view.water.sea.oil === 1);
  scene.updateMatrixWorld(true); // where it was put away nothing of it stood out of the sea, its masts neither
  for (const [half, top] of [[bow, DIVER.masts[0]], [bow, [0, 5, -117]], [stern, [0, 31, 114]]]) { const y = half.children[0].localToWorld(new Vector3(...top).divideScalar(10)).y - sim.diver.water; assert.ok(y < 0, `${top}: ${y}`); }
  view.dispose();
  assert.equal(halves().length, 0);
});

test('its dark shape under the water breaks with its back, and is gone before its halves are', () => {
  const sim = emptySea(), at = beside(sim, 330), { view, held, step } = shown(sim), { sea } = view.water;
  until(sim, () => sim.diver.stage === 'guns' && !sim.diver.under, at);
  strike(sim, sim.diver.houses[0], 1);
  until(sim, () => sim.diver.open, at);
  strike(sim, sim.diver.core, 1e5);
  while (sim.diver.core.alive) held(at);
  assert.equal(sea.broke, 0);
  let was = 0;
  while (sim.time < sim.diver.sunkAt + SINKS.lasts - 2) { step(); assert.ok(sea.broke >= was); was = sea.broke; }
  assert.equal(was, 1);
  view.dispose();
});

test('its shape is built a slice at a time before it is shown, so that no frame waits for it', () => {
  let slices = 0;
  for (const _ of diverShapes('compact')) slices++; // (no other test here draws the Compact's)
  assert.ok(slices > 10, `${slices} slices`);
  assert.ok(peek({ warship: DIVERS.compact }, true) && peek({ warship: DIVERS.compact.far }, true));
  assert.equal(diverShapes('compact').next().done, true);
});

test('it is done building with so many other ships in use that none more is kept', () => {
  const inUse = [];
  for (const role of RAIDER_ROLES) for (const side of buildersFor(role)) for (const fine of [false, true]) if (inUse.length < 66) { const ship = get(raiderSpec(role, side), fine); use(ship); inUse.push(ship); }
  assert.equal(inUse.length, 66);
  let slices = 0;
  for (const _ of diverShapes('hegemony')) if (++slices > 2000) break;
  assert.ok(slices < 2000, 'it never ended');
  for (const ship of inUse) use(ship, -1);
});

test('over an ocean that may have one its shape is asked for in the space above it, and over none is', () => {
  const space = (type, seed) => ({ seed, curve: 9, raiders: 'hegemony', plan: { planets: [{ type }], descent: 0 } });
  const lot = Array.from({ length: 20 }, (_, i) => i).find((seed) => hasDiver(seed, 9, 'ocean')), was = pending();
  wantDiver(space('rocky', lot));
  wantDiver({ ...space('ocean', lot), raiders: 'bloom' });
  wantDiver({ seed: 1, plan: null });
  assert.equal(pending(), was);
  wantDiver(space('ocean', lot));
  assert.equal(pending(), was + 2);
});

test('drawn each frame it makes next to no garbage', () => {
  const sim = emptySea(), at = beside(sim, 330, Math.PI / 2, 90), { view, draw } = shown(sim);
  until(sim, () => sim.diver.stage === 'open', at);
  strike(sim, sim.diver.core, 1);
  until(sim, () => sim.diver.attacks.spouts.length > 0, at);
  const far = eye.clone();
  for (let i = 0; i < 2000; i++) draw();
  for (let i = 0; i < 6000; i++) view.sync(DT, sim.time, 'high', far); // until it is compiled at its best: some 930 bytes then, 1,600 before
  let each = Infinity;
  for (let k = 0; k < 12 && each >= 1500; k++) {
    for (let i = 0; i < 300; i++) view.sync(DT, sim.time, 'high', far);
    gc();
    const was = process.memoryUsage().heapUsed;
    for (let i = 0; i < 200; i++) view.sync(DT, sim.time, 'high', far);
    each = Math.min(each, (process.memoryUsage().heapUsed - was) / 200);
  }
  assert.ok(each < 1500, `${Math.round(each)} bytes a frame`);
  view.dispose();
});

test('the water runs down its flanks clear of its plates, and its shadow lies along it', () => {
  for (const rows of FLANKS) for (const row of rows) for (const [x, , z] of row) assert.ok(Math.abs(x) < 1.9 && Math.abs(z) < 11);
  const sim = emptySea(), out = new Float32Array(16), n = diverLines(sim.diver, out), p = sim.diver.body.flight.position;
  assert.equal(n, 2);
  assert.ok(Math.abs(Math.hypot(out[3] - out[0], out[5] - out[2]) - 208) < 1e-3);
  const bow = new Vector3(0, 0, -104).applyQuaternion(sim.diver.body.flight.quaternion).add(p);
  assert.ok(Math.hypot(out[0] - bow.x, out[2] - bow.z) < 2);
});
