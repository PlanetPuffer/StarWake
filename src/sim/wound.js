// The second chapter's sector, "The wound" (the story design, "The five sectors"): a piece of the Starwake's own hull
// drifts in open space, torn open and still alive, and its drones shut the wound plate by plate for DEFEND_TIME while
// rogues come to cut it up, a Reaver half way: badly hurt, it is torn open again. It is a defend (defend.js), the hull in the station's place and
// the wound its clock, flown by a pilot of any side or none. All of its own is here: the plan, where you start, its drones
// mending you and yours beside it, and what comes once it is whole. Its card on the route is storycard.js's.
import { Vector3 } from 'three';
import { HULL_REACH } from '../gen/hullplan.js';
import { ATTACK_RANGE, DEFEND_TIME, FAIR_START, FIRST_RANGE, STATION_STEPS, stationHealth } from './defend.js';
import { createMending } from './mending.js';
import { createScatter } from './scatter.js';
import { createHunt, planStoryStrikes } from './storystrikes.js';

/** The hull's health as so many of a defend's station's, which has guns and a wing by it (tests/tools/escorts.mjs). */
export const HULL_TOUGH = 2.73;
/** No rock or wreck of the field stands this near the hull's middle, so it drifts alone and you see it whole… */
export const HULL_ROOM = 330;
/** …from where you start, this far off its torn side… */
export const START_OFF = 235;
/** …where its star lights that side, but at least this far round from the first attack (radians), which comes in beyond it. */
const START_ROUND = 1.7;

/** Its health fallen past each of these shares, once each, the rogues have cut the wound open again: so many seconds of the drones' work undone. */
export const TORN_AT = Object.freeze([2 / 3, 1 / 3]), TEAR = 12;

/**
 * What comes for the hull, and when (`at`, s into the sector): each group from its `turn` round the hull (radians, on from the
 * strike's own bearing) or in `behind` you, and of each so many `hunt` you (storystrikes.js). The second is from both sides at once, the third the
 * turn, the Reaver itself, after you first and then at the hull, with its best beside it, the fourth two frigates across the hull from each other
 * and a pack at your back, and the last, on top of it, two gunboats, an elite at the hull and one after you.
 */
export const STRIKES = Object.freeze([
  { at: FAIR_START, groups: [{ role: 'dart', count: 4 }, { role: 'gunboat', count: 1 }, { role: 'dart', count: 2, hunt: 2 }] },
  { at: 38, groups: [{ role: 'gunboat', count: 1 }, { role: 'dart', count: 3 }, { role: 'rammer', count: 2, hunt: 2, turn: Math.PI }, { role: 'strafer', count: 1, hunt: 1, turn: Math.PI }, { role: 'dart', count: 2, turn: Math.PI }] },
  { at: 68, groups: [{ role: 'reaver', count: 1, hunt: 1, huntsFor: 30 }, { role: 'dart', count: 3 }, { role: 'rammer', count: 2, hunt: 2, grows: 0.12, turn: 2 }, { role: 'frigate', count: 1, hunt: 1, turn: 2 }, { role: 'strafer', count: 1, hunt: 1, lead: true, turn: 2 }] },
  { at: 98, groups: [{ role: 'frigate', count: 1 }, { role: 'frigate', count: 1, hunt: 1, turn: Math.PI }, { role: 'gunboat', count: 1 }, { role: 'dart', count: 3 }, { role: 'rammer', count: 2, hunt: 2, grows: 0.12, behind: true }, { role: 'strafer', count: 1, hunt: 1, turn: Math.PI }] },
  { at: 115, groups: [{ role: 'gunboat', count: 1, lead: true, turn: 2 }, { role: 'dart', count: 3, turn: 2 }, { role: 'gunboat', count: 1, hunt: 1, turn: 2 }] },
]);
/** The first sector its card is dealt in (storycard.js). */
const FROM = 4;

/** Its drones mend a ship of yours this near the hull's middle (mending.js): a run in to it is worth a third of a hull in half a minute, and nothing under fire. */
export const MEND_REACH = HULL_REACH + 90;
const AGAIN = 40; // and it is told of a ship once in so long

/** Whole, its light runs out for this long before the gate opens. */
export const GATE_AFTER = 5;

/** Field `plan` with no derelict hulk near the hull (its rocks the world leaves out itself, as round any station). */
export const clearOfHull = (plan) => ({ ...plan, wrecks: plan.wrecks.filter((w) => w.pieces.every((p) => p.centers.every((at) => Math.hypot(...at) - p.radius >= HULL_ROOM))) });

/** The sector `s` planned from `rng`: `{ look (the hull's), heading (the first attack's bearing), attacks (STRIKES, for the defend's director) }`. */
export function planWound(rng, s) {
  const look = rng.int(0, 0xffffffff), heading = rng.range(0, 2 * Math.PI);
  const placed = STRIKES.map(({ at, groups }, i) => {
    const bearing = i ? rng.range(0, 2 * Math.PI) : heading;
    return { at, groups: groups.map(({ turn = 0, ...g }) => ({ ...g, bearing: bearing + turn, range: i ? ATTACK_RANGE : FIRST_RANGE })) };
  });
  return { look, heading, attacks: planStoryStrikes(rng, placed, { s, from: FROM }) };
}

/** Where you start with the hull at `at`, the first attack coming from `heading` (escort.js routeAt's) and the star at `star`: `{ pos, facing }`, facing the hull, which turns its wound to you. */
export function woundStart(at, heading, star) {
  const sun = Math.atan2(star[0] - at.x, at.z - star[2]) - heading, round = sun - 2 * Math.PI * Math.floor(sun / (2 * Math.PI)); // 0 to a whole turn, on from the attack's
  const a = heading + Math.min(2 * Math.PI - START_ROUND, Math.max(START_ROUND, round)), facing = new Vector3(-Math.sin(a), 0, Math.cos(a));
  return { pos: at.clone().addScaledVector(facing, -START_OFF), facing };
}

/** The sector's mission: a defend's, with `torn` (how often it has been cut open again), `whole`, the seconds since the wound shut (null before), and `mending`, the ids of the ships its drones are at. */
export const woundMission = (attacks) => ({
  kind: 'wound', total: STATION_STEPS, saved: 0, done: false, won: null, left: DEFEND_TIME, elapsed: 0, warned: 1, attacks, torn: 0, whole: null, mending: [],
});

/** How much of the wound has closed, 0 to 1; lost, it stays as it was. */
export const woundClosed = (m) => 1 - m.left / DEFEND_TIME;

/** The sector's own part of `sim`, its mission made (woundMission): `io.emit` an event, `io.flee(ship)` one of the attackers away for good. It says `woundTorn` as it is cut open again and `droneMend` as its drones come to a ship of yours. */
export function createWound(sim, { emit, flee }) {
  const m = sim.mission, scatter = createScatter(sim, flee), hunt = createHunt(sim.player), seen = new Map();
  /** `ship`, if it is near and hurt and has been left alone, a step mended. */
  function mend(ship, dt) {
    const d = ship.dmg, had = seen.get(ship.id) ?? { hull: createMending(ship), told: -Infinity }, calm = had.hull.calm(dt);
    seen.set(ship.id, had);
    if (!calm || d.hull >= d.hullMax || ship.flight.position.distanceTo(sim.station.flight.position) > MEND_REACH) return;
    had.hull.mend(dt);
    m.mending.push(ship.id);
    if (sim.time - had.told > AGAIN) emit({ type: 'droneMend', id: ship.id });
    had.told = sim.time;
  }
  return {
    /** Those of attack group `g` just in (`came`), are sent at the hull, its hunters at you. */
    sent: (g, came) => hunt.sent(g, came, () => sim.station),
    step(dt) {
      hunt.step(dt);
      m.mending.length = 0;
      if (!m.done && stationHealth(sim.station) <= (TORN_AT[m.torn] ?? -1)) {
        m.torn++;
        m.left = Math.min(DEFEND_TIME, m.left + TEAR);
        emit({ type: 'woundTorn', pos: sim.station.flight.position.clone(), closed: woundClosed(m) });
      }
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
