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
