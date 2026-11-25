// The sea's surface: its own shader, fogged per pixel like every surface material, with ripples, sky and a glint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWater } from '../src/render/water.js';

const water = () => createWater({ horizon: new THREE.Color(0x8899aa), sunDir: new THREE.Vector3(0, 1, 0), sunColor: new THREE.Color(1, 1, 1) });

test('the water is its own shader: fogged, transparent, with time, sun, sky and quality uniforms', () => {
  const w = water();
  assert.ok(w.material.isShaderMaterial && w.material.fog && w.material.transparent);
  for (const u of ['uTime', 'uSunDir', 'uSunColor', 'uHorizon', 'uDeep', 'uFine', 'fogColor', 'fogNear', 'fogFar']) assert.ok(w.material.uniforms[u], `no ${u}`);
  w.setTime(12.5);
  assert.equal(w.material.uniforms.uTime.value, 12.5);
  w.setQuality('low');
  assert.equal(w.material.uniforms.uFine.value, 0);
  w.setQuality('high');
  assert.equal(w.material.uniforms.uFine.value, 1);
});

test('the shader reads its time and quality: the ripples drift with uTime, and the fine ones come only with uFine', () => {
  const { fragmentShader } = water().material;
  const body = fragmentShader.slice(fragmentShader.indexOf('#include <fog_pars_fragment>')); // past the declarations
  assert.match(body, /wnoise\(p \/ period \+ drift \* uTime\)/, 'the ripples stand still');
  assert.match(body, /if \(uFine > 0\.5\) h \+= layer\(p, 3\.5,[^;]*layer\(p, 1\.3,/, 'the fine ripples ignore the quality');
});

test('the water is fogged by distance per pixel, as every surface material is', () => {
  const { material } = water();
  const shader = { vertexShader: material.vertexShader, fragmentShader: material.fragmentShader, uniforms: material.uniforms };
  material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('vFogPosition = mvPosition.xyz;'), 'not the radial fog');
  assert.ok(shader.fragmentShader.includes('float vFogDepth = length( vFogPosition );'));
  assert.match(shader.fragmentShader, /#include <fog_fragment>/);
});
