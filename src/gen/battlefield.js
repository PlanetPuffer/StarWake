// The ground two armies fight over (the ground war design, §2 and §3c): a strip of a planet's surface, eased till a tank can
// drive it and torn by weeks of war. It is the land itself, worked out where the terrain asks its height (terrain.js
// createTerrain), so what is flown over, driven on, shot into and drawn is one ground.
//
// Places are given as `u`, along the strip from your first place toward theirs, and `v`, to the right of that. Five places stand
// 300 apart, five lanes run the length of it 80 apart, and nothing dug lies across a lane but the scrapes tanks fight from.
import { createRng } from '../core/rng.js';
import { smooth } from './terrain.js';

/** The strip: from `from` to `to` along, `half` to each side and `wide` more on one, `rim` over which it goes back to the land as it is; your first place stands `ahead` of where you arrive. */
export const STRIP = Object.freeze({ from: -150, to: 1350, half: 260, wide: 160, rim: 260, ahead: 350 });
export const PLACES = 5, APART = 300;
/** The lanes' middles, across. */
export const LANES = Object.freeze([-160, -80, 0, 80, 160]);
/** Where a post's gun, bunker and mast stand, across: between two lanes each. */
export const POST = Object.freeze({ gun: 120, bunker: -120, mast: 40 });
/** No lane is steeper than this anywhere along it (degrees). */
export const LANE_SLOPE = 18;
/** A scrape: a tank's length of lane dug `deep`, `long` and `broad` half ways, its earth thrown up `lip` high before and behind it: whoever stands in it shows its turret alone. */
export const SCRAPE = Object.freeze({ deep: 2.2, long: 24, broad: 13, lip: 0.7 });

const NODE = 5;                 // the ground is worked out at points this far apart, and lies straight between them (what is drawn is the same points: surface.js)
const STEP = 20;                // between two of a lane's points
const KEEP = 0.15, MOST = 16, SOFT = 60;   // of its rise and fall round the line down its middle the strip keeps this share, never more than about this much, and nothing sharper than the land's height at points SOFT apart can tell: a mesa's edge is a slope a tank climbs
const KNOTS = 150, CLIMB = 0.09; // that line goes by the land's mean height at places this far apart, and climbs no more than this from one to the next
const HEADINGS = 16, LEANS = [-35, -18, 0, 18, 35]; // the ways the strip is tried: where you face as you arrive, and how far to one side it runs from there (degrees)
const LANE_ROOM = 17;           // to either side of a lane's middle nothing is dug
const WANDER = 9;               // a lane leaves its middle by this much at the most
const CRATERS = 104, SMALL = [7, 14], BIG = [14, 30]; // pits between the lanes, and past them where there is room for more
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
    for (const v of LANES) sum += heightAt(at.x(from + k * KNOTS, v), at.z(from + k * KNOTS, v));
    line.push(sum / LANES.length);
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
/** The strip's own ground before anything is dug, in `at`: `(u, v) =>` its height, from the land's `heightAt` at points SOFT apart round its middle's `line`. */
function softened(at, line, heightAt) {
  const u0 = STRIP.from - STRIP.rim - 2 * SOFT, v0 = -STRIP.half - STRIP.wide - STRIP.rim - 2 * SOFT, n = Math.ceil((STRIP.to + STRIP.rim - u0) / SOFT) + 4, m = Math.ceil(-2 * v0 / SOFT) + 4, off = new Float32Array(n * m).fill(NaN);
  const offAt = (i, j) => {
    const k = i * m + j;
    if (Number.isNaN(off[k])) {
      const u = u0 + i * SOFT, v = v0 + j * SOFT, d = (heightAt(at.x(u, v), at.z(u, v)) - line(u)) * KEEP;
      off[k] = d / (1 + Math.abs(d) / MOST);
    }
    return off[k];
  };
  return (u, v) => {
    const p = (u - u0) / SOFT, q = (v - v0) / SOFT, i = Math.floor(p), j = Math.floor(q);
    weigh(p - i, _wu);
    weigh(q - j, _wv);
    let h = line(u);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) h += _wu[a] * _wv[b] * offAt(i - 1 + a, j - 1 + b);
    return h;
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

/** How far a lane's way lies off its middle at `u`. */
const wander = (l, u) => WANDER * (0.65 * Math.sin(u / 83 + l * 2.4) + 0.35 * Math.sin(u / 37 + l * 5.1));

/** What is dug into the strip: `pits` `[{ u, v, r }]`, `cuts` (a trench's stretches, `[{ line: [[u, v]], way }]`, `way` the side its higher bank is on) and `scrapes` `[{ lane, u, v }]`. */
function planDug(r, side) {
  const pits = [], cuts = [], scrapes = [];
  for (const u of TRENCHES) {
    const way = u < 600 ? 1 : -1, edges = [...LANES.flatMap((v) => [v - LANE_ROOM - 5, v + LANE_ROOM + 5])];
    for (let k = 0; k <= LANES.length; k++) {
      const a = k === 0 ? -STRIP.half + r.range(10, 40) : edges[2 * k - 1], b = k === LANES.length ? STRIP.half - r.range(10, 40) : edges[2 * k];
      const line = [], out = r.range(-8, 8);
      for (let v = a, i = 0; v < b + 1; v += (b - a) / Math.max(2, Math.round((b - a) / 14)), i++) line.push([u + out + (i % 4 < 2 ? -5 : 5) + r.range(-1.5, 1.5), v]);
      cuts.push({ line, way });
    }
  }
  for (let l = 0; l < LANES.length; l++) for (let p = 0; p < PLACES - 1; p++) for (const f of [0.2, 0.5, 0.8]) {
    const u = (p + f) * APART + r.range(-14, 14);
    if (TRENCHES.some((t) => Math.abs(t - u) < 6)) continue;
    scrapes.push({ lane: l, u, v: LANES[l] + wander(l, u) });
  }
  const offLane = (v) => Math.min(...LANES.map((l) => Math.abs(v - l)));
  const posts = Array.from({ length: PLACES }, (_, p) => p * APART);
  for (let tries = 0; pits.length < CRATERS && tries < 3000; tries++) {
    const u = r.range(STRIP.from + 20, STRIP.to - 20), v = r.range(-STRIP.half - (side < 0 ? STRIP.wide : 0), STRIP.half + (side > 0 ? STRIP.wide : 0)), out = Math.abs(v) > 160 + LANE_ROOM;
    const size = r.range(...(out && r.chance(0.45) ? BIG : SMALL)), reach = size * 1.45;
    if (offLane(v) < LANE_ROOM + reach) continue;
    if (posts.some((p) => Math.abs(u - p) < 24 + reach && Math.abs(Math.abs(v) - 120) < 24 + reach) || posts.some((p) => Math.hypot(u - p, v - POST.mast) < 8 + reach)) continue;
    if (cuts.some((c) => Math.abs(c.line[0][0] - u) < reach + 14 && v > c.line[0][1] - reach && v < c.line.at(-1)[1] + reach)) continue;
    if (pits.some((p) => Math.hypot(p.u - u, p.v - v) < (p.r + size) * 1.05)) continue;
    pits.push({ u, v, r: size });
  }
  return { pits, cuts, scrapes };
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
 * The battlefield on the ground whose own height is `heightAt`, for `seed`: `{ facing (the way you arrive, radians from -z toward +x), side, places: [{ u, mast, gun, bunker }] (each { x, z }), lanes: [{ v, points: [{ x, z, u }] }]
 * (from your end to theirs), scrapes: [{ lane, u, x, z }], at (its frame: x(u, v), z(u, v), u(x, z), v(x, z)), over(heightAt), torn(x, z, room), soil(x, z, out) }`: `over` gives the land with the strip in it, `torn` whether
 * (x, z) is within `room` of the strip itself, `soil` how `black`, how freshly `turned` and how `worn` the earth is there (0 to 1 each) and how much of the strip's own it is (`own`).
 */
export function planBattlefield(seed, heightAt) {
  const r = createRng(seed).fork('battlefield'), { at, line, facing, heading, side } = layStrip(heightAt, r.fork('lay')), own = softened(at, line, heightAt), dug = planDug(r.fork('dug'), side), off = [0, 0];
  const spot = (u, v) => ({ x: at.x(u, v), z: at.z(u, v) });
  const lanes = LANES.map((v, l) => {
    const points = [];
    for (let u = STRIP.from; u <= STRIP.to; u += STEP) points.push({ ...spot(u, v + wander(l, u)), u });
    return { v, points };
  });
  const places = Array.from({ length: PLACES }, (_, p) => ({ u: p * APART, mast: spot(p * APART, POST.mast), gun: spot(p * APART, POST.gun), bunker: spot(p * APART, POST.bunker) }));

  const pitsAt = byStretch(dug.pits, (p) => [p.u - p.r * PIT, p.u + p.r * PIT]), cutsAt = byStretch(dug.cuts, ({ line: [[u]] }) => [u - 34, u + 34]), scrapesAt = byStretch(dug.scrapes, ({ u }) => [u - 34, u + 34]);
  /** What is dug or heaped at (u, v), in units up; with `out`, what the earth there looks like is put in it. */
  function digs(u, v, out = null) {
    let h = 0, black = 0, turned = 0, worn = 0;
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
      const s = scrapes[k], x = Math.abs(u - s.u), y = Math.abs(v - s.v);
      if (x > 34 || y > 22) continue;
      const broad = 1 - smooth(SCRAPE.broad - 6, SCRAPE.broad + 5, y);
      h += broad * (SCRAPE.lip * Math.exp(-(((x - SCRAPE.long - 3) / 5) ** 2)) - SCRAPE.deep * (1 - smooth(4, SCRAPE.long, x)));
      if (out) turned = Math.max(turned, broad * (1 - smooth(SCRAPE.long, SCRAPE.long + 10, x)));
    }
    if (out) {
      for (let l = 0; l < LANES.length; l++) { // two ruts, the middle lane's a road
        const d = Math.abs(v - LANES[l] - wander(l, u));
        if (d < 16) worn = Math.max(worn, (l === 2 ? 0.95 : 0.6) * Math.exp(-(((d - 5.2) / 2.6) ** 2)), l === 2 ? 0.5 * (1 - smooth(6, 13, d)) : 0);
      }
      out.black = black; out.turned = turned; out.worn = worn;
    }
    return h;
  }

  // The corners of what it changes, and so the points it is worked out at.
  const reach = STRIP.rim, xs = [], zs = [];
  for (const u of [STRIP.from - reach, STRIP.to + reach]) for (const v of [-STRIP.half - STRIP.wide - reach, STRIP.half + STRIP.wide + reach]) { xs.push(at.x(u, v)); zs.push(at.z(u, v)); }
  const i0 = Math.floor(Math.min(...xs) / NODE), j0 = Math.floor(Math.min(...zs) / NODE), wide = Math.ceil(Math.max(...xs) / NODE) - i0 + 1, deep = Math.ceil(Math.max(...zs) / NODE) - j0 + 1;
  const within = (u, v, room) => u > STRIP.from - room && u < STRIP.to + room && Math.abs(v) < STRIP.half + (v * side > 0 ? STRIP.wide : 0) + room;

  return {
    facing, heading, side, places, lanes, at,
    scrapes: dug.scrapes.map((s) => ({ ...s, ...spot(s.u, s.v) })),
    torn: (x, z, room = 0) => within(at.u(x, z), at.v(x, z), room),
    /** The land `below` with the strip in it. Each point is worked out once, the first time it is asked for: in a fight it is a look-up. */
    over(below) {
      const known = new Float32Array(wide * deep).fill(NaN);
      const node = (i, j) => {
        const n = j * wide + i;
        if (Number.isNaN(known[n])) {
          const x = (i + i0) * NODE, z = (j + j0) * NODE, u = at.u(x, z), v = at.v(x, z);
          const out = past(u, v, side), k = smooth(0, STRIP.rim, out), h = out < STRIP.rim ? own(u, v) : 0;
          known[n] = out === 0 ? h + digs(u, v) : h * (1 - k) + (k > 0 ? below(x, z) * k : 0);
        }
        return known[n];
      };
      return (x, z) => {
        if (!within(at.u(x, z), at.v(x, z), STRIP.rim)) return below(x, z);
        const p = x / NODE - i0, q = z / NODE - j0, i = Math.floor(p), j = Math.floor(q), a = p - i, b = q - j;
        // (the two triangles the ground is drawn with: surface.js buildChunk cuts each square from its far left corner to its near right one)
        return a + b <= 1 ? node(i, j) * (1 - a - b) + node(i + 1, j) * a + node(i, j + 1) * b : node(i + 1, j + 1) * (a + b - 1) + node(i, j + 1) * (1 - a) + node(i + 1, j) * (1 - b);
      };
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

/** Where nothing large may stand: circles down the length of `field` that take in every lane, as the sim's `clearings` are. */
export function fieldClearings({ at }) {
  const out = [];
  for (let u = STRIP.from; u <= STRIP.to; u += 100) out.push({ x: at.x(u, 0), z: at.z(u, 0), r: STRIP.half });
  return out;
}
