// The bands of the Bloom's attack on your base fought in space (src/sim/basespace.js, src/sim/spacepods.js): a navy's own there (tests/basebandsspace.test.js, basebandssat.test.js), asked of it. None is loosened for it: see CLAUDE.md.
// Samples, which machines share. The figures: `basefight --by bloom --kind space`.
import { test } from 'node:test';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flownSample, share } from './basepilots.js';

const LATE = [8, 12], won = (r) => r.won, sat = { ...BASES.full, sat: { level: 4 } };
const flown = (name, hands, base, n, { sectors = LATE, ...more } = {}) => sectors.map((sector) => [sector, flownSample(`${name} ${sector}`, hands, base, [sector], n, { by: 'bloom', kind: 'space', ...more })]);
const alone = flown('alone', 'away', BASES.full, 36), siege = flown('siege alone', 'away', BASES.full, 36, { size: 'siege' }), withSat = flown('satellite alone', 'away', sat, 36), satSiege = flown('satellite siege alone', 'away', sat, 36, { size: 'siege' });
const full = flown('full', 'average', BASES.full, 12), usual = flown('usual', 'average', usualAt, 12), weak = flown('weak', 'weak', usualAt, 24, { sectors: [5, 8, 12] }), shipward = flown('at the ship', 'shipward', usualAt, 12), away = flown('away', 'away', usualAt, 12);

for (const [sector, f] of alone) test(`in space, everything built and the pilot not firing wins 18 to 20 of its assaults of 24 at sector ${sector}`, () => { atLeast(f(), won, 0.67); atMost(f(), won, 0.92); });
for (const [sector, f] of withSat) test(`…20 to 22 with a satellite at IV at sector ${sector}`, () => { atLeast(f(), won, 0.75); atMost(f(), won, 0.99); });
for (const [what, rows] of [['', siege], [' with the satellite', satSiege]]) for (const [sector, f] of rows) test(`…and 10 to 14 of its sieges of 24${what} at sector ${sector}`, () => { atLeast(f(), won, 0.33); atMost(f(), won, 0.67); });

test('in space, an average pilot over a full base wins and destroys 40% of the force himself', () => {
  const all = full.flatMap(([, f]) => f());
  atLeast(all, won, 0.9);
  atLeast(all, (r) => r.yours, 0.4);
});
test('in space, an average pilot over the usual base wins 80 in 100', () => { for (const [, f] of usual) atLeast(f(), won, 0.8); });
test('in space, a weak pilot over the usual base wins 70 in 100 and loses at most one thing more than skipping it does', () => {
  for (const [, f] of weak) { atLeast(f(), won, 0.7); atMost(f(), (r) => r.broken.length, share(f(), (r) => r.skipped) + 1); }
});
test('in space, the usual base is lost by who sits out (9 in 10), and by who shoots at nothing but its great ship', () => { for (const rows of [away, shipward]) atMost(rows.flatMap(([, f]) => f()), won, 0.1); });
