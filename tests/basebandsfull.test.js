// The rest of tests/basebands.test.js, beside it so that no file takes long: everything built.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASES, allOf, usualAt } from './basefightkit.js';
import { atLeast, atMost, flownSample, share } from './basepilots.js';

// Until 26 December 2026 the base's share was held to 52% at most too. The owner then asked that everything built hold by itself most of the time (see
// basebandsweak.test.js), so it may do more of a fight than its pilot.
// His share of one fight is anything from a twentieth to three quarters, so that ten at each sector read 0.39 where 48 at each read 0.46: it is asked of 48, the limits as they were.
// (All that is long here is flown in samples, so that machines can share it: tests/sample.js.)
const pilots = flownSample('full', 'average', BASES.full, [8, 12], 48);
const steps = Object.entries({ start: BASES.start, usual: usualAt(12), whole: BASES.full }).map(([name, base]) => flownSample(name, 'average', base, [12], 8));
const flaks = flownSample('flak', 'away', allOf('flak'), [8, 12], 6);
test('everything built: an average pilot wins (90 in 100) and destroys much of the force himself (40%), and the base does its part (30 in the design, a little less here for chance)', () => {
  const all = pilots();
  atLeast(all, (r) => r.won, 0.9);
  atLeast(all, (r) => r.yours, 0.4);
  atLeast(all.filter((r) => r.won), (r) => r.base, 0.22);
});

test('each step of the base is worth its price to an average pilot at 12: the free guns alone win him far fewer fights than the usual base, and everything built loses fewer things', () => {
  const [start, usual, full] = steps.map((fly) => fly()), won = (all) => share(all, (r) => r.won);
  assert.ok(won(start) <= won(usual) - 0.2 && won(usual) <= won(full) + 0.05, `won ${[start, usual, full].map(won)}`);
  assert.ok(share(usual, (r) => r.broken.length) > share(full, (r) => r.broken.length), 'and fewer things broken');
});

test('one gun is not the answer to everything: a flak gun on every spot, all else built and nobody firing, holds one time in four at most (the mixed base 18 to 20 of 24; missile batteries: basebandsships.test.js)', () => {
  atMost(flaks(), (r) => r.won, 0.25);
});
