import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBackdrop } from '../src/render/backdrop.js';
import { createBakes, createCubeBake } from '../src/render/cubebake.js';
import { createView } from '../src/render/view.js';
import { seedFor } from '../src/gen/scene.js';
import { createGasSky } from '../src/render/gas.js';
import { createClouds } from '../src/render/nebula.js';
import { STONES, createStone, takeStones } from '../src/render/stones.js';
import { createSim } from '../src/sim/world.js';

// Enough of a 2D canvas for the glow textures (see showview.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const NEBULA = { colors: [0x3a1c71, 0xd76d77], density: 0.8 };

test("the sky fogs with the scene's own fog colour, after the output transform like every other material", () => {
  const { object: { material } } = createBackdrop(NEBULA, 5);
  // three fills fogColor and fogDensity on every material with fog set, in the colour space of what it draws into.
  assert.equal(material.fog, true, 'three never hands the sky the scene fog');
  assert.ok(material.uniforms.fogColor?.value.isColor, 'no fogColor uniform for three to fill');
  assert.ok('fogDensity' in material.uniforms, 'three fails to refresh a FogExp2 without fogDensity');
  const fs = material.fragmentShader;
  const main = fs.indexOf('void main');
  const tone = fs.indexOf('#include <tonemapping_fragment>', main), space = fs.indexOf('#include <colorspace_fragment>', main);
  assert.ok(tone > 0 && space > tone, 'the sky skips the tone mapping and colour space the others get');
  assert.ok(fs.indexOf('fogColor', main) > space, 'the fog is mixed before the output transform, unlike built-in fog');
  // Every sector has a fog, of no density where it is clear (see view.js): the sky there must be as with none.
  assert.match(fs, /fogged = fogDensity > 0\.0 \? SKY_FOG : 0\.0;/);
  assert.equal(fs.slice(main).match(/SKY_FOG/g).length, 1, 'mixed without a look at the density');
});

/** A renderer that only writes down what is drawn into what, as a cube camera asks it to. */
function recorder() {
  const draws = [], known = new Map();
  let target = null, face = 0;
  return {
    draws, xr: { enabled: false }, coordinateSystem: THREE.WebGLCoordinateSystem,
    properties: { get: (o) => known.get(o) ?? known.set(o, {}).get(o) }, extensions: { has: () => true }, readRenderTargetPixels() {},
    getRenderTarget: () => target, getActiveCubeFace: () => face, getActiveMipmapLevel: () => 0,
    setRenderTarget(t, f = 0) { target = t; face = f; },
    render(what) { draws.push({ what, target, face }); },
  };
}

test('the nebula is drawn into the six faces of a map, and the sky reads it and works out no noise of its own', () => {
  const sky = createBackdrop(NEBULA, 5), renderer = recorder();
  sky.bake(renderer);
  assert.deepEqual(renderer.draws.map((d) => d.face), [0, 1, 2, 3, 4, 5]);
  const map = renderer.draws[0].target;
  assert.ok(renderer.draws.every((d) => d.target === map && d.what.material.fragmentShader.includes('fbm(')));
  assert.equal(map.texture.type, THREE.HalfFloatType, 'the dark clouds band in bytes');
  assert.equal(renderer.getRenderTarget(), null, 'the renderer is left drawing into the map');
  const { material } = sky.object;
  assert.equal(material.uniforms.uNebula.value, map.texture);
  assert.ok(!/fbm|snoise/.test(material.fragmentShader), 'the sky works the noise out again for every pixel of every frame');
  let freed = 0;
  map.addEventListener('dispose', () => freed++);
  sky.dispose();
  assert.equal(freed, 1, 'the map outlives its sector');
});

test("a bake's shader stays compiled when its sector is gone, one of each, so the next sector's bake waits for nothing", () => {
  const renderer = recorder();
  const gone = [];
  for (let sector = 0; sector < 3; sector++) {
    const bake = createCubeBake(new THREE.SphereGeometry(1), { vertexShader: 'v', fragmentShader: 'only here', uniforms: {} });
    renderer.render = ({ material }) => material.addEventListener('dispose', () => { if (!gone.includes(sector)) gone.push(sector); });
    bake.bake(renderer);
    bake.dispose();
  }
  assert.deepEqual(gone, [1, 2]);
});

test('the sky is drawn after everything solid, at the far plane, so only where nothing covers it', () => {
  const { object } = createBackdrop(NEBULA, 5);
  assert.equal(object.material.transparent, false, 'the see-through things would sort among it');
  assert.ok(object.renderOrder > 10, `drawn at ${object.renderOrder}, before other solid things`);
  assert.ok(object.material.depthTest && object.material.vertexShader.includes('p.xyww'));
  assert.equal(object.material.depthWrite, false);
});

test('a sector bakes its sky and planets once as it loads, whatever is drawn after, and lets go of them when it ends', () => {
  const baked = [], renderer = { ...recorder(), domElement: { height: 400 } };
  const gfx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer, quality: 'high', compile() {}, render() {},
    bake(draw) { draw(renderer); baked.push(draw); return () => baked.splice(baked.indexOf(draw), 1); },
  };
  const sim = createSim({ seed: seedFor('ringed', 1) }), bodies = 1 + sim.plan.planets.length;
  assert.ok(bodies > 1, 'no planet in this sector');
  const view = createView(sim, gfx);
  for (let i = 0; i < 3; i++) view.frame(1 / 60, 1, new THREE.Quaternion());
  gfx.quality = 'low';
  view.redraw();
  const drawn = renderer.draws.filter((d) => d.target.texture.type === THREE.HalfFloatType); // (the rest are its stones')
  assert.equal(drawn.length, 6 * bodies, 'not one map each');
  assert.equal(baked.length, bodies + STONES + (sim.plan.planets.some((p) => p.rings) ? 1 : 0), 'a lost context would leave one black');
  const maps = new Set(drawn.map((d) => d.target));
  assert.equal(maps.size, bodies);
  let freed = 0;
  for (const map of maps) map.addEventListener('dispose', () => freed++);
  view.dispose();
  assert.deepEqual([freed, baked.length], [bodies, 0]);
});

test('a sector with no planet loads without a word on the console', (t) => {
  const errors = t.mock.method(console, 'error', () => {});
  const sim = createSim({ seed: seedFor('nebula', 1) });
  assert.equal(sim.plan.planets.length, 0);
  createView(sim, { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: { height: 400 } }, quality: 'high', compile() {}, render() {}, bake: () => () => {} }).dispose();
  assert.equal(errors.mock.callCount(), 0);
});

test('a bake is drawn at once, again each time a lost context is back, and no more once forgotten', () => {
  const canvas = new EventTarget(), renderer = {}, drawn = [];
  const bakes = createBakes(canvas, renderer);
  const forget = bakes.add((r) => drawn.push(['sky', r === renderer]));
  bakes.add((r) => drawn.push(['planet', r === renderer]));
  assert.deepEqual(drawn, [['sky', true], ['planet', true]]);
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  assert.deepEqual(drawn.slice(2), [['sky', true], ['planet', true]], 'a lost context leaves one black');
  forget();
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  assert.deepEqual(drawn.slice(4), [['planet', true]]);
});

test('the stars are bent behind a Ghost in the dark, seen from the camera, and behind nothing else', () => {
  const sim = createSim({ seed: seedFor('belt', 3), environment: 'belt' }), camera = new THREE.PerspectiveCamera();
  const view = createView(sim, { scene: new THREE.Scene(), camera, renderer: { domElement: { height: 400 } }, quality: 'high', compile() {}, render() {}, bake: () => () => {} });
  let bend = null;
  view.scene.traverse((o) => { bend ??= o.material?.uniforms?.uBend?.value ?? null; });
  const boss = sim.spawnBoss(sim.player.flight.position.clone().add(new THREE.Vector3(0, 0, -200)), 'ghost');
  boss.arrival = 0;
  view.frame(1 / 60, 1, sim.player.flight.quaternion);
  assert.equal(bend.w, 0);
  Object.assign(boss.ai, { mode: 'dark', t: 2 });
  view.frame(1 / 60, 1, sim.player.flight.quaternion);
  const way = boss.flight.position.clone().sub(camera.position);
  assert.ok(Math.abs(bend.w - 34 / way.length()) < 1e-3, `${bend.w}`);
  assert.ok(way.normalize().distanceTo(bend) < 1e-3, 'where it is from the camera');
  boss.ai.mode = 'hunt';
  view.redraw();
  view.frame(1 / 60, 1, sim.player.flight.quaternion);
  assert.equal(bend.w, 0);
  view.dispose();
});

test("a nebula's gas is in the picture its fogged things read, and again when another's has been drawn there", () => {
  const one = createGasSky(5), two = createGasSky(900), renderer = recorder(), places = [];
  renderer.render = ({ material }) => places.push(material.uniforms.uAt.value.toArray().join());
  one.bake(renderer);
  assert.equal(one.lost(), false);
  two.bake(renderer);
  assert.equal(one.lost(), true, 'a jump from nebula to nebula would leave the one still seen in the gas of the next');
  assert.equal(two.lost(), false);
  assert.notEqual(places[0], places[6], 'two sectors in one gas');
});

test("the gas is only in space's fog: a planet's haze keeps three's own words", () => {
  const { fog_fragment, fog_pars_fragment, fog_vertex } = THREE.ShaderChunk;
  const space = (glsl) => glsl.split('#ifdef FOG_EXP2').slice(1).map((s) => s.split(/#else|#endif/)[0]).join('');
  assert.ok(space(fog_pars_fragment).includes('fogAt') && space(fog_vertex).includes('vFogWay'));
  assert.ok(fog_fragment.includes('#else\n\t\tgl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );'));
  const made = new THREE.MeshStandardMaterial(), uniforms = THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms);
  assert.ok(uniforms.uGas.value && uniforms.uGas.value === THREE.UniformsUtils.clone(THREE.UniformsLib.fog).uGas.value, 'a picture for each material');
  made.dispose();
});

test('a nebula without banks draws none, and one with them hides no more of what is behind than its banks say', () => {
  assert.equal(createClouds([], [0, 0], [0, 0, 1]).object.visible, false);
  const { object } = createClouds([{ pos: [0, 0, 0], radius: 200, opacity: 0.2 }], [0xff0000, 0xff], [0, 0, 900]), own = object.geometry.attributes.aOwn;
  assert.equal(own.count, 4);
  for (let i = 0; i < 4; i++) assert.ok(own.getZ(i) <= 0.2 * 2.6 + 1e-6);
});

/** A view of a new sector, on `renderer`, its bakes kept by `bakes`. */
const viewOf = (env, material, from, renderer, bakes) => {
  for (let i = from; ; i++) {
    const sim = createSim({ seed: seedFor(env, i) });
    if (sim.plan.material === material) return createView(sim, { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer, quality: 'high', compile() {}, render() {}, bake: bakes.add });
  }
};

for (const [env, material] of [['belt', 'rock'], ['nebula', 'ice']]) {
  test(`a jump from ${env} to ${env} leaves the next its stones and gas: kept for a lost context, and none let go`, () => {
    const canvas = new EventTarget(), renderer = { ...recorder(), domElement: { height: 400 } }, bakes = createBakes(canvas, renderer);
    const known = renderer.properties.get, drawnBack = () => {
      const from = renderer.draws.length, get = new Map();
      renderer.properties.get = (o) => get.get(o) ?? get.set(o, {}).get(o); // nothing of the old context is there
      canvas.dispatchEvent(new Event('webglcontextrestored'));
      renderer.properties.get = known;
      return renderer.draws.length - from;
    };
    const last = viewOf(env, material, 1, renderer, bakes), next = viewOf(env, material, 40, renderer, bakes);
    next.frame(1 / 60, 1, new THREE.Quaternion());
    let gone = 0;
    const { stones, release } = takeStones(material);
    for (const s of stones) for (const kept of [s.material, s.fine, s.plain]) kept.addEventListener('dispose', () => gone++);
    last.dispose();
    assert.equal(gone, 0, 'the next would compile its stones again in its first frame');
    const both = drawnBack();
    next.dispose();
    assert.equal(drawnBack(), 0, 'a sector that is gone is still drawn');
    const alone = viewOf(env, material, 40, renderer, bakes);
    assert.equal(both, drawnBack(), 'a lost context would leave some of it black');
    alone.dispose();
    release();
  });
}

test('a stone baked while the context is lost is shaped when it is back', () => {
  const renderer = recorder(), stone = createStone('ice', 3, { details: [2] }), [g] = stone.geometries;
  stone.bake(renderer); // (reads nothing back)
  assert.ok(g.attributes.position.array.every(Number.isFinite), 'the rock would be there and not be seen');
  renderer.readRenderTargetPixels = (t, x, y, w, h, out) => out.fill(0.5);
  stone.bake(renderer);
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  assert.ok(g.boundingSphere.radius > 0.5);
});

test("each renderer keeps its own bakes' programs", () => {
  const gone = [], bake = createCubeBake(new THREE.SphereGeometry(1), { vertexShader: 'v', fragmentShader: 'for two', uniforms: {} });
  for (const which of ['game', 'preview']) {
    const renderer = recorder();
    renderer.render = ({ material }) => material.addEventListener('dispose', () => { if (!gone.includes(which)) gone.push(which); });
    bake.bake(renderer);
  }
  assert.deepEqual(gone, [], 'the second would compile it for every bake');
});
