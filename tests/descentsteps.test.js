// What is beyond a planet's air is made in steps under its clouds (see main.js crossOver), so that no frame is held up:
// the sim and the ground it stands on give the frame back again and again, and come out as they do made at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSim, simSteps } from '../src/sim/world.js';

// Enough of a 2D canvas for the cloud and glow textures (see surfaceview.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { buildSurfaceWorld } = await import('../src/render/surface.js');
const { readyGasWorks } = await import('../src/render/gasgiant/works.js');
const { readyRelic } = await import('../src/render/relics.js');

const CHUNK_POINTS = 33 * 33; // of a chunk's ground (see tests/surfaceview.test.js)
const IDLE = { aimDir: new THREE.Vector3(0, 0, -1), aimUp: new THREE.Vector3(0, 1, 0), throttle: 0, fire: false };
const ground = (biome) => ({ seed: 5, surface: { biome }, sector: { number: 7, boss: 'carrier', hull: null, score: 0, slot: 0, planet: true, stage: 'surface' } });

/** What `steps` come to, and how often they gave the frame back; `each` is called every time. */
function taken(steps, each = () => {}) {
  for (let n = 0; ; n++) {
    const { done, value } = steps.next();
    if (done) return { value, n };
    each();
  }
}

test('a ground\'s sim is made in steps, its plans and its props apart, and is the one made at once', () => {
  let sited = 0;
  for (const biome of ['ice', 'desert', 'lava', 'city', 'gas']) {
    const { value: sim, n } = taken(simSteps(ground(biome))), whole = createSim(ground(biome));
    assert.ok(n >= (biome === 'gas' ? 5 : 20), `${biome}: ${n} steps`);
    assert.deepEqual(sim.props, whole.props, biome);
    assert.deepEqual(sim.sites, whole.sites, biome);
    assert.deepEqual(sim.player.flight.position, whole.player.flight.position, biome);
    sited += sim.sites?.length ?? 0;
    for (const s of [sim, whole]) for (let i = 0; i < 60; i++) s.step(1 / 60, IDLE);
    assert.deepEqual(sim.enemies.map((e) => [e.role, e.flight.position.toArray()]), whole.enemies.map((e) => [e.role, e.flight.position.toArray()]), biome);
  }
  assert.ok(sited > 0, 'no ground had a site to compare');
});

test('the ground in view is built a chunk a step, and is all there at the end', () => {
  for (const biome of ['ice', 'forest', 'city']) {
    const root = new THREE.Group(), chunks = () => root.children.filter((m) => m.isMesh && m.geometry.index && m.geometry.attributes.position.count === CHUNK_POINTS).length;
    let last = 0;
    const { value: world } = taken(buildSurfaceWorld(createSim(ground(biome)), root, new THREE.Scene(), () => () => {}), () => {
      assert.ok(chunks() <= last + 1, `${biome}: ${chunks() - last} chunks in one step`);
      last = chunks();
    });
    assert.ok(last > 20, `${biome}: ${last} chunks`);
    assert.ok(world.whole, biome);
  }
});

test('the great shapes of a gas giant\'s works and of a city\'s relic are made in steps, and kept', () => {
  const gas = createSim(ground('gas')), works = () => taken(readyGasWorks(gas.terrain.plan.seed, gas.afloat)).n;
  assert.ok(works() > 20, 'in steps');
  assert.equal(works(), 0, 'kept: none is made again');
  const { relic } = createSim(ground('city')).landmark, first = taken(readyRelic(relic)).n;
  assert.ok(first > relic.pieces.length, 'in steps');
  assert.equal(taken(readyRelic(relic)).n, relic.pieces.length, 'kept');
});
