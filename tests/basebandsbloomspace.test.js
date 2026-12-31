// The bands of the Bloom's attack on your base fought in space (src/sim/basespace.js, src/sim/spacepods.js): the owner's limits for a base with everything built and nobody firing, and no one way asked for, nor an easy one. None is loosened for it: see CLAUDE.md.
// Each a sample over sectors 8 and 12 together, few enough to fly on every landing; by sector, and what a navy's bands hold in the same code: the commands in the design of its attack (docs/superpowers/specs/2026-12-29-bloom-attack-design.md, section 7).
import { test } from 'node:test';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flownSample, share } from './basepilots.js';

const won = (r) => r.won, sat = { ...BASES.full, sat: { level: 4 } };
const flown = (name, hands, base, n, { sectors = [8, 12], ...more } = {}) => flownSample(name, hands, base, sectors, n, { comes: 'bloom', kind: 'space', ...more });
const alone = flown('alone', 'away', BASES.full, 18), withSat = flown('satellite alone', 'away', sat, 18), siege = flown('siege alone', 'away', BASES.full, 18, { size: 'siege' }), satSiege = flown('satellite siege alone', 'away', sat, 18, { size: 'siege' });
const lesser = [1, 2, 3].map((level) => flown(`satellite ${level} alone`, 'away', { ...BASES.full, sat: { level } }, 12));
const weak = flown('weak', 'weak', usualAt, 24, { sectors: [5] }), noMissile = flown('no missile', 'gunsonly', usualAt, 24, { sectors: [8] }), shipward = flown('at the ship', 'shipward', usualAt, 12, { sectors: [5, 8] }), away = flown('away', 'away', usualAt, 12, { sectors: [8] });

// The owner: "if all is bought, then we need to make it win 18-20 fights without me" (of 24), "Let's do 20-22 for satellite", and a siege 10 to 14.
test('in space, everything built and the pilot not firing wins 18 to 20 of its assaults of 24', () => { atLeast(alone(), won, 0.67); atMost(alone(), won, 0.92); });
test('…20 to 22 with a satellite at IV', () => { atLeast(withSat(), won, 0.75); atMost(withSat(), won, 0.99); });
test('…and one at I, II or III is never worse than none: the three together win what a base without one is to win at least', () => { atLeast(lesser.flatMap((f) => f()), won, 0.67); });
for (const [what, f] of [['', siege], [' with the satellite', satSiege]]) test(`…and 10 to 14 of its sieges of 24${what}`, () => { atLeast(f(), won, 0.33); atMost(f(), won, 0.67); });

test('in space, a weak pilot over the usual base wins 70 in 100 at sector 5 and loses at most one thing more than skipping it does', () => { atLeast(weak(), won, 0.7); atMost(weak(), (r) => r.broken.length, share(weak(), (r) => r.skipped) + 1); });
test('no weapon is asked for: an average pilot with a pulse gun and no missile wins 16 of 24 at sector 8', () => { atLeast(noMissile(), won, 16 / 24); });
test('…and the one great target is no easy way: who shoots at nothing but its ship from the moment it is there wins 16 of 24 at most', () => { atMost(shipward(), won, 16 / 24); });
test('the usual base is lost by who sits out (9 in 10)', () => { atMost(away(), won, 0.1); });
