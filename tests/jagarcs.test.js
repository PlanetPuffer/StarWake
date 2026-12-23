// The jagged lines of light the Arc caster's leaps are drawn with (src/render/jagarcs.js): one draw, made once, and
// its chain options (an arc starting after the one before, growing to its end, following its ships), which the
// penetration missile's chain is to be drawn with.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Scene, Vector3 } from 'three';
import { createJagArcs, hashNoise } from '../src/render/jagarcs.js';

const RED = new Color(1, 0, 0), at = (x) => new Vector3(x, 0, 0);

test('an arc is drawn from end to end, holds, and is blanked once, in one draw that is never remade', () => {
  const scene = new Scene();
  const arcs = createJagArcs(scene, { name: 'a', max: 2, strands: 1, pieces: 4, sway: 0.1, hold: 0.1, noise: hashNoise });
  const lines = scene.getObjectByName('a'), geometry = lines.geometry, pos = geometry.getAttribute('position'), col = geometry.getAttribute('color');
  arcs.add(at(0), at(80), RED, { seed: 3 });
  arcs.update(0.02);
  assert.ok(lines.visible);
  assert.equal(pos.getX(0), 0);
  assert.equal(pos.getX(7), 80);
  assert.ok(col.getX(0) > 0.9);
  for (let i = 0; i < 10; i++) arcs.update(0.05);
  assert.ok(!lines.visible);
  assert.equal(col.getX(0), 0);
  assert.equal(lines.geometry, geometry);
  arcs.dispose();
  assert.equal(scene.children.length, 0);
});

test("a chain's later link waits its step, grows to its end, follows its ship, and says when it lands", () => {
  const scene = new Scene(), landed = [];
  const arcs = createJagArcs(scene, { name: 'a', max: 2, strands: 1, pieces: 2, sway: 0, grow: 0.1, step: 0.1, hold: 0.5, noise: hashNoise });
  const pos = scene.getObjectByName('a').geometry.getAttribute('position');
  arcs.add(at(0), at(100), RED, { link: 2, toId: 7 });
  const where = (id) => (id === 7 ? at(200) : null), land = (to) => landed.push(to.x);
  arcs.update(0.05, where, land);
  assert.ok(!scene.getObjectByName('a').visible, 'it started before its step');
  arcs.update(0.1, where, land);
  arcs.update(0.04, where, land);
  assert.ok(pos.getX(3) > 0 && pos.getX(3) < 200, `still growing: ${pos.getX(3)}`);
  assert.deepEqual(landed, []);
  arcs.update(0.1, where, land);
  arcs.update(0.02, where, land);
  assert.equal(pos.getX(3), 200);
  assert.deepEqual(landed, [200]);
});

test('a bunched arc gathers its pieces at the end it is seen from, and a rim is drawn beside it', () => {
  const scene = new Scene();
  const pool = createJagArcs(scene, { name: 'bunched', max: 2, strands: 1, pieces: 8, sway: 0, hold: 1, bunch: 2, edge: 0.003, noise: () => 0 });
  const from = new Vector3(), to = new Vector3(0, 0, -64), eye = new Vector3(0, 5, 5);
  pool.add(from, to, new Color(1, 1, 1), { tail: 0 });
  pool.add(from, to, new Color(1, 1, 1), { mirror: true });
  pool.update(0.01, null, null, eye);
  const at = scene.getObjectByName('bunched').geometry.attributes, z = (v) => at.position.getZ(v);
  assert.equal(z(1), -1, 'the first piece is the shortest');
  assert.equal(z(15), -64);
  assert.equal(z(17), -15, 'mirrored, the last piece is');
  assert.equal(at.color.getX(15), 0, 'and a tail of 0 runs out to nothing');
  const rim = scene.getObjectByName('bunchedRim');
  assert.ok(rim.visible && rim.geometry.attributes.color.getW(0) > 0.9 && rim.geometry.attributes.position.getX(0) !== 0);
  pool.dispose();
  assert.equal(scene.children.length, 0);
});
