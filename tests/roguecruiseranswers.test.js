// The rogues' cruiser leads whoever it fires at along the turn they are in, so no steady flying is out of its way; changing how
// they fly once a warning shows is. Of every attack alone, at least two such answers (two and three together: roguecruisertogether.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asks, BOTH } from './answerkit.js';

const ALONE = { charge: BOTH, lamps: BOTH, lightning: BOTH, great: BOTH, volley: BOTH, rockets: BOTH, thorns: BOTH, spit: BOTH };
const none = asks('alone', ALONE, { left: 0.9, opens: true }, 10, BOTH);

test('every attack it has has two answers named here', () => {
  assert.deepEqual([...new Set(none().map(([key]) => key))].sort(), Object.keys(ALONE).sort());
});
