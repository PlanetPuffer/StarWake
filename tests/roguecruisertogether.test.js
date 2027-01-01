// Every two and three attacks the rogues' cruiser does together has at least two answers, as each alone has (roguecruiseranswers.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASIDE, asks, BOTH, ROUND } from './answerkit.js';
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
