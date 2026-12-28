import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { ROLE_STATS, aiControls, leadTarget, steerToward } from '../src/sim/ai.js';
import { createFlightState } from '../src/sim/flight.js';

const v = (x, y, z) => new Vector3(x, y, z);

test('leadTarget: a stationary target is aimed at directly', () => {
  const out = leadTarget(v(0, 0, 0), v(10, 20, -30), v(0, 0, 0), 300, new Vector3());
  assert.ok(out.distanceTo(v(10, 20, -30)) < 1e-9);
});

test('leadTarget: a crossing target is intercepted where bolt and target arrive together', () => {
  const shooter = v(0, 0, 0), target = v(0, 0, -200), vel = v(50, 0, 0), speed = 300;
  const out = leadTarget(shooter, target, vel, speed, new Vector3());
  const tTarget = out.distanceTo(target) / vel.length();
  const tBolt = out.distanceTo(shooter) / speed;
  assert.ok(Math.abs(tTarget - tBolt) < 1e-3, `${tTarget} vs ${tBolt}`);
  assert.ok(out.x > 0);
});

test('leadTarget: a target outrunning the bolt has no solution', () => {
  assert.equal(leadTarget(v(0, 0, 0), v(0, 0, -100), v(0, 0, -500), 300, new Vector3()), null);
});

test('steerToward: a target to the right yaws right', () => {
  const s = createFlightState();
  assert.ok(steerToward(s, v(1, 0, -1).normalize()).yaw > 0);
});

test('steerToward: a target above pitches up', () => {
  const s = createFlightState();
  assert.ok(steerToward(s, v(0, 1, -1).normalize()).pitch > 0);
});

test('steerToward: dead ahead needs no turn', () => {
  const s = createFlightState();
  const c = steerToward(s, v(0, 0, -1));
  assert.ok(Math.abs(c.pitch) < 0.05 && Math.abs(c.yaw) < 0.05);
});

test('steerToward: directly behind gives a finite, non-zero turn', () => {
  const s = createFlightState();
  const c = steerToward(s, v(0, 0, 1));
  assert.ok(Number.isFinite(c.pitch) && Number.isFinite(c.yaw) && Number.isFinite(c.roll));
  assert.ok(Math.abs(c.pitch) + Math.abs(c.yaw) > 0.5);
});

test('steerToward works in the ship frame, not the world frame', () => {
  const s = createFlightState({ quaternion: new Quaternion().setFromAxisAngle(v(0, 1, 0), Math.PI / 2) });
  // Ship now faces world -X; world -Z is to its right.
  assert.ok(steerToward(s, v(0, 0, -1)).yaw > 0);
});

test('a stunned ship gets no turn, no throttle change and no fire, whatever its role', () => {
  for (const role of ['dart', 'strafer', 'rammer']) {
    const c = aiControls({ role, stun: 0.5 }, null, 1 / 60);
    assert.deepEqual({ ...c }, { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false }, role);
  }
});

test("every role's numbers are laid out alike, as an engine reads them fastest: the same fields in the same order, undefined where a role has none", () => {
  const [first, ...rest] = Object.values(ROLE_STATS).map((stats) => Object.keys(stats).join());
  assert.ok(first.split(',').length > 40);
  for (const keys of rest) assert.equal(keys, first);
  assert.equal(ROLE_STATS.dart.hull, 20);
  assert.equal(ROLE_STATS.dart.big, undefined);
});
