import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aimFromPointer, controlsFromInput } from '../src/input/input.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';

test('the screen centre aims straight ahead', () => {
  assert.deepEqual(aimFromPointer(400, 300, 800, 600), { x: 0, y: 0 });
});

test('a corner aims up-right and stays inside the unit circle', () => {
  const a = aimFromPointer(800, 0, 800, 600);
  assert.ok(a.x > 0 && a.y > 0);
  assert.ok(Math.hypot(a.x, a.y) <= 1 + 1e-9);
});

test('small offsets inside the deadzone do nothing', () => {
  assert.deepEqual(aimFromPointer(405, 297, 800, 600), { x: 0, y: 0 });
});

test('aim grows smoothly from the deadzone edge', () => {
  const a = aimFromPointer(400 + 0.3 * 300, 300, 800, 600);
  assert.ok(a.x > 0.2 && a.x < 0.4, `x ${a.x}`);
});

const fakeInput = (aim, held = []) => ({ aim, fire: false, isDown: (code) => held.includes(code) });

test('aiming up pitches up, and invertY flips it', () => {
  assert.ok(controlsFromInput(fakeInput({ x: 0, y: 0.5 }), TUNING_DEFAULTS).pitch > 0);
  assert.ok(controlsFromInput(fakeInput({ x: 0, y: 0.5 }), { ...TUNING_DEFAULTS, invertY: true }).pitch < 0);
});

test('aiming right yaws right', () => {
  assert.ok(controlsFromInput(fakeInput({ x: 0.5, y: 0 }), TUNING_DEFAULTS).yaw > 0);
});

test('keys map to roll, throttle and boost', () => {
  const c = controlsFromInput(fakeInput({ x: 0, y: 0 }, ['KeyD', 'KeyW', 'Space']), TUNING_DEFAULTS);
  assert.equal(c.roll, 1);
  assert.equal(c.throttle, 1);
  assert.equal(c.boost, true);
  const c2 = controlsFromInput(fakeInput({ x: 0, y: 0 }, ['KeyA', 'KeyS']), TUNING_DEFAULTS);
  assert.equal(c2.roll, -1);
  assert.equal(c2.throttle, -1);
  assert.equal(c2.boost, false);
});

test('boost is on Space, not Shift', () => {
  assert.equal(controlsFromInput(fakeInput({ x: 0, y: 0 }, ['ShiftLeft']), TUNING_DEFAULTS).boost, false);
});
