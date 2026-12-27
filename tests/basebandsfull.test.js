// The rest of tests/basebands.test.js, beside it so that no file takes long: everything built.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASES, allOf, usualAt } from './basefightkit.js';
import { atLeast, atMost, flown, flownSample, share } from './basepilots.js';

const batteries = flownSample('batteries', 'away', allOf('battery'), [8, 12], 12);

// Until 26 December 2026 the base's share was held to 52% at most too. The owner then asked that everything built hold by itself most of the time (see
// basebandsweak.test.js), so it may do more of a fight than its pilot.
test('everything built: an average pilot wins (90 in 100) and destroys much of the force himself (40%), and the base does its part (30 in the design, a little less here for chance)', () => {
  const all = flown('average', BASES.full, [8, 12], 10);
  atLeast(all, (r) => r.won, 0.9);
  atLeast(all, (r) => r.yours, 0.4);
  atLeast(all.filter((r) => r.won), (r) => r.base, 0.22);
});

test('each step of the base is worth its price to an average pilot at 12: the free guns alone win him far fewer fights than the usual base, and everything built loses fewer things', () => {
  const [start, usual, full] = [BASES.start, usualAt, BASES.full].map((base) => flown('average', base, [12], 8)), won = (all) => share(all, (r) => r.won);
  assert.ok(won(start) <= won(usual) - 0.2 && won(usual) <= won(full) + 0.05, `won ${[start, usual, full].map(won)}`);
  assert.ok(share(usual, (r) => r.broken.length) > share(full, (r) => r.broken.length), 'and fewer things broken');
});

test('one gun is not the answer to everything: a flak gun on every spot, all else built and nobody firing, holds one time in four at most (the mixed base about half)', () => {
  atMost(flown('away', allOf('flak'), [8, 12], 6), (r) => r.won, 0.25);
});

// Since any gun may stand on any spot (27 December 2026) they won every fight: batteries clear the sky, and the wall's field guns the ground.
test('nor are missile batteries on every spot, field guns on the wall: they hold alone no oftener than the mixed base is to (20 times in 24)', () => {
  atMost(batteries(), (r) => r.won, 20 / 24);
});
