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

// Atmospheric flight (planet surfaces): gravity, lift with the square of speed, a gentle stall.
import { ATMOSPHERE, liftOf, stepAtmosphere } from '../src/sim/flight.js';

const fly = (s, controls, seconds) => {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) stepAtmosphere(s, { ...idle, ...controls }, P, DT);
};
const level = (throttle) => {
  const s = createFlightState({ position: new Vector3(0, 500, 0) });
  s.throttle = throttle;
  s.velocity.set(0, 0, -(P.minSpeed + (P.maxSpeed - P.minSpeed) * throttle));
  return s;
};

test('lift is full from the stall speed up and gone at rest', () => {
  assert.equal(liftOf(P.maxSpeed, P), 1);
  assert.equal(liftOf(P.maxSpeed * ATMOSPHERE.stall, P), 1);
  assert.equal(liftOf(0, P), 0);
  assert.ok(Math.abs(liftOf(P.maxSpeed * ATMOSPHERE.stall / 2, P) - 0.25) < 1e-9);
});

test('level flight at cruise holds its height', () => {
  const s = level(0.8);
  fly(s, {}, 5);
  assert.ok(Math.abs(s.position.y - 500) < 5, `height ${s.position.y}`);
});

test('too slow, the ship stalls: it sinks and its nose drops', () => {
  const s = level(0);
  fly(s, {}, 4);
  assert.ok(s.position.y < 470, `height ${s.position.y}`);
  assert.ok(forwardOf(s.quaternion, new Vector3()).y < -0.2, 'nose still up');
});

test('held up by something solid it falls nowhere, and the pilot can raise its nose and fly off', () => {
  const nose = (held) => {
    const s = level(0);
    s.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -1);
    for (let i = 0; i < 240; i++) { s.held = held; stepAtmosphere(s, { pitch: 1, yaw: 0, roll: 0, throttle: 1, boost: false }, P, 1 / 60); s.velocity.set(0, 0, 0); }
    return forwardOf(s.quaternion, new Vector3()).y;
  };
  assert.ok(nose(true) > 0.3 && nose(false) < 0, `held ${nose(true)}, not ${nose(false)}`);
});

test('what held it up a step ago holds it no longer', () => {
  const once = level(0), never = level(0);
  once.held = true;
  fly(once, {}, 4);
  fly(never, {}, 4);
  assert.ok(once.held === false && Math.abs(once.position.y - never.position.y) < 3, `${once.position.y}, ${never.position.y}`);
});

test('banked on its side the ship sinks faster than level', () => {
  const flat = level(0.8), banked = level(0.8);
  banked.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  fly(flat, {}, 2);
  fly(banked, {}, 2);
  assert.ok(banked.position.y < flat.position.y - 10, `banked ${banked.position.y}, flat ${flat.position.y}`);
});

test('yaw turns at half its space rate in atmosphere', () => {
  const space = level(0.8), air = level(0.8);
  run(space, { yaw: 1, throttle: 0 }, 0.5);
  fly(air, { yaw: 1, throttle: 0 }, 0.5);
  const turned = (s) => new Vector3(0, 0, -1).angleTo(forwardOf(s.quaternion, new Vector3()).setY(0));
  assert.ok(Math.abs(turned(air) - turned(space) * ATMOSPHERE.yaw) < 0.05, `air ${turned(air)}, space ${turned(space)}`);
});

test('climbing vertically, inverted or at rest stays finite', () => {
  for (const q of [new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI)]) {
    const s = createFlightState({ quaternion: q });
    fly(s, { throttle: 1, pitch: 1 }, 3);
    assert.ok(Number.isFinite(s.position.y) && Number.isFinite(s.quaternion.w));
  }
  const still = createFlightState();
  still.velocity.set(0, 0, 0);
  fly(still, {}, 1);
  assert.ok(Number.isFinite(still.position.y) && still.velocity.y < 0);
});

test('steerTo banks by the angle it is given', () => {
  const s = createFlightState();
  const aim = new Vector3(1, 0, -1).normalize();
  const gentle = steerTo(s, aim, new Vector3(0, 1, 0), 6, 0);
  const steep = steerTo(s, aim, new Vector3(0, 1, 0), 6, ATMOSPHERE.bank);
  assert.ok(Math.abs(steep.roll) > Math.abs(gentle.roll));
});

// The brake (the brake and flames design, §2).
import { speedShare } from '../src/sim/flight.js';

/** Seconds of `controls` until the speed is `to` or less. */
const slowTo = (s, controls, to, step = stepFlight) => {
  let n = 0;
  while (speed(s) > to + 1e-6 && n < 1000) {
    step(s, { ...idle, ...controls }, P, DT);
    n++;
  }
  return n * DT;
};
const cruising = (boost) => {
  const s = createFlightState();
  run(s, { throttle: 1, boost }, 2);
  return s;
};

test('braking slows the ship to its least speed at twice its own rate, from full throttle and from a boost', () => {
  const full = cruising(false), boosting = cruising(true);
  assert.ok(Math.abs(speed(boosting) - P.boostSpeed) < 1e-6, `boost ${speed(boosting)}`);
  assert.ok(Math.abs(slowTo(full, { brake: true }, P.minSpeed) - 0.65) < 0.02);
  assert.ok(Math.abs(slowTo(boosting, { brake: true, boost: true }, P.minSpeed) - 1.775) < 0.02);
  run(full, { brake: true }, 1);
  assert.ok(Math.abs(speed(full) - P.minSpeed) < 1e-9, 'held there');
});

test('letting go of the brake returns to the same throttle at the ordinary rate; W and S still move it while braking', () => {
  const s = cruising(false);
  s.throttle = 0.8;
  run(s, { brake: true }, 2);
  assert.equal(s.throttle, 0.8);
  const back = P.minSpeed + (P.maxSpeed - P.minSpeed) * 0.8;
  run(s, {}, 0.5);
  assert.ok(Math.abs(speed(s) - (P.minSpeed + P.accel * 0.5)) < 1e-6, `gaining at accel: ${speed(s)}`);
  run(s, {}, 2);
  assert.ok(Math.abs(speed(s) - back) < 1e-6);
  run(s, { brake: true, throttle: -1 }, 0.5);
  assert.ok(Math.abs(s.throttle - 0.4) < 1e-9);
});

test('the brake ends a boost, and a Space held through it stays spent until pressed again; the bar refills after its delay', () => {
  const s = cruising(true);
  run(s, { boost: true, brake: true }, DT);
  assert.equal(s.boosting, false);
  const left = s.boost;
  run(s, { boost: true, brake: true }, P.boostRefillDelay - 2 * DT);
  assert.equal(s.boost, left);
  run(s, { boost: true, brake: true }, 1);
  assert.ok(s.boost > left);
  run(s, { boost: true }, 1);
  assert.equal(s.boosting, false, 'held through the brake');
  run(s, {}, DT);
  run(s, { boost: true }, DT);
  assert.equal(s.boosting, true, 'a fresh press');
  const pressed = cruising(false);
  run(pressed, { brake: true }, 0.2);
  run(pressed, { brake: true, boost: true }, 0.2);
  assert.equal(pressed.boosting, false, 'pressed under the brake');
  run(pressed, { boost: true }, 0.2);
  assert.equal(pressed.boosting, false);
});

test('over a planet the brake holds a level ship above its stall, so it never drops, and does not speed up a slower one', () => {
  const s = level(1);
  fly(s, { brake: true }, 10);
  assert.ok(Math.abs(speed(s) - 1.1 * ATMOSPHERE.stall * P.maxSpeed) < 1e-6, `held ${speed(s)}`);
  assert.ok(Math.abs(s.position.y - 500) < 1, `height ${s.position.y}`);
  const slow = level(0.2), same = level(0.2); // 18.4: under the stall
  fly(slow, { brake: true }, 1);
  fly(same, {}, 1);
  assert.ok(speed(slow) <= speed(same) + 1e-9);
  fly(s, { brake: true, throttle: -1 }, 3);
  assert.ok(speed(s) < ATMOSPHERE.stall * P.maxSpeed || s.position.y < 499, 'S takes it under');
});

test("the speed's share runs from the least speed to the top, and stays within 0 and 1", () => {
  for (const [v, share] of [[0, 0], [P.minSpeed, 0], [(P.minSpeed + P.maxSpeed) / 2, 0.5], [P.maxSpeed, 1], [P.boostSpeed, 1]]) assert.ok(Math.abs(speedShare(v, P) - share) < 1e-9, `${v}`);
  assert.equal(speedShare(5, { minSpeed: 8, maxSpeed: 8 }), 0);
  assert.equal(speedShare(9, { minSpeed: 8, maxSpeed: 8 }), 1);
});
