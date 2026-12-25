import test from 'node:test';
import assert from 'node:assert/strict';
import { flicker } from '../scripts/studio/flicker.js';

/** `flicker` of a picture of one part. */
const whole = (light, rate) => flicker(light.map((v) => [v]), rate);

test('a film that holds steady or only brightens has no flashes', () => {
  assert.deepEqual(whole(Array(60).fill(20), 30), { brightest: 20, jump: 0, flashes: 0 });
  assert.equal(whole(Array.from({ length: 60 }, (_, i) => i), 30).flashes, 0);
});

test('a rise and a fall of 10 is one flash, counted within a second', () => {
  const strobe = (every, frames) => Array.from({ length: frames }, (_, i) => (i % every < every / 2 ? 10 : 40));
  assert.equal(whole(strobe(6, 60), 30).flashes, 5);
  assert.equal(whole(strobe(6, 60), 30).jump, 30);
  assert.equal(whole(strobe(60, 120), 30).flashes, 0);
});

test('a flash that climbs and falls slowly still counts, and a flutter under 10 does not', () => {
  assert.equal(whole([10, 14, 18, 22, 18, 14, 10, 14, 18, 22, 18, 14, 10], 30).flashes, 2);
  assert.equal(whole([20, 28, 20, 28, 20, 28], 30).flashes, 0);
});

test('a strobe counts wherever it starts from, and in one part of the picture', () => {
  const strobe = Array.from({ length: 60 }, (_, i) => (i % 2 ? 10 : 20));
  assert.equal(whole([15, ...strobe], 30).flashes, whole(strobe, 30).flashes);
  assert.ok(whole([20, ...Array.from({ length: 60 }, (_, i) => (i % 2 ? 22 : 12))], 30).flashes > 3);
  assert.ok(flicker(strobe.map((v) => [5, 5, 5, v]), 30).flashes > 3);
});
