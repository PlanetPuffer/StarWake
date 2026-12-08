// Rival flights (docs/superpowers/specs/2026-12-08-rival-flights-design.md, §2 and §3): where the enemy's named pilots
// fly against you. A sector the war reaches (an aligned pilot at war, the space waves of a sector, never a surface, an
// objective, a capital raid or a fleet battle: those plan no waves here) may bring a flight of the rival roster, at
// flightChance of the sector, and the first such sector from ELITE_FROM brings one whatever the chance while a rival
// with a score to settle has not been met this run, once a run. A flight of one joins an ordinary group of their side
// in the middle wave (or the nearest wave that has one), at its head: the group keeps every ship it had, so the wave
// around a rival never shrinks (the owner's "it should be a hard round"). Every draw is on the sector's own `flight`
// fork, two numbers whether or not a flight comes, so a sector's flight is the same on a retry and no other draw shifts.
import { ELITE_FROM } from './run.js';

/** The chance a sector has a flight: FLIGHT_CHANCE.base in sector 1, `step` more each sector after, up to `max` (sector 13). */
export const FLIGHT_CHANCE = Object.freeze({ base: 1 / 15, step: 0.02, max: 0.3 });
export const flightChance = (s) => Math.min(FLIGHT_CHANCE.max, FLIGHT_CHANCE.base + FLIGHT_CHANCE.step * (s - 1));

/** A group a rival may join (§3): of their side, flying plain or led by a lone elite; never an elite wave's, an ace's, a raid's or a fusion's. */
const joinable = (side) => (g) => g.side === side && !g.elite && !g.ace && !g.raid && !g.host;

/**
 * Sector `s`'s flight, from `rng` (the sector's `flight` fork), on `waves` (planWaves's, with sides) with `pilots`
 * (run.js sectorOptions': `cast`, the rival roster's pilots the run may meet; `due`, the ids of those with a score to
 * settle not met yet this run; `forced`, whether the run's forced flight has flown). Null with no cast, or when no wave
 * holds a group of the cast's side (the sector is not one a flight may come to: nothing is drawn). Else `{ waves,
 * flight }`: `flight` null or `{ pilots: [pilot], forced }` (`forced`: it came of a score to settle, not the chance),
 * and `waves` a new plan with the flight's pilots on the group they join (its `flight`); the plan passed is unchanged.
 * A pilot with a score to settle is picked first; among them, or among the cast with none, evenly.
 */
export function drawFlight(rng, s, waves, { cast, due, forced: flown }) {
  if (cast.length === 0) return null;
  const side = cast[0].side, mid = Math.floor(waves.length / 2);
  const order = waves.map((_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
  const w = order.find((i) => waves[i].some(joinable(side)));
  if (w === undefined) return null;
  const roll = rng.next(), at = rng.next();
  const scored = cast.filter((p) => due.includes(p.id));
  const forced = !flown && s >= ELITE_FROM && scored.length > 0;
  if (!forced && roll >= flightChance(s)) return { waves, flight: null };
  const pool = scored.length > 0 ? scored : cast;
  const pilot = pool[Math.floor(at * pool.length)];
  const out = waves.map((groups) => groups.map((g) => ({ ...g })));
  out[w].find(joinable(side)).flight = [pilot];
  return { waves: out, flight: { pilots: [pilot], forced } };
}
