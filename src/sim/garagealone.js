// The Garage's vehicles in an attack on your base that nobody sees (baseattack.js, baseboth.js): what they stand for as guards, and what a squad they
// meet does to them, on the record of them that garagefight.js keeps (`{ quick, cars: [{ i, hull, had, shut, … }] }`). Pure.
import { HEAVY } from './base.js';
import { BAY, mendsBy } from './garagefight.js';

/** What a vehicle stands for by its level, as a gun does (baseattack.js guardOf); and a heavy one is worth two. */
const BY_LEVEL = Object.freeze([0, 1, 1.25, 1.5]), worth = (id) => (HEAVY.includes(id) ? 2 : 1);
/** Two of them are the worse for each squad they meet, each by so much of its hull (from, to), a light one or a heavy one, and of a whole squad. As many are lost so as in the fights that are flown (tests/garagealone.test.js). */
const WEARS = Object.freeze({ light: Object.freeze([0.1, 0.67]), heavy: Object.freeze([0.07, 0.49]) }), MET = 2;
/** …and this many times that for any other while a shield carrier is with them, whose wall of light takes some of it. */
const WALLED = 0.92;

/** What those of `line` (base.js garageLine) that `kept` has living stand for as guards; 0 with no record. */
export const vehiclesGuard = (line, kept) => kept?.cars.reduce((n, { i, hull, shut }) => n + (hull > 0 && !shut ? worth(line[i].id) * BY_LEVEL[line[i].level] : 0), 0) ?? 0;

/** Record `kept` of those of `line` is changed by a squad they meet, `load` of a whole one: one that is down to where it would go in is mended as the bay does it, if the Garage `stands`. */
export function meetSquad(kept, line, draw, load, stands) {
  for (let k = 0; k < MET; k++) {
    const up = kept.cars.filter((c) => c.hull > 0 && !c.shut);
    if (up.length === 0) return;
    const c = draw.pick(up.flatMap((o) => Array(worth(line[o.i].id)).fill(o))); // (a heavy one draws twice the fire)
    const takes = line[c.i].id !== 'shield' && up.some((o) => line[o.i].id === 'shield') ? WALLED : 1;
    c.hull = Math.max(0, c.hull - load * takes * draw.range(...WEARS[HEAVY.includes(line[c.i].id) ? 'heavy' : 'light']));
    if (c.hull === 0 || c.hull > BAY.home || !stands) continue;
    const how = mendsBy(kept.quick, c.had > 0, up.filter((o) => o !== c && o.had === 0).length);
    c.hull = how === 'quick' ? 1 : BAY.to;
    if (how === 'quick') { kept.quick--; c.had++; }
  }
}

/** Record `kept` (null: none) as it is after they have met `squads` of them, the last in part. */
export function afterSquads(kept, line, draw, squads, stands) {
  if (!kept) return null;
  const now = structuredClone(kept);
  for (let left = squads; left > 0; left--) meetSquad(now, line, draw, Math.min(1, left), stands);
  return now;
}
