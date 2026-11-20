import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createSim, EVENT_TYPES, LOW_POINTS } from '../src/sim/world.js';
import { DT, controls, run } from './simkit.js';

const EAST = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);

function surface(biome = 'ice', seed = 3) {
  const sim = createSim({ seed, surface: { biome } });
  sim.invincible = true;
  return sim;
}
/** Each step, hold the player `height` over the surface at (x, z) flying east at `share` of its top speed. */
const flyAt = (sim, x, z, height, share) => () => {
  const f = sim.player.flight;
  f.position.set(x, sim.terrain.surfaceAt(x, z) + height, z);
  f.quaternion.copy(EAST);
  f.velocity.set(share * sim.playerParams.maxSpeed, 0, 0);
  f.throttle = 1;
  return controls(sim);
};

test('flying under 40 over the surface at over 70% of top speed scores 20 × the combo each full second', () => {
  assert.equal(LOW_POINTS, 20);
  assert.ok(EVENT_TYPES.includes('lowFlight'));
  const sim = surface();
  const events = run(sim, 3.5, flyAt(sim, 0, 0, 25, 0.9));
  assert.equal(sim.score, 3 * LOW_POINTS);
  assert.deepEqual(events.filter((e) => e.type === 'lowFlight').map((e) => e.on), [true]);
  assert.equal(sim.low.on, true);
});

test('low flight pays at the combo and keeps the combo alive', () => {
  const sim = surface();
  sim.combo = 3;
  sim.comboTimer = 2;
  run(sim, 5.5, flyAt(sim, 0, 0, 25, 0.9));
  assert.equal(sim.score, 5 * 3 * LOW_POINTS);
  assert.equal(sim.combo, 3);
  assert.ok(sim.comboTimer > 0, 'the combo ran out');
});

test('slow, or high, earns nothing; climbing out ends it and loses the part second', () => {
  const slow = surface();
  run(slow, 3, flyAt(slow, 0, 0, 25, 0.5));
  const high = surface();
  run(high, 3, flyAt(high, 0, 0, 60, 0.9));
  assert.deepEqual([slow.score, high.score], [0, 0]);
  const sim = surface();
  run(sim, 1.5, flyAt(sim, 0, 0, 25, 0.9));
  const out = run(sim, 0.2, flyAt(sim, 0, 0, 80, 0.9));
  assert.deepEqual(out.filter((e) => e.type === 'lowFlight').map((e) => e.on), [false]);
  run(sim, 0.7, flyAt(sim, 0, 0, 25, 0.9));
  assert.equal(sim.score, LOW_POINTS, 'the half second before climbing out was carried over');
});

test('over the sea the height is over the water, not the sea floor', () => {
  const sim = surface('ocean', 1);
  let at = null;
  for (let x = -1800; x < 1800 && !at; x += 40) {
    const w = sim.terrain.liquidAt(x, 0);
    if (w && w.level - sim.terrain.heightAt(x, 0) > 80) at = x;
  }
  assert.ok(at !== null, 'no deep water');
  run(sim, 2.5, flyAt(sim, at, 0, 25, 0.9));
  assert.equal(sim.score, 2 * LOW_POINTS);
});

test('space has no low flight', () => {
  assert.equal(createSim({ seed: 1 }).low, null);
});
