// The course a great ship flies round the player (the boss presence design, §2): straight, committed legs past them at
// arm's length, its engines opened onto each and eased for the turn between. A leg runs to a point further round the
// player from where they were as it began, and is not re-aimed as they move; it is flown out, or left for a new one
// once they have moved far from there, or come into its way. Its numbers are a spec, its role's (`course` in ai.js
// ROLE_STATS) or one a moment of its fight flies: `reach`, how far from the player a leg ends; `round`, how far round
// them (radians); `moved`, how far they may go from where a leg found them; `run` and `turn`, its speeds along a leg and
// in the turn between (its top speed is kept for catching up). Pure but for the ship's own `ai.course`: ai.js steers by
// its `dir` and `speed`.
import { Vector3 } from 'three';
import { forwardOf } from './flight.js';

const ONTO = (20 * Math.PI) / 180;   // its nose this near the leg, its engines open: it is on the straight…
const OFF = (30 * Math.PI) / 180;    // …until it is this far off it
const CORNER = 90;     // a leg ends this short of its point, so the turn swings through it…
const EASE = 90;       // …and the engines ease this long before that
const BEHIND = 200;    // the player this much farther off than a leg ends: it makes its top speed after them
const CLIMB = Math.tan((15 * Math.PI) / 180); // a leg climbs or dives no steeper than this to the player's level: a great ship does not dive
const BERTH = 90;      // it passes no nearer the player than this past its own radius…
const SWING = 100;     // …nor a body's harm than this: the turn's room
const EDGE = 120;      // a leg ends this far inside the arena
const REST = 3;        // s it keeps a leg the player has come into the way of before it looks for another
const WAYS = [1, 0.7, 1.35, 0.4, 1.7]; // shares of `round` tried, the first with room each way taken…
const STEP = 1, STEPS = 30; // a leg is looked at this far on, s and steps of it
const PASSING = 60;    // they fly across its line this fast before it goes the other way than its nose is on, to pass them
const LEAN = 0.2;      // less than this of a level way to go on (it is over them, or its nose across their line): its axis gives one

const _at = new Vector3(), _nose = new Vector3(), _vel = new Vector3();
const _b = new Vector3(), _a = new Vector3(), _p = new Vector3(), _v = new Vector3(), _w = new Vector3();

/** A course not yet begun. `run`: on the straight; `legs` counts them; `phase` is the boss's phase as the leg began. */
export const createCourse = () => ({ from: new Vector3(), to: new Vector3(), dir: new Vector3(), speed: 0, run: false, legs: 0, phase: 0, spec: null, age: 0 });

/** How near the segment from `a` to `b` passes `p`. */
function passes(a, b, p) {
  _v.copy(b).sub(a);
  const t = Math.min(1, Math.max(0, _w.copy(p).sub(a).dot(_v) / Math.max(1e-9, _v.lengthSq())));
  return _v.multiplyScalar(t).add(a).distanceTo(p);
}

/**
 * The room a leg of `ship`'s to `to` leaves past what it asks (below 0: short of it) of the arena's edge, the bodies'
 * harm and the player at `mark`, along the way it would really fly there: its turn onto the leg swings wide, its path
 * following its nose late (its flight's own turn rate and `alignRate`), so that is flown out here a step at a time.
 */
function roomFor(ship, to, mark, spec, { yawRate, alignRate }, sim) {
  const f = ship.flight, follow = 1 - Math.exp(-alignRate * STEP);
  const asks = (at) => {
    let room = Math.min(sim.plan.arena - EDGE - at.length(), at.distanceTo(mark) - BERTH);
    for (const b of sim.bodies) room = Math.min(room, at.distanceTo(b.pos) - b.harm - SWING);
    return room - ship.radius;
  };
  const at = _at.copy(f.position), nose = forwardOf(f.quaternion, _nose), vel = _vel.copy(f.velocity);
  let room = Infinity;
  for (let k = 0; k < STEPS; k++) {
    _w.copy(to).sub(at);
    if (_w.length() < CORNER) break;
    _w.normalize();
    const off = nose.angleTo(_w), turn = yawRate * STEP;
    if (off <= turn) nose.copy(_w);
    else nose.lerp(_w, turn / off).normalize();
    vel.addScaledVector(_v.copy(nose).multiplyScalar(off < ONTO ? spec.run : spec.turn).sub(vel), follow);
    at.addScaledVector(vel, STEP);
    room = Math.min(room, asks(at));
  }
  return room === Infinity ? asks(at) : room;
}

/** `v` level and of length 1, or level along `ship`'s own axis, or any way, where there is too little of it. */
function level(v, ship) {
  if (v.setY(0).length() < LEAN) v.copy(ship.ai.axis).setY(0);
  if (v.length() < LEAN) v.set(1, 0, 0);
  return v.normalize();
}

/**
 * Begin a leg round the player at `mark`, flying at `going`: on the way it heads, or the way that passes them, `round`
 * further, or the first other with room, or the one with most. Legs are laid on the level, each climbing or diving
 * gently toward the player's.
 */
function begin(course, ship, mark, going, spec, params, sim) {
  const f = ship.flight;
  level(_b.copy(f.position).sub(mark).divideScalar(spec.reach), ship);
  _a.set(-_b.z, 0, _b.x); // across the line to it: the way its nose is on, or past them as they fly the other way
  if (forwardOf(f.quaternion, _v).dot(_a) < going.dot(_a) / PASSING) _a.negate();
  let most = -Infinity;
  for (const side of [1, -1]) for (const share of WAYS) {
    if (most >= 0) break;
    const angle = side * share * spec.round;
    _p.copy(mark).addScaledVector(_b, spec.reach * Math.cos(angle)).addScaledVector(_a, spec.reach * Math.sin(angle));
    const climb = CLIMB * Math.hypot(_p.x - f.position.x, _p.z - f.position.z);
    _p.y = Math.min(f.position.y + climb, Math.max(f.position.y - climb, mark.y));
    const room = roomFor(ship, _p, mark, spec, params, sim);
    if (room > most) {
      most = room;
      course.to.copy(_p);
    }
  }
  course.from.copy(mark);
  course.spec = spec;
  course.phase = ship.phase;
  course.age = 0;
  course.legs++;
}

/**
 * `ship`'s course a step on round the player at `mark`, flying at `going`, to `spec`'s numbers and turning as its
 * flight's `params` say: sets `dir`, the way to steer, and `speed`. A new leg begins as the last is flown out, once the player has gone
 * `moved` from where it found them or come into its way, and as the boss's phase or its `spec` changes.
 */
export function stepCourse(course, ship, mark, going, spec, params, sim, dt) {
  const at = ship.flight.position;
  course.age += dt;
  _v.copy(course.to).sub(at);
  const left = _v.dot(course.dir);
  const crossed = course.age > REST && left > 0 && passes(at, course.to, mark) < ship.radius + BERTH && _w.copy(mark).sub(at).dot(course.dir) > 0;
  if (course.spec !== spec || left < CORNER || crossed || course.phase !== ship.phase || course.from.distanceTo(mark) > spec.moved) {
    begin(course, ship, mark, going, spec, params, sim);
  }
  course.dir.copy(course.to).sub(at);
  const far = course.dir.length();
  if (far > 1e-6) course.dir.divideScalar(far);
  const off = forwardOf(ship.flight.quaternion, _a).angleTo(course.dir);
  course.run = off < (course.run ? OFF : ONTO);
  course.speed = !course.run ? spec.turn : at.distanceTo(mark) > spec.reach + BEHIND ? Infinity : far > CORNER + EASE ? spec.run : spec.turn;
}
