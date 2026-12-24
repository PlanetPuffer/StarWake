// The dead ship in the sim (see docs/superpowers/specs/2026-12-23-dead-ship-design.md): a wreck (its plan's, see
// gen/deadshipplan.js) adrift in an ordinary sector, which you may fly into or leave alone. It holds still and does not
// break: one more hull ships are pushed out of and shots stop on (see the world's solidHulls). Which sectors have one is
// run.js deadShipAt's to say. Pure: the world holds it.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { deadShip } from '../gen/deadshipplan.js';
import { STAR_HEAT_RANGE, thinned } from '../gen/scene.js';
import { bodyClearance } from './bodyclear.js';
import { hullGap, hullOf } from './boss.js';

/**
 * **The one switch**: whether a run's sectors have dead ships. Off until the wreck is whole (the spec's build plan, step
 * 4): until then one comes only by its debug key or a shot scenario.
 */
export const DEAD_SHIPS_OUT = false;
/** They come from this sector… */
export const DEAD_SHIP_FROM = 3;
/** …in this share of the sectors that may have one… */
export const ODDS = 1 / 6;
/** …and in this share of the wreck fields. */
export const FIELD_ODDS = 1 / 3;

/** Its hull is at least this far from where you drop in (and less than twice it, so you see it). */
export const START_ROOM = 300;
/** No rock, derelict or hulk of the field is in it or this near it, and nothing spawns there. */
export const FIELD_ROOM = 80;
/** Its hull keeps this clear of a planet's surface and a star's heat. */
export const BODY_ROOM = 150;
/** How far off its middle may lie, and how far above or below you. */
const OFF = Object.freeze([450, 950]), HEIGHT = 150;
/** It is tried this many times, first within AHEAD either side of your nose, then ever farther round. */
const TRIES = 60, AHEAD = Math.PI / 4;
/** The way to the sun in its own frame: in over its torn roof, a little from ahead and one side. */
const SUN = new Vector3(0.45, 0.78, -0.42).normalize();
const START = new Vector3();

/**
 * The dead ship of a sector from its `seed` and its `plan` (see gen/scene.js planSector), lying where it keeps clear of
 * your start, the bodies and the edge: ahead of you if it can. Null if no place was found.
 */
export function layDeadShip(seed, plan) {
  const rng = createRng(seed).fork('dead ship berth');
  const wreck = deadShip(seed), hull = hullOf(wreck), sun = new Vector3(...plan.star.pos).normalize();
  const bodies = [
    ...plan.planets.map((p) => ({ pos: new Vector3(...p.pos), harm: p.radius })),
    { pos: new Vector3(...plan.star.pos), harm: plan.star.radius * STAR_HEAT_RANGE },
  ];
  const position = new Vector3(), quaternion = new Quaternion(), spin = new Quaternion();
  const ship = {
    id: null, design: 'deadship', side: null, alive: true, arrival: 0, plan: wreck, hull, radius: hull.reach,
    flight: { position, quaternion, velocity: new Vector3() },
  };
  for (let i = 0; i < TRIES; i++) {
    const round = rng.range(-1, 1) * (AHEAD + (Math.PI - AHEAD) * (i / (TRIES - 1))), off = rng.range(...OFF);
    position.set(Math.sin(round) * off, rng.range(-HEIGHT, HEIGHT), -Math.cos(round) * off);
    quaternion.setFromUnitVectors(SUN, sun).premultiply(spin.setFromAxisAngle(sun, rng.range(0, 2 * Math.PI)));
    const gap = hullGap(ship, START);
    if (gap < START_ROOM || gap >= 2 * START_ROOM || position.length() + hull.reach >= plan.arena - BODY_ROOM) continue;
    if (bodyClearance(hull, position, quaternion, bodies, BODY_ROOM) >= BODY_ROOM) return ship;
  }
  return null;
}

/** A sector's `plan` with its field out of dead ship `ship` and FIELD_ROOM round it. */
export function clearRound(plan, ship) {
  const at = new Vector3();
  return thinned(plan, ({ pos, radius }) => hullGap(ship, at.fromArray(pos)) - radius >= FIELD_ROOM);
}
