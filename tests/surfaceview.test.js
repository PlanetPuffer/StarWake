// A surface on screen (src/render/surface.js and view.js): the chunks streamed round the camera, and what each frame
// hands the ground, the sea and the lava. Node has no WebGL, so only the scene is checked, not a picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the cloud and glow textures (see showview.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createSurfaceWorld } = await import('../src/render/surface.js');
const noBake = () => () => {}; // nothing is drawn here (see gfx.bake)
const { createView } = await import('../src/render/view.js');
const { createSim } = await import('../src/sim/world.js');
const { SURFACE } = await import('../src/gen/terrain.js');
const { PROP_CHUNK, PROP_REACH } = await import('../src/gen/props.js');

const surfaceSim = (biome, seed = 3) => createSim({ seed, surface: { biome } });

/** The chunks a surface world has built, as 'i,j' keys: each chunk's ground is the one indexed grid among its meshes. */
function builtChunks(root) {
  const out = new Set();
  for (const m of root.children) {
    if (!m.isMesh || !m.geometry.index || m.geometry.attributes.position.count !== 33 * 33) continue;
    const pos = m.geometry.attributes.position;
    out.add(`${Math.round(pos.getX(0) / PROP_CHUNK)},${Math.round(pos.getZ(0) / PROP_CHUNK)}`);
  }
  return out;
}

/** The uniforms the ground material's detail patch brings, as the renderer would hand them over. */
function groundUniforms(material) {
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  material.onBeforeCompile(shader);
  return shader.uniforms;
}

const groundMaterial = (root) => root.children.find((m) => m.isMesh && m.geometry.index && m.geometry.attributes.position.count === 33 * 33).material;

test('a chunk is built for anything drawn short of the fog, wherever the camera is in its cell', () => {
  const sim = surfaceSim('rocky');
  const root = new THREE.Group(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const world = createSurfaceWorld(sim, root, scene, noBake);
  const start = sim.player.flight.position;
  // Across a cell and on: the chunks a frame wants are the ones round where the camera is then.
  for (let k = 0; k <= 40; k++) {
    camera.position.set(start.x + k * 15, start.y, start.z + k * 9);
    for (let f = 0; f < 60; f++) world.update(k + f / 60, camera, 'high');
    const built = builtChunks(root), { x, z } = camera.position;
    for (let i = Math.floor((x - 2600) / PROP_CHUNK); i <= Math.floor((x + 2600) / PROP_CHUNK); i++) {
      for (let j = Math.floor((z - 2600) / PROP_CHUNK); j <= Math.floor((z + 2600) / PROP_CHUNK); j++) {
        const d = Math.hypot((i + 0.5) * PROP_CHUNK - x, (j + 0.5) * PROP_CHUNK - z);
        if (d - PROP_REACH < SURFACE.fog[1]) assert.ok(built.has(`${i},${j}`), `chunk ${i},${j} (its centre ${d.toFixed(0)} off) is not built with the camera at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
    }
  }
  world.dispose();
});

test("a city's view draws the sim's own rail", () => {
  const vertices = (sim) => {
    const root = new THREE.Group(), world = createSurfaceWorld(sim, root, new THREE.Scene(), noBake), camera = new THREE.PerspectiveCamera();
    camera.position.copy(sim.player.flight.position);
    for (let f = 0; f < 200; f++) world.update(f / 60, camera, 'high');
    let n = 0;
    root.traverse((o) => { if (o.isMesh && o.geometry.attributes.facade) n += o.geometry.attributes.position.count; });
    return n;
  };
  const sim = createSim({ seed: 3, surface: { biome: 'city' }, sector: { number: 9, boss: 'carrier', hull: null, score: 0, slot: 0 } }), whole = vertices(sim);
  assert.ok(sim.rails.pieces.length > 0);
  assert.ok(vertices({ ...sim, rails: { ...sim.rails, pieces: [] } }) < whole, 'the view planned a rail of its own');
});

test('each frame hands the ground and the sea the time and the quality', () => {
  const sim = surfaceSim('ocean');
  const root = new THREE.Group(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const world = createSurfaceWorld(sim, root, scene, noBake);
  camera.position.copy(sim.player.flight.position);
  const ground = groundUniforms(groundMaterial(root));
  const sea = root.children.find((m) => m.isMesh && m.material.isShaderMaterial && m.material.uniforms.uFine).material.uniforms;
  world.update(7.25, camera, 'low');
  assert.deepEqual([ground.uTime.value, ground.uFine.value, sea.uTime.value, sea.uFine.value], [7.25, 0, 7.25, 0]);
  world.update(8.5, camera, 'high');
  assert.deepEqual([ground.uTime.value, ground.uFine.value, sea.uTime.value, sea.uFine.value], [8.5, 1, 8.5, 1]);
  world.dispose();
});

test('lava is fogged by distance and its glow pulses with the time', () => {
  const sim = surfaceSim('lava');
  const root = new THREE.Group(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const world = createSurfaceWorld(sim, root, scene, noBake);
  camera.position.copy(sim.player.flight.position);
  const lava = root.children.find((m) => m.isMesh && m.material.isMeshBasicMaterial && m.position.y === sim.terrain.plan.liquid.level);
  assert.ok(lava, 'no lava plane at the liquid level');
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  lava.material.onBeforeCompile(shader);
  assert.ok(shader.fragmentShader.includes('float vFogDepth = length( vFogPosition );'), 'not the radial fog');
  const glow = new Set();
  for (const t of [0, 0.6, 1.2, 1.8]) { world.update(t, camera, 'high'); glow.add(lava.material.color.getHexString()); }
  assert.ok(glow.size >= 3, `the lava's colour took ${glow.size} values`);
  world.dispose();
});

test('a still frame redrawn after a quality change shows that quality: the paused view takes it, as a frame would', () => {
  const sim = surfaceSim('ocean');
  let renders = 0;
  const gfx = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: { height: 400 } }, quality: 'high', compile() {}, render() { renders++; }, bake: noBake };
  const view = createView(sim, gfx);
  view.frame(1 / 60, 1, new THREE.Quaternion());
  const meshes = [];
  gfx.scene.traverse((m) => { if (m.isMesh) meshes.push(m); });
  const ground = groundUniforms(meshes.find((m) => m.geometry.index && m.geometry.attributes.position.count === 33 * 33).material);
  const sea = meshes.find((m) => m.material.isShaderMaterial && m.material.uniforms.uFine).material.uniforms;
  assert.deepEqual([ground.uFine.value, sea.uFine.value], [1, 1]);
  gfx.quality = 'low'; // paused: no frame runs
  const before = renders;
  view.redraw();
  assert.equal(renders, before + 1, 'not drawn again');
  assert.deepEqual([ground.uFine.value, sea.uFine.value], [0, 0], 'the fine detail is still drawn');
  view.dispose();
});

test("a city's ground keeps its streets off its pads and its landmark's foot", () => {
  const sim = createSim({ seed: 4, environment: 'belt', surface: { biome: 'city' }, sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  const root = new THREE.Group(), world = createSurfaceWorld(sim, root, new THREE.Scene(), noBake);
  const plots = groundUniforms(groundMaterial(root)).uPlots.value.filter((v) => v.z > 0).map((v) => [v.x, v.y]);
  const want = [...sim.terrain.pads.map((p) => [p.x, p.z]), [sim.landmark.x, sim.landmark.z]];
  assert.ok(sim.terrain.pads.length >= 6, `${sim.terrain.pads.length} pads`);
  assert.deepEqual(plots, want);
  world.dispose();
});

test('a surface with ruins draws them once, in the ground material, every piece where the sim stands it', () => {
  let seed = 1;
  while (createSim({ seed, surface: { biome: 'desert' } }).ruins === null) seed++;
  const sim = createSim({ seed, surface: { biome: 'desert' } });
  const root = new THREE.Group(), world = createSurfaceWorld(sim, root, new THREE.Scene(), noBake);
  const ground = groundMaterial(root);
  // Of the ground material's meshes with no index (the props' and the ruins'), one holds every piece and no more.
  const ruins = root.children.filter((m) => m.isMesh && m.material === ground && !m.geometry.index).find((m) => {
    const box = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position);
    return sim.ruins.pieces.every((p) => box.containsPoint(new THREE.Vector3(p.x, p.y + p.height / 2, p.z)));
  });
  assert.ok(ruins, 'no mesh holds the ruins');
  const box = new THREE.Box3().setFromBufferAttribute(ruins.geometry.attributes.position);
  assert.ok(box.max.distanceTo(box.min) < 2 * sim.ruins.radius + 40, 'the ruins mesh holds more than the ruins');
  let disposed = false;
  ruins.geometry.addEventListener('dispose', () => { disposed = true; });
  world.dispose();
  assert.ok(disposed, 'the ruins outlive the surface');
});

test("an alien world's fog is thinner, so its stalk groves show at distance; it still closes where the chunks end, and no other ground's fog moves", async () => {
  const { BIOMES } = await import('../src/gen/terrain.js');
  for (const biome of BIOMES) {
    const sim = surfaceSim(biome), scene = new THREE.Scene();
    const world = createSurfaceWorld(sim, new THREE.Group(), scene, noBake);
    const { near, far } = scene.fog;
    assert.equal(far, SURFACE.fog[1], `${biome}'s fog ends past the chunks it streams`);
    if (biome === 'alien') assert.ok(near >= SURFACE.fog[0] + 250, `the alien fog starts at ${near}`);
    else if (biome === 'forest') assert.ok(near < SURFACE.fog[0] + 250, `the forest's haze starts at ${near}`); // (no older planet's moved)
    else assert.equal(near, SURFACE.fog[0], biome);
    // Thinner: a grove 1000 off is fogged as three's fog has it (smoothstep from near to far) by under a quarter,
    // where the fog every other ground has fogs it by nearly half.
    const fogged = THREE.MathUtils.smoothstep(1000, near, far);
    if (biome === 'alien') assert.ok(fogged < 0.25, `a grove 1000 off is ${(fogged * 100).toFixed(0)}% fogged`);
    world.dispose();
  }
});

test('the ground two armies fight over says how whole it is, for the sand to keep off what is torn; no other ground does', async () => {
  const { warSim } = await import('./groundwarkit.js');
  const tones = (sim) => {
    const root = new THREE.Group(), world = createSurfaceWorld(sim, root, new THREE.Scene(), noBake), camera = new THREE.PerspectiveCamera(60, 1.6, 0.5, 5000);
    camera.position.copy(sim.player.flight.position);
    for (let i = 0; i < 40; i++) world.update(i / 60, camera, 'high');
    return root.children.filter((m) => m.isMesh && m.geometry.index && m.geometry.attributes.position.count >= 33 * 33 && m.geometry.attributes.color).map((m) => m.geometry.attributes);
  };
  const war = warSim(), { at } = war.groundFight.field, laid = tones(war);
  assert.ok(laid.length > 4);
  let torn = 0, whole = 0;
  for (const { position, color } of laid) {
    assert.equal(color.itemSize, 4);
    for (let i = 0; i < position.count; i += 7) {
      const u = at.u(position.getX(i), position.getZ(i)), v = at.v(position.getX(i), position.getZ(i));
      if (u > 0 && u < 1200 && Math.abs(v) < 150) { assert.equal(color.getW(i), 0); torn++; }
      if (Math.abs(v) > 600) { assert.equal(color.getW(i), 1); whole++; }
    }
  }
  assert.ok(torn > 100 && whole > 100, `${torn} torn, ${whole} whole`);
  for (const { color } of tones(surfaceSim('desert'))) assert.equal(color.itemSize, 3);
});
