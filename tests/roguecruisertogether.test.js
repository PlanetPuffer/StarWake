// Every two and three attacks the rogues' cruiser does together has at least two answers, as each alone has (roguecruiseranswers.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answered, ASIDE, asks, BOTH, FLIES, ROUND } from './answerkit.js';
import { sample } from './sample.js';
import { COMBOS } from '../src/sim/roguecruiserguns.js';

const TOGETHER = {
  'charge lightning': BOTH, 'lightning volley': BOTH, 'lamps thorns': BOTH, 'rockets spit': [ASIDE, ROUND],
  'volley thorns': BOTH, 'lightning spit': BOTH, 'great lamps': BOTH, 'lamps volley thorns': BOTH,
};
// The spit aims along a turn: whoever held one gets clear of it with the lightning less often than whoever flew straight,
// and the two pooled would hide how much less.
const APART = { 'lightning spit': { [ASIDE]: { straight: 0.85, turning: 0.6 } } };
const none = asks('together', TOGETHER, { left: 0.3 }, 12, [...BOTH, ROUND], APART);

test('all it does together has two answers named here', () => {
  assert.deepEqual([...new Set(none().map(([key]) => key))].filter((key) => key.includes(' ')).sort(), Object.keys(TOGETHER).sort());
  for (const { parts } of COMBOS) assert.ok(TOGETHER[parts.join(' ')], parts.join(' '));
});

/** The most one attack takes of a whole ship. */
const MOST = 1 / 3;
// At the harm of the sectors it comes to, in the two stages it has when it comes back, off whoever does nothing about it, in
// the ship a weak and an average hand has by then (a good hand's holds more). With every blob and thorn of those together as
// heavy as alone, these seeds gave 49 % for the lightning and the spit, 48 for the rockets and the spit, 45 for the three.
// With its lamps and its Bloom guns off it pairs the lightning with the rockets and with the great shot: 41 % and 37.
const taken = sample('the most one takes', [7, 9, 12].flatMap((sector) => [1, 3].flatMap((level) => Object.keys(FLIES).flatMap((flies) => [0.5, 0.3].flatMap((left) =>
  [9, 12, 36].map((seed) => ({ sector, level, flies, left, seed }))))))
  .concat([9, 12].flatMap((sector) => Object.keys(FLIES).flatMap((flies) => [3, 10].map((seed) => ({ sector, level: 1, flies, left: 0.3, seed, lost: ['gun 1', 'gun 3', 'gun 5', 'gun 6'] }))))), answered);
test('no attack, alone or with others, takes more than a third of a whole ship, at the harm of its own sectors', () => {
  const most = {};
  for (const [key, took] of taken().flat()) most[key] = Math.max(most[key] ?? 0, took);
  for (const key of ['lightning rockets', 'lightning great', ...Object.keys(TOGETHER), ...Object.keys(TOGETHER).flatMap((k) => k.split(' '))]) assert.ok(most[key] > 0, `${key} never landed`);
  assert.deepEqual(Object.entries(most).filter(([, took]) => took > MOST), []);
});
