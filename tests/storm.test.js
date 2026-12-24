// A desert's storms on screen (src/render/storm.js): drawn in the shape the sim rules by, the fog and the sky closing by
// how deep in the dust the camera is, and a frame that only moves uniforms. Node has no WebGL, so the shape is checked by
// running the shader's own functions as JavaScript; the look is `npm run shot -- storms`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the cloud and glow textures (see surfaceview.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { FUNNEL_GAP, STORM_FOG, WALL_GAP, createStorms, dustDepth, stormNoise } = await import('../src/render/storm.js');
const { DUST } = await import('../src/render/surface.js');
const { filmed } = await import('../src/render/fog.js');
const { createView } = await import('../src/render/view.js');
const { STORM_TOP, TORNADO, funnelLean, funnelRadius, inSpout, inStorm, stormGap } = await import('../src/sim/hazards.js');
const { createSim } = await import('../src/sim/world.js');

const desert = (seed = 1) => createSim({ seed, surface: { biome: 'desert' } });

/** The scalar GLSL function `source` as JavaScript, over `uniforms`. */
function run(source, uniforms) {
  const [, name] = source.match(/float (\w+)\(/);
  const js = source.replace(/float (\w+)\(([^)]*)\) \{/, (_, n, args) => `function ${n}(${args.replace(/float /g, '')}) {`).replace(/\bfloat\b/g, 'let');
  const lib = { max: Math.max, min: Math.min, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, clamp: THREE.MathUtils.clamp, smoothstep: (a, b, x) => THREE.MathUtils.smoothstep(x, a, b) };
  return new Function(...Object.keys(lib), ...Object.keys(uniforms), `${js}; return ${name};`)(...Object.values(lib), ...Object.values(uniforms));
}
const alike = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < 1e-6;
const values = (mesh) => Object.fromEntries(Object.entries(mesh.material.uniforms).map(([k, u]) => [k, u.value]));

/** The storms of `sim` drawn into a scene fogged as a desert is, the camera at `at`: `{ storms, scene, camera, root, walls, tornadoes }`. */
function drawn(sim, at = [0, 5000, 0]) {
  const scene = new THREE.Scene(), root = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  scene.fog = new THREE.Fog(0x8899aa, 450, 1600);
  const storms = createStorms(sim, root, scene);
  camera.position.set(...at);
  storms.update(0, camera, 'high');
  const hulls = root.children.filter((m) => m.name === 'storm');
  return { storms, scene, camera, root, walls: hulls.filter((m) => m.material.uniforms.uSize), tornadoes: hulls.filter((m) => m.material.uniforms.uSway), puffs: root.children.find((m) => m.name === 'puffs') };
}

test('a wall of dust is drawn where it hides you: the shader measures its edge as the rule does', () => {
  const sim = desert(), { storms, walls } = drawn(sim), { mean } = sim.terrain;
  assert.equal(walls.length, 2);
  for (const [k, mesh] of walls.entries()) {
    const s = sim.hazards.storms[k], gap = run(WALL_GAP, values(mesh));
    let inside = 0, outside = 0;
    for (let i = 0; i < 4000; i++) {
      const r = (n) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
      const x = (r(1) * 2 - 1) * 500, z = (r(2) * 2 - 1) * 500, y = r(3) * 450 - 40;
      const drawnGap = gap(x, y, z), ruled = stormGap(s, mean, s.x + x, mean + y, s.z + z);
      assert.ok(Math.abs(drawnGap - ruled) < 0.05 + Math.abs(ruled) * 1e-3, `drawn ${drawnGap.toFixed(2)} out, ruled ${ruled.toFixed(2)}, at ${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)}`);
      if (inStorm({ storms: [s] }, sim.terrain, s.x + x, mean + y, s.z + z)) inside++; else outside++;
    }
    assert.ok(inside > 300 && outside > 300, `${inside} in, ${outside} out: the test proves little`);
  }
  storms.dispose();
});

test('a tornado is drawn where it throws you: the shader measures its column as the rule does', () => {
  const sim = desert();
  const [p] = sim.hazards.spouts;
  for (const sway of [0.3, 2.9, 5.1]) {
    p.sway = sway;
    const { storms, tornadoes } = drawn(sim), gap = run(FUNNEL_GAP, values(tornadoes[0]));
    assert.equal(tornadoes.length, 2);
    for (const k of [0.01, 0.1, 0.3, 0.6, 0.84]) for (let a = 0; a < 6.2; a += 0.7) for (const off of [-1, 1]) {
      const [lx, lz] = funnelLean(p, k), r = funnelRadius(TORNADO, k) + off, x = lx + Math.cos(a) * r, z = lz + Math.sin(a) * r, y = k * TORNADO.height;
      assert.ok(Math.abs(gap(x, y, z) - off) < 0.01, `drawn ${gap(x, y, z).toFixed(2)} out of ${off}`);
      assert.equal(inSpout(sim.hazards, p.x + x, p.y + y, p.z + z), off < 0 ? p : null);
    }
    storms.dispose();
  }
});

test('a tornado throws nothing where its dust has thinned to under half', () => {
  const sim = desert(), [p] = sim.hazards.spouts, { storms, tornadoes } = drawn(sim);
  const thins = tornadoes[0].material.fragmentShader.match(/1\.0 - smoothstep\((\d\.\d+), 1\.0, k\)/);
  assert.equal(Number(thins[1]), TORNADO.thins);
  for (let k = 0.05; k < 1; k += 0.01) {
    const [lx, lz] = funnelLean(p, k), dust = 1 - THREE.MathUtils.smoothstep(k, TORNADO.thins, 1);
    assert.equal(inSpout(sim.hazards, p.x + lx, p.y + k * TORNADO.height, p.z + lz) !== null, dust > 0.5, `at ${k.toFixed(2)} of its height, the dust ${dust.toFixed(2)}`);
  }
  storms.dispose();
});

test('the fog closes by how deep into the edge you are, not by a clock, and turns to the colour of the dust', () => {
  assert.deepEqual(STORM_FOG, [20, 160]);
  assert.equal(dustDepth(25), 0);
  assert.equal(dustDepth(-35), 1);
  assert.ok(dustDepth(0) > 0.2 && dustDepth(0) < 0.8);
  const sim = desert(), [s] = sim.hazards.storms, { mean } = sim.terrain;
  Object.assign(s, { heading: 0, x: 0, z: 0 });
  Object.assign(sim.hazards.storms[1], { x: 5000 });
  const { storms, scene, camera, walls, puffs } = drawn(sim), clear = scene.fog.color.clone();
  assert.deepEqual([scene.fog.near, scene.fog.far], [450, 1600]);
  assert.equal(puffs.visible, false);
  let edge = 0;
  while (stormGap(s, mean, edge, mean + 40, 0) < 60) edge += 1;
  let last = 1600;
  for (let x = edge; x > edge - 110; x -= 5) {
    camera.position.set(x, mean + 40, 0);
    const deep = storms.update(1, camera, 'high');
    assert.equal(deep, dustDepth(stormGap(s, mean, x, mean + 40, 0)));
    assert.equal(storms.update(1, camera, 'high'), deep, 'the same place a frame later is as deep');
    assert.ok(scene.fog.far <= last, 'the fog opened on the way in');
    last = scene.fog.far;
  }
  assert.deepEqual([scene.fog.near, scene.fog.far], STORM_FOG);
  assert.ok(alike(scene.fog.color, DUST));
  assert.equal(walls[0].visible, false, 'the wall is still drawn round a camera deep in it');
  assert.equal(puffs.visible, true);
  camera.position.set(edge, mean + 40, 0);
  storms.update(1, camera, 'high');
  assert.deepEqual([scene.fog.near, scene.fog.far], [450, 1600]);
  assert.ok(alike(scene.fog.color, clear), 'the air kept the colour of the dust');
  assert.equal(walls[0].visible, true);
  camera.position.set(0, mean + STORM_TOP + 40, 0);
  assert.equal(storms.update(1, camera, 'high'), 0, 'dust over the top');
  storms.dispose();
});

test('a frame moves uniforms: it asks the ground for nothing, and draws one hull a storm and the puffs, fewer on Low', () => {
  const sim = desert(), { storms, camera, root, walls, tornadoes, puffs } = drawn(sim);
  let asked = 0;
  for (const k of ['surfaceAt', 'heightAt', 'liquidAt', 'normalAt']) { const was = sim.terrain[k]; sim.terrain[k] = (...a) => { asked++; return was(...a); }; }
  for (let i = 0; i < 60; i++) storms.update(i / 60, camera, i < 30 ? 'high' : 'low');
  assert.equal(asked, 0, `${asked} questions of the ground`);
  assert.equal(root.children.length, 5); // two walls, two tornadoes, the puffs
  assert.equal(puffs.geometry.instanceCount, 8);
  assert.equal(walls[0].material.uniforms.uFine.value, 0);
  storms.update(1, camera, 'high');
  assert.equal(puffs.geometry.instanceCount, 22);
  assert.equal(walls[0].material.uniforms.uFine.value, 1);
  sim.hazards.storms[0].x += 7;
  sim.hazards.spouts[0].sway = 1.5;
  storms.update(1, camera, 'high');
  assert.equal(walls[0].material.uniforms.uAt.value.x, sim.hazards.storms[0].x);
  assert.equal(tornadoes[0].material.uniforms.uSway.value, 1.5);
  storms.dispose();
  assert.equal(root.children.length, 0);
});

test('all of a wall is inside its hull, its billows and the dust spilling at its foot with it', () => {
  const sim = desert(), { storms, walls } = drawn(sim), { mean } = sim.terrain;
  for (const [k, { material: { uniforms: { uHalf: { value: half }, uFace: { value: face } } } }] of walls.entries()) {
    const s = sim.hazards.storms[k];
    let side = Infinity;
    for (let a = 0; a < Math.PI * 2; a += 0.01) for (const y of [0, 100, 170, 250, 330]) {
      const x = half.x * Math.cos(a), z = half.z * Math.sin(a); // the shader starts and ends its rays on this oval
      const gap = stormGap(s, mean, s.x + face.x * x - face.y * z, mean + y, s.z + face.y * x + face.x * z);
      side = Math.min(side, gap);
    }
    assert.ok(side > 73, `the hull is ${side.toFixed(1)} from the edge, and the dust at its foot, on sand or on a mesa, reaches 73`);
    assert.ok(half.y - STORM_TOP > 37, 'its top is cut off');
  }
  storms.dispose();
});

test('deep in a wall no hull is drawn, the other wall and the tornadoes no more than its own', () => {
  const sim = desert(), [s] = sim.hazards.storms, { storms, walls, tornadoes } = drawn(sim, [s.x, sim.terrain.mean + 40, s.z]);
  assert.deepEqual([...walls, ...tornadoes].map((m) => m.visible), [false, false, false, false]);
  storms.dispose();
});

test('the fog has the colour of the dusty sky as it is seen: the dust itself on High, through the film curve on Low', () => {
  const sim = desert(), [s] = sim.hazards.storms, { storms, scene, camera } = drawn(sim, [s.x, sim.terrain.mean + 40, s.z]);
  assert.ok(alike(scene.fog.color, DUST));
  storms.update(1, camera, 'low');
  assert.ok(alike(scene.fog.color, filmed(DUST)) && !alike(scene.fog.color, DUST));
  // three's ACES (ACESFilmicToneMapping), its matrices and curve, on the dust.
  const mul = (m, v) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
  const pars = THREE.ShaderChunk.tonemapping_pars_fragment, rows = (name) => {
    const n = pars.split(`const mat3 ${name} = mat3(`)[1].split(');\n')[0].replace(/\/\/.*/g, '').match(/-?\d+\.\d+/g).map(Number);
    return [0, 1, 2].map((r) => [n[r], n[r + 3], n[r + 6]]);
  };
  const curve = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  const want = mul(rows('ACESOutputMat'), mul(rows('ACESInputMat'), DUST.toArray().map((v) => v / 0.6)).map(curve));
  assert.ok(Math.hypot(...filmed(DUST).toArray().map((v, i) => v - want[i])) < 1e-5);
  storms.dispose();
});

test("leaving a desert frees what was made for it, and keeps the billows' noise for the next", () => {
  const { storms, root } = drawn(desert()), freed = new Set(), wanted = [];
  for (const m of root.children) wanted.push(m.material, m.geometry);
  wanted.push(root.children[0].material.uniforms.uGround.value);
  for (const o of [...wanted, stormNoise()]) o.addEventListener('dispose', () => freed.add(o));
  storms.dispose();
  assert.ok(wanted.every((o) => freed.has(o)), 'something is left');
  assert.ok(!freed.has(stormNoise()));
  const again = drawn(desert());
  assert.equal(again.walls[0].material.uniforms.uNoise.value, stormNoise());
  again.storms.dispose();
});

test("the billows' noise tiles, and is kept at 16 bits", () => {
  const { image: { data, width: n }, type } = stormNoise();
  assert.equal(type, THREE.HalfFloatType);
  const at = (x, y, z) => THREE.DataUtils.fromHalfFloat(data[((z % n) * n * n + (y % n) * n + (x % n)) * 2]);
  let step = 0, seam = 0, low = 9, high = 0;
  for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) {
    step = Math.max(step, Math.abs(at(31, y, z) - at(30, y, z)));
    seam = Math.max(seam, Math.abs(at(n, y, z) - at(n - 1, y, z)), Math.abs(at(y, n, z) - at(y, n - 1, z)), Math.abs(at(y, z, n) - at(y, z, n - 1)));
    low = Math.min(low, at(20, y, z));
    high = Math.max(high, at(20, y, z));
  }
  assert.ok(seam < step * 1.6, `a seam of ${seam.toFixed(2)} where a step is ${step.toFixed(2)}`);
  assert.ok(low < 0.25 && high > 0.8, `from ${low.toFixed(2)} to ${high.toFixed(2)}: no billows`);
});

test('the view hands the storms its quality and the sky how deep in the dust it is, in a frame and redrawn', () => {
  const sim = desert();
  for (const s of sim.hazards.storms) Object.assign(s, { x: sim.player.flight.position.x, z: sim.player.flight.position.z, vx: 0, vz: 0 });
  sim.player.flight.position.y = sim.terrain.mean + 60;
  const gfx = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: { height: 400 } }, quality: 'high', compile() {}, render() {}, bake: () => () => {} };
  const view = createView(sim, gfx);
  view.beforeStep();
  view.frame(1 / 60, 1, new THREE.Quaternion());
  let sky = null, wall = null;
  gfx.scene.traverse((m) => { if (m.material?.uniforms?.uDust) sky = m.material.uniforms; if (m.name === 'storm') wall = m.material.uniforms; });
  assert.equal(sky.uDust.value, 1);
  assert.ok(alike(sky.uHorizon.value, DUST));
  assert.equal(wall.uFine.value, 1);
  gfx.quality = 'low';
  gfx.camera.position.y += 3000;
  view.redraw();
  assert.equal(wall.uFine.value, 0);
  assert.equal(sky.uDust.value, 0);
  assert.ok(!alike(sky.uHorizon.value, DUST));
  view.dispose();
});
