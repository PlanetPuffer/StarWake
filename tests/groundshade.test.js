// The shadows on a planet's ground (render/groundshade.js), and what throws them (render/shadowcasters.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LINE, LINES, SHADE_GLSL, SPAN, TILES, createGroundShade, openSky, shadedBy, slotOf } from '../src/render/groundshade.js';
import { createShadowCasters, walkerLines } from '../src/render/shadowcasters.js';
import { WALKERS } from '../src/gen/walkerplan.js';
import { RELIEF } from '../src/render/relief.js';
import { createSurfaceWorld } from '../src/render/surface.js';
import { createSim } from '../src/sim/world.js';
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
const settle = (shade, eye) => { shade.update(eye, 'high'); for (let k = 0; k < 400 && shade.owed; k++) shade.update(eye, 'high'); assert.equal(shade.owed, 0); };

test('the tiles reach past all the ground that is seen, and no two in reach share a slot', () => {
  assert.ok(SPAN / 2 - TILE / 2 >= SURFACE.fog[1], 'the camera stands within half a tile of their middle');
  assert.equal(new Set(Array.from({ length: TILES * TILES }, (_, k) => slotOf((k % TILES) - 7, Math.floor(k / TILES) - 3))).size, TILES * TILES);
});

test('a tile is shaded by what lies toward the sun of it, by the edge of each tile next to it, and by nothing else', () => {
  assert.ok(shadedBy(0, 0, 0, 0, 1, 0) && shadedBy(0, 0, 1, 0, 1, 0) && shadedBy(0, 0, 2, 0, 1, 0));
  assert.ok(!shadedBy(0, 0, 4, 0, 1, 0) && !shadedBy(0, 0, 2, 1, 1, 0));
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) assert.ok(shadedBy(0, 0, a, b, 1, 0), 'a wall just over the border is looked at');
  assert.ok(!shadedBy(0, 0, -2, 0, 1, 0) && !shadedBy(0, 0, 0, 2, 1, 0));
  const d = Math.SQRT1_2;
  assert.ok(shadedBy(5, 5, 4, 4, -d, -d) && shadedBy(5, 5, 4, 5, -d, -d) && !shadedBy(5, 5, 3, 5, -d, -d) && !shadedBy(5, 5, 7, 7, -d, -d));
});

test('on Low nothing is drawn or made, and the shader is told to look nothing up', () => {
  const shade = createGroundShade(LAND, SUN), r = recorder(), eye = new THREE.Vector3();
  shade.ready(r);
  shade.cast(block(0, 50, 0));
  assert.equal(drawnBy(r, () => { shade.update(eye, 'low'); shade.ship(block(0, 1, 0), eye, new THREE.Quaternion()); shade.lines(new Float32Array([0, 0, 0, 1, 1, 1, 3, 1]), 1); }), 0);
  assert.deepEqual([shade.uniforms.uTops.value, shade.uniforms.uShadeOn.value, shade.uniforms.uLinesIn.value.w], [null, 0, 0]);
});

test('the land is drawn a tile a frame, once, and again only where something on it has changed', () => {
  const shade = createGroundShade(LAND, SUN), r = recorder(), eye = new THREE.Vector3(), lifts = [];
  shade.ready(r);
  for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) lifts.push(shade.cast(block((i + 0.5) * TILE, 60, (j + 0.5) * TILE)));
  assert.ok(drawnBy(r, () => shade.update(eye, 'high')) <= 60, 'what is near, before it is seen');
  assert.ok(shade.owed > 0);
  assert.equal(shade.uniforms.uShadeOn.value, 1);
  while (shade.owed) assert.equal(drawnBy(r, () => shade.update(eye, 'high')), 1);
  assert.equal(drawnBy(r, () => shade.update(eye, 'high')), 0, 'nothing has changed');
  assert.equal(drawnBy(r, () => shade.update(new THREE.Vector3(100, 0, 90), 'high')), 0, 'nor as you fly over it');
  const lit = block(20, 60, 20);
  let measured = 0;
  lit.geometry.computeBoundingBox = function () { measured++; THREE.BoxGeometry.prototype.computeBoundingBox.call(this); };
  shade.cast(lit)();
  shade.update(eye, 'high');
  assert.equal(measured, 0, 'what is gone before a frame has shown it was never there');
  lifts[55]();
  assert.equal(shade.owed, 1, 'one tile lost what stood on it');
  const again = drawnBy(r, () => settle(shade, eye));
  assert.equal(again, 11, 'for one thing fallen: its tile\'s heights, and the shade of the nine round it and of one farther from the sun');
  assert.equal(r.autoClear, true);
  assert.equal(r.getRenderTarget(), null);
});

test('every height is drawn before any shade, or a shade would be drawn again for each', () => {
  const shade = createGroundShade(LAND, SUN), r = recorder(), eye = new THREE.Vector3(), order = [];
  shade.ready(r);
  shade.update(eye, 'high');
  r.render = ({ children: [m] }) => { order.push(m.material.uniforms.uLiquid ? 'shade' : 'heights'); };
  for (const x of [-200, 200, 900]) shade.cast(block(x, 60, 40));
  do shade.update(eye, 'high'); while (shade.owed);
  assert.deepEqual(order.slice(0, 3), ['heights', 'heights', 'heights']);
  assert.ok(order.length > 6 && order.slice(3).every((what) => what === 'shade'));
});

test('High turned off lets the pictures go, and turned on again draws them anew', () => {
  const shade = createGroundShade(LAND, SUN), r = recorder(), eye = new THREE.Vector3();
  let freed = 0;
  shade.ready(r);
  shade.cast(block(100, 60, 100));
  settle(shade, eye);
  shade.uniforms.uTops.value.addEventListener('dispose', () => freed++);
  assert.equal(drawnBy(r, () => shade.update(eye, 'low')), 0);
  assert.equal(freed, 1);
  assert.deepEqual([shade.uniforms.uTops.value, shade.uniforms.uOutline.value, shade.uniforms.uLinesMap.value], [null, null, null], 'and none is held on to');
  assert.ok(drawnBy(r, () => shade.update(eye, 'high')) > 0);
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
  const shade = createGroundShade(LAND, SUN), r = recorder(), at = new THREE.Vector3(0, 60, 0), ship = block(0, 1, 0, 4), { uShip, uAlong, uAcross } = shade.uniforms, deep = () => uShip.value.y;
  shade.ready(r);
  shade.update(at, 'high');
  for (let k = 0; k < 24; k++) {
    shade.ship(ship, at, new THREE.Quaternion().setFromEuler(new THREE.Euler(k * 0.3, k * 0.7, k * 0.26)));
    for (const row of [uAlong.value, uAcross.value]) assert.ok(Number.isFinite(row.w) && Math.hypot(row.x, row.y, row.z) < 1);
  }
  assert.ok(deep() > 0.5);
  shade.ship(ship, new THREE.Vector3(0, 900, 0), new THREE.Quaternion());
  assert.equal(deep(), 0);
  const veiled = block(0, 1, 0, 4);
  veiled.material.transparent = true;
  shade.ship(veiled, at, new THREE.Quaternion());
  assert.equal(deep(), 0, 'a cloaked ship has none');
  veiled.material.transparent = false;
  shade.ship(veiled, at, new THREE.Quaternion());
  assert.ok(deep() > 0.5, 'and has one again once it is seen');
  shade.ship(ship, at, new THREE.Quaternion(), false);
  assert.equal(deep(), 0, 'nor has a ship that is not there one');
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

/** A shade that notes what is cast and taken away, and the lines laid. */
const noted = () => { const it = { gone: [], cast: (o) => { it.now.push(o); return () => { it.gone.push(o); it.now.splice(it.now.indexOf(o), 1); }; }, now: [], lines(of, n) { it.laid = Array.from({ length: n }, (_, k) => [...of.slice(k * LINE, (k + 1) * LINE)]); }, ship() {} }; return it; };
const stood = (x, more = {}) => ({ role: 'flak', ai: {}, grounded: true, alive: true, hidden: false, plan: { radius: 10 }, flight: { position: new THREE.Vector3(x, 5, 0), quaternion: new THREE.Quaternion() }, mesh: block(x, 5, 0), ...more });
const casters = (enemies, { walker = null, standing = [], shade = noted(), convoy = null, biome = 'rocky' } = {}) => {
  const it = createShadowCasters({ enemies, player: stood(90), walker, convoy, terrain: { plan: { biome } } }, shade, (e) => e.mesh, standing);
  return { shade, sync(quality) { it.sync(quality); it.lay(quality); } };
};

/** How light `c` looks. */
const bright = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
test('the light in a shade is as strong as asked for, white with some of the sky in it', () => {
  const sun = new THREE.Color(1.7, 1.6, 1.4), blue = new THREE.Color(0.2, 0.4, 0.75), high = 0.8, open = openSky(blue, sun, high, 0.2);
  assert.ok(Math.abs(bright(open) / ((bright(sun) * Math.sin(high)) / Math.PI) - 0.2) < 1e-6, 'so much of what the sun gives level ground');
  assert.ok(open.b / open.r > sun.b / sun.r && open.b / open.r < blue.b / blue.r, 'between the sun and the sky in colour');
  assert.ok(openSky(new THREE.Color(0, 0, 0), sun, high, 0.2).toArray().every(Number.isFinite), 'and under a black sky too');
});

test('a planet lights its shade: the sun taken away, the open sky given for it, in the shader its ground, stones and paving wear', () => {
  const sim = createSim({ seed: 7, environment: 'belt', surface: { biome: 'desert' }, sector: { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0 } });
  const root = new THREE.Group(), world = createSurfaceWorld(sim, root, new THREE.Scene(), () => () => {}), { uOpenSky, uSunLift } = world.shade.uniforms;
  const { color, intensity } = world.sun, level = (bright(color) * intensity * Math.sin(sim.terrain.plan.sunElevation)) / Math.PI, [share, lift] = RELIEF.desert.shade;
  assert.ok(Math.abs(bright(uOpenSky.value) / level - share) < 1e-6);
  assert.equal(uSunLift.value, lift);
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  world.shade.wear(radialFog(new THREE.MeshLambertMaterial())).onBeforeCompile(shader);
  const { fragmentShader: f } = shader;
  assert.match(f, /directDiffuse \*= uSunLift \* \(1\.0 - inShade\);/);
  assert.match(f, /indirectDiffuse \+= diffuseColor\.rgb \* uOpenSky \* \(\(1\.0 - \(1\.0 - inShade\)/);
  assert.ok(!/indirectDiffuse \*=/.test(f), 'no light of the sky is taken');
  assert.equal(shader.uniforms.uOpenSky, uOpenSky);
  world.dispose();
});

test('a shade is open shade, not dusk, on the five planets light enough to show one, and the other two have none', () => {
  let planets = 0;
  for (const [biome, look] of Object.entries(RELIEF)) {
    if (!look?.shade) continue;
    planets++;
    for (const degrees of biome === 'forest' ? [18, 25, 32] : [25, 40, 60]) { // the lowest and the highest sun there is (gen/terrain.js), on level ground, in white light, as surface.js's lamps and grounddetail.js's fill give it
      const [share, lift] = look.shade, day = (1.7 * Math.sin((degrees * Math.PI) / 180)) / Math.PI, sky = (0.75 + 0.1) / Math.PI + 0.75 * look.fill * 0.75;
      const kept = (sky + share * day) / (sky + lift * day);
      assert.ok(kept > 0.45 && kept < 0.85, `${biome} at ${degrees}: a shadow keeps ${kept.toFixed(2)} of the light`);
      assert.ok(lift >= 1 && lift < 1.2, `${biome}: what is sunlit is as main has it, or a little lighter`);
    }
  }
  assert.equal(planets, 5);
  for (const dark of ['lava', 'alien']) assert.equal(RELIEF[dark].shade, null);
});

test('a target is drawn into the land until it falls, and what is built again when some of it falls', () => {
  const gun = stood(0), site = block(200, 9, 0), { shade, sync } = casters([gun, stood(9, { grounded: false })], { standing: [site] });
  sync('low');
  assert.equal(shade.now.length, 0);
  sync('high');
  sync('high');
  assert.deepEqual(shade.now, [site, gun.mesh]);
  assert.equal(shade.laid.length, 0);
  gun.alive = false;
  site.geometry = new THREE.BoxGeometry(1, 1, 1);
  sync('high');
  assert.deepEqual([shade.now, shade.gone], [[site], [site, gun.mesh]]);
});

test('a vehicle is laid as a line while it drives, and is part of the land again once it has stood', () => {
  const truck = stood(50), { shade, sync } = casters([truck]);
  sync('high');
  truck.flight.position.x += 3;
  sync('high');
  assert.deepEqual([shade.now, shade.laid.length], [[], 1]);
  assert.deepEqual([shade.laid[0][0], shade.laid[0][3]], [53, 53], 'along the way it faces');
  for (let k = 0; k < 100; k++) sync('high');
  assert.deepEqual([shade.now, shade.laid.length], [[truck.mesh], 0]);
});

test('what is hidden has no shadow, and has one again once it is seen', () => {
  const e = stood(0), { shade, sync } = casters([e]);
  sync('high');
  assert.equal(shade.now.length, 1);
  e.hidden = true;
  sync('high');
  assert.equal(shade.now.length + shade.laid.length, 0);
  e.hidden = false;
  sync('high');
  assert.equal(shade.now.length + shade.laid.length, 1);
});

test("on ice a convoy's shadow is light, standing too, and a gun's as dark as anywhere", () => {
  const truck = stood(0), gun = stood(60), on = (biome) => { const it = casters([truck, gun], { convoy: { ships: [truck], gun: null }, biome }); it.sync('high'); return it.shade; };
  assert.deepEqual(on('rocky').now, [truck.mesh, gun.mesh]);
  const { now, laid } = on('ice');
  assert.deepEqual(now, [gun.mesh]);
  assert.equal(laid.length, 1);
  assert.ok(laid[0][LINE - 1] > 0.2 && laid[0][LINE - 1] < 0.6);
});

test('a pop-up gun has a shadow only while it stands', () => {
  const gun = stood(0, { role: 'popup', ai: { up: 0 } }), { shade, sync } = casters([gun]);
  sync('high');
  assert.equal(shade.now.length, 0);
  gun.ai.up = 1;
  sync('high');
  assert.deepEqual(shade.now, [gun.mesh]);
  gun.ai.up = 0;
  sync('high');
  assert.deepEqual([shade.now, shade.laid.length], [[], 0]);
});

const leg = (x, z) => ({ hip: [x, 60, z], knee: [x * 2, 90, z], foot: [x * 3, 0, z] });
const WALKER = { plan: { girth: 40 }, gait: { pos: [0, 60, 0], legs: [leg(20, -50), leg(-20, -50), leg(20, 50), leg(-20, 50)] } };

test("a great walker's shadow is its body between its hips and two lines a leg", () => {
  const lines = new Float32Array(24 * LINE);
  assert.equal(walkerLines(WALKER, lines), 9);
  assert.deepEqual([...lines.slice(0, 6)], [0, 60, -50, 0, 60, 50]);
  assert.deepEqual([...lines.slice(LINE, LINE + 6)], [20, 60, -50, 40, 90, -50]);
  assert.deepEqual([...lines.slice(2 * LINE, 2 * LINE + 6)], [40, 90, -50, 60, 0, -50]);
  assert.ok(lines[6] > 20 && lines[LINE + 6] < 10 && lines[2 * LINE + 6] === lines[LINE + 6]);
});

test('every walker the game draws has its whole body in its shadow, a tower to its top and as it leans', () => {
  for (const id of Object.keys(WALKERS)) {
    const make = WALKERS[id], lines = new Float32Array(LINES * LINE), leant = 0.4, m = [Math.cos(leant), -Math.sin(leant), 0, Math.sin(leant), Math.cos(leant), 0, 0, 0, 1];
    const legs = make.legs.hips.map(([x, y, z], i) => ({ hip: [x, y + make.stand, z], knee: [x, 90, z], foot: [make.legs.feet[i][0], 0, make.legs.feet[i][1]] }));
    assert.ok(walkerLines({ plan: make, gait: { pos: [0, make.stand, 0], m, legs } }, lines) <= LINES);
    if (make.long) {
      const ends = [lines[3] - lines[0], lines[4] - lines[1], lines[5] - lines[2]], far = make.legs.hips.map((h) => Math.abs(h[0]));
      assert.ok(Math.hypot(...ends) / 2 + lines[6] >= Math.max(...far) && Math.abs(ends[2]) < 1e-6, `${id}: its shadow is as long as its bridge`);
      assert.ok(Math.abs(ends[1] / ends[0] - Math.tan(leant)) < 1e-5, `${id}: it leans as it does`);
    }
    if (!make.crest) continue;
    const tip = Math.hypot(lines[3], lines[4] - make.stand) + lines[6];
    assert.ok(Math.abs(tip - make.crest) < 1e-3, `${id}: its shadow goes ${tip.toFixed(0)} up it, its crown ${make.crest}`);
    assert.ok(Math.abs((lines[3] - lines[0]) / (lines[4] - lines[1]) + Math.tan(leant)) < 1e-5, `${id}: its shadow leans as it does`);
  }
});

test("its parts are no vehicles, and one that drives far off does not spread the lines' picture thin", () => {
  const core = stood(0), near = stood(120), far = stood(900), { shade, sync } = casters([core, near, far], { walker: { ...WALKER, has: (e) => e === core } });
  sync('high');
  for (const e of [core, near, far]) e.flight.position.x += 2;
  sync('high');
  assert.equal(shade.laid.length, 10);
  assert.equal(shade.laid[9][0], 122);
});

test('turned to High while all stands still, your ship and what moves are laid in the one frame there is', () => {
  const shade = createGroundShade(LAND, SUN), r = recorder(), e = stood(0), at = new THREE.Vector3(0, 40, 0);
  const it = createShadowCasters({ enemies: [e], player: stood(90), walker: { ...WALKER, has: () => false }, terrain: { plan: { biome: 'rocky' } } }, shade, (s) => s.mesh);
  shade.ready(r);
  shade.update(at, 'low');
  it.sync('high');
  shade.update(at, 'high');
  it.lay('high');
  assert.ok(shade.uniforms.uShip.value.y > 0 && shade.uniforms.uLinesIn.value.w > 0);
});

test("the lines' picture holds all of them, and moves by whole pixels", () => {
  const shade = createGroundShade(LAND, SUN), r = recorder();
  shade.ready(r);
  shade.update(new THREE.Vector3(), 'high');
  const at = (x) => { shade.lines(new Float32Array([x, 60, 0, x + 80, 60, 30, 20, 1]), 1); return shade.uniforms.uLinesIn.value.clone(); }, a = at(0), b = at(7.3), px = (2 * a.z) / 256;
  assert.equal(a.z, b.z);
  for (const k of ['x', 'y']) assert.ok(Math.abs((b[k] - a[k]) / px - Math.round((b[k] - a[k]) / px)) < 1e-6);
  assert.ok(a.z >= 40 && a.z <= 160);
});
