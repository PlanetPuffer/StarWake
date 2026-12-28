// The planets' ground close by (src/render/relief.js, streetwear.js, litter.js, paving.js): which ground wears what, that none
// of it holds a light of its own, where loose things may lie, and the paving under the targets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { createSim } from '../src/sim/world.js';
import { groundDetail } from '../src/render/grounddetail.js';
import { LITTER, TALLEST, createLitter } from '../src/render/litter.js';
import { createBakes } from '../src/render/cubebake.js';
import { RELIEF, RELIEF_MAPS, reliefUniforms } from '../src/render/relief.js';
import { createSites } from '../src/render/sites.js';
import { createSurfaceWorld } from '../src/render/surface.js';
import { CONVOYS, convoyKind } from '../src/gen/convoys.js';
import { inRun } from './simkit.js';
import { roadCutting } from '../src/render/convoy.js';

const WILD = BIOMES.filter((b) => b !== 'city');
const landed = (biome, seed = 7, more = {}) => createSim({ seed, environment: 'belt', surface: { biome }, sector: { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0 }, ...more });
/** The first planet of `biome` at sector 9 with a convoy's road over it. */
function convoyRun(biome) {
  for (let seed = 1; seed < 300; seed++) if (convoyKind(seed, 9, biome)) { const sim = inRun(biome, 9, seed); if (sim.convoy) return sim; }
  throw new Error(`no convoy on ${biome}`);
}
/** Every stone and plant `litter` holds: where, how high it stands over its own foot, and its kind. */
function lying(litter) {
  const out = [], m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  litter.group.children.forEach((mesh, kind) => {
    mesh.geometry.computeBoundingBox();
    const top = mesh.geometry.boundingBox.max.y;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      m.decompose(p, q, s);
      if (s.x > 0) out.push({ x: p.x, y: p.y, z: p.z, size: s.x, tall: s.x * top, kind });
    }
  });
  return out;
}
const over = (terrain, x, z, up = 20) => new THREE.Vector3(x, terrain.surfaceAt(x, z) + up, z);

test('every wild ground is rough and strewn, a city is worn, and your own base keeps the ground it has', () => {
  for (const b of WILD) assert.ok(RELIEF[b] && LITTER[b].length > 0, b);
  const defines = (biome) => groundDetail(new THREE.MeshLambertMaterial(), createTerrain(planSurface(5, biome))).material.defines;
  for (const b of WILD) assert.ok('WILD' in defines(b) && !('STREETS' in defines(b)), b);
  assert.ok('STREETS' in defines('city') && !('WILD' in defines('city')));
  assert.equal(RELIEF.base, null);
  const base = createTerrain(planSurface(5, 'rocky'));
  base.plan = { ...base.plan, biome: 'base' };
  const { material } = groundDetail(new THREE.MeshLambertMaterial(), base), shader = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms: {} };
  material.onBeforeCompile(shader);
  assert.equal(material.defines, undefined);
  assert.ok(!shader.fragmentShader.includes('skyFill(diffuseColor'), "your base's ground is lit by it");
  assert.ok(!('uSoftMap' in shader.uniforms));
});

test('no light is kept in the ground: what fills its shade and shines on it is the lights as they stand', () => {
  for (const biome of WILD) {
    const morning = planSurface(5, biome), evening = { ...morning, sunAzimuth: morning.sunAzimuth + 2, sunElevation: 0.1, sky: { zenith: 0x000000, horizon: 0x110000 } };
    const values = (plan) => JSON.stringify(Object.values(reliefUniforms(plan)).map(({ value }) => (value.isTexture ? value.uuid : value)));
    assert.equal(values(morning), values(evening), biome);
  }
  const shader = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms: {} };
  groundDetail(new THREE.MeshLambertMaterial(), createTerrain(planSurface(5, 'ice'))).material.onBeforeCompile(shader);
  for (const light of ['hemisphereLights[0].skyColor', 'directionalLights[0].direction', 'fogColor']) assert.ok(shader.fragmentShader.includes(light), light);
});

test('loose things lie on the ground, low, dry, off the pads and the same every time', () => {
  for (const biome of WILD) {
    const sim = landed(biome), { terrain } = sim, litter = createLitter(terrain, sim.seed), again = createLitter(terrain, sim.seed);
    const spots = [[0, 0], ...sim.sites.slice(0, 2).map((s) => [s.x, s.z])];
    let seen = 0;
    for (const [x, z] of spots) {
      litter.update(over(terrain, x, z), Infinity);
      const all = lying(litter);
      seen += all.length;
      for (const t of all) {
        assert.ok(t.tall <= TALLEST, `${biome}: one ${t.tall.toFixed(1)} high`);
        assert.ok(Math.abs(t.y - terrain.heightAt(t.x, t.z)) <= 0.2 * t.size + 1e-3, `${biome}: one off the ground`);
        assert.ok(!terrain.plan.liquid || terrain.heightAt(t.x, t.z) > terrain.plan.liquid.level, `${biome}: one in the liquid`);
        for (const p of terrain.pads) assert.ok(Math.hypot(t.x - p.x, t.z - p.z) > p.radius, `${biome}: one on a target's paving`);
      }
    }
    assert.ok(seen > 300, `${biome}: ${seen} things over ${spots.length} spots`);
    again.update(over(terrain, ...spots.at(-1)), Infinity);
    const sorted = (l) => lying(l).map((t) => `${t.kind} ${t.x.toFixed(2)} ${t.z.toFixed(2)}`).sort();
    const here = over(terrain, ...spots.at(-1)), near = (l) => sorted(l).filter((s) => { const [, x, z] = s.split(' ').map(Number); return Math.hypot(x - here.x, z - here.z) < 150; });
    assert.deepEqual(near(litter), near(again), `${biome}: what lies here depends on the way you came`);
    litter.dispose();
    again.dispose();
  }
});

test('the ground is strewn a few cells a frame as you fly on, and not at all from higher than it is seen', () => {
  const sim = landed('desert'), { terrain } = sim, litter = createLitter(terrain, sim.seed), eye = over(terrain, 0, 0);
  const upload = () => litter.group.children.map((m) => m.instanceMatrix.version);
  litter.update(eye, Infinity);
  const still = upload();
  litter.update(eye);
  assert.deepEqual(upload(), still, 'the buffers are sent again with nothing moved');
  for (let k = 0; k < 120; k++) litter.update(over(terrain, k * 2.5, 0)); // two seconds at 150 a second
  const flown = lying(litter).length;
  litter.update(over(terrain, 119 * 2.5, 0), Infinity);
  assert.ok(flown > lying(litter).length * 0.97, 'it falls behind a ship at 150 a second');
  litter.update(over(terrain, 0, 0, 900));
  assert.ok(litter.group.children.every((m) => m.count === 1), 'drawn from 900 up');
  litter.dispose();
});

test("a convoy's road is kept clear of it", () => {
  const { terrain, seed, convoy } = convoyRun('ice'), road = convoy.plan.points[Math.floor(convoy.plan.points.length / 2)], cut = roadCutting(convoy.plan, terrain), litter = createLitter(terrain, seed, [], cut), bare = createLitter(terrain, seed);
  const on = (l) => lying(l).filter((t) => { const y = terrain.heightAt(t.x, t.z); return cut(t.x, t.z, y) < y - 0.03; }).length;
  for (const l of [litter, bare]) l.update(over(terrain, road.x, road.z), Infinity);
  assert.ok(on(bare) > 0, 'no road here to keep clear');
  assert.equal(on(litter), 0, 'something lies in the cutting');
});

test("a vent's glow and a buried creature are never covered", () => {
  let places = 0;
  for (const biome of ['lava', 'rocky', 'forest', 'desert']) for (const seed of [1, 2]) {
    const sim = landed(biome, seed), root = new THREE.Group(), world = createSurfaceWorld(sim, root, new THREE.Scene(), () => () => {}), group = root.children.find((o) => o.name === 'litter');
    const camera = new THREE.PerspectiveCamera();
    const spots = [...(sim.hazards?.vents ?? []).slice(0, 3).map((v) => ({ x: v.x, z: v.z, r: 12 })), ...sim.enemies.filter((e) => e.role === 'mimic').slice(0, 3).map((e) => ({ x: e.flight.position.x, z: e.flight.position.z, r: e.radius }))];
    for (const s of spots) {
      camera.position.copy(over(sim.terrain, s.x, s.z));
      for (let k = 0; k < 6; k++) world.update(1, camera, 'high');
      for (const t of lying({ group })) assert.ok(Math.hypot(t.x - s.x, t.z - s.z) > s.r + t.size, `${biome} ${seed}: one ${t.size.toFixed(1)} across lies on it`);
      places++;
    }
    world.dispose();
  }
  assert.ok(places >= 6, `${places} vents and creatures`);
});

test('its pictures are drawn again after a lost context, on the second planet as on the first', () => {
  let restore, drawn = 0;
  const renderer = { getRenderTarget: () => null, setRenderTarget: (t) => { if (t?.texture === RELIEF_MAPS.soft) drawn++; }, render() {} };
  const bakes = createBakes({ addEventListener: (_, f) => { restore = f; } }, renderer), land = (biome) => createSurfaceWorld(landed(biome), new THREE.Group(), new THREE.Scene(), bakes.add);
  const first = land('rocky'), second = land('ice'); // the next view is made before the last is let go
  first.dispose();
  drawn = 0;
  restore();
  assert.equal(drawn, 1);
  second.dispose();
});

test('every kind is drawn from the first frame, however high you start and over the sea: none is first drawn in flight', () => {
  for (const biome of WILD) {
    const sim = landed(biome), root = new THREE.Group(), world = createSurfaceWorld(sim, root, new THREE.Scene(), () => () => {}), camera = new THREE.PerspectiveCamera(), { children } = root.children.find((o) => o.name === 'litter');
    for (const up of [900, 250, 20]) { // as the warm-up has it: updated, then drawn
      camera.position.copy(over(sim.terrain, 0, 0, up));
      world.update(1, camera, 'high');
      assert.ok(children.every((m) => m.visible && m.count > 0), `${biome} from ${up} up`);
    }
    assert.ok(new Set(children.map((m) => m.material.customProgramCacheKey())).size <= 2, `${biome}: a program for each kind`);
    world.dispose();
  }
});

test('Low has nothing loose on its ground', () => {
  const sim = landed('rocky'), root = new THREE.Group(), world = createSurfaceWorld(sim, root, new THREE.Scene(), () => () => {});
  const camera = new THREE.PerspectiveCamera(), group = () => root.children.find((o) => o.name === 'litter');
  camera.position.copy(over(sim.terrain, 0, 0));
  world.update(1, camera, 'low');
  assert.equal(group().visible, false);
  world.update(1, camera, 'high');
  assert.equal(group().visible, true);
  world.dispose();
});

test('the paving knows its pad and whose it is, and is drawn under the liquid, the clouds and the smoke', () => {
  const sim = landed('rocky', 1), root = new THREE.Group(), sites = createSites(sim, root), paving = root.children.find((o) => o.name === 'sitePaving');
  assert.ok(paving.renderOrder < -4);
  const { position, pad } = paving.geometry.attributes, pads = sim.sites.flatMap((s) => s.pads.map((p) => ({ ...p, nest: Boolean(s.nest) })));
  const nests = new Set();
  for (let i = 0; i < pad.count; i++) {
    const p = pads.find((q) => Math.abs(position.getX(i) - pad.getX(i) - q.x) < 0.01 && Math.abs(position.getZ(i) - pad.getY(i) - q.z) < 0.01);
    assert.ok(p, 'a corner of no pad');
    assert.equal(pad.getZ(i), p.radius - 2);
    assert.equal(pad.getW(i) > 0.5, p.nest);
    nests.add(p.nest);
  }
  assert.equal(nests.size, 2, 'no nest among built sites here');
  sites.dispose();
});
