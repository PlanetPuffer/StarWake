// The decoy's look: a small beacon in the ally colour, strobing, that fades out in its last moments.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECOY_FADE, decoyAlpha, decoyStrobe } from '../src/render/decoy.js';

test('the beacon is steady until its last moments, then fades out', () => {
  assert.equal(decoyAlpha(4), 1);
  assert.equal(decoyAlpha(DECOY_FADE), 1);
  assert.ok(Math.abs(decoyAlpha(DECOY_FADE / 2) - 0.5) < 1e-9);
  assert.equal(decoyAlpha(0), 0);
});

test('it strobes between a glow and a flash, twice a second', () => {
  const samples = Array.from({ length: 200 }, (_, i) => decoyStrobe(i / 200));
  assert.ok(Math.min(...samples) >= 0.3 && Math.max(...samples) <= 1);
  assert.ok(Math.max(...samples) > 0.95 && Math.min(...samples) < 0.45, 'it flashes');
  for (const t of [0.1, 0.33, 0.77]) assert.ok(Math.abs(decoyStrobe(t) - decoyStrobe(t + 0.5)) < 1e-9, 'twice a second');
});
