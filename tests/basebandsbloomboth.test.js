// The bands of the Bloom's attack on your base fought above and below at once (src/sim/podsboth.js), seen from below: the owner's limits for a base with everything built and nobody firing, asked of it as of a navy's (tests/basebandsboth.test.js). None is loosened for it: see CLAUDE.md.
// Each a sample over sectors 8 and 12 together, few enough to fly on every landing; by sector, and the pilots' own limits there: the commands in the design of its attack (docs/superpowers/specs/2026-12-29-bloom-attack-design.md, section 7).
import { test } from 'node:test';
import { BASES } from './basefightkit.js';
import { atLeast, atMost, flownSample } from './basepilots.js';

const won = (r) => r.won, sat = { ...BASES.full, sat: { level: 4 } };
const flown = (name, base, more = {}) => flownSample(name, 'away', base, [8, 12], 12, { comes: 'bloom', kind: 'both', way: 'ground', ...more });
const alone = flown('alone', BASES.full), withSat = flown('satellite alone', sat), siege = flown('siege alone', BASES.full, { size: 'siege' }), satSiege = flown('satellite siege alone', sat, { size: 'siege' });

test('above and below at once, everything built and the pilot not firing wins 18 to 20 of its assaults of 24', () => { atLeast(alone(), won, 0.67); atMost(alone(), won, 0.92); });
test('…20 to 22 with a satellite at IV', () => { atLeast(withSat(), won, 0.75); atMost(withSat(), won, 0.99); });
for (const [what, f] of [['', siege], [' with the satellite', satSiege]]) test(`…and 10 to 14 of its sieges of 24${what}`, () => { atLeast(f(), won, 0.33); atMost(f(), won, 0.67); });
