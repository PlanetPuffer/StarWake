import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { createChaseRig, updateChaseCamera } from '../src/render/camera.js';
import { boresight, projectToScreen } from '../src/ui/aim.js';

const W = 1920, H = 1080;

function chase() {
  const camera = new PerspectiveCamera(70, W / H, 0.5, 20000);
  const rig = createChaseRig();
  return { camera, rig };
}

test('flying straight, the gun sight sits above screen centre (the camera rides above the ship)', () => {
  const { camera, rig } = chase();
  const pos = new Vector3(), quat = new Quaternion();
  updateChaseCamera(camera, rig, pos, quat, 1 / 60, 0, 18);
  camera.updateMatrixWorld();
  const s = projectToScreen(boresight(pos, quat, 200, new Vector3()), camera, W, H);
  assert.ok(s.inFront);
  assert.ok(Math.abs(s.x - W / 2) < 0.5, `x ${s.x}`);
  assert.ok(s.y < H / 2 - 20, `sight at y ${s.y}, centre is ${H / 2}`);
});

test('while the camera lags a turn, the sight follows the nose, not the screen centre', () => {
  const { camera, rig } = chase();
  const pos = new Vector3();
  updateChaseCamera(camera, rig, pos, new Quaternion(), 1 / 60, 0, 18);
  const turned = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -0.25); // nose swings right
  updateChaseCamera(camera, rig, pos, turned, 1 / 60, 0, 18);
  camera.updateMatrixWorld();
  const s = projectToScreen(boresight(pos, turned, 200, new Vector3()), camera, W, H);
  assert.ok(s.x > W / 2 + 50, `sight at x ${s.x}, centre is ${W / 2}`);
});

test('the boresight is the point straight down the nose', () => {
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2); // nose to -X
  const p = boresight(new Vector3(5, 1, 2), q, 100, new Vector3());
  assert.ok(p.distanceTo(new Vector3(-95, 1, 2)) < 1e-9, p.toArray().join());
});

test('points behind the camera are reported as such', () => {
  const { camera, rig } = chase();
  updateChaseCamera(camera, rig, new Vector3(), new Quaternion(), 1 / 60, 0, 18);
  camera.updateMatrixWorld();
  assert.equal(projectToScreen(new Vector3(0, 0, 200), camera, W, H).inFront, false);
  assert.equal(projectToScreen(new Vector3(0, 0, -200), camera, W, H).inFront, true);
});
