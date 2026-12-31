// The rest of tests/basebands.test.js, beside it so that no file takes long: everything built.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASES, EVERYTHING, usualAt } from './basefightkit.js';
import { atLeast, flownSample, share } from './basepilots.js';

// Until 26 December 2026 the base's share was held to 52% at most too. The owner then asked that everything built hold by itself most of the time (see
// basebandsweak.test.js), so it may do more of a fight than its pilot.
// His share of one fight is anything from a twentieth to three quarters, so that it is asked of 192 (by chance alone some 0.015 off; 48 are 0.03 off).
const pilots = flownSample('full', 'average', EVERYTHING, [8, 12], 96);
test('everything built: an average pilot wins (90 in 100) and destroys much of the force himself (40%), and the base does its part (30 in the design, a little less here for chance)', () => {
  const all = pilots();
  atLeast(all, (r) => r.won, 0.9);
  atLeast(all, (r) => r.yours, 0.4);
  atLeast(all.filter((r) => r.won), (r) => r.base, 0.22);
});

const steps = [['start', BASES.start], ['usual', usualAt], ['everything', EVERYTHING]].map(([name, base]) => flownSample(name, 'average', base, [12], 8));
test('each step of the base is worth its price to an average pilot at 12: the free guns alone win him far fewer fights than the usual base, and everything built loses fewer things', () => {
  const [start, usual, full] = steps.map((all) => all()), won = (all) => share(all, (r) => r.won);
  assert.ok(won(start) <= won(usual) - 0.2 && won(usual) <= won(full) + 0.05, `won ${[start, usual, full].map(won)}`);
  assert.ok(share(usual, (r) => r.broken.length) > share(full, (r) => r.broken.length), 'and fewer things broken');
});
