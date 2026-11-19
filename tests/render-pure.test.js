import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePixelRatio } from '../src/render/renderer.js';

test('high quality caps the pixel ratio at 2', () => {
  assert.equal(computePixelRatio(3, 'high'), 2);
  assert.equal(computePixelRatio(1.5, 'high'), 1.5);
});

test('low quality renders at 1x', () => {
  assert.equal(computePixelRatio(3, 'low'), 1);
  assert.equal(computePixelRatio(1, 'low'), 1);
});

test('a drawn rock fills its collision sphere: no invisible walls, little poking out', async () => {
  const { rockGeometry } = await import('../src/render/asteroids.js');
  const { ROCK_EXTENT } = await import('../src/gen/scene.js');
  for (const seed of [1, 7, 11, 157, 2024]) {
    const pos = rockGeometry(seed).attributes.position;
    const r = [];
    for (let i = 0; i < pos.count; i++) r.push(Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i)));
    r.sort((a, b) => a - b);
    const median = r[Math.floor(r.length / 2)];
    assert.ok(median >= 0.88, `seed ${seed}: median surface at ${median.toFixed(2)} of the collider`);
    assert.ok(r[0] >= 0.68, `seed ${seed}: deepest point at ${r[0].toFixed(2)}`);
    assert.ok(r.at(-1) <= ROCK_EXTENT, `seed ${seed}: a bump reaches ${r.at(-1).toFixed(2)}, past the planner's ${ROCK_EXTENT}`);
  }
});
