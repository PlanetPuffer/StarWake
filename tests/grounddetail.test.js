// The ground's per-pixel detail: the per-biome table, the uniforms it makes for a terrain, and the shader patch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { GROUND_DETAIL, PLOTS, detailUniforms, groundDetail } from '../src/render/grounddetail.js';
import { radialFog } from '../src/render/fog.js';

test('every biome has a detail entry, and only the parts its ground has', () => {
  assert.deepEqual(Object.keys(GROUND_DETAIL).sort(), [...BIOMES].sort());
  const has = (b, part) => GROUND_DETAIL[b][part] !== null;
  assert.ok(has('rocky', 'strata') && has('desert', 'strata'));
  assert.ok(has('desert', 'ripples') && !has('rocky', 'ripples'));
  assert.ok(has('rocky', 'snow') && has('ice', 'snow') && !has('desert', 'snow'));
  assert.ok(has('ocean', 'shore') && !has('desert', 'shore'));
  assert.ok(has('ocean', 'sea') && !has('lava', 'sea'));
  assert.ok(has('lava', 'crust') && has('alien', 'crust') && !has('ocean', 'crust'));
  assert.ok(has('city', 'streets') && !has('rocky', 'streets'));
  assert.deepEqual(BIOMES.filter((b) => has(b, 'growth')), ['rocky', 'ocean'], 'growth where an overgrowth overlay can fall');
  for (const b of BIOMES) for (const part of ['strata', 'ripples', 'snow', 'shore', 'sea', 'crust', 'streets', 'growth']) assert.ok(part in GROUND_DETAIL[b], `${b} lacks ${part}`);
  for (const b of BIOMES) {
    const d = GROUND_DETAIL[b];
    assert.ok(d.grain > 0 && d.grain <= 0.4, b);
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
  // The sea lies at 0, the uniform's fallback, so the level is read off the same sea raised to 7.
  const ocean = t('ocean'), raised = { ...ocean, plan: { ...ocean.plan, liquid: { ...ocean.plan.liquid, level: 7 } } };
  assert.deepEqual(detailUniforms(raised).uShore.value.toArray(), [7, GROUND_DETAIL.ocean.shore.band, GROUND_DETAIL.ocean.shore.darken]);
  const dry = { ...ocean, plan: { ...ocean.plan, liquid: null } }; // a shore entry with no water: no shore
  assert.equal(detailUniforms(dry).uShore.value.z, 0);
  const lava = t('lava'), crust = detailUniforms(lava).uCrust.value;
  assert.ok(crust.y > 0 && crust.z > 0, 'the lava cracks have no width or glow');
  // The cracks glow near the lava's own level, carried in their own slot (not the shore's).
  const hot = { ...lava, plan: { ...lava.plan, liquid: { ...lava.plan.liquid, level: 9 } } };
  assert.deepEqual(detailUniforms(hot).uCrust.value.toArray(), [GROUND_DETAIL.lava.crust.scale, GROUND_DETAIL.lava.crust.width, GROUND_DETAIL.lava.crust.glow, 9]);
  const rocky = detailUniforms(t('rocky'));
  assert.equal(rocky.uRipple.value.w, 0);
  assert.equal(rocky.uShore.value.z, 0);
  assert.equal(rocky.uCrust.value.z, 0);
  assert.equal(detailUniforms(t('lava')).uSnow.value.y, 0);
  assert.equal(rocky.uFine.value, 1);
});

test("lava's cracks glow orange near the lava and hold still; an alien world's veins glow aqua everywhere and pulse", () => {
  const t = (biome) => detailUniforms(createTerrain(planSurface(5, biome)));
  const lava = t('lava');
  assert.deepEqual(lava.uCrustLight.value.toArray(), [1, 0.42, 0.12, 40]);
  assert.equal(lava.uCrustPulse.value, 0);
  const alien = t('alien'), veins = GROUND_DETAIL.alien.crust;
  assert.ok(alien.uCrust.value.y > 0 && alien.uCrust.value.z > 0, 'no veins');
  const [r, g, b, reach] = alien.uCrustLight.value.toArray();
  assert.ok(g > r && b > r, 'the veins are not aqua');
  assert.ok(reach >= 1e5, 'the veins fade out over the ground');
  assert.equal(alien.uCrustPulse.value, veins.pulse);
  assert.ok(veins.pulse > 0);
  assert.equal(t('rocky').uCrustLight.value.w, 0);
});

test("the shallows and foam follow the sea's level, and no other ground has them", () => {
  const ocean = createTerrain(planSurface(5, 'ocean')), sea = GROUND_DETAIL.ocean.sea;
  const raised = { ...ocean, plan: { ...ocean.plan, liquid: { ...ocean.plan.liquid, level: 7 } } };
  const u = detailUniforms(raised);
  assert.deepEqual(u.uSea.value.toArray(), [7, sea.depth, sea.foam, 0]);
  assert.deepEqual(u.uSeaShallow.value.toArray(), sea.shallow);
  assert.deepEqual(u.uSeaDeep.value.toArray(), sea.deep);
  assert.equal(u.uTime.value, 0);
  for (const b of BIOMES.filter((b) => b !== 'ocean')) assert.equal(detailUniforms(createTerrain(planSurface(5, b))).uSea.value.z, 0, b);
  assert.equal(detailUniforms({ ...ocean, plan: { ...ocean.plan, liquid: null } }).uSea.value.z, 0, 'shallows with no water');
});

const lambertShader = () => {
  const lib = THREE.ShaderLib.lambert;
  return { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: THREE.UniformsUtils.clone(lib.uniforms) };
};

test('a detailed material keys its program on the patch it wraps as well as its own', () => {
  const terrain = createTerrain(planSurface(5, 'lava'));
  const wrapped = (before) => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    if (before) m.onBeforeCompile = before;
    return groundDetail(m, terrain).material.customProgramCacheKey();
  };
  const fog = wrapped(radialFog(new THREE.MeshLambertMaterial()).onBeforeCompile);
  const other = wrapped((shader) => { shader.fragmentShader = `// another patch
${shader.fragmentShader}`; });
  assert.notEqual(fog, other, 'two different wrapped patches share one program');
  assert.notEqual(fog, wrapped(null));
  assert.notEqual(fog, radialFog(new THREE.MeshLambertMaterial()).customProgramCacheKey(), 'the detail adds nothing to the key');
});

test('the detail patch lands on the real lambert shader, after the radial fog, with its uniforms', () => {
  const terrain = createTerrain(planSurface(5, 'lava'));
  const { material } = groundDetail(radialFog(new THREE.MeshLambertMaterial({ vertexColors: true })), terrain);
  const shader = lambertShader();
  material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('vFogPosition = mvPosition.xyz;'), 'the radial fog was lost');
  assert.ok(shader.vertexShader.includes('vDetailPos'), 'no world position for the detail');
  assert.ok(shader.fragmentShader.includes('groundDetail('), 'the colour is not detailed');
  assert.ok(shader.fragmentShader.includes('crackGlow'), 'the lava cracks do not glow');
  assert.ok(!/crackGlow[^;]*uShore/.test(shader.fragmentShader), "the cracks' glow reads the shore's slot");
  // Each declared as the type its value is (no GL here to compile it, so a mismatch would only show in the browser).
  const glsl = (v) => (typeof v === 'number' ? 'float' : v.isColor ? 'vec3' : `vec${v.toArray().length}`);
  const body = shader.fragmentShader.slice(shader.fragmentShader.indexOf('vec3 groundDetail('));
  assert.ok(body.includes('uSea') && body.includes('uTime'), 'the shallows and foam are not drawn');
  assert.ok(body.includes('growthMask(p.xz)'), 'the overgrowth is not drawn');
  for (const name of ['uFine', 'uGrain', 'uPatch', 'uPatchShade', 'uStrata', 'uRipple', 'uSnow', 'uShore', 'uCrust', 'uSea', 'uSeaShallow', 'uSeaDeep', 'uTime',
    'uGrowth', 'uGrowthLobes', 'uGrowthPhases', 'uGrowthColor', 'uGrowthFloor']) {
    assert.ok(shader.uniforms[name], `no ${name}`);
    assert.match(shader.fragmentShader, new RegExp(`uniform ${glsl(shader.uniforms[name].value)} ${name};`), `${name} not declared as its value's type`);
  }
});

test('every fine feature fades by the ground one pixel covers, not by distance, and the cracks spread rather than sparkle', () => {
  const { material } = groundDetail(new THREE.MeshLambertMaterial(), createTerrain(planSurface(5, 'lava')));
  const shader = lambertShader();
  material.onBeforeCompile(shader);
  const body = shader.fragmentShader.slice(shader.fragmentShader.indexOf('vec3 groundDetail('));
  const first = body.indexOf('fwidth(p)');
  assert.ok(first > 0 && first < body.indexOf('if ('), 'the footprint is not taken before the first branch');
  assert.ok(!body.includes('cameraPosition'), 'a fade still goes by distance');
  for (const period of ['2.0', '12.0', 'uStrata.x', 'uRipple.z']) assert.ok(body.includes(`fade(${period})`), `nothing fades the ${period} feature`);
  assert.match(body, /max\(uCrust\.y, /, 'the cracks do not widen with the footprint');
});

test("the cracks breathe only on ground that pulses: lava's cracks take no breath noise", () => {
  const { material } = groundDetail(new THREE.MeshLambertMaterial(), createTerrain(planSurface(5, 'lava')));
  const shader = lambertShader();
  material.onBeforeCompile(shader);
  const body = shader.fragmentShader.slice(shader.fragmentShader.indexOf('vec3 groundDetail('));
  const breath = body.indexOf('sin(uTime * 1.7 + dnoise(');
  assert.ok(breath > 0, 'the breath is gone');
  const gate = body.lastIndexOf('if (uCrustPulse > 0.0)', breath);
  assert.ok(gate > 0 && !body.slice(gate, breath).includes('}'), 'the breath noise runs where the ground does not pulse');
});

test('the patch fails loudly when an anchor it needs is missing', () => {
  const { material } = groundDetail(new THREE.MeshLambertMaterial(), createTerrain(planSurface(5, 'rocky')));
  const shader = lambertShader();
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '');
  assert.throws(() => material.onBeforeCompile(shader), /color_fragment/);
});

test('the foam breathes with the time the surface is given', () => {
  const detail = groundDetail(new THREE.MeshLambertMaterial(), createTerrain(planSurface(5, 'ocean')));
  const shader = lambertShader();
  detail.material.onBeforeCompile(shader);
  detail.setTime(3);
  assert.equal(shader.uniforms.uTime.value, 3);
});

test('Low quality turns the fine detail off and High back on, by uniform', () => {
  const detail = groundDetail(new THREE.MeshLambertMaterial(), createTerrain(planSurface(5, 'desert')));
  const shader = lambertShader();
  detail.material.onBeforeCompile(shader);
  detail.setQuality('low');
  assert.equal(shader.uniforms.uFine.value, 0);
  detail.setQuality('high');
  assert.equal(shader.uniforms.uFine.value, 1);
});

test("a city's streets stop short of its plazas: every levelled pad, and the landmark's foot", () => {
  const pads = [{ x: 100, z: -40, radius: 110, rim: 40, level: 3 }, { x: -620, z: 300, radius: 35, rim: 25, level: 5 }];
  const city = createTerrain(planSurface(5, 'city'), pads);
  const { uPlots } = detailUniforms(city, { x: 900, z: 120, reach: 70 });
  const plots = uPlots.value.map((v) => v.toArray()).filter(([, , r]) => r > 0);
  assert.deepEqual(plots, [[100, -40, 130], [-620, 300, 47.5], [900, 120, 70]]);
  assert.equal(uPlots.value.length, PLOTS, 'the shader reads a fixed number of plots');
  assert.deepEqual(detailUniforms(createTerrain(planSurface(5, 'rocky'), pads), { x: 0, z: 0, reach: 50 }).uPlots.value.filter((v) => v.z > 0), [], 'only a city has streets to stop');
  assert.throws(() => detailUniforms(createTerrain(planSurface(5, 'city'), Array.from({ length: PLOTS }, () => pads[0])), { x: 0, z: 0, reach: 50 }), /plots/);
  const { material } = groundDetail(radialFog(new THREE.MeshLambertMaterial({ vertexColors: true })), city, null);
  const shader = lambertShader();
  material.onBeforeCompile(shader);
  assert.ok(shader.fragmentShader.includes(`uniform vec3 uPlots[${PLOTS}];`), "the plots are not declared");
  const streets = shader.fragmentShader.slice(shader.fragmentShader.indexOf('if (uStreet.z > 0.0)'));
  assert.match(streets, /uPlots\[k\]/, 'the asphalt runs on across the plazas');
});

test("the streets shader reads as many plots as a city can have: a city of the most districts fills them, its landmark's foot included", async () => {
  const { createSim } = await import('../src/sim/world.js');
  const sim = createSim({ seed: 4, sector: { number: 40, boss: 'carrier' }, surface: { biome: 'city' } });
  assert.ok(sim.landmark, 'no landmark in a run city');
  const used = detailUniforms(sim.terrain, sim.landmark).uPlots.value.filter((v) => v.z > 0).length;
  assert.equal(used, PLOTS, `a city of the most districts has ${used} plots for PLOTS ${PLOTS}`);
});
