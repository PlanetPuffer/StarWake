// The light vehicles of both navies, a hull and what stands on its ring (the ground war's design, section 7): the Compact's broad hull on
// four lift fans, whose shoulders slide in for the ride down.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { VEHICLE_PAINTS } from '../src/gen/palettes.js';
import { planVehicle } from '../src/gen/shipplan.js';
import { DROPSHIPS } from '../src/gen/shipkit/dropships.js';
import { buildShipMesh } from '../src/render/ships.js';
import { TUCKS } from '../src/sim/vehicles.js';
import { outlineOf } from './vehiclekit.js';

const MOUNTS = ['tank', 'siegegun', 'flaktank', 'rack'];
const span = (points, axis) => Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]));

test("the Compact's light hull is broad, 17 long and 13 wide, and as wide at its ends as it is in the middle: no prongs", () => {
  for (const kind of MOUNTS) {
    const line = outlineOf(`compact ${kind}`);
    assert.ok(Math.abs(span(line, 1) - 17.5) < 1 && Math.abs(span(line, 0) - 13) < 0.5, `${kind}: ${span(line, 1).toFixed(1)} by ${span(line, 0).toFixed(1)}`);
    for (const end of [-6.5, 6.5]) assert.ok(Math.max(...line.filter(([, z]) => Math.sign(z) === Math.sign(end) && Math.abs(z) > 6).map(([x]) => x)) > 5.5, `${kind}: narrow at ${end}`);
  }
});

test('three of them stand side by side on the deck with their shoulders in, clear of each other and of its cables', () => {
  const xs = DROPSHIPS.compact.hold.places.three.map(([x]) => x).sort((a, b) => a - b), apart = xs[1] - xs[0];
  for (const kind of MOUNTS) {
    const wide = span(outlineOf(`compact ${kind}`, 1), 0);
    assert.ok(wide <= 11.5 && apart - wide > 1.5, `${kind}: ${wide.toFixed(1)} on places ${apart.toFixed(1)} apart`);
  }
});

test('its fans turn, and tilt while it drives', () => {
  const plan = planVehicle(createRng(1), 'compact', 'tank'), mesh = buildShipMesh(plan, { ...VEHICLE_PAINTS.compact }, { ground: true }), { state } = mesh.userData;
  let hull = null;
  mesh.traverse((o) => { if (o.isMesh) hull = o; });
  const { position } = hull.geometry.attributes, stood = () => { mesh.userData.setEngines(0); return Array.from({ length: position.count }, (_, v) => hull.userData.standAt(v, new Vector3().fromBufferAttribute(position, v))); };
  const drive = (speed, seconds) => { for (let i = 0; i < seconds * 60; i++) { mesh.userData.setWalk((far += speed / 60)); mesh.userData.fly(1 / 60, {}); } };
  let far = 0;
  drive(0, 1);
  assert.ok(state.drives < 0.01, 'level as it stands');
  const at = stood(), was = state.time;
  drive(9, 1.5);
  assert.ok(state.drives > 0.8, `${state.drives}`);
  assert.ok(state.time > was && stood().filter((p, v) => p.distanceTo(at[v]) > 0.02).length > 400, 'the fans and their shoulders stand otherwise');
  drive(0, 2);
  assert.ok(state.drives < 0.05, 'and level again');
  assert.ok(TUCKS > 0.3 && TUCKS < 2);
});
