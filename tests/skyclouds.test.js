// A planet's clouds and the war further off (src/render/skyclouds.js, farwar.js, and surface.js that hangs them). Node has
// no WebGL, so what is checked is where things stand, not a picture; `npm run shot -- skies` shows them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BIOMES, SURFACE, createTerrain, planSurface } from '../src/gen/terrain.js';
import { LOOKS } from '../src/render/palettes.js';
import { CLOUDS, REACH, cloudTones, createSkyClouds } from '../src/render/skyclouds.js';
import { LEAN, planFarWar } from '../src/render/farwar.js';
import { createSim } from '../src/sim/world.js';
import { controls, run } from './simkit.js';

// Enough of a 2D canvas for the glow textures (see showview.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createSurfaceWorld } = await import('../src/render/surface.js');
const { createHazards } = await import('../src/render/hazards.js');

const sky = () => ({ uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } });
const cloudsOver = (biome, seed = 3) => { const terrain = createTerrain(planSurface(seed, biome)); return { terrain, clouds: createSkyClouds(terrain, null, sky()) }; };
const placed = ({ mesh }) => { const { aAt } = mesh.geometry.attributes; return Array.from({ length: mesh.geometry.instanceCount }, (_, i) => new THREE.Vector4().fromBufferAttribute(aAt, i)); };
const eyeAt = (x, y, z) => { const c = new THREE.PerspectiveCamera(); c.position.set(x, y, z); return c; };
const inSector = (biome, seed = 3) => createSim({ seed, environment: 'belt', surface: { biome }, sector: { number: 5, boss: null, hull: null, score: 0, slot: 0 } });
/** `sim`'s surface world, its scene, and what it asked to have baked and has not let go of. */
function worldOf(sim) {
  const root = new THREE.Group(), scene = new THREE.Scene(), baked = new Set();
  const world = createSurfaceWorld(sim, root, scene, (draw) => { baked.add(draw); return () => baked.delete(draw); });
  return { world, root, scene, baked, named: (name) => root.children.find((o) => o.name === name) };
}

test('every planet has its 14 to 46 clouds, half of them on Low, high over anything on the ground', () => {
  for (const biome of BIOMES) {
    const { terrain, clouds } = cloudsOver(biome), eye = eyeAt(0, terrain.mean + 100, 0);
    clouds.update(1, eye, 'high');
    const all = placed(clouds), n = all.length;
    assert.ok(n >= 14 && n <= 46, `${biome}: ${n} clouds`);
    assert.ok(all.every((c) => c.y >= terrain.mean + 350 && c.y < terrain.ceiling), `${biome}: a cloud's foot too low, or over the ceiling`);
    clouds.update(1, eye, 'low');
    assert.equal(placed(clouds).length, Math.round(n / 2), biome);
    clouds.update(1, eye, 'high');
    assert.equal(placed(clouds).length, n, `${biome}: they do not come back with High`);
  }
});

test('the clouds stand still in the world but for the wind, are always round the camera, and are drawn farthest first', () => {
  const { terrain, clouds } = cloudsOver('ocean'), y = terrain.mean + 100;
  clouds.update(0, eyeAt(0, y, 0), 'high');
  const near = placed(clouds).filter((c) => Math.hypot(c.x, c.z) < REACH - 400);
  assert.ok(near.length > 10);
  clouds.update(0, eyeAt(300, y, -200), 'high');
  const now = placed(clouds);
  for (const c of near) assert.ok(now.some((d) => Math.hypot(d.x - c.x, d.y - c.y, d.z - c.z) < 0.01), 'a cloud moved with the camera');
  clouds.update(10, eyeAt(300, y, -200), 'high');
  const later = placed(clouds), along = [Math.cos(terrain.plan.wind), Math.sin(terrain.plan.wind)];
  for (const c of near) {
    const blown = later.map((d) => [d.x - c.x, d.z - c.z, d.y - c.y]).filter(([dx, dz, dy]) => Math.abs(dy) < 0.01 && Math.abs(dx * along[1] - dz * along[0]) < 0.01).map(([dx, dz]) => dx * along[0] + dz * along[1]);
    assert.ok(blown.some((far) => far > 20 && far < 200), 'a cloud did not drift down the wind');
  }
  for (const [x, z, t] of [[1900, -1900, 40], [-2000, 2000, 900], [0, 0, 7200]]) {
    const eye = eyeAt(x, y, z);
    clouds.update(t, eye, 'high');
    let last = Infinity;
    for (const c of placed(clouds)) {
      assert.ok(Math.abs(c.x - x) <= REACH && Math.abs(c.z - z) <= REACH, 'a cloud out of its field');
      const far = Math.hypot(c.x - x, c.z - z);
      assert.ok(far <= last + 700, 'not farthest first'); // sorted from their middles, a little over their feet
      last = Math.min(last, far);
    }
  }
});

test('in a cloud the haze closes in, never darker than the air outside, and clears again as you leave it', () => {
  for (const biome of BIOMES) {
    const { world, scene, named } = worldOf(inSector(biome)), { terrain } = inSector(biome);
    const clear = scene.fog.clone(), low = eyeAt(0, terrain.surfaceAt(0, 0) + 60, 0);
    world.update(1, low, 'high');
    assert.deepEqual([scene.fog.near, scene.fog.far], [clear.near, clear.far], `${biome}: haze near the ground`);
    assert.ok(scene.fog.color.equals(clear.color), biome);
    world.update(1, low, 'low'); // one of Low's, so High has it too
    const { aAt, aLook } = named('sky clouds').geometry.attributes, inside = eyeAt(aAt.getX(0), aAt.getY(0) + aLook.getW(0) * 0.3, aAt.getZ(0));
    for (const quality of ['high', 'low']) {
      world.update(1, inside, quality);
      const { near, far } = scene.fog, color = scene.fog.color.clone();
      assert.ok(far > 500 && far < 900 && near < 150, `${biome}: the haze in a cloud runs from ${near} to ${far}`);
      for (const c of ['r', 'g', 'b']) assert.ok(color[c] >= clear.color[c] - 1e-6, `${biome} on ${quality}: the air in a cloud is darker than the air outside`);
      world.update(1, inside, quality); // again with no step of the sim, as a jump's frames and a paused one are
      assert.deepEqual([scene.fog.near, scene.fog.far], [near, far], `${biome}: the haze closes further each frame`);
    }
    world.update(1, low, 'high');
    assert.deepEqual([scene.fog.near, scene.fog.far], [clear.near, clear.far], `${biome}: the haze stays`);
    assert.ok(scene.fog.color.equals(clear.color), biome);
    world.dispose();
  }
});

test("a wall of dust hides the clouds and the far war, and its fog is left to it", () => {
  const { world, scene, named } = worldOf(inSector('desert')), { terrain } = inSector('desert');
  scene.fog.near = 20;
  scene.fog.far = 160;
  world.update(1, eyeAt(0, terrain.surfaceAt(0, 0) + 60, 0), 'high', 1);
  assert.deepEqual([scene.fog.near, scene.fog.far], [20, 160]);
  assert.ok(!named('sky clouds').visible && !named('far war').visible);
  world.dispose();
});

test("a city's clouds take each palette's sky, and are always lighter lit than in the shade", () => {
  const seen = new Set();
  for (const look of LOOKS) {
    const t = cloudTones('city', { zenith: new THREE.Color(look.sky.zenith), horizon: new THREE.Color(look.sky.horizon) }, look.dusk);
    const bright = (c) => c.r + c.g + c.b;
    assert.ok(bright(t.lit) > bright(t.shade), look.name);
    seen.add(t.lit.getHexString());
  }
  assert.equal(seen.size, LOOKS.length);
  const { world, named } = worldOf(inSector('city')), lit = () => named('sky clouds').material.uniforms.uLit.value.getHexString(), before = lit();
  world.nextLook();
  assert.notEqual(lit(), before);
  world.dispose();
});

test('the war further off stands past the edge of the ground you can fly over, all of it, on every planet', () => {
  for (const biome of BIOMES) {
    for (let seed = 1; seed <= 40; seed++) {
      const plan = planSurface(seed, biome), { smokes, flashes, lines, pairs } = planFarWar(createTerrain(plan), true);
      assert.ok(smokes.length >= 2 && smokes.length <= 3, `${smokes.length} columns of smoke`);
      assert.ok(flashes.length > 0 && lines.length > 0);
      assert.equal(pairs.length, 8, 'ships that fight, over two armies');
      // A column of smoke at its foot, and where the wind has leaned its top to.
      const past = (x, z) => Math.max(Math.abs(x), Math.abs(z)) - SURFACE.half, lean = (s) => ({ ...s, x: s.x + Math.cos(plan.wind) * s.high * LEAN, z: s.z + Math.sin(plan.wind) * s.high * LEAN });
      const parts = [...smokes, ...smokes.map(lean), ...flashes, ...lines, ...pairs];
      for (const { x, z, reach } of parts) assert.ok(past(x, z) > reach, `${biome} ${seed}: ${past(x, z).toFixed(0)} past the edge, and ${reach.toFixed(0)} wide`);
      assert.ok(parts.every(({ y, reach }) => Number.isFinite(y) && reach > 100));
    }
  }
});

test('no ships fight past the edge of a planet with targets alone', () => assert.equal(planFarWar(createTerrain(planSurface(3, 'desert'))).pairs.length, 0));

test('a planet with targets has a war further off, one without has none', () => {
  const sim = inSector('rocky'), bare = createSim({ seed: 3, surface: { biome: 'rocky' } });
  assert.ok(sim.objective && !bare.objective);
  const a = worldOf(sim), b = worldOf(bare);
  assert.ok(a.named('far war'));
  assert.ok(!b.named('far war'));
  a.world.dispose();
  b.world.dispose();
});

test('the clouds are drawn over the sea and under all smoke, and what was baked is let go with the surface', (t) => {
  const { world, root, baked, named } = worldOf(inSector('ocean'));
  const sea = root.children.find((m) => m.isMesh && m.material.uniforms?.uDeep?.value?.isColor), order = ['sky clouds', 'far war'].map((n) => named(n).renderOrder);
  assert.ok(sea.renderOrder < order[1] && order[1] < order[0] && order[0] < -1, 'the sea, the far war, the clouds, then smoke (-1, see effects.js)');
  assert.equal(baked.size, 4); // the sheet, the high cloud, the ground's two pictures (kept for the page: relief.js) and its shadows' (groundshade.js, made as it is drawn)
  let freed = 0;
  for (const n of ['sky clouds', 'far war']) named(n).geometry.addEventListener('dispose', () => { freed++; });
  t.mock.method(THREE.WebGLRenderTarget.prototype, 'dispose', () => { freed++; }); // the sheet and the high cloud's map
  world.dispose();
  assert.deepEqual([baked.size, freed], [0, 4]);
});

test('seen from over the clouds, a waterspout and a vent\'s fire under one are drawn before it; from below, after it', () => {
  for (const biome of ['ocean', 'lava']) {
    const sim = inSector(biome), { world, root, named } = worldOf(sim), old = new Set(root.children), hazards = createHazards(sim, root, new THREE.Scene());
    hazards.update(0, 0, eyeAt(0, sim.terrain.mean + 100, 0), 'high');
    const standing = root.children.filter((o) => !old.has(o) && o.material?.transparent && o.position.lengthSq() > 0);
    assert.ok(standing.length > 0, biome);
    for (const [up, before] of [[800, true], [100, false]]) {
      hazards.update(0, 1, eyeAt(0, sim.terrain.mean + up, 0), 'high');
      for (const o of standing) assert.equal(o.renderOrder < named('sky clouds').renderOrder, before, `${biome}, from ${up} up`);
    }
    hazards.dispose();
    world.dispose();
  }
});

test('the sim cannot tell: a planet flown with its clouds and its war drawn runs as one without', () => {
  const [seen, bare] = [inSector('ice'), inSector('ice')], { world } = worldOf(seen), eye = eyeAt(0, seen.terrain.mean + 200, 0);
  for (let k = 0; k < 6; k++) {
    for (const sim of [seen, bare]) run(sim, 0.5, () => controls(sim, { throttle: 1, fire: true }));
    world.update(k / 2, eye, 'high');
  }
  const state = (sim) => [sim.player.flight.position.toArray(), sim.enemies.map((e) => e.flight.position.toArray())];
  assert.deepEqual(state(seen), state(bare));
  world.dispose();
});
