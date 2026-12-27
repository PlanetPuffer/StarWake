// The second chapter's sector, "The wound" (the story design, "The five sectors"): a piece of the Starwake's own hull
// drifts in open space, torn open and still alive, and its drones shut the wound plate by plate for DEFEND_TIME while
// rogues come to cut it up, a Reaver with the last of them. It is a defend (defend.js), the hull in the station's place and
// the wound its clock, flown by a pilot of any side or none. All of its own is here: the plan, where you start, its drones
// mending you and yours beside it, and what comes once it is whole. Its card on the route is storycard.js's.
import { Vector3 } from 'three';
import { HULL_REACH } from '../gen/hullplan.js';
import { DEFEND_TIME, STATION_STEPS, planDefend } from './defend.js';
import { createScatter } from './scatter.js';

/** The hull's health as so many of a defend's station's, which has guns and a wing by it (tests/tools/escorts.mjs). */
export const HULL_TOUGH = 1.9;
/** No rock or wreck of the field stands this near the hull's middle, so it drifts alone and you see it whole… */
export const HULL_ROOM = 330;
/** …from where you start, this far off its torn side… */
export const START_OFF = 235;
/** …where its star lights that side, but at least this far round from the first attack (radians), which comes in beyond it. */
const START_ROUND = 1.7;
/** The Reaver's group, the last attack's. */
const REAVER = Object.freeze({ role: 'reaver', count: 1, side: 'rogue' });

/**
 * Its drones mend a ship of yours this near the hull's middle: this share of its whole hull a second, once it has gone so
 * long unhit. A run in to it is worth a third of a hull in half a minute, and nothing under fire.
 */
export const MEND_REACH = HULL_REACH + 90, MEND_RATE = 0.012, MEND_AFTER = 4;
const AGAIN = 40; // and it is told of a ship once in so long

/** Whole, its light runs out for this long before the gate opens. */
export const GATE_AFTER = 5;

/** Field `plan` with no derelict hulk near the hull (its rocks the world leaves out itself, as round any station). */
export const clearOfHull = (plan) => ({ ...plan, wrecks: plan.wrecks.filter((w) => w.pieces.every((p) => p.centers.every((at) => Math.hypot(...at) - p.radius >= HULL_ROOM))) });

/** The sector `s` as planDefend plans a defend (from `rng`, `held` its space, mix and veterans), the Reaver in its last attack. */
export function planWound(rng, s, held) {
  const { attacks, ...plan } = planDefend(rng, s, held), last = attacks.length - 1;
  return { ...plan, attacks: attacks.map((a, i) => (i < last ? a : { ...a, groups: [...a.groups, REAVER] })) };
}

/** Where you start with the hull at `at`, the first attack coming from `heading` (escort.js routeAt's) and the star at `star`: `{ pos, facing }`, facing the hull, which turns its wound to you. */
export function woundStart(at, heading, star) {
  const sun = Math.atan2(star[0] - at.x, at.z - star[2]) - heading, round = sun - 2 * Math.PI * Math.floor(sun / (2 * Math.PI)); // 0 to a whole turn, on from the attack's
  const a = heading + Math.min(2 * Math.PI - START_ROUND, Math.max(START_ROUND, round)), facing = new Vector3(-Math.sin(a), 0, Math.cos(a));
  return { pos: at.clone().addScaledVector(facing, -START_OFF), facing };
}

/** The sector's mission: a defend's, with `whole`, the seconds since the wound shut (null before), and `mending`, the ids of the ships its drones are at. */
export const woundMission = (attacks) => ({
  kind: 'wound', total: STATION_STEPS, saved: 0, done: false, won: null, left: DEFEND_TIME, elapsed: 0, warned: 1, attacks, whole: null, mending: [],
});

/** How much of the wound has closed, 0 to 1; lost, it stays as it was. */
export const woundClosed = (m) => 1 - m.left / DEFEND_TIME;

/** The sector's own part of `sim`, its mission made (woundMission): `io.emit` an event, `io.flee(ship)` one of the attackers away for good. It says `droneMend` as its drones come to a ship of yours. */
export function createWound(sim, { emit, flee }) {
  const m = sim.mission, scatter = createScatter(sim, flee), seen = new Map();
  /** `ship`, if it is near and hurt and has been left alone, a step mended. */
  function mend(ship, dt) {
    const d = ship.dmg, had = seen.get(ship.id) ?? { left: Infinity, quiet: MEND_AFTER, told: -Infinity }, left = d.hull + d.shield + d.flesh;
    had.quiet = left < had.left - 1e-6 ? 0 : had.quiet + dt;
    seen.set(ship.id, had);
    if (d.hull < d.hullMax && had.quiet >= MEND_AFTER && ship.flight.position.distanceTo(sim.station.flight.position) <= MEND_REACH) {
      d.hull = Math.min(d.hullMax, d.hull + MEND_RATE * d.hullMax * dt);
      m.mending.push(ship.id);
      if (sim.time - had.told > AGAIN) emit({ type: 'droneMend', id: ship.id });
      had.told = sim.time;
    }
    had.left = d.hull + d.shield + d.flesh;
  }
  return {
    step(dt) {
      m.mending.length = 0;
      if (sim.station?.alive) {
        if (sim.player.alive) mend(sim.player, dt);
        for (const w of sim.wing) if (w.alive) mend(w, dt);
      }
      if (!m.won) return;
      m.whole = (m.whole ?? 0) + dt;
      scatter(dt);
    },
    /** Whether the sector may settle: the hull lost, or whole a moment ago. Its drones are done with you then. */
    settles() {
      const over = m.done && (!m.won || m.whole >= GATE_AFTER);
      if (over) m.mending.length = 0;
      return over;
    },
  };
}
