// Which oceans have a diving warship, and that nothing else of any planet is changed by it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIVER } from '../src/gen/diverplan.js';
import { LOOP, hasDiver, onLoop, planLoop } from '../src/gen/diverloop.js';
import { createSim } from '../src/sim/world.js';

const world = (seed, over = {}, sector = {}) => createSim({ seed, surface: { biome: 'ocean' }, sector: { number: 8, curve: 8, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0, ...sector }, ...over });
const SEEDS = Array.from({ length: 80 }, (_, i) => i + 1);

test('one ocean in two has one, from sector 5; no other ground does, nor an ocean the Bloom holds', () => {
  const found = SEEDS.filter((seed) => world(seed).diver);
  assert.ok(found.length >= 0.38 * SEEDS.length && found.length <= 0.62 * SEEDS.length, `${found.length} of ${SEEDS.length}`);
  for (const biome of ['rocky', 'forest', 'ice', 'desert', 'lava', 'city', 'alien']) assert.ok(SEEDS.every((s) => !hasDiver(s, 8, biome)), biome);
  assert.ok(SEEDS.every((s) => !hasDiver(s, 4, 'ocean')));
  assert.equal(world(found[0]).walker, null);
  for (const seed of found.slice(0, 5)) assert.equal(world(seed, {}, { territory: { kind: 'rival', sides: ['bloom'] } }).diver, null);
});

test('its loop: deep water under all of it, 100 off any island, 450 off every target, 600 to 1200 from where you arrive, never bent tightly', () => {
  let seen = 0;
  for (const seed of SEEDS) {
    const { diver, terrain, enemies } = world(seed);
    if (!diver) continue;
    seen++;
    const at = {}, targets = enemies.filter((e) => e.required).map((e) => e.flight.position);
    let near = Infinity, last = null, turned = 0;
    for (let k = 0; k <= 180; k++) {
      const { x, z, yaw, pace } = onLoop(diver.beat, (k / 180) * 2 * Math.PI, at), c = Math.cos(yaw), s = Math.sin(yaw);
      near = Math.min(near, Math.hypot(x, z));
      for (let d = -DIVER.long / 2; d <= DIVER.long / 2; d += DIVER.long / 8) assert.ok(terrain.heightAt(x + s * d, z + c * d) < -DIVER.sink - DIVER.keel, `${seed}: its hull on the bottom`);
      for (let a = 0; a < 6.2; a += 0.4) assert.ok(terrain.heightAt(x + Math.cos(a) * (LOOP.off - 12), z + Math.sin(a) * (LOOP.off - 12)) < 0, `${seed}: land too near`);
      for (const t of targets) assert.ok(Math.hypot(x - t.x, z - t.z) > 440, `${seed}: a target too near`);
      if (last) turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw))) / ((pace * 2 * Math.PI) / 180));
      last = { yaw };
    }
    assert.ok(near >= 595 && near <= 1200, `${seed}: ${near}`);
    assert.ok(turned < 1 / 100, `${seed}: it turns within ${1 / turned}`);
  }
  assert.ok(seen > 20);
});

test('drawn after everything else: a planet with one is the same planet without it, but for the big props on its way, and a warden, which keeps off it', () => {
  let seen = 0;
  for (const seed of SEEDS.slice(0, 24)) {
    const sim = world(seed);
    if (!sim.diver) continue;
    seen++;
    const other = createSim({ seed, surface: { biome: 'ocean' }, sector: { number: 8, curve: 4, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0 } });
    assert.equal(other.diver, null);
    assert.equal(planLoop(sim.terrain, seed, { start: { x: 0, z: 0 }, targets: [], clear: [] }) !== null, true);
    const places = (s) => s.enemies.filter((e) => e.required).length;
    assert.ok(places(sim) > 0);
    // The same draws, whoever asks: what is placed for it is its own.
    const plain = world(seed, { surface: { biome: 'ocean', walker: 'siege' } }); // (an ocean has no beat for a walker, so this one has neither)
    assert.equal(plain.diver, null);
    const flat = (s) => s.enemies.filter((e) => e.role !== 'warden' && !sim.diver.has(e) && !String(e.role).startsWith('diver')).map((e) => [e.role, ...e.flight.position.toArray()]);
    assert.deepEqual(flat(sim), flat(plain));
  }
  assert.ok(seen > 5);
});
