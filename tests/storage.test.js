import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../src/platform/storage.js';

test('a backing store that throws falls back to defaults without throwing', () => {
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const s = createStorage('sw', broken);
  assert.equal(s.get('quality', 'high'), 'high');
  assert.doesNotThrow(() => s.set('quality', 'low'));
});

test('no backing store at all behaves the same', () => {
  const s = createStorage('sw', null); // null, not undefined: undefined would fall through to the default (global) backing
  assert.deepEqual(s.get('tuning', { a: 1 }), { a: 1 });
  assert.doesNotThrow(() => s.set('tuning', { a: 2 }));
});

test('values round-trip as JSON under the namespace', () => {
  const map = new Map();
  const backing = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)) };
  const s = createStorage('sw', backing);
  s.set('tuning', { turn: 1.5, invertY: true });
  assert.deepEqual(s.get('tuning', null), { turn: 1.5, invertY: true });
  assert.ok(map.has('sw:tuning'));
});

test('corrupt stored JSON falls back to the default', () => {
  const backing = { getItem: () => '{not json', setItem() {} };
  assert.equal(createStorage('sw', backing).get('x', 7), 7);
});
