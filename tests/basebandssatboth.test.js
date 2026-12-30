// The bands of the attack fought on the ground, and of the one above and below at once, over a base with everything built and your satellite at IV (src/sim/satellite.js): as tests/basebandssat.test.js has the one in space.
// 36 fights a cell. Never loosen one: see CLAUDE.md. Samples, which machines share.
import { test } from 'node:test';
import { EVERYTHING } from './basefightkit.js';
import { atLeast, atMost, flownSample } from './basepilots.js';

const won = (r) => r.won, base = { ...EVERYTHING, sat: { level: 4 } };
const PLACES = [['on the ground', { kind: 'ground' }], ['above and below, from the ground', { kind: 'both', way: 'ground' }], ['above and below, from above', { kind: 'both', way: 'above' }]];
const flown = (name, hands, n, more = {}) => PLACES.flatMap(([place, how]) => [8, 12].map((sector) => [place, sector, flownSample(`${name} ${place} ${sector}`, hands, base, [sector], n, { ...how, ...more })]));
const assault = flown('satellite alone', 'away', 36), siege = flown('satellite siege alone', 'away', 36, { size: 'siege' }), full = flown('satellite full', 'average', 12);

// The owner: "Let's do 20-22 for satellite" (of 24), and a siege stays 10 to 14.
for (const [place, sector, all] of assault) test(`${place}, everything built with a satellite at IV and the pilot not firing wins 20 to 22 assaults of 24 at sector ${sector}`, () => { atLeast(all(), won, 0.75); atMost(all(), won, 0.99); });
for (const [place, sector, all] of siege) test(`…and, ${place}, 10 to 14 sieges of 24 at sector ${sector}`, () => { atLeast(all(), won, 0.33); atMost(all(), won, 0.67); });

// The owner, 29 December 2026: from the ground of an attack above and below, his 40% is of what is destroyed, as in tests/basebandsboth.test.js (what flies above is out of his reach there); everywhere else it is of the whole force.
for (const [place, { kind, way }] of PLACES) {
  const ofDestroyed = kind === 'both' && way === 'ground';
  test(`${place}, an average pilot over a full base with a satellite still wins and destroys 40% of ${ofDestroyed ? 'what is destroyed' : 'the force'} himself`, () => {
    const all = full.filter(([p]) => p === place).flatMap(([, , f]) => f());
    atLeast(all, won, 0.9);
    atLeast(all, (r) => (ofDestroyed ? r.yours / (r.yours + r.base) : r.yours), 0.4);
  });
}
