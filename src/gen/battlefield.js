// The ground two armies fight over (the ground war design, §2 and §3c): a strip of a planet's surface, eased till a tank can
// drive it and torn by weeks of war. It is the land itself, worked out where the terrain asks its height (terrain.js
// createTerrain), so what is flown over, driven on, shot into and drawn is one ground.
//
// Places are given as `u`, along the strip from your first place toward theirs, and `v`, to the right of that. Five places stand
// 300 apart. Nothing on it is in rows: pits, trenches' gaps, scrapes, wire and posts lie as chance has them, and whoever drives finds a way between (battleways.js).
import { createRng } from '../core/rng.js';
import { WAY, createWays } from './battleways.js';
import { hypot2 } from '../sim/hypot.js';
import { smooth } from './terrain.js';

/** The strip: from `from` to `to` along, `half` to each side and `wide` more on one, `rim` over which it goes back to the land as it is; your first place stands `ahead` of where you arrive. */
export const STRIP = Object.freeze({ from: -150, to: 1350, half: 260, wide: 160, rim: 260, ahead: 350 });
export const PLACES = 5, APART = 300;
/** Where a post's gun, bunker and mast stand, across, the first two on either side of the middle, and how far along from the place itself. */
export const POST = Object.freeze({ gun: [95, 175], bunker: [95, 175], mast: [15, 60], along: 26 });
/**
 * The way of a great walker that leads an army (sim/warwalker.js), where the battle has one: from `to` along, out in the haze, in to `from`, `near` off the middle on the wide side, eased as the strip is for `half` to either side; no tank drives there.
 * It starts `far` off, or, where a command crawler stands in that place, `by`: past it, and in to its own side between `bends`.
 */
export const ROAD = Object.freeze({ from: 130, to: 1500, half: 125, near: 400, far: 400, by: 540, bends: [1240, 960] });
/** Nowhere anyone drives is it steeper than this (degrees). */
export const STEEPEST = 18;
/** A scrape: a tank's length of lane dug `deep`, `long` and `broad` half ways, its earth thrown up `lip` high before and behind it: whoever stands in it shows its turret alone. */
export const SCRAPE = Object.freeze({ deep: 2.2, long: 24, broad: 13, lip: 0.7 });

const NODE = 5;                 // the ground is worked out at points this far apart, and lies straight between them (what is drawn is the same points: surface.js)
const TOP = 16;                 // how high it comes is known by squares of so many of them a side
const LANDS = Object.freeze({ rocky: Object.freeze({ keep: 0.09, most: 10, rim: 600 }), any: Object.freeze({ keep: 0.15, most: 16, rim: STRIP.rim }) }), SOFT = 60; // of its rise and fall round the line down its middle the strip keeps this share, never more than about this much (a rocky world's ridges give up more, and go back to what they are over a longer `rim`: near the strip they shut a pilot in, who lost two battles in ten more there), and nothing sharper than the land's height at points SOFT apart can tell: a mesa's edge is a slope a tank climbs
const landOf = (biome) => LANDS[biome] ?? LANDS.any;
const DRY = 9, SHORE = 8;       // the strip stands this far over a planet's lava, so that no pit or trench in it is dug down to that; and what is lower is raised to it over so much either side
const EVEN = [-160, -80, 0, 80, 160], KNOTS = 150, CLIMB = 0.09; // that line goes by the land's mean height at EVEN across, at places this far apart, and climbs no more than this from one to the next
const HEADINGS = 16, LEANS = [-35, -18, 0, 18, 35]; // the ways the strip is tried: where you face as you arrive, and how far to one side it runs from there (degrees)
const CRATERS = 104, SMALL = [7, 14], BIG = [14, 30], GREAT = 0.3, DEEP = 19; // pits, so many of them great ones, and the greatest wider than DEEP
const SCRAPES = 56;             // scrapes, strewn, each turned its own way by up to ASKEW
const ASKEW = 0.5;
const GAPS = 5, OPEN = [54, 74], GAP = [36, 16]; // a trench is broken in so many places, so wide, and nothing lies so near to the middle of one, along and across
const BELTS = 26, OLD = 22;     // clumps of what bars a tank's way, and hulks of days before
const RUTS = 7;                 // ways that have been driven so often that they show
const PIT = Math.sqrt(6);       // a pit's earth is thrown so many times its size
const BIN = 20;                 // what is dug is looked up by where along the strip it is, in stretches this long
const TRENCHES = Object.freeze([118, 228, 972, 1082]); // two lines a side, along, broken where a lane goes through
const DUG = 5.5, TRENCH = 4.6;  // the deepest a pit goes; half a trench's width at its floor

const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** A cheap even noise, 0 to 1, for ragged edges. */
const hash = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5; return n - Math.floor(n); };
function ragged(x, y) {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
  return (hash(i, j) * (1 - p) + hash(i + 1, j) * p) * (1 - q) + (hash(i, j + 1) * (1 - p) + hash(i + 1, j + 1) * p) * q;
}

/** Where (u, v) lies in the world, and back, for a strip that runs along `heading` (radians, from -z toward +x) from (x, z). */
function frame(x0, z0, heading) {
  const s = Math.sin(heading), c = Math.cos(heading);
  return {
    x: (u, v) => x0 + u * s + v * c, z: (u, v) => z0 - u * c + v * s,
    u: (x, z) => (x - x0) * s - (z - z0) * c, v: (x, z) => (x - x0) * c + (z - z0) * s,
  };
}

const _w = [0, 0, 0, 0];
/** The line down the middle of a strip in `at`: its height at every knot, the land's `heightAt` there evened out. */
function middleLine(at, heightAt) {
  const from = STRIP.from - STRIP.rim, n = Math.ceil((STRIP.to + STRIP.rim - from) / KNOTS) + 1, line = [];
  for (let k = 0; k < n; k++) {
    let sum = 0;
    for (const v of EVEN) sum += heightAt(at.x(from + k * KNOTS, v), at.z(from + k * KNOTS, v));
    line.push(sum / EVEN.length);
  }
  const rise = CLIMB * KNOTS;
  for (let k = 1; k < n; k++) line[k] = clamp(line[k], line[k - 1] - rise, line[k - 1] + rise);
  const even = (k) => line[clamp(k, 0, n - 1)];
  return (u) => {
    const t = clamp((u - from) / KNOTS, 0, n - 1), k = Math.min(n - 2, Math.floor(t)), w = weigh(t - k, _w);
    return even(k - 1) * w[0] + even(k) * w[1] + even(k + 1) * w[2] + even(k + 2) * w[3];
  };
}

/** How far past the strip's edge (u, v) is, 0 on it; `side` (1 or -1) the one it is wider on. */
const past = (u, v, side) => Math.hypot(Math.max(0, Math.abs(v) - STRIP.half - (v * side > 0 ? STRIP.wide : 0)), Math.max(STRIP.from - u, u - STRIP.to, 0));

const _wu = [0, 0, 0, 0], _wv = [0, 0, 0, 0];
/** What the four points round a place weigh, `f` of the way from the second to the third, so that what lies between them bends evenly. */
function weigh(f, out) { out[0] = (1 - f) ** 3 / 6; out[1] = (3 * f ** 3 - 6 * f * f + 4) / 6; out[2] = (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6; out[3] = f ** 3 / 6; return out; }
/** The strip's own ground before anything is dug, in `at`, as far as `to` along and `wide` across: `(u, v) =>` its height, from the land's `heightAt` at points SOFT apart round its middle's `line`; never under the liquid of its plan. */
function softened(at, line, heightAt, to, wide, { biome = null, liquid = null }) {
  const { keep, most, rim } = landOf(biome), dry = liquid ? liquid.level + DRY : -Infinity;
  const u0 = STRIP.from - rim - 2 * SOFT, v0 = -wide - 2 * SOFT, n = Math.ceil((to - u0) / SOFT) + 4, m = Math.ceil(-2 * v0 / SOFT) + 4, off = new Float32Array(n * m).fill(NaN);
  const offAt = (i, j) => {
    const k = i * m + j;
    if (Number.isNaN(off[k])) {
      const u = u0 + i * SOFT, v = v0 + j * SOFT, d = (heightAt(at.x(u, v), at.z(u, v)) - line(u)) * keep;
      off[k] = d / (1 + Math.abs(d) / most);
    }
    return off[k];
  };
  return (u, v) => {
    const p = (u - u0) / SOFT, q = (v - v0) / SOFT, i = Math.floor(p), j = Math.floor(q);
    weigh(p - i, _wu);
    weigh(q - j, _wv);
    let h = line(u);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) h += _wu[a] * _wv[b] * offAt(i - 1 + a, j - 1 + b);
    return h > dry + SHORE ? h : dry + Math.max(0, h - dry + SHORE) ** 2 / (4 * SHORE);
  };
}

/** Of all the ways the strip could run from where you arrive, the one over the most even land: `{ at, line, facing, heading, side }`. */
function layStrip(heightAt, r) {
  const turn = r.range(0, 2 * Math.PI), side = r.chance(0.5) ? 1 : -1;
  let best = null;
  for (let k = 0; k < HEADINGS; k++) for (const lean of LEANS) {
    const facing = turn + (k * 2 * Math.PI) / HEADINGS, at = frame(Math.sin(facing) * STRIP.ahead, -Math.cos(facing) * STRIP.ahead, facing + lean * RAD), line = middleLine(at, heightAt);
    let cost = 0; // how far the land itself is from what the strip makes of it: the less, the less it looks made
    for (let v = -STRIP.half; v <= STRIP.half; v += STRIP.half / 2) for (let u = STRIP.from; u <= STRIP.to; u += 60) cost += Math.min(60, Math.abs(heightAt(at.x(u, v), at.z(u, v)) - line(u)));
    if (!best || cost < best.cost) best = { cost, at, line, facing, heading: facing + lean * RAD };
  }
  return { ...best, side };
}

/** Where each place's gun, bunker and mast stand: `[{ gun, bunker, mast }]`, `[u, v]` each, on no one line from end to end. */
function planPosts(r) {
  return Array.from({ length: PLACES }, (_, p) => {
    const s = r.chance(0.5) ? 1 : -1, off = () => p * APART + r.range(-POST.along, POST.along);
    return { gun: [off(), s * r.range(...POST.gun)], bunker: [off(), -s * r.range(...POST.bunker)], mast: [p * APART, (r.chance(0.5) ? 1 : -1) * r.range(...POST.mast)] };
  });
}

/**
 * What is dug into the strip and left lying on it: `pits` `[{ u, v, r }]`, `cuts` (a trench's stretches, `[{ line: [[u, v]], way }]`, `way` the side its higher bank is on), `scrapes` `[{ u, v, a }]` (`a` how far it is turned),
 * `belts` (clumps of traps, wire and stakes: `[{ u, v, kind, long, turn }]`) and `hulks` `[{ u, v }]` of days before; clear of the `posts`.
 */
function planDug(r, side, posts) {
  const pits = [], cuts = [], gaps = [], scrapes = [], belts = [], hulks = [], stood = posts.flatMap(({ gun, bunker, mast }) => [[...gun, 24], [...bunker, 24], [...mast, 10]]);
  const byPost = (u, v, room) => stood.some(([a, b, own]) => Math.hypot(u - a, v - b) < own + room), left = -STRIP.half - (side < 0 ? STRIP.wide : 0), right = STRIP.half + (side > 0 ? STRIP.wide : 0);
  const byCut = (u, v, room) => cuts.some((c) => Math.abs(c.line[0][0] - u) < room + 14 && v > c.line[0][1] - room && v < c.line.at(-1)[1] + room);
  const inGap = (u, v, room) => gaps.some(([a, b]) => Math.abs(u - a) < GAP[0] + room && Math.abs(v - b) < GAP[1] + room);
  for (const u of TRENCHES) {
    const way = u < 600 ? 1 : -1, wide = (2 * STRIP.half) / GAPS, edges = [-STRIP.half + r.range(10, 40)];
    for (let k = 0; k < GAPS; k++) { const v = -STRIP.half + wide * (k + 0.5) + r.range(-0.33, 0.33) * wide, open = r.range(...OPEN) / 2; edges.push(v - open, v + open); gaps.push([u, v]); }
    edges.push(STRIP.half - r.range(10, 40));
    for (let k = 0; k < edges.length; k += 2) {
      const a = edges[k], b = edges[k + 1], line = [], out = r.range(-14, 14);
      if (b - a < 24) continue;
      for (let v = a, i = 0; v < b + 1; v += (b - a) / Math.max(2, Math.round((b - a) / 14)), i++) line.push([u + out + (i % 4 < 2 ? -5 : 5) + r.range(-1.5, 1.5), v]);
      cuts.push({ line, way });
    }
  }
  for (let tries = 0; scrapes.length < SCRAPES && tries < 2000; tries++) {
    const u = r.range(20, (PLACES - 1) * APART - 20), v = r.range(-STRIP.half + 25, STRIP.half - 25);
    if (byPost(u, v, 22) || byCut(u, v, 30) || scrapes.some((s) => Math.hypot(s.u - u, s.v - v) < 56)) continue;
    scrapes.push({ u, v, a: r.range(-ASKEW, ASKEW) });
  }
  const byScrape = (u, v, room) => scrapes.some((s) => Math.hypot(s.u - u, s.v - v) < SCRAPE.long + room);
  for (let tries = 0; pits.length < CRATERS && tries < 4000; tries++) {
    const u = r.range(STRIP.from + 20, STRIP.to - 20), v = r.range(left, right), size = r.range(...(r.chance(GREAT) ? BIG : SMALL)), reach = size * 1.45;
    if (byPost(u, v, reach) || byCut(u, v, reach) || inGap(u, v, reach) || byScrape(u, v, reach - 6) || pits.some((p) => Math.hypot(p.u - u, p.v - v) < (p.r + size) * 1.05)) continue;
    pits.push({ u, v, r: size });
  }
  for (let tries = 0; belts.length < BELTS && tries < 600; tries++) {
    const b = { u: r.range(40, (PLACES - 1) * APART - 40), v: r.range(-STRIP.half, STRIP.half), kind: r.pick([0, 0, 1, 2, 2, 3]), long: r.range(18, 60), turn: r.range(-0.7, 0.7) };
    if (byPost(b.u, b.v, 20 + b.long * 0.5) || inGap(b.u, b.v, 10 + b.long * 0.9) || byScrape(b.u, b.v, b.long * 0.5) || belts.some((o) => Math.hypot(o.u - b.u, o.v - b.v) < 40 + b.long)) continue;
    belts.push(b);
  }
  for (let tries = 0; hulks.length < OLD && tries < 600; tries++) {
    const u = r.range(60, (PLACES - 1) * APART - 60), v = r.range(-STRIP.half + 10, STRIP.half - 10);
    if (byPost(u, v, 16) || byScrape(u, v, 4) || byCut(u, v, 10) || inGap(u, v, 14) || hulks.some((h) => Math.hypot(h.u - u, h.v - v) < 34)) continue;
    hulks.push({ u, v });
  }
  return { pits, cuts, scrapes, belts, hulks };
}

/** How far (u, v) is from the line through `pts`, and on which side of it: `out[0]`, `out[1]` (1 along +u). */
function offLine(pts, u, v, out) {
  let best = Infinity, side = 1;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = pts[i - 1], x = pts[i][0] - a, y = pts[i][1] - b, t = clamp(((u - a) * x + (v - b) * y) / (x * x + y * y), 0, 1), d = Math.hypot(u - a - x * t, v - b - y * t);
    if (d < best) { best = d; side = u - a - x * t >= 0 ? 1 : -1; }
  }
  out[0] = best;
  out[1] = side;
  return out;
}

/** `list` by the stretches of the strip (BIN long) each of it bears on, `reach(one)` `[from, to]` along: `(u) =>` those to ask at `u`, in their order. */
function byStretch(list, reach) {
  const from = STRIP.from - STRIP.rim, bins = Array.from({ length: Math.ceil((STRIP.to + STRIP.rim - from) / BIN) + 1 }, () => []);
  for (const one of list) {
    const [a, b] = reach(one);
    for (let i = Math.max(0, Math.floor((a - from) / BIN)); i <= Math.min(bins.length - 1, Math.floor((b - from) / BIN)); i++) bins[i].push(one);
  }
  return (u) => bins[clamp(Math.floor((u - from) / BIN), 0, bins.length - 1)];
}

/**
 * The battlefield on the ground whose own height is `heightAt`, for `seed` (`land`: that ground's plan, terrain.js planSurface, for its kind and its liquid): `{ facing (the way you arrive, radians from -z toward +x), side (1 or -1: where it is wider), places: [{ u, mast, gun, bunker }] (each { x, z }), scrapes: [{ u, v, a, x, z }], pits, belts, hulks (planDug's),
 * ways (createWays': how one drives over it), road (`(u) =>` how far off the middle a great walker marches, or null: `walker` whether one does, `crawler` whether a command crawler stands on its way), at (its frame: x(u, v), z(u, v), u(x, z), v(x, z)), over(heightAt), torn(x, z, room), soil(x, z, out) }`: `over` gives the land with the strip in it, `torn` whether
 * (x, z) is within `room` of the strip itself, `soil` how `black`, how freshly `turned` and how `worn` the earth is there, how far down in one of the greatest pits (`deep`) (0 to 1 each) and how much of the strip's own it is (`own`).
 */
export function planBattlefield(seed, heightAt, { walker = false, crawler = false, land = {} } = {}) {
  const { rim } = landOf(land.biome);
  const r = createRng(seed).fork('battlefield'), { at, line, facing, heading, side } = layStrip(heightAt, r.fork('lay')), far = walker ? { u: ROAD.to + ROAD.half + rim, v: (crawler ? ROAD.by : ROAD.far) + ROAD.half + rim } : { u: STRIP.to + rim, v: STRIP.half + STRIP.wide + rim }, own = softened(at, line, heightAt, far.u, far.v, land), posts = planPosts(r.fork('posts')), dug = planDug(r.fork('dug'), side, posts), off = [0, 0];
  const spot = (u, v) => ({ x: at.x(u, v), z: at.z(u, v) });
  /** How far off the middle a walker's way is at `u`, and how far (u, v) is from the ground eased for it. */
  const roadAt = (u) => side * (ROAD.near + ((crawler ? ROAD.by : ROAD.far) - ROAD.near) * smooth(ROAD.bends[1], ROAD.bends[0], u));
  const offRoad = (u, v) => (walker ? Math.hypot(Math.max(0, Math.abs(v - roadAt(u)) - ROAD.half), Math.max(ROAD.from - u, u - ROAD.to - ROAD.half, 0)) : Infinity);
  const places = posts.map(({ gun, bunker, mast }, p) => ({ u: p * APART, mast: spot(...mast), gun: spot(...gun), bunker: spot(...bunker) }));
  const ways = createWays({ strip: walker ? { ...STRIP, wide: 0 } : STRIP, high: own, side, at, ...dug, posts });
  const rutted = r.fork('ruts'), ruts = Array.from({ length: RUTS }, (_, i) => ({ deep: rutted.range(0.35, 0.9), v: ways.line(1, STRIP.from, rutted.range(-0.8, 0.8) * STRIP.half, ways.wander(rutted, i % 2 ? rutted.range(-0.8, 0.8) * STRIP.half : 0)) }));

  const pitsAt = byStretch(dug.pits, (p) => [p.u - p.r * PIT, p.u + p.r * PIT]), cutsAt = byStretch(dug.cuts, ({ line: [[u]] }) => [u - 34, u + 34]), scrapesAt = byStretch(dug.scrapes, ({ u }) => [u - 40, u + 40]);
  /** What is dug or heaped at (u, v), in units up; with `out`, what the earth there looks like is put in it. */
  function digs(u, v, out = null) {
    let h = 0, black = 0, turned = 0, worn = 0, deep = 0;
    const pits = pitsAt(u), cuts = cutsAt(u), scrapes = scrapesAt(u); // (thousands of times as it loads, and in a fight: no iterators)
    for (let k = 0; k < pits.length; k++) {
      const { u: cu, v: cv, r: size } = pits[k], x = u - cu, y = v - cv, d2 = x * x + y * y;
      if (d2 > size * size * PIT * PIT) continue;
      const t = Math.sqrt(d2) / size;
      if (t < 1) h -= Math.min(DUG, size * 0.42) * (1 - t * t);
      h += size * 0.13 * Math.exp(-(((t - 1.1) / 0.24) ** 2));
      if (out) {
        const a = Math.atan2(y, x), edge = t * (0.78 + 0.44 * ragged(a * 2.4 + cu, cv));
        black = Math.max(black, 1 - smooth(0.3, 1.2, edge));
        turned = Math.max(turned, 1 - smooth(1, 2.4, edge));
        if (size > DEEP) deep = Math.max(deep, 1 - smooth(0.35, 0.8, edge));
      }
    }
    for (let k = 0; k < cuts.length; k++) {
      const { line: pts, way } = cuts[k];
      if (Math.abs(pts[0][0] - u) > 34 || v < pts[0][1] - 18 || v > pts.at(-1)[1] + 18) continue;
      const [d, s] = offLine(pts, u, v, off);
      if (d > 18) continue;
      h -= 4.6 * (1 - smooth(TRENCH - 1.5, TRENCH + 2.5, d));
      h += (s === way ? 3.2 : 1.7) * Math.exp(-(((d - 9) / 3) ** 2));
      if (out) { black = Math.max(black, 1 - smooth(TRENCH - 1, TRENCH + 2, d)); turned = Math.max(turned, 1 - smooth(9, 18, d)); }
    }
    for (let k = 0; k < scrapes.length; k++) {
      const s = scrapes[k], c = Math.cos(s.a), n = Math.sin(s.a), x = Math.abs((u - s.u) * c + (v - s.v) * n), y = Math.abs((v - s.v) * c - (u - s.u) * n);
      if (x > 34 || y > 22) continue;
      const broad = 1 - smooth(SCRAPE.broad - 6, SCRAPE.broad + 5, y);
      h += broad * (SCRAPE.lip * Math.exp(-(((x - SCRAPE.long - 3) / 5) ** 2)) - SCRAPE.deep * (1 - smooth(4, SCRAPE.long, x)));
      if (out) turned = Math.max(turned, broad * (1 - smooth(SCRAPE.long, SCRAPE.long + 10, x)));
    }
    if (out) {
      const t = clamp((u - STRIP.from) / WAY, 0, ruts[0].v.length - 1.001), i = Math.floor(t), f = t - i;
      for (let l = 0; l < ruts.length; l++) { // two ruts, where many have driven
        const { v: line, deep } = ruts[l], d = Math.abs(v - line[i] * (1 - f) - line[i + 1] * f) / hypot2(1, (line[i + 1] - line[i]) / WAY);
        if (d < 16) worn = Math.max(worn, deep * Math.exp(-(((d - 5.2) / 2.6) ** 2)));
      }
      out.black = black; out.turned = turned; out.worn = worn; out.deep = deep;
    }
    return h;
  }

  // The corners of what it changes, and so the points it is worked out at.
  const reach = rim, xs = [], zs = [];
  for (const u of [STRIP.from - reach, far.u]) for (const v of [-far.v, far.v]) { xs.push(at.x(u, v)); zs.push(at.z(u, v)); }
  const i0 = Math.floor(Math.min(...xs) / NODE), j0 = Math.floor(Math.min(...zs) / NODE), wide = Math.ceil(Math.max(...xs) / NODE) - i0 + 1, deep = Math.ceil(Math.max(...zs) / NODE) - j0 + 1;
  const within = (u, v, room) => u > STRIP.from - room && u < STRIP.to + room && Math.abs(v) < STRIP.half + (v * side > 0 ? STRIP.wide : 0) + room;

  return {
    facing, heading, side, places, ways, at, road: walker ? roadAt : null, pits: dug.pits, belts: dug.belts, hulks: dug.hulks,
    scrapes: dug.scrapes.map((s) => ({ ...s, ...spot(s.u, s.v) })),
    torn: (x, z, room = 0) => within(at.u(x, z), at.v(x, z), room),
    /**
     * The land `below`, which comes no higher than `most`, with the strip in it: `heightAt`, each point worked out once, the first time it is asked for (in a fight it is a look-up), and `highestIn`,
     * what nothing of it from (x0, z0) to (x1, z1) is higher than, by squares of TOP points a side: the strip lies straight between its points, so a square is
     * nowhere higher than the highest of them, and past the strip and its rim than `most`. Infinity where a square is not known yet: one is worked out a call, so that no step of a fight does many.
     */
    over(below, most = Infinity) {
      const known = new Float32Array(wide * deep).fill(NaN);
      const node = (i, j) => {
        const n = j * wide + i;
        if (Number.isNaN(known[n])) {
          const x = (i + i0) * NODE, z = (j + j0) * NODE, u = at.u(x, z), v = at.v(x, z);
          const out = Math.min(past(u, v, side), offRoad(u, v)), k = smooth(0, rim, out), h = out < rim ? own(u, v) : 0;
          known[n] = out === 0 ? h + digs(u, v) : h * (1 - k) + (k > 0 ? below(x, z) * k : 0);
        }
        return known[n];
      };
      const heightAt = (x, z) => {
        const u = at.u(x, z), v = at.v(x, z);
        if (!within(u, v, rim) && offRoad(u, v) >= rim) return below(x, z);
        const p = x / NODE - i0, q = z / NODE - j0, i = Math.floor(p), j = Math.floor(q), a = p - i, b = q - j;
        // (the two triangles the ground is drawn with: surface.js buildChunk cuts each square from its far left corner to its near right one)
        return a + b <= 1 ? node(i, j) * (1 - a - b) + node(i + 1, j) * a + node(i, j + 1) * b : node(i + 1, j + 1) * (a + b - 1) + node(i, j + 1) * (1 - a) + node(i + 1, j) * (1 - b);
      };

      const across = Math.floor((wide - 1) / TOP), down = Math.floor((deep - 1) / TOP), tops = new Float64Array(across * down).fill(NaN), corner = (i, j) => {
        const x = (i * TOP + i0) * NODE, z = (j * TOP + j0) * NODE;
        return within(at.u(x, z), at.v(x, z), rim - 0.01);
      };
      const topOf = (i, j) => {
        let top = corner(i, j) && corner(i + 1, j) && corner(i, j + 1) && corner(i + 1, j + 1) ? -Infinity : most; // (else some of it is the land's own)
        for (let b = j * TOP; b <= (j + 1) * TOP; b++) for (let a = i * TOP; a <= (i + 1) * TOP; a++) top = Math.max(top, node(a, b));
        return top + 0.001; // (over any rounding between the points)
      };
      const column = (x) => Math.floor((x / NODE - i0) / TOP), row = (z) => Math.floor((z / NODE - j0) / TOP);
      const highestIn = (x0, z0, x1, z1) => {
        const c0 = column(x0), c1 = column(x1), r0 = row(z0), r1 = row(z1), last = Math.min(c1, across - 1);
        let top = c0 < 0 || r0 < 0 || c1 >= across || r1 >= down ? most : -Infinity;
        for (let j = Math.max(r0, 0); j <= r1 && j < down; j++) for (let i = Math.max(c0, 0); i <= last; i++) {
          const n = j * across + i;
          if (Number.isNaN(tops[n])) {
            tops[n] = topOf(i, j);
            return Infinity;
          }
          if (tops[n] > top) top = tops[n];
        }
        return top;
      };
      return { heightAt, highestIn };
    },
    soil(x, z, out) {
      const u = at.u(x, z), v = at.v(x, z);
      out.own = 0;
      if (!within(u, v, 60)) return out;
      digs(u, v, out);
      const edge = Math.min(u - STRIP.from + 60, STRIP.to + 60 - u, STRIP.half + (v * side > 0 ? STRIP.wide : 0) + 60 - Math.abs(v));
      out.own = smooth(0, 110, edge + (ragged(u / 23, v / 23) - 0.5) * 80);
      out.grime = clamp(0.45 + 0.75 * (ragged(u / 34, v / 34) - 0.5) + 0.4 * (ragged(u / 9, v / 9) - 0.5), 0, 1);
      return out;
    },
  };
}

/**
 * Where nothing large may stand: circles down the length of `field` and of its wide side, a hull's room past its edge, as the sim's `clearings` are, and with
 * `crawlers` one at each end where a command crawler stands (sim/warcrawler.js).
 */
export function fieldClearings({ at, side }, crawlers = false) {
  const out = [];
  for (const v of [0, side * STRIP.wide]) for (let u = STRIP.from; u <= STRIP.to; u += 100) out.push({ x: at.x(u, v), z: at.z(u, v), r: STRIP.half + 30 });
  if (crawlers) for (const u of [STRIP.from, STRIP.to]) out.push({ x: at.x(u, side * 340), z: at.z(u, side * 340), r: 150 });
  return out;
}
