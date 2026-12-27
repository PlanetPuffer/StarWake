// The shadows on a planet's ground (render/groundshade.js), and what throws them (render/shadowcasters.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SHADE_GLSL, SPAN, TILES, createGroundShade, shadedBy, slotOf } from '../src/render/groundshade.js';
import { createShadowCasters, walkerLines } from '../src/render/shadowcasters.js';
import { radialFog } from '../src/render/fog.js';
import { PROP_CHUNK as TILE } from '../src/gen/props.js';
import { SURFACE } from '../src/gen/terrain.js';

const SUN = new THREE.Vector3(1, 0.7, 0.2).normalize(), LAND = { mean: 10, surfaceAt: () => 10 };
/** A renderer that notes what it is asked. */
function recorder() {
  const calls = { drawn: 0, laid: 0 }, gl = { COLOR: 1, TEXTURE_2D: 2, clearBufferfv() {}, copyTexSubImage2D() { calls.laid++; } };
  let target = null;
  return { calls, autoClear: true, getContext: () => gl, getRenderTarget: () => target, setRenderTarget(t) { target = t; }, render() { calls.drawn++; }, initTexture() {},
    properties: { get: () => ({}) }, state: { bindTexture() {}, unbindTexture() {} } };
}
const block = (x, y, z, size = 40) => { const m = new THREE.Mesh(new THREE.BoxGeometry(size, 2 * y, size), new THREE.MeshLambertMaterial()); m.position.set(x, 0, z); return m; };
const drawnBy = (r, act) => { const { drawn } = r.calls; act(); return r.calls.drawn - drawn; };
const settle = (shade, eye) => { for (let k = 0; k < 400 && shade.owed; k++) shade.update(eye, 'high'); assert.equal(shade.owed, 0); };

test('the tiles reach past all the ground that is seen, and no two in reach share a slot', () => {
  assert.ok(SPAN / 2 - TILE / 2 >= SURFACE.fog[1], 'the camera stands within half a tile of their middle');
  assert.equal(new Set(Array.from({ length: TILES * TILES }, (_, k) => slotOf((k % TILES) - 7, Math.floor(k / TILES) - 3))).size, TILES * TILES);
});

test('a tile is shaded by what lies toward the sun of it, and by nothing beside or behind it', () => {
  assert.ok(shadedBy(0, 0, 0, 0, 1, 0) && shadedBy(0, 0, 1, 0, 1, 0) && shadedBy(0, 0, 2, 0, 1, 0));
  assert.ok(!shadedBy(0, 0, -1, 0, 1, 0) && !shadedBy(0, 0, 4, 0, 1, 0) && !shadedBy(0, 0, 1, 1, 1, 0));
  const d = Math.SQRT1_2;
  assert.ok(shadedBy(5, 5, 4, 4, -d, -d) && shadedBy(5, 5, 4, 5, -d, -d) && !shadedBy(5, 5, 3, 5, -d, -d) && !shadedBy(5, 5, 6, 6, -d, -d));
});

test('on Low nothing is drawn or made, and the shader is told to look nothing up', () => {
  const shade = createGroundShade(LAND, SUN), r = recorder(), eye = new THREE.Vector3();
  shade.ready(r);
  shade.cast(block(0, 50, 0));
  assert.equal(drawnBy(r, () => { shade.update(eye, 'low'); shade.ship(block(0, 1, 0), eye, new THREE.Quaternion()); shade.lines([[0, 0, 0, 1, 1, 1, 3]]); }), 0);
  assert.deepEqual([shade.uniforms.uTops.value, shade.uniforms.uShadeOn.value, shade.uniforms.uLinesIn.value.w], [null, 0, 0]);
});

test('the land is drawn a few tiles a frame, once, and again only where something on it has changed', () => {
  const shade = createGroundShade(LAND, SUN), r = recorder(), eye = new THREE.Vector3(), lifts = [];
  shade.ready(r);
  for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) lifts.push(shade.cast(block((i + 0.5) * TILE, 60, (j + 0.5) * TILE)));
  assert.ok(drawnBy(r, () => shade.update(eye, 'high')) <= 60, 'what is near, before it is seen');
  assert.ok(shade.owed > 0);
  while (shade.owed) assert.ok(drawnBy(r, () => shade.update(eye, 'high')) <= 4);
  assert.equal(drawnBy(r, () => shade.update(eye, 'high')), 0, 'nothing has changed');
  assert.equal(drawnBy(r, () => shade.update(new THREE.Vector3(100, 0, 90), 'high')), 0, 'nor as you fly over it');
  lifts[55]();
  assert.equal(shade.owed, 1, 'one tile lost what stood on it');
  const again = drawnBy(r, () => settle(shade, eye));
  assert.ok(again >= 2 && again <= 10, `${again} drawn for one thing fallen`);
  assert.equal(r.autoClear, true);
  assert.equal(r.getRenderTarget(), null);
});

test('a lost context has all of it drawn again', () => {
  const shade = createGroundShade(LAND, SUN), r = recorder(), eye = new THREE.Vector3();
  shade.ready(r);
  shade.cast(block(100, 60, 100));
  settle(shade, eye);
  shade.update(eye, 'high');
  shade.ready(r);
  assert.ok(drawnBy(r, () => shade.update(eye, 'high')) > 0);
});

test("your ship's shadow stays whole on its side, and is gone from high up", () => {
  const shade = createGroundShade(LAND, SUN), r = recorder(), at = new THREE.Vector3(0, 60, 0), ship = block(0, 1, 0, 4), { uAlong, uAcross } = shade.uniforms;
  shade.ready(r);
  shade.update(at, 'high');
  for (let k = 0; k < 24; k++) {
    shade.ship(ship, at, new THREE.Quaternion().setFromEuler(new THREE.Euler(k * 0.3, k * 0.7, k * 0.26)));
    for (const v of [...uAlong.value.toArray(), ...uAcross.value.toArray()]) assert.ok(Number.isFinite(v) && Math.abs(v) < 8);
  }
  assert.ok(uAcross.value.w > 0.5);
  shade.ship(ship, new THREE.Vector3(0, 900, 0), new THREE.Quaternion());
  assert.equal(uAcross.value.w, 0);
  shade.ship(ship, at, new THREE.Quaternion(), false);
  assert.equal(uAcross.value.w, 0, 'nor has a ship that is not there one');
});

test('a material wears the shade once it is lit and fogged by distance, and one that cannot says so', () => {
  const shade = createGroundShade(LAND, SUN), { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
  const worn = shade.wear(radialFog(new THREE.MeshLambertMaterial())), shader = { uniforms: {}, vertexShader, fragmentShader };
  worn.onBeforeCompile(shader);
  assert.ok(shader.fragmentShader.includes(SHADE_GLSL) && shader.fragmentShader.includes('inShade = shadeAt'));
  assert.equal(shader.uniforms.uTops, shade.uniforms.uTops);
  assert.notEqual(worn.customProgramCacheKey(), radialFog(new THREE.MeshLambertMaterial()).customProgramCacheKey());
  assert.throws(() => shade.wear(radialFog(new THREE.MeshBasicMaterial())).onBeforeCompile({ uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }), /nowhere to go/);
});

test('a target is drawn into the land until it falls; one that drives is laid as a line; what is built is drawn again when some of it falls', () => {
  const gone = [], cast = [], shade = { cast: (o) => { cast.push(o); return () => gone.push(o); }, lines(l) { this.laid = l; }, ship() {} };
  const target = (x) => ({ grounded: true, alive: true, hidden: false, plan: { radius: 10 }, flight: { position: new THREE.Vector3(x, 5, 0), quaternion: new THREE.Quaternion() }, mesh: block(x, 5, 0) });
  const gun = target(0), truck = target(50), site = block(200, 9, 0), player = target(90), sim = { enemies: [gun, truck, { ...target(9), grounded: false }], player, walker: null };
  const casters = createShadowCasters(sim, shade, (e) => e.mesh, [site]);
  casters.sync('low');
  assert.equal(cast.length, 0);
  casters.sync('high');
  casters.sync('high');
  assert.deepEqual(cast, [site, gun.mesh, truck.mesh]);
  assert.equal(shade.laid.length, 0);
  truck.flight.position.x += 3;
  casters.sync('high');
  assert.deepEqual(gone, [truck.mesh]);
  assert.equal(shade.laid.length, 1);
  assert.deepEqual([shade.laid[0][0], shade.laid[0][3]], [53, 53], 'along the way it faces');
  gun.alive = false;
  site.geometry = new THREE.BoxGeometry(1, 1, 1);
  casters.sync('high');
  assert.deepEqual(gone, [truck.mesh, site, gun.mesh]);
  assert.equal(cast.length, 4);
});

test("a great walker's shadow is its body between its hips and two lines a leg", () => {
  const leg = (x, z) => ({ hip: [x, 60, z], knee: [x * 2, 90, z], foot: [x * 3, 0, z] });
  const lines = walkerLines({ plan: { girth: 40 }, gait: { legs: [leg(20, -50), leg(-20, -50), leg(20, 50), leg(-20, 50)] } });
  assert.equal(lines.length, 9);
  assert.deepEqual(lines[0].slice(0, 6), [0, 60, -50, 0, 60, 50]);
  assert.ok(lines[0][6] > 20 && lines[1][6] < 10);
});
