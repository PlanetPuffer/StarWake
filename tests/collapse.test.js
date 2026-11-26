// The collapse (src/sim/collapse.js): obstacles dragged in toward a zone, which grows; those inside it to crumble.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { stepCollapse } from '../src/sim/collapse.js';

const SPEC = Object.freeze({ drift: 25, reach: 1500, grow: 3, most: 2.4 });
const zoneOf = (radius = 140) => ({ center: new Vector3(10, 0, 0), radius, carrier: { radius: 100 } });
const rock = (x) => ({ pos: new Vector3(10 + x, 0, 0), radius: 5, alive: true });

test('an obstacle drifts toward the centre at `drift`, falling evenly to nothing at `reach`', () => {
  const zone = zoneOf(), near = rock(300), far = rock(1200), out = rock(1600);
  stepCollapse(SPEC, zone, [near, far, out], 1);
  assert.ok(Math.abs(near.pos.x - (310 - 25 * (1 - 300 / 1500))) < 1e-9);
  assert.ok(Math.abs(far.pos.x - (1210 - 25 * (1 - 1200 / 1500))) < 1e-9);
  assert.equal(out.pos.x, 1610, 'beyond its reach, nothing moves');
});

test('it never carries an obstacle past the centre', () => {
  const r = rock(1);
  stepCollapse(SPEC, zoneOf(0), [r], 1);
  assert.ok(r.pos.distanceTo(new Vector3(10, 0, 0)) < 1e-9);
});

test('those inside the zone after their drift are returned to crumble', () => {
  const inside = rock(141), outside = rock(400);
  const out = stepCollapse(SPEC, zoneOf(140), [inside, outside], 0.1);
  assert.deepEqual(out, [inside]);
});

test('the zone grows `grow` a second, up to `most` of its carrier\'s radius', () => {
  const zone = zoneOf(140);
  stepCollapse(SPEC, zone, [], 2);
  assert.equal(zone.radius, 146);
  stepCollapse(SPEC, zone, [], 100);
  assert.equal(zone.radius, 240);
});
