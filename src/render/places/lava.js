// The lava country in the scene (gen/places/lava.js lays it out), in place of a planet's surface: a sky of ash over a cold strip of clear
// air, basalt in columns, crust with the fire in its cracks, rivers and falls of lava, and the great volcano on the horizon where the
// caldera lies. Its ground is the sim's own. All of it is there from the first frame and drawn one way at any distance.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { makeNoise, uNoise } from '../roguenoise.js';
import { propsGeometry } from '../props.js';
import { groundColors, sunDirection } from '../surface.js';
import { SPOT_CLEAR } from '../../sim/world.js';
import { roadCutting } from '../convoy.js';
import { warEarth } from '../warland.js';
import { createPlanetLife } from '../planetlife/index.js';
import { createCloudSheet } from '../skybake.js';
import { CLOUDS } from '../skyclouds.js';
import { createFarWar } from '../farwar.js';
import { paintedSky, sunPicture } from './kit.js';
import { SPAN, buildColumns, buildFalls, buildGround, buildScree, fallsOf, glowOf, platesOf } from './lavaland.js';
import { buildWorks } from './lavafoundry.js';
import { plainOf } from './lavaplain.js';
import { buildSmoke } from './lavasmoke.js';
import { fromYard } from '../../gen/places/foundry.js';
import { AIR, FALL, LAND, LAVA, PIPE, SKY } from './lavapaint.js';

const AT = 'attribute vec4 aOn; varying vec3 vAt, vFace; varying vec4 vOn; void main() { vOn = aOn; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';
const TORN = AT.replace('attribute', 'attribute vec3 aTone; varying vec3 vTone; attribute').replace('{ vOn', '{ vTone = aTone; vOn'); // …with the earth's own colour where a battle has dug it up
/** One of many: `vOn` its own number, the turn about it, and how far down it. */
const SET = 'varying vec3 vAt, vFace; varying vec4 vOn; void main() { mat3 m = mat3(instanceMatrix); vec3 o = instanceMatrix[3].xyz; vAt = (instanceMatrix * vec4(position, 1.0)).xyz; vFace = normalize(m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])))); vOn = vec4(fract(sin(dot(o.xz, vec2(12.9898, 78.233))) * 43758.5453), atan(position.x, position.z) / 6.2832, 0.0, max(-position.y, 0.0)); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';
const SUN_HIGH = [0.3, 0.48]; // how high its sun stands (the y of its way), low enough to draw the columns out and never so low that all lies in shade
const FEET = 6;
const ASH = { lit: new THREE.Color(0.3, 0.25, 0.27), shade: new THREE.Color(0.09, 0.075, 0.1) }; // what hangs in its air, as what lives here sees it

const FAR = { uZenith: new THREE.Color(0.035, 0.03, 0.045), uHorizon: new THREE.Color(0.08, 0.085, 0.105) }; // what the smoke of a war is lost in with distance: its ash, overhead and low down

/** The lava country of `sim` (whose `terrain` has one) under `root`, drawn by `gfx`, made in steps. */
export function* buildLavaWorld(sim, root, scene, gfx) {
  const { terrain } = sim, { country, wind } = terrain.plan, { region, liquid } = country, r = createRng(sim.seed).fork('places:lava:look');
  const heightAt = (x, z) => terrain.heightAt(x, z), forget = [], made = []; // (the sheet with what the sim has laid on it)
  const keep = (o) => { made.push(o); return o; };
  yield* makeNoise();
  const sunWay = sunDirection(terrain.plan), high = r.range(...SUN_HIGH), flat = Math.sqrt(1 - high * high) / Math.hypot(sunWay.x, sunWay.z);
  sunWay.set(sunWay.x * flat, high, sunWay.z * flat);
  const toFire = region.great ? [country.great.lake.x, country.great.lake.z] : [Math.sin(region.toward), -Math.cos(region.toward)], fire = new THREE.Vector2(...toFire).normalize();
  const sky = keep(paintedSky(SKY, {
    uSunWay: { value: sunWay }, uFire: { value: fire }, uPeak: { value: new THREE.Vector4(fire.x, fire.y, region.great ? 0 : 1150 / region.away, region.great ? 0 : 1) },
    uMood: { value: new THREE.Vector4(r.next(), r.next(), r.range(0.0, 0.016), r.range(0, 40)) },
  }));
  forget.push(gfx.bake(sky.bake));
  root.add(sky.mesh);
  yield;
  const middle = new THREE.Vector3(0, 60, 0), FINE = 4096, first = gfx.quality === 'low' ? FINE / 2 : FINE, near = keep(sunPicture(sunWay, middle, 1100, '', first)), wide = keep(sunPicture(sunWay, middle, 3000, 'Wide', first));
  const falls = fallsOf(country, heightAt, r.fork('falls')).slice(0, FEET), feet = Array.from({ length: FEET }, (_, i) => (falls[i] ? new THREE.Vector4(falls[i].x, falls[i].z, falls[i].wide * 1.3, 1) : new THREE.Vector4(0, 0, 1, 0)));
  const uTime = { value: 0 }, glow = keep(yield* glowOf(heightAt, liquid.level, falls)), plates = keep(yield* platesOf(r.fork('plates')));
  const uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: sunWay }, uTime, uGlow: { value: glow }, uPlates: { value: plates }, ...near.uniforms, ...wide.uniforms };
  const paint = (fragment, vertexShader = AT, more = {}, side = THREE.FrontSide) => keep(new THREE.ShaderMaterial({ uniforms: { ...uniforms, ...more }, vertexShader, fragmentShader: fragment(SPAN), side }));

  const uGlass = { value: new THREE.Vector3() }, land = paint(LAND, AT, { uGlass }), holed = paint((span) => LAND(span, true), AT, { uGlass }, THREE.DoubleSide), rock = paint(PIPE, SET, { uLoose: { value: 1 } });
  const cut = sim.convoy ? roadCutting(sim.convoy.plan, terrain) : null, dug = terrain.field ? { field: terrain.field, earth: warEarth(terrain.plan), material: paint((span) => LAND(span, false, true), TORN, { uGlass }) } : null;
  const small = sim.clearings.filter((c) => c.r <= SPOT_CLEAR); // a vent's glow and a buried creature: nothing loose lies over them
  const ground = yield* buildGround(cut ? (x, z) => cut(x, z, heightAt(x, z)) : heightAt, country, land, dug, small), plain = plainOf(region.kind, ground.near, ground.drawnAt, liquid.level, [...sim.countryTaken, ...sim.countryWorks.map((w) => w.clear), ...small], r.fork('plain'));
  uGlass.value.set(...plain.glass);
  const columns = yield* buildColumns(heightAt, ground, r.fork('columns'), paint(PIPE, SET, { uLoose: { value: 0 } }));
  const scree = yield* buildScree(ground.near, ground.drawnAt, liquid.level, small, r.fork('scree'), rock), broken = yield* plain.make(land, holed, rock);
  for (const mesh of [...scree, ...broken]) mesh.name = 'loose';
  const lava = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), paint(LAVA, AT, { uFeet: { value: feet }, uDrift: { value: new THREE.Vector2(Math.cos(wind), Math.sin(wind)).multiplyScalar(2.2) } }));
  lava.position.y = liquid.level;
  const works = yield* buildWorks(sim.countryWorks, AIR(SPAN), uniforms), solid = [...ground.meshes, ...columns, ...scree, ...broken, works.still], all = [...solid, lava];
  keep(works.material);
  if (falls.length) all.push(new THREE.Mesh(buildFalls(falls, heightAt, liquid.level), paint(FALL, AT, {}, THREE.DoubleSide)));
  if (sim.ruins) all.push(new THREE.Mesh(propsGeometry(sim.ruins.pieces, groundColors(terrain.plan), {}), keep(new THREE.MeshLambertMaterial({ vertexColors: true }))));
  const foundry = sim.countryWorks.find((w) => w.moving)?.plan, stacks = (foundry?.stacks ?? []).map((s) => { const [x, y, z] = fromYard(foundry, [s.x, s.h, s.z]); return { x, y, z, r: s.r * foundry.size }; });
  for (const mesh of buildSmoke({ stacks, falls, cones: country.cones, works: foundry }, liquid.level, heightAt, wind, r.fork('smoke'), uniforms)) { keep(mesh.material); all.push(mesh); }
  let low = false, coarse = first < FINE;
  /** Low draws the same country of fewer triangles and plainer paint. */
  function* plainer(on) { low = on; yield* ground.draw(on); for (const m of made) if (m.isShaderMaterial) { if (on) m.defines.LOW = ''; else delete m.defines.LOW; m.needsUpdate = true; } if (!on && coarse) finer(); }
  /** High's own pictures of the sun, for a landing begun on Low. */
  function finer() { coarse = false; for (const picture of [near, wide]) { picture.size(FINE); gfx.bake((renderer) => picture.draw(renderer, solid))(); } }
  if (gfx.quality === 'low') yield* plainer(true);
  root.add(...all, ...works.meshes.slice(1));
  yield;
  forget.push(gfx.bake((renderer) => near.draw(renderer, solid)));
  yield;
  forget.push(gfx.bake((renderer) => wide.draw(renderer, solid)));
  yield;

  scene.fog = new THREE.Fog(new THREE.Color(0.16, 0.17, 0.21), 900, 9000); // for the ships
  const sun = new THREE.DirectionalLight(new THREE.Color(0.93, 1, 0.98), 2.8);
  sun.position.copy(sunWay).multiplyScalar(1000);
  root.add(sun, sun.target, new THREE.HemisphereLight(0xa9bfd6, 0xd0603a, 1.3));
  const life = createPlanetLife(sim, root, { ground: [], sun, clouds: ASH, stones: null, props: null, cut });
  const battle = Boolean(sim.groundFight?.places), fought = battle || Boolean(sim.objective), air = { uSunDir: { value: sunWay }, uZenith: { value: FAR.uZenith }, uHorizon: { value: FAR.uHorizon } };
  const sheet = fought ? keep(createCloudSheet(CLOUDS.lava.kind)) : null, war = fought ? keep(createFarWar(terrain, sheet.texture, air, { air: battle })) : null;
  if (fought) {
    forget.push(gfx.bake(sheet.bake));
    root.add(war.mesh);
    yield;
  }
  return {
    sky: sky.mesh, sun,
    /** What the smoke of two armies over it is drawn with (see surface.js); null where there is no war to smoke. */
    smoke: fought ? { sheet: sheet.texture, air } : null,
    update(time, camera, quality, dust = 0) { war?.update(time, 1 - dust); life.update(time, sim.player.flight, quality); uTime.value = time; works.update(sim.time); if (low !== (quality === 'low')) for (const _ of plainer(!low)); },
    dispose() {
      life.dispose();
      for (const f of forget) f();
      for (const o of made) o.dispose();
      for (const mesh of all) { mesh.geometry.dispose(); if (mesh.isInstancedMesh) mesh.dispose(); }
      for (const m of works.meshes.slice(1)) m.children[0].geometry.dispose();
      scene.fog = null;
    },
  };
}
