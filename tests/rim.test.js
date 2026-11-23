// An enemy's rim: an edge light in its type colour on its painted hull, so its silhouette shows against space.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { pickPalette, TYPE_COLORS } from '../src/gen/palettes.js';

// Enough of a canvas for the engine glow texture: a node test has no DOM.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { buildShipMesh, rimSwatches, RIM_STRENGTH } = await import('../src/render/ships.js');

const flesh = (palette) => ({ ...palette, finish: 'flesh' }); // flesh: no panel texture to paint in a node test
const painted = (mesh) => mesh.children.map((m) => m.material).filter((m) => ['body', 'accent', 'patch'].includes(m?.name));
const compiled = (material) => {
  const lib = THREE.ShaderLib.standard;
  const shader = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: THREE.UniformsUtils.clone(lib.uniforms) };
  material.onBeforeCompile(shader);
  return shader;
};

test("an enemy's painted hull carries a rim of its type colour, added to its light toward the hull's edge", () => {
  const mesh = buildShipMesh(planShip(createRng(3), 'dart'), flesh(pickPalette(createRng(3), 'raider', 'dart')));
  const materials = painted(mesh);
  assert.ok(materials.length > 0, 'no painted parts');
  for (const m of materials) {
    const shader = compiled(m);
    const want = new THREE.Color(TYPE_COLORS.red.hex).multiplyScalar(RIM_STRENGTH);
    assert.deepEqual(shader.uniforms.uRim.value.toArray(), want.toArray(), m.name);
    assert.match(shader.fragmentShader, /uniform vec3 uRim;/);
    const at = shader.fragmentShader.indexOf('#include <emissivemap_fragment>');
    const rim = shader.fragmentShader.indexOf('totalEmissiveRadiance += uRim');
    assert.ok(at >= 0 && rim > at, 'the rim is not added after the emissive map');
    assert.match(shader.fragmentShader.slice(rim, rim + 160), /dot\( ?normal, ?normalize\( ?vViewPosition ?\) ?\)/, 'the rim does not follow the edge');
  }
  assert.ok(RIM_STRENGTH > 0 && RIM_STRENGTH <= 1);
});

test('one shader program serves every rim, whatever its colour', () => {
  const a = painted(buildShipMesh(planShip(createRng(3), 'dart'), flesh(pickPalette(createRng(3), 'raider', 'dart'))))[0];
  const b = painted(buildShipMesh(planShip(createRng(4), 'sniper'), flesh(pickPalette(createRng(4), 'raider', 'sniper'))))[0];
  assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey());
  assert.notDeepEqual(compiled(a).uniforms.uRim.value.toArray(), compiled(b).uniforms.uRim.value.toArray());
});

test('your ship and the ground targets have no rim', () => {
  for (const [role, palette] of [['wayfarer', pickPalette(createRng(2), 'player')], ['flak', pickPalette(createRng(2), 'raider', 'flak')]]) {
    for (const m of painted(buildShipMesh(planShip(createRng(2), role), flesh(palette)))) {
      assert.equal(compiled(m).uniforms.uRim, undefined, role);
    }
  }
});

// What makes two materials one shader program here: the kind, its maps and its patch.
const programOf = (m) => [m.type, !!m.map, !!m.bumpMap, m.transparent, m.customProgramCacheKey()].join();

test("hidden swatches hold every enemy hull's program, so the view compiles them when it is built", () => {
  const swatches = rimSwatches();
  assert.equal(swatches.object.visible, false, 'the swatches show');
  const ready = new Set();
  swatches.object.traverse((o) => o.material && ready.add(programOf(o.material)));
  for (const [role, faction] of [['dart', 'raider'], ['gunboat', 'raider'], ['leech', 'creature'], ['jelly', 'creature']]) {
    for (const m of painted(buildShipMesh(planShip(createRng(5), role), pickPalette(createRng(5), faction, role)))) {
      assert.ok(ready.has(programOf(m)), role + ' ' + m.name + ' has no swatch');
    }
  }
  swatches.dispose();
});
