// A surface's weather (src/render/weather.js): motes in the air round the camera, one kind per biome, drifting and
// streaking with the camera's speed. Node has no WebGL, so the scene and the shader source are checked, not a picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the cloud and glow textures (see showview.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { BIOMES, GAS, SHORE, createTerrain, planSurface } = await import('../src/gen/terrain.js');
const { WEATHER, LOW_SHARE, STREAK_CAP, createWeather } = await import('../src/render/weather.js');
const { createView } = await import('../src/render/view.js');
const { createSim } = await import('../src/sim/world.js');

const terrainOf = (biome, seed = 5) => createTerrain(planSurface(seed, biome));

test('every biome has its own mote, with every value in range', () => {
  assert.deepEqual(Object.keys(WEATHER).sort(), [...BIOMES, GAS, SHORE].sort());
  assert.deepEqual(Object.fromEntries(BIOMES.map((b) => [b, WEATHER[b].mote])),
    { rocky: 'dust', ice: 'snow', desert: 'sand', lava: 'embers', ocean: 'spray', city: 'drizzle', alien: 'spores', forest: 'dust' });
  for (const b of [...BIOMES, GAS]) {
    const w = WEATHER[b];
    assert.ok(Number.isInteger(w.count) && w.count >= 200 && w.count <= 2000, `${b} count ${w.count}`);
    assert.ok(w.box >= 80 && w.box <= 300, `${b} box ${w.box}`);
    assert.ok(w.size > 0 && w.size <= 0.5, `${b} size ${w.size}`);
    assert.equal(w.color.length, 3, b);
    assert.ok(w.color.every((c) => c >= 0 && c <= 1), `${b} colour`);
    assert.ok(w.opacity > 0 && w.opacity <= 1, `${b} opacity`);
    assert.ok(['normal', 'add'].includes(w.blend), `${b} blend ${w.blend}`);
    assert.ok(w.wind >= 0 && w.wind <= 40, `${b} wind`);
    assert.ok(w.fall >= -20 && w.fall <= 60, `${b} fall`);
    assert.ok(w.sway >= 0 && w.sway <= 3, `${b} sway`);
    assert.ok(w.ceiling === null || (w.ceiling >= 20 && w.ceiling <= 400), `${b} ceiling`);
  }
  assert.ok(WEATHER.lava.fall < 0, 'embers do not rise');
  assert.equal(WEATHER.lava.blend, 'add', 'embers do not glow');
  assert.ok(WEATHER.alien.fall < 0 && WEATHER.alien.blend === 'add', 'spores do not rise and glow');
  assert.ok(WEATHER.ocean.ceiling !== null && WEATHER.lava.ceiling !== null, 'spray and embers do not hug their liquid');
  assert.ok(Object.isFrozen(WEATHER) && BIOMES.every((b) => Object.isFrozen(WEATHER[b])));
  assert.ok(LOW_SHARE > 0 && LOW_SHARE < 1);
  assert.ok(STREAK_CAP.low < STREAK_CAP.high);
});

test("a surface's motes are scattered from its seed alone, never from Math.random", () => {
  // Math.random gives a new value every call (three's own ids draw from it): a scatter drawn from it could not repeat.
  const random = Math.random;
  let k = 0;
  Math.random = () => (k++ * 0.618034) % 1;
  try {
    const positions = (seed) => createWeather(terrainOf('ice'), seed).object.geometry.attributes.position.array;
    assert.deepEqual(positions(7), positions(7));
    assert.notDeepEqual(positions(7), positions(8));
  } finally {
    Math.random = random;
  }
  const w = createWeather(terrainOf('ice'), 7), { box, count } = WEATHER.ice;
  const pos = w.object.geometry.attributes.position.array;
  assert.equal(pos.length, count * 3);
  assert.ok(pos.every((v) => Math.abs(v) <= box / 2), 'a mote scattered outside the box');
});

/** Every uniform's value object, by name: a frame that allocates would replace one. */
const uniformObjects = (material) => Object.fromEntries(Object.entries(material.uniforms).map(([k, u]) => [k, [u, u.value]]));

test("a mote faded to nothing (past the box's sphere, over the ceiling) is culled before it is sized, not drawn as an empty sprite", () => {
  const { vertexShader } = createWeather(terrainOf('ocean'), 3).object.material;
  const main = vertexShader.slice(vertexShader.indexOf('void main()'));
  const cull = main.search(/if \(fade <= 0\.0\) \{ gl_Position = vec4\(2\.0, 2\.0, 2\.0, 1\.0\); gl_PointSize = 0\.0; return; \}/);
  assert.ok(cull > 0, 'a faded mote is not culled');
  assert.ok(cull > main.indexOf('uCeiling'), 'culled before the ceiling has faded it');
  assert.ok(cull < main.indexOf('gl_PointSize = size'), 'culled only after the sprite is sized');
});

test('the motes are tone-mapped and put in the output colour space as the sky is, so Low (drawn straight to the screen) matches High', () => {
  const { fragmentShader } = createWeather(terrainOf('lava'), 3).object.material;
  const colour = fragmentShader.indexOf('gl_FragColor');
  assert.ok(colour > 0 && fragmentShader.indexOf('#include <tonemapping_fragment>') > colour, 'not tone-mapped after the colour is set');
  assert.ok(fragmentShader.indexOf('#include <colorspace_fragment>') > fragmentShader.indexOf('#include <tonemapping_fragment>'), 'no colour-space conversion after the tone mapping');
});

test('a frame only moves uniforms: no buffer is written and no uniform or buffer replaced', () => {
  for (const biome of BIOMES) {
    const w = createWeather(terrainOf(biome), 3);
    const { geometry, material } = w.object;
    const attributes = Object.fromEntries(Object.entries(geometry.attributes).map(([k, a]) => [k, [a, a.array, a.version]]));
    const before = uniformObjects(material);
    const camera = new THREE.PerspectiveCamera();
    for (let f = 0; f < 120; f++) {
      camera.position.set(f * 1.5, 40, -f);
      w.update(1 / 60, camera, 900, f % 2 ? 'high' : 'low');
    }
    for (const [k, [a, array, version]] of Object.entries(attributes)) {
      assert.equal(geometry.attributes[k], a, `${biome}: ${k} replaced`);
      assert.equal(a.array, array, `${biome}: ${k}'s array replaced`);
      assert.equal(a.version, version, `${biome}: ${k} written`);
    }
    assert.deepEqual(Object.keys(material.uniforms).sort(), Object.keys(before).sort(), `${biome}: a uniform added`);
    for (const [k, [u, value]] of Object.entries(before)) {
      assert.equal(material.uniforms[k], u, `${biome}: ${k} replaced`);
      if (typeof value === 'object') assert.equal(u.value, value, `${biome}: ${k}'s value replaced`);
    }
    w.dispose();
  }
});

test("the streak follows the camera's own motion, smoothed, and stands still with it", () => {
  const w = createWeather(terrainOf('ice'), 3), u = w.object.material.uniforms;
  const camera = new THREE.PerspectiveCamera();
  w.update(1 / 60, camera, 900, 'high');
  assert.deepEqual(u.uCamVel.value.toArray(), [0, 0, 0], 'a first frame has no motion to measure');
  for (let f = 1; f <= 120; f++) {
    camera.position.set(0, 0, -60 * f / 60); // 60 units a second, forward
    w.update(1 / 60, camera, 900, 'high');
  }
  assert.ok(Math.abs(u.uCamVel.value.z + 60) < 0.5 && Math.abs(u.uCamVel.value.x) < 1e-9, `measured ${u.uCamVel.value.toArray()}`);
  for (let f = 0; f < 120; f++) w.update(1 / 60, camera, 900, 'high');
  assert.ok(u.uCamVel.value.length() < 0.5, 'still streaking at a standstill');
  const held = u.uCamVel.value.clone();
  camera.position.x += 500;
  w.update(0, camera, 900, 'high'); // a redraw: no time passed, so no motion to measure
  assert.deepEqual(u.uCamVel.value.toArray(), held.toArray());
});

test("the motes drift down the surface's own wind and fall (embers rise), wrapped inside their box", () => {
  const camera = new THREE.PerspectiveCamera();
  const drift = (biome) => {
    const terrain = terrainOf(biome), w = createWeather(terrain, 3), u = w.object.material.uniforms;
    w.update(0.5, camera, 900, 'high');
    return { off: u.uOffset.value.clone(), wind: terrain.plan.wind, w, u };
  };
  const sand = drift('desert');
  const along = sand.off.x * Math.cos(sand.wind) + sand.off.z * Math.sin(sand.wind);
  const across = -sand.off.x * Math.sin(sand.wind) + sand.off.z * Math.cos(sand.wind);
  assert.ok(Math.abs(along - WEATHER.desert.wind * 0.5) < 1e-6 && Math.abs(across) < 1e-6, `sand drifted ${sand.off.toArray()}`);
  assert.ok(Math.abs(sand.off.y + WEATHER.desert.fall * 0.5) < 1e-6, 'sand does not fall at its rate');
  assert.ok(drift('lava').off.y > 0, 'embers do not rise');
  for (let f = 0; f < 2000; f++) sand.w.update(0.5, camera, 900, 'high');
  const half = WEATHER.desert.box / 2;
  assert.ok(sand.u.uOffset.value.toArray().every((v) => Math.abs(v) <= half), 'the drift runs off past its box and loses precision');
});

test('Low quality draws half the motes and shortens the streaks, by draw range and uniform, and High restores them', () => {
  const w = createWeather(terrainOf('ice'), 3), { geometry, material } = w.object;
  const camera = new THREE.PerspectiveCamera();
  const program = material.customProgramCacheKey();
  w.update(1 / 60, camera, 900, 'low');
  assert.equal(geometry.drawRange.count, Math.round(WEATHER.ice.count * LOW_SHARE));
  assert.equal(material.uniforms.uStreakCap.value, STREAK_CAP.low);
  w.update(1 / 60, camera, 900, 'high');
  assert.equal(geometry.drawRange.count, WEATHER.ice.count);
  assert.equal(material.uniforms.uStreakCap.value, STREAK_CAP.high);
  assert.equal(material.customProgramCacheKey(), program, 'the quality changed the program');
});

test("the ceiling thins the motes over the liquid's level where there is one, else over the mean ground", () => {
  const ocean = terrainOf('ocean'), u = createWeather(ocean, 3).object.material.uniforms;
  assert.deepEqual(u.uCeiling.value.toArray(), [ocean.plan.liquid.level, WEATHER.ocean.ceiling]);
  const desert = terrainOf('desert');
  assert.deepEqual(createWeather(desert, 3).object.material.uniforms.uCeiling.value.toArray(), [desert.mean, WEATHER.desert.ceiling]);
  assert.equal(createWeather(terrainOf('ice'), 3).object.material.uniforms.uCeiling.value.y, 0, 'snow has no ceiling');
});

test("each biome's look reaches its material: colour, opacity, size, blending", () => {
  for (const biome of BIOMES) {
    const w = WEATHER[biome], m = createWeather(terrainOf(biome), 3).object.material;
    assert.deepEqual(m.uniforms.uColor.value.toArray(), w.color, biome);
    assert.equal(m.uniforms.uOpacity.value, w.opacity, biome);
    assert.equal(m.uniforms.uSize.value, w.size, biome);
    assert.equal(m.blending, w.blend === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending, biome);
    assert.ok(m.transparent && !m.depthWrite && m.depthTest, `${biome}: drawn into the depth it would hide`);
  }
});

/** A gfx with no GL: `compile` records every material in the scene, hidden ones included, as renderer.compile does. */
function stubGfx() {
  const gfx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: { height: 400 } }, quality: 'high',
    compiled: [],
    bake: () => () => {},
    compile() { gfx.scene.traverse((o) => { if (o.material) gfx.compiled.push(o.material); }); },
    render() {},
  };
  return gfx;
}

const glsl = (v) => (typeof v === 'number' ? 'float' : v.isColor ? 'vec3' : `vec${v.toArray().length}`);

test("a surface's view compiles the weather with the rest, every uniform declared as its value's type", () => {
  for (const biome of [...BIOMES, GAS]) {
    const gfx = stubGfx(), view = createView(createSim({ seed: 3, surface: { biome }, bare: biome === GAS ? {} : null }), gfx);
    const weather = gfx.compiled.filter((m) => m.name === 'weather');
    assert.equal(weather.length, 1, `${biome}: the weather is not in the scene when the view compiles`);
    const [m] = weather;
    for (const [name, { value }] of Object.entries(m.uniforms)) {
      const declared = new RegExp(`uniform ${glsl(value)} ${name};`);
      assert.ok(declared.test(m.vertexShader) || declared.test(m.fragmentShader), `${biome}: ${name} not declared as a ${glsl(value)}`);
    }
    assert.ok(m.vertexShader.includes('aroundCamera('), `${biome}: not wrapped round the camera as the dust is`);
    view.frame(1 / 60, 1, new THREE.Quaternion());
    view.dispose();
  }
});

test('space has its dust and no weather, and the dust is wrapped by the same shared machinery', () => {
  const gfx = stubGfx(), view = createView(createSim({ seed: 3 }), gfx);
  assert.equal(gfx.compiled.filter((m) => m.name === 'weather').length, 0, 'weather in space');
  const points = [];
  gfx.scene.traverse((o) => { if (o.isPoints) points.push(o); });
  const dust = points.filter((p) => p.material.uniforms?.uBox);
  assert.equal(dust.length, 1, 'no space dust');
  assert.ok(dust[0].material.vertexShader.includes('aroundCamera('), 'the dust has its own wrap');
  assert.match(dust[0].material.vertexShader, /gl_PointSize = 2\.0;/, "the dust's fixed specks changed");
  view.dispose();
});

test('a still frame redrawn after a quality change shows the weather at that quality', () => {
  const gfx = stubGfx(), view = createView(createSim({ seed: 3, surface: { biome: 'ice' } }), gfx);
  view.frame(1 / 60, 1, new THREE.Quaternion());
  let points = null;
  gfx.scene.traverse((o) => { if (o.material?.name === 'weather') points = o; });
  assert.equal(points.geometry.drawRange.count, WEATHER.ice.count);
  gfx.quality = 'low'; // paused: no frame runs
  view.redraw();
  assert.equal(points.geometry.drawRange.count, Math.round(WEATHER.ice.count * LOW_SHARE));
  view.dispose();
});
