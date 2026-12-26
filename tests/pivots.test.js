// The gun mounts that turn (see src/sim/pivots.js): a pivot's muzzle, barrel, turn and limits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { ON_AIM, barrel, createPivots, gunLocal, gunPoint, pivotOf, pivotPoint, reachLeft, turnPivot } from '../src/sim/pivots.js';

const DEG = Math.PI / 180;

/** A ship at a turned pose carrying one pivot built from `spec` over guns `guns` (planned at rest). */
function shipWith(spec, guns = [[0.3, 0.4, -1.8], [-0.3, 0.4, -1.8]]) {
  const plan = { guns, pivots: [{ at: [0, 0.4, 0], guns: guns.map((_, k) => k), yaw: null, pitch: [-5 * DEG, 85 * DEG], rate: [1.5, 1], kick: 0.25, ...spec }] };
  const flight = {
    position: new Vector3(10, -4, 7),
    quaternion: new Quaternion().setFromAxisAngle(new Vector3(1, 2, -0.5).normalize(), 0.9),
  };
  return { plan, flight, pivots: createPivots(plan) };
}

const world = (ship, local) => new Vector3(...local).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
const dirOf = (ship, local) => new Vector3(...local).normalize().applyQuaternion(ship.flight.quaternion);

test('a pivot at rest fires its guns from their planned points along its face', () => {
  const ship = shipWith({});
  for (const g of [0, 1]) assert.ok(gunPoint(ship, g, new Vector3()).distanceTo(world(ship, ship.plan.guns[g])) < 1e-9);
  assert.ok(barrel(ship, 0, new Vector3()).distanceTo(dirOf(ship, [0, 0, -1])) < 1e-9);
  assert.deepEqual(createPivots({ guns: [] }), []);
  assert.deepEqual(ship.pivots, [{ yaw: 0, pitch: 0, fired: -Infinity }]);
});

test('turnPivot turns at its rate and no faster, and reports the angle left', () => {
  const ship = shipWith({});
  const right = dirOf(ship, [1, 0, 0]);
  const left = turnPivot(ship, 0, right, 0.1);
  assert.ok(Math.abs(ship.pivots[0].yaw + 0.15) < 1e-12, `yaw ${ship.pivots[0].yaw}`);
  assert.ok(Math.abs(left - (Math.PI / 2 - 0.15)) < 1e-9, `left ${left}`);
  let last = left;
  for (let i = 0; i < 10; i++) last = turnPivot(ship, 0, right, 0.1);
  assert.ok(last < 1e-9, `left ${last}`);
  assert.ok(barrel(ship, 0, new Vector3()).distanceTo(right) < 1e-9);
});

test('pitch turns at its own rate toward a target above', () => {
  const ship = shipWith({});
  const up45 = dirOf(ship, [0, 1, -1]);
  turnPivot(ship, 0, up45, 0.1);
  assert.ok(Math.abs(ship.pivots[0].pitch - 0.1) < 1e-12);
  for (let i = 0; i < 10; i++) turnPivot(ship, 0, up45, 0.1);
  assert.ok(Math.abs(ship.pivots[0].pitch - 45 * DEG) < 1e-9);
});

test('an unlimited yaw takes the short way round', () => {
  const ship = shipWith({});
  ship.pivots[0].yaw = 3;
  const want = dirOf(ship, [Math.sin(3), 0, -Math.cos(3)]); // yaw -3: from 3 the short way is up through pi
  turnPivot(ship, 0, want, 0.1);
  assert.ok(Math.abs(ship.pivots[0].yaw - (3.15 - 2 * Math.PI)) < 1e-12, `yaw ${ship.pivots[0].yaw}: up through pi, not back down through 0`);
  for (let i = 0; i < 10; i++) turnPivot(ship, 0, want, 0.1);
  assert.ok(barrel(ship, 0, new Vector3()).angleTo(want) < 1e-9);
  assert.ok(Math.abs(ship.pivots[0].yaw) <= Math.PI + 1e-12, 'kept within one turn');
});

test('a target outside its limits takes it to the nearest limit, still far off the target, with nothing left to reach', () => {
  const ship = shipWith({ yaw: [-60 * DEG, 60 * DEG], pitch: [-60 * DEG, 60 * DEG] });
  const behind = dirOf(ship, [-0.3, 0, 1]); // behind it, a little to its left
  const first = turnPivot(ship, 0, behind, 0.1);
  assert.ok(Math.abs(first - barrel(ship, 0, new Vector3()).angleTo(behind)) < 1e-9, `left ${first}: the angle to the target`);
  assert.ok(Math.abs(reachLeft(ship, 0, behind) - (60 * DEG - 0.15)) < 1e-9, 'and to its limit, what it can still reach');
  let left = Infinity;
  for (let i = 0; i < 100; i++) left = turnPivot(ship, 0, behind, 0.1);
  assert.ok(Math.abs(ship.pivots[0].yaw - 60 * DEG) < 1e-12, `yaw ${ship.pivots[0].yaw / DEG}`);
  assert.ok(left > 1, `left ${left}: a gun at its limit is not on a target past it`);
  assert.ok(reachLeft(ship, 0, behind) < 1e-9, 'it has reached all it can');
  assert.ok(barrel(ship, 0, new Vector3()).angleTo(behind) > 1, 'still far off the target');
  const high = dirOf(ship, [0, 1, -0.1]);
  for (let i = 0; i < 100; i++) turnPivot(ship, 0, high, 0.1);
  assert.ok(Math.abs(ship.pivots[0].pitch - 60 * DEG) < 1e-12);
});

test('straight along its up, the yaw holds', () => {
  const ship = shipWith({ pitch: [-5 * DEG, 90 * DEG] });
  ship.pivots[0].yaw = 0.7;
  const up = dirOf(ship, [0, 1, 0]);
  for (let i = 0; i < 40; i++) turnPivot(ship, 0, up, 0.1);
  assert.equal(ship.pivots[0].yaw, 0.7);
  assert.ok(Math.abs(ship.pivots[0].pitch - 90 * DEG) < 1e-12);
});

test('the muzzle turns with the barrel about the pivot', () => {
  const ship = shipWith({}, [[0, 0.4, -1.8]]); // on the axis through its centre along its face
  const pivot = world(ship, [0, 0.4, 0]);
  for (const [yaw, pitch] of [[0.4, 0.2], [-2.5, 1.2], [3, -0.05]]) {
    Object.assign(ship.pivots[0], { yaw, pitch });
    const off = gunPoint(ship, 0, new Vector3()).sub(pivot);
    assert.ok(Math.abs(off.length() - 1.8) < 1e-9);
    assert.ok(off.normalize().distanceTo(barrel(ship, 0, new Vector3())) < 1e-9, `at ${yaw}, ${pitch}`);
  }
});

test('a lower frame (up -Y) mirrors pitch: raising it turns the barrel down the ship', () => {
  const ship = shipWith({ up: [0, -1, 0] });
  ship.pivots[0].pitch = 0.5;
  const local = barrel(ship, 0, new Vector3()).applyQuaternion(ship.flight.quaternion.clone().invert());
  assert.ok(Math.abs(local.y + Math.sin(0.5)) < 1e-9 && local.z < 0, `${local.toArray()}`);
});

test('a vertical tube faces up its ship', () => {
  const ship = shipWith({ face: [0, 1, 0], up: [0, 0, 1], yaw: [0, 0], pitch: [0, 0] }, [[0, 2, 0]]);
  assert.ok(barrel(ship, 0, new Vector3()).distanceTo(dirOf(ship, [0, 1, 0])) < 1e-9);
  assert.ok(gunPoint(ship, 0, new Vector3()).distanceTo(world(ship, [0, 2, 0])) < 1e-9);
});

test('pivotOf maps a gun to its pivot; pivotPoint is its centre in the world', () => {
  const ship = shipWith({});
  assert.ok(pivotPoint(ship, 0, new Vector3()).distanceTo(world(ship, [0, 0.4, 0])) < 1e-12);
  assert.equal(pivotOf(ship.plan, 1), 0);
  assert.equal(pivotOf(ship.plan, 2), -1);
  assert.equal(pivotOf({ guns: [[0, 0, 0]] }, 0), -1);
  assert.ok(ON_AIM > 2.9 * DEG && ON_AIM < 3.1 * DEG);
});

test('a mount starts at its stow pitch, or level, inside its limits', () => {
  assert.equal(shipWith({ pitch: [15 * DEG, 85 * DEG] }).pivots[0].pitch, 15 * DEG, 'level is under its floor: it starts on its floor');
  assert.equal(shipWith({ pitch: [20 * DEG, 60 * DEG], stow: 0.5 }).pivots[0].pitch, 0.5, 'stowed where it was planned');
  assert.equal(shipWith({ pitch: [20 * DEG, 60 * DEG], stow: 1.5 }).pivots[0].pitch, 60 * DEG, 'a stow past its limits is held to them');
  assert.equal(shipWith({}).pivots[0].pitch, 0);
});

test("gunLocal is the muzzle in its ship's frame: gunPoint placed by the flight", () => {
  const ship = shipWith({});
  ship.pivots[0].yaw = 0.7;
  ship.pivots[0].pitch = 0.4;
  for (const g of [0, 1]) {
    const local = gunLocal(ship, g, new Vector3());
    assert.ok(local.applyQuaternion(ship.flight.quaternion).add(ship.flight.position).distanceTo(gunPoint(ship, g, new Vector3())) < 1e-9);
  }
});

test('a mount that rides another goes round with its yaw: its place, its muzzles, its barrel and its aim', () => {
  const ship = shipWith({}, [[0, 1, -3], [2, 2, -2]]);
  ship.plan.pivots[0].guns = [0];
  ship.plan.pivots.push({ on: 0, at: [2, 2, 1], guns: [1], yaw: null, pitch: [-0.2, 1.4], rate: [3, 3], kick: 0 });
  ship.pivots = createPivots(ship.plan);
  ship.pivots[0].yaw = Math.PI / 2; // to its left, so what is ahead goes left and what is right goes ahead
  assert.ok(pivotPoint(ship, 1, new Vector3()).distanceTo(world(ship, [1, 2, -2])) < 1e-9);
  assert.ok(gunPoint(ship, 1, new Vector3()).distanceTo(world(ship, [-2, 2, -2])) < 1e-9);
  assert.ok(barrel(ship, 1, new Vector3()).distanceTo(dirOf(ship, [-1, 0, 0])) < 1e-9);
  const want = dirOf(ship, [1, 0.5, -1]);
  for (let i = 0; i < 120; i++) turnPivot(ship, 1, want, 1 / 60);
  assert.ok(barrel(ship, 1, new Vector3()).angleTo(want) < 1e-6);
});
