import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { STAR_COLORS } from '../src/gen/scene.js';
import { starLight } from '../src/render/bodies.js';

const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

test('every star colour gives off the same light, keeping its hue', () => {
  const reference = luminance(new Color(0xffa552));
  for (const hex of STAR_COLORS) {
    const raw = new Color(hex), lit = starLight(hex);
    assert.ok(Math.abs(luminance(lit) / reference - 1) < 0.01, `${hex.toString(16)}: ${luminance(lit)} vs ${reference}`);
    const k = lit.r / raw.r;
    assert.ok(Math.abs(lit.g - raw.g * k) < 1e-9 && Math.abs(lit.b - raw.b * k) < 1e-9, `${hex.toString(16)} changed hue`);
  }
});
