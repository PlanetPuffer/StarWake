// A gravity well (src/sim/wells.js), apart from any boss: its pull, as data on whoever carries it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createWell, placeWell, pullOfWells, wellPull } from '../src/sim/wells.js';

const STEADY = Object.freeze({ strength: 80, core: 100, reach: 500, at: [0, 0, 0] });
/** A carrier as the well sees one: where it is and which way it faces. */
const carrier = (x = 0, y = 0, z = 0, q = new Quaternion()) => ({ flight: { position: new Vector3(x, y, z), quaternion: q } });
const placed = (spec, at = carrier()) => {
  const w = createWell(spec);
  placeWell(w, at);
  return w;
};

test('a well pulls with its full strength inside its core, falling evenly to nothing at its reach', () => {
  const w = placed(STEADY), out = new Vector3();
  assert.ok(wellPull(w, new Vector3(50, 0, 0), out).distanceTo(new Vector3(-80, 0, 0)) < 1e-9);
  assert.ok(wellPull(w, new Vector3(0, 300, 0), out).distanceTo(new Vector3(0, -40, 0)) < 1e-9);
  assert.equal(wellPull(w, new Vector3(0, 0, 500), out).length(), 0);
  assert.equal(wellPull(w, new Vector3(600, 0, 0), out).length(), 0);
});

test('its centre is its carrier\'s point `at`, in the carrier\'s frame', () => {
  const w = placed({ ...STEADY, at: [0, 0, -10] }, carrier(5, 0, 0, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)));
  assert.ok(w.center.distanceTo(new Vector3(-5, 0, 0)) < 1e-9, w.center.toArray().join());
});

test('at its exact centre it pulls nothing, and never NaN', () => {
  const w = placed(STEADY), out = new Vector3(9, 9, 9);
  wellPull(w, new Vector3(), out);
  assert.deepEqual(out.toArray(), [0, 0, 0]);
});

test('wells add their pulls, and a carrier\'s own well skips it', () => {
  const a = carrier(0, 0, 0), b = carrier(400, 0, 0);
  const wa = placed(STEADY, a), wb = placed(STEADY, b);
  const pos = new Vector3(200, 0, 0), out = new Vector3();
  assert.ok(pullOfWells([wa, wb], pos, out).length() < 1e-9, 'equal and opposite');
  assert.ok(pullOfWells([wa, wb], pos, out, a).distanceTo(new Vector3(60, 0, 0)) < 1e-9, 'a carrier\'s own skipped');
});
