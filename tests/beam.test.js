// The swept beam as a part of its own (src/sim/beam.js): a charge, then a sweep across an arc that tracks its target,
// fanned into `split` beams `fan` apart in the arc's plane. No sim: a beam is its state and the numbers it is given.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { aimFan, cancelBeam, chargeBeam, createBeam, stepBeam } from '../src/sim/beam.js';

const DEG = Math.PI / 180;
const SPEC = Object.freeze({ charge: 2, sweep: 3, track: 55, range: 1100, damage: 45, width: 4, fan: 0 });
const FAN = Object.freeze({ ...SPEC, fan: 4 * DEG });
const ONE = Object.freeze({ cooldown: 6, passes: 1, arc: 80 * DEG, split: 1 });
const THREE = Object.freeze({ ...ONE, split: 3 });
const DT = 1 / 60;
const AHEAD = new Vector3(0, 0, -1);
const never = () => { throw new Error('no random axis needed'); };

/** Step a charged beam for `time` at a still target straight ahead `d` away. */
function run(beam, spec, pattern, time, d = 400) {
  for (let t = 0; t < time - 1e-9; t += DT) stepBeam(beam, spec, pattern, AHEAD, d, DT, never);
}

test('a new beam rests, idle, for the time it is given', () => {
  const beam = createBeam(4);
  assert.equal(beam.mode, 'idle');
  assert.equal(beam.timer, 4);
});

test('a single beam (split 1) aims along its arc: its centre turned u of the arc about the arc axis', () => {
  const beam = createBeam(0);
  chargeBeam(beam, SPEC, ONE, AHEAD, never);
  assert.equal(beam.aims.length, 1);
  aimFan(beam, SPEC, 0.25);
  const want = beam.center.clone().applyAxisAngle(beam.arcAxis, 0.25 * ONE.arc);
  assert.ok(beam.aims[0].distanceTo(want) < 1e-12);
});

test('a split beam is that many beams, all in the arc plane, fan apart, centred on where one beam would aim', () => {
  const beam = createBeam(0);
  chargeBeam(beam, FAN, THREE, AHEAD, never);
  aimFan(beam, FAN, 0.1);
  assert.equal(beam.aims.length, 3);
  assert.equal(beam.reach.length, 3);
  assert.equal(beam.burned.length, 3);
  for (const a of beam.aims) assert.ok(Math.abs(a.dot(beam.arcAxis)) < 1e-9, 'in the plane');
  assert.ok(Math.abs(beam.aims[0].angleTo(beam.aims[1]) - FAN.fan) < 1e-9);
  assert.ok(Math.abs(beam.aims[1].angleTo(beam.aims[2]) - FAN.fan) < 1e-9);
  const one = beam.center.clone().applyAxisAngle(beam.arcAxis, 0.1 * THREE.arc);
  assert.ok(beam.aims[1].distanceTo(one) < 1e-12, 'the middle beam is the single beam');
});

test('the charge holds the beams at the arc start for its charge time, then the sweep crosses the arc in its sweep time', () => {
  const beam = createBeam(0);
  chargeBeam(beam, FAN, THREE, AHEAD, never);
  const start = beam.aims.map((a) => a.clone());
  run(beam, FAN, THREE, FAN.charge - 0.05);
  assert.equal(beam.mode, 'charge');
  beam.aims.forEach((a, i) => assert.ok(a.angleTo(start[i]) < 1e-9, 'held through the charge'));
  run(beam, FAN, THREE, 0.1);
  assert.equal(beam.mode, 'sweep');
  run(beam, FAN, THREE, FAN.sweep - 0.05);
  beam.aims.forEach((a, i) => assert.ok(Math.abs(a.angleTo(start[i]) - THREE.arc) < 0.03, `beam ${i} swept the arc`));
});

test('one pass then a rest of its cooldown; with two passes it sweeps back, each pass fresh', () => {
  const beam = createBeam(0);
  chargeBeam(beam, SPEC, ONE, AHEAD, never);
  run(beam, SPEC, ONE, SPEC.charge + SPEC.sweep + 0.1);
  assert.equal(beam.mode, 'idle');
  assert.equal(beam.timer, ONE.cooldown);

  const two = { ...THREE, passes: 2 };
  chargeBeam(beam, FAN, two, AHEAD, never);
  const start = beam.aims[0].clone();
  run(beam, FAN, two, FAN.charge + FAN.sweep - 0.05);
  assert.equal(beam.pass, 1);
  beam.burned.fill(true);
  run(beam, FAN, two, 0.15);
  assert.equal(beam.pass, 2);
  assert.deepEqual(beam.burned, [false, false, false], 'a new pass may burn again');
  run(beam, FAN, two, FAN.sweep - 0.1);
  assert.ok(beam.aims[0].angleTo(start) < 0.05, 'back to where it started');
});

test('the arc centre turns after its target no faster than track / d radians a second', () => {
  const beam = createBeam(0);
  chargeBeam(beam, SPEC, ONE, AHEAD, never);
  const side = new Vector3(1, 0, 0), d = 400;
  const was = beam.center.clone();
  stepBeam(beam, SPEC, ONE, side, d, DT, never);
  assert.ok(Math.abs(beam.center.angleTo(was) - (SPEC.track / d) * DT) < 1e-9);
  assert.ok(Math.abs(beam.arcAxis.dot(beam.center)) < 1e-9, 'its axis stays square to its centre');
});

test('cancelled, a beam is idle and rests the time given', () => {
  const beam = createBeam(0);
  chargeBeam(beam, SPEC, ONE, AHEAD, never);
  cancelBeam(beam, 3);
  assert.equal(beam.mode, 'idle');
  assert.equal(beam.timer, 3);
});
