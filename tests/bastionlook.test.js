// Whether the Bastion's hull can be read: painted light enough for its star to show it, its parts told apart in tone,
// and its shaded side lit a little by a fill of its own (space has next to no light but the star's), in the two
// materials it already draws with, whose shaders are ready before a fight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, capitalSwatches } from '../src/render/capital.js';
import { asPlate } from '../src/render/ironhull.js';

/** How much light a paint gives back, 0 to 1 (its luminance). */
const light = (hex) => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
/** How many times lighter the lighter of two paints is. */
const contrast = (a, b) => Math.max(light(a), light(b)) / Math.min(light(a), light(b));
const { colors } = BASTION;

test("the Bastion's iron gives back enough light to be seen, and stays darker than the Meridian's ivory", () => {
  assert.ok(light(colors.hull) > 0.17, `hull ${light(colors.hull)}`);
  assert.ok(light(colors.trim) > 0.08, `trim ${light(colors.trim)}`);
  assert.ok(light(colors.gun) > 0.12, `guns ${light(colors.gun)}`);
  assert.ok(contrast(colors.hull, MERIDIAN.colors.hull) > 2.5);
});

test('its seams, trim, orange and bays are each told apart from its hull', () => {
  assert.ok(contrast(colors.hull, colors.panel) > 8, 'panel lines');
  assert.ok(contrast(colors.hull, colors.trim) > 1.8, 'its frames');
  assert.ok(contrast(colors.hull, colors.bay) > 8, 'its open bays');
  const [hull, stripe] = [colors.hull, colors.stripe].map((c) => new THREE.Color(c).getHSL({}));
  assert.ok(stripe.s > hull.s + 0.5 && stripe.h > 0.025 && stripe.h < 0.1, 'its bands orange on iron, not brown');
});

/** The fragment shader `material` ends with, from a stand-in for three's, and what it hands it. */
const compiled = (material) => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
  const shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(shader);
  return shader;
};

for (const quality of ['high', 'low']) {
  test(`a capital's hull and doors carry its fill for their shaded side at ${quality} quality`, () => {
    const group = buildCapitalMesh(BASTION, quality);
    for (const name of ['hull', 'doors']) {
      const { uniforms, fragmentShader } = compiled(group.getObjectByName(name).material);
      assert.equal(uniforms.uFill.value, BASTION.fill, name);
      assert.match(fragmentShader, /totalEmissiveRadiance \+= diffuseColor\.rgb \* uFill/);
    }
    assert.ok(BASTION.fill > 0.05 && BASTION.fill < 0.5, 'a fill, not a glow');
    assert.equal(compiled(buildCapitalMesh(MERIDIAN, quality).getObjectByName('hull').material).uniforms.uFill.value, MERIDIAN.fill);
  });
}

test("a hidden swatch holds each of a capital's shaders, so its arrival compiles nothing", () => {
  const swatches = capitalSwatches();
  const key = (o) => [o.type, o.isInstancedMesh === true, o.material.type, o.material.vertexColors, o.material.customProgramCacheKey()].join();
  const held = new Set(swatches.object.children.map(key));
  const group = buildCapitalMesh(BASTION, 'high');
  for (const name of ['hull', 'doors']) assert.ok(held.has(key(group.getObjectByName(name))), name);
  assert.equal(swatches.object.visible, false);
  swatches.dispose();
});

test('its doors and what is built on at its bays are plate as its hull is: panel lines laid on every face, edges to wear, at High', () => {
  const doors = buildCapitalMesh(BASTION, 'high').getObjectByName('doors').geometry.attributes;
  for (const [name, size] of [['uv', 2], ['aEdge', 3], ['aFinish', 4]]) assert.equal(doors[name].itemSize, size, name);
  const g = asPlate(new THREE.BoxGeometry(4, 18, 40)), { aEdge, uv, position } = g.attributes;
  for (let v = 0; v < position.count; v++) { // no corner of a face is far off the nearest edge it can wear; the diagonal is none
    const off = [0, 1, 2].map((c) => aEdge.getComponent(v, c));
    assert.equal(off.filter((d) => d > 60).length, 1, 'one side of each triangle is its face\'s diagonal');
    assert.ok(Math.min(...off) < 1e-6, 'a corner lies on an edge');
  }
  let widest = 0;
  for (let v = 0; v < uv.count; v++) widest = Math.max(widest, Math.abs(uv.getX(v)));
  assert.ok(widest > 4, 'its panels are of a size with the hull\'s, not one across it');
});
