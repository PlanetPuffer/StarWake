// The second chapter's machine and creature (the story design, "The wound, in 2"), drawn with the ships' kit at their size
// in the world. The living hull: a shard of the Starwake's own flank, plated in lapped scales that it grew, over ribs and
// decks its other side shows; torn open, and shut again plate by plate as `act` goes from 0 to 1. Its seams are a drawing of
// their own (drawHullSeams), each piece carrying how far it lies from the wound, so light can run out along them
// (render/livinghull.js). And the repair drone, nose -z, which grew on it.
import { BOW, HULL_HALF, PAIRS, TEAR, bowAt, pairAt, pairShut, skinAt, wingAt, woundAt } from '../hullplan.js';
import { beam, curve, hash, shell } from './growparts.js';
import { ngon, solid } from './groundparts.js';

const lerp = (a, b, t) => a + (b - a) * t;
const S = (u, v, off = 0) => skinAt(u, v, off);
/** The bow's axis at `u`: what a plate there turns about, and what its inside faces. */
const axisAt = (u) => { const { y, z } = bowAt(u); return [HULL_HALF * u, y, z]; };

const ROWS = 9, COLS = 15;                 // scales round it and along it
const DV = 2 / ROWS, DU = 2 / COLS;
/** Row `r`'s middle, and how far along it that row's plates still hold, to its left and its right: a broken edge. */
const rowAt = (r) => -1 + (r + 0.5) * DV;
const brokenAt = (r) => [-1 + 0.3 * hash(r, 3) * (0.35 + Math.abs(rowAt(r))), 1 - 0.32 * hash(r, 8) * (0.35 + Math.abs(rowAt(r)))];
const inWound = (u, v, more = 0) => { const [a, b] = woundAt(u); return b > a && v > a - more && v < b + more; };

/** The scales that stand, each `{ u, v, du, seed }`: staggered row by row, some lost at the broken edges, none in the wound. */
function scales() {
  const out = [];
  for (let r = 0; r < ROWS; r++) {
    const v = rowAt(r), [from, to] = brokenAt(r);
    for (let c = -1; c <= COLS; c++) {
      const u = -1 + (c + 0.5 + (r % 2) / 2) * DU, seed = r * 31 + c;
      if (u - DU / 2 < from || u + DU / 2 > to) continue;
      if ((r === 0 || r === ROWS - 1) && hash(seed, 5) < 0.3) continue;
      if ([-0.5, 0, 0.5].every((k) => inWound(u + k * DU * 0.8, v, DV * 0.05))) continue;
      out.push({ u, v, seed });
    }
  }
  return out;
}

/** One scale: a plate as thick as a wall, its lip standing proud over the next, its end drawn to a blunt point. */
function scale(k, { u, v, seed }) {
  const lip = 1.5 + 1.1 * hash(seed, 1), wide = DV * (0.455 + 0.02 * hash(seed, 2)), n = hash(seed, 4);
  const paint = n < 0.14 ? 'patch' : 'body';
  const across = k.fine ? [-1, -0.45, 0.45, 1] : [-1, 1], down = k.fine ? [0, 0.5, 1] : [0, 1];
  const point = (i, w) => {
    const back = i === 1 ? 0.2 * (1 - w * w) - 0.05 : 0, narrow = i === 1 ? 0.86 : i === 0 ? 0.96 : 1;
    return S(u + DU * (i * 1.06 - 0.5 + back), v + wide * w * narrow, 0.15 + lip * i ** 1.4 - 0.5 * w * w);
  };
  const line = across.map((w) => w); // from one edge to the other
  shell(k, down.map((i) => line.map((w) => point(i, w))), axisAt(u), 1.3, { paint, edge: 'patch', inner: 'dark' });
  k.detail(() => {
    if (n > 0.55 && n < 0.8) { // an inspection plate, bolted on when it was young
      const at = (i, w, off) => S(u + DU * (i * 0.42 - 0.24), v + wide * w * 0.45, 0.2 + lip * (0.26 + 0.42 * i) ** 1.4 + off);
      shell(k, [0, 1].map((i) => [-1, 1].map((w) => at(i, w, 0.7))), axisAt(u), 0.7, { paint: 'patch', edge: 'dark' });
    }
    if (n < 0.3) for (const w of [-0.6, 0.6]) beam(k, [0.1, 0.5, 0.95].map((i) => S(u + DU * (i - 0.5), v + wide * w * (1 - 0.1 * i), 0.25 + lip * i ** 1.4)), [[0.55, 0.5], [0.8, 0.8], [0.3, 0.3]], { paint: 'patch' });
  });
}

/** The torn rim of the wound: hull skin grown thick round it, folded in at its edge and run out under the scales. */
function rim(k, side) {
  const us = Array.from({ length: k.fine ? 25 : 13 }, (_, i) => TEAR * 1.09 * ((2 * i) / (k.fine ? 24 : 12) - 1));
  const edge = (u) => { const [a, b] = woundAt(u); return side > 0 ? b : a; };
  const grid = us.map((u, i) => {
    const e = edge(u), full = 0.6 + 0.4 * Math.min(1, 4 * (1 - Math.abs(u) / (TEAR * 1.09))), j = 0.02 * Math.sin(i * 2.4 + side);
    return [[-0.012, -4.6], [-0.018, -1.2], [0.03 + j, 2.5], [0.085, 3], [0.15 + j, 1.7], [0.2, -0.6]].map(([dv, off]) => S(u, e + side * dv * full, off * full));
  });
  shell(k, grid, axisAt(0), 0.9, { paint: (_, j) => (j < 1 ? 'dark' : 'skin'), edge: 'dark', inner: 'dark' });
  k.detail(() => {
    for (let i = 1; i < us.length - 1; i += 2) { // sinews of it that reach back over the plates
      const e = edge(us[i]), long = 0.16 + 0.13 * hash(i, side), lean = 0.03 * (hash(i, 6) - 0.5);
      beam(k, curve([0.07, 0.15, long, long + 0.07].map((dv, q) => S(us[i] + lean * q, e + side * dv, [3, 2.7, 2.6, 0.6][q])), 2), [[2.1, 1.6], [1.5, 1.2], [0.4, 0.4]], { n: 5, paint: 'skin' });
    }
  });
}

/** One of the pair `i` that closes it, on `side`: a plate that lies back under the rim, and is turned about the bow's axis to meet the other. */
function shutter(k, i, side) {
  const { u, v } = pairAt(i), half = TEAR / PAIRS, reach = Math.max(...[-1, 0, 1].map((s) => { const [a, b] = woundAt(u + s * half * 0.9); return side > 0 ? b - v : v - a; })) + 0.045;
  const tip = (s) => (s === 0 ? -0.009 : 0.011) * (i % 2 ? 1 : -1) - 0.003 * side; // one line for both, so that they bite into one another
  k.move(axisAt(u), (st) => ({ turn: [side * (1 - pairShut(i, st.act)) * reach * BOW, 0, 0] }), () => {
    const rows = [0, 0.5, 1].map((t) => [-1, 0, 1].map((s) => S(u + s * half * 1.04, v + tip(s) * (1 - t) * 3 + side * reach * t, -1.9 - 0.25 * Math.abs(s) - (side > 0 ? 0.5 : 0))));
    shell(k, rows, axisAt(u), 0.9, { paint: hash(i, side) < 0.25 ? 'patch' : 'body', edge: 'metal', inner: 'dark' });
    k.detail(() => beam(k, [0.08, 0.5, 0.92].map((t) => S(u, v + side * reach * t, -1.5)), [[0.7, 0.8], [1.2, 1], [0.8, 0.6]], { paint: 'patch' }));
  }, { far: true });
}

/** Its crest: tall blades that grew in a line along its shoulder, each leaning back over the next; one has gone. */
function crest(k) {
  for (let i = 0; i < 9; i++) {
    if (i === 6) continue;
    const u = lerp(-0.8, 0.86, i / 8), v = 0.66 + 0.05 * Math.sin(i * 1.3), tall = 9 + 13 * Math.sin(Math.PI * (0.18 + 0.72 * (i / 8))), long = 11 + tall * 0.35;
    const at = (t, s) => { const p = S(u, v + 0.012 * s, -1 + tall * t); p[0] += long * (0.62 - s * (1 - 0.72 * t)) - 0.62 * tall * t ** 1.3; return p; };
    const N = k.fine ? 4 : 2, line = (t) => { const w = 1.5 * (1 - 0.8 * t), a = v * BOW; return [[0, 0], [0.3, 1], [0.75, 0.8], [1, 0], [0.75, -0.8], [0.3, -1]].map(([s, n]) => { const p = at(t, s); return [p[0], p[1] + Math.cos(a) * n * w, p[2] + Math.sin(a) * n * w]; }); };
    solid(k, Array.from({ length: N + 1 }, (_, j) => line(j / N)), { paint: (_, j) => (j === 0 || j === 5 ? 'patch' : 'body'), ends: ['dark', 'patch'], turned: false });
  }
}

/** The stub of its wing: plated on both faces, broken off past half way, its spars bare beyond the break. */
function wing(k) {
  const line = [[0, 0], [0.12, 0.8], [0.4, 1], [0.75, 0.9], [1, 0], [0.75, -0.9], [0.4, -1], [0.12, -0.8]], N = k.fine ? 5 : 2;
  solid(k, Array.from({ length: N + 1 }, (_, i) => line.map(([s, n]) => wingAt(s, 0.86 * (i / N), 0.8 * n))), { paint: 'dark', ends: [null, 'dark'] });
  for (const face of [1, -1]) for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    if (hash(r * 7 + c, 60 + face) < [0, 0.05, 0.16, 0.42][r]) continue;
    const s0 = c / 6 + (r % 2) * 0.05, s1 = Math.min(0.99, s0 + 0.185), t0 = r / 4.1, t1 = t0 + 0.27, lift = (i) => face * (1.02 + 0.28 * i);
    const g = [0, 0.5, 1].map((i) => [0, 0.5, 1].map((j) => wingAt(lerp(s0, s1, i) + 0.02 * (i === 1 ? 1 - 4 * (j - 0.5) ** 2 : 0), lerp(t0, t1, j), lift(i))));
    shell(k, g, wingAt((s0 + s1) / 2, (t0 + t1) / 2, 0), 0.9, { paint: hash(r * 5 + c, 71) < 0.2 ? 'patch' : 'body', edge: 'patch', inner: 'dark' });
  }
  for (const [i, s] of [0.1, 0.27, 0.45, 0.64, 0.82].entries()) beam(k, [0.7, 0.88, 0.96 + 0.16 * hash(i, 80)].map((t) => wingAt(s, t, 0)), [[2.6, 3], [2.2, 2.4], [1, 1]], { paint: 'metal' });
  k.detail(() => { for (const t of [0.9, 0.99]) beam(k, [0.1, 0.27, 0.45, 0.64].map((s) => wingAt(s, t, 0.2)), [[1, 1.3]], { paint: 'metal' }); });
  for (const [i, s] of [0.2, 0.5, 0.8].entries()) beam(k, curve([S(-0.02 - 0.2 * i, -0.62, 2), wingAt(s, -0.02, 1.6), wingAt(s + 0.03, 0.2, 1.4), wingAt(s + 0.06, 0.42 + 0.1 * i, 1)], 2), [[7, 4], [6, 3.4], [2, 1]], { n: 5, paint: 'skin' }); // it grew into the wing's root
}

/** What the wound opens on: a hold's far wall, its frames and pipes, and strands of the hull's own that have let go. */
function hold(k) {
  const grid = Array.from({ length: 9 }, (_, i) => Array.from({ length: 5 }, (_, j) => S(lerp(-0.6, 0.6, i / 8), lerp(-0.56, 0.5, j / 4), -21 + 5 * ((i + j) % 2))));
  shell(k, grid, axisAt(0), 1.2, { paint: 'dark', edge: 'dark', inner: 'dark' });
  k.detail(() => {
    for (const v of [-0.3, -0.12, 0.2]) beam(k, Array.from({ length: 7 }, (_, i) => S(lerp(-0.55, 0.55, i / 6), v + 0.03 * Math.sin(i * 2), -14.5)), [[1.6, 1.6]], { n: 6, paint: 'metal' });
    for (let i = 0; i < 11; i++) {
      const u = lerp(-0.42, 0.42, i / 10), [a, b] = woundAt(u), top = i % 2 === 0, e = top ? b : a, s = top ? -1 : 1, l = (b - a) * (0.25 + 0.3 * hash(i, 9));
      beam(k, curve([[0, -3.4], [0.35, -7], [0.8, -9], [1, -6]].map(([t, off], q) => S(u + 0.012 * q * (hash(i, 2) - 0.5), e + s * l * t, off)), 2), [[2, 1.7], [1.1, 1], [0.25, 0.25]], { n: 5, paint: i % 3 ? 'flesh' : 'skin' });
    }
  });
}

/** Its bones, seen from behind and past its broken edges: ribs round the bow, stringers along it, three decks and their frames, a spine. */
function bones(k) {
  const N = 17;
  for (let i = 0; i < N; i++) {
    const u = lerp(-0.96, 0.96, i / (N - 1)), end = (s) => s * (0.86 + 0.32 * hash(i, 12 + s)), over = Math.abs(u) < TEAR * 0.95;
    const vs = Array.from({ length: k.fine ? 11 : 6 }, (_, j) => lerp(end(-1), end(1), j / (k.fine ? 10 : 5)));
    const deep = i % 4 === 2 ? 5.4 : 3.2;
    const run = (list) => list.length > 1 && beam(k, list.map((v) => S(u, v, -3.6 - deep / 2)), [[i % 4 === 2 ? 2.6 : 1.6, deep]], { side: [1, 0, 0], paint: i % 4 === 2 ? 'patch' : 'metal' });
    if (!over) run(vs);
    else { const [a, b] = woundAt(u); run([...vs.filter((v) => v < a - 0.03), a - 0.01 - 0.05 * hash(i, 1)]); run([b + 0.01 + 0.05 * hash(i, 2), ...vs.filter((v) => v > b + 0.03)]); }
  }
  for (const [r, v] of [-0.82, -0.6, 0.58, 0.8].entries()) beam(k, Array.from({ length: 9 }, (_, i) => S(lerp(-0.93 + 0.1 * hash(r, 1), 0.95 - 0.1 * hash(r, 2), i / 8), v, -4.6)), [[2.2, 1.6]], { paint: 'dark' });
  // The decks: each a slab from the plates back to its torn edge, a lit bay here and there.
  for (const [d, y0] of [-19, 1.5, 22].entries()) for (let c = 0; c < 8; c++) {
    const u0 = lerp(-0.84, 0.84, c / 8), u1 = lerp(-0.84, 0.84, (c + 0.985) / 8), torn = (j) => 6 + 17 * hash(c + j, 20 + d) * (1 - 0.5 * Math.abs(u0));
    if (hash(c, 40 + d) < 0.13) continue;
    const front = (u) => { const { r, y, z } = bowAt(u), h = Math.min(0.97, Math.abs(y0 - y) / (r - 23)); return z - (r - 23) * Math.sqrt(1 - h * h); };
    const row = (u, j) => { const { z } = bowAt(u); return [[HULL_HALF * u, front(u)], [HULL_HALF * u, z - 4 + torn(j)]]; };
    const [a, b] = [row(u0, 0), row(u1, 1)], mid = [(a[1][0] + b[1][0]) / 2, Math.max(a[1][1], b[1][1]) - 5 * hash(c, d)];
    solid(k, [y0 - 0.7, y0 + 0.7].map((y) => [a[0], b[0], b[1], mid, a[1]].map(([x, z]) => [x, y, z])), { paint: 'metal', ends: ['dark', 'patch'] });
    k.detail(() => {
      const x = (a[0][0] + b[0][0]) / 2, z = lerp(a[0][1], mid[1], 0.35);
      if (hash(c, 50 + d) < 0.62) solid(k, [0, 8 + 7 * hash(c, 51 + d)].map((h) => ngon(4, 5 + 3 * hash(c, 52 + d), 1, 0.8).map(([p, q]) => [x + p, y0 + 0.7 + h, z + q])), { paint: hash(c, 53 + d) < 0.4 ? 'body' : 'patch', ends: [null, 'metal'] });
      for (const s of [-0.7, 0.7]) beam(k, [[x + s * 9, y0, z], [x + s * 9, y0 + 21, z - 2]], [[0.9, 0.9]], { paint: 'metal' });
      if (c % 2) beam(k, [[a[1][0], y0, a[1][1] - 1], [a[1][0] + 3, y0 - 6, a[1][1] + 1], [a[1][0] + 2, y0 - 11, a[1][1] - 1]], [[0.8, 0.8], [0.5, 0.5], [0.2, 0.2]], { paint: 'dark' });
    });
  }
  // The spine it was all hung from, broken through at one end, with its conduits.
  const spine = (u) => { const { y, z } = bowAt(u); return [HULL_HALF * u, y + 4 * Math.sin(3 * u), z + 3]; };
  beam(k, Array.from({ length: 11 }, (_, i) => spine(lerp(-1.02, 0.72, i / 10))), [[7, 8]], { n: 6, paint: 'patch', ends: ['dark', 'dark'] });
  k.detail(() => {
    for (let i = 0; i < 13; i++) { const u = lerp(-0.96, 0.66, i / 12), [x, y, z] = spine(u); solid(k, [-1.5, 1.5].map((d) => ngon(6, 5.4).map(([p, q]) => [x + d, y + p, z + q])), { paint: i % 3 ? 'dark' : 'accent', ends: ['dark', 'dark'] }); }
    for (const [dy, dz] of [[5, 3], [-4, 4.6], [1, 6.2]]) beam(k, Array.from({ length: 12 }, (_, i) => { const p = spine(lerp(-1.05, 0.78 + 0.02 * dy, i / 11)); return [p[0], p[1] + dy + 0.7 * Math.sin(i * 1.9), p[2] + dz]; }), [[1.1, 1.1]], { n: 5, paint: 'metal' });
  });
  // And what has grown over all of it since: roots from the spine out to the ribs.
  for (let i = 0; i < 12; i++) {
    const u = lerp(-0.86, 0.68, i / 11), up = i % 2 ? 1 : -1, to = S(u + 0.1 * (hash(i, 3) - 0.5), up * (0.72 + 0.2 * hash(i, 4)), -7), from = spine(u);
    beam(k, curve([from, [lerp(from[0], to[0], 0.3), lerp(from[1], to[1], 0.35), from[2] + 7], [lerp(from[0], to[0], 0.7), lerp(from[1], to[1], 0.8), lerp(from[2], to[2], 0.6) + 5], to], k.fine ? 3 : 1), [[4.2, 3.6], [2.6, 2.2], [1.6, 1.2]], { n: 5, paint: 'skin' });
  }
}

/** The living hull, `act` of its wound closed. */
export function drawLivingHull(k) {
  for (const s of scales()) scale(k, s);
  for (const side of [1, -1]) rim(k, side);
  hold(k);
  bones(k);
  crest(k);
  wing(k);
  for (let i = 0; i < PAIRS; i++) for (const side of [1, -1]) shutter(k, i, side);
  return { flame: 0 };
}

/** The most a seam's number is: its distance from the wound's edge, in steps of SEAM_STEP. */
export const SEAMS = 24, SEAM_STEP = 5;
/** How far along the hull's skin (`u`, `v`) lies from the wound, in units of the world. */
function fromWound(u, v) {
  const c = Math.max(-TEAR, Math.min(TEAR, u)), [a, b] = woundAt(c), r = bowAt(u).r * BOW;
  return Math.hypot((u - c) * HULL_HALF, Math.max(a - v, v - b, 0) * r);
}
/**
 * The light in its seams: between its rows of scales and along the rim, all in the lamp's paint, each piece's number (its
 * geometry's `round`) how far it lies from the wound, from 1; and in the wound itself, the plates' own edges, as SEAMS + 1.
 */
export function drawHullSeams(k) {
  const piece = (pts, w) => {
    const [u, v] = pts[Math.floor(pts.length / 2)], n = 1 + Math.min(SEAMS - 1, Math.floor(fromWound(u, v) / SEAM_STEP));
    k.tag(n, () => beam(k, pts.map(([a, b, off]) => S(a, b, off)), [[w, w]], { paint: 'lamp', ends: ['lamp', 'lamp'] }));
  };
  for (let r = 0; r < ROWS - 1; r++) {
    const v = (rowAt(r) + rowAt(r + 1)) / 2, a = brokenAt(r), b = brokenAt(r + 1), [from, to] = [Math.max(a[0], b[0]) + 0.01, Math.min(a[1], b[1]) - 0.01];
    const n = Math.floor((to - from) / 0.05);
    for (let i = 0; i < n; i++) {
      const [u0, u1] = [lerp(from, to, i / n), lerp(from, to, (i + 0.94) / n)];
      if (inWound((u0 + u1) / 2, v, 0.17) || hash(r, 90 + Math.floor(i / 3)) < 0.45) continue;
      piece([[u0, v, 0.9], [(u0 + u1) / 2, v, 1.2], [u1, v, 0.9]], 0.62);
    }
  }
  k.tag(SEAMS + 1, () => { // the hold's own: strands from its far wall, and beads where they part
    for (let i = 0; i < 9; i++) {
      const u = lerp(-0.4, 0.4, i / 8), v0 = -0.3 + 0.5 * hash(i, 31);
      beam(k, curve([0, 0.3, 0.7, 1].map((t, q) => S(u + 0.05 * Math.sin(i + 2 * t), v0 + 0.34 * (t - 0.4), -17 + 6 * Math.sin(Math.PI * t) - q % 2)), 3), [[0.5, 0.5], [1.1, 1.1], [0.35, 0.35]], { n: 5, paint: 'lamp', ends: ['lamp', 'lamp'] });
    }
  });
  for (const s of [1, -1]) for (let i = 0; i < 30; i++) { // a line of it round the rim
    const at = (t) => { const u = TEAR * (2 * t - 1), [a, b] = woundAt(u); return [u, (s > 0 ? b : a) + s * 0.055, 3.35]; };
    piece([at(i / 30), at((i + 0.5) / 30), at((i + 0.92) / 30)], 0.7);
  }
}

/**
 * The repair drone: it grew, so it is a creature's shape in a machine's stuff. A lapped shell over its back, a blunt head
 * with one lamp, four jointed arms, the front two with tools, and a small jet. `act`: its arms reach.
 */
export function drawDrone(k) {
  for (const [i, [z, w, h, l]] of [[0.62, 0.56, 0.4, 1.3], [0.02, 0.74, 0.54, 1.15], [-0.62, 0.6, 0.46, 1.1]].entries()) { // three plates, each over the one behind it
    const grid = [0, 0.5, 1].map((t) => [-1, -0.6, 0, 0.6, 1].map((s) => [s * w * (0.62 + 0.38 * t ** 0.7) * (i ? 1 : 1.15 - 0.5 * t), h * (1 - s * s) ** 0.5 * (0.72 + 0.34 * t) - 0.06 + 0.05 * (2 - i), z - l / 2 + l * t * (1 + 0.16 * (1 - s * s))]));
    shell(k, grid, [0, -0.4, z], 0.1, { paint: i === 1 ? 'body' : i ? 'body' : 'patch', edge: 'skin', inner: 'dark' });
  }
  for (const z of [-0.02, 0.62]) solid(k, [z - 0.05, z + 0.05].map((q) => ngon(8, 0.52).map(([x, y]) => [x, y * 0.8, q])), { paint: 'lamp', ends: ['lamp', 'lamp'] }); // light in its seams
  solid(k, [[-1.05, 0.2], [-0.5, 0.42], [0.5, 0.4], [1.25, 0.14]].map(([z, r]) => ngon(6, r).map(([x, y]) => [x, y * 0.8 - 0.06, z])), { paint: 'dark', ends: ['dark', 'dark'] });
  solid(k, [[-1.46, 0.13], [-1.26, 0.27], [-0.96, 0.3]].map(([z, r]) => ngon(6, r).map(([x, y]) => [x, y, z])), { paint: 'metal', ends: ['lamp', 'dark'] });
  for (const s of [1, -1]) {
    shell(k, [0, 1].map((t) => [0, 1].map((q) => [s * (0.3 + 0.55 * q), 0.1 + 0.28 * q, 0.95 + 0.85 * q + 0.5 * t * (1 - 0.5 * q)])), [0, -2, 1.4], 0.06, { paint: 'body', edge: 'skin', inner: 'patch' }); // two fins astern
    for (const fore of [1, 0]) {
      const z = fore ? -0.6 : 0.3, hip = [s * 0.4, -0.12, z], elbow = [s * (fore ? 1.15 : 1.2), 0.3, z + (fore ? -0.5 : 0.4)], wrist = [s * (fore ? 0.95 : 1.15), -0.35, z + (fore ? -1.5 : 0.95)], tip = [s * (fore ? 0.4 : 0.95), -0.7, z + (fore ? -2.1 : 1.2)];
      beam(k, [hip, elbow], [[0.2, 0.2], [0.13, 0.13]], { n: 5, paint: 'metal' });
      beam(k, [elbow, wrist], [[0.13, 0.2], [0.09, 0.11]], { n: 5, paint: 'body' });
      beam(k, [wrist, tip], [[0.1, 0.1], [0.03, 0.03]], { n: 5, paint: 'metal' });
    }
  }
}
