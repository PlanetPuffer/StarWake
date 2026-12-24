// The landmarks drawn with the ship kit, and the sea's needles (docs/superpowers/specs/2026-12-24-planet-fights-design.md,
// section 4): a ring fallen from orbit, a dead walker, a warship broken in two, rock stacks with a dead beacon. Plain data
// the sim and the view share: a relic's `pieces` ({ shape, at, turn }: a shape of gen/shipkit/relics.js, where it stands
// and how it is turned, three rows of three), its `stacks` of rock, and what it is solid with, laid along each shape by
// hand (SOLIDS): `rods` (bars, see gen/landmarks.js) and `balls` ([{ pos, radius }]).
import { createNoise3D, fbm3 } from '../core/noise.js';
import { createRng } from '../core/rng.js';
import { add, cross, normalize, scale } from './geom.js';

/** World units to one of a shape's. */
export const UNIT = 10;
const TAU = Math.PI * 2;
const SINK = 6; // a foot reaches this far under the floor
const THIN = 0.3; // no rod is thinner than this to a shot: a ship cannot see a gap that small

// ---------- turns, as three rows of three ----------

const about = {
  x: (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]],
  y: (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]],
  z: (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]],
};
const mul = (a, b) => a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
const turned = (m, v) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
/** Turned `x` about its own X axis, then `z` about Z, then `y` about Y: three's 'YXZ'. */
const euler = (x, y = 0, z = 0) => mul(about.y(y), mul(about.x(x), about.z(z)));
/** Facing along `z` (what points back), its top toward `up`. */
function facing(z, up) {
  const back = normalize(z), right = normalize(cross(up, back)), top = cross(back, right);
  return [0, 1, 2].map((i) => [right[i], top[i], back[i]]);
}

// ---------- the shapes, and their solids ----------

/** The ring's piece: `R` round, `N` lengths of it over `span` radians from its foot, those `bare` of plate. Its angle runs from the foot (-Z) up and over. */
export const RING = Object.freeze({ R: 21, N: 26, span: 2.75, from: -0.08, bare: (i) => i > 20 || i === 9 || i === 10 });
/** Its broken end's torn beams: across, out from the middle, and how far on they reach (radians). */
export const TORN = [[1.7, 21.3, 0.12], [-1.1, 20.6, 0.2], [0.3, 21.1, 0.08], [-1.8, 21.2, 0.15]];
export const ringAt = (a, r, x = 0) => [x, Math.sin(a) * r, -Math.cos(a) * r];

/** The siege walker's legs: where each hip is and which way its foot stands out, the thigh's and shin's lengths, their bulk and a foot's reach. */
export const LEGS = (() => {
  const round = (angles, r, y) => angles.flatMap((d) => [1, -1].map((s) => [s * Math.sin((d * Math.PI) / 180) * r, y, -Math.cos((d * Math.PI) / 180) * r]));
  return { hips: round([42, 98, 154], 4.5, 0.5), out: round([36, 96, 156], 1, 0), thigh: 5.6, shin: 10.6, bulk: 1.15, reach: 2 };
})();
export const BARREL = 15.5; // its gun's length ahead of the trunnion
/** Its yoke: blocks round a circle this far out, none in front. */
export const YOKE = { R: 4.3, blocks: 10, from: 38, step: 28.4 };
/** The warship's torn frames at a break: [x, y] at the plate, and how far each reaches out of it. */
export const FRAMES = Array.from({ length: 9 }, (_, i) => ({ x: Math.sin((i / 8) * Math.PI - Math.PI / 2) * 2.9, y: i % 2 ? 1.2 : -1.6, out: 0.5 + ((i * 7) % 4) * 0.3 }));

const rod = (a, b, r0, r1 = r0) => ({ rod: [a, b, Math.max(THIN, r0), Math.max(THIN, r1)] });
/** A box about `c`, `h` its half-sizes, turned by `turn` about its middle; `n` how many balls fill it each way (else as many as BALL asks). */
const box = (c, h, { turn = null, n = null } = {}) => ({ box: { c, h, turn, n } });
const both = (solids) => solids.flatMap((s) => [s, s.rod
  ? { rod: [...s.rod.slice(0, 2).map(([x, y, z]) => [-x, y, z]), ...s.rod.slice(2)] }
  : { box: { ...s.box, c: [-s.box.c[0], s.box.c[1], s.box.c[2]] } }]);
/** `solids` stood at `at`, turned by `turn`. */
const moved = (solids, at, turn) => solids.map((s) => (s.rod
  ? { rod: [...s.rod.slice(0, 2).map((p) => add(at, turned(turn, p))), ...s.rod.slice(2)] }
  : { box: { ...s.box, c: add(at, turned(turn, s.box.c)), turn: s.box.turn ? mul(turn, s.box.turn) : turn } }));

/** A gunhouse of size `w`, its two barrels `long`. */
const gunhouse = (w, long) => [box([0, 0.32 * w, 0], [0.72 * w, 0.34 * w, 0.85 * w]), ...both([rod([0.23 * w, 0.32 * w, -0.9 * w], [0.23 * w, 0.32 * w, (-0.76 - long) * w], 0.12 * w)])];
const frames = (z, way) => FRAMES.map(({ x, y, out }) => rod([x, y, z], [x * 1.06, y, z + way * out], 0.13));
/** Where the warship's gunhouses stand, and how each is turned. */
export const WARGUNS = { bow: { at: [0, 2.15, -11.4], yaw: 0.5 }, stern: { at: [0, 1.75, 13.6], yaw: 2.6 } };

/** What each shape is solid with, in its own units. */
const SOLIDS = {
  ring: (() => {
    const { R, N, span, from, bare } = RING, step = span / N, end = from + span, out = [];
    for (let i = 0; i < N; i++) {
      const m = from + (i + 0.5) * step, turn = about.x(m - Math.PI / 2);
      if (!bare(i)) out.push(box(ringAt(m, R - 0.1), [2.25, 1.0, (step * R) / 2], { turn, n: [4, 1, 2] }));
      else out.push(box(ringAt(m - step / 2, R - 0.2), [2.0, 0.75, 0.12], { turn: about.x(m - step / 2 - Math.PI / 2), n: [5, 2, 1] }), ...both([rod(ringAt(m - step / 2, R - 0.2, 1.65), ringAt(m + step / 2, R - 0.2, 1.65), 0.6)]));
    }
    return [...out, ...TORN.map(([x, r, d]) => rod(ringAt(end, r, x), ringAt(end + d, r - d * 4, x * 1.15), 0.16))];
  })(),
  spoke: [box([0, 0, 0], [0.7, 0.6, 6.5])],
  yoke: [
    ...Array.from({ length: YOKE.blocks * 2 }, (_, i) => ((YOKE.from + (i + 0.5) * (YOKE.step / 2)) * Math.PI) / 180)
      .map((a) => ({ ball: [[Math.sin(a) * YOKE.R, 0, -Math.cos(a) * YOKE.R], 1.0] })),
    ...both([box([1.65, 0.05, 0.4], [0.45, 0.95, 2.7]), rod([1.9, -0.1, 0.6], [4.0, -0.1, 0.9], 0.42), rod([1.8, -0.1, -1.2], [3.7, -0.1, -1.9], 0.3)]),
    box([0, 0, 4.2], [1.5, 0.3, 1.8]), rod([2.3, 0.5, 4.2], [2.3, 4.7, 4.3], 0.1),
  ],
  gun: [rod([0, 0, 3], [0, 0, -1.6], 1.02), rod([0, 0.1, -1.6], [0, 0, -7], 0.95, 0.8), rod([0, 0, -7], [0, 0, -13.3], 0.62, 0.55), rod([0, 0, -13.3], [0, 0, -BARREL], 0.78), rod([-1.3, 0, 0], [1.3, 0, 0], 0.45)],
  door: [box([0.86, 0.6, -0.4], [0.9, 1.15, 1.7]), box([0.7, 0.35, 1.75], [0.7, 0.8, 0.55])],
  core: [rod([0, 0, 0], [0, 2.5, 0], 1.3)],
  turret: [box([0, 0.22, 0], [0.44, 0.26, 0.56]), rod([0, 0.22, -0.4], [0, 0.22, -1.85], 0.22)],
  thigh: [rod([0, -0.05, 0.3], [0, -0.05, -LEGS.thigh], 0.8, 0.62)],
  shin: [rod([0, 0.05, 0.4], [0, 0.05, -3.2], 0.92), rod([0, 0.05, -3.2], [0, 0, -7.8], 0.92, 0.55), rod([0, 0, -7.8], [0, 0, -LEGS.shin], 0.45)],
  foot: Array.from({ length: 4 }, (_, i) => (i / 4) * TAU + Math.PI / 4).map((a) => rod([0, -0.3, 0], [-Math.sin(a) * LEGS.reach, -0.55, -Math.cos(a) * LEGS.reach], 0.5, 0.3)).concat(rod([0, -0.6, 0], [0, 0.35, 0], 0.62, 0.4)),
  bow: [
    box([0, -0.15, -10.4], [2.75, 2.25, 1.4]), box([0, 0, -13.0], [2.25, 2.2, 1.3]), box([0, 0.4, -15.3], [1.75, 2.4, 1.1]), box([0, 0.8, -17.3], [1.12, 2.45, 1.0]), box([0, 1.1, -19.1], [0.38, 2.5, 0.9]),
    ...moved(gunhouse(1.5, 2), WARGUNS.bow.at, about.y(WARGUNS.bow.yaw)), rod([0, 2.6, -15], [0, 5, -15.4], 0.1), ...frames(-9, 1),
  ],
  stern: [
    box([0, -0.55, 7.2], [3.3, 2.2, 3.2]), box([0, -0.45, 12.6], [3.0, 2.15, 2.2]), box([0, 0.05, 16.4], [2.35, 1.85, 1.6]),
    box([0, 2.35, 7.6], [2.05, 0.75, 3.3]), box([0, 3.6, 6.8], [1.6, 0.7, 2.2]), box([0, 4.85, 6.2], [1.15, 0.65, 1.2]), // its house
    box([0, 6.7, 8.1], [1.0, 2.05, 0.75]), box([0, 5.1, 9.45], [1.0, 1.9, 0.65]), box([0, 3.75, 10.8], [0.78, 0.95, 0.8]), box([0, 8.2, 8.1], [1.3, 0.3, 0.4]), rod([0, 8.4, 8.4], [0, 9.6, 8.4], 0.85), // its tower
    rod([0, 5.4, 5.6], [0.3, 10.5, 6.2], 0.16), rod([-1.3, 8.4, 5.9], [1.7, 8.7, 5.9], 0.09), rod([-0.8, 9.6, 6], [1.2, 9.8, 6], 0.07), // its mast
    ...moved(gunhouse(1.5, 2), WARGUNS.stern.at, about.y(WARGUNS.stern.yaw)), ...frames(4, -1),
  ],
  beacon: [rod([0, -1.6, 0], [0, 5.6, 0], 0.72, 0.3), box([0, 3.85, 0], [0.9, 0.25, 0.9]), rod([0, 5.5, 0], [0, 6.7, 0], 0.5), box([0.72, 2.7, 0], [0.95, 0.62, 0.15], { turn: euler(0.2, 0.5, 0.3) })],
};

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

/** `pieces` with what they are solid with in the world: `{ pieces, rods, balls }`. */
export function standing(pieces) {
  const rods = [], balls = [];
  for (const { shape, at, turn } of pieces) {
    const world = (p) => add(at, scale(turned(turn, p), UNIT));
    for (const s of SOLIDS[shape]) {
      if (s.rod) rods.push({ a: world(s.rod[0]), b: world(s.rod[1]), r0: s.rod[2] * UNIT, r1: s.rod[3] * UNIT });
      else for (const q of s.box ? pack(s.box) : [{ pos: s.ball[0], radius: s.ball[1] }]) balls.push({ pos: world(q.pos), radius: q.radius * UNIT });
    }
  }
  return { pieces, rods, balls };
}

// ---------- the needles' rock ----------

const LOW = -16; // a stack's shape is measured from this far under the water
const noises = new Map(); // a stack's noise by its seed: the sim and the view ask for the same few
function noiseOf(seed) {
  if (!noises.has(seed)) {
    if (noises.size > 16) noises.clear();
    noises.set(seed, createNoise3D(createRng(seed)));
  }
  return noises.get(seed);
}

/**
 * A point on the rock of `stack` ({ x, y, z, w, h, lean, seed, foot }: its middle at the water, how wide at its foot and
 * high over the water, how it leans, and the floor's height), `a` round it and `t` of the way up from LOW to its top (under
 * 0: on down to the floor): `{ pos, crag, t }`, `crag` (0 to 1) how far it stands out there.
 */
export function rockAt({ x, y, z, w, h, lean, seed, foot }, a, t) {
  const noise = noiseOf(seed), tall = h - LOW, up = t < 0 ? LOW + (LOW - (foot - y)) * t : LOW + t * tall, shade = Math.max(0, t);
  const n = (p, q, s, octaves) => 0.5 + 0.7 * fbm3(noise, p, q, s, { octaves });
  const crag = Math.min(1, Math.max(0, n(Math.cos(a) * 1.3, Math.sin(a) * 1.3, up * 0.012, 3))), cut = n(Math.cos(a) * 3 + 9, Math.sin(a) * 3, up * 0.03, 2);
  const crown = Math.max(0, shade - 0.86) * 7;
  const k = (0.68 + crag * 0.6 + (Math.floor(shade * 9 + crag * 2) % 2) * 0.05 - Math.max(0, cut - 0.6) * 0.4) * (1 - crown * 0.5);
  const r = w * (1 - 0.7 * shade) * k;
  return { pos: [x + Math.cos(a) * r + lean * shade * tall, y + up + crown * (crag - 0.4) * w * 0.12, z + Math.sin(a) * r], crag, t };
}

/** The balls a stack is solid with over the water: rings of them just inside its face, or one where it is thin. */
function stackBalls(stack) {
  const tall = stack.h - LOW, out = [];
  for (let t = 0.02; t < 1;) {
    const mid = [stack.x + stack.lean * t * tall, 0, stack.z], face = Array.from({ length: 12 }, (_, i) => rockAt(stack, (i / 12) * TAU, t).pos);
    const wide = face.reduce((s, p) => s + Math.hypot(p[0] - mid[0], p[2] - mid[2]), 0) / 12, ball = Math.min(10, wide * 0.6);
    if (wide < 13) out.push({ pos: [mid[0], stack.y + LOW + t * tall, mid[2]], radius: wide * 1.05 });
    else {
      // Each ball stands by how far the rock does over the patch it is for, more by its furthest than its middle: a crag between two balls is covered too.
      const n = Math.ceil((TAU * wide) / ball), up = (0.475 * ball) / tall;
      const stands = Array.from({ length: 2 * n }, (_, i) => [-up, 0, up].map((dt) => { const { pos } = rockAt(stack, (i / (2 * n)) * TAU, Math.min(1, t + dt)); return Math.hypot(pos[0] - mid[0] - stack.lean * dt * tall, pos[2] - mid[2]); }));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, patch = [2 * i + 2 * n - 1, 2 * i, 2 * i + 1].map((j) => stands[j % (2 * n)]);
        const r = 0.75 * Math.max(...patch.flat()) + 0.25 * patch[1][1] - 0.85 * ball;
        out.push({ pos: [mid[0] + Math.cos(a) * r, stack.y + LOW + t * tall, mid[2] + Math.sin(a) * r], radius: ball });
      }
      if (wide > 2 * ball) out.push({ pos: [mid[0], stack.y + LOW + t * tall, mid[2]], radius: wide - ball }); // its heart
    }
    t += (Math.min(ball, wide) * 0.95) / tall;
  }
  return out;
}

// ---------- the relics ----------

/** The least and the most a line from `a` to `b` ([u, y, v] in its frame) stands over the floor under it. */
function over(floor, a, b, n = 16) {
  const hs = Array.from({ length: n + 1 }, (_, i) => { const [u, y, v] = a.map((p, k) => p + ((b[k] - p) * i) / n); return y - floor(u, v); });
  return [Math.min(...hs), Math.max(...hs)];
}

/** Each relic built in its frame (see gen/landmarks.js assemble) from the stream `r`, or null where it cannot stand. */
export const RELICS = {
  /** A piece of a great ring that fell from orbit, one foot in the sand and the other end torn off in the air, a spoke fallen under it. */
  ring(r, { P, floor, leg, face }) {
    const { R, N, span, from } = RING, roll = r.range(0.04, 0.14) * (r.chance(0.5) ? 1 : -1), foot = -Math.cos(from) * R * UNIT;
    const y = floor(0, foot) - Math.sin(from) * R * UNIT - 8;
    const lift = (i) => { const a = from + ((i + 0.5) / N) * span; return [y + Math.sin(a) * R * UNIT, -Math.cos(a) * R * UNIT]; };
    for (let i = 5; i < N; i++) { const [h, v] = lift(i); if (h < floor(0, v) + 45) return null; } // the ground rises into it
    const pieces = [{ shape: 'ring', at: P(0, y, 0), turn: face(about.z(roll)) }], legs = [leg(0, foot)];
    const yaw = r.range(0.5, 1), [u, v] = [r.range(25, 45), -r.range(110, 140)], ends = [-1, 1].map((s) => [u + s * Math.sin(yaw) * 62, v + s * Math.cos(yaw) * 62]).map(([p, q]) => [p, floor(p, q) + 1, q]);
    const [a, b] = ends.map((p) => P(...p)), [low, high] = over(floor, ...ends);
    // Left out where it would bridge a hollow or lie through an outcrop: it is 6 round.
    if (low > -14 && high < 12) pieces.push({ shape: 'spoke', at: scale(add(a, b), 0.5), turn: facing(add(b, scale(a, -1)), [0.3, 1, 0]) });
    return { ...standing(pieces), legs };
  },

  /** A siege walker that never got up again: every leg folded out under it, the armour fallen open off a core long cold, the sand to its deck. */
  walker(r, { P, floor, leg, face }) {
    const SANK = 1.2, H = (p) => floor(p[0] * UNIT, p[2] * UNIT) / UNIT; // in its own units
    const mean = LEGS.out.reduce((s, [x, , z]) => s + H([x * 9.2, 0, z * 9.2]), 0) / 6, y = Math.max(mean, H([0, 0, 0])) + 2;
    const body = euler(r.range(-0.12, -0.05), 0, r.range(-0.08, 0.08)), pieces = [], legs = [];
    const put = (shape, at, turn) => pieces.push({ shape, at: P(at[0] * UNIT, (at[1] - SANK) * UNIT, at[2] * UNIT), turn: face(turn) });
    const on = (shape, at, turn = euler(0)) => put(shape, add([0, y, 0], turned(body, at)), mul(body, turn));
    on('yoke', [0, 0, 0]);
    on('gun', [0, 0.1, -1.4], euler(r.range(-0.16, 0.02), r.range(-0.12, 0.12)));
    on('core', [0, 0.7, 3.9]);
    for (const s of [-1, 1]) on('door', [s * 0.95, 0.05, 4.2], s > 0 ? euler(0, 0, -0.9) : mul(euler(0, 0, 0.9), about.y(Math.PI)));
    for (const [x, z, yaw] of [[-4.1, 1.9, 0.9], [4.1, 1.9, -0.9], [-3.0, -3.5, 0.4], [3.0, -3.5, -0.4]]) on('turret', [x, 0.72, z], about.y(yaw));
    for (const [i, h] of LEGS.hips.entries()) {
      const hip = add([0, y, 0], turned(body, h)), dir = LEGS.out[i], sweep = r.range(0.6, 1);
      // The knee comes down to the ground, its thigh's length away, and the shin lies folded out along it.
      const reach = (from, way, long, clear) => { let to = add(from, scale(way, long)); for (let j = 0; j < 8; j++) { to[1] = Math.min(from[1] + 2.5, H(to) + clear); to = add(from, scale(normalize(add(to, scale(from, -1))), long)); } return to; };
      const knee = reach(hip, dir, LEGS.thigh, 0.75), ankle = reach(knee, normalize(add(scale(dir, 0.55), [0, 0, -sweep])), LEGS.shin, 0.6);
      if (over(floor, ...[knee, ankle].map(([u, h, v]) => [u * UNIT, (h - SANK) * UNIT, v * UNIT]))[1] > 14) return null; // its shin, 9 round, would bridge a hollow
      const back = (a, b) => add(a, scale(b, -1));
      put('thigh', hip, facing(back(hip, knee), [0, 1, 0]));
      put('shin', knee, facing(back(knee, ankle), [0, 1, 0]));
      const up = normalize(add(normalize(back(knee, ankle)), [0, 0.4, 0])), side = normalize(cross(up, [0, 0, 1]));
      put('foot', ankle, facing(cross(side, up), up));
      legs.push(leg(ankle[0] * UNIT, ankle[2] * UNIT));
    }
    return { ...standing(pieces), legs };
  },

  /** A warship run onto the shallows and broken in two: her after part heeled over with her tower still up, her bow gone down ahead. */
  warship(r, { floor, ground, leg, P, face }) {
    const heel = r.chance(0.5) ? 1 : -1; // the same wreck, or its mirror in how it lies
    const poses = [{ zs: [70, 150], at: [0, -4, -10], turn: euler(0.07, -0.12 * heel, -0.16 * heel) }, { zs: [-105, -150], at: [-25 * heel, -34, 25], turn: euler(0.2, 0.32 * heel, 0.26 * heel) }];
    const [stern, bow] = poses.map(({ zs, at, turn }) => ({ at, turn, keel: zs.map((z) => add(at, turned(turn, [0, -24, z]))) }));
    // It settles till every part of its keel is in the bed: with its deck awash it lies too deep, and not in the water at all it is ashore.
    const beds = [stern, bow].map(({ keel }) => keel.map(([u, , v]) => floor(u, v) - ground));
    const y = Math.min(9, ...[stern, bow].flatMap(({ keel }, i) => keel.map((k, j) => beds[i][j] - 4 - k[1])));
    if (y < -7 || Math.max(...beds[0]) > -4 || Math.max(...beds[1]) > 8) return null;
    const legs = [stern, bow].flatMap(({ keel }) => keel.map(([u, , v]) => leg(u, v)));
    for (const part of [stern, bow]) part.at = add(part.at, [0, ground + y, 0]);
    return { ...standing([['stern', stern], ['bow', bow]].map(([shape, { at, turn }]) => ({ shape, at: P(...at), turn: face(turn) }))), legs };
  },

  /** Needles of rock standing out of the sea, a dead beacon on the tallest. */
  needles(r, { P, floor, ground, leg, face }) {
    const stacks = [], legs = [], turn = r.range(0, TAU);
    for (const [u0, v0, w0, h0, lean] of [[0, 0, 60, 242, 0.05], [96, 26, 38, 160, -0.06], [-92, 44, 32, 112, 0.08], [150, -46, 22, 68, 0], [-40, 96, 20, 54, 0.1]]) {
      const k = stacks.length ? r.range(0.8, 1.2) : 1, [u, v] = [u0 * Math.cos(turn) - v0 * Math.sin(turn), u0 * Math.sin(turn) + v0 * Math.cos(turn)], bed = floor(u, v);
      if (bed > ground - 2 || bed < ground - 110) return null; // on dry land, or too deep
      const [x, , z] = P(u, 0, v);
      stacks.push({ x, y: ground, z, w: w0 * (1 + (k - 1) * 0.6), h: h0 * k * (stacks.length ? 1 : r.range(0.94, 1.02)), lean, seed: r.int(0, 0x7fffffff), foot: bed - SINK });
      legs.push(leg(u, v));
    }
    const [tallest] = stacks, tall = tallest.h - LOW, seat = rockAt(tallest, 0, 1).pos[1], top = [tallest.x + tallest.lean * tall, seat, tallest.z];
    const beacon = standing([{ shape: 'beacon', at: top, turn: face(euler(r.range(-0.08, 0.08), 0, r.range(-0.08, 0.08))) }]);
    const roots = stacks.map(({ x, z, y, w, foot }) => ({ a: [x, foot, z], b: [x, y + LOW, z], r0: w * 0.8, r1: w * 0.8 }));
    return { ...beacon, stacks, rods: [...beacon.rods, ...roots], balls: [...beacon.balls, ...stacks.flatMap(stackBalls)], legs };
  },
};
