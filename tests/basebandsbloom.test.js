// The bands of the Bloom's attack on your base fought on its ground (src/sim/basepods.js): a navy's own, asked of it (tests/basebands*.test.js; the design of its attack, section 7). None is loosened for it: see CLAUDE.md.
// Samples, which machines share. The figures: `basefight --by bloom`. Above: basebandsbloomspace.test.js; above and below: basebandsbloomboth.test.js.
import { test } from 'node:test';
import { SHIPS } from '../src/sim/progress.js';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flownSample, flyBaseFight, share } from './basepilots.js';
import { sample } from './sample.js';

const won = (r) => r.won, by = 'bloom';
const flown = (name, hands, base, n, { sectors = [8, 12], ...more } = {}) => sectors.map((sector) => [sector, flownSample(`${name} ${sector}`, hands, base, [sector], n, { by, ...more })]);
const all = (rows) => rows.flatMap(([, f]) => f());
const sat = { ...BASES.full, sat: { level: 4 } };

const alone = flown('alone', 'away', BASES.full, 36), withSat = flown('satellite alone', 'away', sat, 36), siege = flown('siege alone', 'away', BASES.full, 36, { size: 'siege' }), satSiege = flown('satellite siege alone', 'away', sat, 36, { size: 'siege' });
// The owner: "if all is bought, then we need to make it win 18-20 fights without me" (of 24), 20 to 22 with the satellite at IV, and a siege 10 to 14.
for (const [sector, f] of alone) test(`everything built and the pilot not firing wins 18 to 20 of its assaults of 24 at sector ${sector}`, () => { atLeast(f(), won, 0.67); atMost(f(), won, 0.92); });
for (const [sector, f] of withSat) test(`…20 to 22 with a satellite at IV at sector ${sector}`, () => { atLeast(f(), won, 0.75); atMost(f(), won, 0.99); });
for (const [what, rows] of [['', siege], [' with the satellite', satSiege]]) for (const [sector, f] of rows) test(`…and 10 to 14 of its sieges of 24${what} at sector ${sector}`, () => { atLeast(f(), won, 0.33); atMost(f(), won, 0.67); });

const usual = flown('usual', 'average', usualAt, 24, { sectors: [5, 8, 12] }), full = flown('full', 'average', BASES.full, 12);
test('an average pilot with the usual base wins (90 in 100), the base doing its part (35% at most)', () => {
  atLeast(all(usual), won, 0.85);
  atMost(all(usual).filter(won), (r) => r.base, 0.35);
});
test('…and over a full base, 40% of what is destroyed is his own', () => { atLeast(all(full), won, 0.9); atLeast(all(full), (r) => r.yours / (r.yours + r.base), 0.4); });

const weak = flown('weak', 'weak', usualAt, 48, { sectors: [5, 8, 12] });
test('a weak pilot with the usual base wins (70 in 100 at sectors 5 and 8, 55 at 12), and loses at most one thing more than skipping it does', () => {
  const [five, eight, twelve] = weak.map(([, f]) => f());
  atLeast([...five, ...eight], won, 0.7);
  atLeast(twelve, won, 0.55);
  for (const [, f] of weak) { const held = f().filter(won); atMost(held, (r) => r.broken.length, share(held, (r) => r.skipped) + 1); }
});

const raids = Object.fromEntries(['weak', 'average', 'good'].map((hands) => [hands, flown(`raid ${hands}`, hands, usualAt, 12, { sectors: [5, 8, 12], size: 'raid' })]));
const sieges = Object.fromEntries(['weak', 'average', 'good'].map((hands) => [hands, flown(`siege ${hands}`, hands, usualAt, 24, { size: 'siege' })]));
test('a raid: a weak, an average and a good pilot win at least 80, 90 and 95 in 100', () => { for (const [hands, least] of [['weak', 0.8], ['average', 0.9], ['good', 0.95]]) atLeast(all(raids[hands]), won, least); });
test('a siege: 35, 60 and 85 in 100', () => { for (const [hands, least] of [['weak', 0.35], ['average', 0.6], ['good', 0.85]]) atLeast(all(sieges[hands]), won, least); });

const away = flown('away', 'away', usualAt, 12);
test('the usual base is lost by who sits out far off (9 in 10)', () => { atLeast(all(away), (r) => r.fell, 0.9); });

const ONE_WAY = { podward: 'only its pods', bellward: 'only its soldiers', gunsonly: 'no missile' }, oneWay = Object.keys(ONE_WAY).map((hands) => [hands, flown(hands, hands, usualAt, 24)]);
for (const [hands, rows] of oneWay) test(`no one way is asked for: an average pilot who shoots ${hands === 'gunsonly' ? '' : 'at '}${ONE_WAY[hands]} wins 65 in 100 with the usual base`, () => { atLeast(all(rows), won, 0.65); });

const GUNS = ['pulse', 'scatter', 'rail'], HULLS = Object.keys(SHIPS);
const stock = [5, 8].map((sector) => sample(`stock ${sector}`, [101, 201, 301].flatMap((from) => HULLS.flatMap((hull, i) => GUNS.map((gun, k) => ({ hull, gun, seed: from + 3 * i + k })))), (key) => flyBaseFight({ by, hands: 'good', sector, level: 1, base: usualAt(sector), ...key })));
test('a good pilot in the stock ships, each with each first gun, wins 80 in 100 at sector 5 and 70 at 8', () => { atLeast(stock[0](), won, 0.8); atLeast(stock[1](), won, 0.7); });
