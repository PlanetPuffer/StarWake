// The life of Cairn (docs/superpowers/specs/2026-12-26-cairn-port-outposts-life-design.md, §5): what moves there while it is at peace. What flies
// and drives goes by a timetable (traffic.js); the lift and the waterfall by the strip never stop, a crew works at the pads, birds; and while
// something is broken, the yard's own at the dearest of it. Four draws, all moved in their shaders. Nothing of it is solid, a target or on the
// radar, none of it is there in a fight or on Low, and it never asks for a frame.
import * as THREE from 'three';
import { ON_PADS } from '../../gen/baseberths.js';
import { LEVEL, LOTS, PADS, SECTIONS, SPOTS, grownBy, sideOf, topAt } from '../../gen/baseplan.js';
import { inOneGo } from '../../core/steps.js';
import { worth } from '../../sim/base.js';
import { flock, glowSkin, glowsOf } from './air.js';
import { CARS, water } from './cliff.js';
import { COATS, cart, fireCart, gear, hand, liftCar, plane, stores, tug } from './craft.js';
import { createMovers, ease, movingSkin, road, round } from './movers.js';
import { portMoves } from './port.js';
import { TAU } from './soup.js';
import { level, offWays, timetable, traffic } from './traffic.js';

const DEG = Math.PI / 180, BIRDS = 110;
const FLOCKS = [[-60, LEVEL - 24, 470, 95], [500, LEVEL + 12, 335, 62]]; // by the lift and the falls, and past the end of the strip, where a take-off goes by
const onGround = (x, z, up = 0.3) => [x, topAt(x, z) + up, z];

const people = (m) => COATS.forEach((coat, k) => m.shape(`hand ${k}`, hand(coat)));
/** By the strip: a crew at the second pad, behind and before the ships that stand there or, with none, round a small plane; a cart; and a tug that tows another plane round. */
function crew(m, { ships }) {
  const [x, z] = PADS[1], y = topAt(x, z) + 1, K = 0.62;
  people(m); m.shape('plane', plane); m.shape('tug', tug); m.shape('cart 0', cart(0));
  const work = (spot, jobs) => jobs.forEach(([a, b, coat], i) => m.add(`hand ${coat}`, road([[...spot(a), 0], [...spot(b), 0.2], [...spot(b), 0.5], [...spot(a), 0.7], [...spot(a), 1]]), { period: 13 + 3 * i, phase: i * 0.29, step: 8, size: 0.72 }));
  if (!ships[1]) {
    m.shape('gear', gear); m.add('gear', () => ({ at: [x, y, z], yaw: Math.PI / 2 }), { size: K }); m.add('plane', () => ({ at: [x, y, z], yaw: Math.PI / 2 }), { size: 0.9 });
    work(([a, b]) => [x + b * K, y, z - a * K], [[[3.4, -1.6], [3.4, -2.6], 1], [[-2.6, -3], [-2.6, -4], 0], [[-5.4, -2], [-2.8, 1.4], 2], [[4.6, 3.6], [2.6, 4.4], 1], [[-5.2, 3], [-5.4, -6], 3], [[7.5, -1], [7.8, 5], 2], [[0.6, 7.4], [-1.4, 7.2], 0]]);
  } else if (!ships.some((s, i) => i < ON_PADS && i % PADS.length === 1 && s.mending)) { // (what the yard has in scaffolding is not theirs)
    m.shape('stores', stores); m.add('stores', () => ({ at: [x, y, z] }));
    work(([a, b]) => [x + a, y, z + b], [[[-3.6, 5.1], [-5.4, 4.9], 1], [[0.6, 5.1], [5, 4.9], 2], [[-5, -4.9], [-3.8, -5.1], 0], [[5.2, -4.9], [3, -5.2], 1], [[7.6, 5], [6.4, 4.9], 3], [[-9.8, -1], [-9.8, 2.4], 2], [[-0.9, -5.2], [0.6, -5.2], 0]]);
  }
  m.add('cart 0', () => ({ at: onGround(19.5, 306), yaw: 0.05 }), { size: 0.85 });
  // On the open rock between the pads and the lift: from stand to stand, and a long wait at each.
  const LONG = 88, ROUND = 611, line = round(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * TAU, p = 18 * Math.cos(a), q = 9 * Math.sin(a); return onGround(-60 + p * 0.955 - q * 0.296, 341 + p * 0.296 + q * 0.955, 0.2); }));
  const MOVES = [[31, 0.36], [142, 0.19], [297, 0.45]], tow = (behind) => (u) => line(MOVES.reduce((d, [from, far]) => d + far * ease((u * ROUND - from) / (far * 62)), 0) - behind / LONG); // [when, how much of the line]
  m.add('tug', tow(0), { period: ROUND, size: 0.8, rows: 2 }); m.add('plane', tow(9), { period: ROUND, size: 0.8, rows: 2 });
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
  CARS.forEach((way) => m.add('lift car', way, { period: 187 }));
  yield* traffic(m, yield* timetable(state, top)); yield;
  if (state.port) { portMoves(m, state.port); yield; }
  crew(m, state); yield;
  mending(m, state, top); yield;
  return m;
}

const LAY_FOR = 2; // ms of a frame drawn that go to laying what is owed
/** The life of the base: `noise` its noise's picture. `object` goes into its scene. */
export function createLife(noise) {
  const object = new THREE.Group(), at = (value) => ({ value });
  const light = { uTime: at(0), uWays: at(null), uDusk: at(0), uTall: at(1), uFogTone: at(new THREE.Color()), uHaze: at(new THREE.Vector2(700, 2150)), uShip: at(new THREE.Vector3(0, -999, 0)), uWas: at(new THREE.Vector3(0, -999, 0)) };
  const falls = water(noise, light), birds = flock(FLOCKS, BIRDS, light), skin = movingSkin(noise, { uTime: light.uTime, uWays: light.uWays });
  const moving = Object.assign(new THREE.Mesh(new THREE.BufferGeometry(), skin), { name: 'movers', frustumCulled: false, receiveShadow: true });
  const glow = Object.assign(new THREE.Points(new THREE.BufferGeometry(), glowSkin(light)), { name: 'glows', frustumCulled: false, renderOrder: 9 });
  let key = null, still = true, owed = null; // owed: the steps of what is to be laid since the base last changed, on Low left till it is High again
  const step = () => { if (owed.next().done) owed = null; };
  object.add(moving, falls, birds, glow);
  object.visible = false;
  return {
    object,
    /** As the base stands now: `lamps` those that stand on it, `top` as in gathering. What was laid moves on till `laying` or the frames drawn have laid the new. In a fight all of it is under cover. */
    show(state, lamps, top) {
      still = Boolean(state.fight);
      const now = JSON.stringify([state.spots, state.lots, state.walls, state.tower, state.ships, state.port, grownBy(state)]);
      if (still || now === key) return;
      key = now;
      owed = (function* () {
        const m = yield* gathering(state, top), { geometry, ways: picture } = yield* m.finishing();
        light.uWays.value?.dispose();
        light.uWays.value = picture;
        const all = [...lamps.map((l) => [...l, -1]), ...m.list.flatMap(({ name, row }) => m.shapes.get(name).lamps.map((l) => [...l, row]))];
        for (const [o, g] of [[moving, geometry], [glow, glowsOf(all)]]) { o.geometry.dispose(); o.geometry = g; }
      })();
    },
    /** What is owed, laid, in steps; on Low, and in a fight, none of it. */
    *laying(quality) { while (owed && !still && quality !== 'low') { step(); yield; } },
    /** Each frame drawn: `lamps` 0 by day to 1 by night, `fog` the scene's, `tall` the picture's height in pixels. */
    update(time, { position }, quality, lamps, fog, tall) {
      object.visible = !still && quality !== 'low';
      if (!object.visible) return;
      for (const until = performance.now() + LAY_FOR; owed && performance.now() < until;) step();
      const { uTime, uShip, uWas } = light, gone = Math.min(0.1, Math.max(0, time - uTime.value));
      uTime.value = time; light.uDusk.value = lamps; light.uTall.value = tall;
      light.uFogTone.value.copy(fog.color); light.uHaze.value.set(fog.near, fog.far);
      uShip.value.copy(position);
      if (uWas.value.distanceToSquared(position) > 300 ** 2) uWas.value.copy(position); else uWas.value.lerp(position, 1 - Math.exp(-gone / 1.2)); // where you lately were
      glow.visible = lamps > 0.02;
    },
    rest() { light.uWays.value?.dispose(); },
  };
}
