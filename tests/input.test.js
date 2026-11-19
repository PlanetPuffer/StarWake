import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { controlsFromInput, edgePush, AIM_LEASH } from '../src/input/input.js';
import { createAimFrame } from '../src/input/aimframe.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';

const DT = 1 / 60;
const fakeInput = ({ held = [], locked = true, cursor = { x: 400, y: 300 } } = {}) => ({
  fire: false, locked, cursor, viewport: { width: 800, height: 600 }, isDown: (code) => held.includes(code),
});
const shipFacing = (q = new Quaternion()) => ({ alive: true, flight: { quaternion: q } });

test("controls aim along the aim frame's forward and up", () => {
  const aim = createAimFrame();
  aim.turn(200, 0, 0.1, false);
  const c = controlsFromInput(fakeInput(), aim, shipFacing(aim.quaternion.clone()), TUNING_DEFAULTS, DT);
  assert.ok(c.aimDir.distanceTo(aim.forward(new Vector3())) < 1e-12);
  assert.ok(c.aimUp.distanceTo(aim.up(new Vector3())) < 1e-12);
});

test('edge push is zero away from the edges and points toward the nearer edge inside the zone', () => {
  assert.deepEqual(edgePush(400, 300, 800, 600), { x: 0, y: 0 });
  const right = edgePush(799, 300, 800, 600);
  assert.ok(right.x > 0.9 && right.y === 0);
  const topLeft = edgePush(5, 5, 800, 600);
  assert.ok(topLeft.x < 0 && topLeft.y > 0, 'top-left should push left and up');
  const shallow = edgePush(800 - 0.04 * 800, 300, 800, 600); // halfway into the 8% zone
  assert.ok(Math.abs(shallow.x - 0.5) < 1e-9);
});

test('unlocked, a cursor in the right edge zone turns the aim right over a step', () => {
  const aim = createAimFrame();
  const c = controlsFromInput(fakeInput({ locked: false, cursor: { x: 799, y: 300 } }), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(c.aimDir.x > 0);
});

test('locked, the cursor position is ignored', () => {
  const aim = createAimFrame();
  const c = controlsFromInput(fakeInput({ locked: true, cursor: { x: 799, y: 300 } }), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(c.aimDir.distanceTo(new Vector3(0, 0, -1)) < 1e-12);
});

test('D rolls the aim frame right, A left', () => {
  const right = createAimFrame();
  controlsFromInput(fakeInput({ held: ['KeyD'] }), right, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(right.up(new Vector3()).x > 0);
  const left = createAimFrame();
  controlsFromInput(fakeInput({ held: ['KeyA'] }), left, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(left.up(new Vector3()).x < 0);
});

test('the leash holds the aim within 70° of the nose', () => {
  const aim = createAimFrame();
  aim.turn(1500, 0, 0.1, false); // 150° right of a ship that still faces -Z
  const c = controlsFromInput(fakeInput(), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(Math.abs(c.aimDir.angleTo(new Vector3(0, 0, -1)) - AIM_LEASH) < 1e-9);
});

test('keys map to throttle and boost', () => {
  const aim = createAimFrame();
  const c = controlsFromInput(fakeInput({ held: ['KeyW', 'Space'] }), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.equal(c.throttle, 1);
  assert.equal(c.boost, true);
  const c2 = controlsFromInput(fakeInput({ held: ['KeyS'] }), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.equal(c2.throttle, -1);
  assert.equal(c2.boost, false);
});

test('boost is on Space, not Shift', () => {
  const c = controlsFromInput(fakeInput({ held: ['ShiftLeft'] }), createAimFrame(), shipFacing(), TUNING_DEFAULTS, DT);
  assert.equal(c.boost, false);
});
