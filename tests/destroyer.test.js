// What the navies' destroyers share as they fight (src/sim/destroyer.js; docs/superpowers/specs/2026-12-31-destroyers-design.md §2, §4, §5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { get } from '../src/render/kitbuild.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { MUZZLES, DESTROYERS as DRAWN } from '../src/gen/shipkit/destroyers.js';
import { BOXES, DESTROYERS, PARTS, PLATES, PORTS, TURN_GAP, bears, createPlates, createTurns, isBare, limping, plateAt, throughPlate } from '../src/sim/destroyer.js';

const V = (...a) => new Vector3(...a), fitted = (side, name) => DRAWN[side].fittings.find((f) => f.name === name), SIDES = ['hegemony', 'compact'];

test('its plates and parts are where they are drawn, under the same names', () => {
  for (const p of createPlates(1)) {
    const at = fitted('hegemony', p.name).at;
    assert.equal(plateAt(createPlates(1), V(...at))?.name, p.name);
  }
  for (const side of SIDES) for (const p of PARTS[side]) assert.ok(V(...p.at).distanceTo(V(...fitted(side, p.name).at)) < p.r, `${side}: ${p.name}`);
  for (const at of [[0, 15, 15], [18, 2, -20], [18, 2, 40]]) assert.equal(plateAt(createPlates(1), V(...at)), null, `no plate at ${at}`);
});

/** The hull of `side`'s as it is drawn, `fine` or from afar, in units, with no wreckage; `of(i)` the fitting that corner `i` comes off with, or null. */
function hull(side, fine) {
  const { unit, far, fittings } = DRAWN[side], geometry = get({ warship: fine ? DRAWN[side] : far }, true).geometry.clone().scale(unit, unit, unit), { act, position } = geometry.attributes;
  const whole = [];
  for (let i = 0; i < position.count; i++) if (act.getY(i) !== WHEN.gone) whole.push(i);
  geometry.setIndex(whole);
  return { mesh: new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide })), whole, of: (i) => (act.getY(i) === WHEN.whole ? fittings[act.getX(i)].name : null) };
}

test('the parts of both are drawn, near and far, where a shot takes them off', () => {
  for (const side of SIDES) for (const fine of [true, false]) {
    const { mesh, whole, of } = hull(side, fine), at = mesh.geometry.attributes.position;
    for (const p of PARTS[side]) {
      const mid = V(0, 0, 0), v = V(0, 0, 0), flank = Math.sign(p.at[0]);
      const its = whole.filter((i) => (p.does !== 'engine' ? of(i) === p.name : v.fromBufferAttribute(at, i).z > 44 && v.x * flank > 6));
      for (const i of its) mid.add(v.fromBufferAttribute(at, i));
      assert.ok(its.length > 0, `${side}: ${p.name} is drawn`);
      assert.ok(mid.divideScalar(its.length).distanceTo(V(...p.at)) < p.r, `${side}: ${p.name}: drawn about ${mid.toArray().map((n) => n.toFixed(1))}`);
    }
  }
});

test('the plate a shot from the side meets is the plate that is drawn there, near and far', () => {
  for (const fine of [true, false]) {
    const { mesh, of } = hull('hegemony', fine), plates = createPlates(1), eye = new Raycaster();
    for (const s of [1, -1]) {
      let seen = 0, its = 0, others = 0;
      for (let y = -12; y <= 14; y += 2) for (let z = -4; z <= 36; z += 0.5) {
        eye.set(V(60 * s, y, z), V(-s, 0, 0));
        const met = eye.intersectObject(mesh)[0], name = met && of(met.face.a);
        if (!name?.startsWith('plate')) continue;
        const plate = plateAt(plates, met.point)?.name;
        seen++;
        if (plate === name) its++; else if (plate) others++;
      }
      assert.ok(seen > 200, `${seen} places on them`);
      assert.ok(its / seen > 0.95 && others / seen < 0.04, `${its} its own, ${others} another's, of ${seen}`);
    }
  }
});

test('a heavy blow blows a plate off and 30% of it goes through, whatever was left of it', () => {
  const [p] = createPlates(1.5);
  throughPlate(p, 11);
  assert.equal(throughPlate(p, 50), 15);
  assert.ok(p.off);
  assert.equal(throughPlate(p, 50), 50 * PLATES.bare, 'the bare place takes more');
});

test('light fire wears the plate alone, and what is over goes to the hull', () => {
  const [p] = createPlates(1.5);
  for (let i = 0; i < 5; i++) assert.equal(throughPlate(p, 11), 0);
  assert.ok(!p.off);
  assert.equal(throughPlate(p, 11), 6);
  assert.ok(p.off);
  assert.equal(throughPlate(null, 11), 11, 'bow and stern have none');
});

test('two plates gone make a side its weak one', () => {
  const plates = createPlates(1);
  throughPlate(plates[0], 20);
  assert.ok(!isBare(plates, 'r'));
  throughPlate(plates[2], 20);
  assert.ok(isBare(plates, 'r') && !isBare(plates, 'l'));
});

test('an engine gone halves its turn; both, no turn and 0.35 of its speed', () => {
  const f = DESTROYERS.hegemony.flight, one = limping(f, 1), both = limping(f, 2);
  assert.deepEqual([one.yawRate, one.maxSpeed], [f.yawRate / 2, f.maxSpeed]);
  assert.deepEqual([both.yawRate, both.pitchRate], [0, 0]);
  assert.ok(Math.abs(both.maxSpeed - f.maxSpeed * 0.35) < 1e-9);
});

test('one or more of its small guns bears on any place within their range, and never through its own hull', () => {
  for (const side of SIDES) {
    const boxes = BOXES[side];
    for (const from of PORTS[side]) assert.ok(boxes.every((b) => from.some((v, i) => Math.abs(v - b[i]) >= b[i + 3])), `${side}: port ${from} is out of the hull`);
    for (const d of [100, 200, 300, 500]) {
      for (let i = 0; i < 600; i++) { // evenly over a ball
        const y = 1 - (2 * i + 1) / 600, r = Math.sqrt(1 - y * y), a = i * 2.399963;
        const to = V(r * Math.cos(a), y, r * Math.sin(a)).multiplyScalar(d);
        assert.ok(PORTS[side].some((p) => bears(boxes, p, to)), `${side}: nothing bears on ${to.toArray().map(Math.round)}`);
      }
    }
  }
});

test('the boxes of both are as they are drawn, and their small guns fire out of their skin', () => {
  for (const side of SIDES) {
    const mesh = new Mesh(get({ warship: DRAWN[side] }, true).geometry, new MeshBasicMaterial({ side: DoubleSide })), { unit } = DRAWN[side], { position: at, act } = mesh.geometry.attributes, p = V(0, 0, 0);
    const gap = (b) => Math.hypot(...[0, 1, 2].map((a) => Math.max(0, Math.abs(p.getComponent(a) - b[a]) - b[a + 3])));
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).multiplyScalar(unit);
      const out = Math.min(...BOXES[side].map(gap));
      const most = side === 'compact' && act.getY(i) === WHEN.gone ? 5 : 2; // (the torn ribs the Compact's dish and racks leave stand a little out)
      assert.ok(out < most, `${side}: ${p.toArray().map((v) => v.toFixed(1))} is ${out.toFixed(1)} out of its boxes`);
    }
    for (const [i, out] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]].entries()) {
      const way = V(...out).negate(), hit = new Raycaster(V(...PORTS[side][i]).divideScalar(unit), way).intersectObject(mesh)[0];
      assert.ok(hit?.distance * unit < 1, `${side}: port ${i}: ${hit && hit.distance * unit} off the skin`);
    }
  }
});

test('what its great gun and its missile leave by is clear ahead', () => {
  const [x, y, z] = MUZZLES.hegemony.gun;
  assert.ok(bears(BOXES.hegemony, [x, y, z - 2.3], V(x, y, -1500)));
});

test('destroyers of a side take turns, the next not before its gap is over', () => {
  const t = createTurns();
  assert.ok(t.take(1, 0) && t.take(1, 1) && !t.take(2, 1));
  t.end(2, 3); // not its to end
  assert.ok(!t.take(2, 3));
  t.end(1, 5);
  assert.ok(!t.take(2, 5 + TURN_GAP - 0.1) && t.take(2, 5 + TURN_GAP));
});
