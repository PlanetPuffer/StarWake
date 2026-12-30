// The Bloom's basic soldier, the bell, in three ways of standing: a hard dome of thick staves with a flared rim, light under the rim and in the seams, an eye in the
// cleft at its front and a bore grown into it. Nothing on it hangs, swells or swings: every part is rigid and turns on another. y up, -z ahead, some 7 high here (SCALE: beside a tank).
//
// Its state: `walk` the rounds its legs have gone (none: it stands), `under` how high the ground lies at each foot (as `feet` lists them; none: flat), `look` (-1 to 1, its eye, right is +),
// `aim` where its bore points ([right, up], radians), `kick` (0 to 1) its shot, `jolt` (0 to 1, `from` [x, z] the way it was struck) a hit it takes, `fall` seconds since it died, `charge` the light run up it.
import { BONE, DARK, FIRE, HORN, IVORY, LIGHT, PLUM, along, each, mix, round, turnAbout } from './shellwork.js';
import { Matrix4 } from 'three';
import { frame, hinged, limb, point, rig } from './rig.js';
import { step } from './movers.js';

const { sin, cos, PI, max, min, hypot, asin, atan2 } = Math, clamp = (v) => min(1, max(0, v)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); }, plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
export const HEM = (u, v) => (v < 0.25 ? PLUM : BONE);

// ---------- how it is drawn ----------
/** A leaf of shell about the upright: at angle `a`, `half` wide each way (radians, by v), its outside `[r, y]` along `line`; `keel` how far its middle stands out; `foot` how much further its lower end reaches at its middle, `twist` how far it winds on its way up. */
export function leaf(s, a, line, half, { keel = 0, foot = 0, twist = 0, ...o } = {}) {
  return s.plate((u, v) => { const [r, y] = along(line, v), w = Array.isArray(half) ? along(half, v) : half, x = 2 * u - 1; return round(a + x * w + twist * (v - 0.4), max(0.02, r + keel * (1 - Math.abs(x)) * (1 - 0.5 * v)), y - foot * (1 - Math.abs(x + 0.15)) * (1 - v) ** 3); }, { out: round(a, 1, 0.2), ...o });
}
export const hook = (s, pts, w, o = {}) => s.horn(pts, pts.map((_, i) => (i === pts.length - 1 ? [0.03, 0.03] : [w * (1 - 0.28 * i), w * (1.1 - 0.28 * i)])), { n: 4, rows: 3, ...o });
/** A hard ring or wall turned about the upright: `rows` ([[r, y], ...]) from its foot up, all round or from `a0` to `a1`. */
export function turned(s, rows, { n = 14, a0 = 0, a1 = 2 * PI, paint = BONE, flow = 0.5 } = {}) {
  const P = ([r, y], j) => round(mix(a0, a1, j / n), r, y), L = rows.reduce((d, p, i) => d + (i ? hypot(p[0] - rows[i - 1][0], p[1] - rows[i - 1][1]) : 0), 0);
  let at = 0; for (let i = 0; i < rows.length - 1; i++) { const to = at + hypot(rows[i + 1][0] - rows[i][0], rows[i + 1][1] - rows[i][1]) / L; for (let j = 0; j < n; j++) s.quad(P(rows[i], j), P(rows[i + 1], j), P(rows[i + 1], j + 1), P(rows[i], j + 1), Array.isArray(paint) ? paint[i] : paint, flow, [[0, at, -1, L], [0, to, -1, L], [1, to, -1, L], [1, at, -1, L]]); at = to; }
}
/** Its eye at the middle of a dark socket the body draws: the lit slit, and the hot middle of it apart. */
const eyeParts = (w, h, d = 0.24) => ({ slit: (s) => s.core([0, 0, 0], [w, h, d], { nu: 8, nv: 4, flow: 1 }), pupil: (s) => s.core([0, 0, 0], [min(w, h) * 0.95, min(w, h) * 1.15, d * 1.2], { nu: 7, nv: 4, paint: FIRE, flow: 1 }) });
/** A bore grown of shell from the ball it turns on (0) along -z, its mouth `l` ahead: `n` thick leaves lapped round a lit throat, a hard lip about its mouth. */
export const bore = (l, w, n = 3) => (s) => s.within(turnAbout([0, 0, 0], [1, 0, 0], -PI / 2), () => {
  s.core([0, -0.1, 0], [w * 1.15, w * 1.15, w * 1.15], { nu: 8, nv: 4, paint: PLUM });
  turned(s, [[w * 0.74, 0], [w * 0.7, l * 0.84]], { n: 8, paint: LIGHT }); turned(s, [[w * 0.66, l * 0.76], [w * 1.12, l * 0.86], [w * 1.2, l * 0.98], [w * 0.78, l], [w * 0.7, l * 0.9]], { n: 8, paint: [HORN, HORN, IVORY, DARK] });
  s.core([0, l * 0.9, 0], [w * 0.76, w * 0.1, w * 0.76], { nu: 8, nv: 2, flow: 1 });
  each(n, (a) => leaf(s, a, [[w * 1.1, -w * 0.5], [w * 1.42, l * 0.16], [w * 1.12, l * 0.5], [w * 0.94, l * 0.82]], [0.7, 0.98, 0.9, 0.5].map((x) => (x * 3) / n), { t: 0.2, nu: 2, nv: 3, keel: 0.16 }), 0.5);
});
/** One stave of the bell's wall, about angle 0, its lip drawn to a point, wound a little; `line` ([[r, y], ...]) from its lip up, `n` of them to the round; `over`: a second one lapped over it. */
const stave = (line, n, { over = false, foot = 0.55, twist = 0.24 } = {}) => (s) => {
  const w = PI / n; leaf(s, 0, line, [w * 0.88, w * 0.92, w * 0.97, w], { t: 0.36, nu: 2, nv: 2, keel: 0.34, foot, twist, paint: HEM });
  if (over) leaf(s, 0.04, [1, 2, 3].map((i) => plus(line[i], [[0.4, -0.1], [0.32, 0], [0.12, 0.15]][i - 1])), [w * 0.62, w * 0.72, w * 0.7], { t: 0.32, nu: 2, nv: 1, keel: 0.34, foot, twist: twist * 0.7 });
};
/** Its rim, `r` out at `y`: one hard flared ring, open by `gap` (radians either way) at its front, `barbs` ([angle, ...]) of thick horn on it; light on its underside, and a lit trough between it and the staves, seen from the air. */
export function rim(s, r, y, { gap = 0, barbs = [], n = 15, band = 0.95, deep = 1.05 } = {}) {
  const [a0, a1] = [gap, 2 * PI - gap]; turned(s, [[r - 0.85, y + 0.2], [r - 0.14, y - 0.14], [r + 0.08, y + 0.1], [r - 0.06, y + 0.42], [r - 0.36, y + 0.42], [r - deep, y + 0.5]], { a0, a1, n, paint: [LIGHT, IVORY, BONE, BONE, LIGHT] });
  turned(s, [[r - deep, y + 0.45], [r - deep - 0.1, y + band + 0.3]], { n: 12, paint: LIGHT, flow: 1 });
  for (const a of barbs) hook(s, [round(a, r - 0.3, y + 0.24), round(a, r + 0.4, y + 0.3), round(a, r + 0.62, y - 0.35)], 0.46);
}
/** What shuts it at the top: three plates wound to its crown, the light between them seen from the air. `line` from their lips up. */
const crown = (line, { twist = 0.6, foot = 0.45 } = {}) => (s) => { turned(s, [[line[0][0] - 0.6, line[0][1]], ...line.slice(1, 3).map(([r, y]) => [r - 0.42, y - 0.12]), [max(0.03, line[3][0] - 0.35), line[3][1] - 0.25], [0.03, line[3][1] - 0.45]], { n: 9, paint: LIGHT }); each(3, (a, i) => leaf(s, a, line.map(([r, y]) => [r, y + 0.12 * i]), [0.9, 0.9, 0.86, 0.8], { t: 0.36, nu: 3, nv: 3, keel: 0.3, twist, foot })); };
/** What a leg goes in: a stout post, a flared sleeve of shell round it, and a foot that is a small bell itself, light under the sleeve's edge. Drawn from the joint (0) down -y. */
const thigh = (l, w) => (s) => { turned(s, [[w * 0.8, -l], [w, 0], [w * 0.7, 0.35]], { n: 6, paint: PLUM }); };
const shin = (l, w) => (s) => {
  turned(s, [[w * 0.8, -l - 0.1], [w * 1.05, -l * 0.8]], { n: 6, paint: LIGHT });
  turned(s, [[w * 1.0, -l * 0.74], [w * 1.42, -l * 0.86], [w * 1.36, -l * 0.62], [w * 1.0, -l * 0.3], [w * 0.98, 0.3]], { n: 7, paint: [DARK, IVORY, PLUM, BONE] });
  leaf(s, 0, [[w * 1.62, -l * 0.8], [w * 1.3, -l * 0.35], [w * 1.2, 0.15], [w * 0.95, 0.75]], [0.8, 0.85, 0.8, 0.4], { t: 0.2, nu: 2, nv: 2, keel: 0.22, foot: 0.25, twist: 0.2 });
};
const foot = (up, w) => (s) => { turned(s, [[w * 1.32, 0], [w * 1.42, up * 0.22], [w * 1.0, up * 0.7], [w * 0.7, up]], { n: 9, paint: [IVORY, BONE, PLUM] }); each(3, (a) => hook(s, [round(a, w * 0.85, up * 0.66), round(a, w * 1.5, up * 0.52), round(a, w * 1.78, 0.02)], w * 0.5, { rows: 2 }), 0.5); };

// ---------- how it stands and falls ----------
const LOOK = { inner: 0x86e010, second: 0xdcffa0, beat: 1.25, fill: 0.24 };
/** How its bell goes on `n` single steps a round: driven on over the planted feet with each, down as it lands, still between; and the jolt of a hit, the kick of a shot. */
export function carried({ walk = null, kick = 0, jolt = 0, from = [0, -1] }, { beats, surge = 0.35, sink = 0.14, roll = 0.03, pivot = 2 }) {
  const w = walk === null ? 0 : walk * beats * 2 * PI, on = walk === null ? 0 : 1;
  return hinged(frame([on * roll * 3 * cos((w / beats)), -on * sink * (0.5 + 0.5 * cos(w)), on * -surge * 0.5 * sin(w) + 0.28 * kick]), [0, pivot, 0], [0.07 * kick + 0.03 * on * sin(w + 0.6) + 0.3 * jolt * from[1] * -1, 0.05 * jolt, on * roll * sin(w / beats) + 0.3 * jolt * from[0]]);
}
/** Feet at `stands` ([[x, z], ...]) on the ground, each lifted in its turn (`beats`: which turn each has), bent legs up to `hips` in the bell. */
function legs(own, { walk = null, under = [0, 0, 0, 0], fall = null }, { hips, stands, beats, l1, l2, up, stride, duty, lift = 1.0 }) {
  return stands.flatMap(([x, z], i) => {
    const [y, dz] = walk === null ? [0, 0] : step(walk + beats[i], duty, stride, lift, 0.05), g = under[i], slip = fall === null ? 0 : 0.9 * ease(fall / 0.35), far = hypot(x, z), at = [x * (1 + slip / far), y + g, (z + dz) * (1 + slip / far)];
    const { upper, lower, foot: end } = limb(point(own, hips[i]), plus(at, [0, up, 0]), l1, l2, [x / far, 0.25, z / far], [-z / far, 0, x / far]);
    return [['thigh', upper], ['shin', lower], ['foot', frame(plus(end, [0, -up, 0]), [walk === null ? 0 : -0.25 * clamp(y / lift), -atan2(x, -z), 0])]];
  });
}
/** `fall` seconds after it died: its legs give and it comes down on its rim like a bell set down hard, rocks once, and its staves part and lie where they fall. `low`: how far down. */
const downed = (own, fall, low, side = 1) => (fall === null ? own : hinged(frame([0, -low * min(1, (fall / 0.32) ** 2) + 0.35 * max(0, sin(clamp((fall - 0.32) / 0.3) * PI)), 0]), [0, 2, 0], [0.05 * side * ease(fall / 0.3), 0, 0.12 * side * ease(fall / 0.3) * (1 - 0.7 * ease((fall - 0.6) / 0.3))]).multiply(own));
/** The staves of a bell, each on its hinge at the rim (`[r, y]`); `parts` which of them there are; opening as it falls. */
const staves = (own, n, [r, y], fall, names) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * 2 * PI, q = fall === null ? 0 : clamp((fall - 0.55 - 0.13 * ((i * 2) % n)) / (0.6 + 0.12 * (i % 3))), open = (1.85 + 0.15 * sin(i * 5)) * q * q, slid = 0.9 * ease(q);
  return [names(i), own.clone().multiply(frame([0, 0, 0], [0, -a, 0])).multiply(frame([0, y - 0.25 * q, -r - slid], [-open, 0, 0])).multiply(frame([0, -y, r]))];
});
/** What it burned in, sinking into its floor (`low`) as the staves leave it. */
const sunk = (own, fall, low) => { const q = fall === null ? 0 : ease((fall - 0.8) / 0.7); return own.clone().multiply(frame([0, low * 0.85 * q, 0])).multiply(new Matrix4().makeScale(1 + 0.1 * q, 1 - 0.85 * q, 1 + 0.1 * q)); };
const face = (own, [x, y, z], { look = 0, fall = null }, swing = 0.3) => (fall > 0.9 ? [] : [['slit', own.clone().multiply(frame([x, y, z]))], ['pupil', own.clone().multiply(frame([x + swing * look, y, z - 0.1 + 0.08 * look * look]))]]);
const gunAt = (own, at, { aim = [0, 0], kick = 0 }) => { const f = frame(at, [aim[1], -aim[0], 0]); return ['bore', own.clone().multiply(f).multiply(frame([0, 0, 0.45 * kick]))]; };
/** The cap comes down with the staves gone from under it, and lies on its side. */
const capOf = (own, fall, high, side) => { if (fall === null) return own; const q = clamp((fall - 0.75) / 0.6); return own.clone().multiply(hinged(frame([side * 0.9 * q, -high * q * q, 0.4 * q]), [0, high + 1.4, 0], [0.25 * q, 0, -side * 0.95 * q * q])); };

// ---------- 1. on three legs: a tall bell, one leg ahead and two behind ----------
const A = { rim: [3.0, 3.1], line: [[3.02, 3.3], [2.72, 3.85], [2.42, 4.7], [2.0, 5.85]], n: 5 };
const three = {
  body(s) { // its rim and its floor; and (core) the lining under the staves, lit in their seams, with the socket of its eye
    rim(s, 3.85, 2.2, { gap: 0.62, barbs: [1.45, 2.55, -2.4, -1.35] }); turned(s, [[0.05, 2.5], [2.7, 2.4]], { paint: DARK, n: 10 });
  },
  core(s) { turned(s, [[2.45, 3.0], [2.02, 4.5], [1.6, 5.8]], { paint: LIGHT, n: 10 }); s.core([0, 4.2, -1.3], [1.4, 1.15, 1.15], { nu: 8, nv: 4, paint: DARK });
  },
  stave: stave(A.line, A.n), lapped: stave(A.line, A.n, { over: true }),
  brow: (s) => { leaf(s, 0, [[2.95, 5.1], [2.6, 5.35], [2.3, 5.65], [2.05, 5.95]], [0.72, 0.66, 0.62, 0.6], { t: 0.38, nu: 4, nv: 1, keel: 0.4, foot: 0.25 }); for (const k of [1, -1]) leaf(s, k * 0.6, [[3.9, 2.1], [3.05, 2.95], [2.6, 4.0], [2.4, 5.2]], [0.08, 0.1, 0.11, 0.12], { t: 0.38, nu: 1, nv: 2, foot: 0.3 }); },
  cap: crown([[2.42, 5.4], [2.08, 6.2], [1.2, 7.2], [0.26, 7.75]]),
  ...eyeParts(1.0, 0.36), bore: bore(2.8, 0.64), thigh: thigh(1.5, 0.72), shin: shin(1.65, 0.6), foot: foot(0.75, 0.72),
};
const THREE_LEGS = { hips: [0, 1, 2].map((i) => round((i / 3) * 2 * PI, 1.65, 2.9)), stands: [0, 1, 2].map((i) => { const [x, , z] = round((i / 3) * 2 * PI, 2.75, 0); return [x, z]; }), beats: [0, 1 / 3, 2 / 3], l1: 1.5, l2: 1.65, up: 0.75, stride: 4.4, duty: 0.74 };
function threePose(st) {
  const { fall = null } = st, own = downed(carried(st, { beats: 3 }), fall, 2.2);
  return [['body', own], ['core', sunk(own, fall, 3.0)], ...staves(own, A.n, A.rim, fall, (i) => (i ? (i % 2 ? 'lapped' : 'stave') : 'brow')), ['cap', capOf(own, fall, 3.6, 1)], ...face(own, [0, 4.4, -2.35], st, 0.5), gunAt(own, [0, 2.95, -1.8], st), ...legs(own, st, THREE_LEGS)];
}

// ---------- 2. on four short legs, wide apart: a low broad bell, its bore out through one shoulder ----------
const B = { rim: [3.4, 3.0], line: [[3.42, 3.2], [3.12, 3.8], [2.85, 4.6], [2.45, 5.6]], n: 5 };
const four = {
  body(s) {
    rim(s, 4.3, 2.1, { gap: 0.6, barbs: [0.95, 2.3, -2.3, -0.95] }); turned(s, [[0.05, 2.4], [3.1, 2.3]], { paint: DARK, n: 10 });
  },
  core(s) { turned(s, [[2.8, 3.1], [2.45, 4.4], [2.0, 5.6]], { paint: LIGHT, n: 10 }); s.core([-0.1, 3.75, -1.7], [1.8, 1.15, 1.25], { nu: 8, nv: 4, paint: DARK });
  },
  stave: stave(B.line, B.n), lapped: stave(B.line, B.n, { over: true }),
  brow: (s) => { leaf(s, 0, [[3.35, 4.75], [3.05, 5.05], [2.8, 5.35], [2.5, 5.7]], [0.66, 0.6, 0.52, 0.5], { t: 0.4, nu: 4, nv: 1, keel: 0.4, foot: 0.25 }); for (const k of [1, -1]) leaf(s, k * 0.6, [[4.35, 2.0], [3.5, 2.85], [3.05, 3.8], [2.85, 4.9]], [0.07, 0.08, 0.08, 0.08], { t: 0.34, nu: 1, nv: 2, foot: 0.3 }); },
  cap: crown([[2.8, 5.3], [2.6, 6.0], [2.15, 6.7], [1.05, 7.0]], { twist: -0.6 }),
  ...eyeParts(0.6, 0.42), bore: bore(3.0, 0.8), thigh: thigh(1.2, 0.8), shin: shin(1.3, 0.66), foot: foot(0.75, 0.8),
};
const FOUR_LEGS = { hips: [0, 1, 2, 3].map((i) => round((i * PI) / 2, 2.2, 2.4)), stands: [[0, -3.2], [3.2, 0], [0, 3.2], [-3.2, 0]], beats: [0, 0.5, 0, 0.5], l1: 1.2, l2: 1.3, up: 0.75, stride: 4.0, duty: 0.62, lift: 0.85 };
function fourPose(st) {
  const { fall = null } = st, own = downed(carried(st, { beats: 2, roll: 0.02 }), fall, 1.85, -1);
  return [['body', own], ['core', sunk(own, fall, 3.1)], ...staves(own, B.n, B.rim, fall, (i) => (i ? (i % 2 ? 'lapped' : 'stave') : 'brow')), ['cap', capOf(own, fall, 3.8, -1)], ...face(own, [-0.95, 4.05, -2.75], st, 0.35), gunAt(own, [0.6, 3.6, -2.2], st), ...legs(own, st, FOUR_LEGS)];
}

// ---------- 3. on its own skirt: four great walls of plate, front with back and side with side; the bore looks out of the lit slit round it ----------
const C = { rim: [2.8, 5.0], line: [[2.8, 5.15], [2.55, 5.6], [2.3, 6.0], [1.95, 6.6]], n: 5, stride: 4.0, duty: 0.6, lift: 0.7, top: 3.2 };
export const skirt = {
  body(s) { rim(s, 3.62, 4.2, { barbs: [1.2, 2.5, -2.5, -1.2], band: 0.8 }); },
  post(s) { turned(s, [[1.9, 1.6], [2.35, 2.2], [2.2, 2.9], [2.66, 3.0], [2.5, 4.45]], { n: 12, paint: [PLUM, LIGHT, DARK, LIGHT] }); turned(s, [[0.05, 1.7], [1.9, 1.6]], { paint: LIGHT, n: 10 }); }, // what the walls hang on, lit in the slit between them and the bell
  core: (s) => turned(s, [[2.3, 4.9], [1.6, 6.5]], { n: 10, paint: LIGHT }),
  stave: stave(C.line, C.n, { foot: 0.45 }),
  cap: crown([[2.35, 6.15], [2.0, 6.8], [1.2, 7.55], [0.26, 8.0]]),
  wall: (s) => { leaf(s, 0, [[3.75, 0.45], [3.1, 1.1], [2.8, 2.1], [2.75, C.top]], [0.62, 0.68, 0.72, 0.66], { t: 0.36, nu: 4, nv: 4, keel: 0.4, foot: 0.4, paint: HEM }); hook(s, [[0, 1.5, -3.2], [0, 1.6, -4.15], [0, 0.75, -4.55]], 0.42); },
  side: (s) => { leaf(s, PI / 2, [[3.75, 0.45], [3.1, 1.1], [2.8, 2.1], [2.75, C.top]], [0.72, 0.76, 0.78, 0.7], { t: 0.36, nu: 4, nv: 4, keel: 0.4, foot: 0.4, paint: HEM }); hook(s, [[3.2, 1.5, 0], [4.15, 1.6, 0], [4.5, 0.75, 0]], 0.42, { side: [0, 0, 1] }); },
  // Its eye is no eye in a face: one hot slit that runs about in the lit band, under a lid of horn, well to the side of the bore.
  ...eyeParts(0.8, 0.24, 0.24), socket: (s) => { s.core([0, -0.12, 0], [0.95, 0.85, 0.75], { nu: 8, nv: 4, paint: DARK }); s.within(turnAbout([0, 0, 2.35], [0, 1, 0], 0.62), () => s.horn([[-0.95, 0.2, -0.3], [0, 0.44, -0.62], [0.95, 0.2, -0.3]], [[0.06, 0.06], [0.3, 0.16], [0.06, 0.06]], { side: [0, 0, 1], n: 4, rows: 4 })); }, bore: bore(2.9, 0.66),
};
/** A wall of the skirt that turns on its top (`[y, z]`) about the way across, its foot (at rest `z0` ahead) `dz` along and `y` up. */
export const walls = ([y1, z1], z0, dz, y) => { const L = hypot(z0 - z1, y1), rest = asin((z0 - z1) / L), to = asin(max(-0.95, min(0.95, (z0 + dz - z1) / L))), low = y1 - L * cos(to); return hinged(frame([0, y - low, 0]), [0, y1, z1], [rest - to, 0, 0]); };
function skirtPose(st) {
  const { walk = null, under = [0, 0, 0, 0], aim = [0, 0], fall = null } = st, own = downed(carried(st, { beats: 2, surge: 0.3 }), fall, 3.75), slot = [2.35 * sin(aim[0] * 0.8), 3.6, -2.35 * cos(aim[0] * 0.8)], on = own.clone().multiply(frame(slot, [0, -aim[0], 0])), eyed = hinged(on, [0, 0, 2.35], [0, 0.62, 0]).multiply(frame([0, 0.02, -0.34]));
  const stands = [[0, -1, 0], [PI, 1, 0], [0, 0, 0.5], [PI, 0, 0.5]].map(([turn, k, beat], i) => {
    const [y, dz] = walk === null ? [0, 0] : step(walk + beat, C.duty, C.stride, C.lift, 0.05), name = i < 2 ? 'wall' : 'side', z0 = 3.75 * k, g = under[i], splay = fall === null ? 0 : ease(fall / 0.4);
    const f = walls([C.top, 2.75 * k], z0, dz, y + g); if (splay) return [name, frame([0, -0.15 * splay, 0]).multiply(frame([0, 0, 0], [0, i === 1 ? PI : i === 3 ? PI : 0, 0])).multiply(hinged(frame(), i < 2 ? [0, 0.2, -3.75] : [3.75, 0.2, 0], i < 2 ? [-1.25 * splay, 0, 0] : [0, 0, -1.25 * splay]))];
    return [name, f.multiply(frame([0, 0, 0], [0, turn, 0]))];
  });
  const q = fall === null ? 0 : clamp(fall / 0.32) ** 2;
  return [['body', own], ['post', fall === null ? own : frame([0, -1.4 * q, 0]).multiply(new Matrix4().makeScale(1 - 0.1 * q, 1 - 0.7 * q, 1 - 0.1 * q))], ['core', sunk(own, fall, 4.9)], ...staves(own, C.n, C.rim, fall, () => 'stave'), ['cap', capOf(own, fall, 2.8, 1)], ['socket', on], ['slit', eyed], ['pupil', eyed.clone().multiply(frame([0.3 * (st.look ?? 0), 0, -0.06]))], ['bore', on.clone().multiply(frame([0, -0.12, 0.1 + 0.5 * (st.kick ?? 0)], [aim[1], 0, 0]))], ...stands];
}

export const IDS = ['three', 'four', 'skirt'], STRIDE = { three: THREE_LEGS.stride, four: FOUR_LEGS.stride, skirt: C.stride };
/** Where each foot of one is, [x, z], `walk` rounds in: what `under` tells the ground of. */
export const feet = (id, walk) => { const { stands, beats, duty, stride, lift } = id === 'three' ? THREE_LEGS : id === 'four' ? FOUR_LEGS : { ...C, stands: [[0, -3.75], [0, 3.75], [3.6, 0], [-3.6, 0]], beats: [0, 0, 0.5, 0.5] }; return stands.map(([x, z], i) => [x, z + (walk === null ? 0 : step(walk + beats[i], duty, stride, lift ?? 1, 0.05)[1])]); };
/** How large each stands beside a navy's tank (9 high): some 6. */
export const SCALE = { three: 0.78, four: 0.8, skirt: 0.78 };
/** Where a shot leaves it, its bore straight ahead, in its own drawing. */
export const MOUTH = { three: [0, 2.95, -4.7], four: [0.6, 3.6, -5.3], skirt: [0, 3.48, -5.2] };
// Up in the dark under the bell, where nobody looks, a thigh may brush the lining, and the bore runs back into its socket as it fires.
const why = 'up in the dark under the bell', MEANT = { three: [['thigh (11)', 'core (1)'], ['thigh (11)', 'bore (10)']], four: [['thigh (11)', 'core (1)'], ['thigh (11)', 'bore (10)'], ['bore (10)', 'core (1)']], skirt: [['wall (13)', 'socket (9)']] };
const travel = { walk: [0, 1], kick: [0, 1], jolt: [0, 0.6] };
export const BELLS = [rig('three', [7, 8, 8], three, threePose, { ...LOOK, size: 2.1 }), rig('four', [8.5, 6.8, 9], four, fourPose, { ...LOOK, size: 2.3 }), rig('skirt', [8, 8, 8.5], skirt, skirtPose, { ...LOOK, size: 2.2 })].map((m) => ({ ...m, travel, allow: MEANT[m.name].map(([part, into]) => ({ kind: 'cuts', part, into, why })) }));
