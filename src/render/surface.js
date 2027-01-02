// A planet's surface in the scene: the terrain in chunks streamed around the camera, coloured by height and slope
// and detailed per pixel (see grounddetail.js), the props standing on it (see props.js) drawn with each chunk, any
// ruins, the liquid over its lows, a sky dome with the sun and the thin high cloud in it (and a desert's dust, once you
// are in it), fog in the horizon's colour, the clouds (see skyclouds.js) and the war further off (farwar.js).
import * as THREE from 'three';
import { SURFACE, smooth } from '../gen/terrain.js';
import { groundDetail } from './grounddetail.js';
import { PROP_CHUNK, PROP_REACH, createProps } from '../gen/props.js';
import { OVERGROWN, propsGeometry } from './props.js';
import { buildingsGeometry, setLook, withWindows } from './buildings.js';
import { LOOKS, cityLook } from './palettes.js';
import { BUILDING_SHAPES } from '../gen/formations.js';
import { warEarth } from './warland.js';
import { createWater } from './water.js';
import { createCityLife } from './citylife.js';
import { planLife } from './citylayout.js';
import { FIXED_DT } from '../platform/loop.js';
import { createCityLiners } from './cityliners.js';
import { filmed, radialFog } from './fog.js';
import { createCloudSheet, createHighCloud } from './skybake.js';
import { CLOUDS, SKY_GLSL, cloudTones, createSkyClouds } from './skyclouds.js';
import { createFarWar } from './farwar.js';
import { roadCutting } from './convoy.js';
import { NOISE_GLSL } from './glsl.js';
import { RELIEF, bakeRelief } from './relief.js';
import { createGroundShade, openSky } from './groundshade.js';
import { AT_FIRST, createLitter } from './litter.js';
import { createPlanetLife } from './planetlife/index.js';
import { drawnGround } from './planetlife/land.js';
import { planWoods } from '../gen/woods.js';
import { createMist } from './forest/mist.js';
import { createNeedles } from './forest/needles.js';
import { createWood } from './forest/wood.js';
import { SPOT_CLEAR } from '../sim/world.js';
import { inOneGo } from '../core/steps.js';

const CHUNK = PROP_CHUNK; // a chunk's side, in units (the props are scattered in the same chunks)…
const CELLS = 32;        // …in this many cells a side
const VIEW = SURFACE.fog[1] + PROP_REACH; // chunks are kept within this of the camera: all it draws short of the fog's end…
const DROP = VIEW + CHUNK; // …and dropped beyond this
const BUILDS = 2;        // chunks built per frame at most, nearest first
const SKY_RADIUS = 6000;
const IN_CLOUD = [40, 620]; // the fog's near and far in the middle of a cloud: a ship two hundred off still shows
const SKY_LIGHT = 0.6; // the sky and fog are drawn at this share of their colours, so a bright haze stays under the bloom

// Per biome where it differs from SURFACE.fog: the alien world's thinner haze lets its stalk groves show at distance, though it
// closes where every biome's does, where the chunks end (VIEW). From the base's height the valley shows far: its closes a little
// past them, all but shut where they end.
const FOG_NEAR = { alien: 800, forest: 620, base: 700 }, FOG_FAR = { base: 2150 };
/** The surface fog's [near, far] for `biome`. */
export const surfaceFog = (biome) => [FOG_NEAR[biome] ?? SURFACE.fog[0], FOG_FAR[biome] ?? SURFACE.fog[1]];

// Per biome, the heights (above the mean ground) over which the ground turns from its low colour to its high one.
const BANDS = { rocky: [-80, 220], ice: [-40, 40], desert: [-20, 120], lava: [-10, 50], ocean: [0, 40], base: [0, 40], city: [-20, 30], alien: [-34, 66], forest: [-25, 135], gas: [-30, 10] }; // (a gas giant's cloud, in the encounters show alone)
const LAVA = 0xff5a1a;
const WOODED = [145, 183]; // over the mean ground, where a wood's floor gives way to open heights

/** The air inside a wall of dust (see storm.js): the fog's and the sky's colour at the horizon, and the sky's overhead. */
export const DUST = new THREE.Color(0.3, 0.175, 0.085);
const DUST_OVERHEAD = new THREE.Color(0.32, 0.19, 0.095);

/** The way to the sun of a surface planned as `plan`. */
export const sunDirection = (plan) => new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - plan.sunElevation, plan.sunAzimuth);

/** A chunk's key: chunk (i, j) covers [i, i + 1) × [j, j + 1) chunk sides. */
export const chunkKey = (i, j) => `${i},${j}`;

/** The chunks whose centres lie within `radius` of (x, z), nearest first: `[i, j]` each. */
export function chunksAround(x, z, radius, size) {
  const out = [];
  const reach = Math.ceil(radius / size) + 1, ci = Math.floor(x / size), cj = Math.floor(z / size);
  for (let i = ci - reach; i <= ci + reach; i++) {
    for (let j = cj - reach; j <= cj + reach; j++) {
      const d = Math.hypot((i + 0.5) * size - x, (j + 0.5) * size - z);
      if (d <= radius) out.push([i, j, d]);
    }
  }
  return out.sort((a, b) => a[2] - b[2]).map(([i, j]) => [i, j]);
}

const TORN = 64; // …and a chunk a battlefield's strip lies in (gen/battlefield.js) in this many, the points it is worked out at: a trench shows in them
/** How many cells a side chunk (i, j) has. */
const cellsOf = (terrain, i, j) => (terrain.field?.torn((i + 0.5) * CHUNK, (j + 0.5) * CHUNK, CHUNK * 0.75) ? TORN : CELLS);
/** Along each side of a finer chunk (i, j) that meets a coarser one its heights `h` (`g` a row, a cell of border) are what the other's straight edge has there, so no gap shows. */
function meetCoarser(terrain, i, j, h, g, cells) {
  if (cells === CELLS) return;
  const n = cells / CELLS, side = (di, dj, at) => {
    if (cellsOf(terrain, i + di, j + dj) === cells) return;
    for (let k = 0; k < cells; k += n) for (let m = 1; m < n; m++) h[at(k + m)] = h[at(k)] + ((h[at(k + n)] - h[at(k)]) * m) / n;
  };
  side(-1, 0, (k) => (k + 1) * g + 1);
  side(1, 0, (k) => (k + 1) * g + cells + 1);
  side(0, -1, (k) => g + k + 1);
  side(0, 1, (k) => (cells + 1) * g + k + 1);
}
/** What a battle has made of the ground's colour: turned earth, ruts, and black where shells fell, each a share of its steep ground's tone. `tear` lays it on `c` and says how much of the ground there is torn, 0 to 1. */
const EARTH = Object.freeze({ churned: [0.62, 0.5], turned: 0.72, worn: 0.34, black: 0.09 });
/** …and on the kinds of planet whose torn ground has colours of its own (warland.js `warEarth`): those laid on `c`. A pit gone through lava's crust is not `torn` at its bottom: there it glows (grounddetail.js). */
function tearInto(c, earth, soil) {
  _earth.copy(earth.low).lerp(earth.high, soil.grime).lerp(earth.turned, soil.turned * 0.7).lerp(earth.worn, soil.worn * 0.6).lerp(earth.black, soil.black * 0.92);
  const through = earth.molten ? soil.deep : 0;
  if (through > 0) _earth.lerp(earth.molten, 0.7 * through);
  c.lerp(_earth, soil.own);
  return soil.own * (1 - through);
}
const _soil = { own: 0, black: 0, turned: 0, worn: 0, deep: 0, grime: 0 }, _earth = new THREE.Color();
function tear(c, { steep, war }, x, z, field) {
  const earth = field.soil(x, z, _soil);
  if (earth.own <= 0) return 0;
  if (war) return tearInto(c, war, earth);
  _earth.copy(steep).multiplyScalar(EARTH.churned[0] - EARTH.churned[1] * earth.grime).lerp(c, 0.25 * (1 - earth.grime));
  const to = (share, k) => { _earth.r += (steep.r * share - _earth.r) * k; _earth.g += (steep.g * share - _earth.g) * k; _earth.b += (steep.b * share - _earth.b) * k; };
  to(EARTH.turned, earth.turned * 0.55);
  to(EARTH.worn, earth.worn * 0.7);
  to(EARTH.black, earth.black * 0.92);
  c.lerp(_earth, earth.own * Math.min(1, 0.74 + 0.26 * earth.grime + earth.black + 0.5 * earth.turned + 0.5 * earth.worn));
  return earth.own;
}

/** One chunk's geometry: heights on a grid with a cell of border, so normals match across chunk edges, cut away under a road by `cut` (see roadCutting in convoy.js). */
function buildChunk(terrain, i, j, colors, cut = null, woods = null) {
  const cells = cellsOf(terrain, i, j), n = cells + 1, step = CHUNK / cells, x0 = i * CHUNK, z0 = j * CHUNK;
  const g = cells + 3, { corner } = drawnGround(terrain);
  const h = new Float32Array(g * g), height = cells === CELLS ? (x, z) => corner(x / step, z / step) : terrain.heightAt; // (a finer chunk's points lie between the corners all others share)
  for (let b = 0; b < g; b++) {
    for (let a = 0; a < g; a++) {
      const x = x0 + (a - 1) * step, z = z0 + (b - 1) * step, y = height(x, z);
      h[b * g + a] = cut ? cut(x, z, y) : y;
    }
  }
  meetCoarser(terrain, i, j, h, g, cells);
  const pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), tones = terrain.field ? 4 : 3, col = new Float32Array(n * n * tones); // (round a battle the fourth is how whole the ground is: relief.js blows no sand over torn earth)
  const [lo, hi] = BANDS[terrain.plan.biome];
  const lava = terrain.plan.liquid?.kind === 'lava' ? terrain.plan.liquid.level : null;
  const c = new THREE.Color();
  for (let b = 0; b < n; b++) {
    for (let a = 0; a < n; a++) {
      const k = (b * n + a) * 3, at = (b + 1) * g + (a + 1);
      const y = h[at];
      pos[k] = x0 + a * step; pos[k + 1] = y; pos[k + 2] = z0 + b * step;
      let nx = h[at - 1] - h[at + 1], ny = 2 * step, nz = h[at - g] - h[at + g];
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
      c.copy(colors.low).lerp(colors.high, smooth(lo, hi, y - terrain.mean));
      c.lerp(colors.steep, smooth(0.2, 0.5, 1 - ny));
      const m = (b * n + a) * tones;
      if (terrain.field) col[m + 3] = 1 - tear(c, colors, pos[k], pos[k + 2], terrain.field);
      if (lava !== null) c.lerp(colors.glow, smooth(lava + 8, lava, y)); // the ground glows where the lava meets it
      if (woods) { // needles and moss under the trees, and its glades in flower
        const level = smooth(0.34, 0.2, 1 - ny) * smooth(WOODED[1], WOODED[0], y - terrain.mean);
        if (level > 0) { const thick = woods.thick(pos[k], pos[k + 2]); c.lerp(colors.floor, 0.72 * level * thick).lerp(colors.glade, 0.6 * level * woods.glade(pos[k], pos[k + 2], thick)); }
      }
      col[m] = c.r; col[m + 1] = c.g; col[m + 2] = c.b;
    }
  }
  const index = new Uint16Array(cells * cells * 6);
  let q = 0;
  for (let b = 0; b < cells; b++) {
    for (let a = 0; a < cells; a++) {
      const v = b * n + a;
      index[q++] = v; index[q++] = v + n; index[q++] = v + 1;
      index[q++] = v + 1; index[q++] = v + n; index[q++] = v + n + 1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, tones));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeBoundingSphere();
  return geo;
}

/** The ground's colours on a surface planned as `plan` (the terrain's): low, high and steep, and lava's glow. */
function groundColors(plan) {
  return {
    low: new THREE.Color(plan.ground[0]), high: new THREE.Color(plan.ground[1]), steep: new THREE.Color(plan.ground[2]),
    glow: new THREE.Color(0xff6a20), floor: new THREE.Color(0x2c3a1c), glade: new THREE.Color(0xb09a4c), war: warEarth(plan),
  };
}

/**
 * A patch of `terrain`'s ground round (x, z): the geometries of every chunk that reaches within `radius` of it, built
 * and coloured as the surface builds its own (the encounters show stands a ground target on one).
 */
export function groundPatch(terrain, x, z, radius) {
  const colors = groundColors(terrain.plan);
  const out = [];
  const lo = (v) => Math.floor((v - radius) / CHUNK), hi = (v) => Math.floor((v + radius) / CHUNK);
  for (let i = lo(x); i <= hi(x); i++) {
    for (let j = lo(z); j <= hi(z); j++) {
      const nx = Math.max(i * CHUNK, Math.min(x, (i + 1) * CHUNK)), nz = Math.max(j * CHUNK, Math.min(z, (j + 1) * CHUNK));
      if (Math.hypot(nx - x, nz - z) < radius) out.push(buildChunk(terrain, i, j, colors));
    }
  }
  return out;
}

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uSun, uSunDir, uHighTone;
  uniform float uDust, uTime, uHigh;
  uniform sampler2D uHighMap;
  uniform vec2 uWind;
  varying vec3 vDir;
  ${NOISE_GLSL}
  ${SKY_GLSL}
  void main() {
    vec3 d = normalize(vDir);
    vec3 c = skyAt(d);
    float s = max(dot(d, uSunDir), 0.0);
    c = mix(c, uHighTone * (0.85 + 0.4 * pow(s, 8.0)), texture2D(uHighMap, d.xz / (1.0 + max(d.y, 0.0)) * 0.5 + 0.5).r * uHigh * step(0.0, d.y));
    c += uSun * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.12) * (1.0 - 0.75 * uDust);
    if (uDust > 0.0) { // bands of dust streaming overhead
      vec3 w = vec3(dot(d.xz, uWind), d.y * 3.2, dot(d.xz, vec2(-uWind.y, uWind.x)));
      float n = snoise(w * 1.6 - vec3(uTime * 0.8, 0.0, 0.0)) * 0.6 + snoise(w * 4.1 - vec3(uTime * 1.7, uTime * 0.1, 0.0)) * 0.4;
      c *= 1.0 + uDust * 0.3 * n * smoothstep(0.22, 0.6, d.y);
    }
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/**
 * The surface world of `sim` (whose `terrain` is set) under `root`: `update(time, camera, quality, dust)` each frame sets
 * the ground's detail for the quality, streams the chunks, moves the sky, liquid and clouds with the camera and turns
 * the sky to dust by `dust`, how deep in a wall of it the camera is (0 to 1, see storm.js);
 * `dispose()` frees what it built. A city wears a palette (see palettes.js): `look` is the one it wears (null
 * elsewhere), its sky over the plan's in this view alone, and `nextLook()` (a debug key) redraws it in the next. A city
 * also has its life (see citylife.js): traffic, lights, searchlights and steam. Its clouds are drawn once on the GPU by
 * `bake` (gfx.bake, see renderer.js). `sky` and `sun` are its dome and its sunlight, for a world that draws the one itself
 * or has the other cast shadows (see base.js).
 */
export const createSurfaceWorld = (sim, root, scene, bake) => inOneGo(buildSurfaceWorld(sim, root, scene, bake));

/** createSurfaceWorld in steps, for where frames are drawn meanwhile: a generator that returns the world. */
export function* buildSurfaceWorld(sim, root, scene, bake) {
  const { terrain } = sim;
  const { plan } = terrain;
  const colors = groundColors(plan);
  let worn = plan.biome === 'city' ? cityLook(sim.seed) : null, look = worn === null ? null : LOOKS[worn];
  const skyOf = (of) => of?.sky ?? plan.sky; // the lights stay the plan's, so a target is lit the same in any palette
  const horizon = new THREE.Color(skyOf(look).horizon).multiplyScalar(SKY_LIGHT), zenith = new THREE.Color(skyOf(look).zenith).multiplyScalar(SKY_LIGHT);
  const sunColor = new THREE.Color(sim.plan.star.color).lerp(new THREE.Color(0xffffff), 0.5); // the air pales the star's colour
  const sunDir = sunDirection(plan);

  const [fogNear, fogFar] = surfaceFog(plan.biome);
  scene.fog = new THREE.Fog(horizon, fogNear, fogFar);

  const sheet = createCloudSheet(CLOUDS[plan.biome].kind), highCloud = createHighCloud();
  const forget = [bake(sheet.bake), bake(highCloud.bake), ...(plan.land ? [] : [bake((renderer) => bakeRelief(renderer))])]; // a land planned by hand has its own ground (base.js)
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(SKY_RADIUS, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uZenith: { value: zenith.clone() }, uHorizon: { value: horizon.clone() }, uSun: { value: sunColor }, uSunDir: { value: sunDir },
        uDust: { value: 0 }, uTime: { value: 0 }, uWind: { value: new THREE.Vector2(Math.cos(plan.wind), Math.sin(plan.wind)) },
        uHighMap: { value: highCloud.texture }, uHigh: { value: 0 }, uHighTone: { value: new THREE.Color() },
      },
      vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT,
    }),
  );
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  root.add(sky);

  const sun = new THREE.DirectionalLight(sunColor, 1.7);
  sun.position.copy(sunDir).multiplyScalar(1000);
  root.add(sun, sun.target);
  const open = new THREE.HemisphereLight(new THREE.Color(plan.sky.zenith).lerp(new THREE.Color(0xffffff), 0.4), colors.low.clone().multiplyScalar(0.5), 0.75), all = new THREE.AmbientLight(0xffffff, 0.1);
  root.add(open, all);

  const detail = groundDetail(radialFog(new THREE.MeshLambertMaterial({ vertexColors: true })), terrain, sim.landmark, sim.landing?.fires);
  const ground = detail.material;
  const buildingMaterial = withWindows(radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })), look ?? undefined);
  const props = plan.land ? null : createProps(terrain, sim.seed, sim.clearings, sim.rails ?? undefined); // a land planned by hand has nothing strewn on it
  // A ruins overlay's cluster (see gen/ruins.js): one mesh of prop shapes, drawn as the sim meets it, overgrown where the ground lives.
  const ruins = sim.ruins ? new THREE.Mesh(propsGeometry(sim.ruins.pieces, colors, { overgrown: OVERGROWN[terrain.plan.biome] }), ground) : null;
  if (ruins) root.add(ruins);
  // A city's districts' stands (see gen/districts.js): one mesh of building shapes under their targets, as the sim meets them.
  const standsOf = () => buildingsGeometry(sim.stands, { look, detail: false }); // no detail nor light on a stand: its target's beacon is the only one
  const stands = sim.stands?.length ? new THREE.Mesh(standsOf(), buildingMaterial) : null;
  if (stands) root.add(stands);
  yield;
  if (look) { void sim.traffic.plan; yield; } // (the flights are laid when first asked for)
  const layout = look ? planLife(sim) : null;
  yield;
  let life = look ? createCityLife(sim, look, layout) : null;
  yield;
  const liners = life ? createCityLiners(sim, sun) : null;
  if (life) root.add(life.object, liners.object);
  detail.setDusk(look?.dusk ?? 0); // a city's street lamps light the road at dusk
  yield;
  const cut = sim.convoy ? roadCutting(sim.convoy.plan, terrain) : null;
  /** A small prop (nothing hits one) on the ground as `cut` draws it. */
  const onDrawn = (p) => {
    if (p.big) return p;
    const y = terrain.heightAt(p.x, p.z);
    return { ...p, y: p.y + cut(p.x, p.z, y) - y };
  };
  // A forest world's trees and the mist in its valleys (see forest/).
  const forest = plan.biome === 'forest', woods = forest ? planWoods(terrain, sim.seed, { open: sim.clearings, cut, ground: drawnGround(terrain).at }) : null;
  yield;
  // Off the small clearings: a vent's, a buried creature's, a road's, where a craft lands. A site's wide one is kept off by its pads.
  const litter = plan.land ? null : createLitter(terrain, sim.seed, sim.clearings.filter((c) => c.r <= SPOT_CLEAR), cut, woods?.glade);
  if (litter) root.add(litter.group);
  yield;
  const wood = woods && createWood(woods, plan.biome, plan.wind), lowMist = forest ? createMist(terrain, sunDir, sunColor, horizon) : null;
  const needles = wood && createNeedles(sunColor);
  if (wood) root.add(wood.mesh, needles.points);
  for (const material of lowMist ? [ground, wood.material, ...litter.group.children.map((m) => m.material)] : []) lowMist.wear(material);
  yield;
  // Its shadows (groundshade.js), on the wild grounds light enough to show them: a city's towers have their own way, and so has a land planned by hand.
  const mood = RELIEF[plan.biome]?.shade;
  const shade = mood ? createGroundShade(terrain, sunDir, { open: openSky(open.color.clone().multiplyScalar(open.intensity), sunColor.clone().multiplyScalar(sun.intensity), plan.sunElevation, mood[0]), lift: mood[1] }) : null;
  if (shade) {
    forget.push(bake((renderer) => shade.ready(renderer)));
    shade.wear(ground, ['vDetailPos', 'vDetailNormal']);
    for (const { material } of litter?.group.children ?? []) shade.wear(material);
    if (wood) shade.wear(wood.material);
    if (ruins) shade.cast(ruins);
  }
  yield;
  const chunks = new Map(); // key → the chunk's meshes: its ground, and its props when it has any; and `lift`, what takes its shadow away
  let wanted = [], thrown = null; // (`thrown`: when needles last flew, or could have)

  /** The chunks round the camera at (x, z) now, nearest first, and those gone past DROP freed. */
  function want(x, z) {
    wanted = chunksAround(x, z, VIEW, CHUNK);
    for (const [key, { meshes, lift }] of chunks) {
      const [i, j] = key.split(',').map(Number);
      if (Math.hypot((i + 0.5) * CHUNK - x, (j + 0.5) * CHUNK - z) > DROP) {
        lift?.();
        for (const mesh of meshes) {
          root.remove(mesh);
          mesh.geometry.dispose();
        }
        chunks.delete(key);
      }
    }
  }

  const lifting = (lifts) => () => { for (const l of lifts) l(); };
  function build(limit) {
    let built = 0;
    for (const [i, j] of wanted) {
      if (built >= limit) return;
      const key = chunkKey(i, j);
      if (chunks.has(key)) continue;
      const meshes = [new THREE.Mesh(buildChunk(terrain, i, j, colors, cut, woods), ground)];
      const strewn = props?.chunk(i, j) ?? [], all = cut ? strewn.map(onDrawn) : strewn;
      const drawn = propsGeometry(all.filter((p) => !BUILDING_SHAPES.has(p.shape)), colors);
      if (drawn) meshes.push(new THREE.Mesh(drawn, ground));
      const city = buildingsGeometry(all.filter((p) => BUILDING_SHAPES.has(p.shape)), look ? { look } : undefined);
      if (city) meshes.push(new THREE.Mesh(city, buildingMaterial));
      root.add(...meshes);
      chunks.set(key, { meshes, lift: shade && lifting(meshes.map((m) => shade.cast(m))) });
      built++;
    }
  }

  let liquid = null, water = null;
  if (plan.liquid) {
    if (plan.liquid.kind === 'water') water = createWater({ horizon, sunDir, sunColor, shade });
    const material = water ? water.material : radialFog(new THREE.MeshBasicMaterial({ color: LAVA }));
    liquid = new THREE.Mesh(new THREE.PlaneGeometry(DROP * 2.2, DROP * 2.2), material);
    liquid.rotation.x = -Math.PI / 2;
    liquid.position.y = plan.liquid.level;
    root.add(liquid);
  }

  const air = sky.material.uniforms;
  const clouds = createSkyClouds(terrain, sheet.texture, air);
  root.add(clouds.mesh);
  const war = sim.objective || sim.groundFight?.places ? createFarWar(terrain, sheet.texture, air, { air: Boolean(sim.groundFight?.places) }) : null; // over a planet with targets, or two armies
  if (war) root.add(war.mesh);
  if (water) liquid.renderOrder = -4; // see-through too, and under the war (-3), the clouds (-2) and all smoke (-1)
  const mist = new THREE.Color(), mistSeen = new THREE.Color(); // the air in a cloud, and as Low lays it on (see filmed)
  let hourly = null; // the clouds' tones where the day passes (see `paint`)
  /** The clouds in the colours of the sky as it is now. */
  function paintClouds() {
    const tones = hourly ?? cloudTones(plan.biome, { zenith, horizon }, look?.dusk);
    clouds.paint(tones);
    air.uHighTone.value.copy(tones.lit);
    // Never darker than the air outside: a cloud of smoke may hide the ground's targets, not blacken them.
    mist.copy(tones.lit).lerp(tones.shade, 0.5);
    for (const c of ['r', 'g', 'b']) mist[c] = Math.max(mist[c], horizon[c]);
    mistSeen.copy(filmed(mist));
    for (const c of ['r', 'g', 'b']) mistSeen[c] = Math.max(mistSeen[c], horizon[c]);
  }
  paintClouds();

  yield;
  // What lives and moves here (see planetlife/), on every planet but one laid out by hand.
  const wild = plan.land ? null : createPlanetLife(sim, root, { ground: [ground, buildingMaterial, ...(wood ? [wood.material] : []), ...(litter?.group.children.map((m) => m.material) ?? [])], sun, clouds: { lit: air.uHighTone.value, shade: mist }, stones: litter?.group.children[0] ?? null, props, cut, water, wood });

  yield;
  const start = sim.player.flight.position;
  want(start.x, start.z);
  litter?.update(start, AT_FIRST);
  yield;
  if (wood) yield* wild.settle(start.x, start.z); // (or the trees where people live would go before your eyes, as those are found)
  if (wood) while (wood.update(start, 0, 'high', { settled: wild.settled })) yield;
  yield;
  const whole = () => wanted.every(([i, j]) => chunks.has(chunkKey(i, j)));
  while (!whole()) { // the ground in view is there from the first frame
    build(1);
    yield;
  }

  return {
    sky, sun, shade,
    /** What smoke over it is drawn with: its sheet of clouds, and its sky's uniforms. */
    smoke: { sheet: sheet.texture, air },
    /** The colours of its air, open sky, sun and clouds as built, for the hours to start from (base/hours.js). */
    get day() { return { horizon: horizon.clone(), zenith: zenith.clone(), sky: open.color.clone(), key: sunColor.clone(), clouds: cloudTones(plan.biome, { zenith, horizon }) }; },
    /** In the light `l` of an hour ({ horizon, zenith, clouds, sun, key, up, sky, hemi, ambient }, see base/hours.js); how its sun shines on what stands there is the caller's (base/daylight.js). */
    paint(l) {
      hourly = l.clouds;
      horizon.copy(l.horizon);
      zenith.copy(l.zenith);
      sunDir.copy(l.sun);
      sunColor.copy(l.key).multiplyScalar(l.up);
      open.color.copy(l.sky);
      open.intensity = l.hemi;
      all.intensity = l.ambient;
      paintClouds();
    },
    get look() { return look; },
    /** Every chunk in reach of (x, z) made at once: for a still view from there, after the camera was elsewhere. */
    settle(x, z) {
      want(x, z);
      build(Infinity);
    },
    /** The same a chunk at a time: a generator. */
    *settling(x, z) {
      want(x, z);
      while (!this.whole) {
        build(1);
        yield;
      }
    },
    /** Whether every chunk in reach of the camera is built (`update` builds a few a frame). */
    get whole() { return whole(); },
    nextLook() {
      if (!look) return null;
      worn = (worn + 1) % LOOKS.length;
      look = LOOKS[worn];
      horizon.set(skyOf(look).horizon).multiplyScalar(SKY_LIGHT);
      zenith.set(skyOf(look).zenith).multiplyScalar(SKY_LIGHT);
      scene.fog.color.copy(horizon);
      setLook(buildingMaterial.userData.windows, look);
      paintClouds();
      detail.setDusk(look.dusk);
      root.remove(life.object);
      life.dispose();
      life = createCityLife(sim, look, life.layout);
      root.add(life.object);
      for (const { meshes } of chunks.values()) for (const mesh of meshes) { root.remove(mesh); mesh.geometry.dispose(); }
      chunks.clear();
      build(Infinity);
      if (stands) {
        stands.geometry.dispose();
        stands.geometry = standsOf();
      }
      return look;
    },
    update(time, camera, quality, dust = 0, alpha = 1) {
      detail.setQuality(quality);
      detail.setTime(time);
      detail.burn();
      water?.setQuality(quality);
      water?.setTime(time);
      buildingMaterial.userData.windows.uTime.value = time;
      if (life) {
        const seen = sim.time - (1 - alpha) * FIXED_DT; // as its ships are drawn, between two steps
        life.update(time, seen, quality);
        liners.update(time, seen);
      }
      wild?.update(time, sim.player.flight, quality);
      const p = camera.position;
      wood?.update(p, time, quality, wild);
      needles?.update(Math.min(0.1, Math.max(0, time - (thrown ?? time))), (thrown = time), sim.player.flight, wood.near);
      lowMist?.update(time);
      want(p.x, p.z);
      build(BUILDS);
      shade?.update(p, quality);
      if (litter) {
        litter.group.visible = quality !== 'low';
        if (litter.group.visible) litter.update(p, undefined, wild?.settled);
      }
      sky.position.copy(p);
      const deep = clouds.update(time, camera, quality, dust);
      war?.update(time, (1 - dust) * (1 - deep));
      air.uZenith.value.copy(zenith).lerp(DUST_OVERHEAD, dust).lerp(mist, 0.9 * deep);
      air.uHorizon.value.copy(horizon).lerp(DUST, dust).lerp(mist, 0.9 * deep);
      air.uHigh.value = CLOUDS[plan.biome].high * (1 - dust) * (1 - deep);
      if (dust === 0) { // else the fog is the dust's (see storm.js)
        const { fog } = scene;
        fog.near = fogNear + (IN_CLOUD[0] - fogNear) * deep;
        fog.far = fogFar * (IN_CLOUD[1] / fogFar) ** deep;
        fog.color.copy(horizon).lerp(quality === 'low' ? mistSeen : mist, 0.9 * deep);
      }
      air.uDust.value = dust;
      air.uTime.value = time;
      if (liquid) {
        liquid.position.x = Math.round(p.x / CHUNK) * CHUNK;
        liquid.position.z = Math.round(p.z / CHUNK) * CHUNK;
        if (!water) liquid.material.color.setHex(LAVA).multiplyScalar(0.85 + 0.15 * Math.sin(time * 1.3));
      }
    },
    /** Frees the pictures of its sky, to be drawn again (by what `bake` was given) before it is seen again: all it holds on the GPU but what its objects do. */
    rest() {
      sheet.dispose();
      highCloud.dispose();
    },
    dispose() {
      for (const { meshes } of chunks.values()) for (const mesh of meshes) mesh.geometry.dispose();
      chunks.clear();
      ruins?.geometry.dispose();
      stands?.geometry.dispose();
      life?.dispose();
      liners?.dispose();
      litter?.dispose();
      wood?.dispose();
      needles?.dispose();
      wild?.dispose();
      shade?.dispose();
      for (const f of forget) f();
      clouds.dispose();
      war?.dispose();
      this.rest();
      ground.dispose();
      buildingMaterial.dispose();
      scene.fog = null;
    },
  };
}
