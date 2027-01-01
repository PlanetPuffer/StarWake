// Arcade flight model. The ship turns on its local axes; velocity turns after the
// nose (drift), and speed chases the throttle or boost target, gained only along
// the nose. A hard contact knocks the ship: it tumbles for a moment, the pilot's
// controls and the velocity's turn are weak until it passes.
// Axes: forward = -Z, up = +Y, right = +X.
import { Quaternion, Vector3 } from 'three';
import { hypot2 } from './hypot.js';

export const FLIGHT_DEFAULTS = Object.freeze({
  maxSpeed: 60, minSpeed: 8, accel: 40, boostSpeed: 150,
  pitchRate: 1.9, yawRate: 1.6, rollRate: 2.6, alignRate: 2.2,
  boostMax: 100, boostDrain: 40, boostRefill: 22, boostRefillDelay: 0.7, boostMinStart: 20, boostFov: 18,
});

const THROTTLE_RATE = 0.8; // throttle units per second while W/S is held
const BOOST_ACCEL_FACTOR = 3;

/**
 * The brake (a control only the player's ship is given: `brake`): speed is lost at `rate` times the ship's ordinary
 * rate (times its `brake`, if its numbers have one), down to its least speed; in an atmosphere to `stall` times its stall speed, so a level ship never drops.
 */
export const BRAKE = Object.freeze({ rate: 2, stall: 1.1 });

/**
 * A knock lasts `base + perSeverity × severity` s. The pilot's controls and the velocity's turn onto the nose start
 * at `grip` of normal and ease back over it; the tumble starts at up to `spin` rad/s and decays at `spinDecay`/s.
 */
export const KNOCK = Object.freeze({ base: 0.25, perSeverity: 0.6, grip: 0.15, spin: 2.5, spinDecay: 4 });

const _q = new Quaternion();
const _fwd = new Vector3();
const _dir = new Vector3();
const _axis = new Vector3();

// These two, `inFrame` and `turn`, asked for at every step of every ship and of every way out one over ground looks for, are three.js's own sums with what is
// always nought left out: the same numbers to the last bit (but for the sign of a nought), at a third less of the cost.
export function forwardOf({ x, y, z, w }, out) {
  const p = -2 * y, q = 2 * x;
  return out.set(w * p - z * q, w * q + z * p, x * q - 1 - y * p);
}
export const rightOf = (q, out) => out.set(1, 0, 0).applyQuaternion(q);
export function upOf({ x, y, z, w }, out) {
  const p = -2 * z, q = 2 * x;
  return out.set(w * p + y * q, 1 + z * p - x * q, w * q - y * p);
}
/** `v` as whoever is turned as `q` has it, into `out`. */
function inFrame({ x, y, z, w }, v, out) {
  const p = 2 * (z * v.y - y * v.z), q = 2 * (x * v.z - z * v.x), r = 2 * (y * v.x - x * v.y);
  return out.set(v.x + w * p - y * r + z * q, v.y + w * q - z * p + x * r, v.z + w * r - x * q + y * p);
}
/** Turns `q` by `pitch` about its own X, then `yaw` about its Y, then `roll` about its Z (radians). */
function turn(q, pitch, yaw, roll) {
  let { x, y, z, w } = q, s = Math.sin(pitch / 2), c = Math.cos(pitch / 2), a = x, b = y;
  x = a * c + w * s;
  w = w * c - a * s;
  y = b * c + z * s;
  z = z * c - b * s;
  s = Math.sin(yaw / 2);
  c = Math.cos(yaw / 2);
  a = x;
  b = y;
  x = a * c - z * s;
  z = z * c + a * s;
  y = b * c + w * s;
  w = w * c - b * s;
  s = Math.sin(roll / 2);
  c = Math.cos(roll / 2);
  a = x;
  b = z;
  x = a * c + y * s;
  y = y * c - a * s;
  z = b * c + w * s;
  w = w * c - b * s;
  const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  q.set(x * l, y * l, z * l, w * l);
}

/** The tuning's flight keys each ship stat multiplies. */
const SHIP_FLIGHT = Object.entries({
  speed: ['maxSpeed', 'boostSpeed', 'accel'], turn: ['pitchRate', 'yawRate', 'rollRate'], boost: ['boostMax', 'boostRefill'],
  boostSpeed: ['boostSpeed'], boostRefill: ['boostRefill'],
});

/**
 * `params` (a tuning's numbers) with a ship's multipliers (`{ speed, turn, boost, boostSpeed, boostRefill }`) on its
 * flight keys, into `out`; a key two of them name (the boost's top speed: speed and boostSpeed; its refill: boost and
 * boostRefill) takes both. A new one is spread, not assigned to key by key: past some sixteen keys that makes a dictionary
 * of it, and every number a flight step reads of it is then looked up.
 */
export function scaledParams(params, ship, into = null) {
  const out = into ? Object.assign(into, params) : { ...params };
  for (const [stat, keys] of SHIP_FLIGHT) for (const k of keys) out[k] *= ship[stat];
  return out;
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** How far `speed` is from the least speed (0) to the top speed without boost (1), and flat past either. */
export const speedShare = (speed, p) => (p.maxSpeed > p.minSpeed ? clamp01((speed - p.minSpeed) / (p.maxSpeed - p.minSpeed)) : Number(speed > p.maxSpeed));

export function createFlightState({ position, quaternion, params = FLIGHT_DEFAULTS } = {}) {
  const state = {
    position: position ? position.clone() : new Vector3(),
    quaternion: quaternion ? quaternion.clone() : new Quaternion(),
    velocity: new Vector3(),
    throttle: 0.5,
    boost: params.boostMax,
    boosting: false,
    boostLatch: false, // set when a boost press fails or runs dry; cleared on release
    refillTimer: 0,
    knock: 0,          // seconds of knock left
    knockMax: 0,       // the knock's full length
    spin: new Vector3(), // the tumble: angular velocity in world space, rad/s
    slides: false,     // flown last where its mind set, whatever way its nose points (see below)
    held: false,       // pushed off something that never breaks since it last flew (see stepAtmosphere)
  };
  forwardOf(state.quaternion, state.velocity).multiplyScalar(lerp(params.minSpeed, params.maxSpeed, state.throttle));
  return state;
}

/** `braking` ends a boost, and spends a press held through it: it boosts only once let go and pressed again. */
function stepBoost(s, pressed, braking, p, dt) {
  if (!pressed) s.boostLatch = false;
  else if (braking) s.boostLatch = true;
  if (s.boosting && (!pressed || braking)) {
    s.boosting = false;
    s.refillTimer = p.boostRefillDelay;
  } else if (!s.boosting && pressed && !s.boostLatch) {
    if (s.boost >= p.boostMinStart) s.boosting = true;
    else s.boostLatch = true;
  }

  if (s.boosting) {
    s.boost -= p.boostDrain * dt;
    if (s.boost <= 0) {
      s.boost = 0;
      s.boosting = false;
      s.boostLatch = true;
      s.refillTimer = p.boostRefillDelay;
    }
  } else if (s.refillTimer > 0) {
    s.refillTimer -= dt;
  } else {
    s.boost = Math.min(p.boostMax, s.boost + p.boostRefill * dt);
  }
}

const AUTOPILOT_GAIN = 6;  // full turn rate until within ~10° of the aim, then easing in
const BANK = 25 * Math.PI / 180; // lean into turns at full yaw

/**
 * Flight in a planet's atmosphere (see stepAtmosphere): `gravity` u/s² down; lift is full from `stall` of the top
 * speed up; yaw turns at `yaw` of its space rate; below the stall speed the controls keep `authority` at least and
 * the nose turns toward the falling velocity at up to `weathervane` rad/s; the autopilot banks up to `bank`.
 */
export const ATMOSPHERE = Object.freeze({ gravity: 30, stall: 0.4, yaw: 0.5, authority: 0.3, weathervane: 1.5, rest: 3, bank: 60 * Math.PI / 180 });

/** The share of full lift at `speed`: it grows with the square of the speed up to the stall speed. */
export const liftOf = (speed, p) => Math.min(1, (speed / (p.maxSpeed * ATMOSPHERE.stall)) ** 2);
const _inv = new Quaternion();
const _local = new Vector3();
const clamp1 = (v) => (v < -1 ? -1 : v > 1 ? 1 : v);

/**
 * Autopilot: pitch/yaw/roll commands (each in [-1, 1]) that turn the nose onto
 * `aimDir` and the ship's up onto `aimUp`, banking a little into turns. The
 * commands shrink with the remaining angle, so the nose eases in and stops on
 * the aim instead of overshooting it. `bank` is the lean at full yaw; the commands go in `out`.
 */
export function steerTo(s, aimDir, aimUp, gain = AUTOPILOT_GAIN, bank = BANK, out = { pitch: 0, yaw: 0, roll: 0 }) {
  inFrame(s.quaternion, aimDir, _local);
  const ahead = -_local.z;
  const yaw = clamp1(Math.atan2(_local.x, ahead) * gain);
  const pitch = clamp1(Math.atan2(_local.y, hypot2(_local.x, ahead)) * gain);
  inFrame(s.quaternion, aimUp, _local); // the wanted up, in the ship's frame
  out.pitch = pitch;
  out.yaw = yaw;
  out.roll = hypot2(_local.x, _local.y) < 1e-6 ? 0 : clamp1((Math.atan2(_local.x, _local.y) + yaw * bank) * gain);
  return out;
}

/** A great ship's or a pilot's helm: full turn until within this many of its radians of the way wanted, then easing in. */
export const STEER_GAIN = 2.5;
const CLIMB_GAIN = 0.6; // a ship that comes about takes up its climb this much of what is left a second…
export const CLIMB_MOST = (18 * Math.PI) / 180; // …and is never asked for a steeper one, whatever is above, below or in its way: a great ship gains height on a long shallow climb

const UP = new Vector3(0, 1, 0);
const _nose = new Vector3(), _right = new Vector3();

/**
 * Pitch/yaw/roll commands for a great ship that comes about, at `q`, toward `way` (of length 1): it turns about the
 * upright, nose level with its climb, heeling `heel` radians into the turn. Turned about its own axes instead, a long
 * hull that is climbing rolls onto its side half way round. The one law its helm flies (ai.js) and its course forecasts
 * (course.js).
 */
export function uprightTo(q, way, { pitchRate, yawRate, rollRate, climbMost = CLIMB_MOST }, heel) {
  const nose = forwardOf(q, _nose);
  const off = Math.atan2(way.z * nose.x - way.x * nose.z, way.x * nose.x + way.z * nose.z); // round the upright: + to its right
  const turn = clamp1(off * STEER_GAIN), spin = -turn * yawRate; // radians a second about the world's up…
  _local.copy(UP).applyQuaternion(_inv.copy(q).invert()); // …which is this way in its own frame
  const climb = (Math.max(-climbMost, Math.min(climbMost, Math.asin(way.y))) - Math.asin(nose.y)) * CLIMB_GAIN;
  const lean = clamp1((rightOf(q, _right).y + Math.sin(turn * heel)) * 3);
  return {
    pitch: clamp1((spin * _local.x + climb) / pitchRate),
    yaw: clamp1((-spin * _local.y) / yawRate),
    roll: clamp1(lean - (spin * _local.z) / rollRate),
  };
}

/** The throttle control (a rate) that brings `f`'s throttle to what flies at `speed`, by `params`. */
export function throttleFor(f, params, speed) {
  const want = (speed - params.minSpeed) / (params.maxSpeed - params.minSpeed);
  return clamp1((want - f.throttle) * 5);
}

/**
 * A hard contact: `normal` is the surface's outward normal, `severity` 0–1. The nose is kicked away from the
 * surface (pitched up when it hit head-on). A knock in progress is only ever lengthened, and the tumble takes the
 * harder of the two kicks, so grinding along a surface does not wind it up.
 */
export function knockFlight(s, normal, severity) {
  const length = KNOCK.base + KNOCK.perSeverity * severity;
  if (length > s.knock) s.knock = s.knockMax = length;
  forwardOf(s.quaternion, _fwd);
  _axis.crossVectors(_fwd, normal); // turning about forward × normal swings the nose toward the normal
  if (_axis.lengthSq() < 1e-8) rightOf(s.quaternion, _axis);
  _axis.normalize().multiplyScalar(KNOCK.spin * severity);
  if (_axis.lengthSq() > s.spin.lengthSq()) s.spin.copy(_axis);
}

export function stepFlight(s, c, p, dt) {
  if (!(dt > 0)) return;
  fly(s, c, p, dt, 1, 1, 1, p.minSpeed);
}

/**
 * One step in a planet's atmosphere: the space step with yaw at ATMOSPHERE.yaw of its rate and, below the stall
 * speed, weaker controls and a velocity that follows the nose less; then gravity, less the lift the wings carry
 * (all of it level, none on their side or inverted); then, stalling, the nose turned toward the falling velocity.
 * What never breaks bears a ship lying on it (`held`) as its wings would; and one all but at rest there (under ATMOSPHERE.rest), sliding back, is
 * at rest, for its engine to start along its nose. Else it could never fly out of a dip again.
 */
export function stepAtmosphere(s, c, p, dt) {
  if (!(dt > 0)) return;
  const lift = s.held ? 1 : liftOf(s.velocity.length(), p);
  if (s.held && s.velocity.length() < ATMOSPHERE.rest && s.velocity.dot(forwardOf(s.quaternion, _fwd)) < 0) s.velocity.set(0, 0, 0);
  s.held = false;
  fly(s, c, p, dt, ATMOSPHERE.yaw, ATMOSPHERE.authority + (1 - ATMOSPHERE.authority) * lift, lift, Math.max(p.minSpeed, p.maxSpeed * ATMOSPHERE.stall * BRAKE.stall));
  upOf(s.quaternion, _dir);
  s.velocity.y -= ATMOSPHERE.gravity * (1 - lift * Math.max(0, _dir.y)) * dt;
  const speed = s.velocity.length();
  if (lift < 1 && speed > 1e-6) {
    forwardOf(s.quaternion, _fwd);
    _dir.copy(s.velocity).divideScalar(speed);
    const off = _fwd.angleTo(_dir);
    _axis.crossVectors(_fwd, _dir);
    if (off > 1e-6 && _axis.lengthSq() > 1e-12) {
      s.quaternion.premultiply(_q.setFromAxisAngle(_axis.normalize(), Math.min(off, ATMOSPHERE.weathervane * (1 - lift) * dt))).normalize();
    }
  }
}

/**
 * The flight step: yaw scaled by `yawScale`, the pilot's controls by `authority`, and the velocity's turn onto the
 * nose by `align` (all 1 in space). The brake, held, slows the ship to `brakeTo`, or to the throttle's speed if that
 * is less, and leaves the throttle where it is set.
 */
function fly(s, c, p, dt, yawScale, authority, align, brakeTo) {

  // The tumble from a knock, in world space, decaying; the pilot's turns below work against it with what grip is left.
  const w = s.spin.length();
  if (w > 1e-4) {
    s.quaternion.premultiply(_q.setFromAxisAngle(_axis.copy(s.spin).divideScalar(w), w * dt));
    s.spin.multiplyScalar(Math.exp(-KNOCK.spinDecay * dt));
  } else s.spin.set(0, 0, 0);

  let grip = 1;
  if (s.knock > 0) {
    grip = lerp(1, KNOCK.grip, s.knock / s.knockMax);
    s.knock = Math.max(0, s.knock - dt);
  }

  // Rotate on local axes: pitch about +X, yaw right = negative about +Y, roll right = negative about +Z.
  const control = grip * authority;
  turn(s.quaternion, c.pitch * control * p.pitchRate * dt, -c.yaw * yawScale * control * p.yawRate * dt, -c.roll * control * p.rollRate * dt);

  s.throttle = clamp01(s.throttle + c.throttle * THROTTLE_RATE * dt);
  const braking = c.brake === true;
  stepBoost(s, c.boost, braking, p, dt);

  // Slid where its mind sets (`c.drift`, a velocity: a great ship that keeps its face on you), its velocity eases there
  // at its acceleration, whatever way its nose points; its throttle then only lights its engines.
  s.slides = !!c.drift;
  if (s.slides) {
    const gap = _dir.copy(c.drift).sub(s.velocity).length(), most = p.accel * dt;
    if (gap <= most) s.velocity.copy(c.drift);
    else s.velocity.addScaledVector(_dir, most / gap);
    s.position.addScaledVector(s.velocity, dt);
    return;
  }

  const cruise = lerp(p.minSpeed, p.maxSpeed, s.throttle);
  const target = s.boosting ? p.boostSpeed : braking ? Math.min(cruise, brakeTo) : cruise;
  const accel = s.boosting ? p.accel * BOOST_ACCEL_FACTOR : p.accel;
  let speed = s.velocity.length();

  // The velocity turns toward the nose by a share of the angle between them; turning by angle, not by a lerp of
  // the two directions, also brings round a velocity pointing straight back (a head-on bounce).
  forwardOf(s.quaternion, _fwd);
  if (speed < 1e-6) _dir.copy(_fwd);
  else _dir.copy(s.velocity).divideScalar(speed);
  const off = _dir.angleTo(_fwd);
  if (off > 1e-6) {
    _axis.crossVectors(_dir, _fwd);
    if (_axis.lengthSq() < 1e-12) upOf(s.quaternion, _axis); // straight back: come round over the top
    _dir.applyAxisAngle(_axis.normalize(), off * (1 - Math.exp(-p.alignRate * grip * align * dt)));
  }

  // The engines push along the nose, so speed is gained only as far as the velocity points that way; a ship
  // knocked backwards does not speed up tail-first.
  const ahead = Math.max(0, _dir.dot(_fwd));
  speed = speed < target ? Math.min(target, speed + accel * ahead * dt) : Math.max(target, speed - accel * (braking ? BRAKE.rate * (p.brake ?? 1) : 1) * dt);

  s.velocity.copy(_dir).multiplyScalar(speed);
  s.position.addScaledVector(s.velocity, dt);
}
