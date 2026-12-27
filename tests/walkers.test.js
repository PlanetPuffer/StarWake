import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { get } from '../src/render/kitbuild.js';
import { WALKERS, liftOf, planWalker } from '../src/gen/walkerplan.js';
import { breakKnee, createGait, mouthOf, placeGait, stepGait } from '../src/gen/walkergait.js';
import { WALKER_DESIGNS } from '../src/gen/walkers/index.js';
import { UNIT, WALKER_PAINTS } from '../src/gen/walkers/shared.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { makeSolid, solidGap } from '../src/sim/solids.js';
import { createWalker, posedWalker } from '../src/render/walker.js';
import { report, checkModel } from '../scripts/studio/check.js';

setFlagsFromString('--expose_gc');
const gc = runInNewContext('gc');
const shapeOf = (design) => get({ warship: design }, true);
const trisOf = (design) => shapeOf(design).geometry.attributes.position.count / 3;

for (const [id, { body, leg }] of Object.entries(WALKER_DESIGNS)) {
  const w = WALKERS[id];

  test(`${id}: drawn with no mistake, through all its dials`, () => {
    const found = checkModel({ name: id, walker: id });
    assert.equal(found.findings.length, 0, report(found));
  });

  test(`${id}: no heavier than a great boss, one draw for the body and one a leg`, () => {
    const near = trisOf(body) + w.legs.hips.length * trisOf(leg), far = trisOf(body.far) + w.legs.hips.length * trisOf(leg.far);
    assert.ok(near < 36000, `${near} triangles`);
    assert.ok(far < near * 0.65, `far off ${far} of ${near}`);
    const walker = createWalker(id);
    let draws = 0;
    walker.object.traverse((o) => { if (o.isMesh) draws++; });
    assert.equal(draws, 1 + w.legs.hips.length);
    walker.dispose();
  });

  test(`${id}: far off it has the same parts and fittings`, () => {
    for (const d of [body, leg]) { const [a, b] = [shapeOf(d), shapeOf(d.far)]; assert.equal(a.parts.length, b.parts.length); assert.equal(a.acts.length, b.acts.length); }
  });

  test(`${id}: every dial of its plan is drawn, and every gun's mouth is where the plan says`, () => {
    const names = new Set(body.fittings.map((f) => f.name));
    for (const g of w.guns) assert.ok(names.has(g.name), g.name);
    for (const n of ['core', 'house', 'hatch-1', 'hatch-2']) assert.ok(names.has(n), n);
    const { geometry, parts, acts } = shapeOf(body), { position, part, act } = geometry.attributes, moves = createMoves(parts), p = new Vector3();
    assert.equal(new Set(acts.slice(1).map((a) => a.dial)).size, names.size, 'a fitting nothing is drawn of');
    for (const [yaw, pitch] of [[0, 0], [0.2, 0.18], [0, 1.2]]) for (const g of w.guns) for (const m of g.mouths) {
      if (pitch > liftOf(g, yaw)) continue;
      const fittings = Object.fromEntries(body.fittings.map((f) => [f.name, { open: 0, yaw: (f.yaw ?? 0) + yaw, pitch, kick: 0 }]));
      moves.set({ ...restState(), fittings });
      const at = new Vector3(), out = [0, 0, 0];
      mouthOf({ m: [1, 0, 0, 0, 1, 0, 0, 0, 1], pos: [0, 0, 0] }, g, { yaw: g.rest + yaw, pitch }, g.mouths.indexOf(m), out, [0, 0, 0]);
      at.fromArray(out);
      let near = Infinity;
      for (let v = 0; v < position.count; v++) if (part.getX(v) >= 0 && (act.getX(v) < 0 || act.getY(v) !== WHEN.gone)) near = Math.min(near, moves.carry(p.fromBufferAttribute(position, v), part.getX(v)).multiplyScalar(UNIT).distanceTo(at));
      assert.ok(near < (g.kind === 'great' ? 6 : 4), // (the great gun's is the middle of a wide bore)
        `${g.name}'s mouth is ${near.toFixed(1)} from anything drawn, turned ${yaw}, ${pitch}`);
    }
  });

  test(`${id}: its solids lie where its body is drawn`, () => {
    const { geometry } = shapeOf(body), { position, part } = geometry.attributes, solids = planWalker(id).solids.map(makeSolid), p = new Vector3();
    let out = 0, all = 0;
    for (let v = 0; v < position.count; v += 3) {
      if (part.getX(v) >= 0) continue;
      p.fromBufferAttribute(position, v).multiplyScalar(UNIT); all++;
      if (Math.min(...solids.map((s) => solidGap(s, p))) > 9) out++;
    }
    assert.ok(out < all * 0.12, `${((100 * out) / all).toFixed(0)}% of it stands out of them`);
    for (const [i, s] of solids.entries()) { // and none is far bigger than what is there
      let near = Infinity;
      for (let v = 0; v < position.count; v += 3) near = Math.min(near, solidGap(s, p.fromBufferAttribute(position, v).multiplyScalar(UNIT)));
      assert.ok(near < 0, `solid ${i} holds nothing`);
    }
  });

  if (w.crest) test(`${id}: its crest is as high as its crown is drawn`, () => {
    const { position } = shapeOf(body).geometry.attributes;
    let top = 0;
    for (let v = 0; v < position.count; v++) top = Math.max(top, position.getY(v) * UNIT);
    assert.ok(Math.abs(top - w.crest) < 3, `drawn to ${top.toFixed(1)}, its crest ${w.crest}`);
  });

  test(`${id}: drawn, its hips, knees and soles are where its gait has them, standing, turning and broken`, () => {
    const walker = createWalker(id), g = placeGait(createGait(w), (x, z) => 8 * Math.sin(x * 0.02 + z * 0.01), 5, 9, 0.7), p = new Vector3(), m = new Matrix4();
    const ground = (x, z) => 8 * Math.sin(x * 0.02 + z * 0.01), { parts } = shapeOf(leg);
    const foot = parts.length - 1;
    for (let t = 0; t < 20; t += 1 / 30) {
      if (Math.abs(t - 12) < 0.02) breakKnee(g, 1);
      stepGait(g, 1 / 30, ground, 9, t > 5 ? 0.15 : 0);
      if (Math.round(t * 30) % 40) continue;
      walker.follow(g);
      walker.object.updateMatrixWorld(true);
      g.legs.forEach((l, i) => {
        const ship = walker.legs[i], moves = createMoves(parts);
        moves.set(ship.flying); m.copy(ship.object.matrixWorld);
        const drawn = (v, on) => moves.carry(p.set(...v), on).applyMatrix4(m);
        const [a, b] = [w.legs.thigh / UNIT, w.legs.shin / UNIT];
        assert.ok(drawn([0, 0, -a], -1).distanceTo(new Vector3(...l.knee)) < 0.01);
        assert.ok(drawn([0, 0, -a - b], foot).distanceTo(new Vector3(...l.ankle)) < 0.01, 'its ankle');
        const sole = drawn([0, 0, -a - b - w.legs.sole / UNIT], foot).clone(), want = new Vector3(...l.ankle).addScaledVector(new Vector3(...l.sole), -w.legs.sole);
        assert.ok(sole.distanceTo(want) < 0.05, `its sole is ${sole.distanceTo(want).toFixed(2)} off`);
        assert.ok(ship.flying.leg.bend < 0, 'its knee bends the wrong way');
      });
    }
    walker.dispose();
  });

  test(`${id}: knees go one by one, then all of it burns, and it can be made whole`, () => {
    const { set, walker } = posedWalker(id);
    set({ broken: [1, 2] });
    assert.deepEqual(walker.legs.map((l) => l.fittings.knee.gone), w.legs.hips.map((_, i) => i === 1 || i === 2));
    const hurt = walker.fires.length;
    assert.ok(hurt >= 4, 'each knee burns, and a wound in the body with it');
    set({ broken: [0, 1, 2], fallen: 4 });
    assert.ok(walker.fires.length > hurt && walker.body.fittings.core.gone);
    set();
    assert.ok(!walker.fires.length && !walker.body.fittings.core.gone && walker.legs.every((l) => !l.fittings.knee.gone));
  });

  test(`${id}: stood on its gait each frame, it makes next to no garbage`, () => {
    const walker = createWalker(id), g = placeGait(createGait(w), () => 0, 0, 0, 0);
    const step = (n) => { for (let i = 0; i < n; i++) { stepGait(g, 1 / 60, () => 0, 9, 0.05); walker.follow(g); } };
    step(3000);
    let each = Infinity; // the least of a few goes: what the engine makes meanwhile (code it is still building) only adds
    for (let k = 0; k < 12 && each >= 2048; k++) {
      step(1000);
      gc();
      const was = process.memoryUsage().heapUsed;
      step(200);
      each = Math.min(each, (process.memoryUsage().heapUsed - was) / 200);
    }
    assert.ok(each < 2048, `${Math.round(each)} bytes a frame`);
    walker.dispose();
  });
}

test('every side has its paints', () => { for (const p of Object.values(WALKER_PAINTS)) for (const s of ['body', 'accent', 'patch', 'dark', 'metal', 'flesh', 'vein', 'soot', 'lamp', 'fire']) assert.ok(p[s] !== undefined); });
