// A danger zone (src/sim/zones.js), apart from any boss: its hurt by depth, and its place on its carrier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createZone, placeZone, zoneDps, zonesDps } from '../src/sim/zones.js';

const SPEC = Object.freeze({ radius: 100, share: false, dps: 10, core: 4, at: [0, 0, 0] });
const carrier = (x = 0, q = new Quaternion()) => ({ radius: 50, flight: { position: new Vector3(x, 0, 0), quaternion: q } });
const placed = (spec, at = carrier()) => {
  const z = createZone(spec, at);
  placeZone(z, at);
  return z;
};
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('a zone hurts its dps at its rim, rising evenly to core times that at its centre, and nothing outside', () => {
  const z = placed(SPEC);
  assert.ok(near(zoneDps(z, new Vector3(99.999, 0, 0)), 10, 1e-3));
  assert.ok(near(zoneDps(z, new Vector3(0, 50, 0)), 25));
  assert.ok(near(zoneDps(z, new Vector3()), 40));
  assert.equal(zoneDps(z, new Vector3(0, 0, 100)), 0);
  assert.equal(zoneDps(z, new Vector3(150, 0, 0)), 0);
});

test('its radius is its own, or a share of its carrier\'s', () => {
  assert.equal(createZone(SPEC, carrier()).radius, 100);
  assert.equal(createZone({ ...SPEC, radius: 1.4, share: true }, carrier()).radius, 70);
});

test('of overlapping zones the highest counts, not their sum', () => {
  const a = placed(SPEC), b = placed({ ...SPEC, dps: 20 }, carrier(50));
  assert.ok(near(zonesDps([a, b], new Vector3(50, 0, 0)), 80), 'b at its centre');
  assert.ok(near(zonesDps([a, b], new Vector3(25, 0, 0)), 65), 'b deeper than a');
  assert.equal(zonesDps([a, b], new Vector3(500, 0, 0)), 0);
});

test('a zone follows its carrier, its centre at its point `at`, and its radius can change', () => {
  const ship = carrier(10, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2));
  const z = placed({ ...SPEC, at: [0, 0, -20] }, ship);
  assert.ok(z.center.distanceTo(new Vector3(-10, 0, 0)) < 1e-9, z.center.toArray().join());
  ship.flight.position.set(100, 0, 0);
  placeZone(z, ship);
  assert.ok(z.center.distanceTo(new Vector3(80, 0, 0)) < 1e-9);
  z.radius = 200;
  assert.ok(near(zoneDps(z, new Vector3(-20, 0, 0)), 25), 'at half its new radius');
});
