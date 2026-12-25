// Ground targets lit to be seen (the surface look design, §2): a floor of light on every part, painted not metal,
// vehicles' trims that size nothing, muted paints by ground, a brood's own, and a beacon clear of the body.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { BROOD_PAINTS, CONVOY_PAINTS, DEFENCE_PAINTS, RAIDER_FINISH, broodPaint, convoyPaint, pickPalette, wornPalette } from '../src/gen/palettes.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { SLOTS } = await import('../src/gen/shipkit/kit.js');
const { FLOORED } = await import('../src/render/groundlook.js');
const { buildShipMesh, rimSwatches, BEACON_COLOR, GROUND_FLOOR, GROUND_SURFACE } = await import('../src/render/ships.js');

const hsl = (hex) => new THREE.Color(hex).getHSL({}, 'srgb');
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const all = () => [...Object.values(CONVOY_PAINTS).flat()];
const vehicle = (paint) => ({ ...paint, glow: 0xfff0d8, lamps: 0.5, rim: 0x6a5a48, ...RAIDER_FINISH });
const brood = BROOD_PAINTS.map((p) => ({ ...p, rim: 0xc8e8da, finish: 'flesh', glare: 0.4 }));
const meshes = (mesh) => { const out = []; mesh.traverse((o) => o.isMesh && out.push(o)); return out; };
const UNLIT = new Set(['glow', 'engine', 'vein', 'sac', 'droneGlow']); // lights of their own, or drawn unlit
const painted = (mesh) => (mesh.userData.kit ? [] : meshes(mesh).map((o) => o.material).filter((m) => !UNLIT.has(m.name) && !/^pivot\d/.test(m.name)));
// A defence is drawn from the kit: one material, its paints by slot.
const uniforms = (mesh) => meshes(mesh)[0].material.userData.u;
const paintOf = (mesh, slot) => uniforms(mesh).uPaint.value[SLOTS.indexOf(slot)];
const compiled = (material) => {
  const lib = THREE.ShaderLib.standard;
  const shader = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: THREE.UniformsUtils.clone(lib.uniforms) };
  material.onBeforeCompile(shader);
  return shader;
};

const FIXED = ['flak', 'generator', 'hive', 'battery', 'spitter', 'eggsac', 'radar'];
/** Every kind of ground target built as a surface draws it: `[label, mesh]`. */
function groundMeshes() {
  const out = [];
  for (let seed = 1; seed <= 4; seed++) {
    for (const role of ['truck', 'railcar', 'flak']) for (const paint of all()) out.push([`${role} ${paint.body.toString(16)}`, buildShipMesh(planShip(createRng(seed), role), vehicle(paint), { ground: true })]);
    for (const paint of brood) out.push([`crawler ${paint.body.toString(16)}`, buildShipMesh(planShip(createRng(seed), 'crawler'), paint, { ground: true })]);
    for (const role of FIXED) for (const faction of ['raider', 'creature']) out.push([`${role} ${faction}`, buildShipMesh(planShip(createRng(seed), role), pickPalette(createRng(seed), faction, role), { ground: true })]);
  }
  return out;
}

test("every painted part of a ground target gives off its paint up to its floor where it faces you, in every paint, and is painted not metal", () => {
  for (const [label, mesh] of groundMeshes()) {
    if (mesh.userData.kit) {
      for (const [slot, floor] of Object.entries(FLOORED)) assert.ok(lum(paintOf(mesh, slot)) * uniforms(mesh).uShare.value[SLOTS.indexOf(slot)] >= GROUND_FLOOR[floor] - 1e-9, `${label}: ${slot} under its floor`);
    }
    for (const m of painted(mesh)) {
      const floor = GROUND_FLOOR[m.name];
      assert.ok(floor > 0, `${label}: ${m.name} has no floor`);
      const own = m.emissive.getHex() ? m.emissiveIntensity : 0; // a flesh skin's own light
      assert.ok(lum(m.color) * (m.userData.fill.value + own) >= floor - 1e-9, `${label}: ${m.name} under its floor`);
      const shader = compiled(m);
      assert.equal(shader.uniforms.uFill, m.userData.fill, label);
      assert.match(shader.fragmentShader, /diffuseColor\.rgb \* uFill \* \( 0\.45 \+ 0\.55 \* /, `${label}: an edge-on face unlit`);
      if (m.roughness !== 0.42) assert.deepEqual([m.metalness, m.roughness], [GROUND_SURFACE.metalness, GROUND_SURFACE.roughness], `${label}: ${m.name} is metal`);
    }
  }
  assert.ok(GROUND_FLOOR.accent > GROUND_FLOOR.body && GROUND_FLOOR.body > GROUND_FLOOR.dark);
});

test("a defence wears its holder's paint, on every side", () => {
  for (const [side, paint] of Object.entries(DEFENCE_PAINTS)) {
    const mesh = buildShipMesh(planShip(createRng(3), 'flak'), { ...paint }, { ground: true });
    for (const slot of ['body', 'accent']) {
      const got = paintOf(mesh, slot).getHSL({}, 'srgb'), want = hsl(paint[slot]);
      assert.ok(Math.abs(got.h - want.h) < 0.03, `${side}: ${slot} hue ${got.h.toFixed(2)} for ${want.h.toFixed(2)}`);
    }
  }
});

test("a ship off the ground is lit as it was", () => {
  const palette = pickPalette(createRng(3), 'creature', 'hive'), plan = planShip(createRng(3), 'hive');
  for (const m of painted(buildShipMesh(plan, palette))) assert.equal(m.userData.fill, undefined, m.name);
});

test("the Ironclad's graphite is lit as a ground target's paint is, in the Hegemony's worn colours", () => {
  const plan = planShip(createRng(3), 'ironclad'), palette = wornPalette(createRng(3), 'hegemony');
  for (const m of painted(buildShipMesh(plan, palette))) {
    if (GROUND_FLOOR[m.name] === undefined) continue;
    assert.ok(lum(m.color) * m.userData.fill.value >= GROUND_FLOOR[m.name] - 1e-9, `${m.name} under its floor`);
  }
});

test("a vehicle's lamps burn at half, and stay at half as it glows", () => {
  const plan = planShip(createRng(1), 'truck'), glow = (palette) => {
    const mesh = buildShipMesh(plan, palette, { ground: true });
    const m = meshes(mesh).find((o) => o.material.name === 'glow').material;
    const built = m.color.r;
    mesh.userData.setGlow(1);
    return [built, m.color.r];
  };
  const low = glow(vehicle(all()[0])), full = glow({ ...vehicle(all()[0]), lamps: undefined });
  assert.ok(Math.abs(low[0] - full[0] / 2) < 1e-9 && Math.abs(low[1] - full[1] / 2) < 1e-9, `${low} of ${full}`);
});

test("hidden swatches hold every ground target's program, so the first convoy compiles nothing", () => {
  const swatches = rimSwatches();
  const programOf = (m) => [m.type, !!m.map, !!m.bumpMap, m.transparent, m.customProgramCacheKey()].join();
  const ready = new Set();
  swatches.object.traverse((o) => o.material && ready.add(programOf(o.material)));
  for (const [label, mesh] of groundMeshes()) for (const m of painted(mesh)) assert.ok(ready.has(programOf(m)), `${label}: ${m.name} has no swatch`);
  swatches.dispose();
});

test('the beacon stands clear over its target', () => {
  for (const role of ['truck', 'crawler', 'flak', 'generator', 'hive', 'radar']) {
    const plan = planShip(createRng(2), role), palette = pickPalette(createRng(2), 'raider', 'flak');
    const mesh = buildShipMesh(plan, palette, { beacon: BEACON_COLOR, ground: true });
    const beacon = mesh.children.find((c) => c.name === 'beacon');
    mesh.remove(beacon);
    const top = new THREE.Box3().setFromObject(mesh).max.y;
    assert.ok(beacon.position.y - beacon.scale.y / 2 > top, `${role}: its glow reaches into it`);
    assert.ok(beacon.position.y < top + plan.radius * 0.7, `${role}: adrift`);
    assert.ok(Math.abs(beacon.scale.y - plan.radius * 1.15) < 1e-9, `${role}: ${beacon.scale.y / plan.radius} across`);
  }
});

// Sizes as the vehicles stood before their trims: `[seed, radius, foot, deck]`.
const BARE = {
  truck: [[1, 7.791171, 1.724909, 3.737302], [2, 7.427944, 1.644493, 3.563068], [3, 7.684288, 1.701246, 3.686033], [4, 7.332502, 1.623363, 3.517286]],
  railcar: [[1, 8.527447, 1.136993, 3.524678], [2, 8.285296, 1.104706, 3.424589], [3, 8.456192, 1.127492, 3.495226], [4, 8.221668, 1.096222, 3.398289]],
};

test("a vehicle's trims leave its size, hit area and deck unmoved", () => {
  for (const [role, rows] of Object.entries(BARE)) {
    for (const [seed, radius, foot, deck] of rows) {
      const p = planShip(createRng(seed), role);
      assert.ok(p.parts.some((x) => x.material === 'glow' && x.kind === 'window'), `${role}: no windows`);
      assert.deepEqual([p.radius, p.foot, p.deck].map((v) => v.toFixed(6)), [radius, foot, deck].map((v) => v.toFixed(6)), `${role} ${seed}`);
    }
  }
});

test('convoy paints are muted mid-tones with worn trims', () => {
  for (const paint of [...all(), ...BROOD_PAINTS]) {
    const { s, l } = hsl(paint.body), trim = hsl(paint.accent), name = `#${paint.body.toString(16)}`;
    assert.ok(s >= 0.245 && s <= 0.405, `${name}: saturation ${s.toFixed(2)}`);
    assert.ok(l >= 0.32 && l <= 0.45, `${name}: lightness ${l.toFixed(2)}`);
    assert.ok(trim.l >= 0.6 && trim.l <= 0.85 && trim.s <= 0.4, `${name}: trim s ${trim.s.toFixed(2)} l ${trim.l.toFixed(2)}`);
  }
});

test("a brood's sacs wear its own flesh, and no clay is picked on rock or sand", () => {
  const clay = CONVOY_PAINTS.other[0].body;
  for (const biome of ['rocky', 'desert']) for (let seed = 1; seed <= 100; seed++) assert.notEqual(convoyPaint(createRng(seed), 'none', biome).body, clay, biome);
  const elsewhere = new Set(Array.from({ length: 100 }, (_, i) => convoyPaint(createRng(i), 'none', 'ice').body));
  assert.ok(elsewhere.has(clay) && elsewhere.size === 4);
  const p = broodPaint(createRng(1));
  assert.ok(p.finish === 'flesh' && BROOD_PAINTS.some((b) => b.body === p.body));
});
