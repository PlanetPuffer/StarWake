// Defend (the objective sectors design, "Defend"): a station of your side's stands in your own space, and the rival
// named on the card attacks it in waves for a set time, going for the station and for you. Won when the time runs out
// with the station standing; lost if it is destroyed. This module is pure: it plans the sector from its own stream and
// holds the station's numbers; the world builds the station (its look: gen/shipplan.js planStation), flies the
// attacks and fires its turrets (see world.js), and the frame settles it (objectives.js).
import { planWaves } from './run.js';
import { objectiveSizing } from './objectives.js';
import { FLIGHT_DEFAULTS } from './flight.js';

/** The station must stand this long (seconds, from the sector's first step): about a normal sector's waves. */
export const DEFEND_TIME = 150;
/**
 * The attacks: one for each of the sector's waves, sized as its space's sizing says (see objectives.js
 * objectiveSizing). The station gets a fair start, a rule of the sector: the first attack comes only FAIR_START into
 * the sector, from ahead of you (you start between the station and it, facing it), FIRST_RANGE out from the station,
 * so you can meet it. The rest come evenly from then to ATTACK_LAST of the time, each from a bearing of its own round
 * the station, ATTACK_RANGE out, so the last leaves the time to fight it before the timer runs out.
 */
export const FAIR_START = 12;
export const FIRST_RANGE = 800;
export const ATTACK_RANGE = 650;
export const ATTACK_LAST = 0.6;
/** You start this far from the station's middle, toward the first attack's bearing, facing it. */
export const BESIDE = 130;
/**
 * The station stands at the arena's middle, where every attack's spot is well inside the arena, in a clearing this
 * wide: no rock or derelict's surface is nearer its middle (they are left out of the sector, see world.js).
 */
export const STATION_ROOM = 160;

/**
 * The station (a structure of your side's: hit by its boxes, it never moves, it cannot be landed on): its hull and
 * shield grown with the sector as a wingman's are (see wing.js wingGrowth), its shield recharging STATION_REGEN a
 * second STATION_REGEN_DELAY after the last hit.
 */
export const STATION_HULL = 1500;
export const STATION_SHIELD = 400;
export const STATION_REGEN = 8;
export const STATION_REGEN_DELAY = 6;
/** Its flight: none. It stands where it is put, still (it is never flown: this only keeps its state at rest). */
export const STATION_FLIGHT = Object.freeze({ ...FLIGHT_DEFAULTS, maxSpeed: 0, minSpeed: 0, boostSpeed: 0 });
/**
 * Its light turrets (one on each of its plan's mounts): each fires a bolt of your side's kind every TURRET_EVERY at the
 * nearest enemy within TURRET_REACH of it, inside the cover's cone of the way it faces (see yourcapital.js
 * COVER_CONE), of TURRET_DAMAGE grown as the wing's guns are. They cover the space near the station; a fight a few
 * hundred off it is yours and the wing's.
 */
export const TURRET_REACH = 260;
export const TURRET_EVERY = 1.4;
export const TURRET_DAMAGE = 6;
/**
 * A partial result (see objectives.js settleObjective): the station's remaining health (hull and shield over their
 * maximums) in this many steps, rounded up, as an escort's freighters through: standing at all is a step, so a won
 * defend always pays something; destroyed is none.
 */
export const STATION_STEPS = 3;

/** What of station `st`'s health is left (0 to 1): its hull and shield over their maximums; 0 once destroyed or with none. */
export const stationHealth = (st) => (st?.alive ? (st.dmg.hull + st.dmg.shield) / (st.dmg.hullMax + st.dmg.shieldMax) : 0);

/** The steps of STATION_STEPS a station with `health` (0 to 1) left has saved: rounded up, none once destroyed. */
export const stationSaved = (health) => (health <= 0 ? 0 : Math.min(STATION_STEPS, Math.ceil(STATION_STEPS * health - 1e-9)));

/**
 * A defend sector `s` held by `territory`, of `mix` (`{ kind: 'defend', wing }`), from its own stream `rng` (the sector
 * seed's `station` fork): `{ look, heading, attacks }`. `look` is the station's design and livery seed; `heading` the
 * first attack's bearing, an angle round the up axis (you face it as the sector opens); `attacks`, each `{ at,
 * bearing, range, groups }`: when it comes (seconds into the sector), its bearing round the station, how far out
 * (FIRST_RANGE for the first, else ATTACK_RANGE) and its groups, a wave of the sector's raiders with no field's
 * creatures (the attacker's forces, not the field's), no twist and no rogue raid, its elites, kits and sides as a
 * wave's (see planWaves), each drawn from a fork of its own; with its wing, enlarged as a squadron's of that many (see
 * sectormix.js waveScale), and again for each of the `veterans` of your squadron flying it.
 */
export function planDefend(rng, s, { territory, mix, veterans = 0 }) {
  const look = rng.int(0, 0xffffffff);
  const heading = rng.range(0, 2 * Math.PI);
  const waves = planWaves(rng.fork('attacks'), s, null, {
    territory, mix, weight: objectiveSizing(mix, territory).weight, veterans,
    eliteRng: rng.fork('elites'), kitRng: rng.fork('kits'), sideRng: rng.fork('sides'),
  });
  const last = ATTACK_LAST * DEFEND_TIME, step = waves.length > 1 ? (last - FAIR_START) / (waves.length - 1) : 0;
  const attacks = waves.map((groups, w) => (w === 0
    ? { at: FAIR_START, bearing: heading, range: FIRST_RANGE, groups }
    : { at: FAIR_START + w * step, bearing: rng.range(0, 2 * Math.PI), range: ATTACK_RANGE, groups }));
  return { look, heading, attacks };
}
