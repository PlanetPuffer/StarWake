import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, hashSeed, randomSeed } from '../src/core/rng.js';

const take = (rng, n) => Array.from({ length: n }, () => rng.next());

test('same seed gives same sequence', () => {
  assert.deepEqual(take(createRng(42), 5), take(createRng(42), 5));
});

test('different seeds differ', () => {
  assert.notDeepEqual(take(createRng(1), 5), take(createRng(2), 5));
});

test('next stays in [0,1)', () => {
  const rng = createRng(9);
  for (let i = 0; i < 10000; i++) {
    const v = rng.next();
    assert.ok(v >= 0 && v < 1, `out of range: ${v}`);
  }
});

test('int(1,6) yields only 1..6 and all of them', () => {
  const rng = createRng(3);
  const seen = new Set();
  for (let i = 0; i < 10000; i++) {
    const v = rng.int(1, 6);
    assert.ok(Number.isInteger(v) && v >= 1 && v <= 6, `bad int: ${v}`);
    seen.add(v);
  }
  assert.equal(seen.size, 6);
});

test('fork is deterministic and label-specific', () => {
  const a1 = take(createRng(5).fork('a'), 5);
  const a2 = take(createRng(5).fork('a'), 5);
  const b = take(createRng(5).fork('b'), 5);
  assert.deepEqual(a1, a2);
  assert.notDeepEqual(a1, b);
});

test('hashSeed is a stable uint32 that depends on every part', () => {
  const h = hashSeed('sector', 3);
  assert.equal(h, hashSeed('sector', 3));
  assert.notEqual(h, hashSeed('sector', 4));
  assert.ok(Number.isInteger(h) && h >= 0 && h <= 0xffffffff);
});

test('randomSeed is a fresh uint32 from Math.random', (t) => {
  const draws = [0, 0.5, 1 - 2 ** -40];
  t.mock.method(Math, 'random', () => draws.shift());
  assert.deepEqual([randomSeed(), randomSeed(), randomSeed()], [0, 2 ** 31, 2 ** 32 - 1]);
});
