// The rest of tests/basebands.test.js, beside it so that no file takes long: everything built, the base's own ships with it, and what one more gun is worth.
// Its fights are samples, which machines share: many of them, as chance is wide in a few (24 fights of one base came out two or three wins apart by their seeds alone).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BARE, BASES, EVERYTHING, allOf, withLoad, withMore } from './basefightkit.js';
import { atLeast, atMost, flownSample, share } from './basepilots.js';

const won = (r) => r.won, LATE = [8, 12];
const alone = flownSample('alone', 'away', EVERYTHING, LATE, 24), guns = flownSample('alone without a Garage', 'away', BASES.full, LATE, 24), without = flownSample('alone without ships', 'away', withLoad(BARE, 'light'), LATE, 24), weak = flownSample('weak', 'weak', EVERYTHING, LATE, 6), batteries = flownSample('batteries', 'away', allOf('battery'), LATE, 24);
const none = flownSample('no more guns', 'average', BASES.walled, [12], 48), more = [['fieldgun', 3], ['beamtower', 2]].map(([id, n]) => [id, flownSample(id, 'average', withMore(BASES.walled, id, n), [12], 48)]);

// The owner, 26 December 2026, of everything built: "if all is bought, then we need to make it win 18-20 fights without me. There is a reason for the
// upgrades we are spending so much on, right?" (of 24). Till then everything built had to be lost by who sat out (9 in 10) and to destroy 55% of the force at most.
// 18 to 20 of 24 is 0.75 to 0.83. Over 48 fights chance alone moves a base by 1.4 fights of 24 (one standard deviation): two of 24 are left on each side.
test('everything built, its ships and the Garage too, holds alone 18 to 20 times in 24, at sectors 8 and 12, more than without its ships', () => {
  const all = alone();
  atLeast(all, won, 0.67);
  atMost(all, won, 0.92);
  assert.ok(share(all, won) > share(without(), won));
});

// The owner, 27 December 2026, of a siege met by everything built alone, held 10 to 14 times of 24: "Keep that for now". Two of 24 are left on each side for chance.
const [raid, siege] = ['raid', 'siege'].map((size) => flownSample(`${size} alone`, 'away', EVERYTHING, LATE, 24, { size }));
test('everything built and nobody firing holds a raid 23 times of 24, and a siege 10 to 14 times', () => {
  atLeast(raid(), won, 0.92);
  atLeast(siege(), won, 0.33);
  atMost(siege(), won, 0.67);
});

// Since any gun may stand on any spot (27 December 2026) they won every fight: batteries clear the sky, and the wall's field guns the ground. Over 96 fights at each sector they now
// win fewer than the mixed base; over the same 48 of each, one and a half of 24 are left for chance.
test('one gun is no better than a good mix: missile batteries on every spot, field guns on the wall, hold alone no oftener than the mixed base', () => {
  const [mixed, one] = [guns(), batteries()].map((all) => share(all, won));
  assert.ok(one <= mixed + 1.5 / 24, `batteries ${one.toFixed(2)}, the mixed base ${mixed.toFixed(2)}`);
});

// Till 27 December 2026 it was held to one time in four. Against attacks in waves it holds a third of them (45% at sector 8, 22 at 12: 672 fights), and the owner then
// let it be 40% ("Yes to both of cairns limits"). Of 384 fights chance alone puts such a base over that less than once in 200 samples; of 96 it was once in 11.
const flak = flownSample('all flak', 'away', allOf('flak'), LATE, 192);
test('one gun is not the answer to everything: a flak gun on every spot, all else built and nobody firing, holds alone two times in five at most (the mixed base 18 to 20 of 24)', () => {
  atMost(flak(), won, 0.4);
});

test('a weak pilot with everything built wins, and still destroys a good part of the force himself (a fifth)', () => {
  atLeast(weak(), won, 0.9);
  atLeast(weak(), (r) => r.yours, 0.2);
});

// Over 48 fights each: of 12, chance alone moves the tower's mean by an eighth, more than a gun is asked for here.
test('no gun makes a base worse: field guns and beam towers beside the free two, behind a whole wall, leave an average pilot at 12 more of his tower, and no fewer fights won', () => {
  const tower = share(none(), (r) => r.tower), wins = share(none(), won);
  for (const [id, fights] of more) {
    const all = fights();
    assert.ok(share(all, (r) => r.tower) > tower + 0.05, `${id}: tower ${tower.toFixed(2)}, then ${share(all, (r) => r.tower).toFixed(2)}`);
    assert.ok(share(all, won) >= wins, `${id}: won ${wins.toFixed(2)}, then ${share(all, won).toFixed(2)}`);
  }
});
