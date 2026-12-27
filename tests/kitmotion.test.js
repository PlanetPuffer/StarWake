// What moves on a kit ship (gen/shipkit/motion.js): eased by time, still at rest, mirrored for the left hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createKit, PARTS } from '../src/gen/shipkit/kit.js';
import { createMoves, easeState, restState } from '../src/gen/shipkit/motion.js';
import { MAX_SECONDARY_SLOTS } from '../src/sim/loadout.js';

const ASKED = { pitch: 1, yaw: -1, roll: 1, speed: 1, boost: 1, brake: 1, act: 1, kick: 0.5, spin: 2 };
const run = (hz, seconds, calm) => { const s = restState(); for (let i = 0; i < Math.round(hz * seconds); i++) easeState(s, ASKED, 1 / hz, calm); return s; };

test('60 and 120 Hz end in the same place', () => {
  const a = run(60, 0.25), b = run(120, 0.25);
  for (const k of ['pitch', 'yaw', 'roll', 'speed', 'boost', 'brake', 'act']) {
    assert.ok(Math.abs(a[k] - b[k]) < 1e-9, `${k}: ${a[k]} ${b[k]}`);
    assert.ok(Math.abs(a[k]) > 0.2, `${k} has moved`);
  }
  assert.deepEqual([a.kick, a.spin], [0.5, 2], 'a shot\'s kick and the barrels\' turn are not eased');
});

test('with less motion asked for, the stick moves the ship 40% as far, and the rest as ever', () => {
  const full = run(60, 3, false), calm = run(60, 3, true);
  for (const k of ['pitch', 'yaw', 'roll']) assert.ok(Math.abs(calm[k] - 0.4 * full[k]) < 1e-6, k);
  assert.equal(calm.boost, full.boost);
});

const twinned = () => {
  const k = createKit();
  k.move([1, 0, 0], (s) => ({ turn: [0, 0, 0.5 * s.roll + 0.1 * s.brake], slide: [0.2 * s.brake, 0, 0.1 * s.yaw] }), () => k.box([0.2, 0.2, 0.2], [1, 0, 0]), { name: 'fin' });
  k.finish();
  return { k, moves: createMoves(k.parts) };
};
const posed = (moves, i) => ({ turn: moves.uniforms.uTurn.value[i].toArray(), slide: moves.uniforms.uSlide.value[i].toArray() });

test('a part posed still is still', () => {
  const { moves } = twinned();
  moves.set(restState());
  for (const i of [0, 1]) assert.deepEqual(Object.values(posed(moves, i)).map((v) => v.map(Math.abs)), [[0, 0, 0, 1], [0, 0, 0, 0]]);
});

test('the left hand\'s part moves the left hand\'s way', () => {
  const { moves } = twinned();
  moves.set({ ...restState(), brake: 1 });
  const [r, l] = [posed(moves, 0), posed(moves, 1)];
  assert.equal(l.slide[0], -r.slide[0], 'out is out on both sides');
  assert.equal(l.turn[2], -r.turn[2]);
  moves.set({ ...restState(), roll: 1 });
  assert.equal(posed(moves, 1).turn[2], posed(moves, 0).turn[2], 'a roll lifts one side and drops the other');
});

test('a pose that gives no turn leaves none behind', () => {
  const k = createKit();
  k.move([0, 0, 0], (s) => (s.act ? { turn: [s.act, 0, 0] } : {}), () => k.box([1, 1, 1], [0, 0, 0]));
  const moves = createMoves(k.parts);
  moves.set({ ...restState(), act: 1 });
  moves.set(restState());
  assert.deepEqual(posed(moves, 0).turn, [0, 0, 0, 1]);
});

test('its own motion counts the seconds it has been asked for, and none with less motion', () => {
  assert.ok(Math.abs(run(60, 2).time - 2) < 1e-9);
  assert.equal(run(60, 2, true).time, 0);
  const s = run(60, 1);
  easeState(s, { ...ASKED, act: 0 }, 1 / 60);
  assert.ok(Math.abs(s.time - 1) < 1e-9);
});

test('a named part comes off and goes back on', () => {
  const { moves } = twinned();
  const on = () => moves.uniforms.uAt.value.slice(0, 2).map((v) => v.w);
  assert.deepEqual(on(), [-1, -1]);
  moves.hide('fin-left');
  assert.deepEqual(on(), [-1, -9]);
  moves.hide('fin-left', false);
  assert.deepEqual(on(), [-1, -1]);
});

test('there is a part for each the kit may draw, and a rack for each slot a ship may open', () => {
  const { moves } = twinned();
  assert.equal(moves.uniforms.uAt.value.length, PARTS);
  assert.equal(moves.uniforms.uStock.value.length, MAX_SECONDARY_SLOTS);
  moves.stock(1, 2);
  assert.equal(moves.uniforms.uStock.value[1], 2);
});

test('where a part stands, as one matrix, is where each of its points is carried; none for one that flares, or rides on one that does', () => {
  const k = createKit(), box = (at) => k.box([0.2, 0.2, 0.2], at);
  k.move([1, 0, 0], (s) => ({ turn: [0.4 * s.roll, 0.3, 0.5 * s.roll], slide: [0.2 * s.brake, 0.1, 0.1 * s.yaw], size: [1.2, 0.8, 1 + s.brake] }), () => {
    box([1, 0, 0]);
    k.move([1.5, 0.5, 0], (s) => ({ turn: [0, s.pitch, 0], slide: [0, 0, 0.3] }), () => box([1.5, 0.5, 0]));
  });
  k.move([-1, 0, 0], () => ({ flare: 0.4 }), () => { box([-1, 0, 0]); k.move([-1, 0, 1], () => ({ turn: [0, 0, 1] }), () => box([-1, 0, 1])); });
  k.finish();
  const moves = createMoves(k.parts), flared = k.parts.map((p, i) => { for (let j = i; j >= 0; j = k.parts[j].on) if (k.parts[j].pose(restState()).flare) return true; return false; });
  moves.set({ ...restState(), ...ASKED });
  assert.ok(flared.includes(true) && flared.includes(false));
  for (const [i, no] of [...flared.entries(), [-1, false]]) {
    const m = moves.standing(i);
    if (no) { assert.equal(m, null); continue; }
    for (const at of [[0, 0, 0], [1, 2, 3], [-2, 0.5, 1]]) assert.ok(new Vector3(...at).applyMatrix4(m).distanceTo(moves.carry(new Vector3(...at), i)) < 1e-9, `part ${i}`);
  }
});
