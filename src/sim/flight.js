// Arcade flight model. The ship turns on its local axes; velocity chases the
// nose (drift), speed chases the throttle or boost target.
// Axes: forward = -Z, up = +Y, right = +X.
import { Quaternion, Vector3 } from 'three';

export const FLIGHT_DEFAULTS = Object.freeze({
  maxSpeed: 60, minSpeed: 8, accel: 40, boostSpeed: 150,
  pitchRate: 1.9, yawRate: 1.6, rollRate: 2.6, alignRate: 2.2,
  boostMax: 100, boostDrain: 40, boostRefill: 22, boostRefillDelay: 0.7, boostMinStart: 20, boostFov: 18,
});

const THROTTLE_RATE = 0.8; // throttle units per second while W/S is held
const BOOST_ACCEL_FACTOR = 3;

const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);
const AXIS_Z = new Vector3(0, 0, 1);
const _q = new Quaternion();
const _fwd = new Vector3();
const _dir = new Vector3();

export const forwardOf = (q, out) => out.set(0, 0, -1).applyQuaternion(q);
export const rightOf = (q, out) => out.set(1, 0, 0).applyQuaternion(q);
export const upOf = (q, out) => out.set(0, 1, 0).applyQuaternion(q);

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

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
  };
  forwardOf(state.quaternion, state.velocity).multiplyScalar(lerp(params.minSpeed, params.maxSpeed, state.throttle));
  return state;
}

function stepBoost(s, pressed, p, dt) {
  if (!pressed) s.boostLatch = false;
  if (s.boosting && !pressed) {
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
const _inv = new Quaternion();
const _local = new Vector3();
const clamp1 = (v) => (v < -1 ? -1 : v > 1 ? 1 : v);

/**
 * Autopilot: pitch/yaw/roll commands (each in [-1, 1]) that turn the nose onto
 * `aimDir` and the ship's up onto `aimUp`, banking a little into turns. The
 * commands shrink with the remaining angle, so the nose eases in and stops on
 * the aim instead of overshooting it.
 */
export function steerTo(s, aimDir, aimUp, gain = AUTOPILOT_GAIN) {
  _inv.copy(s.quaternion).invert();
  _local.copy(aimDir).applyQuaternion(_inv);
  const ahead = -_local.z;
  const yaw = clamp1(Math.atan2(_local.x, ahead) * gain);
  const pitch = clamp1(Math.atan2(_local.y, Math.hypot(_local.x, ahead)) * gain);
  _local.copy(aimUp).applyQuaternion(_inv); // the wanted up, in the ship's frame
  const roll = Math.hypot(_local.x, _local.y) < 1e-6 ? 0 : clamp1((Math.atan2(_local.x, _local.y) + yaw * BANK) * gain);
  return { pitch, yaw, roll };
}

export function stepFlight(s, c, p, dt) {
  if (!(dt > 0)) return;

  // Rotate on local axes: pitch about +X, yaw right = negative about +Y, roll right = negative about +Z.
  s.quaternion.multiply(_q.setFromAxisAngle(AXIS_X, c.pitch * p.pitchRate * dt));
  s.quaternion.multiply(_q.setFromAxisAngle(AXIS_Y, -c.yaw * p.yawRate * dt));
  s.quaternion.multiply(_q.setFromAxisAngle(AXIS_Z, -c.roll * p.rollRate * dt));
  s.quaternion.normalize();

  s.throttle = clamp01(s.throttle + c.throttle * THROTTLE_RATE * dt);
  stepBoost(s, c.boost, p, dt);

  const target = s.boosting ? p.boostSpeed : lerp(p.minSpeed, p.maxSpeed, s.throttle);
  const accel = s.boosting ? p.accel * BOOST_ACCEL_FACTOR : p.accel;
  let speed = s.velocity.length();
  speed = speed < target ? Math.min(target, speed + accel * dt) : Math.max(target, speed - accel * dt);

  forwardOf(s.quaternion, _fwd);
  if (s.velocity.lengthSq() < 1e-12) _dir.copy(_fwd);
  else _dir.copy(s.velocity).normalize();
  _dir.lerp(_fwd, 1 - Math.exp(-p.alignRate * dt));
  if (_dir.lengthSq() < 1e-12) _dir.copy(_fwd);
  else _dir.normalize();

  s.velocity.copy(_dir).multiplyScalar(speed);
  s.position.addScaledVector(s.velocity, dt);
}
