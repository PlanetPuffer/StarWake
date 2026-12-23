// The penetration missile's chain arcs (src/render/chainarc.js): one draw, each link after the one before it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { HOLD, MAX_ARCS, STEP, createChainArcs } from '../src/render/chainarc.js';

const at = (x) => new Vector3(x, 0, 0);

test('each link\'s arc starts after the one before it, lands once, and is gone', () => {
  const scene = new Group(), arcs = createChainArcs(scene), landed = [];
  const lines = scene.children[0], where = () => null, land = (p) => landed.push(p.x);
  assert.equal(scene.children.length, 1, 'one draw');
  arcs.add(1, at(0), 2, at(100), 1);
  arcs.add(2, at(100), 3, at(200), 2);
  arcs.update(STEP, where, land);
  assert.deepEqual(landed, [100]);
  assert.ok(lines.visible);
  arcs.update(STEP, where, land);
  assert.deepEqual(landed, [100, 200]);
  for (let i = 0; i < 60; i++) arcs.update((HOLD + STEP) / 20, where, land);
  assert.deepEqual(landed, [100, 200]);
  assert.equal(arcs.live, 0);
  assert.equal(lines.visible, false);
  assert.ok(lines.geometry.getAttribute('color').array.every((v) => v === 0), 'blanked as it ended');
});

test('an arc follows its ships while they stand, and its buffer never grows', () => {
  const scene = new Group(), arcs = createChainArcs(scene), landed = [];
  const size = scene.children[0].geometry.getAttribute('position').count;
  for (let k = 0; k < MAX_ARCS * 2; k++) arcs.add(1, at(0), 2, at(100), 1);
  assert.equal(arcs.live, MAX_ARCS);
  arcs.update(STEP, (id) => (id === 2 ? at(150) : null), (p) => landed.push(p.x));
  assert.equal(landed[0], 150);
  assert.equal(scene.children[0].geometry.getAttribute('position').count, size);
});
