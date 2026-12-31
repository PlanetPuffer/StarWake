// The bands of the Bloom's attack on your base fought above and below at once (src/sim/podsboth.js), each way through it: a navy's own there (tests/basebandsboth.test.js, basebandssatboth.test.js), asked of it. None is loosened for it: see CLAUDE.md.
// Samples, which machines share. The figures: `basefight --by bloom --kind both --way ...`.
import { test } from 'node:test';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flownSample, share } from './basepilots.js';

const LATE = [8, 12], won = (r) => r.won, sat = { ...BASES.full, sat: { level: 4 } };
/** `n` fights by each of `ways` at each sector: `[way, sector, runs]`. */
const flown = (name, hands, base, n, ways, { sectors = LATE, ...more } = {}) => ways.flatMap((way) => sectors.map((sector) => [way, sector, flownSample(`${name} ${way} ${sector}`, hands, base, [sector], n, { by: 'bloom', kind: 'both', way, ...more })]));
const STAYS = ['ground', 'above'], WAYS = ['ground', 'above', 'up', 'once', 'between'];
const alone = flown('alone', 'away', BASES.full, 36, STAYS), siege = flown('siege alone', 'away', BASES.full, 36, STAYS, { size: 'siege' }), withSat = flown('satellite alone', 'away', sat, 36, STAYS), satSiege = flown('satellite siege alone', 'away', sat, 36, STAYS, { size: 'siege' });
const usual = flown('usual', 'average', usualAt, 12, WAYS), sieges = flown('siege', 'average', usualAt, 12, WAYS.slice(0, 4), { size: 'siege' }), full = flown('full', 'average', BASES.full, 12, WAYS.slice(0, 3));
const weak = flown('weak', 'weak', usualAt, 24, ['ground', 'above', 'up', 'between'], { sectors: [5, 8, 12] }), shipward = flown('at the ship', 'shipward', usualAt, 12, ['above']);

for (const [way, sector, f] of alone) test(`everything built and the pilot not firing, ${way}, wins 18 to 20 of its assaults of 24 at sector ${sector}`, () => { atLeast(f(), won, 0.67); atMost(f(), won, 0.92); });
for (const [way, sector, f] of withSat) test(`…20 to 22 with a satellite at IV, ${way}, at sector ${sector}`, () => { atLeast(f(), won, 0.75); atMost(f(), won, 0.99); });
for (const [what, rows] of [['', siege], [' with the satellite', satSiege]]) for (const [way, sector, f] of rows) test(`…and, ${way}, 10 to 14 of its sieges of 24${what} at sector ${sector}`, () => { atLeast(f(), won, 0.33); atMost(f(), won, 0.67); });

const byWay = (rows, way) => rows.filter(([w]) => w === way).flatMap(([, , f]) => f());
test('an average pilot over the usual base wins 80 in 100 assaults, whichever way he goes about it', () => { for (const way of WAYS) atLeast(byWay(usual, way), won, 0.8); });
test('…and 60 in 100 sieges, whichever way', () => { for (const [, , f] of sieges) atLeast(f(), won, 0.6); });
test('everything built: an average pilot wins 90 in 100, and 40% of what is destroyed is his own', () => {
  for (const way of WAYS.slice(0, 3)) { const all = byWay(full, way); atLeast(all, won, 0.9); atLeast(all, (r) => r.yours / (r.yours + r.base), 0.4); }
});
test('a weak pilot over the usual base wins 70 in 100 and loses at most one thing more than skipping it does, whichever way', () => {
  for (const [, , f] of weak) { atLeast(f(), won, 0.7); atMost(f(), (r) => r.broken.length, share(f(), (r) => r.skipped) + 1); }
});
test('who shoots at nothing but its great ship loses 9 in 10', () => { atMost(byWay(shipward, 'above'), won, 0.1); });
