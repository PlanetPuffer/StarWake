import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createAimFrame } from '../src/input/aimframe.js';

const DEG = Math.PI / 180;
const fwd = (aim) => aim.forward(new Vector3());
const up = (aim) => aim.up(new Vector3());

test("turning right by N px at d °/px yaws the forward by N·d degrees about the frame's up", () => {
  const aim = createAimFrame();
  aim.turn(100, 0, 0.1, false);
  const f = fwd(aim);
  assert.ok(Math.abs(f.angleTo(new Vector3(0, 0, -1)) - 10 * DEG) < 1e-9);
  assert.ok(f.x > 0, 'turned left');
  assert.ok(Math.abs(f.y) < 1e-12, 'yaw changed the pitch');
});

test('moving the mouse down pitches the aim down, and invertY flips it', () => {
  const aim = createAimFrame();
  aim.turn(0, 50, 0.1, false);
  assert.ok(fwd(aim).y < 0);
  const inv = createAimFrame();
  inv.turn(0, 50, 0.1, true);
  assert.ok(fwd(inv).y > 0);
});

test('roll rotates up about forward and leaves forward unchanged', () => {
  const aim = createAimFrame();
  aim.roll(30 * DEG);
  assert.ok(fwd(aim).distanceTo(new Vector3(0, 0, -1)) < 1e-9);
  assert.ok(Math.abs(up(aim).angleTo(new Vector3(0, 1, 0)) - 30 * DEG) < 1e-9);
});

test('leash pulls forward back to exactly maxRad from the nose and keeps the frame orthonormal', () => {
  const aim = createAimFrame();
  aim.turn(900, -300, 0.1, false); // far off the nose
  const nose = new Vector3(0, 0, -1);
  aim.leash(nose, 70 * DEG);
  assert.ok(Math.abs(fwd(aim).angleTo(nose) - 70 * DEG) < 1e-9);
  assert.ok(Math.abs(fwd(aim).dot(up(aim))) < 1e-9);
  assert.ok(Math.abs(aim.quaternion.length() - 1) < 1e-12);
  const inside = createAimFrame();
  inside.turn(100, 0, 0.1, false);
  const before = fwd(inside);
  inside.leash(nose, 70 * DEG);
  assert.ok(fwd(inside).distanceTo(before) < 1e-12, 'leash moved an aim inside the limit');
});

test('the leash copes with an aim pointing straight away from the nose', () => {
  const aim = createAimFrame();
  aim.turn(1800, 0, 0.1, false); // 180°
  aim.leash(new Vector3(0, 0, -1), 70 * DEG);
  const f = fwd(aim);
  assert.ok(Number.isFinite(f.x) && Math.abs(f.angleTo(new Vector3(0, 0, -1)) - 70 * DEG) < 1e-6);
});

test('turning 400 times by 90 px pitches through vertical loops with no NaN and unit length', () => {
  const aim = createAimFrame();
  for (let i = 0; i < 400; i++) {
    aim.turn(i % 7, 90, 0.1, false);
    aim.roll(0.01);
  }
  const f = fwd(aim), u = up(aim);
  assert.ok([f.x, f.y, f.z, u.x, u.y, u.z].every(Number.isFinite));
  assert.ok(Math.abs(aim.quaternion.length() - 1) < 1e-12);
  assert.ok(Math.abs(f.dot(u)) < 1e-9);
});

test("reset copies the ship's orientation", () => {
  const aim = createAimFrame();
  aim.turn(300, 200, 0.1, false);
  const ship = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 1.2);
  aim.reset(ship);
  assert.ok(aim.quaternion.angleTo(ship) < 1e-12);
});

test("level rolls the frame about its forward until its up is the sky's, at most `rate` per second", () => {
  const aim = createAimFrame();
  aim.rotate(0.6, 0.2);
  aim.roll(0.8);
  const before = fwd(aim);
  aim.level(new Vector3(0, 1, 0), 0.5, 0.1); // 0.05 rad this step
  assert.ok(fwd(aim).angleTo(before) < 1e-9, 'levelling moved the aim');
  for (let i = 0; i < 100; i++) aim.level(new Vector3(0, 1, 0), 0.5, 0.1);
  const f = fwd(aim), u = up(aim);
  const sky = new Vector3(0, 1, 0).addScaledVector(f, -f.y).normalize();
  assert.ok(u.angleTo(sky) < 1e-6, `up is ${u.angleTo(sky)} off the sky's`);
  const step = createAimFrame();
  step.roll(1);
  const u0 = up(step);
  step.level(new Vector3(0, 1, 0), 0.5, 0.1);
  assert.ok(Math.abs(up(step).angleTo(u0) - 0.05) < 1e-9, 'rolled more than rate × dt');
});

test('level leaves a frame looking straight up alone', () => {
  const aim = createAimFrame();
  aim.rotate(0, Math.PI / 2);
  const q = aim.quaternion.clone();
  aim.level(new Vector3(0, 1, 0), 0.5, 0.1);
  assert.ok(aim.quaternion.angleTo(q) < 1e-9);
});
