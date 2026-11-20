// The ground's per-pixel detail: the per-biome table, the uniforms it makes for a terrain, and the shader patch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { GROUND_DETAIL, detailUniforms } from '../src/render/grounddetail.js';

test('every biome has a detail entry, and only the parts its ground has', () => {
  assert.deepEqual(Object.keys(GROUND_DETAIL).sort(), [...BIOMES].sort());
  const has = (b, part) => GROUND_DETAIL[b][part] !== null;
  assert.ok(has('rocky', 'strata') && has('desert', 'strata'));
  assert.ok(has('desert', 'ripples') && !has('rocky', 'ripples'));
  assert.ok(has('rocky', 'snow') && has('ice', 'snow') && !has('desert', 'snow'));
  assert.ok(has('ocean', 'shore') && !has('desert', 'shore'));
  assert.ok(has('lava', 'crust') && !has('ocean', 'crust'));
  for (const b of BIOMES) {
    const d = GROUND_DETAIL[b];
    assert.ok(d.grain > 0 && d.grain <= 0.15, b);
    assert.ok(d.patch.scale >= 50 && d.patch.strength > 0 && d.patch.strength <= 1, b);
    assert.ok(d.patch.shade.every((k) => k > 0.5 && k < 1.5), b);
  }
});

test('the uniforms follow the terrain: ripples across the wind, snow over the mean, shore at the water, parts off where absent', () => {
  const t = (biome) => createTerrain(planSurface(5, biome));
  const desert = detailUniforms(t('desert')), w = t('desert').plan.wind;
  assert.ok(Math.abs(desert.uRipple.value.x - Math.cos(w)) < 1e-9 && Math.abs(desert.uRipple.value.y - Math.sin(w)) < 1e-9);
  assert.ok(desert.uRipple.value.w > 0);
  const ice = t('ice');
  assert.equal(detailUniforms(ice).uSnow.value.x, ice.mean + GROUND_DETAIL.ice.snow.above);
  const ocean = t('ocean');
  assert.equal(detailUniforms(ocean).uShore.value.x, ocean.plan.liquid.level);
  const rocky = detailUniforms(t('rocky'));
  assert.equal(rocky.uRipple.value.w, 0);
  assert.equal(rocky.uShore.value.z, 0);
  assert.equal(rocky.uCrust.value.z, 0);
  assert.equal(detailUniforms(t('lava')).uSnow.value.y, 0);
  assert.equal(rocky.uFine.value, 1);
});
