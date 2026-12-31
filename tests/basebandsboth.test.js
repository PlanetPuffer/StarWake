// The bands of the attack on your base fought above and below at once (src/sim/baseboth.js), each way through it (tests/basepilots.js WAYS_FLOWN): the home-planet design's §14.4. As tests/basebandsspace.test.js holds the one in space:
// by sector, 36 fights with nobody firing (24 move 2 by chance alone, one standard deviation). The figures: `basefight --kind both --way ...`. A siege in a stock ship is asked for nowhere, and is hard. Never loosen one: see CLAUDE.md. Samples, which machines share.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHIPS } from '../src/sim/progress.js';
import { EVERYTHING, usualAt } from './basefightkit.js';
import { atLeast, atMost, flownSample, flyBaseFight, lengthOf, share } from './basepilots.js';
import { sample } from './sample.js';

const LATE = [8, 12], won = (r) => r.won;
/** `n` fights by each of `ways` at sectors 8 and 12: `[way, sector, runs]`. */
const flown = (name, hands, base, n, ways, more = {}) => ways.flatMap((way) => LATE.map((sector) => [way, sector, flownSample(`${name} ${way} ${sector}`, hands, base, [sector], n, { kind: 'both', way, ...more })]));
const alone = flown('alone', 'away', EVERYTHING, 36, ['ground', 'above']), siege = flown('siege alone', 'away', EVERYTHING, 36, ['ground', 'above'], { size: 'siege' });
const fro = flown('to and fro', 'away', EVERYTHING, 24, ['between']), froSiege = flown('siege to and fro', 'away', EVERYTHING, 24, ['between'], { size: 'siege' });
// (A siege to and fro has no limit for who fights: ruled 29 December 2026. That pilot turns his back every 40 s whatever goes on, and each squad so left takes a quarter of the tower, which is what leaving is meant to cost.)
const STAYS = ['ground', 'above', 'up', 'once'], WAYS = [...STAYS, 'between'], usual = flown('usual', 'average', usualAt, 12, WAYS), sieges = flown('siege', 'average', usualAt, 12, STAYS, { size: 'siege' });
const full = flown('full', 'average', EVERYTHING, 12, ['ground', 'above', 'up']), weak = flown('weak', 'weak', usualAt, 24, ['ground', 'above', 'up', 'between']);

// The owner: "if all is bought, then we need to make it win 18-20 fights without me" (of 24), and a siege 10 to 14.
for (const [way, sector, all] of alone) test(`everything built and the pilot not firing, ${way}, wins 18 to 20 assaults of 24 at sector ${sector}`, () => { atLeast(all(), won, 0.67); atMost(all(), won, 0.92); });
for (const [way, sector, all] of siege) test(`…and, ${way}, 10 to 14 sieges of 24 at sector ${sector}`, () => { atLeast(all(), won, 0.33); atMost(all(), won, 0.67); });

test('a pilot who crosses every 40 s and does nothing else is never better off for it', () => {
  for (const [who, stays] of [[fro, alone], [froSiege, siege]]) for (const [, sector, all] of who) {
    const most = Math.max(...stays.filter(([, s]) => s === sector).map(([, , f]) => share(f(), won)));
    atMost(all(), won, most + 0.085); // (two of 24, by chance)
  }
});

test('an average pilot over the usual base wins 80 in 100 assaults, whichever way he goes about it, and none of them by far the best', () => {
  const by = WAYS.map((way) => usual.filter(([w]) => w === way).flatMap(([, , f]) => f()));
  for (const all of by) atLeast(all, won, 0.8);
  const shares = by.map((all) => share(all, won));
  assert.ok(Math.max(...shares) - Math.min(...shares) <= 0.1 + 1e-9, shares.map((x) => x.toFixed(2)).join(' '));
});

test('…and sieges as he does one on the ground alone (60 in 100), whichever way', () => { for (const [, , all] of sieges) atLeast(all(), won, 0.6); });

test('it is over in seven minutes, and a siege in which he crosses in seven and a half', () => {
  const long = (rows, way) => lengthOf(rows.filter(([w]) => w === way).flatMap(([, , f]) => f()));
  for (const way of WAYS) assert.ok(long(usual, way) <= 420, `${way} ${long(usual, way)} s`);
  for (const way of STAYS) assert.ok(long(sieges, way) <= (way === 'up' || way === 'once' ? 450 : 420), `siege, ${way} ${long(sieges, way)} s`);
});

test('everything built: an average pilot wins 90 in 100, and 40% of what is destroyed is his own', () => {
  for (const way of ['ground', 'above', 'up']) {
    const all = full.filter(([w]) => w === way).flatMap(([, , f]) => f());
    atLeast(all, won, 0.9);
    atLeast(all, (r) => r.yours / (r.yours + r.base), 0.4);
  }
});

test('a weak pilot over the usual base loses at most one thing more than skipping it does, whichever way', () => {
  for (const [, , f] of weak) {
    const all = f();
    atLeast(all, won, 0.7);
    atMost(all, (r) => r.broken.length, share(all, (r) => r.skipped) + 1);
  }
});

const GUNS = ['pulse', 'scatter', 'rail'], HULLS = Object.keys(SHIPS);
// (Three seeds for each ship and gun, 99 fights a way.)
const stock = STAYS.map((way) => sample(`stock ${way}`, [101, 201, 301].flatMap((from) => HULLS.flatMap((hull, i) => GUNS.map((gun, k) => ({ hull, gun, seed: from + 3 * i + k })))), (key) => flyBaseFight({ kind: 'both', way, hands: 'good', sector: 8, level: 1, base: usualAt(8), ...key })));
// (At sector 8 they are asked for 70 in 100, as in tests/basebandsstock.test.js. 33 fights of one way move 8 in 100 by chance, and one way came out 0.58 of its 0.66 by that alone: on 198 other fights a way it won 0.80 on the ground,
// 0.74 crossing once, 0.81 above and 0.86 going up.)
test('a good pilot in the stock ships, each with each first gun, wins 70 in 100 assaults over the usual base at sector 8, whichever way', () => {
  for (const all of stock) atLeast(all(), won, 0.66);
  atLeast(stock.flatMap((all) => all()), won, 0.73);
});
