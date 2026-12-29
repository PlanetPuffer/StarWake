// A capital ship in the sim (see docs/superpowers/specs/2026-11-26-capital-ships-design.md): far bigger than any boss,
// a solid hull of simple solids (its plan's, see gen/capitalplan.js and boss.js hullOf) that ships are pushed out of
// and shots stop on, crawling along a slow line and turning very slowly. It is not an enemy: nothing targets, hunts
// or hurts it, and it has no health, unless it is armed with a hull bar for a fleet battle, when another capital's
// guns bring it down and its finisher ends it (see capitalfight.js and finisher.js). It jumps in from hyperspace over
// CAPITAL_ARRIVAL, longer than a boss for its size, and until it has arrived nothing touches it (the hyperspace
// rule). It draws from no stream.
// Pure but for the ship it is handed: the world steps it and collides with it.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { FLIGHT_DEFAULTS, forwardOf, rightOf, upOf } from './flight.js';
import { SQRT3, solidsAlong, toLocal } from './boss.js';
import { solidOut } from './solids.js';
import { reachesSphere } from './collision.js';
import { arriving } from './hyperspace.js';
import { doorsHull } from './capitaldoors.js';
import { CRIPPLED_ROLL, DRIFT_DRAG, SECTION_ROLL_RATE, SECTION_SLOW } from './capitalraid.js';
import { CAPITAL_KEEP, bodiesNear, bodyClearance, bodyGap, holdClear } from './bodyclear.js';
import { work } from './work.js';
import { breakupDrift } from './capitalbreak.js';
import { driftLeft } from './wreck.js';

export const CAPITAL_SPEED = FLIGHT_DEFAULTS.maxSpeed / 10; // a tenth of the player's cruise
export const CAPITAL_TURN = (1.5 * Math.PI) / 180;        // rad/s: a half-turn takes two minutes
/** The share of its turn a battle's capital keeps with no engines (see stepCapital). */
export const THRUSTER_TURN = 0.5;
export const CAPITAL_ARRIVAL = 2.5;                          // seconds it takes to jump in
export const CAPITAL_TURN_BACK = 700;                        // past the arena's edge less this, it turns for the centre: its whole hull keeps a 1,600 arena
export const CAPITAL_GRIND = 0.25; // seconds between its breaking the rocks it meets: it crawls a step's 0.1, and a sweep of its bulk costs

/**
 * Placed (see clearBroadside), its hull keeps this far beyond every body's harm (a planet's surface, a star's heat),
 * all along its line CAPITAL_LINE ahead, if any spot in reach does…
 */
export const CAPITAL_CLEAR = 150;
export const CAPITAL_LINE = 900; // about what it crawls in a sector
/**
 * …and crawling, it looks this far ahead of its hull: with a body there nearer than CAPITAL_CLEAR, and nearer than now,
 * it turns off it and slows (see stepCapital), down to CAPITAL_SLOWEST of its speed at CAPITAL_KEEP (see bodyclear.js).
 */
export const CAPITAL_LOOK = 300;
export const CAPITAL_SLOWEST = 0.25;

const AVOID_MOST = 12; // the most points along a ship's path ahead it feels the hull at
const LINE_STEP = 100; // a line's clearance is measured this often along it (a body's surface curves away between)
const PLACE_YAWS = [0, 20, -20, 40, -40, 60, -60, 90, -90, 120, -120, 150, -150, 180]; // degrees a placement's frame turns…
const PLACE_PITCHES = [0, 30, -30];                                                       // …and pitches, the nearest first
const NO_BODIES = Object.freeze([]);

const ORIGIN = new Vector3();
const NOSE = new Vector3(0, 0, -1);
const _mat = new Matrix4();
const _n = new Vector3();
const _at = new Vector3();
const _end = new Vector3();
const _nearby = []; // hullAvoidance's: the hull's solids its path comes within a reach of, by their places in it
const _to = new Vector3(); // and that path's end, in the hull's frame
const _dir = new Vector3();
const _local = new Vector3();
const _home = new Quaternion();
const _was = new Vector3();
const _wasTurn = new Quaternion();
const _sum = new Vector3(); // hullAvoidance's
const _ahead = new Vector3();
const _off = new Vector3();
const _near = []; // stepCapital's: the bodies it may come near this step
const _turned = new Quaternion();
const _yaw = new Quaternion();
const _pitch = new Quaternion();
const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);
const hulls = new WeakMap();

/** The hull a capital of `plan` is built with (its bays' doors shut, see capitaldoors.js), made once a plan. */
export function capitalHull(plan) {
  if (!hulls.has(plan)) hulls.set(plan, doorsHull(plan).hull);
  return hulls.get(plan);
}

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
    guards: [],     // your own's, what it has put out round itself (see capitalguard.js)
    crew: [],       // …and its small craft at work (see capitalcrew.js)
    improved: null, // what its view shows of it: your own's `{ levels, dark }` (capitalstate.js capitalPerks), an enemy's what is known of it (meetShip)
    knows: false,   // an enemy's: its crew know you, who once flew from it (the same)
    drive: 1,        // the share of its engines standing, its speed and its turn (see capitalraid.js driveOf)
    // With parts (see capitalraid.js settle): the sections shielded, silent and fallen, the one you are engaged with,
    // and how far it has yet to roll for the sections that have fallen.
    shields: new Set(), silent: new Set(), fallen: new Set(), engaged: null, roll: 0,
    crippled: false, // with its parts (see the world's armParts): crippled, it drifts and rolls, its guns silent
    holding: false,  // its finisher open (see finisher.js): it holds still
    fall: null,      // in a fight between two, that finisher, from its core exposed till it breaks up (see the world's stepCapitals)
    flight: { position: position.clone(), quaternion: quaternion.clone(), velocity: new Vector3() },
    before: { flight: { position: position.clone(), quaternion: quaternion.clone() } }, // …as its last step found it (see the world's boardBay)
    arrival: CAPITAL_ARRIVAL,
    grind: 0, // seconds to its next sweep for rocks (see CAPITAL_GRIND)
  };
}

/**
 * Where and how a capital ship lies broadside `distance` ahead of a ship flying `flight`: its spot, and its turn, its
 * nose along the ship's right (its left with `flip` -1) and its top along the ship's top, so its whole length crosses
 * the ship's view.
 */
export function broadside(flight, distance, flip = 1) {
  const position = forwardOf(flight.quaternion, new Vector3()).multiplyScalar(distance).add(flight.position);
  const toward = rightOf(flight.quaternion, new Vector3()).multiplyScalar(flip).add(position);
  return { position, quaternion: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, toward, upOf(flight.quaternion, new Vector3()))) };
}

/**
 * How far hull `hull` at `position`, turned `quaternion`, keeps clear of `bodies`' harm crawling `line` on along its
 * nose: the least clearance at every LINE_STEP of the way (see bodyclear.js).
 */
export function lineClearance(hull, position, quaternion, bodies, line = CAPITAL_LINE) {
  let gap = Infinity;
  forwardOf(quaternion, _dir);
  for (let s = 0; s <= line + 1e-9; s += LINE_STEP) gap = Math.min(gap, bodyClearance(hull, _at.copy(_dir).multiplyScalar(s).add(position), quaternion, bodies));
  return gap;
}

/**
 * Capitals placed broadside to `flight` (see broadside), one for each of `places` (`{ distance, hull }`), all in one
 * frame, so a pair keeps its shape: the first frame whose every capital keeps CAPITAL_CLEAR of `bodies` all along its
 * line (see lineClearance), else the clearest. Tried in turn: the ship's own frame, its noses flipped, then the frame
 * turned by PLACE_YAWS about the ship's top and PLACE_PITCHES, the nearest turns first, so the capital lies as near as
 * it can to where it was meant to (ahead of you, in view). Each place's `{ position, quaternion }`.
 */
export function clearBroadside(flight, places, bodies) {
  let best = null, bestGap = -Infinity;
  for (const pitch of PLACE_PITCHES) for (const yaw of PLACE_YAWS) for (const flip of [1, -1]) {
    _yaw.setFromAxisAngle(UP, (yaw * Math.PI) / 180);
    _pitch.setFromAxisAngle(RIGHT, (pitch * Math.PI) / 180);
    const frame = { position: flight.position, quaternion: _turned.copy(flight.quaternion).multiply(_yaw).multiply(_pitch) };
    const placed = places.map((p) => broadside(frame, p.distance, flip));
    let gap = Infinity;
    for (let i = 0; i < places.length && gap > bestGap; i++) gap = Math.min(gap, lineClearance(places[i].hull, placed[i].position, placed[i].quaternion, bodies));
    if (gap >= CAPITAL_CLEAR) return placed;
    if (gap > bestGap) {
      best = placed;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * How far past its reach capital `cap` may yet drift with no say in it: breaking up, or its core exposed and that to
 * come, its sections' spread (see capitalbreak.js breakupDrift); crippled, its way spent against DRIFT_DRAG; under way,
 * none (it steers).
 */
export function capitalDrift(cap) {
  if (cap.finishedBy || cap.core) return breakupDrift(cap);
  return cap.crippled ? driftLeft(cap.flight.velocity.length(), DRIFT_DRAG) : 0;
}

/**
 * One step of a capital ship's course: straight on at CAPITAL_SPEED, unless it is past `boundary` less
 * CAPITAL_TURN_BACK and heading out, when it turns for the centre, or else is given a way to turn to (`toward`, a unit
 * vector: its fight's, see capitalfight.js fightHeading); it turns at CAPITAL_TURN, its top kept up. Its speed and
 * its turn are times its `drive` (its engines standing), and its speed times `pace` (its fight's, see capitalfight.js
 * fightPace); crippled, it only drifts and rolls (DRIFT_DRAG, CRIPPLED_ROLL). One in a fleet battle never stops
 * turning: crippled or its engines gone, its thrusters still turn it at THRUSTER_TURN of its rate, so its guns still
 * come to bear (its engines weaken its broadside instead: see battle.js gunScale). Above all it keeps clear of `bodies`
 * (the sector's, each with its `harm`): with one CAPITAL_LOOK ahead of its hull nearer than CAPITAL_CLEAR (and nearer
 * than now) it turns off it, over its fight and the edge, and slows as it closes (see offBody); and it takes no step,
 * crawling, turning, drifting or rolling, that brings it nearer than CAPITAL_KEEP (see bodyclear.js holdClear).
 */
export function stepCapital(cap, dt, boundary, toward = null, pace = 1, bodies = NO_BODIES) {
  const f = cap.flight;
  const near = bodiesNear(cap.hull, f.position, bodies, CAPITAL_LOOK + CAPITAL_CLEAR, _near);
  const before = near.length ? bodyClearance(cap.hull, f.position, f.quaternion, near, CAPITAL_KEEP) : Infinity; // only ever a floor up to KEEP
  _was.copy(f.position);
  _wasTurn.copy(f.quaternion);
  cap.before.flight.position.copy(_was);
  cap.before.flight.quaternion.copy(_wasTurn);
  if (cap.holding) return;
  if (cap.crippled) { // dead in space: its way slows away, and it rolls over about its length
    f.velocity.multiplyScalar(Math.exp(-DRIFT_DRAG * dt));
    f.quaternion.multiply(_home.setFromAxisAngle(NOSE, CRIPPLED_ROLL * dt));
    f.position.addScaledVector(f.velocity, dt);
    holdClear(cap, _was, _wasTurn, before, near);
    return;
  }
  const turn = CAPITAL_TURN * (cap.battle ? Math.max(THRUSTER_TURN, cap.drive) : cap.drive) * dt;
  if (!cap.battle) pace *= Math.max(0, 1 - SECTION_SLOW * cap.fallen.size);
  const slow = near.length ? offBody(cap, near, _off) : 1;
  if (slow < 1) {
    _home.setFromRotationMatrix(_mat.lookAt(ORIGIN, _off, upOf(f.quaternion, _n))); // its nose (-Z) off the body
    f.quaternion.rotateTowards(_home, turn);
  } else if (f.position.length() > boundary - CAPITAL_TURN_BACK && forwardOf(f.quaternion, _dir).dot(f.position) > 0) {
    _home.setFromRotationMatrix(_mat.lookAt(f.position, ORIGIN, upOf(f.quaternion, _n))); // its nose (-Z) at the centre
    f.quaternion.rotateTowards(_home, turn);
  } else if (toward) {
    _home.setFromRotationMatrix(_mat.lookAt(ORIGIN, toward, upOf(f.quaternion, _n))); // its nose (-Z) along it
    f.quaternion.rotateTowards(_home, turn);
  }
  f.velocity.copy(forwardOf(f.quaternion, _dir)).multiplyScalar(CAPITAL_SPEED * cap.drive * pace * slow);
  f.position.addScaledVector(f.velocity, dt);
  holdClear(cap, _was, _wasTurn, before, near, turn); // may swing it either way as far as it may turn, to keep it moving
  if (cap.roll > 0) rollOn(cap, dt, Math.min(before, CAPITAL_KEEP), near);
}

/**
 * A section of `cap`'s has fallen: it rolls a step on toward a fresh side, waiting while the roll would swing its hull
 * into a body's harm (nearer than `floor` to one of `near`).
 */
function rollOn(cap, dt, floor, near) {
  const f = cap.flight, by = Math.min(cap.roll, SECTION_ROLL_RATE * dt);
  _wasTurn.copy(f.quaternion);
  f.quaternion.multiply(_home.setFromAxisAngle(NOSE, by));
  if (near.length && bodyClearance(cap.hull, f.position, f.quaternion, near, floor) < floor) f.quaternion.copy(_wasTurn);
  else cap.roll -= by;
}

/**
 * Whether `cap` should turn off one of `near` (bodies): the one its hull, CAPITAL_LOOK on along its nose, comes nearest
 * the harm of, if that is nearer than CAPITAL_CLEAR and nearer than it is now. Then the way off it into `out` (a unit
 * vector: its heading less its part toward the body, and out from it the more the nearer) and the share of its speed
 * it keeps, from 1 at CAPITAL_CLEAR down to CAPITAL_SLOWEST at CAPITAL_KEEP; else 1.
 */
function offBody(cap, near, out) {
  const f = cap.flight, hull = cap.hull;
  forwardOf(f.quaternion, _dir);
  _ahead.copy(_dir).multiplyScalar(CAPITAL_LOOK).add(f.position);
  let body = null, least = CAPITAL_CLEAR;
  for (const b of near) {
    if (b.pos.distanceTo(_ahead) - hull.reach - b.harm >= least) continue; // its reach keeps it clear enough ahead
    const ahead = bodyGap(hull, _ahead, f.quaternion, b);
    if (ahead < least && ahead < bodyGap(hull, f.position, f.quaternion, b)) {
      body = b;
      least = ahead;
    }
  }
  if (!body) return 1;
  const close = Math.min(1, Math.max(0, (CAPITAL_CLEAR - least) / (CAPITAL_CLEAR - CAPITAL_KEEP)));
  _at.copy(f.position).sub(body.pos).normalize(); // out from it
  out.copy(_dir).addScaledVector(_at, -Math.min(0, _dir.dot(_at)));
  if (out.lengthSq() < 1e-6) rightOf(f.quaternion, out);
  out.normalize().addScaledVector(_at, close).normalize();
  return 1 - (1 - CAPITAL_SLOWEST) * close;
}

/** Pushes off a hull that lose this share of themselves to each other are at odds; what is lost counts this many times over along it, or a ship at speed turns too late. */
const AT_ODDS = 0.3, ALONG_HULL = 3;

/**
 * Push `out` away from capital ship `cap`'s hull along `ship`'s path over the next `lookahead` seconds, as the AI's
 * avoidance pushes off a rock: once the path comes within the ship's radius and `margin` (its reach) of a solid (the
 * gaps in its hull, its hangar slots among them, are no solid), points along the path no more than a reach apart (at
 * most AVOID_MOST) each push across the path, away from a solid they are within a reach of, harder the nearer and the
 * sooner. Where its path goes into the hull and they push against each other (a wall between two shelves, over it and under it)
 * they would hold it straight on: what of them is lost so turns it along the hull instead, bow or stern as it is already bound. Nothing while it is still
 * jumping in.
 */
export function hullAvoidance(ship, cap, lookahead, margin, strength, out) {
  if (arriving(cap)) return out;
  const pos = ship.flight.position, vel = ship.flight.velocity, speed = vel.length();
  if (speed < 1e-6) return out;
  const reach = ship.radius + margin;
  _end.copy(vel).multiplyScalar(lookahead).add(pos);
  const hull = cap.hull, { solids } = hull;
  if (!reachesSphere(pos, _end, cap.flight.position, hull.reach + reach * SQRT3)) return out;
  toLocal(cap, pos, _local);
  toLocal(cap, _end, _to);
  const near = solidsAlong(hull, _local, _to, reach, _nearby); // in the hull's order, as the pushes add up
  if (near === 0) return out; // nowhere near a solid: nothing to feel
  _dir.copy(vel).divideScalar(speed);
  const gaps = Math.min(AVOID_MOST - 1, Math.ceil((speed * lookahead) / reach));
  let pushed = 0, least = reach; // all the pushes' strengths, whichever way, and the nearest its path comes
  _sum.set(0, 0, 0);
  for (let k = 0; k <= gaps; k++) {
    const t = k / gaps;
    _at.copy(vel).multiplyScalar(t * lookahead).add(pos);
    if (_at.distanceTo(cap.flight.position) >= hull.reach + reach) continue;
    toLocal(cap, _at, _local); // once a point, not once a solid
    work.solids += near;
    for (let j = 0; j < near; j++) {
      const s = solids[_nearby[j]];
      if (_local.distanceTo(s.center) >= reach + s.extent) continue; // beyond its bounding sphere by a reach
      const gap = solidOut(s, _local, _n, reach);
      if (gap >= reach) continue;
      least = Math.min(least, gap);
      _n.applyQuaternion(cap.flight.quaternion);
      _n.addScaledVector(_dir, -_n.dot(_dir)); // across the path: head-on, a wall turns it aside rather than back
      if (_n.lengthSq() < 1e-6) upOf(ship.flight.quaternion, _n);
      const push = (1.2 - t) * (1 - Math.max(gap, 0) / reach) * strength;
      _sum.addScaledVector(_n.normalize(), push);
      pushed += push;
    }
  }
  const lost = pushed - _sum.length();
  if (least < 0 && lost > AT_ODDS * pushed) {
    forwardOf(cap.flight.quaternion, _n);
    const way = _n.dot(_dir) < 0 ? -1 : 1;
    if (_n.addScaledVector(_dir, -_n.dot(_dir)).lengthSq() > 1e-6) _sum.addScaledVector(_n.normalize(), way * ALONG_HULL * lost);
  }
  return out.add(_sum);
}
