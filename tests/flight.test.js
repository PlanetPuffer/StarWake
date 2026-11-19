import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { FLIGHT_DEFAULTS as P, createFlightState, stepFlight, steerTo, forwardOf, rightOf, upOf } from '../src/sim/flight.js';

const DT = 1 / 60;
const idle = { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false };
const run = (s, controls, seconds) => {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) stepFlight(s, { ...idle, ...controls }, P, DT);
};
const speed = (s) => s.velocity.length();

test('cruise converges to maxSpeed', () => {
  const s = createFlightState();
  run(s, { throttle: 1 }, 3);
  assert.ok(Math.abs(speed(s) - P.maxSpeed) / P.maxSpeed < 0.02, `speed ${speed(s)}`);
});

test('boost exceeds maxSpeed and drains at boostDrain', () => {
  const s = createFlightState();
  run(s, { throttle: 1 }, 3);
  run(s, { throttle: 1, boost: true }, 1);
  assert.ok(speed(s) > P.maxSpeed, `speed ${speed(s)}`);
  assert.ok(Math.abs(s.boost - (P.boostMax - P.boostDrain)) <= 1, `energy ${s.boost}`);
});

test('boost cuts out at empty and needs a fresh press with boostMinStart energy', () => {
  const s = createFlightState();
  run(s, { boost: true }, 3);
  assert.equal(s.boost, 0);
  assert.equal(s.boosting, false);
  run(s, { boost: true }, 3); // still held: refills but must not restart
  assert.equal(s.boosting, false);
  assert.ok(s.boost >= P.boostMinStart, `energy ${s.boost}`);
  run(s, { boost: false }, DT);
  run(s, { boost: true }, DT);
  assert.equal(s.boosting, true);
});

test('pressing boost below boostMinStart does nothing', () => {
  const s = createFlightState();
  s.boost = P.boostMinStart - 5;
  run(s, { boost: true }, DT);
  assert.equal(s.boosting, false);
});

test('refill waits boostRefillDelay, then refills at boostRefill per second', () => {
  const s = createFlightState();
  run(s, { boost: true }, 1);
  const after = s.boost;
  run(s, {}, P.boostRefillDelay - 0.05);
  assert.ok(Math.abs(s.boost - after) < 1e-9, 'refilled during the delay');
  run(s, {}, 1.05);
  assert.ok(Math.abs(s.boost - (after + P.boostRefill)) <= 1, `energy ${s.boost}`);
});

test('yaw turns the nose right at yawRate', () => {
  const s = createFlightState();
  const before = forwardOf(s.quaternion, new Vector3());
  run(s, { yaw: 1 }, 1);
  const after = forwardOf(s.quaternion, new Vector3());
  assert.ok(Math.abs(before.angleTo(after) - P.yawRate) / P.yawRate < 0.05);
  assert.ok(after.x > 0);
});

test('pitch +1 raises the nose', () => {
  const s = createFlightState();
  run(s, { pitch: 1 }, 0.5);
  assert.ok(forwardOf(s.quaternion, new Vector3()).y > 0);
});

test('roll +1 lowers the right wing', () => {
  const s = createFlightState();
  run(s, { roll: 1 }, 0.5);
  assert.ok(rightOf(s.quaternion, new Vector3()).y < 0);
});

test('velocity drifts behind the nose, then aligns', () => {
  const s = createFlightState();
  run(s, { throttle: 1 }, 2);
  const oldHeading = s.velocity.clone().normalize();
  s.quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2));
  run(s, { throttle: 1 }, DT);
  assert.ok(s.velocity.angleTo(oldHeading) < (10 * Math.PI) / 180, 'velocity snapped to the nose');
  run(s, { throttle: 1 }, 2);
  assert.ok(s.velocity.angleTo(forwardOf(s.quaternion, new Vector3())) < (10 * Math.PI) / 180);
});

test('throttle clamps to [0,1] and speed floors at minSpeed', () => {
  const s = createFlightState();
  run(s, { throttle: -1 }, 5);
  assert.equal(s.throttle, 0);
  assert.ok(Math.abs(speed(s) - P.minSpeed) < 0.5, `speed ${speed(s)}`);
  run(s, { throttle: 1 }, 5);
  assert.equal(s.throttle, 1);
});

test('no NaN with dt=0 or a zero starting velocity', () => {
  const s = createFlightState();
  stepFlight(s, idle, P, 0);
  s.velocity.set(0, 0, 0);
  run(s, { pitch: 1, yaw: -1, roll: 1 }, 0.5);
  for (const v of [s.position.x, s.position.y, s.position.z, s.velocity.x, s.velocity.y, s.velocity.z, s.quaternion.w]) {
    assert.ok(Number.isFinite(v), 'non-finite state');
  }
});

const DEG = Math.PI / 180;
/** Fly with the autopilot toward a fixed aim; returns the per-step signed yaw error (degrees) of the aim seen from the ship. */
function autopilot(s, aimDir, aimUp, seconds) {
  const yawErr = [];
  const inv = new Quaternion(), local = new Vector3();
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    stepFlight(s, { ...steerTo(s, aimDir, aimUp), throttle: 0, boost: false }, P, DT);
    local.copy(aimDir).applyQuaternion(inv.copy(s.quaternion).invert());
    yawErr.push(Math.atan2(local.x, -local.z) / DEG);
  }
  return yawErr;
}

test('steerTo settles the nose within 0.1° of a fixed aim 40° away and never overshoots it by more than 0.5°', () => {
  const s = createFlightState();
  const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -40 * DEG); // 40° to the right
  const aimDir = new Vector3(0, 0, -1).applyQuaternion(turn), aimUp = new Vector3(0, 1, 0).applyQuaternion(turn);
  const yawErr = autopilot(s, aimDir, aimUp, 3);
  assert.ok(yawErr[0] > 30, 'aim did not start to the right');
  assert.ok(Math.min(...yawErr) > -0.5, `overshot by ${-Math.min(...yawErr)}°`);
  assert.ok(forwardOf(s.quaternion, new Vector3()).angleTo(aimDir) < 0.1 * DEG, 'did not settle');
});

test("steerTo rolls the ship's up onto aimUp when the nose is already on target", () => {
  const s = createFlightState();
  const aimDir = new Vector3(0, 0, -1);
  const aimUp = new Vector3(0, 1, 0).applyAxisAngle(aimDir, 60 * DEG);
  autopilot(s, aimDir, aimUp, 2);
  assert.ok(upOf(s.quaternion, new Vector3()).angleTo(aimUp) < 1 * DEG);
  assert.ok(forwardOf(s.quaternion, new Vector3()).angleTo(aimDir) < 0.1 * DEG);
});

test('steerTo works with the aim straight up or straight down', () => {
  for (const [aimDir, aimUp] of [[new Vector3(0, 1, 0), new Vector3(0, 0, 1)], [new Vector3(0, -1, 0), new Vector3(0, 0, -1)]]) {
    const s = createFlightState();
    autopilot(s, aimDir, aimUp, 3);
    const f = forwardOf(s.quaternion, new Vector3());
    assert.ok([f.x, f.y, f.z].every(Number.isFinite), 'non-finite nose');
    assert.ok(f.angleTo(aimDir) < 0.1 * DEG, `nose ${f.angleTo(aimDir) / DEG}° off`);
  }
});
