// Rival flights (docs/superpowers/specs/2026-12-08-rival-flights-design.md, §2 and §3): where the enemy's named pilots
// fly against you. A sector the war reaches (an aligned pilot at war, the space waves of a sector, never a surface, an
// objective, a capital raid or a fleet battle: those plan no waves here) may bring a flight of the rival roster, at
// flightChance of the sector, and the first such sector from ELITE_FROM brings one whatever the chance while a rival
// with a score to settle has not been met this run, once a run. It is 1 to MAX_FLIGHT strong by the sector
// (FLIGHT_SIZES), led by one sworn to you, else your nemesis, else a pilot with a score to settle, else the best (squad.js). It comes with an ordinary group of
// their side in the middle wave (or the nearest wave that has one): one alone at that group's head, two or more as a
// squad beside it (see the world's spawnFlight). The group keeps every ship it had, so the wave around a flight never
// shrinks (the owner's "it should be a hard round"). Every draw is on the sector's own `flight` fork, the same count
// whether or not a flight comes, so a sector's flight is the same on a retry and no other draw shifts.
import { isDestroyer } from './destroyer.js';
import { ELITE_FROM } from './run.js';
import { MAX_FLIGHT } from './sectormix.js';
import { leaderOf } from './squad.js';

/** The chance a sector has a flight: FLIGHT_CHANCE.base in sector 1, `step` more each sector after, up to `max` (sector 13). */
export const FLIGHT_CHANCE = Object.freeze({ base: 1 / 15, step: 0.02, max: 0.3 });
export const flightChance = (s) => Math.min(FLIGHT_CHANCE.max, FLIGHT_CHANCE.base + FLIGHT_CHANCE.step * (s - 1));

/** A flight's size by sector (§2): from sector `from`, the odds of 1, 2, 3, … ships. */
export const FLIGHT_SIZES = Object.freeze([
  { from: 1, odds: [1] },
  { from: 4, odds: [0.7, 0.3] },
  { from: 7, odds: [0.4, 0.4, 0.2] },
  { from: 10, odds: [0.25, 0.35, 0.25, 0.15] },
  { from: 15, odds: [0.15, 0.25, 0.25, 0.2, 0.15] },
].map((r) => Object.freeze({ from: r.from, odds: Object.freeze(r.odds) })));
/** The size of a flight in sector `s` drawn by `x` (0 to 1). */
export function flightSize(s, x) {
  const { odds } = FLIGHT_SIZES.findLast((r) => s >= r.from);
  let upTo = 0;
  const at = odds.findIndex((p) => x < (upTo += p));
  return at < 0 ? odds.length : at + 1;
}

/** A group a rival may join (§3): of their side, flying plain or led by a lone elite; never an elite wave's, an ace's, a raid's, a fusion's or a destroyer. */
const joinable = (side) => (g) => g.side === side && !g.elite && !g.ace && !g.raid && !g.host && !isDestroyer(g.role);

/**
 * Sector `s`'s flight, from `rng` (the sector's `flight` fork), on `waves` (planWaves's, with sides) with `pilots`
 * (run.js sectorOptions': `cast`, the rival roster's pilots the run may meet; `due`, the ids of those with a score to
 * settle not met yet this run; `forced`, whether the run's forced flight has flown). Null with no cast, or when no wave
 * holds a group of the cast's side (the sector is not one a flight may come to: nothing is drawn). Else `{ waves,
 * flight }`: `flight` null or `{ pilots, forced }` (`pilots` the leader first; `forced`: it came of a score to settle,
 * not the chance), and `waves` a new plan with the flight's pilots on the group they come with (its `flight`); the plan
 * passed is unchanged. Those with a score to settle are picked first, your nemesis (story.js) before them all; among
 * them, and then among the rest, evenly. A flight is as large as its draw, or the cast.
 */
export function drawFlight(rng, s, waves, { cast, due, forced: flown }) {
  if (cast.length === 0) return null;
  const side = cast[0].side, mid = Math.floor(waves.length / 2);
  const order = waves.map((_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
  const w = order.find((i) => waves[i].some(joinable(side)));
  if (w === undefined) return null;
  const roll = rng.next(), size = flightSize(s, rng.next()), picks = Array.from({ length: MAX_FLIGHT }, () => rng.next());
  const scored = cast.filter((p) => due.includes(p.id));
  const forced = !flown && s >= ELITE_FROM && scored.length > 0;
  if (!forced && roll >= flightChance(s)) return { waves, flight: null };
  const rest = cast.filter((p) => !scored.includes(p));
  const flight = picks.slice(0, Math.min(size, cast.length)).map((x) => {
    const pool = scored.length > 0 ? scored : rest, nemesis = scored.findIndex((p) => p.nemesis);
    return pool.splice(nemesis >= 0 ? nemesis : Math.floor(x * pool.length), 1)[0];
  });
  const owed = flight.filter((p) => due.includes(p.id));
  // One sworn to you or your nemesis leads, else one still owed a meeting (§2).
  const leader = leaderOf(owed.length > 0 && !flight.some((p) => p.nemesis || p.owes === 'you') ? owed : flight);
  flight.splice(flight.indexOf(leader), 1);
  flight.unshift(leader);
  const out = waves.map((groups) => groups.map((g) => ({ ...g })));
  out[w].find(joinable(side)).flight = flight;
  return { waves: out, flight: { pilots: [...flight], forced } };
}
