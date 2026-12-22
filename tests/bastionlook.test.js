// Whether the Bastion's hull can be read: painted light enough for its star to show it, its parts told apart in tone,
// and its shaded side lit a little by a fill of its own (space has next to no light but the star's), in the two
// materials it already draws with, whose shaders are ready before a fight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, capitalSwatches } from '../src/render/capital.js';

/** How much light a paint gives back, 0 to 1 (its luminance). */
const light = (hex) => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
/** How many times lighter the lighter of two paints is. */
const contrast = (a, b) => Math.max(light(a), light(b)) / Math.min(light(a), light(b));
const { colors } = BASTION;

test("the Bastion's graphite gives back enough light to be seen, and stays darker than the Meridian's ivory", () => {
  assert.ok(light(colors.hull) > 0.17, `hull ${light(colors.hull)}`);
  assert.ok(light(colors.trim) > 0.08, `trim ${light(colors.trim)}`);
  assert.ok(light(colors.gun) > 0.12, `guns ${light(colors.gun)}`);
  assert.ok(contrast(colors.hull, MERIDIAN.colors.hull) > 2.5);
});

test('its seams, buttresses, bronze, doors and citadel are each told apart from its hull', () => {
  assert.ok(contrast(colors.hull, colors.panel) > 8, 'panel lines and buttresses');
  assert.ok(contrast(colors.hull, colors.trim) > 1.8, 'its keel, citadel and engine block');
  assert.ok(contrast(colors.hull, colors.stripe) > 1.7, 'its bronze bands');
  assert.ok(contrast(colors.hull, colors.bay) > 8, 'its open bays');
  const [hull, door, gun] = [colors.hull, colors.door, colors.gun].map((c) => new THREE.Color(c).getHSL({}));
  for (const c of [door, gun]) assert.ok(c.s > hull.s + 0.12, 'its doors and guns bronze against graphite');
});

test("the Bastion stays the darker of the two on their shaded sides, where the fill is most of the light", () => {
  assert.ok(light(MERIDIAN.colors.hull) * MERIDIAN.fill > 1.2 * light(colors.hull) * BASTION.fill);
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
    assert.ok(BASTION.fill > 0.05 && BASTION.fill < 0.4, 'a fill, not a glow');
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
