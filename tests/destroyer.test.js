// What the navies' destroyers share as they fight (src/sim/destroyer.js; docs/superpowers/specs/2026-12-31-destroyers-design.md §2, §4, §5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { get } from '../src/render/kitbuild.js';
import { MUZZLES, DESTROYERS as DRAWN } from '../src/gen/shipkit/destroyers.js';
import { BOXES, DESTROYERS, PARTS, PLATES, PORTS, TURN_GAP, bears, createPlates, createTurns, isBare, limping, plateAt, throughPlate } from '../src/sim/destroyer.js';

const V = (...a) => new Vector3(...a), FITTED = DRAWN.hegemony.fittings;

test('its plates and parts are where they are drawn, under the same names', () => {
  for (const p of createPlates(1)) {
    const at = FITTED.find((f) => f.name === p.name).at;
    assert.equal(plateAt(createPlates(1), V(...at))?.name, p.name);
  }
  for (const p of PARTS.hegemony) assert.ok(V(...p.at).distanceTo(V(...FITTED.find((f) => f.name === p.name).at)) < p.r, p.name);
  for (const at of [[0, 15, 15], [18, 2, -20], [18, 2, 40]]) assert.equal(plateAt(createPlates(1), V(...at)), null, `no plate at ${at}`);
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
  const boxes = BOXES.hegemony;
  for (const from of PORTS.hegemony) assert.ok(boxes.every((b) => from.some((v, i) => Math.abs(v - b[i]) >= b[i + 3])), `port ${from} is out of the hull`);
  for (const d of [100, 200, 300, 500]) {
    for (let i = 0; i < 600; i++) { // evenly over a ball
      const y = 1 - (2 * i + 1) / 600, r = Math.sqrt(1 - y * y), a = i * 2.399963;
      const to = V(r * Math.cos(a), y, r * Math.sin(a)).multiplyScalar(d);
      assert.ok(PORTS.hegemony.some((p) => bears(boxes, p, to)), `nothing bears on ${to.toArray().map(Math.round)}`);
    }
  }
});

test('its boxes are as it is drawn, and its small guns fire out of its skin', () => {
  const mesh = new Mesh(get({ warship: DRAWN.hegemony }, true).geometry, new MeshBasicMaterial({ side: DoubleSide })), { unit } = DRAWN.hegemony, at = mesh.geometry.attributes.position, p = V(0, 0, 0);
  const gap = (b) => Math.hypot(...[0, 1, 2].map((a) => Math.max(0, Math.abs(p.getComponent(a) - b[a]) - b[a + 3])));
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i).multiplyScalar(unit);
    const out = Math.min(...BOXES.hegemony.map(gap));
    assert.ok(out < 2, `${p.toArray().map((v) => v.toFixed(1))} is ${out.toFixed(1)} out of its boxes`);
  }
  for (const [i, out] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]].entries()) {
    const way = V(...out).negate(), hit = new Raycaster(V(...PORTS.hegemony[i]).divideScalar(unit), way).intersectObject(mesh)[0];
    assert.ok(hit?.distance * unit < 1, `port ${i}: ${hit && hit.distance * unit} off the skin`);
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
