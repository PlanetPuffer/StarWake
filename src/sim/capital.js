// A capital ship in the sim (see docs/superpowers/specs/2026-11-26-capital-ships-design.md): far bigger than any boss,
// a solid hull of simple solids (its plan's, see gen/capitalplan.js and boss.js hullOf) that ships are pushed out of
// and shots stop on, crawling along a slow line and turning very slowly. It is not an enemy: nothing targets, hunts
// or hurts it, and it has no health. It jumps in from hyperspace over CAPITAL_ARRIVAL, longer than a boss for its
// size, and until it has arrived nothing touches it (the hyperspace rule). It draws from no stream.
// Pure but for the ship it is handed: the world steps it and collides with it.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { FLIGHT_DEFAULTS, forwardOf, upOf } from './flight.js';
import { hullOf, shipHit, solidContact } from './boss.js';
import { arriving } from './hyperspace.js';

export const CAPITAL_SPEED = FLIGHT_DEFAULTS.maxSpeed / 10; // a tenth of the player's cruise
export const CAPITAL_TURN = (1.5 * Math.PI) / 180;        // rad/s: a half-turn takes two minutes
export const CAPITAL_ARRIVAL = 2.5;                          // seconds it takes to jump in
export const CAPITAL_TURN_BACK = 500;                        // past the arena's edge less this, it turns for the centre
export const CAPITAL_GRIND = 0.25; // seconds between its breaking the rocks it meets: it crawls a step's 0.1, and a sweep of its bulk costs

const AVOID_SAMPLES = Object.freeze([0, 0.25, 0.5, 0.75, 1]); // where along a ship's path ahead it feels the hull

const ORIGIN = new Vector3();
const _mat = new Matrix4();
const _n = new Vector3();
const _at = new Vector3();
const _end = new Vector3();
const _dir = new Vector3();
const _home = new Quaternion();

/** A capital ship of `plan` with id `id` at `position`, facing along `quaternion`'s nose, jumping in now. */
export function createCapital(id, plan, position, quaternion) {
  const hull = hullOf(plan);
  return {
    id, design: plan.design, side: plan.side, plan, hull, radius: hull.reach, alive: true,
    flight: { position: position.clone(), quaternion: quaternion.clone(), velocity: new Vector3() },
    arrival: CAPITAL_ARRIVAL,
    grind: 0, // seconds to its next sweep for rocks (see CAPITAL_GRIND)
  };
}

/**
 * One step of a capital ship's course: straight on at CAPITAL_SPEED, unless it is past `boundary` less
 * CAPITAL_TURN_BACK and heading out, when it turns for the centre at CAPITAL_TURN, its top kept up.
 */
export function stepCapital(cap, dt, boundary) {
  const f = cap.flight;
  if (f.position.length() > boundary - CAPITAL_TURN_BACK && forwardOf(f.quaternion, _dir).dot(f.position) > 0) {
    _home.setFromRotationMatrix(_mat.lookAt(f.position, ORIGIN, upOf(f.quaternion, _n))); // its nose (-Z) at the centre
    f.quaternion.rotateTowards(_home, CAPITAL_TURN * dt);
  }
  f.velocity.copy(forwardOf(f.quaternion, _dir)).multiplyScalar(CAPITAL_SPEED);
  f.position.addScaledVector(f.velocity, dt);
}

/**
 * Push `out` away from capital ship `cap`'s hull along `ship`'s path over the next `lookahead` seconds, as the AI's
 * avoidance pushes off a rock: once the path comes within the ship's radius and `margin` of a solid (the gaps between
 * its rings, and its hangar slots, are no solid), each point along the path near a solid pushes across the path, away
 * from it, harder the nearer it is and the sooner. Nothing while it is still jumping in.
 */
export function hullAvoidance(ship, cap, lookahead, margin, strength, out) {
  if (arriving(cap)) return out;
  const pos = ship.flight.position, vel = ship.flight.velocity, speed = vel.length();
  if (speed < 1e-6) return out;
  const reach = ship.radius + margin;
  _end.copy(vel).multiplyScalar(lookahead).add(pos);
  if (shipHit(cap, pos, _end, reach, 1) === null) return out; // nowhere near a solid: nothing to feel
  _dir.copy(vel).divideScalar(speed);
  for (const t of AVOID_SAMPLES) {
    _at.copy(vel).multiplyScalar(t * lookahead).add(pos);
    for (const s of cap.hull.solids) {
      const gap = solidContact(cap, s, _at, _n);
      if (gap >= reach) continue;
      _n.addScaledVector(_dir, -_n.dot(_dir)); // across the path: head-on, a wall turns it aside rather than back
      if (_n.lengthSq() < 1e-6) upOf(ship.flight.quaternion, _n);
      out.addScaledVector(_n.normalize(), (1.2 - t) * (1 - Math.max(gap, 0) / reach) * strength);
    }
  }
  return out;
}
