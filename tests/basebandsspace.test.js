// The bands of the attack on your base fought in space (src/sim/basespace.js), as tests/basebands*.test.js hold the one on the ground. By sector, not over both together: the base alone once won 21.8 of 24 at 8 and
// 16 at 12. 24 fights of a kind move 2 of 24 by chance alone (one standard deviation), and a kind is held here to 36 at each sector, 1.6: two of 24 are left on each side. The figures over 96: `basefight --kind space`.
// The average pilot over a full base flies 64 in all: it wins 97 in 100, and 24 fights held to 90 would fail one time in thirty by chance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHIPS } from '../src/sim/progress.js';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flownSample, flyBaseFight, share } from './basepilots.js';

const LATE = [8, 12], won = (r) => r.won, space = { kind: 'space' };
const flown = (name, hands, base, n, more = {}) => LATE.map((sector) => [sector, flownSample(`${name} ${sector}`, hands, base, [sector], n, { ...space, ...more })]);
const assault = flown('alone', 'away', BASES.full, 36), siege = flown('siege alone', 'away', BASES.full, 36, { size: 'siege' });
const full = flown('full', 'average', BASES.full, 32), usual = flown('usual', 'average', usualAt, 12), weak = flown('weak', 'weak', usualAt, 24);

// The owner: "if all is bought, then we need to make it win 18-20 fights without me" (of 24), and a siege 10 to 14.
for (const [sector, all] of assault) test(`in space, everything built and the pilot not firing wins 18 to 20 assaults of 24 at sector ${sector}`, () => { atLeast(all(), won, 0.67); atMost(all(), won, 0.92); });
for (const [sector, all] of siege) test(`…and 10 to 14 sieges of 24 at sector ${sector}`, () => { atLeast(all(), won, 0.33); atMost(all(), won, 0.67); });

test('in space, an average pilot over a full base wins and destroys 40% of the force himself', () => {
  const all = full.flatMap(([, f]) => f());
  atLeast(all, won, 0.9);
  atLeast(all, (r) => r.yours, 0.4);
});

test('in space, an average pilot over the usual base wins 80 in 100', () => { for (const [, all] of usual) atLeast(all(), won, 0.8); });

test('in space, a weak pilot over the usual base loses at most one thing more than skipping it does', () => {
  for (const [, f] of weak) {
    const all = f();
    atLeast(all, won, 0.7);
    atMost(all, (r) => r.broken.length, share(all, (r) => r.skipped) + 1);
  }
});

test('in space it is a fight of two forces: four to six raiders up on average, none for a tenth of it at most, a heavy one most of the time', () => {
  for (const [, f] of [...full, ...assault]) {
    const all = f(), sum = (k) => all.reduce((n, r) => n + r.up[k], 0), per = (k) => sum(k) / sum('of');
    assert.ok(per('all') >= 4 && per('all') <= 6 && per('none') <= 0.1 && per('heavy') >= 0.7, `${per('all').toFixed(2)} up, none ${per('none').toFixed(2)}, a heavy one ${per('heavy').toFixed(2)}`);
  }
});

// (Six fights a hull: over 24 each wins 17 or more, and three lost one of the eleven all of its own by chance.)
test('in space, a good pilot wins in 70 of 100 stock ships over the usual base, and two of six in every one of them, each first gun twice', () => {
  const guns = ['pulse', 'scatter', 'rail'], hulls = Object.keys(SHIPS);
  const all = hulls.flatMap((hull, i) => Array.from({ length: 6 }, (_, k) => ({ hull, ...flyBaseFight({ ...space, hands: 'good', sector: 8, seed: 101 + 6 * i + k, hull, gun: guns[k % 3], level: 1, base: usualAt(8) }) })));
  atLeast(all, won, 0.7);
  for (const hull of hulls) atLeast(all.filter((r) => r.hull === hull), won, 0.33);
});
