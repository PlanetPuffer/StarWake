// What the landmarks drawn with the ship kit are put together with (gen/relics.js and the files it names): turns as plain
// arrays, and the rods, boxes and balls a shape is solid with, laid along it by hand in its own units.
import { add, cross, normalize, scale } from './geom.js';

/** World units to one of a shape's. */
export const UNIT = 10;
export const TAU = Math.PI * 2;
export const SINK = 6; // a foot reaches this far under the floor
const THIN = 0.3; // no rod is thinner than this to a shot: a ship cannot see a gap that small

// ---------- turns, as three rows of three ----------

export const about = {
  x: (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]],
  y: (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]],
  z: (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]],
};
export const mul = (a, b) => a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
export const turned = (m, v) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
/** Turned `x` about its own X axis, then `z` about Z, then `y` about Y: three's 'YXZ'. */
export const euler = (x, y = 0, z = 0) => mul(about.y(y), mul(about.x(x), about.z(z)));
/** Facing along `z` (what points back), its top toward `up`. */
export function facing(z, up) {
  const back = normalize(z), right = normalize(cross(up, back)), top = cross(back, right);
  return [0, 1, 2].map((i) => [right[i], top[i], back[i]]);
}

// ---------- round things ----------

/** `n` angles round a circle from `from`. */
export const round = (n, from = 0) => Array.from({ length: n }, (_, i) => from + (i / n) * TAU);
export const onRing = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
/** `keys` ([at, ...values], at rising) at `at`: straight between them, the first or the last past either end. */
export function between(keys, at) {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < at) i++;
  const [a, b] = [keys[i - 1], keys[i]], t = Math.min(1, Math.max(0, (at - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t);
}
/**
 * The map that bends what is drawn straight along Z onto a line in the plane of Y and Z: `line(s)` is where it is `s` along it and
 * which way it runs there, [y, z, dy, dz]. Up (Y) comes to stand square to the line, X stays.
 */
export const bent = (line) => ([x, y, s]) => { const [ly, lz, dy, dz] = line(s); return [x, ly + y * dz, lz - y * dy]; };

// ---------- solids ----------

export const ball = (at, r) => ({ ball: [at, r] });
export const rod = (a, b, r0, r1 = r0) => ({ rod: [a, b, Math.max(THIN, r0), Math.max(THIN, r1)] });
/** A box about `c`, `h` its half-sizes, turned by `turn` about its middle; `n` how many balls fill it each way (else as many as BALL asks). */
export const box = (c, h, { turn = null, n = null } = {}) => ({ box: { c, h, turn, n } });
export const both = (solids) => solids.flatMap((s) => [s, where(s, ([x, y, z]) => [-x, y, z])]);
/** `solids` stood at `at`, turned by `turn`. */
export const moved = (solids, at, turn) => solids.map((s) => where(s, (p) => add(at, turned(turn, p)), turn));
/** Solid `s` with its points put through `f`, a box turned by `turn` too. */
function where(s, f, turn = null) {
  if (s.rod) return { rod: [f(s.rod[0]), f(s.rod[1]), ...s.rod.slice(2)] };
  if (s.ball) return { ball: [f(s.ball[0]), s.ball[1]] };
  return { box: { ...s.box, c: f(s.box.c), turn: turn && s.box.turn ? mul(turn, s.box.turn) : turn ?? s.box.turn } };
}

const BALL = 1.4; // a box is filled with cells about this wide, a ball in each on its outside…
const SNUG = 0.85; // …reaching this share of the way to its cell's corners: a little out of the box's faces, a little short of its corners

/** The balls a box is solid with, in its shape's own units: those on its outside alone, for nothing gets past them. */
function pack({ c, h, turn, n }) {
  const count = n ?? h.map((half) => Math.max(1, Math.round((2 * half) / BALL))), cell = h.map((half, i) => half / count[i]);
  const radius = Math.max(Math.hypot(...cell) * SNUG, ...cell), out = [];
  for (let i = 0; i < count[0]; i++) for (let j = 0; j < count[1]; j++) for (let k = 0; k < count[2]; k++) {
    const at = [i, j, k];
    if (at.every((v, q) => v > 0 && v < count[q] - 1)) continue;
    const p = at.map((v, q) => -h[q] + (2 * v + 1) * cell[q]);
    out.push({ pos: add(c, turn ? turned(turn, p) : p), radius });
  }
  return out;
}

/**
 * `(pieces) => { rods, balls }`: what pieces are solid with in the world, each shape's own from `solids` (by name: rods,
 * boxes and balls in its units), which are worked out once and kept.
 */
export function layer(solids) {
  const kept = new Map(), of = (shape) => {
    if (!kept.has(shape)) kept.set(shape, solids[shape].flatMap((s) => (s.rod ? [s] : (s.box ? pack(s.box) : [{ pos: s.ball[0], radius: s.ball[1] }]).map((ball) => ({ ball })))));
    return kept.get(shape);
  };
  return (pieces) => {
    const rods = [], balls = [];
    for (const { shape, at, turn } of pieces) {
      const world = (p) => add(at, scale(turned(turn, p), UNIT));
      for (const { rod: r, ball } of of(shape)) {
        if (r) rods.push({ a: world(r[0]), b: world(r[1]), r0: r[2] * UNIT, r1: r[3] * UNIT });
        else balls.push({ pos: world(ball.pos), radius: ball.radius * UNIT });
      }
    }
    return { rods, balls };
  };
}

/** The least and the most a line from `a` to `b` ([u, y, v] in its frame) stands over the floor under it. */
export function over(floor, a, b, n = 16) {
  const hs = Array.from({ length: n + 1 }, (_, i) => { const [u, y, v] = a.map((p, k) => p + ((b[k] - p) * i) / n); return y - floor(u, v); });
  return [Math.min(...hs), Math.max(...hs)];
}
