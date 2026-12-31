// The Bloom's soldiers over your base, heard as a crowd (src/audio/packear.js): one low hum by how many are near, from where they are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { HUM, createPackEar } from '../src/audio/packear.js';

const bells = (n, x, alive = true) => Array.from({ length: n }, (_, i) => ({ ship: { alive, flight: { position: new Vector3(x + 5 * i, 0, 0) } } }));
/** What is heard over `seconds` with `packs` on the ground, the pilot at the middle. */
function heardOver(seconds, packs, more = {}) {
  const calls = [], ear = createPackEar({ packHum: (n, at) => calls.push([n, at]) }, (pos) => pos.clone());
  const sim = { time: 0, player: { alive: true, flight: { position: new Vector3() } }, baseFight: { packs: packs.map((b) => ({ bells: b })), over: null }, ...more };
  for (; sim.time < seconds; sim.time += 1 / 60) ear(sim);
  return calls;
}

test('soldiers near hum, one hum however many packs, begun again as the last goes out, fuller the more there are', () => {
  const few = heardOver(3 * HUM.every - 0.1, [bells(4, 100)]), many = heardOver(HUM.every - 0.1, [bells(12, 100), bells(12, -100)]);
  assert.equal(few.length, 3);
  assert.equal(many.length, 1);
  assert.ok(few[0][0] > 0 && many[0][0] > few[0][0] && many[0][0] <= 1);
});

test('it comes from the middle of those that are near; those far off, dead, or of no attack are not heard', () => {
  const [[, at]] = heardOver(0.1, [bells(3, 100), bells(3, HUM.near + 50)]);
  assert.ok(Math.abs(at.x - 105) < 1e-6);
  assert.deepEqual(heardOver(5, [bells(6, HUM.near + 50)]), []);
  assert.deepEqual(heardOver(5, [bells(6, 100, false)]), []);
  assert.deepEqual(heardOver(5, [], { baseFight: null }), []);
  assert.deepEqual(heardOver(5, [bells(6, 100)], { baseFight: { packs: undefined } }), []);
});
