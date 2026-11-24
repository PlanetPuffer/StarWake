// The distress call: an allied freighter drops out of warp under raid at the start of a wave, and you keep it alive
// until it jumps. This module is pure: it plans the call from the sector seed's own stream, holds the freighter's
// numbers, and turns a picture of the fight into the freighter's controls. The world builds, flies and hurts it.
import { Vector3 } from 'three';
import { CONSUMABLE_IDS } from './arsenal.js';
import { QUARRY_ROLES, avoidance, steerToward } from './ai.js';
import { FLIGHT_DEFAULTS } from './flight.js';
import { planWave, roleMix, waveCount } from './run.js';
import { bountyFor } from './twists.js';

export const DISTRESS_FROM = 2;       // a space sector may have a distress call from this sector…
export const DISTRESS_ODDS = 1 / 4;   // …with these odds
/** A raid is this big, counted as a wave is (a gunboat for two). */
export const RAID_SIZE = Object.freeze([2, 4]);
export const FREIGHTER_OFF = 350;     // the freighter drops out of warp this far off your side…
export const RAID_BEHIND = 150;       // …its raid this far behind it, on its tail
export const JUMP_TIME = 40;          // it jumps clear this long after it arrives
export const FREIGHTER_HULL = 500;    // its hull, grown with the sector as a wingman's is (see wing.js wingGrowth)…
export const FREIGHTER_SHIELD = 100;  // …its shield…
export const FREIGHTER_REGEN = 10;    // …recharging at this a second…
export const FREIGHTER_REGEN_DELAY = 4; // …this long after the last hit
export const FREIGHTER_SPEED = 25;    // its top speed: slow, and it never boosts
/** Its flight: slow to turn, slow to speed up, its boost no faster than its cruise. */
export const FREIGHTER_FLIGHT = Object.freeze({
  ...FLIGHT_DEFAULTS, maxSpeed: FREIGHTER_SPEED, minSpeed: 5, accel: 8, boostSpeed: FREIGHTER_SPEED,
  pitchRate: 0.35, yawRate: 0.35, rollRate: 0.6, alignRate: 1,
});
const RESCUE_SHARE = 0.5; // a saved freighter pays this share of a bounty
const AVOID_WEIGHT = 1.5;

/** The credits a freighter saved in sector `n` pays: half a bounty, 50 + 50 × the sector. */
export const rescueFor = (n) => bountyFor(n) * RESCUE_SHARE;

/**
 * `mix` (a sector's role odds, see run.js roleMix) over the roles that take a quarry alone, their odds renormalised,
 * so every raider can go for the freighter; darts when it holds none.
 */
export function raidMix(mix) {
  const kept = mix.filter(([role]) => QUARRY_ROLES.includes(role));
  const total = kept.reduce((n, [, p]) => n + p, 0);
  return total > 0 ? kept.map(([role, p]) => [role, p / total]) : [['dart', 1]];
}

/**
 * Sector `sector`'s distress call in `environment`, from its own stream `rng` (the sector seed's `distress` fork), or
 * null for none: none in a `planet` sector or before DISTRESS_FROM, else one with DISTRESS_ODDS. It is the call (see
 * planCall) and `wave`, the wave it opens: never the first.
 */
export function planDistress(rng, sector, environment, { planet = false } = {}) {
  if (planet || sector < DISTRESS_FROM || !rng.chance(DISTRESS_ODDS)) return null;
  return { wave: rng.int(1, waveCount(sector) - 1), ...planCall(rng, sector, environment) };
}

/**
 * A distress call in sector `sector` in `environment` from `rng`: `{ side, look, raid, supply }`, the side of you the
 * freighter comes out on (1 right, −1 left), the seed of its design and livery, its raid (a wave's groups from
 * raidMix of the sector's mix, RAID_SIZE big, each with the `look` it spawns in) and the consumable it gives when
 * saved (any of the list evenly).
 */
export function planCall(rng, sector, environment) {
  const side = rng.chance(0.5) ? 1 : -1;
  const look = rng.int(0, 0xffffffff);
  const raid = planWave(rng, raidMix(roleMix(sector, environment)), rng.int(...RAID_SIZE)).map((g) => ({ ...g, look: rng.int(0, 0xffffffff) }));
  return { side, look, raid, supply: rng.pick(CONSUMABLE_IDS) };
}

const _desired = new Vector3();
const _avoid = new Vector3();

/**
 * The freighter `f`'s controls: along its `course` (set as it arrives, away from the fight), round the rocks and
 * bodies ahead, at full throttle. It never boosts and has no guns.
 */
export function freighterControls(f, sim) {
  _desired.copy(f.course).addScaledVector(avoidance(f, sim, _avoid), AVOID_WEIGHT);
  if (_desired.lengthSq() < 1e-12) _desired.copy(f.course);
  return { ...steerToward(f.flight, _desired.normalize()), throttle: 1, boost: false, fire: false };
}
