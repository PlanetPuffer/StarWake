// Ground targets lit to be seen (the surface look design, §2): a floor of light on every part, painted not metal,
// vehicles as big as they were, and a beacon clear of the body.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { DEFENCE_PAINTS, broodPaint, convoyPaint, pickPalette, wornPalette } from '../src/gen/palettes.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { SLOTS } = await import('../src/gen/shipkit/kit.js');
const { FLOORED } = await import('../src/render/groundlook.js');
const { buildShipMesh, rimSwatches, BEACON_COLOR, GROUND_FLOOR, GROUND_SURFACE } = await import('../src/render/ships.js');

const hsl = (hex) => new THREE.Color(hex).getHSL({}, 'srgb');
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const all = () => Object.keys(DEFENCE_PAINTS).flatMap((side) => ['ice', 'city'].map((biome) => convoyPaint(side, biome)));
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
    for (const role of ['truck', 'railcar', 'flak']) for (const paint of all()) out.push([`${role} ${paint.body.toString(16)}`, buildShipMesh(planShip(createRng(seed), role), paint, { ground: true })]);
    out.push(['crawler', buildShipMesh(planShip(createRng(seed), 'crawler'), broodPaint('rogue'), { ground: true })]);
    for (const role of FIXED) for (const faction of ['raider', 'creature']) out.push([`${role} ${faction}`, buildShipMesh(planShip(createRng(seed), role), pickPalette(createRng(seed), faction, role), { ground: true })]);
  }
  return out;
}

/** What a creature in shell gives off at rest by the area of each of its paints, of what lies open (its light, deep among its plates too), and what the floors ask of those same areas; a light asks nothing and gives its own. */
function byArea(mesh, given) {
  const { position, slot, lit } = meshes(mesh)[0].geometry.attributes, [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), u = uniforms(mesh), light = lum(u.uInner.value) * 0.6 * u.uVein.value;
  let gives = 0, asked = 0, whole = 0;
  for (let i = 0; i < position.count; i += 3) {
    const name = SLOTS[Math.round(slot.getX(i))], open = lit.getX(i) >= 0.55;
    if (!open && name !== 'vein') continue; // (its light is seen in there)
    const size = b.fromBufferAttribute(position, i + 1).sub(a.fromBufferAttribute(position, i)).cross(c.fromBufferAttribute(position, i + 2).sub(a)).length();
    whole += size;
    if (name === 'vein') gives += size * light;
    else { gives += size * given(name); asked += size * GROUND_FLOOR[FLOORED[name]]; }
  }
  return { gives: gives / whole, asked: asked / whole };
}

test("every painted part of a ground target gives off its paint up to its floor where it faces you, in every paint, and is painted not metal", () => {
  for (const [label, mesh] of groundMeshes()) {
    if (mesh.userData.kit) {
      const given = (slot) => lum(paintOf(mesh, slot)) * uniforms(mesh).uShare.value[SLOTS.indexOf(slot)];
      if (meshes(mesh)[0].material.customProgramCacheKey() === 'bloom-shell') { // bone, plum bands left dark on purpose, and the light between them: held to the floor as a whole
        // The bone meets its floor slot by slot; the plum and the lining are under theirs, made up for by the light, some of it deep in.
        for (const slot of ['body', 'metal', 'patch']) assert.ok(given(slot) >= GROUND_FLOOR[FLOORED[slot]] - 1e-9, `${label}: ${slot} under its floor`);
        const { gives, asked } = byArea(mesh, given);
        assert.ok(gives >= asked, `${label}: gives off ${gives.toFixed(3)} by area, its floor ${asked.toFixed(3)}`);
      } else for (const [slot, floor] of Object.entries(FLOORED)) assert.ok(given(slot) >= GROUND_FLOOR[floor] - 1e-9, `${label}: ${slot} under its floor`);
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

// How big each vehicle has always been, whatever it is drawn with: by design `[seed, radius, foot, deck]`.
const SIZES = {
  tanker: ['truck', 1, 7.791171, 1.724909, 3.737302], hauler: ['truck', 5, 7.329645, 1.622730, 2.163640],
  'tank car': ['railcar', 1, 8.527447, 1.136993, 3.524678], 'box car': ['railcar', 5, 8.219763, 1.133760, 3.514657],
};

test("a vehicle keeps its size, its hit area and its deck, and is drawn inside what a shot meets", () => {
  for (const [design, [role, seed, radius, foot, deck]] of Object.entries(SIZES)) {
    const plan = planShip(createRng(seed), role);
    assert.equal(plan.design, design);
    assert.deepEqual([plan.radius, plan.foot, plan.deck].map((v) => v.toFixed(3)), [radius, foot, deck].map((v) => v.toFixed(3)), design);
    const mesh = buildShipMesh(plan, convoyPaint('compact', 'ice'), { ground: true }), box = new THREE.Box3().setFromObject(mesh);
    const under = (box.min.y + plan.foot) / plan.foot; // a truck on its tracks; a wagon hung on its rail's head, clear of the clamps
    assert.ok(role === 'truck' ? Math.abs(under) < 0.1 : under > 0.35 && under < 0.5, `${design}: it does not stand on its foot (${under.toFixed(2)})`);
    assert.ok(box.max.y <= plan.deck + 0.02 * plan.radius && box.max.y > plan.deck - 0.05 * plan.radius, `${design}: its load tops out at ${box.max.y.toFixed(2)}, its gun rides at ${plan.deck.toFixed(2)}`);
    const point = new THREE.Vector3();
    mesh.traverse((o) => {
      if (!o.isMesh) return;
      const { position } = o.geometry.attributes;
      for (let v = 0; v < position.count; v++) assert.ok(point.fromBufferAttribute(position, v).applyMatrix4(o.matrixWorld).length() <= plan.radius, `${design}: drawn past its hit sphere`);
    });
  }
});
