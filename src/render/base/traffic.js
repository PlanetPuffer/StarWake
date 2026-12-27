// What flies and drives about Cairn at peace, and where it goes (the timetable, timetable.js, says when). No lane, no row and nothing round
// and round: a ferry comes in along the cliff to the lift's bridge, haulers set crates down in the yard, skiffs and shuttles go from roof to field
// to far top, pairs and a plane pass over from cloud to cloud, carts go from door to door.
import { CARTWAYS, DOME_REACH, LEVEL, SPOTS, STRIP, offWay, topAt } from '../../gen/baseplan.js';
import { BRIDGE, berthBy } from './cliff.js';
import { cart, crate, cutter, ferry, hauler, plane, shuttle, skiff } from './craft.js';
import { BEAT, ROUND, ROWS, beside, lay, placed, wayFrom } from './timetable.js';
import { TAU } from './soup.js';

const DEG = Math.PI / 180, AWAY = 1850; // how far off, in cloud and haze, a craft is gone from sight
const polar = (deg, r) => [Math.cos(deg * DEG) * r, Math.sin(deg * DEG) * r];

/** How high (x, z) lies on what stands there, or null where `r` round it is not level. `rough`: how much is level enough; `top(x, z)`: the highest thing at a place (shade.js). */
export function level(top, [x, z], r, rough = 0.9) {
  let low = Infinity, high = -Infinity;
  for (let a = -r; a <= r; a += 1.1) for (let b = -r; b <= r; b += 1.1) {
    if (Math.hypot(a, b) > r) continue;
    const y = Math.max(top(x + a, z + b), topAt(x + a, z + b));
    low = Math.min(low, y); high = Math.max(high, y);
  }
  return high - low < rough ? high : null;
}
/** Whether (x, z) lies `by` off the carts' ways. */
export const offWays = ([x, z], by) => CARTWAYS.every((way) => offWay(way, x, z) > by);

/** Where a craft may come down: [x, z, the room it needs round it]; and another such place, where a dome or a building may come to stand on the first. */
const LEDGES = {
  south: [polar(90, 60)], ledgeE: [polar(30, 60)], low: [polar(12, 112)], ledgeS: [polar(120, 86)], ledgeW: [polar(156, 112)], ledgeN: [polar(240, 86)], back: [polar(318, 112)], high: [[...polar(282, 60), 7.8]],
  foot: [polar(60, 110), polar(60, 60)],
};
const FIELDS = {
  yardW: [[-216, -109, 14], [-430, -40, 14]], yardN: [[-56, -140, 10], [10, -440, 10]], yardS: [[80, 125, 15.5], [430, 40, 15.5]], yardC: [[-253, -57, 10], [-480, -110, 10]], corner: [[-249, 65, 14], [-440, 60, 14]], shade: [[-139, 65, 10], [-400, 10, 10]],
  outNN: [[20, -285, 7], [60, -400, 7]], outNW: [[-35, -290, 10], [-50, -480, 10]], outW: [[-150, -260, 10], [-330, -260, 10]],
  bridge: [[...BRIDGE, 7]], rockE: [[147, 326, 7]], rockW: [[-130, 335, 7]], brinkW: [[-206, 344, 11]], brinkE: [[168, 372, 12]], port: [[-86, 362, 9]],
};
/** The landing grounds and the tops beyond, bare for good: [x, y, z]. */
const OPEN = { east: [580, null, -80], eastA: [520, null, 0], eastB: [500, null, -60], northE: [130, null, -540], westS: [-545, null, 60], westA: [-500, null, 0], topE: [1150, 242, 100] };
/** What of the plateau a tree must leave to them: [x, z, how far round]. */
export const STANDS = [...Object.values(FIELDS).flat().map(([x, z, r]) => [x, z, r + 10]), ...Object.values(OPEN).map(([x, , z]) => [x, z, 24])];
/** How a hauler stands over its crate, wherever it was set down. */
const CRATES = { yardW: 0.7, port: 1.8, yardS: 0.9, topE: 2.4 };
const domesOf = ({ spots }) => SPOTS.filter(({ id }) => spots[id]?.id === 'generator' && !spots[id].broken);
/** The first of `marks` with level ground within `off` of it over `top`, clear of `domes` and the carts' ways, else the last as it is: [x, y, z]. */
function landing(marks, off, top, domes) {
  for (const [x, z, r = 7] of marks) for (let d = 0; d <= off; d += 2) for (let a = 0; a < (d ? 12 : 1); a++) {
    const p = [x + Math.cos((a / 12) * TAU) * d, z + Math.sin((a / 12) * TAU) * d];
    if (domes.some((o) => Math.hypot(p[0] - o.x, p[1] - o.z) < DOME_REACH + 12) || !offWays(p, r + 2)) continue;
    const y = level(top, p, r, z > 300 ? 1.6 : 0.9); // (the rock by the strip is rougher)
    if (y !== null) return [p[0], y + 0.1, p[1]];
  }
  const [x, z] = marks.at(-1);
  return [x, Math.max(top(x, z), topAt(x, z)) + 0.1, z];
}
/** The places a flight of `state` over `top` goes between, by name: { at }, and `yaw` where a craft must stand one way. */
function places(state, top) {
  const domes = domesOf(state), out = { bridgeE: { at: berthBy(1) }, bridgeW: { at: berthBy(-1) } };
  for (const [name, [x, y, z]] of Object.entries(OPEN)) out[name] = { at: [x, (y ?? topAt(x, z)) + 0.1, z] };
  for (const [list, off] of [[LEDGES, 14], [FIELDS, 6]]) for (const [name, marks] of Object.entries(list)) out[name] = { at: landing(marks, off, top, domes) };
  for (const name in CRATES) out[name].yaw = CRATES[name];
  return out;
}
/** Where craft may come down between the town's terraces, [x, y, z]: no tree is planted there. */
export const landings = (state, top) => Object.values(LEDGES).map((marks) => landing(marks, 14, top, domesOf(state)));
/** Out of sight on bearing `leaves`, and back from `returns` later. */
const gone = (leaves, returns = leaves) => ({ leaves, returns });

// Each craft: how fast it goes, how steeply it climbs, the room it takes, the key it begins at, and its round: [where it is, its share of the time
// spent waiting there, how high over the plateau it goes on from there, …by way of (x, z)]; `carry`: with its crate.
const FERRY = { fast: 27, slope: 0.28, room: 26, size: 1.9, soft: 8 }, HAULER = { fast: 22, slope: 0.55, room: 14, size: 1.2, soft: 6 }, SKIFF = { fast: 40, slope: 0.42, room: 10, size: 2.2, soft: 7 }, SHUTTLE = { fast: 19, slope: 0.8, room: 7, size: 1.6, soft: 5 };
export const FLIGHTS = [
  { ...FERRY, what: 'ferry', from: 940, round: [['bridgeE', 4, 84, [-150, 500], [-430, 330]], ['westS', 3, 96, [-330, 150], [-140, 250], [30, 320]], ['bridgeE', 4, 90, [90, 560]], [gone(62, 25), 2, 120, [900, 520], [420, 440], [150, 470]]] },
  { ...FERRY, what: 'ferry', from: 410, round: [['east', 4, 112, [380, 30], [170, 170], [40, 320]], ['bridgeW', 3, 96, [-330, 330]], [gone(166, 350), 3, 150, [950, -170]]] },
  { ...FERRY, what: 'ferry', from: 300, fast: 25, round: [['northE', 4, 124, [60, -330], [210, -150], [170, 60], [80, 290], [30, 460]], [gone(84, 338), 2, 130, [760, -380]]] },
  { ...HAULER, what: 'hauler', from: 130, round: [['port', 3, 60, 'carry', [-150, 220], [-190, 20]], ['yardW', 3, 52, [-230, -20]], ['corner', 3, 56, [-230, 0]], ['yardW', 2, 68, 'carry', [-290, 40], [-250, 230]]] },
  { ...HAULER, what: 'hauler', from: 220, fast: 26, round: [['topE', 4, 108, 'carry', [700, -60], [340, -60], [170, 20]], ['yardS', 3, 58, [140, 190], [160, 290]], ['brinkE', 3, 60, [90, 300]], ['yardS', 3, 92, 'carry', [180, 0], [420, -110]]] },
  // Pairs, `pair` where the second keeps, and a plane: from cloud to cloud, over the roofs or high up.
  { ...SKIFF, what: 'skiff 1', from: 210, fast: 50, room: 33, pair: [22, 3, 15], round: [[gone(155, 236), 3, 58, [-420, 260], [-210, 60], [-60, -160], [60, -420]], [gone(284, 330), 4, 74, [420, -260], [150, -90], [40, 130], [-40, 380]]] },
  { ...SKIFF, what: 'cutter', size: 1.7, from: 720, fast: 62, room: 40, pair: [-29, 7, 20], round: [[gone(72, 20), 4, 214, [60, 420], [-110, 60], [-330, -120]], [gone(190, 128), 5, 196, [-330, 420], [-110, 90], [140, -260]], [gone(312, 340), 5, 226, [420, -160], [40, -120], [-260, -260]], [gone(215, 60), 4, 206, [160, 420], [-10, 130], [-220, 40]]] },
  { ...SKIFF, what: 'plane', size: 2, from: 720, fast: 54, room: 12, round: [[gone(350, 262), 4, 158, [-160, -420], [80, -120], [430, -130]], [gone(325, 138), 5, 176, [-380, 330], [-150, 0], [60, -330]]] },
  { ...SKIFF, what: 'skiff 0', from: 600, round: [['brinkW', 3, 96, [-420, 400]], [gone(172, 224), 1, 110, [-620, -520]], ['outW', 3, 58, [-90, -330]], ['yardN', 3, 74, [-150, -40], [-120, 190]]] },
  { ...SKIFF, what: 'skiff 1', from: 120, round: [[gone(106, 247), 1, 96, [-330, -560], [-190, -110]], ['shade', 3, 84, [-90, 150], [30, 210], [50, 400]]] },
  { ...SKIFF, what: 'skiff 2', from: 490, fast: 44, round: [['eastA', 3, 62, [330, -60], [190, 60], [100, 240], [80, 420]], [gone(58, 31), 1, 104, [640, 470], [90, 400], [20, 240], [140, -40], [290, -120]]] },
  { ...SKIFF, what: 'skiff 1', from: 230, round: [['yardC', 3, 56, [-120, -160], [60, -150], [230, -70]], ['eastB', 3, 74, [760, -120]], [gone(352, 283), 1, 104, [60, -620], [-190, -330]]] },
  { ...SKIFF, what: 'skiff 0', from: 520, fast: 37, round: [['westA', 3, 70, [-330, 70], [-150, 170], [30, 240], [110, 350]], [gone(98, 142), 2, 118, [-520, 420]]] },
  { ...SKIFF, what: 'skiff 2', from: 640, round: [['outNW', 3, 78, [-100, -110], [-110, 90], [-40, 260], [-60, 480]], [gone(104, 128), 2, 88, [-330, 330], [-230, 20], [-160, -170]]] },
  { ...SHUTTLE, what: 'shuttle 0', from: 20, round: [['south', 3, 64, [-20, 190]], ['bridge', 3, 52, [-170, 250]], ['ledgeW', 2, 60, [-90, 110]]] },
  { ...SHUTTLE, what: 'shuttle 1', from: 670, round: [['ledgeE', 3, 72, [110, 90], [150, 190]], ['rockE', 3, 58, [60, 250]], ['foot', 3, 64]] },
  { ...SHUTTLE, what: 'shuttle 2', from: 230, round: [['ledgeN', 3, 58, [-120, -230]], ['outNN', 3, 66, [120, -190]], ['back', 3, 54, [20, -110]]] },
  { ...SHUTTLE, what: 'shuttle 0', from: 920, round: [['high', 3, 62, [160, -60]], ['low', 3, 50, [150, -120], [40, -190]]] },
  { ...SHUTTLE, what: 'shuttle 1', from: 430, round: [['rockW', 3, 62, [-230, 230]], ['ledgeS', 2, 58, [-60, 190]]] },
];
const ALOFT = 0.68; // of the round, about how much of it a craft spends on its way: it goes its round as often as that asks
const WIDE = 456, CELL = 6, SIDE = (2 * WIDE) / CELL; // what the base stands on, and the squares it is looked at in
/** The highest thing in each square of the base: a mast between two looks at `top` would be missed. */
function talls(top) {
  const map = new Float32Array(SIDE * SIDE).fill(-Infinity);
  for (let i = 0; i < SIDE * 5; i++) for (let j = 0; j < SIDE * 5; j++) { const k = Math.floor(i / 5) * SIDE + Math.floor(j / 5), y = top((j + 0.5) * (CELL / 5) - WIDE, (i + 0.5) * (CELL / 5) - WIDE); if (y > map[k]) map[k] = y; }
  return map;
}
/** The ways each flight takes from stop to stop: over all that stands, round the tower and the domes. */
function* flown(state, top) {
  const at = places(state, top), domes = domesOf(state);
  yield null;
  const tall = talls(top), square = (v) => Math.min(SIDE - 1, Math.max(0, Math.floor((v + WIDE) / CELL)));
  const over = (wide) => (x, z) => {
    if (Math.hypot(x, z) > 800) return 290; // the tops beyond, and what grows on them
    let y = topAt(x, z) + 24;
    for (let i = square(z - wide), last = square(z + wide); i <= last; i++) for (let j = square(x - wide), end = square(x + wide); j <= end; j++) y = Math.max(y, tall[i * SIDE + j] + 13);
    for (const d of domes) y = Math.max(y, LEVEL + Math.sqrt(Math.max(0, (DOME_REACH + 12) ** 2 - Math.max(0, Math.hypot(x - d.x, z - d.z) - wide * 0.7) ** 2)));
    return y;
  };
  yield null;
  for (const f of FLIGHTS) {
    const least = over(f.room > 20 ? f.room : Math.max(8, f.room)), round = { domes: domes.map(({ x, z }) => [x, z, DOME_REACH + 12]), tower: [0, 0, f.pair ? 60 + f.room : 60], barred: (x, z) => x > 180 && Math.abs(z - STRIP.z) < 60 };
    // Its round laid twice, not quite alike: it goes them by turns.
    const rounds = [0, 1].map((turn) => f.round.map(([where, wait, high, ...rest], i) => {
      const next = f.round[(i + 1) % f.round.length][0], y = LEVEL + high * (1 + 0.16 * turn), aside = [turn * 34 * Math.sin(i * 2.4 + f.from), turn * 34 * Math.cos(i * 2.4 + f.from)];
      const end = (w, deg) => (w.leaves === undefined ? at[w] : { at: [polar(deg, AWAY)[0], y, polar(deg, AWAY)[1]], gone: true }), via = rest.filter(Array.isArray).map(([x, z]) => [x + aside[0], z + aside[1]]);
      return { keys: wayFrom(end(where, where.returns), end(next, next.leaves), { ...f, high: y, via, over: least, ...round }), wait, gone: where.leaves !== undefined, carry: rest.includes('carry') };
    }));
    yield { ...f, rounds, times: Math.max(1, Math.round((ALOFT * ROUND) / rounds[0].reduce((n, { keys }) => n + keys.length, 0))) };
  }
}
/** The crate a hauler carries on some of its ways, and leaves where it last set it down. */
function load({ keys, trips }) {
  const lifted = new Set(trips.flatMap((t) => (t.carry ? t.keys.map((k) => k.at) : [])));
  let last = null;
  const out = new Array(keys.length);
  for (let k = 0; k < 2 * keys.length; k++) { const p = keys[k % keys.length]; if (lifted.has(p.at)) last = p; out[k % keys.length] = last ?? p; }
  return out;
}

// The carts: which way each takes, the key it begins at, and where it stops, in rounds of that way.
const CARTS = [
  [0, 0, [0.02, 0.3, 0.83, 1.18, 1.61]], [0, 300, [0.41, 0.68, 1.12, 1.9, 2.24]], [0, 560, [0.13, 0.55, 0.94, 1.36]], [0, 840, [0.74, 1.05, 1.52, 2.07, 2.43]],
  [1, 60, [0.05, 0.22, 0.47, 0.81]], [1, 190, [0.33, 0.52, 0.92, 1.14]], [1, 370, [0.62, 0.88, 1.24, 1.41]], [1, 490, [0.16, 0.39, 0.7, 0.97]], [1, 700, [0.44, 0.77, 1.03, 1.29]], [1, 880, [0.9, 1.11, 1.56, 1.72]],
];
/** How far off the middle of its road a cart stands. */
export const BAY = 7;
const KERB = 16; // the way it takes to get there
/** A way of the carts as a line one can measure along: `at(d)`: [x, z] at `d`, `aside` off it to the right. */
function road(points) {
  const legs = points.map((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), long = legs.reduce((a, b) => a + b, 0);
  const on = (d) => { let r = ((d % long) + long) % long, i = 0; while (r > legs[i] && i < legs.length - 1) r -= legs[i++]; const p = points[i], q = points[(i + 1) % points.length]; return [p[0] + ((q[0] - p[0]) * r) / legs[i], p[1] + ((q[1] - p[1]) * r) / legs[i]]; };
  return { long, at(d, aside) { const [p, q, o] = [on(d - 4), on(d + 4), on(d)], n = Math.hypot(q[0] - p[0], q[1] - p[1]); return [o[0] - ((q[1] - p[1]) / n) * aside, o[1] + ((q[0] - p[0]) / n) * aside]; } };
}
function* driven(top) {
  const roads = CARTWAYS.map(road), high = (x, z) => topAt(x, z) + 0.3, taken = [];
  for (const [n, [w, from, shares]] of CARTS.entries()) {
    const { long, at } = roads[w], bays = [];
    for (const share of shares) { // the first place by the road from there that is clear
      let bay = null;
      for (let d = 0; d < 110 && !bay; d += 5) for (const side of [BAY, -BAY]) {
        const free = [-16, -12, -8, -4, 0, 4, 8, 12, 16].every((e) => { const p = at(share * long + d + e, side * (1 - Math.abs(e) / KERB)), y = level(top, p, 4.8); return y !== null && Math.abs(y - topAt(...p)) < 0.6 && (e || offWays(p, BAY - 1.2)); }), p = at(share * long + d, side);
        if (!bay && free && taken.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 12)) { bay = { d: share * long + d, side }; taken.push(p); }
      }
      if (bay) bays.push(bay);
    }
    if (bays.length < 2) continue;
    const rounds = Math.ceil((bays.at(-1).d - bays[0].d) / long), aside = (d, { d: at_, side }) => side * Math.max(0, 1 - Math.abs(d - at_) / KERB);
    const trips = bays.map((a, i) => {
      const b = i < bays.length - 1 ? bays[i + 1] : { ...bays[0], d: bays[0].d + rounds * long }, via = [];
      for (let d = a.d + 3; d < b.d - 2; d += 3) via.push(at(d, aside(d, a) + aside(d, b)));
      const end = (o) => { const [x, z] = at(o.d, o.side); return { at: [x, high(x, z), z] }; };
      return { keys: wayFrom(end(a), end(b), { fast: 8.5 + (n % 4) * 0.8, via, ground: high, soft: 2 }), wait: 2 + ((n * 3 + i * 5) % 4) };
    });
    yield { what: `cart ${n % 6}`, drives: true, from, size: 1.15, room: 0, rounds: [trips], times: 2 };
  }
}

/** All of it over `state`, laid into one timetable: each { what, size, keys, … }; in steps. */
export function* timetable(state, top) {
  const sky = [];
  for (const crowd of [flown(state, top), driven(top)]) for (const craft of crowd) {
    // It goes its round as often as its `times`, the waits of no two alike; once less where that leaves it no room among the others.
    for (let n = craft?.times ?? 0; n > 0; n--) if (lay(sky, { ...craft, trips: Array.from({ length: n }, (_, k) => craft.rounds[k % craft.rounds.length].map((t, i) => ({ ...t, wait: t.wait * (0.7 + 0.2 * ((k * 2 + i) % 4)) }))).flat() })) break;
    yield;
  }
  return sky;
}
const DRAWN = { ferry: () => ferry, hauler: () => hauler, cutter: () => cutter, plane: () => plane, skiff, shuttle, cart };
/** Puts what `sky` has into the crowd `m` (movers.js). */
export function traffic(m, sky) {
  const add = (what, draw, craft, size) => { m.shape(what, draw); m.add(what, placed(craft), { period: ROUND * BEAT, rows: ROWS, size }); };
  for (const craft of sky) {
    const [kind, k] = craft.what.split(' ');
    add(craft.what, DRAWN[kind](Number(k)), craft, craft.size);
    if (craft.pair) add(craft.what, DRAWN[kind](Number(k)), { ...craft, keys: beside(craft, craft.pair) }, craft.size);
    if (kind === 'hauler') add(`load ${craft.from % 3}`, (c) => crate(c, [0, 0, 0], [4.4, 3.6, 9], craft.from), { ...craft, keys: load(craft) }, craft.size);
  }
}
