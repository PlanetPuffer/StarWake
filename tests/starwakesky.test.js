// Communion as it is drawn (src/render/starwakesky.js, starwakemany.js): where its eyes lie, how its light comes and goes, and the many about you.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { createStarwakeMany } from '../src/render/starwakemany.js';
import { createStarwakePlates, layPlates } from '../src/render/starwakeplates.js';
import { createStarwakeSky, eyesNow, lookOf } from '../src/render/starwakesky.js';
import { COMMUNION, HEART, REACH } from '../src/sim/starwakecommunion.js';
import { pilotMarks } from '../src/ui/hud.js';
import { starwakeSim } from './starwakekit.js';

stubCanvas();
const heart = new THREE.Vector3(...HEART), DT = 1 / 60;

test('the eyes lie apart, some 1,800 of them, all the way round, and the great one has its place to itself', () => {
  const [great, ...eyes] = eyesNow();
  assert.equal(great.r, REACH);
  assert.ok(eyes.length > 1500 && eyes.length <= 1800, `${eyes.length}`);
  for (const [i, e] of eyes.entries()) {
    assert.ok(e.d.angleTo(heart) > REACH + e.r, 'none in its place');
    assert.ok(Math.abs(e.east.dot(e.d)) < 1e-6 && Math.abs(e.d.length() - 1) < 1e-6);
    if (i < 90) for (const o of eyes) assert.ok(o === e || o.d.distanceTo(e.d) > (o.r + e.r) * 0.9, 'none over a large one');
  }
  for (const way of [[0, 0, 1], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, -1, 0]]) assert.ok(eyes.filter((e) => e.d.dot(new THREE.Vector3(...way)) > 0.7).length > 80, `${way}`);
});

test('its light rises once and falls once, each over more than a second, and is gone before the real sky is left to itself; nothing of the sky is seen before it or after', () => {
  const at = (mode, t, v = 30) => lookOf({ mode, t, v }, {});
  for (const look of [at('none', 0, 0), at('turn', 1, 1), at('rests', 0), at('light', COMMUNION.light)]) for (const k of ['beam', 'mist', 'dark']) assert.equal(look[k], 0, k);
  assert.equal(at('turn', 2, 2).shown, 0);
  assert.equal(at('light', COMMUNION.light).eaten, 1);
  for (const k of ['beam', 'mist', 'dark']) {
    let turns = 0, up = true, was = 0, fastest = 0;
    for (let t = 0; t <= COMMUNION.light; t += DT) {
      const x = at('light', t)[k];
      if (x !== was && x > was !== up) { up = !up; turns++; }
      fastest = Math.max(fastest, Math.abs(x - was) / DT);
      was = x;
    }
    assert.equal(turns, 1, k);
    assert.ok(fastest < 1.1, `${k}: ${fastest} a second`);
  }
  let held = 0;
  for (let t = 0; t <= COMMUNION.light; t += DT) if (at('light', t).beam > 0.95) held += DT;
  assert.ok(held > 1.5, `the beams stand ${held} s`);
});

/** Communion by itself with its sky and its many, stood `seconds` on; `each(t)`. */
function flown(seconds, each = () => {}, turns = 0) {
  const sim = starwakeSim(), { communion: c } = sim.starwake.road, group = new THREE.Group(), camera = new THREE.PerspectiveCamera(70, 1.6, 0.5, 20000);
  const sky = createStarwakeSky(c, group), many = createStarwakeMany(sim, group, sky), you = new THREE.Vector3(), flight = { position: you, quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(0, 0, -60) };
  const its = { position: new THREE.Vector3(0, 0, -200), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3() }, tell = { stands: (at) => its.position.copy(at), empties() {}, homes() {}, says() {}, mends() {}, fires() {} };
  const at = { sim, c, sky, many, you, its, flight };
  each(at, -1);
  c.begin();
  for (let t = 0; t < seconds; t += DT) {
    you.addScaledVector(flight.velocity, DT);
    camera.position.copy(you).add(new THREE.Vector3(0, 6, 20));
    camera.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turns * t);
    camera.updateMatrixWorld();
    c.step(DT, its, flight, tell);
    sky.update(DT, camera, 1440);
    many.update(DT, you, camera);
    each(at, t);
  }
  return at;
}
const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
/** The copies there are to see: where from the eye, and how far from you. */
const seen = ({ many, you }) => Array.from({ length: many.ships.count }, (_, i) => { many.ships.getMatrixAt(i, m); m.decompose(p, q, s); return { from: p.clone().sub(you), size: s.x }; }).filter((x) => x.size > 0.1);

test('dozens stand about you however far you fly, none on you; a tear takes those before it along, and the third hit all of them', () => {
  let struck = 0;
  const end = flown(COMMUNION.turn + 24, (at, t) => {
    if (t < 0) { assert.ok(!at.many.ships.visible && !at.many.beams.visible && !at.sky.wall.visible && at.sky.eyes.visible, 'only stars before it'); return; }
    if (t > COMMUNION.turn + 1 && struck === 0) {
      const there = seen(at);
      assert.ok(there.length > 24 && there.length < 60, `${there.length} before you at ${t}`);
      for (const { from } of there) assert.ok(from.length() > 45 && from.length() < 400, `${from.length()}`);
    }
    if (t > COMMUNION.turn + 15 + 2 * struck && struck < 3) { struck++; assert.ok(at.c.struck(at.its.position, at.flight)); }
    if (struck === 1 && at.c.v - at.c.lastHit > 1.2) { const there = seen(at), whole = Math.max(...there.map((x) => x.size)); for (const { from, size } of there) assert.ok(size < 0.99 * whole || !at.c.torn(from.sub(new THREE.Vector3(0, 6, 20)).normalize()), 'gone with its strip, or going'); }
  });
  assert.equal(end.c.mode, 'light');
  assert.ok(!end.many.ships.visible && end.many.beams.visible);
});

test('look round as you will, they are there wherever you look', () => {
  flown(COMMUNION.turn + 14, (at, t) => {
    if (t > COMMUNION.turn + 1) { const there = seen(at); assert.ok(there.length > 18, `${there.length} at ${t}`); }
  }, 0.5);
});

test('cut short, its sky is let go of within a second, not left hanging', () => {
  const at = flown(10);
  assert.ok(at.sky.covers);
  at.c.end();
  const camera = new THREE.PerspectiveCamera(70, 1.6, 0.5, 20000);
  for (let t = 0; t < 1; t += DT) at.sky.update(DT, camera, 1440);
  assert.ok(!at.sky.wall.visible && !at.sky.covers);
});

test('unseen or among the many, the Starwake has no name over it', () => {
  const sim = starwakeSim(), { foe } = sim.starwake;
  assert.equal(pilotMarks(sim).length, 1);
  foe.hidden = true;
  assert.equal(pilotMarks(sim).length, 0);
});

/** A hull for the plates: two wings and a body between them, 10 from tip to tip. */
const hull = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 3, 12, 1, 4))); g.updateMatrixWorld(true); return g; };

test('the plates lie on the hull, none by the glass or under it, the tips first, and the same each time', () => {
  const { at, out } = layPlates(hull()), p = new THREE.Vector3();
  assert.ok(at.length > 500);
  at.forEach((m, i) => {
    p.setFromMatrixPosition(m);
    assert.ok(Math.abs(p.x) > 0.6 && Math.abs(p.x) < 5.01 && p.y > -0.21 && Math.abs(p.z) < 1.51, `${p.toArray()}`);
    assert.ok(Math.abs(out[i] - (1 - Math.abs(p.x) / 5) / 0.87) < 0.2, 'in from the tip');
  });
  assert.deepEqual(layPlates(hull()).out, out);
});

test('the plates come in the turn, stay among the many, burn off in the light, and are never there with less of it', () => {
  const group = new THREE.Group(), it = createStarwakePlates(group), mesh = hull(), camera = new THREE.PerspectiveCamera(), look = { air: 0, dark: 0 };
  const seen = (c, less) => { it.update(mesh, c, look, camera, less); return it.plates.visible; };
  for (const [c, there] of [[{ mode: 'none', t: 0, v: 0 }, false], [{ mode: 'turn', t: 9, v: 9 }, false], [{ mode: 'turn', t: 12, v: 12 }, true], [{ mode: 'many', t: 5, v: 18 }, true], [{ mode: 'light', t: 1, v: 30 }, true], [{ mode: 'light', t: 6, v: 35 }, false], [{ mode: 'rests', t: 1, v: 39 }, false]]) {
    assert.equal(seen(c, false), there, `${c.mode} ${c.t}`);
    assert.equal(seen(c, true), false);
  }
  it.dispose();
  assert.equal(group.children.length, 0);
});

test('with less of it no eye opens and no beam comes, and its light is half as bright; its stars are whole again before the real ones are', () => {
  for (let t = 0; t < COMMUNION.light; t += 0.1) {
    const look = lookOf({ mode: 'light', t, v: 30 + t }, {}, true);
    assert.ok(look.great === 0 && look.beam === 0 && look.bright === 0.5);
  }
  const { eaten } = lookOf({ mode: 'light', t: COMMUNION.light, v: 38 }, {});
  assert.equal(eaten, 1);
  assert.equal(lookOf({ mode: 'rests', t: 1, v: 39 }, {}).eaten, 1);
});
