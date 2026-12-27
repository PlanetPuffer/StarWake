// What floats over a gas giant besides its works (gasworks.js): which kinds there are, where each stands or the way it goes, how
// it hangs at a moment, how one shot down falls, and what of each is solid. Plain data, the sim's (sim/gasfloats.js) as much as
// the view's (render/gasgiant/floats.js); their shapes are shipkit/gasfloats.js's. A unit is UNIT of the world's, as a works'.
import { createRng } from '../core/rng.js';
import { block, hullSolids, post, rod } from './gasworks.js';

/** The kinds, and how many there are of each at the most (a planet with no room for one has one fewer). */
export const FLOAT_KINDS = Object.freeze({
  waybuoy: 5,    // a lift cell with a mast and a lamp, tethered: they mark the ways between the works
  balloon: 3,    // a sounding balloon, high up, its cable down into the cloud
  gasbarge: 4,   // under its own cell, one of a line that carries gas from a works to the loading station and on
  station: 1,    // the loading station, cargo pods strung under its arms
  spentworks: 1, // a works long given up, half sunk
  flaretower: 2, // a tall spar that burns gas off
});

/** How far each reaches across, in the world's units: what keeps the others, and lightning, off it. */
export const FLOAT_REACH = Object.freeze({ waybuoy: 14, balloon: 26, gasbarge: 36, station: 112, spentworks: 130, flaretower: 32 });

/** The two strings of pods under each of the loading station's arms: `[x along the arm, how many, how far down the first hangs]`. */
export const PODS = Object.freeze([[-9.2, 3, 1.5], [-6.2, 2, 2.1], [6.0, 3, 1.2], [9.0, 2, 1.7]].map(Object.freeze));
export const POD = Object.freeze({ r: 0.52, high: 1.3, apart: 1.75 });
/** The station's round gas tanks, at each corner of its deck. */
export const BALL = Object.freeze({ at: [3.9, 1.7, 3.9], r: 1.75 });
/** A flare tower's height, and where its flame stands. */
export const TOWER = Object.freeze({ high: 21, flame: [0, 22.6, 0] });

const ball = (x, y, z, r) => [post(x, z, r, y - r * 0.55, y + r * 0.55), post(x, z, r * 0.72, y - r, y + r)];
const SOLIDS = {
  waybuoy: [post(0, 0, 1.15, 1.5, 3.3), post(0, 0, 0.8, 0.8, 4.0), post(0, 0, 0.75, -1.3, 0.5), post(0, 0, 0.16, 4.0, 7.0)],
  balloon: [post(0, 0, 2.3, 4.6, 6.6), post(0, 0, 1.75, 3.5, 7.7), post(0, 0, 0.7, -0.7, 0.8)],
  gasbarge: [rod([0, 1.75, -2.1], [0, 1.75, 2.1], 1.3), rod([0, 1.75, -3.0], [0, 1.75, 3.0], 0.9), block(0, 0, 0.85, 3.0, -1.0, -0.1), block(0, -2.45, 0.62, 0.7, -0.1, 0.62)],
  station: [
    post(0, 0, 3.6, -0.6, 0), post(0, 0, 2.4, -1.9, -0.6), post(0, 0, 1.2, 0, 5), post(0, 0, 2.1, 5, 6.4), post(0, 0, 0.15, 6.4, 9.4),
    ...[-1, 1].flatMap((x) => [-1, 1].flatMap((z) => ball(x * BALL.at[0], BALL.at[1], z * BALL.at[2], BALL.r))),
    ...[-1, 1].flatMap((s) => [block(s * 6.9, 0, 3.7, 0.55, -0.55, 0.45), block(s * 10.7, 0, 0.8, 1.5, -0.7, 0.7)]),
    ...PODS.flatMap(([x, n, down]) => Array.from({ length: n }, (_, i) => post(x, 0, POD.r, -0.55 - down - i * POD.apart - POD.high, -0.55 - down - i * POD.apart))),
  ],
  spentworks: [
    ...[0, 0.5, 1].map((k) => block(0, 0, 7.5 - 2.2 * k, 6.5 - 2.2 * (1 - k), -0.7, 0)),
    block(0, 0, 6.4, 5.4, -1.2, -0.7), block(0, 0, 5.2, 4.4, -1.8, -1.2), block(0, 0, 3.4, 3, -3, -1.8),
    rod([-9.7, 1.9, -8.2], [-9.7, 1.9, -0.6], 1.8), rod([-9.5, 1.0, 0.9], [-9.5, 0.5, 7.6], 1.35),
    block(0, 0, 1.6, 1.6, 0, 3.4), block(0, 0, 1.25, 1.25, 3.4, 5.4), rod([1.1, 5.6, 0.1], [5.2, 1.7, 1.2], 0.75),
    post(-4.7, -1.3, 1, 0, 2.7), rod([-5.6, 0.95, 2.0], [-3.2, 0.95, 3.2], 1), block(4.7, 3.6, 1.35, 1.5, 0, 1.55),
  ],
  flaretower: [post(0, 0, 2.7, 0.1, 1.7), block(0, 0, 1.35, 1.35, 1.7, 8), block(0, 0, 1.0, 1.0, 8, 15), post(0, 0, 1.75, 14.7, 15.1), block(0, 0, 0.7, 0.7, 15, TOWER.high), post(0, 0, 0.4, TOWER.high, 22.2)],
};
/** The balls, `at` and `r` in its own units, by which a blast or a beam finds one that can be shot down. */
export const FLOAT_BALLS = Object.freeze({
  waybuoy: [{ at: [0, 2.35, 0], r: 1.4 }, { at: [0, -0.5, 0], r: 0.95 }],
  balloon: [{ at: [0, 5.6, 0], r: 2.55 }, { at: [0, 3.6, 0], r: 1.7 }, { at: [0, 0, 0], r: 1 }],
  gasbarge: [...[-2.1, 0, 2.1].map((z) => ({ at: [0, 1.75, z], r: 1.45 })), ...[-2.2, -0.7, 0.8, 2.3].map((z) => ({ at: [0, -0.45, z], r: 1.05 }))],
});
/** What a ship or a shot strikes on a float of `kind`, as sim/boss.js hullOf takes it, in world units about its middle. */
export const floatSolids = (kind) => hullSolids(SOLIDS[kind]);

const START = 270;          // none this near where you come in
const EDGE = 1080;          // nor this far out
const OFF_WORKS = 215;      // nor this near a works' middle: the runs in on its decks stay open
const OFF_WAY = 100;        // the barges' way keeps this far from every other float's reach…
const PAST = 185;           // …and passes a works, or the station, so far from its middle
const TURNS = 200;          // tries for a place
const STATIONS = 12;        // places tried for the loading station, till a line of barges can pass it
const UNDER = 130;          // the barges go by so near under where you come in, no nearer
/** The barges' way: units a second between stops, seconds at each, the gaps from one barge to the next. */
const BARGES = Object.freeze({ speed: 13, rest: 10, gap: [84, 128] });
const smooth = (t) => t * t * (3 - 2 * t);

/**
 * The closed way round the outsides of three places `at` (`{ x, z }` each), `PAST` from each, as a belt runs round three wheels: points some
 * 12 apart with how far along each is, how `long` it is, and its `stops`, the middle of its turn about each: `{ pts, long, stops }`.
 */
function beltRound(at) {
  const [a, b, c] = at, turned = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x) > 0 ? at : [a, c, b]; // always the one way round
  // Off each side of the three, square to it, outwards.
  const outs = turned.map((p, i) => { const q = turned[(i + 1) % 3]; return Math.atan2(-(q.x - p.x), q.z - p.z); });
  const pts = [], stops = [];
  let long = 0;
  const to = (x, z) => { const last = pts.at(-1); if (last) long += Math.hypot(x - last.x, z - last.z); if (!last || Math.hypot(x - last.x, z - last.z) > 1e-3) pts.push({ x, z, at: long }); };
  const run = (x, z) => { const { x: x0, z: z0 } = pts.at(-1), n = Math.max(1, Math.round(Math.hypot(x - x0, z - z0) / 12)); for (let k = 1; k <= n; k++) to(x0 + ((x - x0) * k) / n, z0 + ((z - z0) * k) / n); };
  turned.forEach((p, i) => {
    const from = outs[(i + 2) % 3], round = ((outs[i] - from) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), n = 2 * Math.max(1, Math.round((round * PAST) / 24));
    for (let k = 0; k <= n; k++) {
      const w = from + (round * k) / n, x = p.x + Math.cos(w) * PAST, z = p.z + Math.sin(w) * PAST;
      if (k === 0 && pts.length) run(x, z); else to(x, z);
      if (k === n / 2) stops.push(long);
    }
  });
  run(pts[0].x, pts[0].z);
  pts.pop(); // back where it began
  return { pts, long, stops };
}

/** The place `s` along `way` (any number: it is closed), into `out`: x, z and the yaw of a barge that heads along it. */
function along(way, s, out) {
  const { pts, long } = way, d = ((s % long) + long) % long;
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (pts[mid].at <= d) lo = mid; else hi = mid - 1; }
  const a = pts[lo], b = pts[(lo + 1) % pts.length], c = pts[(lo + 2) % pts.length], len = (lo + 1 < pts.length ? b.at : long) - a.at, k = len > 0 ? (d - a.at) / len : 0;
  out.x = a.x + (b.x - a.x) * k;
  out.z = a.z + (b.z - a.z) * k;
  const one = Math.atan2(-(b.x - a.x), -(b.z - a.z)), two = Math.atan2(-(c.x - b.x), -(c.z - b.z));
  out.yaw = one + Math.atan2(Math.sin(two - one), Math.cos(two - one)) * k;
  return out;
}
/** How far along its way the line's first barge is at `time`: under way between stops, easing in and out of each. */
function ranTo({ stops, long, round }, time) {
  const rounds = Math.floor(time / round);
  let t = time - rounds * round;
  for (let i = 0; i < stops.length; i++) {
    const from = stops[i], far = (stops[i + 1] ?? long + stops[0]) - from, takes = (far / BARGES.speed) * 1.5;
    if (t < BARGES.rest) return rounds * long + from;
    t -= BARGES.rest;
    if (t < takes) return rounds * long + from + far * smooth(t / takes);
    t -= takes;
  }
  return (rounds + 1) * long + stops[0];
}

/**
 * What floats over the gas giant of `seed` besides `works` (gasworks.js planWorks): `[{ kind, x, y, z, yaw, phase, way?, behind? }]`,
 * `y` over the cloud's level; a barge has the `way` its line goes and how far `behind` its head it is.
 */
export function planFloats(seed, works) {
  const r = createRng(seed).fork('gas floats'), out = [];
  const far = (x, z, room) => Math.hypot(x, z) > START + room && Math.hypot(x, z) < EDGE && works.every((w) => Math.hypot(w.x - x, w.z - z) > OFF_WORKS + room) && out.every((o) => Math.hypot(o.x - x, o.z - z) > room + FLOAT_REACH[o.kind] + 60);
  /** One more of `kind`, `y` over the cloud, at the first of `spots` with room for it. */
  const add = (kind, [low, high], spot, more = {}) => {
    for (let k = 0; k < TURNS; k++) {
      const [x, z] = spot();
      if (!far(x, z, FLOAT_REACH[kind])) continue;
      out.push({ kind, x, y: r.range(low, high), z, yaw: r.range(0, Math.PI * 2), phase: r.range(0, 100), ...more });
      return out.at(-1);
    }
    return null;
  };
  const about = (at, near, reach) => () => { const a = r.range(0, Math.PI * 2), d = r.range(near, reach); return [at.x + Math.sin(a) * d, at.z + Math.cos(a) * d]; };
  const anywhere = about({ x: 0, z: 0 }, START, 1000);

  const home = works.find((w) => w.top === 'quay') ?? works[0];
  let way = null; // the station stands where the line of barges can come by it, if there is such a place
  for (let k = 0; k < STATIONS && !way; k++) {
    if (k > 0) out.pop();
    const station = add('station', [118, 142], about(home, 330, 520));
    way = station && bargeWay(r, works, home, station);
  }
  if (way) {
    let behind = 0;
    for (let i = 0; i < FLOAT_KINDS.gasbarge; i++) {
      out.push({ kind: 'gasbarge', x: 0, y: way.y + r.range(-5, 5), z: 0, yaw: 0, phase: r.range(0, 100), way, behind });
      behind += r.range(...BARGES.gap);
    }
  }
  const clearOfWay = (spot, room) => () => {
    for (let k = 0; k < 20; k++) { const p = spot(); if (!way || way.pts.every((q) => Math.hypot(q.x - p[0], q.z - p[1]) > room)) return p; }
    return [0, 0]; // no room: refused as too near where you come in
  };
  add('spentworks', [26, 34], clearOfWay(anywhere, FLOAT_REACH.spentworks + OFF_WAY));
  for (let i = 0; i < FLOAT_KINDS.flaretower; i++) add('flaretower', [4, 10], clearOfWay(anywhere, FLOAT_REACH.flaretower + OFF_WAY));
  // The buoys lie along the way from one works to the next, off to a side of it, one or two to each.
  for (let i = 0; i < FLOAT_KINDS.waybuoy; i++) {
    const a = works[i % works.length], b = works[(i % works.length + 1) % works.length], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
    add('waybuoy', [66, 118], clearOfWay(() => {
      const t = r.range(0.3, 0.7), side = r.range(18, 62) * (r.chance(0.5) ? 1 : -1);
      return [a.x + dx * t + (dz / l) * side, a.z + dz * t - (dx / l) * side];
    }, 60));
  }
  for (let i = 0; i < FLOAT_KINDS.balloon; i++) add('balloon', [185, 250], clearOfWay(anywhere, 60));
  return out;
}

/** The way of the line of barges: round by the works `home`, the `station` and another works. Null where another works, or the place you come in, is in it. */
function bargeWay(r, works, home, station) {
  for (const other of works) {
    if (other === home) continue;
    const way = beltRound([home, station, other]);
    if (!way.pts.every((p) => Math.hypot(p.x, p.z) > UNDER && works.every((w) => Math.hypot(w.x - p.x, w.z - p.z) > PAST - 5))) continue;
    return { ...way, round: way.stops.length * BARGES.rest + (way.long / BARGES.speed) * 1.5, y: r.range(92, 112), from: r.range(0, 400) };
  }
  return null;
}

const DEG = Math.PI / 180;
/** How much each kind sways: across, up and down, and over (degrees). */
const SWAY = Object.freeze({
  waybuoy: [3, 3.5, 4], balloon: [7, 6, 3], gasbarge: [0, 2, 1.6], station: [2.5, 3, 1.2], spentworks: [1.5, 2.5, 1], flaretower: [2, 2, 1.8],
});
const LIES = Object.freeze({ pitch: 7 * DEG, roll: -23 * DEG }); // the spent works, over to the side its cells are gone from
const _way = {};
/** How `f` of planFloats hangs at `time`: `{ x, y, z, yaw, pitch, roll }` (gasworks.js turnOf), written into `out`. */
export function floatAt(f, time, out = {}) {
  const t = time + f.phase * 10, [across, up, over] = SWAY[f.kind];
  let { x, z, yaw } = f;
  if (f.way) ({ x, z, yaw } = along(f.way, ranTo(f.way, time + f.way.from) - f.behind, _way));
  out.x = x + across * Math.sin(t * 0.13);
  out.z = z + across * Math.sin(t * 0.097 + 2);
  out.y = f.y + up * Math.sin(t * 0.21 + 1) + up * 0.35 * Math.sin(t * 0.47);
  out.yaw = yaw + (f.way ? 0 : 2.5 * DEG * Math.sin(t * 0.06));
  out.pitch = over * 0.7 * DEG * Math.sin(t * 0.27 + 0.7);
  out.roll = over * DEG * Math.sin(t * 0.19);
  if (f.kind === 'spentworks') { out.pitch += LIES.pitch; out.roll += LIES.roll; }
  return out;
}

/** One shot down falls so fast, in units a second each second, and never faster than `most`; it is gone `under` the cloud's level. */
export const FALL = Object.freeze({ pull: 16, most: 62, under: 80 });
/** How far down it is `t` seconds after it was shot down. */
export function fallen(t) {
  const reach = FALL.most / FALL.pull;
  return t < reach ? 0.5 * FALL.pull * t * t : FALL.most * (t - reach / 2);
}
/** How `f`, shot down at `fell`, lies at `time`: from where it hung then it sinks and rolls over, into `out`. */
export function fallAt(f, fell, time, out = {}) {
  const t = Math.max(0, time - fell), over = Math.min(t * t * 0.09, 1.5);
  floatAt(f, fell, out);
  out.y -= fallen(t);
  out.pitch += over * (f.phase % 2 < 1 ? 1 : -0.7);
  out.roll += over * (f.phase % 3 < 1.5 ? 0.8 : -0.8);
  out.yaw += t * 0.12;
  return out;
}
/** Seconds from `f` being shot down until the last of it is under the cloud. */
export function sinks(f) {
  let t = 0;
  while (f.y - fallen(t) > -FALL.under) t += 0.05;
  return t;
}
