// The wild mimic (render/geodestone.js, gen/shipkit/geode.js): one of the field's stones asleep, that same stone cut into petals once it wakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { pickPalette } from '../src/gen/palettes.js';
import { planShip } from '../src/gen/shipplan.js';
import { PETALS } from '../src/gen/shipkit/geode.js';
import { buildShipMesh } from '../src/render/ships.js';
import { takeStones } from '../src/render/stones.js';

const plan = planShip(createRng(4), 'mimic'), palette = { ...pickPalette(createRng(3), 'creature', 'mimic'), rock: 'ice' };
const shown = (root) => { const out = []; root.updateMatrixWorld(true); root.traverseVisible((o) => { if (o.isMesh && o.geometry.attributes.position.count) out.push(o); }); return out; };
const area = (g) => { const p = g.attributes.position, i = g.index.array, [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()); let sum = 0; for (let t = 0; t < i.length; t += 3) sum += b.fromBufferAttribute(p, i[t + 1]).sub(a.fromBufferAttribute(p, i[t])).cross(c.fromBufferAttribute(p, i[t + 2]).sub(a)).length() / 2; return sum; };

test('asleep it is one of its field\'s own stones and nothing else', () => {
  const { stones, release } = takeStones('ice');
  for (let seed = 0; seed < 8; seed++) {
    const mesh = buildShipMesh(plan, palette, { seed }), drawn = shown(mesh);
    assert.equal(drawn.length, 1);
    assert.ok(stones.some((s) => s.fine === drawn[0].geometry));
    assert.ok(Math.abs(drawn[0].getWorldScale(new THREE.Vector3()).x - plan.radius) < 1e-9);
    mesh.userData.dispose();
  }
  release();
});

test('awake, that stone stands in petals and a back that are all of it, over a lit inside; shut again it is whole', () => {
  const mesh = buildShipMesh(plan, palette, { seed: 2 }), whole = shown(mesh)[0].geometry;
  mesh.userData.wake(1, 99);
  const drawn = shown(mesh), pieces = drawn.filter((o) => o.material === drawn.find((m) => m.geometry !== whole && m.userData.paintOf && !m.userData.standAt).material);
  assert.equal(pieces.length, PETALS + 1);
  assert.ok(drawn.length > pieces.length, 'its inside');
  assert.ok(pieces.reduce((sum, o) => sum + area(o.geometry), 0) > area(whole) * 1.1, 'with its broken edges');
  const corners = pieces.reduce((n, o) => n + o.geometry.index.count, 0);
  assert.ok(corners > whole.index.count, 'no face of it is lost');
  mesh.userData.wake(0, 99);
  assert.deepEqual(shown(mesh).map((o) => o.geometry), [whole]);
  mesh.userData.dispose();
});

test('burst open it is drawn no further out than a hair past what is hit, and near it', () => {
  const mesh = buildShipMesh(plan, palette, { seed: 1 }), v = new THREE.Vector3();
  for (const open of [0.4, 0.8, 1]) {
    mesh.userData.wake(open, 99);
    let far = 0;
    for (const o of shown(mesh)) if (o.userData.paintOf && !o.userData.standAt) for (let i = 0; i < o.geometry.attributes.position.count; i++) far = Math.max(far, v.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld).length() / plan.radius);
    assert.ok(far > 0.98 && far < 1.125, `${open}: ${far.toFixed(3)} of its radius`);
  }
  mesh.userData.dispose();
});
