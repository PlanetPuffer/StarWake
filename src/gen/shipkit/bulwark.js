// The Bloom's shield walker, the bulwark, drawn into the kit in shell (shellparts.js; drawn first, and chosen, in docs/mockups/bloom-army/units.js): a gate of
// great slabs carried ahead either side of a lit cleft, and behind it shields that stand apart, light between them, along a trench where six flares lie under two
// lids; all of it hung low over the ground on three fires.
//
// Drawn as the bodies it moves as (render/bulwarks.js stands each by a matrix of its own, all of one body in one draw): the `body`, the gate's two leaves and
// the shields of each side, which lie folded on it in its pod, the lids, and a flare. `far`: all of it in a few faces. y up, -z ahead, in the world's units, about its middle, BULWARK_OVER over the ground.
import { Matrix4 } from 'three';
import { BONE, DARK, HORN, IVORY, LIGHT, PLUM, along, hash, mix, round, shellwork, turnAbout } from './shellparts.js';

const { PI, abs, cos, max, sin } = Math;
const SCALE = 0.78, LOW = 5.1, HANG = 1.9; // the drawing's units to the world's; how high in the drawing its middle lies, and how far all of it is lifted from where it is drawn
/** How wide a middling plate of it is, by which its marks are measured (shellcoat.js); how high its middle hangs over the ground, and how far ahead of that its gate's face is. */
export const BULWARK_SHELL = 4.7, BULWARK_OVER = (LOW + HANG) * SCALE, BULWARK_NOSE = 6.1 * SCALE;
const inUnits = (draw) => (k) => { const s = shellwork(k, { size: BULWARK_SHELL }); s.within(new Matrix4().makeScale(SCALE, SCALE, SCALE).multiply(new Matrix4().makeTranslation(0, -LOW, 0)), () => draw(s)); };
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
  slab(s, k * 0.35, 0.27, 11.9, LEAF[k], { skew: k, fall: 1.7, ridge: 1.1, back: 2.3, t: 1.7, paint: (u, v) => HEM(v, IVORY), ...o });
  slab(s, k * 0.74, 0.23, 10.6, LEAF[k] - 2.6, { skew: k, fall: 2.2, ridge: 0.9, ...o });
});
/** What burns in the cleft, and the light the slabs stand before. */
const cleft = (s, { nu = 10, nv = 3, egg = { nu: 9, nv: 7 } } = {}) => s.within(new Matrix4().makeTranslation(0, 0, GATE), () => {
  s.plate((u, v) => { const [r, y] = along([[8.3, 2.4], [8.4, 3.4], [7.7, 4.6], [6.6, 5.6]], v); return round((2 * u - 1) * 0.8, r, y); }, { nu, nv, t: 0.5, out: [0, 0.2, -1], paint: LIGHT, rim: DARK });
  s.core([0, 4.6, -9.6], [0.9, 3.0, 0.9], { ...egg, flow: 1 });
});

/** Its shields: [which side, from, to (along it), how high, how far out, its tone]: no two of one height, each side's gaps against the other's plates. */
const SHIELDS = [[1, 0.6, 5.0, 7.4, 7.2, IVORY], [1, 6.8, 11.6, 8.9, 6.6, BONE], [-1, 0.6, 6.0, 9.3, 7.2, BONE], [-1, 7.8, 11.8, 6.9, 6.4, IVORY]];
const shield = (s, [k, z0, z1, h, x, tone], o = {}) => backed(s, (u, v, deep = 0) => {
  const [r, y] = along([[x - 0.7, 1.6], [x, 3.2], [x - 0.7, 0.72 * h], [x - 3.6, h]], v);
  return [k * (r - deep + 1 - abs(2 * u - 1) + 0.9 * (0.5 - u)), y - (v > 0.5 ? 1.3 * (1 - u) * (2 * v - 1) : -0.9 * u * (1 - 2 * v)), mix(z0, z1, u) + 1.7 * v * v];
}, { t: 1.2, nu: 2, nv: 4, bevel: 0.07, out: [k, 0.4, 0], paint: (u, v) => (v < 0.24 ? PLUM : tone), ...o });
/** Loose pieces round it, thick and uneven, low: with the shields of their side. */
const CHIPS = 7;
const chip = (s, i) => {
  const salt = i % 3, r = [0.55, 0.42, 0.65][salt], at = chipAt(i);
  s.within(turnAbout([0, 0, 0], [1, 0.4, 0.3], 2.4 * hash(i, 3) - 1.2, at).multiply(new Matrix4().makeRotationY(6 * hash(i, 4))), () => s.plate((u, v) => {
    const x = 2 * u - 1, y = 2 * v - 1;
    return [x * r * (1 + 0.3 * hash(salt, 1) * y), 0.34 * r * (1 - x * x) + 0.2 * r * (1 - y * y), y * r * (0.8 + 0.3 * hash(salt, 2)) + 0.2 * r * x];
  }, { t: r * 0.55, nu: 2, nv: 2, bevel: 0.16, out: [0, 1, 0], paint: salt === 1 ? PLUM : BONE }));
};
const chipAt = (i) => round((i / CHIPS) * 2 * PI + 0.5 * hash(i, CHIPS), 8.6 * (0.75 + 0.45 * hash(i, 5)), mix(0.6, 1.8, hash(i, 9)) - HANG);
const side = (k) => (s) => { for (const a of SHIELDS) if (a[0] === k) shield(s, a); for (let i = 0; i < CHIPS; i++) if (chipAt(i)[0] * k > 0) chip(s, i); };

/** What they stand on: a dark keel, light down either side of it, seen in every gap; its fire, bare behind; its shell below. */
const trunk = (s, { nu = 5, nv = 6 } = {}) => {
  s.plate((u, v) => [mix(-3.4, 3.4, u) * mix(1, 0.8, v), HIGH(v) - 1.5 + 0.3 * cos((u - 0.5) * PI), mix(-3.2, 9.4, v)], { t: 1.2, nu, nv, out: [0, 1, 0], paint: DARK, rim: DARK });
  for (const k of [1, -1]) s.plate((u, v) => { const [x, y] = along([[2.3, 4.7], [4.9, 4.6], [5.7, 2.8], [4.2, 1.5]], u); return [k * x * mix(1, 0.85, v), y, mix(-2.4, 11.0, v)]; }, { t: 0.4, nu: nu - 1, nv, out: [k, 0.4, 0], paint: (u) => (u < 0.3 ? DARK : LIGHT), rim: DARK });
  s.core([0, 2.7, 9.2], [2.2, 1.1, 1.4], { nu: 2 * nu + 2, nv: 7, flow: 1 });
  s.plate((u, v) => { const x = 2 * u - 1; return [x * 4.6 * mix(1, 0.8, v), 1.3 + 0.8 * x * x + 0.5 * v, mix(-2.6, 9.6, v)]; }, { t: 0.8, nu, nv, out: [0, -1, 0], paint: (u) => (abs(u - 0.5) > 0.36 ? BONE : PLUM) });
};
/** Where a flare lies, and how it leans, in the drawing: three pairs along the trench. */
const CUPS = [0.16, 0.48, 0.8].flatMap((v) => [1, -1].map((k) => ({ at: [k * 0.98, HIGH(v) - 0.55, DEEP(v)], turn: turnAbout([0, 0, 0], [1, 0, 0], 0.28).multiply(turnAbout([0, 0, 0], [0, 0, 1], -0.16 * k)) })));
/** …each cup's frame in the world's units, about the bulwark's middle, a flare standing up out of it. */
export const RACKS = Object.freeze(CUPS.map(({ at, turn }) => new Matrix4().makeTranslation(...world(at)).multiply(turn)));
const cups = (s) => { for (const { at, turn } of CUPS) s.within(new Matrix4().makeTranslation(...at).multiply(turn), () => { turned(s, [[0.42, 0.1], [0.55, 0.5], [0.95, 0.66], [1.02, 0.3], [0.8, -0.5]], { paint: [DARK, IVORY, HORN, HORN] }); turned(s, [[0.5, 0.12], [0.02, 0.05]], { paint: DARK }); }); };
const vents = (s) => { for (const p of [[2.7, 1.1, -0.6], [-2.7, 1.1, -0.6], [0, 1.6, 6.4]]) s.within(new Matrix4().makeTranslation(...p), () => { turned(s, [[1.2, -0.3], [1.7, -0.15], [1.9, 0.5], [1.5, 1.6]], { n: 11, paint: [HORN, IVORY, BONE] }); s.core([0, 0.1, 0], [1.2, 0.5, 1.2], { nu: 10, nv: 5, flow: 1 }); }); };
const lid = (k, o = {}) => (s) => s.plate((u, v) => [k * mix(2.1, -0.08, u), HIGH(v) + 0.15 + 0.5 * sin(u * PI * 0.5), DEEP(mix(0.02, 0.96, v)) + 0.2], { t: 0.45, nu: 3, nv: 6, out: [0, 1, 0], paint: (u) => (u > 0.6 ? PLUM : BONE), ...o });
const flare = (s) => s.core([0, 0.55, 0], [0.55, 0.8, 0.55], { nu: 8, nv: 5, flow: 1 });

/** The bodies it is drawn as, each into the kit; the flare about where it lies in its cup. */
export const BULWARK = Object.freeze({
  body: inUnits((s) => { cleft(s); trunk(s); cups(s); vents(s); }),
  'gate 1': inUnits(gate(1)), 'gate -1': inUnits(gate(-1)), 'side 1': inUnits(side(1)), 'side -1': inUnits(side(-1)), 'lid 1': inUnits(lid(1)), 'lid -1': inUnits(lid(-1)),
  flare: (k) => { const s = shellwork(k, { size: BULWARK_SHELL }); s.within(new Matrix4().makeScale(SCALE, SCALE, SCALE), () => flare(s)); },
  far: inUnits((s) => {
    const sheet = { thin: true }; // (as wide and as marked as the whole one's, without their edges)
    cleft(s, { nu: 4, nv: 2, egg: { nu: 5, nv: 4 } });
    trunk(s, { nu: 3, nv: 3 });
    for (const k of [1, -1]) { gate(k, sheet)(s); lid(k, { nv: 2, thin: true })(s); }
    for (const a of SHIELDS) shield(s, a, sheet);
  }),
});

const _a = new Matrix4(), _b = new Matrix4(), about = (into, [x, y, z], turn) => into.makeTranslation(x, y, z).multiply(turn).multiply(_a.makeTranslation(-x, -y, -z));
const HINGE = { gate: [1.6, 0, -5.4], lid: [2.1, 4.6, 0] }, DRAWN = 1.5 * SCALE, OPENS = 1.35, SHUTS = 0.62;
/** Where a moving part of it stands in its own frame: the leaf of the gate and the shields of side `k`, `folded` (0 to 1) on it as in its pod, and its lid `up` so far. */
export const gateAt = (k, folded, into = new Matrix4()) => about(into, world([k * HINGE.gate[0], HINGE.gate[1], HINGE.gate[2]]), _b.makeRotationY(-k * SHUTS * folded));
export const sideAt = (k, folded, into = new Matrix4()) => into.makeTranslation(-k * DRAWN * folded, 0, 0);
export const lidAt = (k, up, into = new Matrix4()) => about(into, world([k * HINGE.lid[0], HINGE.lid[1], HINGE.lid[2]]), _b.makeRotationZ(-k * OPENS * up));
