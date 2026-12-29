// The life of Cairn (docs/superpowers/specs/2026-12-26-cairn-port-outposts-life-design.md, §5): what moves there while it is at peace. What flies
// and drives goes by a timetable (traffic.js); the lift and the waterfall by the strip never stop, a crew works at the pads, birds; and while
// something is broken, the yard's own at the dearest of it. Four draws, all moved in their shaders. Nothing of it is solid, a target or on the
// radar, none of it is there in a fight or on Low, and it never asks for a frame.
import * as THREE from 'three';
import { ON_PADS } from '../../gen/baseberths.js';
import { LEVEL, PADS, grownBy, topAt } from '../../gen/baseplan.js';
import { GARAGE, HALL, garageAt, liftAt, offGarage } from '../../gen/garageplan.js';
import { flock, glowSkin, glowsOf } from './air.js';
import { CARS, water } from './cliff.js';
import { COVER, LAMP, cover, sirensOn } from './cover.js';
import { COATS, cart, fireCart, gear, hand, liftCar, mender, parts, plane, stores, tug, weld } from './craft.js';
import { garaged } from './garaged.js';
import { ROUND, beams, bursts, fireworks, lanterns } from './lights.js';
import { MOST, broken, menders } from './mending.js';
import { FIRST_NIGHT, createMood } from './mood.js';
import { createMovers, ease, movingSkin, road, round } from './movers.js';
import { portMoves } from './port.js';
import { WINDOWS } from './skin.js';
import { TAU } from './soup.js';
import { level, offWays, timetable, traffic } from './traffic.js';

const DEG = Math.PI / 180, BIRDS = 110;
const FLOCKS = [[-60, LEVEL - 24, 470, 95], [500, LEVEL + 12, 335, 62]]; // by the lift and the falls, and past the end of the strip, where a take-off goes by
const onGround = (x, z, up = 0.3) => [x, topAt(x, z) + up, z];

const people = (m) => COATS.forEach((coat, k) => m.shape(`hand ${k}`, hand(coat)));
/** What the Garage's crew is at: null with none that stands, else whether something hurt is on its lift. */
const mends = (state) => { const g = state.lots[GARAGE.id]; return !g || g.broken ? null : garaged(state).some((v) => v.on === 'lift' && v.hurt > 0); };
/** By the strip: a crew at the second pad (with a Garage two or three of them are over there: there are no more movers than there were), behind and before the ships that stand there or, with none, round a small plane; a cart; and a tug that tows another plane round. */
function crew(m, state) {
  const { ships } = state, mended = mends(state), here = 7 - (mended === null ? 0 : mended ? 3 : 2);
  const [x, z] = PADS[1], y = topAt(x, z) + 1, K = 0.62;
  people(m); m.shape('plane', plane); m.shape('tug', tug); m.shape('cart 0', cart(0));
  const work = (spot, jobs) => jobs.slice(0, here).forEach(([a, b, coat], i) => m.add(`hand ${coat}`, road([[...spot(a), 0], [...spot(b), 0.2], [...spot(b), 0.5], [...spot(a), 0.7], [...spot(a), 1]]), { period: 13 + 3 * i, phase: i * 0.29, step: 8, size: 0.72 }));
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
/** At the Garage, a crew of two before its doors; and while something hurt is on the lift, the sparks of the work on it, and one more by it. */
function garageCrew(m, state) {
  const mended = mends(state), { level } = state.lots[GARAGE.id];
  if (mended === null) return;
  const lift = liftAt(level), on = (a, b, up = 0.75) => { const [x, z] = garageAt([a, b]); return [x, LEVEL + up, z]; };
  people(m); m.shape('weld', weld);
  const walk = (list, i) => list.forEach(([a, b, coat], j) => m.add(`hand ${coat}`, road([[...a, 0], [...b, 0.24], [...b, 0.52], [...a, 0.76], [...a, 1]]), { period: 17 + 4 * j + i, phase: 0.37 * j, step: 8, size: 0.72 }));
  walk([[on(-3, 25, 0.3), on(9, 24, 0.3), 1], [on(26, 21), on(lift.x + 6, 20.5), 2]], 0);
  if (!mended) return;
  const spark = { at: on(lift.x - 5, lift.z + 3.4, HALL.floor + lift.up + 4.4) };
  m.add('weld', () => spark, { size: 1.3 });
  walk([[on(lift.x - 6, lift.z + 7, HALL.floor + lift.up + 0.4), on(lift.x + 5, lift.z + 7.4, HALL.floor + lift.up + 0.4), 3]], 5);
}
/** At each of the dearest things broken: a repair craft over it that lets parts down, the sparks of the work, and on level ground by it, off the carts' way, the yard's fire cart; at the dearest another with it. */
function mending(m, state, top) {
  const over = menders(state, top), hung = (by, low) => ([x, y, z], i) => (u) => { const a = TAU * (u + i * 0.3), at = [x + 6 * Math.sin(a), y + 1.2 * Math.sin(3 * a), z + 5 * Math.sin(2 * a + 1)], down = ease(4 * Math.sin(3 * a + i)); return { at: [at[0], at[1] - by - low * down, at[2]], yaw: 0.8 * i + 0.5 * Math.sin(a) }; };
  m.shape('mender', mender); m.shape('let down', parts); m.shape('weld', weld); m.shape('fire cart', fireCart); m.shape('cart 0', cart(0));
  over.forEach((at, i) => {
    m.add('mender', hung(0, 0)(at, i), { period: 53, size: 1.15 }); m.add('let down', hung(1.5, 6)(at, i), { period: 53, size: 1.15 });
    for (const [a, b] of [[5, -3], [-6, 4]]) m.add('weld', () => ({ at: [at[0] + a, top(at[0] + a, at[2] + b) + 0.2, at[2] + b] }), { size: 1.2 });
  });
  for (const [n, [x, z, wide]] of broken(state).slice(0, MOST).entries()) {
    const taken = [], carts = n ? 1 : 2;
    for (let d = wide + 6; d < wide + 40 && taken.length < carts; d += 4) for (let k = 0; k < 24 && taken.length < carts; k++) { // on the south side first, where it is seen
      const a = 90 * DEG + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 15 * DEG, p = [x + Math.cos(a) * d, z + Math.sin(a) * d], y = offWays(p, 9) && (!state.lots[GARAGE.id] || offGarage(...p) > 9) && taken.every((q) => Math.hypot(q[0] - p[0], q[2] - p[1]) > 12) ? level(top, p, 6) : null;
      if (y !== null && Math.abs(y - topAt(...p)) < 1) taken.push([p[0], y, p[1]]);
    }
    taken.forEach((at, i) => m.add(i ? 'cart 0' : 'fire cart', () => ({ at, yaw: Math.atan2(x - at[0], z - at[2]) + 0.5 + i }), { size: 1.3 }));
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
  if (state.lots[GARAGE.id]) { garageCrew(m, state); yield; }
  mending(m, state, top); yield;
  return m;
}

const LAY_FOR = 2; // ms of a frame drawn that go to laying what is owed
/** The life of the base: `noise` its noise's picture. `object` goes into its scene. */
export function createLife(noise) {
  const object = new THREE.Group(), city = new THREE.Group(), at = (value) => ({ value }), mood = createMood(WINDOWS.value);
  const light = { uTime: at(0), uWays: at(null), uDusk: at(0), uTall: at(1), uFogTone: at(new THREE.Color()), uHaze: at(new THREE.Vector2(700, 2150)), uShip: at(new THREE.Vector3(0, -999, 0)), uWas: at(new THREE.Vector3(0, -999, 0)) };
  const alarm = { ...light, uTime: at(0), uWays: at(null), uDusk: at(1) }, air = { uTime: light.uTime, uTall: light.uTall, uDusk: light.uDusk, uPower: at(0), uSince: at(0), uClock: at(0) }, feast = { ...air, uPower: at(0), uFull: at(0), uFeast: at(0) };
  const falls = water(noise, light), birds = flock(FLOCKS, BIRDS, light);
  /** All that moves by one picture of ways, and its lamps' glow. */
  const crowd = (by, names) => [Object.assign(new THREE.Mesh(new THREE.BufferGeometry(), movingSkin(noise, { uTime: by.uTime, uWays: by.uWays })), { name: names[0], frustumCulled: false, receiveShadow: true }), Object.assign(new THREE.Points(new THREE.BufferGeometry(), glowSkin(by)), { name: names[1], frustumCulled: false, renderOrder: 9 })];
  const [moving, glow] = crowd(light, ['movers', 'glows']), [hiding, blinks] = crowd(alarm, ['hiding', 'sirens']), sweep = beams([], air), rocketry = fireworks(feast);
  let key = null, still = true, owed = null, owing = null; // key: what is laid; owing: the key of what is under way; owed: the steps of what is to be laid since the base last changed, on Low left till it is High again
  let shown = null, given = null, laid = null, back = false, out = false, sirens = null, posts = 0, rang = false, was = 0; // shown: what `show` was last given; given: the attack on it; laid: what moves at peace; back: whether that comes back, a fight won; out: whether it has, each as it was next at a stop; sirens: { m, at }, those that stand; posts: how much of the alarm's crowd stays
  const step = () => { if (owed.next().done) owed = null; };
  city.add(moving, falls, birds, glow);
  object.add(city, hiding, blinks, sweep, rocketry);
  for (const o of object.children) o.visible = false;
  /** `m`'s movers and lamps, with `lamps` that stand, into `[mesh, points]`, drawn by the picture `by.uWays`; in steps. */
  function* dress(m, [mesh, points], by, lamps = []) {
    const { geometry, ways } = yield* m.finishing(), all = [...lamps.map((l) => [...l, -1]), ...m.list.flatMap(({ name, row }) => m.shapes.get(name).lamps.map((l) => [...l, row]))];
    by.uWays.value?.dispose();
    by.uWays.value = ways;
    for (const [o, g] of [[mesh, geometry], [points, glowsOf(all)]]) { o.geometry.dispose(); o.geometry = g; }
  }
  function* peace({ state, lamps, top }, now) {
    const m = yield* gathering(state, top);
    yield* dress(m, [moving, glow], light, lamps);
    rocketry.geometry.dispose();
    rocketry.geometry = fireworks(feast, lanterns(top)).geometry;
    laid = m;
    key = now;
    if (still && !out) m.since(light.uTime.value);
    out = still;
  }
  function* alarmed({ state, top }) {
    const m = createMovers(), stay = yield* cover(m, state, top);
    yield* dress(m, [hiding, blinks], alarm);
    posts = m.corners(stay);
    sirens = { m, at: sirensOn(top) };
    sweep.geometry.dispose();
    sweep.geometry = beams(sirens.at.map(([x, y, z]) => [x, y + LAMP, z]), air).geometry;
  }
  /** The sirens on what has come down are down with it. */
  function fallen(top) {
    const { position } = sweep.geometry.attributes, each = position.count / sirens.at.length;
    sirens.at.forEach(([x, y, z], n) => {
      if (Math.max(top(x, z), topAt(x, z)) > y - 1.5) return;
      sirens.m.drop(n);
      for (let i = 0; i < each; i++) position.setY(n * each + i, -1e4);
      position.needsUpdate = true;
    });
  }
  /** The end of a fight won is over: what came back of the peace is at its next showing all there. */
  function ended() {
    if (out) laid.since(null);
    back = out = false;
  }
  /** What moves at peace is laid anew if the base has changed since it was. */
  function lay() {
    const { spots, lots, walls, tower, ships, port, posts: hills } = shown.state, now = JSON.stringify([spots, lots, walls, tower, ships, port, hills, grownBy(shown.state)]);
    if (now === (owed ? owing : key)) return;
    owing = now;
    owed = peace(shown, now);
  }
  return {
    object,
    /** As the base stands now: `lamps` those that stand on it, `top` as in gathering. What was laid moves on till `laying` or the frames drawn have laid the new. With an attack on, all of it takes cover. */
    show(state, lamps, top) {
      const { fight } = state;
      shown = { state: { ...state, fight: false }, lamps, top };
      still = Boolean(fight);
      mood.stand(state);
      if (!fight) {
        ended();
        lay();
      } else if (!given) {
        ended();
        owing = null;
        owed = alarmed(shown);
      } else if (back) lay();
      else if (sirens) fallen(top);
    },
    /** What is owed, laid, in steps; on Low none of it. */
    *laying(quality) { while (owed && quality !== 'low') { step(); yield; } },
    /** The attack that is flown over the base now (sim/basefight.js), or null. A new one may find the base as the last left it, not shown again. */
    react(fight) {
      if (fight && fight !== given) {
        if (back) owed = null;
        ended();
        rang = true;
      }
      given = fight;
    },
    /** Whether what moves at peace is out again, though the base was last shown in a fight: it has been won. */
    get back() { return out; },
    /** Each frame drawn: `lamps` 0 by day to 1 by night, `fog` the scene's, `tall` the picture's height in pixels. */
    update(time, { position }, quality, lamps, fog, tall) {
      const high = quality !== 'low', { uTime, uShip, uWas } = light, gone = Math.min(0.1, Math.max(0, time - uTime.value));
      mood.step(time, given);
      const { name } = mood.now, on = name === 'alarm', won = still && name === 'won', over = mood.since(time);
      if (won && !back) { back = true; key = owed = null; lay(); }
      uTime.value = time; light.uTall.value = tall;
      object.visible = high;
      if (!high) return;
      for (const until = performance.now() + LAY_FOR; owed && performance.now() < until;) step();
      city.visible = !still || out;
      hiding.visible = blinks.visible = on && posts > 0;
      if (on) { alarm.uTime.value = Math.min(over, COVER * 0.99); hiding.geometry.setDrawRange(0, over < COVER ? Infinity : posts); }
      const turning = mood.beams(time);
      if (turning && !sweep.visible) air.uSince.value = 0;
      air.uSince.value += gone;
      air.uPower.value += ((turning ? 1 : 0) - air.uPower.value) * (1 - Math.exp(-gone * 3));
      sweep.visible = turning || (on && air.uPower.value > 0.02);
      was = feast.uClock.value;
      feast.uPower.value = mood.rockets;
      feast.uFull.value = still ? FIRST_NIGHT : 0;
      feast.uFeast.value = mood.now.feast;
      feast.uClock.value = still ? mood.sinceWon(time) : time + ROUND;
      rocketry.visible = feast.uPower.value > 0 && !sweep.visible;
      if (!city.visible) return;
      light.uDusk.value = lamps;
      light.uFogTone.value.copy(fog.color); light.uHaze.value.set(fog.near, fog.far);
      uShip.value.copy(position);
      if (uWas.value.distanceToSquared(position) > 300 ** 2) uWas.value.copy(position); else uWas.value.lerp(position, 1 - Math.exp(-gone / 1.2)); // where you lately were
      glow.visible = lamps > 0.02;
    },
    /** What the city was heard to do since last asked: `siren()` as an alarm begins, `rocket(at)` for each that burst. */
    hear(siren, rocket) {
      if (rang) siren();
      rang = false;
      const { value } = feast.uClock;
      if (rocketry.visible && object.visible && value - was < 1) bursts(was, value, feast.uPower.value, rocket, feast.uFull.value);
      was = value;
    },
    rest() { light.uWays.value?.dispose(); alarm.uWays.value?.dispose(); },
  };
}
