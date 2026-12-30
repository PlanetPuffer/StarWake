// What the Bloom lands on your base, drawn into the kit in shell (shellparts.js; drawn first in docs/mockups/bloom-army/units.js and
// pod.js): the soldier, a bell of thick plates that hangs over the ground on its own bare heart, a broken ring of shell about that
// and loose pieces round it, touching nothing; and the pod it comes in, a drop of shell on horns, five jaws shut on its load.
//
// Each is drawn as the bodies it moves as (render/bloomarmy.js stands every one of them by a matrix of its own, all in one draw): the
// soldier's `top` turns to its mark, its `low` hangs level below; the pod's `foot` stands and its `jaw` falls open, five times. And
// `far`, the whole soldier in a few faces, for where no more can be seen. y up, -z ahead, in the world's units, about the middle the
// sim hits it by: a soldier's BELL_HANGS over the ground, a pod's its plan's foot.
import { Matrix4 } from 'three';
import { BONE, DARK, HORN, IVORY, LIGHT, PLUM, TAU, along, each, hash, mix, round, shellwork, turnAbout } from './shellparts.js';

const { PI, abs, hypot, max, min } = Math;
/** Its light, acid green, and how wide a middling plate of either is, which its marks are measured by (shellcoat.js). */
export const ARMY_SHELL = Object.freeze({ inner: 'fire', soldier: 1.45, pod: 2.1 });
const SCALE = 0.66, LOW = 2.05;      // the drawing's units to the world's; how high in the drawing the soldier's middle lies
const HEM = (u, v) => (v < 0.25 ? PLUM : BONE);

/** `draw(s)`, in units of `scale`, its place `low` at the middle. */
const inUnits = (scale, low, size, draw) => (k) => { const s = shellwork(k, { size }); s.within(new Matrix4().makeScale(scale, scale, scale).multiply(new Matrix4().makeTranslation(0, -low, 0)), () => draw(s)); };

/** A hard ring or wall turned about the upright: `rows` ([[r, y], ...]) from its foot up, `n` faces round, from angle `a0` to `a1`; `paint` one, or one a row. */
function turned(s, rows, { n = 12, a0 = 0, a1 = TAU, paint = BONE, flow = 0.5 } = {}) {
  const P = ([r, y], j) => round(mix(a0, a1, j / n), r, y);
  for (let i = 0; i < rows.length - 1; i++) s.faces(Array.from({ length: n }, (_, j) => [P(rows[i], j), P(rows[i + 1], j), P(rows[i + 1], j + 1), P(rows[i], j + 1)]), Array.isArray(paint) ? paint[i] : paint, flow);
}
/** A leaf of shell about the upright at angle `a`, as shellparts.js `leaf`, its lower end drawn down by `foot` at its middle. */
const leaf = (s, a, line, half, { keel = 0, foot = 0, twist = 0, ...o } = {}) => s.plate((u, v) => {
  const [r, y] = along(line, v), w = Array.isArray(half) ? along(half, v) : half, x = 2 * u - 1;
  return round(a + x * w + twist * (v - 0.4), max(0.02, r + keel * (1 - abs(x)) * (1 - 0.5 * v)), y - foot * (1 - abs(x + 0.15)) * (1 - v) ** 3);
}, { out: round(a, 1, 0.2), ...o });

// ---------- the soldier ----------

const STAVES = 5, WALL = [[2.8, 5.15], [2.55, 5.6], [2.3, 6.0], [1.95, 6.6]], CROWN = [[2.35, 6.15], [2.0, 6.8], [1.2, 7.55], [0.26, 8.0]];
/** The bell: a flared rim, a lit slit all round under it, five staves, a cap wound of three plates; its eye and its one bore ahead; under it its heart, bare, in three horns of shell. */
const top = inUnits(SCALE, LOW, ARMY_SHELL.soldier, (s) => {
  const r = 3.62, y = 4.2;
  turned(s, [[r - 0.85, y + 0.2], [r - 0.14, y - 0.14], [r + 0.08, y + 0.1], [r - 0.06, y + 0.42], [r - 0.36, y + 0.42], [r - 1.05, y + 0.5]], { n: 15, paint: [LIGHT, IVORY, BONE, BONE, LIGHT] });
  turned(s, [[r - 1.05, y + 0.45], [r - 1.15, y + 1.1]], { paint: LIGHT, flow: 1 });
  turned(s, [[2.3, 2.5], [2.2, 2.9], [2.66, 3.0], [2.5, 4.45]], { paint: [DARK, DARK, LIGHT] });
  turned(s, [[2.3, 4.9], [1.6, 6.5]], { n: 10, paint: LIGHT });
  each(STAVES, (a) => leaf(s, a, WALL, [0.88, 0.92, 0.97, 1].map((w) => (w * PI) / STAVES), { t: 0.36, nu: 2, nv: 2, keel: 0.34, foot: 0.45, twist: 0.24, paint: HEM }));
  turned(s, [[1.75, 6.15], [1.58, 6.68], [0.78, 7.43], [0.03, 7.75]], { n: 9, paint: LIGHT });
  each(3, (a, i) => leaf(s, a, CROWN.map(([q, h]) => [q, h + 0.12 * i]), [0.9, 0.9, 0.86, 0.8], { t: 0.36, nu: 3, nv: 3, keel: 0.3, twist: 0.6, foot: 0.45 }));
  s.within(turnAbout([0, 0, 0], [0, 1, 0], 0, [0, 3.6, -2.35]), () => {
    s.core([0, -0.12, 0], [0.95, 0.85, 0.75], { nu: 8, nv: 4, paint: DARK });
    s.within(turnAbout([0, 0, 2.35], [0, 1, 0], 0.62), () => {
      s.horn([[-0.95, 0.2, -0.3], [0, 0.44, -0.62], [0.95, 0.2, -0.3]], [[0.06, 0.06], [0.3, 0.16], [0.06, 0.06]], { side: [0, 0, 1], n: 4, rows: 4 });
      s.core([0, 0, -0.62], [0.8, 0.24, 0.24], { nu: 8, nv: 4, flow: 1 });
    });
    s.within(turnAbout([0, 0, 0], [1, 0, 0], -PI / 2), () => { // its bore, drawn standing, laid ahead: three leaves about a lit throat, a hard lip at its mouth
      const l = BORE.long, w = BORE.wide;
      s.core([0, -0.1, 0], [w * 1.15, w * 1.15, w * 1.15], { nu: 8, nv: 4, paint: PLUM });
      turned(s, [[w * 0.74, 0], [w * 0.7, l * 0.84]], { n: 8, paint: LIGHT });
      turned(s, [[w * 0.66, l * 0.76], [w * 1.12, l * 0.86], [w * 1.2, l * 0.98], [w * 0.78, l], [w * 0.7, l * 0.9]], { n: 8, paint: [HORN, HORN, IVORY, DARK] });
      s.core([0, l * 0.9, 0], [w * 0.76, w * 0.1, w * 0.76], { nu: 8, nv: 2, flow: 1 });
      each(3, (a) => leaf(s, a, [[w * 1.1, -w * 0.5], [w * 1.42, l * 0.16], [w * 1.12, l * 0.5], [w * 0.94, l * 0.82]], [0.7, 0.98, 0.9, 0.5], { t: 0.2, nu: 2, nv: 3, keel: 0.16 }), 0.5);
    });
  });
  turned(s, [[0.05, 1.9], [2.0, 2.1], [2.5, 2.5], [2.3, 2.75]], { paint: [LIGHT, HORN, BONE] });
  s.core([0, 0.25, 0], [1.7, 1.55, 1.7], { nu: 14, nv: 9, flow: 1 });
  each(3, (a) => leaf(s, a, [[1.1, -1.35], [1.95, -0.5], [2.05, 0.6], [1.5, 1.5]], 0.72, { t: 0.35, nu: 2, nv: 4, keel: 0.2 }));
});
const BORE = Object.freeze({ long: 2.9, wide: 0.66 });
/** Where a soldier's shot leaves its bore, so far ahead of its middle and so high over it (world units), and how wide that is: no shot of its is wider. */
export const BELL_MOUTH = Object.freeze({ ahead: (2.35 + BORE.long) * SCALE, up: (3.6 - LOW) * SCALE, wide: 2 * 0.7 * BORE.wide * SCALE });

/** The broken ring: three arcs of thick shell of unlike length and height, light along their inner sides. `[middle, half its length (radians), how high]`. */
const ARCS = [[0, 1.02, 1.0, BONE], [1.98, 0.74, 0.8, IVORY], [3.95, 0.9, 1.15, BONE]];
const TIPPED = turnAbout([0, 0.1, 0], [1, 0, 0.8], 0.13);
const arcs = (s, { nu, nv, t }) => s.within(TIPPED, () => { for (const [a, half, h, tone] of ARCS) {
  leaf(s, a + 0.35, [[3.7, -0.5 * h], [4.75, 0.05 * h], [4.75, 0.9 * h], [4.0, 1.35 * h]], half, { t, nu, nv, keel: 0.3, paint: (u, v) => (v > 0.62 ? PLUM : tone) });
  if (nu > 3) leaf(s, a + 0.35, [[3.15, 0.0], [3.0, 0.7]], half * 0.8, { t: 0.2, nu: 5, nv: 1, out: [0, 0, 1], paint: LIGHT, rim: LIGHT });
} });
/** Loose pieces round it, thick and uneven, some of them low: they hang about where they are as it tips. */
const CHIPS = 5, chip = (s, i) => {
  const salt = i % 3, r = [0.55, 0.42, 0.65][salt], a = (i / CHIPS) * TAU + 1 + 0.5 * hash(i, CHIPS), at = round(a, 4.6 * (0.75 + 0.45 * hash(i, 5)), mix(-2.2, -0.9, hash(i, 9)));
  s.within(turnAbout([0, 0, 0], [1, 0.4, 0.3], 2.4 * hash(i, 3) - 1.2, at).multiply(new Matrix4().makeRotationY(6 * hash(i, 4))), () => s.plate((u, v) => {
    const x = 2 * u - 1, y = 2 * v - 1;
    return [x * r * (1 + 0.3 * hash(salt, 1) * y), 0.34 * r * (1 - x * x) + 0.2 * r * (1 - y * y), y * r * (0.8 + 0.3 * hash(salt, 2)) + 0.2 * r * x];
  }, { t: r * 0.55, nu: 2, nv: 2, out: [0, 1, 0], paint: salt === 1 ? PLUM : BONE }));
};
const low = inUnits(SCALE, LOW, ARMY_SHELL.soldier, (s) => { arcs(s, { nu: 6, nv: 3, t: 1.0 }); for (let i = 0; i < CHIPS; i++) chip(s, i); });

const HOOD = [[2.86, 4.95], [2.45, 6.3], [1.4, 7.55], [0.05, 8.2]];
/** All of it in a few faces, its light and its shell where they are and as wide: what is seen of it past where one is drawn whole. */
const far = inUnits(SCALE, LOW, ARMY_SHELL.soldier, (s) => {
  turned(s, [[2.4, 2.6], [2.6, 4.2], [3.6, 4.15], [3.55, 4.62], [2.6, 4.8]], { n: 8, paint: [LIGHT, IVORY, BONE, LIGHT] });
  turned(s, HOOD, { n: 8 });
  each(3, (a) => { const P = (v, x) => { const [r, y] = along(HOOD, v); return round(a + 0.9 * v + x, 1.02 * r + 0.1, y + 0.05); }; for (const [v, w, x] of [[0.05, 0.4, 0.13], [0.4, 0.8, 0.12]]) s.faces([[P(v, -x), P(w, -x), P(w, x), P(v, x)]], LIGHT, 0.5); }); // the seams of its cap
  turned(s, [[0.05, -1.3], [1.75, -0.35], [1.7, 0.9], [2.4, 2.6]], { n: 5, paint: [LIGHT, LIGHT, HORN], flow: 1 });
  s.within(TIPPED, () => { for (const [a, half, h, tone] of ARCS) turned(s, [[3.75, -0.45 * h], [4.95, 0.75 * h], [4.0, 1.35 * h], [3.2, 0.4 * h], [3.75, -0.45 * h]], { n: 3, a0: a + 0.35 - half, a1: a + 0.35 + half, paint: [tone, PLUM, LIGHT, tone] }); });
  s.within(turnAbout([0, 0, 0], [1, 0, 0], -PI / 2, [0, 3.6, -2.35]), () => turned(s, [[0.85, 0], [0.7, BORE.long], [0.02, BORE.long]], { n: 4, paint: [BONE, DARK] }));
});

// ---------- the pod ----------

const N = 5, POD = 0.72;             // its jaws; the drawing's units to the world's
const LINE = [[6.2, 0], [8.0, 4.6], [8.2, 10], [6.4, 16.4], [3.2, 22], [0.35, 26]], HALF = [0.52, 0.56, 0.57, 0.56, 0.48, 0.12], out = (v, q = 0) => { const [r, y] = along(LINE, v); return [r + q, y]; };
/** How far (radians) a jaw falls to lie on the ground, about `POD_HINGE`: so far out and so far over the pod's middle. */
export const POD_OPEN = 1.4;
export const POD_LONG = 26 * POD;   // nose to hinge, shut: its burst is measured by it
export const POD_JAWS = N, POD_HINGE = Object.freeze({ out: 6.2 * POD, up: 0.4 * POD - 6.5 });
const podUnits = (draw) => inUnits(POD, 6.5 / POD, ARMY_SHELL.pod, draw);
/** Its blunt end and the horns it holds the ground by, and the light it stands about. */
const foot = podUnits((s) => {
  s.core([0, 0.6, 0], [6.4, 3.4, 6.4], { nu: 14, nv: 5, to: 0.55, paint: DARK });
  turned(s, [[6.0, -0.4], [6.75, 0], [6.75, 0.5], [6.1, 0.9]], { n: 15, paint: [HORN, IVORY, HORN] });
  each(N, (a) => s.horn([round(a, 6.0, 1.2), round(a, 8.5, 0.9), round(a, 9.5, -1.6), round(a, 8.8, -4.6)], [[1.1, 1.0], [1.15, 1.0], [0.8, 0.75], [0.05, 0.05]], { side: [Math.cos(a), 0, Math.sin(a)], n: 5, rows: 6, paint: (u, v) => (v < 0.2 ? PLUM : BONE) }), 0.5);
  s.core([0, 0.9, 0], [6.35, 1.6, 6.35], { nu: 12, nv: 4, from: 0.5, flow: 1 });
});
/** One jaw, shut, dead ahead: a great leaf, two lapped on it, a fin of horn down its back, light at its sides and all over its inner face. */
const jaw = podUnits((s) => {
  const at = (v, x, q) => { const [r, y] = out(v, q); return round(x, r, y); }, sub = (from, to, q) => [0, 0.25, 0.5, 0.75, 1].map((t) => out(mix(from, to, t), q));
  leaf(s, 0, LINE, HALF, { t: 0.8, nu: 4, nv: 8, keel: 0.5, paint: (u, v) => (v < 0.13 ? DARK : v < 0.2 || (v > 0.62 && v < 0.72) ? PLUM : BONE), flow: [0, 1] });
  for (const [f, t, w] of [[0.1, 0.38, 0.72], [0.46, 0.74, 0.66]]) leaf(s, 0, sub(f, t, 0.55), [w * 0.5, w * 0.56, w * 0.56, w * 0.5, w * 0.3], { t: 0.6, nu: 2, nv: 4, keel: 0.8, bevel: 0.12 });
  for (const x of [-1, 1]) for (const v of [0.26, 0.5]) s.horn([at(v, x * 0.38, 0.45), at(v + 0.09, x * 0.38, 0.45)], [[0.34, 0.5], [0.34, 0.5]], { n: 4, rows: 1, paint: LIGHT, tip: null });
  s.horn([at(0.5, 0, 0.6), at(0.68, 0, 2.2), at(0.84, 0, 3.6), at(0.97, 0, 4.6)], [[0.6, 2.2], [0.55, 1.9], [0.42, 1.2], [0.04, 0.08]], { n: 5, rows: 6, paint: (u, v) => (v < 0.2 ? PLUM : BONE) });
  s.plate((u, v) => { const [r, y] = out(mix(0.05, 0.9, v), -0.95); return round((2 * u - 1) * along(HALF, mix(0.05, 0.9, v)) * 0.98, r, y); }, { t: 0.2, nu: 5, nv: 6, out: [0, 0, 1], paint: (u) => (min(u, 1 - u) < 0.14 || abs(u - 0.5) < 0.12 ? LIGHT : PLUM), rim: LIGHT, flow: [0, 1] });
  for (const v of [0.22, 0.46]) s.horn([at(v, -0.36, -1.15), at(v, 0.36, -1.15)], [[0.26, 0.26], [0.26, 0.26]], { side: [0, 1, 0], n: 4, rows: 1, paint: HORN, tip: null });
});

/** What is drawn, each into the kit. */
export const ARMY = Object.freeze({ 'bell top': top, 'bell low': low, 'bell far': far, 'pod foot': foot, 'pod jaw': jaw });
/** The whole soldier, and the whole pod with its jaws `open` (0 to 1) of the way, for the check of the drawings and the studio. */
export const wholeBell = (k) => { top(k); low(k); };
export const wholePod = (open = 0) => (k) => {
  foot(k);
  for (let i = 0; i < N; i++) { const m = jawAt(i, open); k.turned((p) => { const [x, y, z] = p, e = m.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }, () => jaw(k)); }
};
const _a = new Matrix4(), _b = new Matrix4();
/** Jaw `i` of a pod, `open` of the way down, in the pod's own frame. */
export function jawAt(i, open, into = new Matrix4()) {
  _a.makeTranslation(0, -POD_HINGE.up, POD_HINGE.out);
  _b.makeRotationX(-POD_OPEN * open - 0.015);
  into.makeTranslation(0, POD_HINGE.up, -POD_HINGE.out).multiply(_b).multiply(_a);
  return into.premultiply(_a.makeRotationY(-(i / N) * TAU));
}
