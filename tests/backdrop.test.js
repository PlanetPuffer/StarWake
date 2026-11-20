import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackdrop } from '../src/render/backdrop.js';

const NEBULA = { colors: [0x3a1c71, 0xd76d77], density: 0.8 };

test("the sky fogs with the scene's own fog colour, after the output transform like every other material", () => {
  const { material } = createBackdrop(NEBULA, 5);
  // three fills fogColor and fogDensity on every material with fog set, in the colour space of what it draws into.
  assert.equal(material.fog, true, 'three never hands the sky the scene fog');
  assert.ok(material.uniforms.fogColor?.value.isColor, 'no fogColor uniform for three to fill');
  assert.ok('fogDensity' in material.uniforms, 'three fails to refresh a FogExp2 without fogDensity');
  const fs = material.fragmentShader;
  const main = fs.indexOf('void main');
  const tone = fs.indexOf('#include <tonemapping_fragment>', main), space = fs.indexOf('#include <colorspace_fragment>', main);
  assert.ok(tone > 0 && space > tone, 'the sky skips the tone mapping and colour space the others get');
  assert.ok(fs.indexOf('fogColor', main) > space, 'the fog is mixed before the output transform, unlike built-in fog');
});
