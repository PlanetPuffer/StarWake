// The rocky, the ice and the lava planet's landmarks drawn with the ship kit (docs/superpowers/specs/2026-12-24-planet-fights-design.md,
// section 4), as gen/relics.js has the desert's and the ocean's: a listening dish on a hillside, a digging wheel stopped at its
// work, a freighter frozen in to its deck, a drill tower on stilts, foundry towers with a chain bridge, a dam holding back the lava.
// Drawn in gen/shipkit/relicsland.js, but for the dam's lava (flowAt, drawn in render/relics.js).
import { createNoise3D, fbm3 } from '../core/noise.js';
import { createRng } from '../core/rng.js';
import { add, cross, normalize, scale } from './geom.js';
import { SINK, TAU, UNIT, about, both, box, euler, facing, layer, moved, over, rod, turned } from './relickit.js';

const ball = (at, r) => ({ ball: [at, r] });
/** `n` angles round a circle from `from`. */
const round = (n, from = 0) => Array.from({ length: n }, (_, i) => from + (i / n) * TAU);
const onRing = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
/** The beams of a truss between two chords, each from an end to an end, `n` of them back and forth. */
export const webOf = (a, b, n) => Array.from({ length: n }, (_, i) => {
  const at = ([p, q], t) => p.map((v, k) => v + (q[k] - v) * t), [from, to] = i % 2 ? [b, a] : [a, b];
  return [at(from, i / n), at(to, (i + 1) / n)];
});
/** A turn that also draws a shape out `long` times its length along its Z. */
const stretched = (turn, long) => turn.map(([a, b, c]) => [a, b, c * long]);

// ---------- the shapes, and their solids ----------

/** The dish: a bowl `A` wide from its middle and `D` deep, `thick`; its three masts stand at these angles and meet at height `F`. */
export const DISH = { A: 11, D: 4, thick: 0.5, F: 11, masts: round(3, Math.PI / 2), pier: 9, piers: 14 };
export const bowlAt = (r) => DISH.D * (r / DISH.A) ** 2;

/** The digging wheel: its boom `reach` long from the pivot, the wheel `R` round with `buckets`; where its three tracks stand. */
export const DIGGER = { pivot: [0, 6.4, -2.4], reach: 16, R: 4.9, buckets: 10, tracks: [[-4.4, -1.6], [4.4, -1.6], [0, 6.6]], mast: [0, 18.2, 2.4], stays: [6.5, 13], back: 17.5 };

/** The two legs of its mast on one side (`s`), front and back. */
export const mastOf = (s) => [[[s * 2.1, 7.4, 0.2], [s * 0.7, 18.2, 2.2]], [[s * 2.1, 7.4, 6.6], [s * 0.7, 18.2, 2.6]]];

/** The freighter's hull: [z, half width, its deck's height, its bottom's depth]. */
export const HULL = [[-18, 0.25, 2.9, 4], [-15, 1.9, 2.3, 5], [-10.5, 3.2, 1.3, 5], [-3, 3.6, 0.5, 5], [9, 3.6, 0.4, 5], [13.5, 3.1, 0.7, 5], [15.5, 2.4, 0.9, 4]];
const hullAt = (z) => { const i = Math.max(1, HULL.findIndex((k) => k[0] >= z)), [a, b] = [HULL[i - 1], HULL[i]], t = (z - a[0]) / (b[0] - a[0]); return a.map((v, k) => v + (b[k] - v) * t); };
export const HATCHES = [-8.6, -4.2, 0.2, 4.6]; // where its holds are along it
export const POSTS = [-6.4, 2.4];              // and its cranes, one of them down

/** The drill tower: its deck a hexagon this far to a corner, a stilt under each; its tower's half width by height, clad between these. */
export const DRILL = { deck: 6.4, stilt: 11, lean: 0.17, tower: [[0.6, 2.7], [6.4, 2.05], [9.6, 1.7], [14.2, 1.2]], top: 14.2 };
export const towerAt = (y) => { const t = DRILL.tower, i = Math.max(1, t.findIndex((k) => k[0] >= y)), [a, b] = [t[i - 1], t[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); };

/** The foundry's towers: [height, half width] from under the lava up. */
export const TOWERS = {
  furnace: [[-7, 3.7], [0.6, 3.7], [5, 3.0], [12, 2.3], [18.5, 2.0], [20.5, 2.3]],
  kiln: [[-7, 2.9], [3, 2.7], [9.5, 2.2], [12, 3.0], [14.6, 3.0], [16, 1.7]],
  stump: [[-7, 2.2], [2, 2.2], [4.6, 2.05]],
};
export const TORN_WALL = [1.9, 1.4, 0.8, 0.3, 0.5, 1.1, 0.4, 1.0, 1.7]; // what stands of the stump's wall over that, round it
const BRIDGE = { spans: 12, from: 9.2, to: 8.6, sag: 2.2, gone: [4, 5, 9] }; // the chain bridge: its lengths, where it is hung, how far it sags, and where its deck fell

/** The dam: a wall round `R` over `arc` radians either side of its front, `H` high over the lava and `deep` under it, in lengths of `step` radians, half as thick as this by height. */
export const DAM = { R: 12, H: 12.5, deep: 7, arc: 1.65, step: 0.175, half: (y) => 0.75 + 0.95 * Math.min(1, Math.max(0, (12.5 - y) / 19.5)), sill: 8.6 };
export const WALL_WIDE = DAM.R * DAM.step; // a length of it
/** The lava behind the dam: how high it stands, how far back it reaches, in shape units. */
const POOL = { top: 11, back: 18, inside: DAM.R - 0.5 };

const mast = (a) => [onRing(a, DISH.A - 0.2, DISH.D), onRing(a, 0.8, DISH.F)];
const LAND = {
  dish: [
    ...[0.9, 2.2, 3.5, 4.8, 6.1, 7.4, 8.7, 10].flatMap((r) => round(Math.max(3, Math.ceil((TAU * r) / 1.25)), r).map((a) => ball(onRing(a, r, bowlAt(r) - 0.3), 0.85))),
    ...round(54).map((a) => ball(onRing(a, DISH.A, DISH.D - 0.35), 0.85)),
    ...DISH.masts.map((a) => rod(...mast(a), 0.34, 0.24)),
    rod([0, DISH.F - 0.4, 0], [0, DISH.F + 1.9, 0], 1.25), rod([0, DISH.F - 2.6, 0], [0, DISH.F, 0], 0.3), rod([0, DISH.F + 1.8, 0], [0, DISH.F + 4, 0], 0.12),
  ],
  pier: [rod([0, 0, 0], [0, -DISH.pier, 0], 0.62)],

  track: [box([0, 1.05, 0], [1.35, 1.05, 4.1], { n: [2, 2, 5] }), box([0, 2.9, 0], [0.75, 1.1, 0.85])],
  digger: [
    ...[-1.2, 4.4].map((z) => box([0, 3.5, z], [4.5, 0.55, 1.1])), box([0, 3.45, 3], [1.7, 0.5, 4.7]), ...[0.6, 2.6].map((z) => rod([-4.2, 3.5, z], [4.2, 3.5, z], 0.3)), box([0, 4.5, 0.6], [2.35, 0.45, 2.35]), // its frame and the turntable on it
    box([0, 6.3, 3.6], [2.2, 1.35, 5.2]), ...both([rod([1, 6.4, -1.4], [1, 6.4, -2.6], 0.55)]), box([1.5, 8.35, 0.6], [0.7, 0.7, 1.1]),                                   // its house and its cab
    ...both([rod(...mastOf(1)[0], 0.3), rod(...mastOf(1)[1], 0.24), ...webOf(...mastOf(1), 6).map((l) => rod(...l, 0.1))]), // its mast
    ...[10.4, 13.4, 16].map((y) => { const x = 2.1 - ((y - 7.4) / 10.8) * 1.4; return rod([-x, y, 0.2 + ((y - 7.4) / 10.8) * 2], [x, y, 0.2 + ((y - 7.4) / 10.8) * 2], 0.16); }),
    box([0, 18.2, 2.4], [1.0, 0.35, 0.6]), rod([0, 18.4, 2.4], [0, 20.6, 2.4], 0.08),
    ...both([rod([1.4, 7.0, 8.4], [1.2, 9, 16.6], 0.4), rod([0.7, 18.2, 2.6], [1.2, 10.4, 16.6], 0.12)]), box([0, 8.9, DIGGER.back], [2.4, 1.6, 1.5]), // the arm behind, its stays, its weight
    ...[10.5, 13.5].map((z) => rod([-1.3, 7 + ((z - 8.4) / 8.2) * 2, z], [1.3, 7 + ((z - 8.4) / 8.2) * 2, z], 0.3)),
    rod([1.8, 5.6, 5.4], [11.6, 5.0, 10.8], 0.6), box([11.9, 4.2, 11], [0.7, 1.0, 0.7]), // the belt that carried its spoil away
  ],
  boom: [
    ...both([box([1.55, 0.35, -DIGGER.reach / 2], [0.2, 0.75, DIGGER.reach / 2 + 0.4], { n: [1, 2, 16] })]), rod([-1.8, 0, 0], [1.8, 0, 0], 0.55),
    ...[-2.8, -5.6, -8.4].map((z) => rod([-1.5, 0.7, z], [1.5, 0.7, z], 0.3)),
    ...moved([
      ...round(26).map((a) => ball([0, Math.sin(a) * (DIGGER.R - 0.35), Math.cos(a) * (DIGGER.R - 0.35)], 1.0)),
      ...round(DIGGER.buckets, 0.2).flatMap((a) => [-0.35, 0.35].map((x) => ball([x, Math.sin(a) * (DIGGER.R + 0.45), Math.cos(a) * (DIGGER.R + 0.45)], 0.95))),
      ...round(8).map((a) => rod([0, Math.sin(a) * 0.8, Math.cos(a) * 0.8], [0, Math.sin(a) * 4.2, Math.cos(a) * 4.2], 0.26)),
      rod([-1.9, 0, 0], [1.9, 0, 0], 0.8),
    ], [0, 0, -DIGGER.reach], euler(0)),
  ],
  stay: [rod([0, 0, 0], [0, 0, -1], 0.1)],

  freighter: (() => {
    const hull = Array.from({ length: 22 }, (_, i) => HULL[0][0] + 0.76 + i * 1.523).flatMap((z) => {
      const [, w, top, deep] = hullAt(z), mid = (top - 3.3 - 0.8 * deep) / 2; // her side to 3.3 under her deck, and her bottom drawn in below it
      return [box([0, top - 1.6, z], [Math.max(0.2, w - 0.15), 1.7, 0.76]), box([0, mid, z], [Math.max(0.2, w * 0.84), Math.max(0.3, top - 3.3 - mid), 0.76]), box([0, -0.88 * deep, z], [Math.max(0.2, w * 0.64), 0.12 * deep, 0.76])];
    });
    return [
      ...hull,
      ...HULL.slice(1, -2).flatMap(([z, w, top], i) => both([rod([w - 0.12, top + 0.2, z], [HULL[i + 2][1] - 0.12, HULL[i + 2][2] + 0.2, HULL[i + 2][0]], 0.3)])), // its bulwark
      ...HATCHES.map((z) => box([0, hullAt(z)[2] + 0.45, z], [2.2, 0.5, 1.4])),
      ...POSTS.flatMap((z) => both([rod([1.9, 0, z], [1.9, 7, z], 0.24)]).concat(rod([-1.9, 6.6, z], [1.9, 6.6, z], 0.24))),
      rod([1.9, 1.6, -6.7], [0.8, 6.9, -11.5], 0.14), rod([1.9, 6.8, -6.4], [0.8, 6.9, -11.5], 0.05), rod([-1.9, 1.5, 2.1], [-3.4, 0.9, -3.6], 0.14), // a boom still up, a boom on the deck
      box([0, 1.7, 9.9], [2.9, 1.2, 2.9]), box([0, 3.6, 9.7], [2.45, 0.75, 2.4]), box([0, 5.0, 9.4], [2.1, 0.7, 1.9]), box([0, 6.35, 8.9], [3.3, 0.7, 1.1]), // its house and its bridge
      box([0, 5.6, 12], [0.95, 2.4, 0.95]), rod([0, 6.9, 9.6], [0, 12, 9.9], 0.16), rod([-1.4, 10.2, 9.8], [1.4, 10.2, 9.8], 0.08), ...both([rod([1.3, 10.2, 9.8], [0, 11.8, 9.9], 0.04)]), // its funnel and its mast
      box([0, 2.6, -14.6], [0.9, 0.5, 0.7]),
    ];
  })(),
  floe: [box([0, 0, 0], [1.75, 0.2, 1.15], { n: [3, 1, 2] })],

  drill: [
    ...[0, 1, 2].map((i) => box([0, 0, 0], [DRILL.deck * 0.866, 0.55, DRILL.deck / 2], { turn: about.y((i / 3) * Math.PI) })),
    ...round(6, Math.PI / 6).map((a) => rod(onRing(a, DRILL.deck * 0.95, 0.75), onRing(a + TAU / 6, DRILL.deck * 0.95, 0.75), 0.5)), // its rail
    ...[0.9, 3.2, 5.4, 7.6, 9.6, 11.4, 13].map((y) => ball([0, y + 0.8, 0], towerAt(y + 0.8) * 1.12)),
    ...[2, 4.4, 6.4, 8.4, 10.4, 12.2].flatMap((y) => round(4, Math.PI / 4).map((a) => ball(onRing(a, towerAt(y) * 0.72, y), towerAt(y) * 0.6))),
    box([0, 14.4, 0], [1.7, 0.25, 1.7]), rod([-0.4, 15.9, 0], [0.4, 15.9, 0], 1.0), rod([-0.9, 15.9, 0], [0.9, 15.9, 0], 0.16), ...both([rod([0.75, 14.6, 0], [0.75, 16, 0], 0.2)]), rod([-1.2, 14.6, 1.2], [-1.2, 18.6, 1.2], 0.09),
    box([3.9, 1.5, 1.6], [1.0, 0.95, 1.7]), box([-3.8, 1.3, 1.9], [1.0, 0.75, 1.3]), rod([-3.9, 1.35, -3.4], [-3.9, 1.35, -0.4], 0.75),
    rod([2.6, 0.5, -3.8], [2.6, 4.2, -3.8], 0.3), rod([2.6, 4.1, -3.8], [6.6, 5.6, -6.8], 0.2), // its crane
    rod([0, -0.4, 0], [0, -DRILL.stilt, 0], 0.4), rod([0, -0.4, 0], [0, -1.9, 0], 1.0, 0.7),
  ],
  stilt: [rod([0, 0.2, 0], [0, -DRILL.stilt, 0], 0.5, 0.42)],

  ...Object.fromEntries(Object.entries(TOWERS).map(([name, rows]) => [name, [
    ...rows.slice(1).flatMap(([y1, r1], i) => tower(rows[i], [y1, r1])),
    ...(name === 'furnace' ? [rod([3.4, 1, 1.4], [2.6, 14.6, 1.1], 0.5), rod([2.6, 14.6, 1.1], [1.6, 15.6, 0.7], 0.5), ...[6.2, 13.2].flatMap((y) => ring(y, radiusOf(rows, y) + 0.45))] : []),
    ...(name === 'stump' ? TORN_WALL.map((h, i) => { const a = (i / 9) * TAU; return box(onRing(a, 1.76, 4.6 + h / 2), [0.72, h / 2, 0.25], { turn: about.y(Math.PI / 2 - a) }); }) : []),
    ...(name === 'kiln' ? [rod([-2.1, 1, -2.1], [-1.7, 10.2, -1.7], 0.42), ...ring(6.4, radiusOf(rows, 6.4) + 0.45)] : []),
  ]])),
  span: [box([0, -1.7, -0.5], [1.15, 0.18, 0.5], { n: [3, 1, 1] }), ...both([rod([1.25, 0, 0], [1.25, 0, -1], 0.3), rod([1.25, 0, -0.5], [1.15, -1.6, -0.5], 0.08)])],
  bare: both([rod([1.25, 0, 0], [1.25, 0, -1], 0.3)]),

  wall: [...wall(DAM.H, 0), box([0, DAM.H - 0.1, 0], [WALL_WIDE / 2, 0.15, 0.8], { n: [2, 1, 1] })],
  sluice: [...wall(DAM.sill, 0), ...wall(DAM.sill, -1), ...wall(DAM.sill, 1)],
  buttress: [[-7, -2.5, 2.9], [-2.5, 2, 2.1], [2, 6.5, 1.35], [6.5, 10.2, 0.75]].map(([y0, y1, out]) => box([0, (y0 + y1) / 2, 0.4 - out / 2 - DAM.half((y0 + y1) / 2)], [0.6, (y1 - y0) / 2, out / 2 + 0.4])),
  gatehouse: [box([0, 12.6, 0], [1.0, 3.2, 1.25]), box([0, 16.3, 0], [1.3, 0.5, 1.6])],
  gate: [box([0, 16.2, 0], [3.4, 0.45, 0.6]), box([0, 12.8, -0.3], [2.2, 1.7, 0.2], { turn: euler(0, 0, 0.12) }), rod([-1.5, 14.2, -0.3], [-1.5, 16.2, -0.1], 0.1), rod([1.5, 14.6, -0.3], [1.5, 16.2, -0.1], 0.1)],
};

/** The balls of a round tower between two of its rows: rings of them just inside its face. */
function tower([y0, r0], [y1, r1]) {
  const n = Math.max(1, Math.round((y1 - y0) / 1.3)), out = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, r = r0 + (r1 - r0) * t, y = y0 + (y1 - y0) * t, b = Math.min(1.1, r * 0.6);
    for (const a of round(Math.ceil((TAU * r) / 1.3), i * 0.3)) out.push(ball(onRing(a, r - b + 0.25, y), b));
  }
  return out;
}
/** How far out a round tower's face is at height `y`. */
export function radiusOf(rows, y) { const i = Math.max(1, rows.findIndex((k) => k[0] >= y)), [a, b] = [rows[i - 1], rows[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); }
/** A gallery round a tower at height `y`, `r` out. */
function ring(y, r) { return round(Math.ceil((TAU * r) / 1.1)).map((a) => ball(onRing(a, r, y), 0.6)); }
/** A length of the dam's wall up to `top`, `i` lengths along. */
function wall(top, i) {
  const rows = Math.round((top + DAM.deep) / 1.95), high = (top + DAM.deep) / rows / 2, turn = about.y(-i * DAM.step), at = [Math.sin(i * DAM.step) * DAM.R, 0, DAM.R - Math.cos(i * DAM.step) * DAM.R];
  return Array.from({ length: rows }, (_, k) => { const y = -DAM.deep + high * (2 * k + 1); return box(add(at, [0, y, 0]), [WALL_WIDE / 2, high, DAM.half(y)], { turn, n: [2, 1, y > 4 ? 1 : 2] }); });
}

const lay = layer(LAND);

// ---------- the lava behind the dam ----------

let noise = null;
const lumps = (u, v, seed) => fbm3((noise ??= createNoise3D(createRng(17))), u * 0.02, seed, v * 0.02, { octaves: 3 });
/**
 * How high the lava behind `flow`'s dam stands over the lava lake at (u, v), in the world's units along the dam's own axes (v back from it):
 * level behind the wall, falling away to nothing at its edge, `far` of the way out (1 the edge itself).
 */
export function flowAt({ seed }, u, v) {
  const R = POOL.inside * UNIT, L = POOL.back * UNIT, near = Math.min(1, Math.max(0, 1 + v / (0.6 * R))); // by the ends of the wall it has slumped
  const e = v > 0 ? (u / R) ** 2 + (v / L) ** 2 : (u / R) ** 2 * near * near;
  const bump = lumps(u, v, seed), far = Math.min(1, Math.max(0, e + 0.4 * bump * e * (1 - e)));
  return { high: POOL.top * UNIT * (1 - far ** 1.6) + 5 * bump * (1 - far), far };
}
/** Its edge at `a` round it (0 along u, a quarter turn straight back). */
export function flowEdge(a) {
  const R = POOL.inside * UNIT, L = POOL.back * UNIT, c = Math.cos(a), s = Math.sin(a);
  return s <= 0 ? [c * R, s * R] : [c * R, s * L];
}
/** Where the lava runs over the sill and down the dam's face, middle by middle: [v, height over the lake], in the world's units. */
export const SPILL = { half: 23, line: [[-(DAM.R - 3), 10.6], [-(DAM.R - 1), 9.9], [-(DAM.R + 0.5), 9.3], [-(DAM.R + 1.3), 8.8], [-(DAM.R + 1.65), 7.6], [-(DAM.R + 1.85), 4], [-(DAM.R + 2.1), 0], [-(DAM.R + 2.3), -1.5]].map(([v, y]) => [v * UNIT, y * UNIT]) };

/** The balls the lava is solid with: under its skin, square by square, closer together where it is steep; and along the spill. */
function flowBalls(flow, P) {
  const out = [], step = 12.5, r = 12, R = POOL.inside * UNIT, L = POOL.back * UNIT;
  const lean = (u, v) => [flowAt(flow, u + 3, v).high - flowAt(flow, u - 3, v).high, flowAt(flow, u, v + 3).high - flowAt(flow, u, v - 3).high].map((d) => d / 6);
  for (let v = -R; v <= L + step; v += step) for (let u = -R - step; u <= R + step; u += step) {
    const [n, m] = lean(u, v).map((d) => Math.min(4, Math.ceil(Math.hypot(1, d) - 0.2)));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const p = u + ((i + 0.5) / n - 0.5) * step, q = v + ((j + 0.5) / m - 0.5) * step, { high, far } = flowAt(flow, p, q), [du, dv] = lean(p, q);
      if (q < 0 ? Math.hypot(p, q) > R - 5 : far > 1 || (p / R) ** 2 + (q / L) ** 2 > 1.05) continue;
      const thin = Math.max(0, far - 0.8) * 5; // smaller by its edge, where it comes down to nothing
      out.push({ pos: P(...add([p, flow.y + high, q], scale(normalize([-du, 1, -dv]), 3 * thin - 8.5))), radius: r - 4.3 * thin });
    }
  }
  for (const u of [-26, -13, 0, 13, 26]) { // its brink, seen over the sill
    const v = 6 - Math.sqrt(R * R - u * u);
    out.push({ pos: P(u, flow.y + flowAt(flow, u, v).high - 8.5, v), radius: r });
  }
  for (let i = 1; i < SPILL.line.length; i++) for (const t of [0.25, 0.75]) for (const u of [-18, -6, 6, 18]) {
    const [v, y] = [0, 1].map((k) => SPILL.line[i - 1][k] + (SPILL.line[i][k] - SPILL.line[i - 1][k]) * t);
    out.push({ pos: P(u, flow.y + y - 3, v + 4), radius: 9 });
  }
  return out;
}

// ---------- the landmarks ----------

export const LAND_RELICS = {
  /** A listening dish let into a hillside: it lies as the slope does, its low side out on piers. */
  dish(r, { P, floor, leg, face }) {
    const { A, D } = DISH, wide = 1.05 * A * UNIT;
    /** The ground under it on `n` rings, as far apart round them as they are from each other. */
    const ground = (n) => Array.from({ length: n }, (_, i) => ((i + 1) / n) * wide).flatMap((out, i) => round(Math.ceil(TAU * (i + 1)), i).map((a) => [Math.cos(a) * out, Math.sin(a) * out])).map(([u, v]) => [u, floor(u, v), v]);
    const spots = ground(5);
    const mid = spots.reduce((s, p) => s + p[1], 0) / spots.length, spread = spots.reduce((s, [u]) => s + u * u, 0);
    const [gu, gv] = [0, 2].map((k) => spots.reduce((s, p) => s + p[k] * (p[1] - mid), 0) / spread), steep = Math.hypot(gu, gv);
    if (steep < 0.36 || steep > 1) return null; // no hillside, or a cliff
    const up = normalize([-gu, 1, -gv]), turn = facing([gu, steep * steep, gv], up);
    // It is raised till no rock stands in the bowl, on piers where that leaves air under its rim: by a few spots first, which is enough to turn most hills down.
    const raised = (under) => {
      const lift = Math.max(...under.map(([u, h, v]) => { const d = [u, h - mid, v], y = d.reduce((s, q, k) => s + q * up[k], 0); return y - bowlAt(Math.min(A, Math.sqrt(Math.max(0, d.reduce((s, q) => s + q * q, 0) - y * y)) / UNIT)) * UNIT; }));
      const at = add([0, mid, 0], scale(up, lift + 1)), rims = round(DISH.piers).map((a) => add(at, scale(turned(turn, onRing(a, A - 0.7, D - 1.3)), UNIT))).map((rim) => ({ rim, gap: rim[1] - floor(rim[0], rim[2]) }));
      return { at, rims, hang: Math.max(...rims.map((p) => p.gap)) };
    };
    if (raised(spots).hang > DISH.pier * UNIT - SINK) return null;
    const { at, rims, hang } = raised(ground(16)), piers = rims.filter((p) => p.gap >= 4); // elsewhere it lies on the hill
    if (!piers.length || hang > DISH.pier * UNIT - SINK) return null;
    const pieces = [{ shape: 'dish', at: P(...at), turn: face(turn) }, ...piers.map(({ rim }) => ({ shape: 'pier', at: P(...rim), turn: face(euler(0)) }))];
    return { pieces, legs: piers.map(({ rim }) => leg(rim[0], rim[2])), lay: () => lay(pieces), score: hang + 90 * Math.abs(steep - 0.65) };
  },

  /** A giant digging wheel, stopped: it stands on three tracks, its wheel at the end of a boom still in the ground it dug. */
  digger(r, { P, floor, leg, face }) {
    const { pivot, reach, R, tracks, mast: top, stays } = DIGGER;
    // Each track lies along the ground under it, down in it as far as its lowest corner asks.
    const beds = tracks.map(([x, z]) => {
      const tilt = (floor(x * UNIT, (z - 4) * UNIT) - floor(x * UNIT, (z + 4) * UNIT)) / (8 * UNIT);
      const under = [-4, -2, 0, 2, 4].flatMap((v) => [-1.3, 0, 1.3].map((u) => floor((x + u) * UNIT, (z + v) * UNIT) + v * UNIT * tilt));
      return { pitch: Math.atan(tilt), y: Math.min(...under), rough: Math.max(...under) - Math.min(...under) };
    }), floors = beds.map((b) => b.y);
    if (beds.some((b) => b.rough > 9 || Math.abs(b.pitch) > 0.15)) return null;
    const base = Math.max(...floors), drop = base - Math.min(...floors);
    if (drop > 9) return null;
    // Its wheel comes down into the ground, as far as the boom will go.
    const axle = floor(0, (pivot[2] - reach) * UNIT) - base + (R + 0.2) * UNIT, pitch = Math.asin(Math.min(1, Math.max(-1, (axle / UNIT - pivot[1]) / reach)));
    if (Math.abs(pitch) > 0.32) return null;
    for (const [x, y, z] of [[0, 6.6, DIGGER.back], [11.9, 3, 11], [0, 5.2, 11], [6, 4.4, 8], [-4, 2.9, 4], [4, 2.9, 4]]) if (floor(x * UNIT, z * UNIT) > base + y * UNIT) return null; // the ground rises into it
    const tip = add(pivot, turned(about.x(pitch), [0, 0, -reach])), low = over(floor, [0, base + pivot[1] * UNIT - 12, pivot[2] * UNIT], [0, base + tip[1] * UNIT - 12, (tip[2] + R + 1) * UNIT])[0];
    if (low < 4) return null;
    const pieces = [], put = (shape, at, turn = euler(0)) => pieces.push({ shape, at: P(at[0] * UNIT, base + at[1] * UNIT, at[2] * UNIT), turn: face(turn) });
    tracks.forEach(([x, z], i) => put('track', [x, (floors[i] - base) / UNIT - 0.2, z], about.x(beds[i].pitch)));
    put('digger', [0, 0, 0]);
    put('boom', pivot, about.x(pitch));
    for (const long of stays) for (const s of [-1, 1]) {
      const from = add(top, [s * 0.7, 0, -0.2]), to = add(pivot, turned(about.x(pitch), [s * 1.5, 0.9, -long])), away = add(from, scale(to, -1));
      put('stay', from, stretched(facing(away, [0, 1, 0]), Math.hypot(...away)));
    }
    return { pieces, legs: tracks.map(([x, z]) => leg(x * UNIT, z * UNIT)), lay: () => lay(pieces), about: 190 };
  },

  /** A freighter the ice closed on, to its deck: heeled a little, its bow up, slabs of ice heaped along it. */
  icebound(r, { P, floor, leg, face }) {
    const lie = euler(r.range(0.03, 0.07), 0, r.range(0.07, 0.12) * (r.chance(0.5) ? 1 : -1));
    const edge = Array.from({ length: 33 }, (_, i) => hullAt(HULL[0][0] + 0.5 + i)).flatMap(([z, w, top]) => [-1, 1].map((s) => turned(lie, [s * w, top, z])));
    // The ice comes to her deck along most of her, over it here and there. A crack may run up to her or under her: the fewer the better.
    const comes = edge.map(([x, y, z]) => floor(x * UNIT, z * UNIT) - y * UNIT).sort((a, b) => a - b), y = comes[Math.floor(comes.length * 0.6)] + 3;
    const cracks = comes.filter((c) => y - c > 30).length / comes.length;
    if (cracks > 0.12 || comes.at(-1) - y > 14) return null;
    // She rests on the ice at her bow, her middle and her stern, wherever it is highest there: a crack may cross under any one spot.
    const legs = [-13, 0, 11].map((mid) => [-3, -2, -1, 0, 1, 2, 3].map((d) => (mid + d) * UNIT).reduce((a, b) => (floor(0, b) > floor(0, a) ? b : a))).map((v) => leg(0, v));
    const pieces = [{ shape: 'freighter', at: P(0, y, 0), turn: face(lie) }];
    for (let z = -16.5; z < 15; z += r.range(2, 3.2)) for (const s of [-1, 1]) {
      if (r.chance(0.35)) continue;
      const x = s * (hullAt(z)[1] + r.range(0.3, 1.1)), [u, v] = [x * UNIT, z * UNIT], k = r.range(0.55, 1.1);
      const turn = euler(r.range(-0.3, 0.3), r.range(-0.5, 0.5), s * r.range(0.25, 0.65));
      pieces.push({ shape: 'floe', at: P(u, floor(u, v) + r.range(0, 5), v), turn: face(turn).map((row) => row.map((q) => q * k)) });
    }
    return { pieces, legs, lay: () => lay(pieces), score: cracks };
  },

  /** A drill tower over the ice on six stilts, its pipe still down the hole. */
  drill(r, { P, floor, ground, leg, face }) {
    const { deck, stilt, lean } = DRILL, y = ground + r.range(46, 58), feet = round(6, Math.PI / 6), pieces = [{ shape: 'drill', at: P(0, y, 0), turn: face(euler(0)) }], legs = [leg(0, 0)];
    for (const a of feet) {
      const top = onRing(a, (deck - 0.7) * UNIT, y), up = normalize([-Math.cos(a) * lean, 1, -Math.sin(a) * lean]), foot = add(top, scale(up, -stilt * UNIT));
      if (floor(foot[0], foot[2]) < foot[1] + SINK || y - floor(top[0], top[2]) < 20) return null; // it ends over a crack, or the ice comes up to the deck
      const side = normalize(cross(up, [-Math.sin(a), 0, Math.cos(a)]));
      pieces.push({ shape: 'stilt', at: P(...top), turn: face(facing(side, up)) });
      legs.push(leg(foot[0], foot[2]));
    }
    return { pieces, legs, lay: () => lay(pieces), about: 95 };
  },

  /** A foundry's towers standing in the lava, a chain bridge hung between two of them, its deck half fallen. */
  foundry(r, { P, floor, ground, leg, face }) {
    const far = r.range(92, 104), side = r.chance(0.5) ? 1 : -1, stands = [['furnace', -far, 0], ['kiln', far, r.range(-12, 12)], ['stump', r.range(-20, 20), side * r.range(75, 95)]];
    const feet = stands.flatMap(([shape, u, v]) => round(4).map((a) => [Math.cos(a), Math.sin(a)].map((q, i) => [u, v][i] + q * (TOWERS[shape][0][1] - 0.85) * UNIT)));
    if (feet.some(([u, v]) => floor(u, v) > ground + 12 || floor(u, v) < ground - 70 + SINK)) return null;
    const pieces = stands.map(([shape, u, v]) => ({ shape, at: P(u, ground, v), turn: face(euler(0)) }));
    const { spans, from, to, sag, gone } = BRIDGE, [[, u0, v0], [, u1, v1]] = stands, edge = [radiusOf(TOWERS.furnace, from) - 0.5, radiusOf(TOWERS.kiln, to) - 0.5].map((q) => q * UNIT), long = Math.hypot(u1 - u0, v1 - v0);
    const at = (i) => { const t = i / spans, k = (edge[0] + (long - edge[0] - edge[1]) * t) / long; return [u0 + (u1 - u0) * k, ground + (from + (to - from) * t - sag * 4 * t * (1 - t)) * UNIT, v0 + (v1 - v0) * k]; };
    for (let i = 0; i < spans; i++) {
      const [a, b] = [at(i), at(i + 1)], back = add(a, scale(b, -1));
      pieces.push({ shape: gone.includes(i) ? 'bare' : 'span', at: P(...a), turn: face(stretched(facing(back, [0, 1, 0]), Math.hypot(...back) / UNIT)) });
    }
    return { pieces, legs: feet.map(([u, v]) => leg(u, v)), lay: () => lay(pieces), about: 145 };
  },

  /** A dam round the front of a lava flow that came down on it: the flow stands level behind the wall, and runs over where its gate has gone. */
  dam(r, { P, floor, ground, leg, face }) {
    const { R, arc, step, deep } = DAM, front = [-1.2, -0.6, 0, 0.6, 1.2].map((a) => [Math.sin(a) * R * UNIT, -Math.cos(a) * R * UNIT]), beds = front.map(([u, v]) => floor(u, v) - ground);
    if (Math.max(...beds) > 40 || Math.min(...beds) < SINK - deep * UNIT) return null;
    const pieces = [], put = (shape, a) => pieces.push({ shape, at: P(Math.sin(a) * R * UNIT, ground, -Math.cos(a) * R * UNIT), turn: face(about.y(-a)) });
    for (let i = 2; i * step < arc; i++) for (const s of [-1, 1]) {
      put('wall', s * i * step);
      if (i % 2 && i > 2) put('buttress', s * i * step);
    }
    put('sluice', 0);
    put('gate', 0);
    for (const s of [-1, 1]) put('gatehouse', s * step * 2);
    const seed = r.range(0, 100), edge = round(24).map(flowEdge), flow = { y: ground, seed, foot: Math.min(ground, ...edge.map(([u, v]) => floor(u, v))) - SINK };
    [flow.x, , flow.z] = P(0, 0, 0);
    flow.turn = face(euler(0));
    const behind = [[-60, 100], [0, 140], [60, 100]].map(([u, v]) => floor(u, v) - ground), out = [[0, -190], [-80, -160], [80, -160]].map(([u, v]) => floor(u, v) - ground);
    const all = () => { const { rods, balls } = lay(pieces); return { rods, balls: [...balls, ...flowBalls(flow, P)] }; };
    // Best with the lake before it and the land rising behind.
    return { pieces, flow, legs: front.map(([u, v]) => leg(u, v)), lay: all, score: [...beds, ...out].reduce((s, h) => s + Math.max(0, h + 4), 0) - behind.reduce((s, h) => s + Math.min(40, h), 0) / 3 };
  },
};
