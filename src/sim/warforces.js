// The two armies' squads in a battle on the ground, and the waves they come in (the ground war design, §3 and §3d): how many squads
// each has by its role and the sector, how they fall into waves, and which kinds come in which. When a wave sets out is waves.js;
// groundwar.js puts the squads on the ground and says what is left of them.
import { PLACES_OF, squadOf } from './vehicles.js';
import { createWaves } from './waves.js';

/** A squad's vehicles, a heavy one counted as two (vehicles.js PLACES_OF). */
export const SQUAD = 3;
/** Squads in all, theirs and yours, by the role you have, from sector 3, 5, 8 and 12 on. */
export const SQUADS = Object.freeze({
  attack: Object.freeze({ theirs: [6, 7, 8, 9], yours: [8, 8, 9, 10] }),
  push: Object.freeze({ theirs: [7, 8, 9, 10], yours: [7, 7, 8, 9] }),
  defend: Object.freeze({ theirs: [8, 9, 10, 11], yours: [6, 6, 7, 8] }),
});
const STAGES = [5, 8, 12];
/** So many squads, in waves: the first stands on the ground as it begins. */
const IN_WAVES = Object.freeze({ 6: [2, 2, 2], 7: [2, 2, 3], 8: [2, 3, 3], 9: [2, 3, 4], 10: [2, 2, 3, 3], 11: [2, 3, 3, 3] });
/** A wave ends with less than this share of it left or so long after it came, then there is a breath before the next; one squad of it sets out so long after the one before it (s). */
export const PACE = Object.freeze({ lasts: 75, breath: Object.freeze([15, 25]), share: 1 / 3, apart: 4 });
/** Where there was no ground for one it is tried again after so long (s). */
const NO_GROUND = 1.5;
/** The wave a kind first comes in, from 0: the first is tanks and flak tanks, the second has guns and rockets with them, the heavy ones come from the third. */
const COMES_IN = Object.freeze({ flaktank: 0, siegegun: 1, rack: 1, shield: 2, greatrockets: 2, arcgun: 2 });

/** How many squads a side has: `{ theirs, yours }`, each its waves. */
export function forcesOf(role, sector) {
  const stage = STAGES.filter((s) => sector >= s).length, { theirs, yours } = SQUADS[role];
  return { theirs: IN_WAVES[theirs[stage]], yours: IN_WAVES[yours[stage]] };
}

/**
 * One army's waves, `counts` squads in each. `thirds`: what may be a squad's third at this sector; `has(kind)`: whether it has one of that kind now, of which it has one at a time if it is heavy; `comesIn`: the wave each kind first comes in;
 * `send(kinds, w)`: a squad of these sets out, of wave `w`, and whether there was ground for it; `told(w)`: the breath before wave `w` begins.
 */
export function createForces(counts, { thirds, rng, pace: { apart, ...pace } = PACE, comesIn = COMES_IN, has, send, told }) {
  const sent = Object.fromEntries(thirds.map((kind) => [kind, 0])), owed = [], alike = [];
  let again = 0; // s till one that found no ground is tried again
  /** The third of the next squad of wave `w`: of those that come by then the one that has come least, the newest first. */
  function third(w) {
    let least = Infinity;
    alike.length = 0;
    for (const kind of thirds) {
      const from = comesIn[kind] ?? 0;
      if (from > w || (PLACES_OF[kind] && has(kind))) continue;
      const n = sent[kind] * 10 - from;
      if (n < least) [alike.length, least] = [0, n];
      if (n === least) alike.push(kind);
    }
    return rng.pick(alike);
  }
  const waves = createWaves(counts.map((n, w) => Array.from({ length: n }, (_, i) => ({ count: SQUAD, after: w > 0 ? i * apart : 0 }))), { first: 0, ...pace }, rng, { send: (_, w) => owed.push(w), told });
  /** Those that are due set out, as there is ground for them. */
  function goes() {
    while (owed.length) {
      const kind = third(owed[0]);
      if (!send(squadOf(0, [kind]), owed[0])) { again = NO_GROUND; return; }
      sent[kind]++;
      owed.shift();
    }
  }
  return {
    waves,
    /** How many squads are still to set out. */
    get left() { return waves.left / SQUAD + owed.length; },
    /** The first wave, all of it at once. */
    begin() { while (waves.wave === 0 && waves.next !== null) waves.step(0, Infinity, () => true); goes(); },
    /** A step of `dt`, with `standing` of its vehicles' places left and room for `room` more. */
    step(dt, standing, room) {
      const due = owed.length * SQUAD;
      waves.step(dt, standing + due, (count) => room >= due + count);
      again -= dt;
      if (again <= 0) goes();
    },
  };
}
