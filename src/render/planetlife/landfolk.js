// The people of the dry land: here and there on the rocky, icy and desert planets a few houses round a hall with smoke over it, and a mill whose sails go round.
// Never armed, never lit red. Each stands on level, open ground by a survey of its own (land.js): none on a slope, in a river's bed, by a stream, a rock or a target.
import * as THREE from 'three';
import { COTTAGE, MILL, cottage, mill } from './landbodies.js';
import { createHomes, createSlots, surveyLand } from './land.js';
import { LAMPS, crowd, lamplight, living } from './living.js';
import { createPuffs } from './puffs.js';

/** The side of the squares with one village each at most, and how many of those are tried; how many near you; its houses, least and most; how much the ground may differ under one; how far from a target's ground; how far it reaches at most. */
export const HAMLETS = Object.freeze({ apart: 1900, share: 0.7, near: 2, houses: [4, 7], fall: 2.6, off: 170, reach: 70 });
const SEEN = { reach: 1150, fade: 200 }, HALL = 1.3, KEEP = 10, NEEDS = 60, DRY = 4; // how much bigger the hall is; how far a house's middle is from where nothing may stand; the open ground a village must have, in points of the land; how far over a river
const ROOFS = { rocky: [0x5c7084, 0x6c8296, 0x4c6072], ice: [0xa9bccd, 0xbccbd8, 0x93a9bd], desert: [0xf4ecdc, 0xe8dcc4, 0xf0e2c8] }, SMOKE = 0xe6e6e8;
const HOUSE_PLACE = /* glsl */ `mat3 turn = standing(); vLamp = limb.w; vec3 local = position * (limb.z > 0.5 ? aWay.w : 1.0); local.z += limb.y * sin(uLifeTime * 3.0 - limb.y * 6.0);
  vec3 objectNormal = turn * normal; vec3 transformed = aAt.xyz + turn * local * aAt.w; if (limb.x > 0.5) vColor.rgb *= aHow.xyz;`;
const MILL_PLACE = /* glsl */ `mat3 turn = standing(); vLamp = limb.w; vec3 local = position, way = normal; if (limb.z > 0.5) { float a = uLifeTime * 0.55 + aHow.w, c = cos(a), s = sin(a); mat2 spun = mat2(c, s, -s, c); local.xy = spun * (local.xy - vec2(0.0, ${MILL.hub.toFixed(1)})) + vec2(0.0, ${MILL.hub.toFixed(1)}); way.xy = spun * way.xy; }
  vec3 objectNormal = turn * way; vec3 transformed = aAt.xyz + turn * local * aAt.w; if (limb.x > 0.5) vColor.rgb *= aHow.xyz;`;

/** The village round `land.mid` by `rng`: `{ x, z, r, houses: [{ x, y, z, dir, size, roof }], mill }`, the hall first, or null. `reach`: how far one house goes round its middle; `things`: what stands there, [{ x, z, r }]. */
export function layHamlet(land, reach, rng, wind, things) {
  const { mid } = land, houses = [];
  /** How high a floor has to be here to have no ground over it, or null where it cannot stand. */
  function floor(x, z, wide) {
    if (!land.openAt(x, z)) return null;
    let low = Infinity, high = -Infinity;
    for (const [n, d] of [[12, wide], [12, wide / 2], [1, 0]]) for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI, y = land.heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d); low = Math.min(low, y); high = Math.max(high, y); }
    return high - low < HAMLETS.fall ? high : null;
  }
  const free = (x, z, wide) => things.every((t) => Math.hypot(t.x - x, t.z - z) > wide + t.r) && houses.every((h) => Math.hypot(h.x - x, h.z - z) > wide + reach * h.size + 2.5), want = rng.int(...HAMLETS.houses);
  let wheel = null;
  for (let i = 0; i < 60 && (houses.length < want || !wheel); i++) {
    const a = i * 2.39996 + rng.range(-0.3, 0.3), d = 8 * Math.sqrt(i), x = mid.x + Math.cos(a) * d, z = mid.z + Math.sin(a) * d, last = houses.length >= want, size = houses.length ? rng.range(0.82, 1) : HALL, wide = last ? MILL.reach : reach * size, y = d + wide < HAMLETS.reach ? floor(x, z, wide) : null;
    if (y === null || !free(x, z, wide)) continue;
    if (last) wheel = { x, y, z, dir: Math.PI / 2 - wind, size: 1, luck: rng.range(0, 6) };
    else houses.push({ x, y, z, dir: houses.length ? Math.PI / 2 - Math.atan2(mid.z - z, mid.x - x) + rng.range(-0.4, 0.4) : rng.range(-Math.PI, Math.PI), size, roof: houses.length % 3 });
  }
  if (houses.length < HAMLETS.houses[0]) return null;
  return { x: mid.x, z: mid.z, r: Math.max(...[...houses, ...(wheel ? [wheel] : [])].map((h) => Math.hypot(h.x - mid.x, h.z - mid.z))) + reach * HALL, houses, mill: wheel };
}

export function createLandFolk({ terrain, seed, shared, sun, fill, cut, fought, barsNear, thingsNear, takenNear, takes, settled }) {
  const { biome, wind } = terrain.plan, { reach } = COTTAGE[biome], { near, houses: [, most] } = HAMLETS, roofs = ROOFS[biome].map((c) => new THREE.Color(c)), half = 90;
  const uLamps = { value: 0.5 }, group = new THREE.Group(), puffs = createPuffs(shared, near, { colour: SMOKE, rise: 3.2, life: 5, size: [1, 6.5] });
  const kinds = [[cottage(biome), HOUSE_PLACE, near * most, 'house'], [mill(biome), MILL_PLACE, near, 'mill']].map(([geometry, place, count, name]) => {
    const material = living(shared, { name: `land ${name}`, fill, uniforms: { uLamps }, place, ...LAMPS }), mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { geometry, material, told: crowd(geometry, count) };
  }), [houses, mills] = kinds.map((k) => k.told);
  group.name = 'people of the land';
  group.add(puffs.mesh);
  const homes = createHomes(terrain, seed, 'land folk', {
    cell: HAMLETS.apart, round: 45, tries: 40, fought: (x, z) => fought(x, z, HAMLETS.off + HAMLETS.reach),
    likely: (x, z, y, rough) => (rough < 14 && y > (terrain.plan.liquid?.level ?? -Infinity) + DRY ? rough : null),
    *settle({ x, z, rng }) {
      if (rng.next() > HAMLETS.share) return null;
      const land = yield* surveyLand(terrain, x, z, { half, bars: [...barsNear(x, z, half * Math.SQRT2, 18), ...yield* takenNear(x, z, half * Math.SQRT2)], cut, steep: 0.35, dry: DRY, keep: KEEP, shift: 40 });
      const hamlet = land.area < NEEDS ? null : layHamlet(land, reach, rng, wind, yield* thingsNear(land.mid.x, land.mid.z, HAMLETS.reach, true));
      if (!hamlet) return null;
      settled.push({ x: hamlet.x, z: hamlet.z, r: hamlet.r });
      return { ...hamlet, bars: [{ x: hamlet.x, z: hamlet.z, r: hamlet.r + 4, to: Math.max(...hamlet.houses.map((h) => h.y)) + 18 }] };
    },
  });
  takes(homes);
  const shown = new Array(near).fill(null), built = shown.map(() => -1);
  group.userData.shown = shown; // (for the films)
  const send = () => { houses.send(); mills.send(); };
  const slots = createSlots(homes, near, SEEN, (i, home) => { shown[i] = home; built[i] = -1; }, (i) => { shown[i] = null; for (let k = 0; k < most; k++) houses.hide(i * most + k); mills.hide(i); puffs.off(i); send(); });
  /** What stands still, told anew only as it grows. */
  function build({ houses: all, mill: wheel }, i, big) {
    const put = (told, n, { x, y, z, size, dir, luck = 0 }, flag, c) => told.set(n, x, y, z, size * big, Math.sin(dir), 0, Math.cos(dir), flag, c.r, c.g, c.b, luck);
    all.forEach((h, k) => put(houses, i * most + k, h, k === 0 ? 1 : 0, roofs[h.roof]));
    if (wheel) put(mills, i, wheel, 0, roofs[0]);
    const [hall] = all;
    puffs.set(i, hall.x, hall.y + COTTAGE[biome].tall * HALL * big, hall.z, 0.5, 0.34 * big);
    send();
  }
  return {
    object: group, shown,
    update(dt, ship, budget) {
      slots.follow(dt, ship, budget);
      group.visible = shown.some(Boolean);
      if (!group.visible) return;
      uLamps.value = lamplight(sun);
      shown.forEach((hamlet, i) => { if (hamlet && slots.size[i] !== built[i]) build(hamlet, i, (built[i] = slots.size[i])); });
      puffs.show();
    },
    dispose() { for (const { geometry, material } of kinds) { geometry.dispose(); material.dispose(); } puffs.dispose(); },
  };
}
