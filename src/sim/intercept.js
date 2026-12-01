// Intercept (the objective sectors design, "Intercept"): a courier of the side holding the space (the rogues' in open
// space) warps in with its escort at one edge of the sector, crosses it to a warp point at the far side and charges its
// jump there. You have until it jumps to destroy it. Won when it is destroyed; lost when it jumps, its escort staying to
// be destroyed. All or nothing. This module is pure: it plans the sector from its own stream and holds the clock's and
// the route's numbers; the courier's are its role's (ai.js ROLE_STATS.courier), the world flies it, its escort and its
// rearguard (see world.js), and the frame settles it (objectives.js).
import { planWaves } from './run.js';
import { objectiveSizing } from './objectives.js';
import { ROLE_STATS } from './ai.js';

/** The courier's route runs through the arena's middle, this long: from where it warps in to its warp point. */
export const ROUTE_LENGTH = 2400;
/**
 * You start this far off the middle of its route, on its left, facing where it warps in: it comes toward you, so even
 * the slowest ship meets its line well before it has crossed half of it (see tests/intercept.test.js).
 */
export const START_OFF = 450;
/**
 * The clock: the courier jumps this long (seconds) from the sector's first step, wherever it is. It reaches its warp
 * point a good while before (its route at its speed) and charges there, so the clock, not its flight, decides.
 */
export const INTERCEPT_TIME = 75;
/** Within this of its warp point the courier holds there, charging its jump (see ai.js courier). */
export const WARP_HOLD = ROLE_STATS.courier.hold;
/**
 * The attacks: one for each of the sector's waves, sized as its space's sizing says (see objectives.js
 * objectiveSizing). The first is the courier's escort, out with it as it warps in, its darts flying guard on it; the
 * rest are its rearguard, coming evenly from REAR_FIRST to REAR_LAST of the clock, REAR_BEHIND behind it on its line,
 * to cover it from a chaser. The last leaves time to catch it.
 */
export const REAR_FIRST = 15;
export const REAR_LAST = 0.6;
export const REAR_BEHIND = 300;

/**
 * An intercept sector `s` held by `territory`, of `mix` (`{ kind: 'intercept', wing }`), from its own stream `rng` (the
 * sector seed's `courier` fork): `{ heading, look, attacks }`. `heading` is the route's first try, an angle round the up
 * axis (the world turns it until the route is clear of the bodies' heat); `look`, the courier's design and livery seed;
 * `attacks`, each `{ at, from, groups }`: when it comes (seconds into the sector), whose it is (`escort` for the first,
 * else `rearguard`) and its groups, a wave of the sector's raiders with no field's creatures, no twist and no rogue
 * raid, its elites, kits and sides as a wave's (see planWaves), each drawn from a fork of its own; with a wing,
 * enlarged as a squadron's of that many (see sectormix.js waveScale), and more for each of the `veterans` of your
 * squadron flying it.
 */
export function planIntercept(rng, s, { territory, mix, veterans = 0 }) {
  const heading = rng.range(0, 2 * Math.PI);
  const look = rng.int(0, 0xffffffff);
  const waves = planWaves(rng.fork('attacks'), s, null, {
    territory, mix, weight: objectiveSizing(mix, territory).weight, veterans,
    eliteRng: rng.fork('elites'), kitRng: rng.fork('kits'), sideRng: rng.fork('sides'),
  });
  // A sector from MIX_FROM has three waves or more (run.js waveCount), so a rearguard of two or more.
  const step = (REAR_LAST * INTERCEPT_TIME - REAR_FIRST) / Math.max(1, waves.length - 2);
  const attacks = waves.map((groups, w) => (w === 0 ? { at: 0, from: 'escort', groups } : { at: REAR_FIRST + (w - 1) * step, from: 'rearguard', groups }));
  return { heading, look, attacks };
}
