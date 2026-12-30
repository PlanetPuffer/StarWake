// The course a great ship flies round the player (the boss presence design, §2): straight, committed legs past them at
// arm's length, its engines opened onto each and eased for the turn between. A leg runs to a point further round the
// player from where they were as it began, and is not re-aimed as they move; it is flown out, or left for a new one
// once they have moved far from there, or come into its way. Its numbers are a spec, its role's (`course` in ai.js
// ROLE_STATS) or one a moment of its fight flies: `reach`, how far from the player a leg ends; `round`, how far round
// them (radians); `moved`, how far they may go from where a leg found them; `run` and `turn`, its speeds along a leg and
// in the turn between (its top speed is kept for catching up); `swing`, the room its turn asks of a body, for a great
// ship that turns wider than most; `wide`, half its beam, for a ship far longer than it is wide, whose room is then
// asked at its bow, middle and stern (and between, see HULL) instead of of a ball round it all; `slow`, the speed it turns at where no way has room at `turn`; `deck`, how wide, high and long the room over its deck is, for one so big that a
// player flies low over it (see aboard). Among the great pieces of a dead fleet one flies by wreckcourse.js instead. Pure but for the ship's own `ai.course`: ai.js steers by
// its `dir` and `speed`. With `about`, a leg flown out it comes about (see begin), turning about the upright and
// heeling `heel` radians into the turn (flight.js uprightTo).
import { Quaternion, Vector3 } from 'three';
import { createFlightState, forwardOf, stepFlight, throttleFor, uprightTo } from './flight.js';

const ONTO = (20 * Math.PI) / 180;   // its nose this near the leg, its engines open: it is on the straight…
const OFF = (30 * Math.PI) / 180;    // …until it is this far off it
export const CORNER = 90;     // a leg ends this short of its point, so the turn swings through it…
const EASE = 90;       // …and the engines ease this long before that
export const BEHIND = 200;    // the player this much farther off than a leg ends: it makes its top speed after them
const CLIMB = Math.tan((15 * Math.PI) / 180); // it climbs or dives no steeper than this to the player's level: a great ship does not dive
export const BERTH = 90;      // it passes no nearer the player than this past its own side…
const YIELD = 5;       // …and with no way that has room, being short of that counts this many times being short of any other: it crowds them last
const SWING = 100;     // …nor a body's harm than this: the turn's room, unless its spec's `swing` asks more
const EDGE = 120;      // a leg ends this far inside the arena
const OVERRUN = 250;   // …and leaves all that room this far straight on past its end too: the turn off it swings as wide
const HULL = 200;      // a ship far longer than it is wide is asked at its bow, middle and stern, and at no more than this between them: it hides nobody beside it
export const REST = 3;        // s it keeps a leg the player has come into the way of before it looks for another
const WAYS = [1, 0.7, 1.35, 0.4, 1.7]; // shares of `round` tried, the first with room each way taken…
const REACHES = [1];                   // …at these shares of `reach` from the player:
const REACHES_ABOUT = [1, 1.3];        // a ship that comes about, with no way that has room there, looks farther out before it crowds anyone
const WAY_AHEAD = 450;  // the player in its way counts this far ahead
const STEP = 1, STEPS = 60; // a leg is looked at this far on, s and steps of it: to its end, from as far off as it arrives
const PARTS = 4;       // …a ship that comes about flown this many times a step, by its own helm
const HELD = 10;        // …and a heading held off a leg this many
const PASSING = 60;    // they fly across its line this fast before it goes the other way than its nose is on, to pass them
const LEAN = 0.2;      // less than this of a level way to go on (it is over them, or its nose across their line): its axis gives one

const AFT = new Vector3(0, 0, 1); // its long axis, which it rolls about
const _at = new Vector3(), _nose = new Vector3(), _vel = new Vector3();
const _inv = new Quaternion();
const _ghost = createFlightState(); // a ship flown ahead of itself…
const _b = new Vector3(), _a = new Vector3(), _p = new Vector3(), _v = new Vector3(), _w = new Vector3(), _axis = new Vector3();

/** A course not yet begun. `run`: on the straight; `legs` counts them; `phase` is the boss's phase as the leg began. */
export const createCourse = () => ({
  from: new Vector3(), to: new Vector3(), dir: new Vector3(), speed: 0, run: false, slow: false, legs: 0, phase: 0, spec: null, age: 0,
  start: new Vector3(), route: [], sought: new Vector3(), draws: false, waited: 0, haste: 0, flies: null, hasty: {}, steady: false, // among great pieces (wreckcourse.js)
  // For a great ship that comes about (`about` in its spec): the side they were on for the last leg (1 its right, -1 its
  // left), how hard it is turning (0 to 1), and which sides it has something to show on.
  shown: 1, turning: 0, armed: { 1: true, [-1]: true },
});

/** The way from `at` to `to`, into `out` and of length 1, climbing or diving no steeper than `climb`; returns how far on the level. */
export function toward(at, to, out, climb = CLIMB) {
  out.copy(to).sub(at);
  const far = Math.hypot(out.x, out.z);
  out.y = Math.min(climb * far, Math.max(-climb * far, out.y));
  if (out.lengthSq() > 1e-9) out.normalize();
  return far;
}

/** How near the segment from `a` to `b` passes `p`. */
export function passes(a, b, p) {
  _v.copy(b).sub(a);
  const t = Math.min(1, Math.max(0, _w.copy(p).sub(a).dot(_v) / Math.max(1e-9, _v.lengthSq())));
  return _v.multiplyScalar(t).add(a).distanceTo(p);
}

/**
 * `course`'s straight and speed for a ship at `at`, its nose along `nose`, `far` on the level short of its leg's end,
 * the player at `mark` (null: none to make after).
 */
export function pace(course, spec, at, nose, mark, far) {
  const off = nose.angleTo(course.dir);
  course.run = off < (course.run ? OFF : ONTO);
  course.turning = spec.about ? Math.min(1, off / OFF) : 0;
  course.speed = !course.run ? (course.slow ? spec.slow : spec.turn)
    : mark && at.distanceTo(mark) > spec.reach + BEHIND ? Infinity : far > CORNER + EASE ? spec.run : spec.turn;
}

const _leg = createCourse(); // …and the leg it flies there

/**
 * The way `ship` would fly a leg to `to` with nothing in its way: `see(at, nose)` each STEP on from where it is now (not
 * where it is: every way starts there, so it would tell none from another), till it gets there or `steps` are up. Returns how it ends: `{ at, nose }`. A ship that comes about is flown by its own
 * helm and flight (flight.js uprightTo and stepFlight), at the speeds of `pace`; any other swings its nose onto the leg
 * at its yaw rate, its path following late (`alignRate`), at `turning` off it and `spec.run` on it.
 */
export function flyAhead(ship, to, mark, spec, params, see, steps = STEPS, turning = spec.turn) {
  const f = ship.flight;
  if (spec.about) {
    const s = _ghost, leg = _leg;
    s.position.copy(f.position);
    s.quaternion.copy(f.quaternion);
    s.velocity.copy(f.velocity);
    s.spin.copy(f.spin);
    Object.assign(s, { throttle: f.throttle, knock: f.knock, knockMax: f.knockMax });
    Object.assign(leg, { run: ship.ai.course.run, slow: turning !== spec.turn });
    const nose = forwardOf(s.quaternion, _nose);
    for (let k = 0; k < steps * PARTS; k++) {
      const far = toward(s.position, to, leg.dir);
      if (far < CORNER) break;
      pace(leg, spec, s.position, nose, mark, far);
      const c = uprightTo(s.quaternion, leg.dir, params, spec.heel);
      c.throttle = throttleFor(s, params, Math.min(leg.speed, params.maxSpeed));
      stepFlight(s, c, params, STEP / PARTS);
      forwardOf(s.quaternion, nose);
      if ((k + 1) % PARTS === 0) see(s.position, nose);
    }
    return { at: s.position, nose };
  }
  const follow = 1 - Math.exp(-params.alignRate * STEP);
  const at = _at.copy(f.position), nose = forwardOf(f.quaternion, _nose), vel = _vel.copy(f.velocity);
  for (let k = 0; k < steps; k++) {
    if (toward(at, to, _w) < CORNER) break;
    const off = nose.angleTo(_w), turn = params.yawRate * STEP;
    if (off <= turn) nose.copy(_w);
    else {
      _axis.crossVectors(nose, _w);
      if (_axis.lengthSq() < 1e-9) _axis.set(0, 1, 0); // dead astern: it comes about on the level
      nose.applyAxisAngle(_axis.normalize(), turn);
    }
    vel.addScaledVector(_v.copy(nose).multiplyScalar(off < ONTO ? spec.run : turning).sub(vel), follow);
    at.addScaledVector(vel, STEP);
    see(at, nose);
  }
  return { at, nose };
}

/**
 * The room a leg of `ship`'s to `to` leaves past what it asks (below 0: short of it) of the arena's edge, the bodies'
 * harm and the player at `mark`, along the way it would really fly there (see flyAhead), and OVERRUN past its end: a
 * leg that ends nose on to a body leaves no next one clear of it. With no `mark`, the room of bodies and the edge alone,
 * over `steps` of it.
 */
function roomFor(ship, to, mark, spec, params, sim, steps, turning) {
  const wide = halfBeam(ship, spec), long = ship.radius - wide, each = Math.ceil(long / HULL);
  let least = Infinity;
  const asks = (at, nose) => {
    let room = Infinity, berth = Infinity;
    for (let k = -each; k <= each; k++) {
      _w.copy(at).addScaledVector(nose, k && (k / each) * long);
      room = Math.min(room, sim.plan.arena - EDGE - _w.length());
      for (const b of sim.bodies) room = Math.min(room, _w.distanceTo(b.pos) - b.harm - (spec.swing ?? SWING));
      if (mark) berth = Math.min(berth, _w.distanceTo(mark) - BERTH - wide);
    }
    least = Math.min(least, room - wide, berth < 0 ? berth * YIELD : berth);
  };
  const end = flyAhead(ship, to, mark, spec, params, asks, steps, turning);
  asks(end.at, end.nose); // (where it is already, if it has no step to take)
  asks(end.at.addScaledVector(end.nose, OVERRUN), end.nose);
  return least;
}

/**
 * Whether `ship` has room of the bodies and the arena's edge to leave its leg and head along `way` (level, of length 1)
 * for as far as `far`, flying at `spec`'s speeds, and to turn off that again.
 */
export function roomAlong(ship, way, far, spec, params, sim) {
  _p.copy(ship.flight.position).addScaledVector(way, far + CORNER);
  return roomFor(ship, _p, null, spec, params, sim, HELD) >= 0;
}

/** Half `ship`'s beam, as its course's `spec` has it, or its radius. */
const halfBeam = (ship, spec) => spec.wide ?? ship.radius;

/** Whether the player at `mark` is ahead of `ship`, on `spec`'s course, along `way` (of length 1) and in its path, by the berth it gives them. */
export function inWay(ship, way, mark, spec) {
  const at = ship.flight.position;
  return _w.copy(mark).sub(at).dot(way) > 0 && passes(at, _p.copy(at).addScaledVector(way, WAY_AHEAD), mark) < halfBeam(ship, spec) + BERTH;
}

/** Whether `mark` is low over `ship`'s deck: in the room `deck` ([half as wide, how high, half as long], if it has one) over it, where they are not in its way. That room stays upright as it rolls (`ai.roll`, a Dreadnought's). */
export function aboard(ship, mark, deck) {
  if (!deck) return false;
  const { x, y, z } = _w.copy(mark).sub(ship.flight.position).applyQuaternion(_inv.copy(ship.flight.quaternion).invert()).applyAxisAngle(AFT, ship.ai.roll?.lean ?? 0);
  return Math.abs(x) < deck[0] && y > 0 && y < deck[1] && Math.abs(z) < deck[2];
}

/** `v` level and of length 1, or level along `ship`'s own axis, or any way, where there is too little of it. */
function level(v, ship) {
  if (v.setY(0).length() < LEAN) v.copy(ship.ai.axis).setY(0);
  if (v.length() < LEAN) v.set(1, 0, 0);
  return v.normalize();
}

/** The side of a leg flown `way` (level) that the player is on, `back` being the way from them to where it starts: 1 its right, -1 its left. */
export const sideOfLeg = (way, back) => (back.x * way.z - back.z * way.x >= 0 ? 1 : -1);

/**
 * Begin a leg round the player at `mark`, flying at `going`: on the way it heads, or the way that passes them, `round`
 * further, or the first other with room, or the one with most. Legs end on the player's level. With `about`, the last is
 * flown out by a ship that comes about: it goes back the other way, to show them its other side, unless that side has
 * nothing left to show.
 */
function begin(course, ship, mark, going, spec, params, sim, about) {
  const f = ship.flight;
  level(_b.copy(f.position).sub(mark).divideScalar(spec.reach), ship);
  _a.set(-_b.z, 0, _b.x); // across the line to it: the way its nose is on, or past them as they fly the other way
  if (forwardOf(f.quaternion, _v).dot(_a) < going.dot(_a) / PASSING) _a.negate();
  if (about) {
    const now = sideOfLeg(_a, _b), want = course.armed[-course.shown] ? -course.shown : course.shown;
    if (now !== want) _a.negate();
  }
  let most = -Infinity;
  for (const out of spec.about ? REACHES_ABOUT : REACHES) for (const slow of spec.slow ? [false, true] : [false]) for (const side of [1, -1]) for (const share of WAYS) {
    if (most >= 0) break;
    const angle = side * share * spec.round;
    _p.copy(mark).addScaledVector(_b, out * spec.reach * Math.cos(angle)).addScaledVector(_a, out * spec.reach * Math.sin(angle));
    const room = roomFor(ship, _p, mark, spec, params, sim, STEPS, slow ? spec.slow : spec.turn);
    if (room > most && (out === 1 || room >= 0)) { // farther out only for a way that has room
      most = room;
      course.slow = slow;
      course.to.copy(_p);
    }
  }
  course.shown = sideOfLeg(_v.copy(course.to).sub(f.position).setY(0), _b);
  course.from.copy(mark);
  course.spec = spec;
  course.phase = ship.phase;
  course.age = 0;
  course.legs++;
}

/**
 * `ship`'s course a step on round the player at `mark`, flying at `going`, to `spec`'s numbers and turning as its
 * flight's `params` say: sets `dir`, the way to steer, and `speed`. A new leg begins as the last is flown out, once the
 * player has gone `moved` from where it found them or come into its way (not low over its deck), as its point is missed, and as the boss's phase or its `spec` changes.
 */
export function stepCourse(course, ship, mark, going, spec, params, sim, dt) {
  const at = ship.flight.position;
  course.age += dt;
  const left = toward(at, course.to, course.dir);
  const crossed = course.age > REST && !aboard(ship, mark, spec.deck)
    && passes(at, _p.copy(at).addScaledVector(course.dir, left), mark) < halfBeam(ship, spec) + BERTH && _w.copy(mark).sub(at).dot(course.dir) > 0;
  // its point behind it and too near to come about onto: it would only circle it
  const missed = course.age > REST && left < (2 * spec.turn) / params.yawRate && forwardOf(ship.flight.quaternion, _a).dot(course.dir) < 0;
  if (course.spec !== spec || left < CORNER || missed || crossed || course.phase !== ship.phase || course.from.distanceTo(mark) > spec.moved) {
    begin(course, ship, mark, going, spec, params, sim, spec.about && course.spec === spec && left < CORNER);
  }
  const far = toward(at, course.to, course.dir);
  pace(course, spec, at, forwardOf(ship.flight.quaternion, _a), mark, far);
}
