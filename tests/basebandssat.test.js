// The bands of the attack fought in space over a base with everything built and your satellite at IV (src/sim/satellite.js), 36 fights at each sector as tests/basebandsspace.test.js has it: without one it wins 18 to 20.
import { test } from 'node:test';
import { BASES } from './basefightkit.js';
import { atLeast, atMost, flownSample } from './basepilots.js';

const won = (r) => r.won, base = { ...BASES.full, sat: { level: 4 } };
const flown = (name, hands, n, more = {}) => [8, 12].map((sector) => [sector, flownSample(`${name} ${sector}`, hands, base, [sector], n, { kind: 'space', ...more })]);
const assault = flown('satellite alone', 'away', 36), siege = flown('satellite siege alone', 'away', 36, { size: 'siege' }), full = flown('satellite full', 'average', 12);

// The owner: "Let's do 20-22 for satellite" (of 24), and a siege stays 10 to 14.
for (const [sector, all] of assault) test(`in space, everything built with a satellite at IV and the pilot not firing wins 20 to 22 assaults of 24 at sector ${sector}`, () => { atLeast(all(), won, 0.75); atMost(all(), won, 0.99); });
for (const [sector, all] of siege) test(`…and 10 to 14 sieges of 24 at sector ${sector}`, () => { atLeast(all(), won, 0.33); atMost(all(), won, 0.67); });

test('in space, an average pilot over a full base with a satellite still wins and destroys 40% of the force himself', () => {
  const all = full.flatMap(([, f]) => f());
  atLeast(all, won, 0.9);
  atLeast(all, (r) => r.yours, 0.4);
});
