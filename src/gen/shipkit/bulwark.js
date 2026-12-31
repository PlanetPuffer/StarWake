// The Bloom's shield walker, the bulwark, drawn into the kit in shell (shellparts.js; drawn first, and chosen, in docs/mockups/bloom-army/bulwark-takes.js, B): a gate of great slabs carried
// ahead either side of a lit cleft, a trench of flares and small missiles roofed by four unlike lids, and four great walls beside it that lift, plant and carry it on.
//
// Drawn as the bodies it moves as (render/bulwarks.js stands each by a matrix of its own, all of one body in one draw): the `body`, the gate's two leaves, the lids, a flare, about its middle,
// BULWARK_OVER over the ground; each `wall` about its foot. y up, -z ahead, in the world's units.
import { Matrix4 } from 'three';
import { BONE, DARK, HORN, IVORY, LIGHT, PLUM, along, mix, round, shellwork, turnAbout } from './shellparts.js';

const { PI, abs, cos, max } = Math;
const SCALE = 0.78, LOW = 5.1, HANG = 1.9; // the drawing's units to the world's; how high in the drawing its middle lies, and how far all of it is lifted from where it is drawn
/** How wide a middling plate of it is, by which its marks are measured (shellcoat.js); how high its middle hangs over the ground, and how far ahead of that its gate's face is. */
export const BULWARK_SHELL = 4.7, BULWARK_OVER = (LOW + HANG) * SCALE, BULWARK_NOSE = 6.1 * SCALE;
/** Drawn about its middle, `low` (the drawing's units) up. */
const inUnits = (draw, low = LOW) => (k) => { const s = shellwork(k, { size: BULWARK_SHELL }); s.within(new Matrix4().makeScale(SCALE, SCALE, SCALE).multiply(new Matrix4().makeTranslation(0, -low, 0)), () => draw(s)); };
const world = ([x, y, z]) => Object.freeze([x * SCALE, (y - LOW) * SCALE, z * SCALE]);

/** A hard ring turned about the upright: `rows` ([[r, y], ...]) from its foot up, `n` faces round; `paint` one, or one a row. */
function turned(s, rows, { n = 9, paint = BONE, flow = 0.5 } = {}) {
  const P = ([r, y], j) => round((j / n) * 2 * PI, r, y);
  for (let i = 0; i < rows.length - 1; i++) s.faces(Array.from({ length: n }, (_, j) => [P(rows[i], j), P(rows[i + 1], j), P(rows[i + 1], j + 1), P(rows[i], j + 1)]), Array.isArray(paint) ? paint[i] : paint, flow);
}

const HIGH = (v) => mix(5.0, 4.3, max(0, v)), DEEP = (v) => mix(-0.8, 8.6, v); // its trench: how high at `v` (0: behind the gate, 1: its stern), and how far back it is there
const GATE = 5.6; // how far behind its middle the gate is drawn about

/** A plate at `P(u, v, how deep in it)` that is shell on its back too, for that is seen here. */
function backed(s, P, o) {
  s.plate((u, v) => P(u, v), o);
  if (!o.thin) s.plate((u, v) => P(mix(0.05, 0.95, u), mix(0.05, 0.95, v), 0.85 * o.t), { nu: 2, nv: 3, thin: true, out: o.out.map((x) => -x), paint: HORN });
}
/** One slab of the gate, about angle `a`: `w` half its width (radians), `r` out, a ridge `ridge` high down it; its top falls from `h` by `fall` on the side `skew` (-1 or 1), and leans back; its foot rises to a point the same way. */
const slab = (s, a, w, r, h, { fall, ridge, skew, t = 1.5, foot = 2.0, back = 2.4, ...o }) => backed(s, (u, v, deep = 0) => {
  const x = 2 * u - 1, off = (x * skew + 1) / 2;
  return round(a + x * w * (1 - 0.12 * v), r + ridge * (1 - abs(x)) - back * v * v - 0.9 * (1 - v) ** 3 - deep, mix(foot + 1.6 * off, h - fall * off ** 1.4, v));
}, { t, nu: 2, nv: 4, bevel: 0.06, out: round(a, 1, 0.1), ...o });
/** The leaf of the gate on side `k`: a great slab and another lapped behind it; the left one stands taller. */
const LEAF = Object.freeze({ 1: 8.8, [-1]: 10.6 }), HEM = (v, tone) => (v < 0.22 ? PLUM : tone);
const gate = (k, o = {}) => (s) => s.within(new Matrix4().makeTranslation(0, 0, GATE), () => {
  slab(s, k * 0.35, 0.27, 11.9, LEAF[k], { skew: k, fall: 1.7, ridge: 1.1, back: 2.3, t: 1.7, paint: (u, v) => HEM(v, BONE), ...o });
  slab(s, k * 0.62, 0.2, 10.6, LEAF[k] - 2.6, { skew: k, fall: 2.2, ridge: 0.9, paint: (u, v) => HEM(v, HORN), ...o });
});
/** What burns in the cleft, and the light the slabs stand before. */
const cleft = (s, { nu = 10, nv = 3, egg = { nu: 9, nv: 7 } } = {}) => s.within(new Matrix4().makeTranslation(0, 0, GATE), () => {
  s.plate((u, v) => { const [r, y] = along([[8.3, 2.4], [8.4, 3.4], [7.7, 4.6], [6.6, 5.6]], v); return round((2 * u - 1) * 0.8, r, y); }, { nu, nv, t: 0.5, out: [0, 0.2, -1], paint: LIGHT, rim: DARK });
  s.core([0, 4.6, -9.6], [0.9, 3.0, 0.9], { ...egg, flow: 1 });
});

/** Its walls: [which side, where along it, how high, how far out, half as long as it is, its tone]; the hind pair stands inside the fore pair, so that they pass, and the fore pair at its longest step ends behind the gate. */
const WALL = [[1, 4.0, 8.8, 7.5, 3.1, BONE], [-1, 4.0, 10.0, 7.5, 3.2, HORN], [1, 9.0, 9.2, 5.8, 3.0, HORN], [-1, 9.0, 8.2, 5.8, 3.0, BONE]];
const wall = ([k, , h, , half, tone]) => (s) => backed(s, (u, v, deep = 0) => {
  const e = 2 * u - 1, [r, y] = along([[0, 0], [0.25, 1.8], [0.1, 0.6 * h], [-1.2, h]], v);
  return [k * (r - deep + 0.8 * (1 - abs(e))), y + 0.22 * e * e * (1 - v) - (v > 0.5 ? 1.3 * (1 - u) * (2 * v - 1) : 0), half * e * mix(1, 0.9, v) + 0.7 * v * v];
}, { t: 1.4, nu: 2, nv: 4, bevel: 0.07, out: [k, 0.3, 0], paint: (u, v) => (v < 0.24 ? PLUM : tone) });
/** Where the middle of each wall's foot is as it stands evenly: beside it and along it, from its middle; and which side it is on. */
export const HOMES = Object.freeze(WALL.map(([k, z, , x]) => Object.freeze({ k, x: k * x * SCALE, z: z * SCALE })));

/** What they stand by: a dark keel lit across in three bands under its lids, a line of light low down its sides; its fire, bare behind and below; its shell. */
const trunk = (s) => {
  s.plate((u, v) => [mix(-3.8, 3.8, u) * mix(1, 0.85, v), HIGH(v) - 1.3 + 0.3 * cos((u - 0.5) * PI), mix(-3.2, 9.6, v)], { t: 1.2, nu: 5, nv: 12, out: [0, 1, 0], paint: (u, v) => ([0.2, 0.48, 0.75].some((x) => abs(v - x) < 0.06) ? LIGHT : DARK), rim: DARK });
  for (const k of [1, -1]) s.plate((u, v) => { const [x, y] = along([[2.3, 4.7], [4.9, 4.6], [5.7, 2.8], [4.2, 1.5]], u); return [k * x * 0.86 * mix(1, 0.85, v), y, mix(-2.4, 11.0, v)]; }, { t: 0.4, nu: 4, nv: 6, out: [k, 0.4, 0], paint: (u) => (u < 0.62 ? DARK : LIGHT), rim: DARK });
  for (const k of [1, -1]) s.plate((u, v) => { const at = mix(-0.02, 1.04, v); return [k * mix(3.6, 4.75, u) * (1 - 0.06 * at), HIGH(at) - 0.42 + 0.14 * u, DEEP(at) + 0.2]; }, { t: 0.6, nu: 1, nv: 2, out: [0, 1, 0], paint: DARK }); // (what its lids are hinged on)
  s.core([0, 2.7, 9.2], [2.2, 1.1, 1.4], { nu: 12, nv: 7, flow: 1 });
  s.plate((u, v) => { const x = 2 * u - 1; return [x * 4.6 * mix(1, 0.8, v), 1.3 + 0.8 * x * x + 0.5 * v, mix(-2.6, 9.6, v)]; }, { t: 0.8, nu: 5, nv: 6, out: [0, -1, 0], paint: (u) => (abs(u - 0.5) > 0.36 ? BONE : abs(u - 0.5) < 0.15 ? LIGHT : PLUM) });
  s.plate((u, v) => { const x = 2 * u - 1; return [x * mix(4.6, 3.9, v), mix(6.7, 5.9, v) - 1.2 * x * x, mix(-3.7, -0.5, v)]; }, { t: 0.7, nu: 4, nv: 2, out: [0, 1, 0], paint: (u, v) => (v > 0.7 ? PLUM : BONE) }); // (joins the gate to the back)
};
/** Where a flare lies, and how it leans, in the drawing: three pairs along the trench. */
const CUPS = [0.16, 0.48, 0.8].flatMap((v) => [1, -1].map((k) => ({ at: [k * 0.98, HIGH(v) - 0.55, DEEP(v)], turn: turnAbout([0, 0, 0], [1, 0, 0], 0.28).multiply(turnAbout([0, 0, 0], [0, 0, 1], -0.16 * k)) })));
/** …each cup's frame in the world's units, about the bulwark's middle, a flare standing up out of it. */
export const RACKS = Object.freeze(CUPS.map(({ at, turn }) => new Matrix4().makeTranslation(...world(at)).multiply(turn)));
const cups = (s) => { for (const { at, turn } of CUPS) s.within(new Matrix4().makeTranslation(...at).multiply(turn), () => { turned(s, [[0.42, 0.1], [0.55, 0.5], [0.95, 0.66], [1.02, 0.3], [0.8, -0.5]], { paint: [DARK, IVORY, HORN, HORN] }); turned(s, [[0.5, 0.12], [0.02, 0.05]], { paint: DARK }); }); };
/** The four cells its small missiles stand in, outside the flares' cups and lower. */
const CELLS = [[1, 0], [-1, 1], [1, 2], [-1, 0]].map(([k, r]) => { const v = 0.16 + 0.32 * r; return [k * 2.6, HIGH(v) - 0.7, DEEP(v)]; });
/** …where each missile lies in the world's units, about the bulwark's middle; and how large one is beside a flare, whose shape it has. */
export const DARTS = Object.freeze(CELLS.map((p) => new Matrix4().makeTranslation(...world(p)))), DART = 0.6;
const cells = (s) => { for (const p of CELLS) s.within(new Matrix4().makeTranslation(...p), () => { turned(s, [[0.3, 0.1], [0.42, 0.55], [0.62, 0.6], [0.66, -0.4]], { n: 7, paint: [DARK, IVORY, HORN] }); turned(s, [[0.34, 0.12], [0.02, 0.05]], { n: 7, paint: DARK }); }); };
/** Its lids: hinged at their outer edges and closing the trench flat; they meet off the middle, and not in rows (that read as an insect's back). [side, how far in it reaches, from, to (along the back, 0 to 1), tone, edged in plum]. */
const WIDE = 4.5, LIDS = [[1, -0.75, 0.0, 0.6, IVORY, 0], [1, 0.35, 0.63, 1.03, BONE, 1], [-1, 0.85, 0.0, 0.4, BONE, 1], [-1, -0.2, 0.43, 1.03, IVORY, 0]];
const lid = ([k, to, a, b, tone, edged]) => (s) => s.plate((u, v) => { const x = mix(WIDE, to, u), q = Math.min(1, (WIDE - x) / 2.7), at = mix(a, b, v); return [k * x * (1 - 0.1 * at), HIGH(at) - 0.25 + 1.95 * q ** 0.8, DEEP(at) + 0.2]; }, { t: 0.6, nu: 3, nv: 2, bevel: 0.07, out: [0, 1, 0], paint: (u, v) => (edged && v > 0.5 ? PLUM : tone) });
const flare = (s) => s.core([0, 0.55, 0], [0.55, 0.8, 0.55], { nu: 8, nv: 5, flow: 1 });

/** The bodies it is drawn as, each into the kit; the flare about where it lies in its cup, a wall about the middle of its foot. */
export const BULWARK = Object.freeze({
  body: inUnits((s) => { cleft(s); trunk(s); cups(s); cells(s); }),
  'gate 1': inUnits(gate(1)), 'gate -1': inUnits(gate(-1)),
  ...Object.fromEntries(LIDS.map((a, i) => [`lid ${i}`, inUnits(lid(a))])), ...Object.fromEntries(WALL.map((a, i) => [`wall ${i}`, inUnits(wall(a), 0)])),
  flare: inUnits(flare, 0),
});

const _a = new Matrix4(), _b = new Matrix4(), about = (into, [x, y, z], turn) => into.makeTranslation(x, y, z).multiply(turn).multiply(_a.makeTranslation(-x, -y, -z));
const LEAVES = Object.freeze({ 1: world([1.6, 0, -5.4]), [-1]: world([-1.6, 0, -5.4]) }), HINGES = LIDS.map(([k, , a, b]) => world([k * WIDE * (1 - 0.05 * (a + b)), HIGH((a + b) / 2) - 0.5, 0])), OPENS = 1.35, SHUTS = 0.62;
/** Where a moving part of it stands in its own frame: the leaf of the gate on side `k`, `folded` (0 to 1) on it as in its pod; wall `i` drawn up against it there; and lid `i`, all of them `up` so far: they lift one after the other. */
export const gateAt = (k, folded, into = new Matrix4()) => about(into, LEAVES[k], _b.makeRotationY(-k * SHUTS * folded));
export const foldAt = (i, into = new Matrix4()) => into.makeTranslation(HOMES[i].x - HOMES[i].k * 0.9, -(LOW + 1.5) * SCALE + 0.8, HOMES[i].z - 1.6);
export const lidAt = (i, up, into = new Matrix4()) => about(into, HINGES[i], _b.makeRotationZ(-LIDS[i][0] * OPENS * max(0, Math.min(1, 1.6 * up - 0.2 * i))));
