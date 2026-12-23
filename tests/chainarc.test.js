// The penetration missile's chain arcs (src/render/chainarc.js): each link after the one before it, on its ships.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { GROW, HOLD, STEP, createChainArcs } from '../src/render/chainarc.js';

const at = (x) => new Vector3(x, 0, 0), DT = 1 / 120;

/** Runs `arcs` for `seconds`, and gives when each arc landed, and where. */
function run(arcs, seconds, where = () => null) {
  const landed = [];
  for (let t = 0; t < seconds; t += DT) arcs.update(DT, where, (p) => landed.push({ t, x: p.x }));
  return landed;
}

test('each link\'s arc starts after the one before it, lands once, and is gone', () => {
  const scene = new Group(), arcs = createChainArcs(scene), lines = scene.children[0];
  assert.equal(scene.children.length, 1, 'one draw');
  arcs.add(1, at(0), 2, at(100), 1);
  arcs.add(2, at(100), 3, at(200), 2);
  const landed = run(arcs, GROW + STEP + HOLD / 2);
  assert.deepEqual(landed.map((l) => l.x), [100, 200]);
  assert.ok(Math.abs(landed[1].t - landed[0].t - STEP) <= 2 * DT, `${landed[1].t - landed[0].t} apart`);
  assert.ok(lines.visible);
  assert.deepEqual(run(arcs, HOLD + STEP), [], 'landed again');
  assert.equal(lines.visible, false);
  assert.ok(lines.geometry.getAttribute('color').array.every((v) => v === 0), 'blanked as it ended');
});

test('an arc follows its ships while they stand', () => {
  const arcs = createChainArcs(new Group());
  arcs.add(1, at(0), 2, at(100), 1);
  assert.deepEqual(run(arcs, GROW * 2, (id) => (id === 2 ? at(150) : null)).map((l) => l.x), [150]);
});
