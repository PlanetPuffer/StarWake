// The warning of a hull nearly gone (src/audio/lowhull.js): once as it falls under a quarter in flight, and when it does not come.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLowHull } from '../src/audio/lowhull.js';

/** You, flown through `steps` of [hull, seconds, { alive, flying }]: when the warning came, seconds. */
function flown(steps, dmg = { hullMax: 100 }) {
  const heard = [], said = { t: 0 }, listen = createLowHull({ lowHull: () => heard.push(Math.round(said.t * 100) / 100) });
  for (const [hull, seconds, { alive = true, flying = true } = {}] of steps) {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) { listen({ alive, dmg: { ...dmg, hull } }, 1 / 60, flying); said.t += 1 / 60; }
  }
  return heard;
}

test('it comes once as the hull falls under a quarter, and not again while it stays low', () => {
  assert.deepEqual(flown([[100, 1], [26, 1]]), []);
  const [at, ...more] = flown([[100, 1], [24, 2], [15, 2], [5, 2]]);
  assert.ok(at > 1 && at < 1.2, `${at}`);
  assert.deepEqual(more, []);
});

test('a hull going up and down about the quarter says it once; mended over a third, it says it again', () => {
  assert.equal(flown([[100, 1], [24, 1], [30, 1], [24, 1], [33, 1], [10, 1]]).length, 1);
  assert.equal(flown([[100, 1], [24, 1], [34, 1], [24, 1]]).length, 2);
});

test('not as you die: the blow that takes the last of it, or the next right behind it, is no warning', () => {
  assert.deepEqual(flown([[100, 1], [0, 1, { alive: false }]]), []);
  assert.deepEqual(flown([[100, 1], [12, 0.05], [0, 1, { alive: false }]]), []);
});

test('not on the ground, in the hangar or in the tunnel, nor for a hull that came in so', () => {
  const ashore = { flying: false };
  assert.deepEqual(flown([[100, 1], [20, 2, ashore], [20, 2]]), []);
  assert.deepEqual(flown([[20, 2, ashore], [20, 2], [19, 2]]), []);
  assert.equal(flown([[100, 1], [20, 1], [80, 1, ashore], [20, 1]]).length, 2, 'mended there, it may come again');
});

test('the living flesh of a ship counts as its hull, as on the gauge', () => {
  assert.equal(flown([[20, 2]], { hullMax: 50, fleshMax: 50, flesh: 10 }).length, 0);
  assert.equal(flown([[20, 1], [10, 1]], { hullMax: 50, fleshMax: 50, flesh: 10 }).length, 1);
});
