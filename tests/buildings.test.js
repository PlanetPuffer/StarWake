// The city's buildings: their window patch on the real lambert shader, and a planet's tables covering every biome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BIOMES } from '../src/gen/terrain.js';
import { WINDOWS, withWindows } from '../src/render/buildings.js';
import { radialFog } from '../src/render/fog.js';
import { ATMOSPHERE, PLANET_TYPES } from '../src/render/bodies.js';

test('the window patch lands on the real lambert shader, after the radial fog, keyed apart', () => {
  const material = withWindows(radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  const lib = THREE.ShaderLib.lambert;
  const shader = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: THREE.UniformsUtils.clone(lib.uniforms) };
  material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('vFogPosition = mvPosition.xyz;'), 'the radial fog was lost');
  assert.ok(shader.vertexShader.includes('vBuildingPos'), 'no position for the windows');
  assert.ok(shader.fragmentShader.includes('windows(diffuseColor.rgb'), 'the facades have no windows');
  assert.ok(shader.fragmentShader.includes('totalEmissiveRadiance += windowGlow;'), 'the lit windows do not glow');
  assert.deepEqual(shader.uniforms.uWindow.value.toArray(), [WINDOWS.bay, WINDOWS.floor, WINDOWS.lit]);
  assert.notEqual(material.customProgramCacheKey(), radialFog(new THREE.MeshLambertMaterial()).customProgramCacheKey());
});

test('every planet type, every biome and the gas giant, has a shader type and an atmosphere, each its own type', () => {
  for (const type of [...BIOMES, 'gas']) {
    assert.ok(Number.isInteger(PLANET_TYPES[type]), `${type}: no shader type`);
    assert.ok(Number.isInteger(ATMOSPHERE[type]), `${type}: no atmosphere`);
  }
  assert.equal(new Set(Object.values(PLANET_TYPES)).size, Object.keys(PLANET_TYPES).length);
});
