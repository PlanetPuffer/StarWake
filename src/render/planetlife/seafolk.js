// The people of the sea: here and there a few houses on stilts over the shallows, joined by walks, with pale lamps that shine more as the light goes, and
// a boat or two sailing their round of the open water beside them. Never armed, never lit red. A place is made only where every house, every length of
// walk and all of a boat's round has water under it and nothing in its way; where that cannot be had there is none.
import * as THREE from 'three';
import { radialFog } from '../fog.js';
import { afloat, createHomes, createSlots } from './land.js';
import { CROWD_GLSL, crowd, living, slowNoise } from './living.js';
import { HOUSE, boat, house, walk } from './seabodies.js';

/** The side of the squares with one village each at most; how many near you; its houses, least and most; the depth they stand in; how much the bed may fall under one; how far from a target's ground. */
export const VILLAGES = Object.freeze({ apart: 850, near: 2, houses: [4, 7], deep: [1.6, 13], fall: 6.5, off: 170 });
/** A village's boats; how long one is; how wide a round it sails, how fast; how deep the water must be, how far either side of it is clear. */
export const BOATS = Object.freeze({ of: 2, long: [8, 9.5], round: [38, 105], speed: [5, 7], deep: 5, room: 9 });
const SEEN = { reach: 1150, fade: 200 }, DECK = 3.4;   // …and how high over the sea they live
const ROOM = Math.hypot(HOUSE.wide + HOUSE.porch, HOUSE.long + HOUSE.porch), HALL = 1.35, WALK = [2, 26], STEP = 4; // how far round its middle a house reaches, how much bigger the hall is, how long a walk may be, how closely one is looked along
const QUICK = 4;                                         // an ocean's heights are quick to read (its land is two layers of noise): so many times as many of them a frame
const LOOK = 0.5, CLOSE = 4, GOES = 1;                   // a boat's round is looked along again this often, in turn, for a wreck come down within so much of it; how long the boat is in going then
const THATCH = [0xc9a35c, 0xb88a4a, 0xd8bc7c].map((c) => new THREE.Color(c)), HOUSES = VILLAGES.near * VILLAGES.houses[1], FLEET = VILLAGES.near * BOATS.of;
const NOON = 1.7;                                        // the sun's strength at noon, as surface.js makes it
const LIT = 'varying float vLamp;', GLOW = 'totalEmissiveRadiance += vec3(0.95, 0.92, 0.76) * vLamp * uLamps;';
const HOUSE_PLACE = /* glsl */ `mat3 turn = standing(); vLamp = limb.w; vec3 local = position * (limb.z > 0.5 ? aWay.w : 1.0); local.z += limb.y * sin(uLifeTime * 3.0 - limb.y * 6.0);
  vec3 objectNormal = turn * normal; vec3 transformed = aAt.xyz + turn * local * aAt.w; if (limb.x > 0.5) vColor.rgb *= aHow.xyz;`;
const WALK_PLACE = /* glsl */ `mat3 turn = standing(); vLamp = limb.w; vec3 local = vec3(position.x, position.y, limb.x * aHow.x + limb.y) * (limb.z > 0.5 ? aHow.y : 1.0);
  vec3 objectNormal = turn * normal; vec3 transformed = aAt.xyz + turn * local * vec3(aAt.w);`;
const BOAT_PLACE = /* glsl */ `mat3 turn = standing(); float heel = 0.1 + 0.06 * sin(uLifeTime * 1.3 + aHow.x * 20.0), c = cos(heel), s = sin(heel); turn = mat3(turn[0] * c + turn[1] * s, turn[1] * c - turn[0] * s, turn[2]);
  vec3 objectNormal = turn * normal; vec3 transformed = aAt.xyz + turn * position * aAt.w; transformed.y += 0.25 * sin(uLifeTime * 1.1 + aHow.x * 9.0);`;
const WAKE_VERTEX = /* glsl */ `varying vec2 vFoam;`, WAKE_LONG = 9; // boats' lengths

/** `n` points of a boat's round `{ x, z, r }`, [x, z] each. */
export const along = ({ x, z, r }, n) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * 2 * Math.PI) * r, z + Math.sin((k / n) * 2 * Math.PI) * r]);

/** A village round (x, z) by `rng`, a generator that yields as it reads the land: `{ houses: [{ x, z, dir, size, roof }], walks: [{ x, z, dir, long, lamp }], rounds: [{ x, z, r, way, speed, long, from }] }`, or null. */
export function* layVillage(terrain, x, z, rng, { bars, fought }) {
  const { level } = terrain.plan.liquid, houses = [], walks = [], rounds = [], depth = (px, pz) => level - terrain.heightAt(px, pz);
  const free = (px, pz, wide) => bars.every((b) => b.from > level + 14 || Math.hypot(b.x - px, b.z - pz) > b.r + wide);
  function stands(px, pz, wide) {
    let least = Infinity, most = -Infinity;
    for (let k = 0; k <= 8; k++) { const d = depth(px + (k < 8 ? Math.cos(k * 0.785) * wide : 0), pz + (k < 8 ? Math.sin(k * 0.785) * wide : 0)); least = Math.min(least, d); most = Math.max(most, d); }
    return least > VILLAGES.deep[0] && most < VILLAGES.deep[1] && most - least < VILLAGES.fall && free(px, pz, wide);
  }
  const want = rng.int(...VILLAGES.houses);
  for (let i = 0; i < 70 && houses.length < want; i++) {
    const a = i * 2.39996 + rng.range(-0.3, 0.3), d = 8.5 * Math.sqrt(i), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, size = houses.length ? rng.range(0.85, 1) : HALL, wide = ROOM * size;
    yield 9; // (as many heights as it reads)
    if (!stands(px, pz, wide)) continue;
    let to = null, gap = Infinity;
    for (const h of houses) { const g = Math.hypot(h.x - px, h.z - pz) - wide - ROOM * h.size; if (g < gap) { gap = g; to = h; } }
    if (to && (gap < WALK[0] || gap > WALK[1])) continue;
    if (to) { // a walk from deck to deck
      const dir = Math.atan2(to.z - pz, to.x - px), c = Math.cos(dir), s = Math.sin(dir), from = size * (HOUSE.wide + HOUSE.porch) - 0.6, end = Math.hypot(to.x - px, to.z - pz) - to.size * (HOUSE.wide + HOUSE.porch) + 0.6;
      let open = true;
      for (let q = from; open && q < end; q += STEP) open = depth(px + c * q, pz + s * q) > 0.5 && free(px + c * q, pz + s * q, 1.5) && houses.every((h) => h === to || Math.hypot(h.x - px - c * q, h.z - pz - s * q) > ROOM * h.size + 1);
      if (!open || walks.some((w) => { const wx = w.x + (Math.cos(w.dir) * w.long) / 2, wz = w.z + (Math.sin(w.dir) * w.long) / 2; return Math.hypot(wx - px, wz - pz) < wide + w.long / 2; })) continue;
      walks.push({ x: px + c * from, z: pz + s * from, dir, long: end - from, lamp: walks.length % 2 === 0 });
      houses.push({ x: px, z: pz, dir: dir + Math.PI / 2, size, roof: rng.pick(THATCH) }); // its long side to the walk
    } else houses.push({ x: px, z: pz, dir: rng.range(-Math.PI, Math.PI), size, roof: THATCH[0] });
  }
  if (houses.length < VILLAGES.houses[0]) return null;
  const far = Math.max(...houses.map((h) => Math.hypot(h.x - x, h.z - z))) + ROOM * HALL;
  for (let t = 0; t < 40 && rounds.length < BOATS.of; t++) {
    const r = rng.range(...BOATS.round), a = rng.range(0, 2 * Math.PI), d = rng.range(0, far + BOATS.round[1]), round = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, r }, { room, deep } = BOATS;
    let open = rounds.every((o) => { const c = Math.hypot(o.x - round.x, o.z - round.z); return c > o.r + r + 2 * room || c + Math.min(r, o.r) < Math.max(r, o.r) - 2 * room; });
    for (const [px, pz] of along(round, Math.ceil((2 * Math.PI * r) / 8))) {
      if (!open) break;
      open = !fought(px, pz, VILLAGES.off / 2) && houses.every((h) => Math.hypot(h.x - px, h.z - pz) > ROOM * h.size + room) && walks.every((w) => [0, 0.5, 1].every((q) => Math.hypot(w.x + Math.cos(w.dir) * w.long * q - px, w.z + Math.sin(w.dir) * w.long * q - pz) > room + w.long / 4)) && afloat(terrain, px, pz, { wide: room, deep, bars });
      yield 9;
    }
    if (open) rounds.push({ ...round, way: rng.next() < 0.5 ? -1 : 1, speed: rng.range(...BOATS.speed), long: rng.range(...BOATS.long), from: rng.range(0, 2 * Math.PI) });
  }
  return { houses, walks, rounds };
}
/** Where the boat of `round` is at `time`: how far round, and { x, z } and the way it heads. */
export function sailing({ x, z, r, way, speed, from }, time) {
  const a = from + (way * speed * time) / r;
  return { a, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, fx: -Math.sin(a) * way, fz: Math.cos(a) * way };
}

/** The boats' wakes: a strip laid back along the round behind each, in the light of the clouds. */
function wakes(shared) {
  const n = 14, pos = [], index = [], geometry = new THREE.InstancedBufferGeometry();
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) pos.push(s, 0, i / (n - 1));
  for (let i = 0; i < n - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('limb', new THREE.Float32BufferAttribute(new Float32Array(n * 8), 4));
  geometry.setIndex(index);
  const told = crowd(geometry, FLEET), material = radialFog(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLifeTime: shared.uLifeTime, uSlow: { value: slowNoise() }, uLit: shared.uLit },
    vertexShader: `${CROWD_GLSL}\n${WAKE_VERTEX}\n#include <fog_pars_vertex>
void main() { // aAt: the middle of its round and how wide that is; aWay: how far round the boat is, its way round, its length
  float a = aWay.x - (position.z * ${WAKE_LONG.toFixed(1)} - 0.4) * aWay.z * aWay.y / max(aAt.w, 1.0), r = aAt.w + position.x * (0.12 + 1.1 * position.z) * aWay.z; vFoam = vec2(position.x, position.z);
  vec4 mvPosition = viewMatrix * vec4(aAt.x + cos(a) * r, aAt.y, aAt.z + sin(a) * r, 1.0); gl_Position = aWay.z > 0.0 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
  #include <fog_vertex>
}`,
    fragmentShader: `uniform sampler2D uSlow; uniform float uLifeTime; uniform vec3 uLit; ${WAKE_VERTEX}\n#include <fog_pars_fragment>
void main() {
  float x = abs(vFoam.x), old = clamp(1.0 - vFoam.y, 0.0, 1.0), f = texture2D(uSlow, vec2(vFoam.x * 0.2, vFoam.y * 0.9 + uLifeTime * 0.05)).g, arm = smoothstep(0.55, 0.85, x) * (1.0 - smoothstep(0.88, 1.0, x)), mid = 1.0 - smoothstep(0.0, 0.35, x);
  gl_FragColor = vec4(uLit, (arm * 0.8 + mid * 0.5 * old) * pow(max(old, 0.0), 0.75) * smoothstep(0.2, 0.6, f + 0.3));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  }));
  return { geometry, material, told };
}

export function createSeaFolk({ terrain, seed, shared, sun, fill, fought, barsNear, settled }) {
  const { level } = terrain.plan.liquid, group = new THREE.Group(), uLamps = { value: 0.5 }, lit = { fill, uniforms: { uLamps }, both: `${LIT} uniform float uLamps;`, glow: GLOW };
  const kinds = {
    houses: { geometry: house(), material: living(shared, { ...lit, name: 'sea house', place: HOUSE_PLACE }), count: HOUSES },
    walks: { geometry: walk(), material: living(shared, { ...lit, name: 'sea walk', place: WALK_PLACE }), count: HOUSES },
    boats: { geometry: boat(), material: living(shared, { fill, name: 'boat', place: BOAT_PLACE }), count: FLEET },
  };
  for (const k of Object.values(kinds)) k.told = crowd(k.geometry, k.count);
  kinds.wakes = wakes(shared);
  for (const [name, k] of Object.entries(kinds)) { k.mesh = new THREE.Mesh(k.geometry, k.material); k.mesh.name = name; k.mesh.frustumCulled = false; group.add(k.mesh); }
  kinds.wakes.mesh.renderOrder = -3.4; // on the sea (-4), under every other see-through thing
  group.name = 'people of the sea';
  const { houses, walks, boats, wakes: foam } = kinds;
  const homes = createHomes(terrain, seed, 'sea folk', {
    cell: VILLAGES.apart, round: 14, tries: 120, fought: (x, z) => fought(x, z, VILLAGES.off),
    likely: (x, z, y, rough) => (y < level - 3 && y > level - 9 && rough < 9 ? rough : null),
    *settle({ x, z, rng }) {
      const village = yield* layVillage(terrain, x, z, rng, { bars: barsNear(x, z, 260, 14), fought });
      if (!village) return null;
      settled.push({ x, z, r: 60 }, ...village.rounds.map((r) => ({ x: r.x, z: r.z, r: r.r + 12 })));
      return { x, z, ...village };
    },
  });
  const shown = new Array(VILLAGES.near).fill(null), size = new Array(VILLAGES.near).fill(-1), [, most] = VILLAGES.houses;
  group.userData.shown = shown; // (for the films)
  const slots = createSlots(homes, VILLAGES.near, SEEN, (i, home) => { shown[i] = home; size[i] = -1; }, (i) => {
    shown[i] = null;
    for (let k = 0; k < most; k++) { houses.told.hide(i * most + k); walks.told.hide(i * most + k); }
    for (let k = 0; k < BOATS.of; k++) { boats.told.hide(i * BOATS.of + k); foam.told.set(i * BOATS.of + k, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); }
    for (const kind of Object.values(kinds)) kind.told.send();
  });
  const afloatNow = new Array(FLEET).fill(1); // how much of each boat there is: none while something has fallen in its way
  let since = 0, turn = 0;
  /** The next boat's round looked along for what has come down there since it was laid. */
  function lookOut() {
    turn = (turn + 1) % FLEET;
    const r = shown[Math.floor(turn / BOATS.of)]?.rounds[turn % BOATS.of];
    if (!r) return;
    const bars = barsNear(r.x, r.z, r.r + 20, 14).filter((b) => !(b.from > level || b.to < level - BOATS.deep));
    r.shut = bars.some((b) => Math.abs(Math.hypot(b.x - r.x, b.z - r.z) - r.r) < b.r + CLOSE);
  }
  /** What stands still, told anew only as it grows. */
  function build({ houses: all, walks: ways }, i, big) {
    all.forEach((h, k) => houses.told.set(i * most + k, h.x, level + DECK * big, h.z, h.size * big, Math.cos(h.dir), 0, Math.sin(h.dir), k === 0 ? 1 : 0, h.roof.r, h.roof.g, h.roof.b, 0));
    ways.forEach((w, k) => walks.told.set(i * most + k, w.x, level + DECK * big - 0.05, w.z, big, Math.cos(w.dir), 0, Math.sin(w.dir), 0, w.long / Math.max(big, 0.01), w.lamp ? 1 : 0, 0, 0));
    houses.told.send();
    walks.told.send();
  }
  return {
    object: group, shown,
    update(dt, ship, steps) {
      slots.follow(dt, ship, steps * QUICK);
      group.visible = shown.some(Boolean);
      if (!group.visible) return;
      uLamps.value = 1.15 - 0.75 * Math.min(1, (Math.max(sun.color.r, sun.color.g, sun.color.b) * sun.intensity) / NOON);
      const time = shared.uLifeTime.value;
      if ((since += dt) > LOOK) { since = 0; lookOut(); }
      shown.forEach((village, i) => {
        if (!village) return;
        const big = slots.size[i];
        if (big !== size[i]) build(village, i, (size[i] = big));
        village.rounds.forEach((r, k) => {
          const n = i * BOATS.of + k, b = sailing(r, time);
          afloatNow[n] = Math.min(1, Math.max(0, afloatNow[n] + (r.shut ? -dt : dt) / GOES));
          const long = r.long * big * afloatNow[n];
          boats.told.set(n, b.x, level + long * 0.02, b.z, long, b.fx, 0, b.fz, 0, r.from, 0, 0, 0);
          foam.told.set(n, r.x, level + 0.3, r.z, r.r, b.a, r.way, long, 0, 0, 0, 0, 0);
        });
      });
      boats.told.send();
      foam.told.send();
    },
    dispose() { for (const { geometry, material } of Object.values(kinds)) { geometry.dispose(); material.dispose(); } },
  };
}
