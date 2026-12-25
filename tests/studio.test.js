import test from 'node:test';
import assert from 'node:assert/strict';
import { flicker } from '../scripts/studio/flicker.js';

test('a film that holds steady or only brightens has no flashes', () => {
  assert.deepEqual(flicker(Array(60).fill(20), 30), { brightest: 20, jump: 0, flashes: 0 });
  assert.equal(flicker(Array.from({ length: 60 }, (_, i) => i), 30).flashes, 0);
});

test('a rise and a fall of 10 is one flash, counted within a second', () => {
  const strobe = (every, frames) => Array.from({ length: frames }, (_, i) => (i % every < every / 2 ? 10 : 40));
  assert.equal(flicker(strobe(6, 60), 30).flashes, 5);
  assert.equal(flicker(strobe(6, 60), 30).jump, 30);
  assert.equal(flicker(strobe(60, 120), 30).flashes, 0);
});

test('a flash that climbs and falls slowly still counts, and a flutter under 10 does not', () => {
  assert.equal(flicker([10, 14, 18, 22, 18, 14, 10, 14, 18, 22, 18, 14, 10], 30).flashes, 2);
  assert.equal(flicker([20, 28, 20, 28, 20, 28], 30).flashes, 0);
});
