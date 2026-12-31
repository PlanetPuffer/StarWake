// Your base in the scene, on its own land (gen/baseplan.js): carved into the rock of a high plateau, as it stands in a state.
// It is a place, not a sector's view: one is made and kept, view after view (see view.js), and shown another state it redraws
// only what changed. Its shapes are in render/base/.
//
// A state is what the save says of the base, and how it is seen:
//   spots  { w3: { id: 'flak', level: 2, broken: true }, … }   by spot
//   lots   { l1: { id: 'homes', level: 1, broken, mending }, … }   by lot; `mending`: in scaffolding; the Garage's own is l10, `bay` its repair bay's level
//   vehicles  [{ id: 'tank', make: 'compact', level: 2, ready, hull, broken }, …]   the Garage's, in their line: `ready` those that stand so, `hull` what is left of a hurt one's; none unless given
//   walls  { 3: { level: 1, broken }, … }   by section; a missing one is a low bank
//   tower  { hurt }   burnt and in scaffolding
//   store  [{ id: 'flak', level: 1 }, …]   its defences that do not stand: the town grows by them too
//   ships  [{ ship: 'gunship', level: 2, look: 4, i: 1, berth: 0, broken, mending }, …]   its own ships that have a berth (gen/baseberths.js), `i` their place in the line, `look` what they are drawn by
//   feast  sectors the town still feasts for an attack won
//   port   { level, broken, mending }   the trade port on the cliff, or null
//   posts  { west: { level, broken, mending }, … }   the outposts, by side
//   sat    { level, broken }   the satellite over it, or none
//   shields  whether its domes are up
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { HOME } from '../gen/homesystem.js';
import { BASE_PLAN, DOME_REACH, LEVEL, OUTPOSTS, SPOTS, STANDS, STAND_X, STRIP, STRIP_DECK, bare } from '../gen/baseplan.js';
import { GARAGE } from '../gen/garageplan.js';
import { DEFENCE_PAINTS } from '../gen/palettes.js';
import { GROUND } from '../gen/shipkit/ground.js';
import { planShip } from '../gen/shipplan.js';
import { createTerrain } from '../gen/terrain.js';
import { drawFar, drawPiece, isPost, piecesOf } from './base/build.js';
import { createGroundPicture, groundShape } from './base/ground.js';
import { createLife } from './base/life.js';
import { garaged, parkedVehicle } from './base/garaged.js';
import { MOVING, createDriving } from './base/driving.js';
import { createStripLamps, gunsNear } from './base/outpost.js';
import { landings } from './base/traffic.js';
import { createPlants } from './base/plants.js';
import { createShade } from './base/shade.js';
import { createDaylight } from './base/daylight.js';
import { createHours } from './base/hours.js';
import { LAMPS, burn, createNoise, skinMaterial } from './base/skin.js';
import { createDome, createSmoke } from './base/smoke.js';
import { createSkySatellite } from './base/satellite.js';
import { createMist, createSky } from './base/sky.js';
import { atHome, berthsIn, createParked, parkedIn } from './base/parked.js';
import { buildShipMesh } from './ships.js';
import { inOneGo } from '../core/steps.js';
import { newBase, sceneOf } from '../sim/base.js';
import { sinkRim } from './base/parts.js';
import { buildSolids } from '../sim/basesolids.js';
import { createSurfaceWorld } from './surface.js';

/** The base as every pilot starts with it: the tower, the strip, a few houses and two flak guns by the strip. */
export const FREE_START = Object.freeze(sceneOf(newBase()));
/** Your ship on the strip, nose to the drop; and the still view of it, over its shoulder: the strip's end, the drop past it and the cloud below. */
export const ON_STRIP = Object.freeze({ position: Object.freeze([STAND_X, STANDS, STRIP.z]), yaw: -Math.PI / 2 });
export const STRIP_VIEW = Object.freeze({ eye: [262, STRIP_DECK + 14, STRIP.z + 6], look: [318, STRIP_DECK - 4, STRIP.z - 1], fov: 66 });

const PAINT = DEFENCE_PAINTS.base;

const BAND = 1.6e6;
const SINK = 120, LEAN = 0.3; // units and radians: how far the tower goes down and over as it falls
const HIDES = -1; // drawn before the land under it, which it hides
/** When a piece at the base is drawn: the nearest first, so what it hides costs nothing. */
const order = ({ geometry: { boundingSphere: { center, radius } } }, { position }) => HIDES - 1 / (1 + Math.max(0, position.distanceTo(center) - radius));

/** A soft round light, for the tower's heart and what still burns. */
function glowTexture() {
  const N = 64, data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const d = Math.min(1, Math.hypot((i % N) + 0.5 - N / 2, Math.floor(i / N) + 0.5 - N / 2) / (N / 2));
    data.set([255, 170, 130, 255 * 0.42 * (1 - d) ** 2.2], i * 4);
  }
  const map = new THREE.DataTexture(data, N, N);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

/**
 * The base, made for good, in steps (a generator, for the page to go on between them): `object` and `fog` for the view's scene,
 * `view` its still camera ({ eye, look, fov }). `show(state)` draws it as `state` has it, `showing(state)` the same in steps (the next
 * one, `finish()` or `rest()` runs what is left of them till all stands); what moves over it comes last: `showing(state)` once more goes on with that, as does each frame drawn;
 * `update(time, camera, quality)` each frame, in the light of `clock`'s `hour`; `solids()` makes, in steps, what a ship must keep clear of as it stands; `rest()`
 * frees all it holds on the GPU, to be drawn there again by the next `show`.
 */
export function* buildBase(gfx, clock) {
  const object = new THREE.Group(), air = { fog: null }, terrain = createTerrain(BASE_PLAN), shade = createShade();
  const passes = []; // what is drawn once on the GPU and looked up after: { map, material }
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  function draw(renderer, { map, material, mips }, from = 0, to = map.width) {
    map.scissorTest = to - from < map.width;
    map.scissor.set(from, 0, to - from, map.height);
    map.texture.generateMipmaps = mips && to >= map.width;
    quad.material = material;
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(map);
    renderer.render(quad, gfx.camera);
    renderer.setRenderTarget(was);
  }
  /** The same a strip of BAND pixels at a time, in steps: the sky alone is twelve million of them, too many for the GPU in one frame. */
  function* drawing(renderer, pass) {
    const { width, height } = pass.map, wide = Math.ceil(width / Math.ceil((width * height) / BAND));
    for (let from = 0; from < width; from += wide) {
      draw(renderer, pass, from, Math.min(width, from + wide));
      yield;
    }
  }
  /** `made` ({ map, fragment, uniforms }) drawn now, and again whenever it is lost. */
  function pass({ map, fragment, uniforms = {} }) {
    const p = { map, mips: map.texture.generateMipmaps, material: new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, fog: false, toneMapped: false, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 vAt;\n${fragment}` }) };
    passes.push(p);
    return p;
  }

  // The land, its sky, its cloud and its green: the same for every state.
  const sim = { terrain, seed: BASE_PLAN.seed, plan: { star: { color: HOME.star.color } }, stands: [], objective: null, player: { flight: { position: new THREE.Vector3(...STRIP_VIEW.eye) } } }; // the land in view from there is made at once
  const bakes = new Set(); // the surface's own pictures, drawn again after a rest
  const world = createSurfaceWorld(sim, object, air, (d) => { bakes.add(d); const forget = gfx.bake(d); return () => { bakes.delete(d); forget(); }; });
  yield;
  object.remove(world.sky); // (its colours still light its clouds)
  const noise = createNoise(), sky = createSky(gfx.renderer.capabilities.maxTextureSize), picture = createGroundPicture(shade.map), light = glowTexture();
  yield;
  const earth = groundShape();
  yield;
  const plants = createPlants(terrain);
  yield;
  pass(noise);
  pass(sky);
  const ground = pass(picture);
  const mist = createMist(terrain, noise.map.texture);
  object.add(sky.mesh, mist.group, plants.group);
  yield;
  const life = createLife(noise.map.texture);
  const garageCars = new THREE.Group(), strips = createStripLamps(), driving = createDriving(garageCars), satellite = createSkySatellite();
  let attack = null; // the one flown over it now (see react)
  object.add(life.object, strips.points, satellite.group);
  yield;

  // The light goes with the hour (base/hours.js), and the shadows (base/daylight.js).
  const hours = createHours(world.day), { foes } = hours.at(12), daylight = createDaylight(world.sun), smoke = { way: new THREE.Vector3(), tone: new THREE.Color() };
  let cast = false, lit = null; // whether what casts a shadow has changed; the hour as last painted
  let cloud = '#ffffff';
  /** All of it in the light of now, for the frame about to be drawn. */
  function relight() {
    const { hour } = clock, l = hours.at(hour);
    daylight.update(gfx.renderer, l, cast);
    cast = false;
    if (lit !== null && Math.abs(hour - lit) < 0.004) return; // under a tenth of a degree: nothing to see
    lit = hour;
    world.paint(l);
    sky.paint(l);
    mist.paint(l);
    LAMPS.value = l.lamps;
    smoke.way.copy(l.way);
    smoke.tone.copy(l.smoke);
    cloud = `#${l.cloud.getHexString()}`;
  }

  const pieces = new Map(); // by name: { key, site, points, meshes }: what it was drawn from, what else it asks for (build.js), its triangles, and them drawn
  const works = new THREE.Group(), own = new THREE.Group(), top = new THREE.Mesh(earth, skinMaterial(noise.map.texture, picture.map.texture));
  top.receiveShadow = true;
  object.add(works, own, garageCars, top);
  const skin = skinMaterial(noise.map.texture);
  let lined = null; // the Garage's vehicles as last drawn (garaged.js), for whether they have changed
  let parked = null, stood = null, shown = null, awake = false, rested = false, painting = false, heartLight = null, burnt = null; // burnt: where fire has been, as last drawn

  let kept = null, bared = false, flown = false; // kept: where shuttles come down. bared: nothing moves, as on Low, and the lift and the waterfall's spout are gone but for a fight, where they are solid; `flown` over, it stays as it began, so that what is seen is what is solid
  /** Whether piece `name` is there: the lift and the spout, and the port's cranes, which swing where things move (life.js). */
  const isUp = (name) => (name === 'cliff' ? !bared || Boolean(shown?.fight) : name === 'cranes' ? bared || (Boolean(shown?.fight) && !life.back) : true);
  const HUNG = ['port', 'cranes']; // what reaches down the cliff, under the plateau's own grid (basesolids.js)
  const upNow = (hung) => [...pieces].flatMap(([name, p]) => (isUp(name) && !isPost(name) && HUNG.includes(name) === hung ? [p.points] : []));
  const postOf = (name) => OUTPOSTS.find(({ id }) => name === `post${id}`);

  const clear = (o) => o.traverse((m) => { if (m.userData.dispose) m.userData.dispose(); m.geometry?.dispose(); m.material?.dispose(); });
  const halo = (at, R) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: light, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.position.set(...at); s.scale.setScalar(R * 5.4); return s; };

  /** The shade on an outpost's own ground: it lies far off the map of the plateau. */
  const postShade = (name, points) => { const { x, z } = postOf(name), own = createShade([x, z], 99, 176); own.add(points); return own.open; };
  function* build(state) {
    const parts = Object.entries(piecesOf(state)), changed = [];
    for (const m of pieces.get('tower')?.meshes ?? []) { m.position.y = 0; m.rotation.set(0, 0, 0); } // up again after a fall (see topple)
    for (const [name, part] of parts) {
      const key = JSON.stringify(part), had = pieces.get(name);
      if (had?.key === key) continue;
      const site = drawPiece(name, part, bare);
      site.s.join(site.vines);
      site.s.join(site.glow);
      changed.push([name, site.s, had?.meshes ?? []]);
      pieces.set(name, { key, site: { ...site, s: null, glow: null, vines: null }, points: Float32Array.from(site.s.pos), meshes: [], near: site.s.pos.length / 3 }); // (near: its corners but what is drawn from far off alone)
      drawFar(name, part, site.s);
      if (isPost(name)) pieces.get(name).solid = Float32Array.from(site.s.pos); // (its guns are solid too)
      sinkRim(site);
      yield;
    }
    for (const [name, { meshes }] of pieces) if (!parts.some(([n]) => n === name)) { // what is there no more
      for (const m of meshes) { object.remove(m); m.geometry.dispose(); }
      pieces.delete(name);
    }
    // What stands there now, seen from above: the shade it throws on its own walls, and on the ground.
    shade.clear();
    for (const { points } of pieces.values()) shade.add(points);
    yield;
    const sites = [...pieces.values()].map((p) => p.site), all = (what) => sites.flatMap((s) => s[what]);
    for (const [name, soup, old] of changed) {
      const p = pieces.get(name), made = [], soups = name === 'town' || name === 'yard' || name === 'fill' ? soup.quarters() : [soup]; // round the tower, only the side you face is drawn
      for (const part of soups) {
        if (part.pos.length === 0) continue;
        const m = new THREE.Mesh(yield* part.finishing(0.5, isPost(name) ? postShade(name, p.points) : shade.open), skin);
        m.castShadow = m.receiveShadow = !isPost(name); // (an outpost lies out of the shadows' picture)
        m.geometry.computeBoundingSphere();
        m.name = name;
        made.push(m);
        yield;
      }
      for (const m of old) { object.remove(m); m.geometry.dispose(); } // the old goes as the new comes: a fight draws between two steps
      if (made.length) object.add(...made);
      p.meshes = made;
    }
    const burns = all('burns'), sooty = JSON.stringify(burns);
    for (const [name, p] of pieces) if (sooty !== burnt || changed.some(([n]) => n === name)) for (const m of p.meshes) burn(m.geometry, burns);
    if (sooty !== burnt) burn(earth, burns);
    burnt = sooty;
    yield;
    if (!kept || !state.fight) kept = landings(state, shade.top); // (none fly in a fight: where they came down is left as it was)
    yield;
    plants.terraces(shade.top, kept);
    plants.round(state.posts, Boolean(state.lots[GARAGE.id]));
    picture.heights.needsUpdate = true;
    yield;
    life.show(state, all('lamps'), shade.top);
    strips.show(state.posts);
    yield* satellite.showing(state.sat ?? null, Boolean(state.fight));
    yield;
    // What stands on it that is the game's own: defences, smoke, light and domes; and the ships at their berths.
    clear(works);
    works.clear();
    const { heart } = pieces.get('tower').site;
    heartLight = halo(heart.at, heart.R);
    works.add(heartLight);
    for (const [x, y, z, R] of all('fires')) works.add(halo([x, y, z], R));
    const columns = all('smoke');
    if (columns.length) works.add(createSmoke(columns, smoke, noise.map.texture));
    if (!state.fight) for (const { id, x, y, z, yaw, post } of all('guns')) { // (in a fight they are ships of the sim's)
      const plan = planShip(createRng(3), id), gun = buildShipMesh(plan, { ...PAINT }, { ground: true });
      gun.position.set(x, y + (GROUND[id].foot * plan.radius) / GROUND[id].reach, z);
      gun.rotation.y = yaw + Math.PI;
      gun.userData.post = OUTPOSTS.find((o) => o.id === post);
      works.add(gun);
      yield;
    }
    // The Garage's vehicles, drawn anew only as they change: the old are there, on their way or not, till the new stand in for them.
    const inside = garaged(state), line = JSON.stringify([inside, state.vehicles?.map((v) => v.ready)]), stay = (line === lined && !driving.stale) || Boolean(driving.busy && state.fight && state.lots[GARAGE.id]?.broken), made = [];
    if (!stay) for (const v of inside) { made[v.i] = parkedVehicle(v); yield; }
    if (!stay) { clear(garageCars); garageCars.clear(); for (const { ship } of made.filter(Boolean)) garageCars.add(ship); lined = line; } // (one that broke with some of them out: they stay as they are, driving.js)
    driving.stand(state, stay ? null : made, Object.entries(MOVING).flatMap(([name, by]) => (pieces.get(name)?.meshes ?? []).map((mesh) => ({ by, mesh }))));
    const berths = JSON.stringify(parkedIn(state)), here = state.fight && stood ? stood : atHome(state); // (those that fly are not drawn at their berths too)
    if (berths !== parked?.of) {
      const made = yield* createParked(state);
      clear(own);
      own.clear();
      parked = { ...made, of: berths };
      parked.only(here);
      if (parked.meshes.length) own.add(...parked.meshes);
      yield;
    } else parked.only(here);
    if (state.shields) for (const { id, x, z } of SPOTS) if (state.spots[id]?.id === 'generator' && !state.spots[id].broken) works.add(createDome([x, LEVEL, z], DOME_REACH));
  }

  const again = gfx.bake((renderer) => { // the canvas's context lost and back
    if (!awake && !painting) return;
    for (const p of passes) draw(renderer, p);
    renderer.shadowMap.needsUpdate = true;
  });

  let under = null; // the last `showing`, which may not have been run to its end: { steps, state, stands: whether all stands there and only what moves over it is still to be laid }
  /** What is under way, finished now. What moves is laid as frames go by (life.js). */
  const finish = () => { while (under && !under.stands) if (under.steps.next().done) under = null; };
  function* stand(state, me) {
    const { renderer } = gfx, fresh = JSON.stringify(state) !== JSON.stringify(shown) || driving.stale;
    if (fresh) yield* build(state);
    if (rested) for (const d of bakes) { d(renderer); yield; }
    if (!awake) {
      painting = true;
      for (const p of passes) yield* drawing(renderer, p);
      painting = false;
    }
    else if (fresh) draw(renderer, ground);
    if (fresh || !awake) cast = true;
    awake = true;
    rested = false;
    shown = state;
    me.stands = true;
    yield;
    yield* life.laying(gfx.quality);
  }

  return {
    object, view: STRIP_VIEW, // another of its views may be set here (base/showing.js)
    get fog() { return air.fog; },
    get state() { return shown; },
    /** Whether it is drawn, or at rest. */
    get awake() { return awake; },
    /** Whether all the land in reach of the camera last given to `update` is there: it is made a little each frame. */
    get whole() { return world.whole; },
    /** All the land in reach of a camera at `eye` made at once, for a view drawn once and left. */
    settle(eye) { world.settle(eye[0], eye[2]); },
    /** The same in steps. */
    settling: (eye) => world.settling(eye[0], eye[2]),
    /** The tower `down` of its fall, 0 to 1: it leans, sinks into its own dust and its heart goes out. */
    topple(down) {
      const at = down * down;
      for (const m of pieces.get('tower').meshes) {
        m.position.y = -SINK * at;
        m.rotation.set(LEAN * at, 0, LEAN * 0.7 * at);
      }
      heartLight.visible = down < 0.15;
      cast = true;
    },
    /** Of its own ships only those stand there that `stands` says, by their place in the line, till it is shown anew. */
    standing(stands) {
      parked.only(stood = stands);
      cast = true;
    },
    show(state) { this.showing(state); finish(); },
    showing(state) {
      flown = false;
      if (under?.stands && under.state === state && !driving.stale) return under.steps;
      finish();
      under?.steps.return(); // what it was still laying is out of date
      under = { state, stands: false };
      under.steps = stand(state, under);
      return under.steps;
    },
    finish,
    solids() {
      finish(); // what is solid is what was bought, though it was still being stood
      bared = gfx.quality === 'low';
      flown = true;
      return buildSolids(terrain, upNow(false), [...pieces.values()].flatMap(({ site }) => site.guns.filter((g) => !g.post).map(({ x, y, z }) => [x, y, z, 5])).concat(berthsIn(shown).map(({ berth: { at: [x, y, z] } }) => [x, y - 1, z, 4])), upNow(true),
        [...pieces].flatMap(([name, { solid }]) => (isPost(name) && solid.length ? [{ x: postOf(name).x, z: postOf(name).z, points: solid }] : [])));
    },
    update(time, camera, quality) {
      sky.mesh.position.copy(camera.position);
      for (const { meshes } of pieces.values()) for (const m of meshes) m.renderOrder = order(m, camera);
      if (!flown) bared = quality === 'low';
      for (const name of ['cliff', 'cranes']) for (const m of pieces.get(name)?.meshes ?? []) if (m.visible !== isUp(name)) { m.visible = !m.visible; cast = true; }
      for (const [name, { meshes, near }] of pieces) if (isPost(name)) for (const m of meshes) m.geometry.setDrawRange(0, gunsNear(postOf(name), camera.position) ? near : Infinity);
      for (const m of works.children) if (m.userData.post) m.visible = gunsNear(m.userData.post, camera.position);
      top.renderOrder = HIDES;
      if (driving.step(time)) cast = true;
      plants.update(camera.position, quality);
      relight();
      satellite.update(camera.position);
      world.update(time, camera, quality);
      life.update(time, camera, bared ? 'low' : quality, LAMPS.value, air.fog, gfx.renderer.domElement.height);
      strips.update(time, attack, LAMPS.value, gfx.renderer.domElement.height);
    },
    /** The attack on it that is flown now (sim/basefight.js), or null: the city takes it as base/mood.js says; `hear` what that sounds like. */
    react(fight) { if (attack && fight !== attack && driving.halt()) cast = true; if (fight?.garage && driving.fight(fight.garage)) cast = true; life.react(attack = fight); satellite.fight(fight?.sat ?? null); }, hear(siren, rocket, garage) { life.hear(siren, rocket); driving.hear(garage); },
    /** Your satellite in its sky (base/satellite.js). */
    satellite,
    /** The Garage's vehicles go out against the side `side` (gen/baseplan.js LANDINGS), and home as a fight has left them; and the dust they raise, by effects.js dustUp (base/driving.js). */
    rollOut: (side) => driving.out(side), rollHome: (vehicles) => driving.home(vehicles), raise(puff) { driving.raise(puff, smoke.tone); },
    /** How an enemy is drawn to stand out in this light as at noon: { dark, pale } (see playership.js setNight). */
    foes,
    /** How smoke is lit now, `{ way, tone }`, and the tint of the clouds you fly into, in CSS: white by day. Both follow the hour. */
    smoke,
    get cloud() { return cloud; },
    rest() {
      finish();
      under = null;
      if (!awake) return;
      driving.halt();
      awake = false;
      rested = true;
      world.rest();
      object.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); if (o.isInstancedMesh) o.dispose(); });
      for (const { map } of passes) map.dispose();
      for (const t of [picture.heights, picture.edge, light]) t.dispose();
      daylight.rest();
      life.rest();
    },
    dispose() {
      this.rest();
      again();
      world.dispose();
      for (const { material } of passes) material.dispose();
      quad.geometry.dispose();
    },
  };
}
