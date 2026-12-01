// A capital ship in the sim (see docs/superpowers/specs/2026-11-26-capital-ships-design.md): far bigger than any boss,
// a solid hull of simple solids (its plan's, see gen/capitalplan.js and boss.js hullOf) that ships are pushed out of
// and shots stop on, crawling along a slow line and turning very slowly. It is not an enemy: nothing targets, hunts
// or hurts it, and it has no health, unless it is armed with a hull bar for a fleet battle, when another capital's
// guns and the player's fire on its exposed core do (see capitalfight.js). It jumps in from hyperspace over
// CAPITAL_ARRIVAL, longer than a boss for its size, and until it has arrived nothing touches it (the hyperspace
// rule). It draws from no stream.
// Pure but for the ship it is handed: the world steps it and collides with it.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { FLIGHT_DEFAULTS, forwardOf, rightOf, upOf } from './flight.js';
import { CLUSTER_SLACK, clustersOf, nearHull, shipHit, toLocal } from './boss.js';
import { solidOut } from './solids.js';
import { arriving } from './hyperspace.js';
import { doorsHull } from './capitaldoors.js';
import { CRIPPLED_ROLL, DRIFT_DRAG } from './capitalraid.js';
import { work } from './work.js';

export const CAPITAL_SPEED = FLIGHT_DEFAULTS.maxSpeed / 10; // a tenth of the player's cruise
export const CAPITAL_TURN = (1.5 * Math.PI) / 180;        // rad/s: a half-turn takes two minutes
export const CAPITAL_ARRIVAL = 2.5;                          // seconds it takes to jump in
export const CAPITAL_TURN_BACK = 700;                        // past the arena's edge less this, it turns for the centre: its whole hull keeps a 1,600 arena
export const CAPITAL_GRIND = 0.25; // seconds between its breaking the rocks it meets: it crawls a step's 0.1, and a sweep of its bulk costs

const AVOID_MOST = 12; // the most points along a ship's path ahead it feels the hull at

const ORIGIN = new Vector3();
const NOSE = new Vector3(0, 0, -1);
const _mat = new Matrix4();
const _n = new Vector3();
const _at = new Vector3();
const _end = new Vector3();
const _nearLeaf = []; // hullAvoidance's: whether each of the hull's clusters is within a reach of the point
const _dir = new Vector3();
const _local = new Vector3();
const _home = new Quaternion();

/**
 * A capital ship of `plan` with id `id` at `position`, facing along `quaternion`'s nose, jumping in now, flown by
 * `side` (an id of sides.js; the plan's own unless given), in its plan's colours, and the side whose ships land in its
 * bays (see landing.js). Its bays' doors, if its plan has them, are shut (see capitaldoors.js). It has no hull bar (see
 * capitalfight.js armHull): nothing hurts it.
 */
export function createCapital(id, plan, position, quaternion, side = plan.side) {
  const { hull, doors } = doorsHull(plan);
  return {
    id, design: plan.design, side, colors: plan.colors, plan, hull, doors, radius: hull.reach, alive: true, capital: true,
    hullBar: null,
    drive: 1,        // the share of its engines standing, its speed and its turn (see capitalraid.js driveOf)
    crippled: false, // with its parts (see the world's armParts): crippled, it drifts and rolls, its guns silent
    flight: { position: position.clone(), quaternion: quaternion.clone(), velocity: new Vector3() },
    arrival: CAPITAL_ARRIVAL,
    grind: 0, // seconds to its next sweep for rocks (see CAPITAL_GRIND)
  };
}

/**
 * Where and how a capital ship lies broadside `distance` ahead of a ship flying `flight`: its spot, and its turn, its
 * nose along the ship's right and its top along the ship's top, so its whole length crosses the ship's view.
 */
export function broadside(flight, distance) {
  const position = forwardOf(flight.quaternion, new Vector3()).multiplyScalar(distance).add(flight.position);
  const toward = rightOf(flight.quaternion, new Vector3()).add(position);
  return { position, quaternion: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, toward, upOf(flight.quaternion, new Vector3()))) };
}

/**
 * One step of a capital ship's course: straight on at CAPITAL_SPEED, unless it is past `boundary` less
 * CAPITAL_TURN_BACK and heading out, when it turns for the centre, or else is given a way to turn to (`toward`, a unit
 * vector: its fight's, see capitalfight.js fightHeading); it turns at CAPITAL_TURN, its top kept up. Its speed and
 * its turn are times its `drive` (its engines standing), and its speed times `pace` (its fight's, see capitalfight.js
 * fightPace); crippled, it only drifts and rolls (DRIFT_DRAG, CRIPPLED_ROLL).
 */
export function stepCapital(cap, dt, boundary, toward = null, pace = 1) {
  const f = cap.flight;
  if (cap.crippled) { // dead in space: its way slows away, and it rolls over about its length
    f.velocity.multiplyScalar(Math.exp(-DRIFT_DRAG * dt));
    f.quaternion.multiply(_home.setFromAxisAngle(NOSE, CRIPPLED_ROLL * dt));
    f.position.addScaledVector(f.velocity, dt);
    return;
  }
  const turn = CAPITAL_TURN * cap.drive * dt;
  if (f.position.length() > boundary - CAPITAL_TURN_BACK && forwardOf(f.quaternion, _dir).dot(f.position) > 0) {
    _home.setFromRotationMatrix(_mat.lookAt(f.position, ORIGIN, upOf(f.quaternion, _n))); // its nose (-Z) at the centre
    f.quaternion.rotateTowards(_home, turn);
  } else if (toward) {
    _home.setFromRotationMatrix(_mat.lookAt(ORIGIN, toward, upOf(f.quaternion, _n))); // its nose (-Z) along it
    f.quaternion.rotateTowards(_home, turn);
  }
  f.velocity.copy(forwardOf(f.quaternion, _dir)).multiplyScalar(CAPITAL_SPEED * cap.drive * pace);
  f.position.addScaledVector(f.velocity, dt);
}

/**
 * Push `out` away from capital ship `cap`'s hull along `ship`'s path over the next `lookahead` seconds, as the AI's
 * avoidance pushes off a rock: once the path comes within the ship's radius and `margin` (its reach) of a solid (the
 * gaps between its rings, and its hangar slots, are no solid), points along the path no more than a reach apart (at
 * most AVOID_MOST) each push across the path, away from a solid they are within a reach of, harder the nearer and the
 * sooner. Nothing while it is still jumping in.
 */
export function hullAvoidance(ship, cap, lookahead, margin, strength, out) {
  if (arriving(cap)) return out;
  const pos = ship.flight.position, vel = ship.flight.velocity, speed = vel.length();
  if (speed < 1e-6) return out;
  const reach = ship.radius + margin;
  _end.copy(vel).multiplyScalar(lookahead).add(pos);
  if (shipHit(cap, pos, _end, reach, 1) === null) return out; // nowhere near a solid: nothing to feel
  _dir.copy(vel).divideScalar(speed);
  const gaps = Math.min(AVOID_MOST - 1, Math.ceil((speed * lookahead) / reach));
  for (let k = 0; k <= gaps; k++) {
    const t = k / gaps;
    _at.copy(vel).multiplyScalar(t * lookahead).add(pos);
    if (!nearHull(cap, _at, reach)) continue; // beyond its bounding box by a reach: no solid is within one
    toLocal(cap, _at, _local); // once a point, not once a solid
    const { leaves, of } = clustersOf(cap.hull), solids = cap.hull.solids;
    let near = 0;
    for (let c = 0; c < leaves.length; c++) {
      _nearLeaf[c] = _local.distanceTo(leaves[c].center) < reach + leaves[c].radius + CLUSTER_SLACK; // within a reach of its cluster's sphere
      if (_nearLeaf[c]) near += leaves[c].solids.length;
    }
    work.solids += leaves.length + near;
    for (let i = 0; i < solids.length; i++) { // in the hull's order, as the pushes add up
      const s = solids[i];
      if (!_nearLeaf[of[i]] || _local.distanceTo(s.center) >= reach + s.extent) continue; // beyond its bounding sphere by a reach
      const gap = solidOut(s, _local, _n);
      if (gap >= reach) continue;
      _n.applyQuaternion(cap.flight.quaternion);
      _n.addScaledVector(_dir, -_n.dot(_dir)); // across the path: head-on, a wall turns it aside rather than back
      if (_n.lengthSq() < 1e-6) upOf(ship.flight.quaternion, _n);
      out.addScaledVector(_n.normalize(), (1.2 - t) * (1 - Math.max(gap, 0) / reach) * strength);
    }
  }
  return out;
}
