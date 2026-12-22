// The course a great ship flies round the player (the boss presence design, §2): straight, committed legs past them at
// arm's length, its engines opened onto each and eased for the turn between. A leg runs to a point further round the
// player from where they were as it began, and is not re-aimed as they move; it is flown out, or left for a new one
// once they have moved far from there, or come into its way. Its numbers are its role's (`course` in ai.js ROLE_STATS):
// `reach`, how far from the player a leg ends; `round`, how far round them (radians); `moved`, how far they may go from
// where a leg found them; `run` and `turn`, its speeds along a leg and in the turn between (its top speed is kept for
// catching up). Pure but for the ship's own `ai.course`: ai.js steers by its `dir` and `speed`.
import { Vector3 } from 'three';
import { forwardOf } from './flight.js';

const ONTO = (20 * Math.PI) / 180;   // its nose this near the leg, its engines open: it is on the straight…
const OFF = (30 * Math.PI) / 180;    // …until it is this far off it
const CORNER = 90;     // a leg ends this short of its point, so the turn swings through it…
const EASE = 90;       // …and the engines ease this long before that
const BEHIND = 200;    // the player this much farther off than a leg ends: it makes its top speed after them
const LEVEL = 0.5;     // each leg keeps this share of the climb of the one before, so its rounds settle level
const BERTH = 90;      // it passes no nearer the player than this past its own radius…
const SWING = 100;     // …nor a body's harm than this: the turn's room
const EDGE = 120;      // a leg ends this far inside the arena
const REST = 3;        // s it keeps a leg the player has come into the way of before it looks for another
const WAYS = [1, 0.7, 1.35, 0.4, 1.7]; // shares of `round` tried, the first with room each way taken…
const STEP = 1, STEPS = 30; // a leg is looked at this far on, s and steps of it
const LEAN = 0.2;      // a heading less than this across the player's line gives no way round: its axis does

const _at = new Vector3(), _nose = new Vector3(), _vel = new Vector3();
const _b = new Vector3(), _a = new Vector3(), _p = new Vector3(), _v = new Vector3(), _w = new Vector3();

/** A course not yet begun. `run`: on the straight; `legs` counts them; `phase` is the boss's phase as the leg began. */
export const createCourse = () => ({ from: new Vector3(), to: new Vector3(), dir: new Vector3(), speed: 0, run: false, legs: 0, phase: 0, reach: 0, age: 0 });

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
function roomFor(ship, to, mark, { course: spec, flight: { yawRate, alignRate } }, sim) {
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

/** Begin a leg round the player at `mark`: on the way it heads, `round` further, or the first other with room, or the one with most. */
function begin(course, ship, mark, stats, reach, sim) {
  const f = ship.flight;
  _b.copy(f.position).sub(mark);
  if (_b.lengthSq() < 1e-6) _b.copy(ship.ai.axis);
  _b.normalize();
  forwardOf(f.quaternion, _a).addScaledVector(_b, -_a.dot(_b));
  if (_a.length() < LEAN) _a.crossVectors(_b, ship.ai.axis);
  if (_a.length() < LEAN) _a.set(_b.y, -_b.x, 0); // its axis along the line too: any way across
  _a.y *= LEVEL;
  _a.addScaledVector(_b, -_a.dot(_b)).normalize();
  let most = -Infinity;
  for (const side of [1, -1]) for (const share of WAYS) {
    if (most >= 0) break;
    const angle = side * share * stats.course.round;
    _p.copy(mark).addScaledVector(_b, reach * Math.cos(angle)).addScaledVector(_a, reach * Math.sin(angle));
    const room = roomFor(ship, _p, mark, stats, sim);
    if (room > most) {
      most = room;
      course.to.copy(_p);
    }
  }
  course.from.copy(mark);
  course.reach = reach;
  course.phase = ship.phase;
  course.age = 0;
  course.legs++;
}

/**
 * `ship`'s course a step on round the player at `mark` (`stats`: its role's, its `course` and `flight`), its legs ending `reach` off them: sets `dir`, the way to steer,
 * and `speed`. A new leg begins as the last is flown out, once the player has gone `moved` from where it found them or
 * come into its way, and as the boss's phase or its `reach` changes.
 */
export function stepCourse(course, ship, mark, stats, reach, sim, dt) {
  const spec = stats.course;
  const at = ship.flight.position;
  course.age += dt;
  _v.copy(course.to).sub(at);
  const left = _v.dot(course.dir);
  const crossed = course.age > REST && left > 0 && passes(at, course.to, mark) < ship.radius + BERTH && _w.copy(mark).sub(at).dot(course.dir) > 0;
  if (course.legs === 0 || left < CORNER || crossed || course.phase !== ship.phase || course.reach !== reach
    || course.from.distanceTo(mark) > spec.moved) begin(course, ship, mark, stats, reach, sim);
  course.dir.copy(course.to).sub(at);
  const far = course.dir.length();
  if (far > 1e-6) course.dir.divideScalar(far);
  const off = forwardOf(ship.flight.quaternion, _a).angleTo(course.dir);
  course.run = off < (course.run ? OFF : ONTO);
  course.speed = !course.run ? spec.turn : at.distanceTo(mark) > reach + BEHIND ? Infinity : far > CORNER + EASE ? spec.run : spec.turn;
}
