import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { createNoise3D, fbm3 } from '../src/core/noise.js';

test('noise is deterministic per seed', () => {
  const a = createNoise3D(createRng(11));
  const b = createNoise3D(createRng(11));
  const c = createNoise3D(createRng(12));
  assert.equal(a(1.3, 2.7, -0.4), b(1.3, 2.7, -0.4));
  assert.notEqual(a(1.3, 2.7, -0.4), c(1.3, 2.7, -0.4));
});

test('noise and fbm are bounded to [-1,1]', () => {
  const rng = createRng(4);
  const n = createNoise3D(rng);
  for (let i = 0; i < 10000; i++) {
    const x = rng.range(-500, 500), y = rng.range(-500, 500), z = rng.range(-500, 500);
    const v = n(x, y, z);
    const f = fbm3(n, x, y, z);
    assert.ok(Math.abs(v) <= 1, `noise out of range: ${v}`);
    assert.ok(Math.abs(f) <= 1, `fbm out of range: ${f}`);
  }
});

test('noise is continuous', () => {
  const rng = createRng(8);
  const n = createNoise3D(rng);
  for (let i = 0; i < 1000; i++) {
    const x = rng.range(-50, 50), y = rng.range(-50, 50), z = rng.range(-50, 50);
    assert.ok(Math.abs(n(x, y, z) - n(x + 1e-4, y, z)) < 1e-2);
  }
});

test('noise is not flat', () => {
  const rng = createRng(2);
  const n = createNoise3D(rng);
  let min = 1, max = -1;
  for (let i = 0; i < 2000; i++) {
    const v = n(rng.range(-100, 100), rng.range(-100, 100), rng.range(-100, 100));
    min = Math.min(min, v); max = Math.max(max, v);
  }
  assert.ok(max - min > 1.0, `range too small: ${min}..${max}`);
});
