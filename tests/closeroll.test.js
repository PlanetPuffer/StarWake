// The view's roll at a close call (space events design §3): about the crosshair, never while firing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { ROLL, createCloseRoll } from '../src/render/closeroll.js';

/** A camera a little behind and above, looking past the crosshair's point, as the chase camera does. */
function rig() {
  const camera = new PerspectiveCamera(70, 16 / 9, 0.1, 5000);
  camera.position.set(0, 3.2, 11);
  camera.lookAt(0, 0, -40);
  camera.updateMatrixWorld();
  return { camera, sight: new Vector3(0, 0, -250) };
}
const seen = (camera, p) => {
  camera.updateMatrixWorld();
  return p.clone().project(camera);
};
/** The most the view turns over a kick, by frames of `dt`, and what the sight and a point beside it do meanwhile. */
function kicked(side, { steady = false, dt = 1 / 60 } = {}) {
  const roll = createCloseRoll(), angles = [];
  roll.kick(side);
  for (let t = 0; t < 1; t += dt) {
    const { camera, sight } = rig();
    const beside = new Vector3(20, 0, -250), was = [seen(camera, sight), seen(camera, beside)];
    angles.push(roll.apply(camera, sight, dt, steady));
    assert.ok(seen(camera, sight).distanceTo(was[0]) < 1e-6, 'what is under the crosshair stays there');
    if (Math.abs(angles.at(-1)) > 0.01) assert.ok(seen(camera, beside).distanceTo(was[1]) > 1e-4);
  }
  return angles;
}

test('the view rolls a little about the crosshair, one way for a pass on the right and the other on the left, and settles', () => {
  const right = kicked(0.9), left = kicked(-0.9);
  const peak = Math.max(...right.map(Math.abs));
  assert.ok(peak > ROLL.angle * 0.95 && peak <= ROLL.angle, `${peak}`);
  assert.equal(right.at(-1), 0);
  assert.deepEqual(left, right.map((a) => -a || 0));
});

test('it does not roll while you fire, or under reduced motion, and does not come back after', () => {
  assert.ok(kicked(1, { steady: true }).every((a) => a === 0));
  const roll = createCloseRoll(), { camera, sight } = rig();
  roll.kick(1);
  assert.notEqual(roll.apply(camera, sight, 0.1, false), 0);
  assert.equal(roll.apply(camera, sight, 0.016, true), 0);
  assert.equal(roll.apply(camera, sight, 0.016, false), 0);
});
