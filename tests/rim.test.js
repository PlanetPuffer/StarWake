// An enemy's rim: an edge light in its type colour on its painted hull, so its silhouette shows against space.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { planBuilt } from './shipkit.js';
import { ALLY_COLOR, pickPalette, RIMMED_FINISHES, TYPE_COLORS, typeColor, wornPalette } from '../src/gen/palettes.js';

// Enough of a canvas for the engine glow texture: a node test has no DOM.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { buildShipMesh, rimSwatches, RIM_STRENGTH } = await import('../src/render/ships.js');

const painted = (mesh) => mesh.children.map((m) => m.material).filter((m) => ['body', 'accent', 'patch'].includes(m?.name));
/** …and what grew in shell, wherever it hangs in the mesh. */
const shelled = (mesh) => { const found = new Set(); mesh.traverse((o) => { if (o.material?.userData.u?.uShell) found.add(o.material); }); return [...found]; };
const compiled = (material) => {
  const lib = THREE.ShaderLib.standard;
  const shader = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: THREE.UniformsUtils.clone(lib.uniforms) };
  material.onBeforeCompile(shader);
  return shader;
};

test("a rimmed hull carries a rim of its colour, added to its light toward the hull's edge, in every finish", () => {
  const hulls = [
    ['carrier', pickPalette(createRng(3), 'raider', 'carrier'), typeColor('carrier').hex, 'clean'], // bump-mapped
    ['spore', pickPalette(createRng(3), 'creature', 'spore'), TYPE_COLORS.pink.hex, 'flesh'], // grown in shell: its own material
    ['hangar', wornPalette(createRng(3), null, true), ALLY_COLOR, 'worn'], // your side's paint, on a hull drawn of plain parts: bump-mapped
  ];
  assert.deepEqual(hulls.map(([, p]) => p.finish).sort(), [...RIMMED_FINISHES].sort(), 'a rimmed finish untested');
  for (const [role, palette, color, finish] of hulls) {
    assert.equal(palette.finish, finish, role);
    const mesh = buildShipMesh(planBuilt(createRng(3), role), palette), materials = [...painted(mesh), ...shelled(mesh)];
    assert.ok(materials.length > 0, `${role}: no painted parts`);
    for (const m of materials) {
      assert.equal(!!m.bumpMap, finish !== 'flesh', `${role} ${m.name}: bump map`);
      const shader = compiled(m);
      const want = new THREE.Color(color).multiplyScalar(RIM_STRENGTH);
      assert.deepEqual(shader.uniforms.uRim.value.toArray(), want.toArray(), `${role} ${m.name}`);
      if (m.userData.u?.uShell) {
        assert.match(shader.fragmentShader, /totalEmissiveRadiance \+= [^;]*uRim \* pow\( max\( 0\.0, 1\.0 - facing \)/, 'the shell has no rim at its edge');
        continue;
      }
      assert.match(shader.fragmentShader, /uniform vec3 uRim;/);
      const at = shader.fragmentShader.indexOf('#include <emissivemap_fragment>');
      const rim = shader.fragmentShader.indexOf('totalEmissiveRadiance += uRim');
      assert.ok(at >= 0 && rim > at, 'the rim is not added after the emissive map');
      assert.match(shader.fragmentShader.slice(rim, rim + 160), /dot\( ?normal, ?normalize\( ?vViewPosition ?\) ?\)/, 'the rim does not follow the edge');
    }
  }
  assert.ok(RIM_STRENGTH > 0 && RIM_STRENGTH <= 1);
});

test('one shader program serves every rim, whatever its colour', () => {
  const a = painted(buildShipMesh(planBuilt(createRng(3), 'carrier'), pickPalette(createRng(3), 'raider', 'carrier')))[0];
  const b = painted(buildShipMesh(planBuilt(createRng(4), 'hangar'), wornPalette(createRng(4), null, true)))[0];
  assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey());
  assert.notDeepEqual(compiled(a).uniforms.uRim.value.toArray(), compiled(b).uniforms.uRim.value.toArray());
});

test("a braced boss's hull glows in its seams, and a skin blanches; a hull not braced looks as it did", () => {
  for (const [role, faction, flesh] of [['carrier', 'raider', false], ['ovarch', 'creature', true]]) {
    const mesh = buildShipMesh(planBuilt(createRng(3), role), pickPalette(createRng(3), faction, role));
    const shaders = painted(mesh).map(compiled), brace = shaders[0].uniforms.uBrace;
    assert.deepEqual(brace.value.toArray(), [0, 0, 0], 'as built');
    assert.match(shaders[0].fragmentShader, flesh ? /mix\( diffuseColor/ : /uBrace \* \( BRACE_FLUSH/);
    mesh.userData.setBrace(0.5);
    const half = brace.value.r;
    assert.ok(half > 0 && brace.value.r > brace.value.b, 'hot metal');
    for (const s of shaders) assert.deepEqual(s.uniforms.uBrace.value.toArray(), brace.value.toArray(), 'the whole hull together');
    mesh.userData.setBrace(1);
    assert.equal(brace.value.r, 2 * half);
    mesh.userData.setBrace(1, true);
    assert.ok(brace.value.b > brace.value.r, 'white-hot while it is sealed');
    const sealed = brace.value.b;
    mesh.userData.setBrace(1, true, 2);
    assert.equal(brace.value.b, 2 * sealed);
    mesh.userData.setBrace(0);
    assert.deepEqual(brace.value.toArray(), [0, 0, 0]);
  }
});

test('your ship has no rim, and a fixed ground target a black one', () => {
  for (const m of painted(buildShipMesh(planBuilt(createRng(2), 'interceptor'), wornPalette(createRng(2), null)))) {
    assert.equal(compiled(m).uniforms.uRim, undefined, m.name);
  }
  for (const m of painted(buildShipMesh(planBuilt(createRng(2), 'flak'), pickPalette(createRng(2), 'raider', 'flak'), { ground: true }))) {
    const { uRim, uBrace } = compiled(m).uniforms;
    assert.equal(uRim.value.getHex(), 0, m.name);
    assert.equal(uBrace?.value.getHex(), 0, `${m.name}: every colour its program reads is there`);
  }
});

// What makes two materials one shader program here: the kind, its maps and its patch.
const programOf = (m) => [m.type, !!m.map, !!m.bumpMap, m.transparent, m.customProgramCacheKey()].join();

test("hidden swatches hold every enemy hull's program, so the view compiles them when it is built", () => {
  const swatches = rimSwatches();
  assert.equal(swatches.object.visible, false, 'the swatches show');
  const ready = new Set();
  swatches.object.traverse((o) => o.material && ready.add(programOf(o.material)));
  for (const [role, faction] of [['carrier', 'raider'], ['prism', 'raider'], ['mimic', 'creature'], ['spore', 'creature']]) {
    for (const m of painted(buildShipMesh(planBuilt(createRng(5), role), pickPalette(createRng(5), faction, role)))) {
      assert.ok(ready.has(programOf(m)), role + ' ' + m.name + ' has no swatch');
    }
  }
  swatches.dispose();
});
