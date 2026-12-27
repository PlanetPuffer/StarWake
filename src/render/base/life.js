// The life of Cairn (docs/superpowers/specs/2026-12-26-cairn-port-outposts-life-design.md, §5): what moves there while it is at peace, and
// where. Skiffs and ferries fly its two air lanes, shuttles hop between its terraces, carts go round inside the wall, the lift and the waterfall by the strip never stop, a crew works
// at the pads, birds; and while something is broken, the yard's own at the dearest of it. Four draws, all moved in their shaders. Nothing of it
// is solid, a target or on the radar, none of it is there in a fight or on Low, and it never asks for a frame.
import * as THREE from 'three';
import { CARTWAYS, DOME_REACH, LEVEL, LOTS, PADS, SECTIONS, SPOTS, sideOf, topAt } from '../../gen/baseplan.js';
import { inOneGo } from '../../core/steps.js';
import { worth } from '../../sim/base.js';
import { flock, glowSkin, glowsOf } from './air.js';
import { BRIDGE, CARS, water } from './cliff.js';
import { COATS, cart, ferry, fireCart, gear, hand, liftCar, plane, shuttle, skiff, tug } from './craft.js';
import { createMovers, ease, flown, hop, movingSkin, road, round } from './movers.js';
import { TAU } from './soup.js';

const DEG = Math.PI / 180, BIRDS = 110;
const FLOCKS = [[-60, LEVEL - 24, 470, 95], [500, LEVEL + 12, 335, 62]]; // by the lift and the falls, and past the end of the strip, where a take-off goes by
const onGround = (x, z, up = 0.3) => [x, topAt(x, z) + up, z];
const ledge = (deg, r) => [Math.cos(deg * DEG) * r, Math.sin(deg * DEG) * r];

/** How high (x, z) lies on what stands there, or null where `r` round it is not level. `top(x, z)`: the highest thing at a place (shade.js). */
function level(top, [x, z], r) {
  let low = Infinity, high = -Infinity;
  for (let a = -r; a <= r; a += 1.1) for (let b = -r; b <= r; b += 1.1) {
    if (Math.hypot(a, b) > r) continue;
    const y = Math.max(top(x + a, z + b), topAt(x + a, z + b));
    low = Math.min(low, y); high = Math.max(high, y);
  }
  return high - low < 0.9 ? high : null;
}
/** Whether (x, z) lies `by` off the carts' ways. */
const offWays = ([x, z], by) => CARTWAYS.every((way) => way.every(([ax, az], i) => {
  const [bx, bz] = way[(i + 1) % way.length], ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
  return Math.hypot(x - ax - t * ex, z - az - t * ez) > by;
}));
/** The level place nearest `at` within 14 of it where a shuttle may come down, [x, y, z], or null. */
function landing(top, [x, z]) {
  for (let d = 0; d <= 14; d += 2) for (let a = 0; a < (d ? 12 : 1); a++) {
    const p = [x + Math.cos((a / 12) * TAU) * d, z + Math.sin((a / 12) * TAU) * d], y = level(top, p, 7);
    if (y !== null && offWays(p, 9)) return [p[0], y + 0.1, p[1]];
  }
  return null;
}
/** Between what each shuttle goes: ledges of the town, the lift's bridge, the open rock by the strip and east of the wall. */
const TRIPS = [[ledge(90, 60), BRIDGE], [ledge(30, 60), [260, 155]], [ledge(12, 112), [148, 338]], [ledge(120, 86), [-130, 335]], [ledge(156, 112), ledge(240, 86)], [ledge(318, 112), ledge(282, 60)]];
const OVER = 8, CLIMB = 75; // how far over all in its way a shuttle flies, and the most it climbs for that
/** Where each shuttle comes down over `top`, and how high it flies between: { a, b, high }, null for one that finds no place. */
const trips = (top) => TRIPS.map(([from, to]) => {
  const a = landing(top, from), b = landing(top, to);
  if (!a || !b) return null;
  let high = Math.max(a[1], b[1]);
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = (b[2] - a[2]) / long, nz = -(b[0] - a[0]) / long;
  for (let d = 0; d <= long; d += 1) for (let e = -5; e <= 5; e += 1) high = Math.max(high, top(a[0] + ((b[0] - a[0]) * d) / long + nx * e, a[2] + ((b[2] - a[2]) * d) / long + nz * e));
  return high - Math.min(a[1], b[1]) > CLIMB ? null : { a, b, high: high + OVER, long };
});
/** The places shuttles come down on: [x, y, z]; no tree is planted there. */
export const landings = (top) => trips(top).flatMap((t) => (t ? [t.a, t.b] : []));
function shuttles(m, ways) {
  ways.forEach((t, i) => {
    if (!t) return;
    m.shape(`shuttle ${i % 3}`, shuttle(i % 3));
    m.add(`shuttle ${i % 3}`, hop(t.a, t.b, t.high), { period: 26 + t.long / 9, phase: (i * 0.37) % 1, size: 1.2 });
  });
}
/** Round the tower from bearing `a` to `b`, `r` off it and never further south than `south`: [x, z]. */
const arc = (a, b, r, south = r) => Array.from({ length: 40 }, (_, i) => ledge(a + ((b - a) * i) / 39, r)).map(([x, z]) => [x, z > 0 ? (z * Math.min(r, south)) / r : z]);
/**
 * The air lanes: what is seen of the town's life from far off. One comes in from over the drop beyond the strip, goes round the tower and out
 * again; the other goes round over the wall, the other way about. `low`: the least they fly over the ground; `every`: units between two.
 */
export const LANES = [
  { way: [...arc(8, 332, 104), [150, -92], [240, -150], [420, -190], [860, -180], [960, -150], [985, -90], [950, -30], [860, -10], [420, -40], [240, -58], [150, -30]], low: 62, speed: 30, every: 84, ferries: 0 },
  { way: arc(0, -351, 238, 222), low: 88, speed: 19, every: 74, ferries: 6 },
];
/** The line of each lane over `state`: [x, y, z] some 8 apart, over all that stands or flies in its way. */
function lanes(state, top, ways) {
  const flat = [], { spots } = state, domes = SPOTS.filter(({ id }) => spots[id]?.id === 'generator' && !spots[id].broken);
  const over = (x, z) => {
    let y = 0;
    for (let a = -9; a <= 9; a += 3) for (let b = -9; b <= 9; b += 3) y = Math.max(y, top(x + a, z + b) + 13);
    for (const d of domes) y = Math.max(y, LEVEL + Math.sqrt(Math.max(0, (DOME_REACH + 10) ** 2 - (x - d.x) ** 2 - (z - d.z) ** 2)));
    for (const t of ways) if (t) { const [ex, ez] = [t.b[0] - t.a[0], t.b[2] - t.a[2]], k = Math.min(1, Math.max(0, ((x - t.a[0]) * ex + (z - t.a[2]) * ez) / t.long ** 2)); if (Math.hypot(x - t.a[0] - k * ex, z - t.a[2] - k * ez) < 16) y = Math.max(y, t.high + 14); }
    for (const [p, q, r] of flat) if (Math.hypot(p - x, r - z) < 26) y = Math.max(y, q + 20);
    return y;
  };
  return LANES.map(({ way, low }) => {
    const line = new THREE.CatmullRomCurve3(way.map(([x, z]) => new THREE.Vector3(x, 0, z)), true), n = Math.round(line.getLength() / 8), at = line.getSpacedPoints(n).slice(0, n);
    const of = (list, i) => list[(i + n) % n], floor = at.map(({ x, z }) => Math.max(LEVEL + low, over(x, z)));
    let y = floor.map((_, i) => { let most = 0; for (let d = -9; d <= 9; d++) most = Math.max(most, of(floor, i + d)); return most; });
    for (let k = 0; k < 2; k++) y = y.map((_, i) => { let all = 0; for (let d = -4; d <= 4; d++) all += of(y, i + d); return all / 9; }); // (no lower than any of its floor: it was widened by more)
    const points = at.map(({ x, z }, i) => [x, y[i], z]);
    flat.push(...points);
    return points;
  });
}
function traffic(m, state, top, ways) {
  for (let k = 0; k < 3; k++) m.shape(`skiff ${k}`, skiff(k));
  m.shape('ferry', ferry);
  lanes(state, top, ways).forEach((points, w) => {
    const { every, speed, ferries } = LANES[w], way = flown(points), long = points.length * 8, n = Math.round(long / every);
    for (let i = 0; i < n; i++) { const big = Math.floor(((i + 1) * ferries) / n) > Math.floor((i * ferries) / n); m.add(big ? 'ferry' : `skiff ${[0, 1, 0, 2, 1][i % 5]}`, way, { period: long / speed, phase: i / n, size: big ? 1.5 : 2 }); }
  });
}
const CARTS = [7, 11], EVERY = 16.5; // on each way, and the seconds between two
/** Round the two ways inside the wall, all one way round. */
function carts(m) {
  let k = 0;
  CARTWAYS.forEach((points, w) => {
    const way = round(points.map((p) => onGround(...p)));
    let south = 0; // the share of it at which it passes south of the tower, where the two are one: the carts of one come by there halfway between the other's
    for (let u = 0; u < 1; u += 0.002) if (way(u).at[2] > 0 && Math.abs(way(u).at[0]) < Math.abs(way(south).at[0]) + 1e3 * (way(south).at[2] <= 0)) south = u;
    for (let i = 0; i < CARTS[w]; i++, k++) { m.shape(`cart ${k % 6}`, cart(k % 6)); m.add(`cart ${k % 6}`, way, { period: EVERY * CARTS[w], phase: south + (i + 0.5 * w) / CARTS[w], size: 1.15 }); }
  });
}
const people = (m) => COATS.forEach((coat, k) => m.shape(`hand ${k}`, hand(coat)));
/** By the strip: a crew at the second pad, about the ship that stands there or a small plane, its cart; and a tug that tows another plane round. */
function crew(m, pads) {
  const [x, z] = PADS[1], y = topAt(x, z) + 1, K = 0.62, spot = ([a, b]) => [x + b * K, y, z - a * K]; // (the ships are small beside the houses)
  people(m); m.shape('gear', gear); m.shape('plane', plane); m.shape('tug', tug); m.shape('cart 0', cart(0));
  m.add('gear', () => ({ at: [x, y, z], yaw: Math.PI / 2 }), { size: K });
  if (pads < 2) m.add('plane', () => ({ at: [x, y, z], yaw: Math.PI / 2 }), { size: 0.9 });
  const jobs = [[[3.4, -1.6], [3.4, -2.6], 1], [[-2.6, -3], [-2.6, -4], 0], [[-5.4, -2], [-2.8, 1.4], 2], [[4.6, 3.6], [2.6, 4.4], 1], [[-5.2, 3], [-5.4, -6], 3], [[7.5, -1], [7.8, 5], 2], [[0.6, 7.4], [-1.4, 7.2], 0]];
  jobs.forEach(([a, b, coat], i) => m.add(`hand ${coat}`, road([[...spot(a), 0], [...spot(b), 0.2], [...spot(b), 0.5], [...spot(a), 0.7], [...spot(a), 1]]), { period: 13 + 3 * i, phase: i * 0.29, step: 8, size: 0.72 }));
  m.add('cart 0', () => ({ at: onGround(-9.5, 304), yaw: 0.05 }), { size: 0.85 });
  // On the open rock between the pads and the lift, held a while at either end.
  const LONG = 88, ring = round(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * TAU, p = 18 * Math.cos(a), q = 9 * Math.sin(a); return onGround(-60 + p * 0.955 - q * 0.296, 341 + p * 0.296 + q * 0.955, 0.2); }));
  const tow = (behind) => (u) => ring(0.5 * ease(u / 0.36) + 0.5 * ease((u - 0.5) / 0.36) - behind / LONG);
  m.add('tug', tow(0), { period: 74, size: 0.8 }); m.add('plane', tow(9), { period: 74, size: 0.8 });
}
/** What is broken in `state`, the dearest first: [x, z, half its width]. */
function broken({ tower, lots, spots, walls }) {
  const mid = (i) => { const [a, b] = sideOf(i); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, out = [];
  if (tower.hurt) out.push([Infinity, 0, 0, 125]);
  for (const { id, x, z } of LOTS) if (lots[id]?.broken) out.push([worth(lots[id]), x, z, 28]);
  for (const { id, x, z, zone } of SPOTS) if (spots[id]?.broken && zone !== 'wall') out.push([worth(spots[id]), x, z, 14]);
  for (const { id, sides } of SECTIONS) if (walls[id]?.broken) out.push([worth({ id: 'wall', level: walls[id].level }), ...mid(sides[0]), 16]);
  return out.sort((a, b) => b[0] - a[0]).map(([, ...at]) => at);
}
/** The yard's cart and four of its hands by each of the two dearest things broken, on level ground off the carts' way. */
function mending(m, state, top) {
  people(m); m.shape('fire cart', fireCart);
  for (const [x, z, wide] of broken(state).slice(0, 2)) {
    let at = null;
    for (let d = wide + 6; d < wide + 40 && !at; d += 4) for (let k = 0; k < 24 && !at; k++) { // on the south side first, where it is seen
      const a = 90 * DEG + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 15 * DEG, p = [x + Math.cos(a) * d, z + Math.sin(a) * d], y = offWays(p, 9) ? level(top, p, 7) : null;
      if (y !== null && Math.abs(y - topAt(...p)) < 1) at = [p[0], y, p[1]];
    }
    if (!at) continue;
    const yaw = Math.atan2(x - at[0], z - at[2]), by = ([a, b]) => [at[0] + Math.cos(yaw) * a + Math.sin(yaw) * b, at[1], at[2] - Math.sin(yaw) * a + Math.cos(yaw) * b];
    m.add('fire cart', () => ({ at, yaw: yaw + 0.5 }));
    [[[-3.4, 4.6], [-4.2, 4.4], 3], [[3.6, 4.4], [4.4, -1], 1], [[0.4, 6], [1.4, 5.8], 3], [[-4, -1], [-3.4, 3], 4]].forEach(([a, b, coat], i) => m.add(`hand ${coat}`, road([[...by(a), 0], [...by(b), 0.3], [...by(b), 0.5], [...by(a), 0.8], [...by(a), 1]]), { period: 9 + 2 * i, phase: i * 0.3, step: 9 }));
  }
}
/** All that moves over the base as `state` has it, `top` the highest thing at each place; in steps, as a purchase is stood (base.js). */
export function* gathering(state, top) {
  const m = createMovers();
  m.shape('lift car', liftCar);
  CARS.forEach((way) => m.add('lift car', way, { period: 38 }));
  carts(m); yield;
  const ways = trips(top); yield;
  shuttles(m, ways); yield;
  traffic(m, state, top, ways); yield;
  crew(m, state.pads); yield;
  mending(m, state, top); yield;
  return m;
}

/** The life of the base: `noise` its noise's picture. `object` goes into its scene. */
export function createLife(noise) {
  const object = new THREE.Group(), at = (value) => ({ value });
  const light = { uTime: at(0), uWays: at(null), uDusk: at(0), uTall: at(1), uFogTone: at(new THREE.Color()), uShip: at(new THREE.Vector3(0, -999, 0)), uWas: at(new THREE.Vector3(0, -999, 0)) };
  const falls = water(noise, light), birds = flock(FLOCKS, BIRDS, light), skin = movingSkin(noise, { uTime: light.uTime, uWays: light.uWays });
  const moving = Object.assign(new THREE.Mesh(new THREE.BufferGeometry(), skin), { name: 'movers', frustumCulled: false, receiveShadow: true });
  const glow = Object.assign(new THREE.Points(new THREE.BufferGeometry(), glowSkin(light)), { name: 'glows', frustumCulled: false, renderOrder: 9 });
  let key = null, still = true, owed = null; // owed: what is to be made since the base last changed, on Low till it is High again
  object.add(moving, falls, birds, glow);
  object.visible = false;
  return {
    object,
    /** As the base stands now: `lamps` those that stand on it, `top` as in gathering. In steps. In a fight all of it is under cover; on Low none of it is made. */
    *showing(state, lamps, top, quality) {
      still = Boolean(state.fight);
      const now = JSON.stringify([state.spots, state.lots, state.walls, state.tower, state.pads]);
      if (still || now === key) return;
      key = now;
      const make = function* () {
        const m = yield* gathering(state, top), { geometry, ways } = yield* m.finishing();
        light.uWays.value?.dispose();
        light.uWays.value = ways;
        const all = [...lamps.map((l) => [...l, -1]), ...m.list.flatMap(({ name }, row) => m.shapes.get(name).lamps.map((l) => [...l, row]))];
        for (const [o, g] of [[moving, geometry], [glow, glowsOf(all)]]) { o.geometry.dispose(); o.geometry = g; }
      };
      owed = quality === 'low' ? make : null;
      if (!owed) yield* make();
    },
    /** Each frame drawn: `lamps` 0 by day to 1 by night, `fog` its colour, `tall` the picture's height in pixels. */
    update(time, { position }, quality, lamps, fog, tall) {
      object.visible = !still && quality !== 'low';
      if (!object.visible) return;
      if (owed) { inOneGo(owed()); owed = null; }
      const { uTime, uShip, uWas } = light, gone = Math.min(0.1, Math.max(0, time - uTime.value));
      uTime.value = time; light.uDusk.value = lamps; light.uTall.value = tall;
      light.uFogTone.value.copy(fog);
      uShip.value.copy(position);
      if (uWas.value.distanceToSquared(position) > 300 ** 2) uWas.value.copy(position); else uWas.value.lerp(position, 1 - Math.exp(-gone / 1.2)); // where you lately were
      glow.visible = lamps > 0.02;
    },
    rest() { light.uWays.value?.dispose(); },
  };
}
