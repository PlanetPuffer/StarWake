// How the rogues' cruiser flies (docs/mockups/rogue-cruiser/flight.js; docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLIGHT, ROUND, charge, createFlight, kick, leave, lose, share, stepFlight } from '../docs/mockups/rogue-cruiser/flight.js';

const DT = 1 / 60, V = (...p) => new THREE.Vector3(...p), DEG = 180 / Math.PI;
/** You, weaving as you fly, at `speed`. */
function you(speed = 50) {
  const o = { pos: V(), vel: V() };
  return { ...o, step(t) { const a = t * 0.1 + 0.8 * Math.sin(t * 0.31); o.vel.set(Math.sin(a) * speed, speed * 0.2 * Math.sin(t * 0.4), -Math.cos(a) * speed); o.pos.addScaledVector(o.vel, DT); } };
}
function fly(s, target, seconds, each = () => {}) { for (let t = 0; t < seconds; t += DT) { target.step?.(t); stepFlight(s, target, DT); each(t); } return s; }
const nose = (s) => V(0, 0, -1).applyQuaternion(s.q), off = (s, target) => nose(s).angleTo(target.pos.clone().sub(s.pos)) * DEG;
const across = (s, v) => v.clone().applyQuaternion(s.q.clone().invert()).setZ(0);
/** How far its own upright leans from the world's, seen along its nose. */
const rolled = (s) => { const up = V(0, 1, 0).applyQuaternion(s.q.clone().invert()); return Math.atan2(up.x, up.y) * DEG; };
const share95 = (list) => list.sort((a, b) => a - b)[Math.floor(list.length * 0.95)];
const SEEDS = [1, 2, 3, 4, 5, 6];

test('open, its prow stays on you as you weave, and it stays upright: the Y of its fins never turns over', () => {
  for (const seed of SEEDS) {
    const target = you(), s = createFlight({ seed, at: [0, 0, 430] }), offs = [], rolls = [];
    fly(s, target, 120, () => { if (s.state === 'glide') { offs.push(off(s, target)); rolls.push(Math.abs(rolled(s))); } });
    assert.ok(share95(offs) < 6, `seed ${seed}: ${share95(offs)} degrees off`);
    assert.ok(rolls.every((r) => r < 35), `seed ${seed}: rolled ${Math.max(...rolls)}`);
  }
});

test('it glides at gun range, for more of the fight than it runs, and slides both ways and up and down', () => {
  let glides = 0, runs = 0;
  const far = [], ways = new Set();
  for (const seed of SEEDS) {
    const target = you(), s = createFlight({ seed, at: [0, 0, 430] });
    fly(s, target, 120, () => {
      if (s.state === 'run') runs++;
      if (s.state !== 'glide') return;
      glides++; far.push(s.pos.distanceTo(target.pos));
      const v = across(s, s.vel.clone().sub(target.vel));
      if (v.length() > 25) ways.add(Math.round(Math.atan2(v.y, v.x) / (Math.PI / 4)) & 7);
    });
  }
  far.sort((a, b) => a - b);
  assert.ok(far[Math.floor(far.length * 0.05)] > FLIGHT.near && far[Math.floor(far.length * 0.95)] < FLIGHT.far, `${far[Math.floor(far.length * 0.05)]} to ${far[Math.floor(far.length * 0.95)]}`);
  assert.ok(glides > 2 * runs, `${glides} against ${runs}`);
  assert.equal(ways.size, 8);
});

test('while it glides nothing but its fins pushes it across, each against its own jet, and none fires before it has glowed', () => {
  const target = { pos: V(), vel: V() }, s = createFlight({ seed: 3, at: [0, 0, 430] }), lit = [0, 0, 0], was = V();
  let pushed = 0, most = 0;
  was.copy(s.vel);
  fly(s, target, 13, () => {
    const got = across(s, s.vel.clone().sub(was).divideScalar(DT)), by = across(s, s.push);
    assert.ok(got.distanceTo(by) < 0.6, `${got.toArray()} against ${by.toArray()}`); // (the engines' own way turns with it in the step)
    pushed += by.length() > 5; most = Math.max(most, by.length());
    s.fins.forEach((f, i) => { if (f.fire > 0) assert.ok(lit[i] >= FLIGHT.lights - 0.03, `fin ${i} had glowed ${lit[i]}`); lit[i] = f.lit > 0 ? lit[i] + DT : 0; });
    was.copy(s.vel);
  });
  assert.ok(pushed > 60 && most > 15 && most <= FLIGHT.jet * 1.01);
});

test('its three fins can push it any way across; with one gone, not that one\'s way', () => {
  for (let a = 0; a < 6.28; a += 0.2) {
    const f = share([Math.cos(a), Math.sin(a)], [true, true, true]), way = [0, 1].map((c) => f.reduce((sum, v, i) => sum - v * [Math.sin(ROUND[i]), Math.cos(ROUND[i])][c], 0)); // each against its own jet
    assert.ok(Math.abs(Math.atan2(way[1], way[0]) - Math.atan2(Math.sin(a), Math.cos(a))) < 0.01, `${way} for ${a}`);
    assert.ok(f.filter((v) => v > 0).length <= 2 && Math.max(...f) <= 1 && Math.max(...f) > 0.55);
  }
  assert.deepEqual(share([0, 1], [true, true, false]), [0, 0, 0]); // (the one that points down is what lifts it)
});

test('a fin shot off, it is slower to slide that fin\'s way, no worse the other, and has to run sooner; two gone, sooner still', () => {
  const reach = (way, gone) => { // how far that way it has gone in 3 s
    const target = { pos: V(), vel: V() }, s = createFlight({ seed: 2, at: [0, 0, 430], slides: [[...way, 9]], gone });
    fly(s, target, 3); return -s.pos.x * Math.sign(way[0]) * (nose(s).z > 0 ? 1 : -1); // (its right is the world's: it looks down -z)
  };
  const left = [-55, 0], right = [55, 0];
  for (const [way, fin, spared] of [[left, 0, right], [right, 1, left]]) { // the fin up on its right pushes it left
    assert.ok(reach(way, [fin]) < reach(way, []) * 0.6, `${reach(way, [fin])} of ${reach(way, [])}`);
    assert.ok(reach(spared, [fin]) > reach(spared, []) * 0.9);
  }
  const glided = (gone) => SEEDS.reduce((sum, seed) => { const target = you(), s = createFlight({ seed, at: [0, 0, 430] }); s.stay = 1; gone.forEach((i) => lose(s, i)); fly(s, target, 120, () => { sum += s.state === 'glide'; }); return sum; }, 0);
  const all = [glided([]), glided([1]), glided([0, 1])];
  assert.ok(all[0] > all[1] && all[1] > all[2] * 1.15, all.join());
});

test('shut, it is as fast as you on the boost and hardly turns; it goes by you, never through you', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const target = you(seed % 2 ? 60 : 45), s = createFlight({ seed, at: [0, 0, 430] });
    let top = 0, turn = 0, near = Infinity;
    fly(s, target, 120, () => { near = Math.min(near, s.pos.distanceTo(target.pos)); if (s.state === 'run') { top = Math.max(top, s.vel.length()); turn = Math.max(turn, s.since > 1.5 && s.pos.distanceTo(target.pos) > FLIGHT.meets + 40 ? Math.hypot(s.spin.x, s.spin.y) : 0); } });
    assert.ok(top > 140 && top < 156, `${top}`);
    assert.ok(turn < FLIGHT.turn / 2 + 0.02, `${turn}`);
    assert.ok(near > 75, `seed ${seed}: ${near} from you`);
  }
});

test('you run, and it catches you', () => {
  const target = { pos: V(), vel: V(0, 0, -60) }, s = createFlight({ seed: 1, at: [0, 0, 1500], open: false });
  target.step = () => target.pos.addScaledVector(target.vel, DT);
  let opened = 0;
  fly(s, target, 60, (t) => { if (!opened && s.state === 'glide' && s.pos.distanceTo(target.pos) < 620) opened = t; });
  assert.ok(opened > 0 && opened < 30, `${opened}`);
});

test('it charges straight at you, and its hull bears off as what its beams meet at reaches you: it is no ram', () => {
  for (const seed of SEEDS) {
    const target = { pos: V(), vel: V() }, s = createFlight({ seed, at: [0, 0, 430] });
    let near = Infinity, point = Infinity;
    charge(s);
    fly(s, target, 7, () => { near = Math.min(near, s.pos.distanceTo(target.pos)); if (s.state === 'run') point = Math.min(point, s.pos.clone().addScaledVector(nose(s), FLIGHT.meets).distanceTo(target.pos)); });
    assert.ok(point < 25, `its beams come within ${point} of you, if you stay`);
    assert.ok(near > 60, `its hull ${near}`);
  }
});

test('a charge asked for as it runs waits for its next; one it breaks off to leave goes by you as well', () => {
  const target = { pos: V(), vel: V() }, late = createFlight({ seed: 3, at: [0, 0, 430] });
  let point = Infinity;
  late.stay = 0;
  fly(late, target, 3); charge(late);
  fly(late, target, 25, () => { if (late.charging && late.state === 'run') point = Math.min(point, late.pos.clone().addScaledVector(nose(late), FLIGHT.meets).distanceTo(target.pos)); });
  assert.ok(point < 30, `${point}`);
  for (const seed of SEEDS) {
    const s = createFlight({ seed, at: [0, 0, 430] });
    let near = Infinity;
    charge(s);
    fly(s, target, 1.6); leave(s);
    fly(s, target, 8, () => { near = Math.min(near, s.pos.distanceTo(target.pos)); });
    assert.ok(near > 60, `seed ${seed}: ${near}`);
  }
});

test('right on top of you it is still somewhere', () => {
  const target = { pos: V(), vel: V() }, s = fly(createFlight(), target, 5);
  assert.ok([...s.pos.toArray(), ...s.q.toArray()].every(Number.isFinite));
});

test('a great gun\'s kick shoves it back, and its fins lean aft and stop it', () => {
  const target = { pos: V(), vel: V() }, s = createFlight({ seed: 2, at: [0, 0, 430], slides: [[0, 0, 60]] });
  let far = 0, aft = 0;
  kick(s, 40);
  fly(s, target, 4, () => { far = Math.max(far, s.pos.z - 430); if (s.fins.every((f) => f.fire > 0.3)) aft = Math.min(aft, s.lean); });
  assert.ok(far > 20 && far < 90, `${far}`);
  assert.ok(aft < -0.4 && s.vel.length() < 15, `${aft}, ${s.vel.length()}`);
});

test('it has had enough: it shuts and is gone, and does not open again', () => {
  const target = you(), s = createFlight({ seed: 4, at: [0, 0, 430] });
  leave(s);
  fly(s, target, 25, (t) => assert.ok(t < 1 || s.state === 'shuts' || s.state === 'run'));
  assert.ok(s.pos.distanceTo(target.pos) > 1500);
});

test('the same seed flies the same', () => {
  const end = () => { const s = createFlight({ seed: 9, at: [0, 0, 430] }); return fly(s, you(), 60).pos.toArray(); };
  assert.deepEqual(end(), end());
});
