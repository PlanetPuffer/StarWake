// The Storm Fort (docs/superpowers/specs/2026-12-25-storm-fort-design.md): a ring that is a dynamo, its copper windings bare
// between three pointed bastions, joined by three bridges to a keep that stands through its middle, with a lane between
// that a ship can fly. `STORMFORT` is its design, as render/warship.js builds it and as the sim may read it: places and
// sizes in the world's units in its own frame, forward -z, up +y. `draw(k, rig)` draws it, in the ship kit's units, a
// section at a time. What the sim flies is planned from the same places (`stormfortPlan`).
import { capacitorBank } from '../shipkit/shelf.js';
import { Quaternion, Vector3 } from 'three';
import { part } from '../parts.js';
import { hash } from './fittings.js';
import { COIL, SPEAR } from './parts.js';
import { TAU, about, bent, cable, lerp, lights, litter, loft, louvres, mirrored, panel, plating, spun, stood, upright } from './ringwork.js';

export const UNIT = 10; // the world's units to one of the kit's
/** The ring's middle radius, and how much bigger than the kit's its keep and inner ring are drawn. */
const OUT = 17.2, HEART = 1.2, IN = 4.9;
const HALF = (OUT * TAU) / 6; // half a third of the ring, along it
const DECK = 3.0;
const THIRDS = [0, 1, 2], SIDES = [1, -1];
const turnOf = (third) => (third * TAU) / 3;
const world = (p) => p.map((v) => v * UNIT);

// ---------- where everything stands: `p` its foot and `n` the way it stands off the hull, in the kit's units ----------

/** A coil on the deck `up` of the ring (or the keep's, `R` 0): `y` out from the ring's middle line and `z` along it, leaning out by `lean`, `s` its size. */
const seat = (R, turn, up, [x, y, z], lean, s) => {
  const a = turn + (R > 0 ? z / R : 0), out = [-Math.sin(a), 0, -Math.cos(a)], c = Math.cos(lean), l = Math.sin(lean);
  return { p: [out[0] * (R + y), x * up, out[2] * (R + y)], n: [out[0] * l, up * c, out[2] * l], ahead: [-Math.cos(a), 0, Math.sin(a)], s };
};
/** Its six great coils, one over and one under each bastion's point; the pair on each bastion's shoulders, which its great one lights; and those round the keep and on its spire. */
const GREAT = THIRDS.flatMap((t) => SIDES.map((up) => seat(OUT, turnOf(t), up, [DECK, 2.35, 0], 0.3, 1.3)));
const SHOULDERS = THIRDS.flatMap((t) => SIDES.map((up) => [4.1, -4.1].map((z) => seat(OUT, turnOf(t), up, [DECK, -0.35, z], 0.12, 0.92))));
const CROWN = SIDES.flatMap((up) => THIRDS.map((i) => seat(0, turnOf(i + 0.25 * (up > 0 ? 1 : 3)), up, [3.0 * HEART, 2.72 * HEART, 0], 0.62, 0.6)));
const SPIRE = { p: [0, 7.3 * HEART, 0.55 * HEART], n: [0, 1, 0], ahead: [0, 0, -1], s: 1.14 };

const GUN_AT = 3.0;  // how far along the ring from its bastion's point a spear gun stands…
/** …two to a bastion, one on each face of its point. `ahead`: how it lies at rest, as the sim's part does (sim/boss.js createMount). */
const GUNS = THIRDS.flatMap((t) => SIDES.map((s) => {
  const a = (s * GUN_AT) / OUT, out = [-Math.sin(a), 0, -Math.cos(a)], along = [-Math.cos(a), 0, Math.sin(a)], mix = (u, v) => out.map((o, i) => o * u + along[i] * v);
  const n = spun(mix(0.86, s * 0.5), turnOf(t)), foot = spun(mix(OUT + 3.72, 0), turnOf(t)), rest = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...n).normalize());
  return { p: foot.map((v, i) => v + 0.5 * n[i]), n, ahead: new Vector3(0, 0, -1).applyQuaternion(rest).toArray() };
}));

/**
 * The cradles its walls' rods lie in, four to a bastion, along the shoulders of its point, over and under: a rod leaves
 * `ahead`, the same way round the ring from every one (`third`: whose bastion).
 */
export const CRADLES = THIRDS.flatMap((third) => SIDES.flatMap((up) => SIDES.map((s) => {
  const a = (s * 4.4) / OUT, o = [-Math.sin(a), 0, -Math.cos(a)], l = [-Math.cos(a) * s, 0, Math.sin(a) * s], mix = (x, y, w) => o.map((v, i) => v * y + l[i] * w + (i === 1 ? x : 0));
  const slope = Math.hypot(1, 0.5), n = mix(0.6 * up, 0.8, 0.36), k = Math.hypot(...n);
  return { third, p: spun(mix(2.45 * up, OUT + 3.25, 0), turnOf(third)), n: spun(n.map((v) => v / k), turnOf(third)), ahead: spun(mix(0, (-0.5 * s) / slope, s / slope), turnOf(third)) };
})));
/** How high a rod lies over its cradle's foot, and how far its masts' hinges are from its middle, in the kit's units. */
export const LIE = 1.05, HINGE = 0.42;

const up = (p, n, d) => p.map((v, i) => v + n[i] * d);
/** Where its lightning leaves it, in the world's units: a great coil's head, this far out from the middle of the part the sim has there, and the head of the coil on its spire. */
export const COIL_HEAD = (COIL.head - COIL.middle) * GREAT[0].s * UNIT, SPIRE_HEAD = Object.freeze(world(up(SPIRE.p, SPIRE.n, COIL.head * SPIRE.s)));
/** …and the heads of the six coils round its keep. */
export const CROWN_HEADS = Object.freeze(CROWN.map((c) => Object.freeze(world(up(c.p, c.n, COIL.head * c.s)))));
/** The way out through each of its three gates, level; and one, half as wide, and up to the top of its roof (world units). */
export const GATES = Object.freeze(THIRDS.map((t) => Object.freeze([-Math.sin(turnOf(t + 0.5)), 0, -Math.cos(turnOf(t + 0.5))]))), GATE = Object.freeze({ half: 29, high: 27 });
const burns = (at, out, r, long, smoke = 0) => ({ at, out, r, long, smoke });
/**
 * What works or can be shot off it, in the order the sim has a part at each (a great coil, a spear gun), then what only
 * works: a cradle and its rod; the furnace in its keep; its rim, which lights as the ring spins up; and what shows at
 * each gate once it has broken there.
 */
const FITTINGS = [
  ...GREAT.map(({ p, n, s }, i) => ({ name: `coil-${i + 1}`, kind: 'stormcoil', at: world(up(p, n, COIL.middle * s)), normal: n, size: [30, 60], wound: burns(world(up(p, n, 1.8 * s)), n, 15, 30, i % 2 ? 0 : 160) })),
  ...GUNS.map(({ p, n }, i) => ({ name: `gun-${i + 1}`, kind: 'speargun', at: world(up(p, n, SPEAR.up)), normal: n, size: [26, 26], wound: burns(world(up(p, n, 0.3)), n, 14, 18) })),
  ...CRADLES.map(({ p, n }, i) => ({ name: `cradle-${i + 1}`, kind: 'cradle', at: world(up(p, n, LIE)), normal: n, size: [50, 20], wound: null })),
  { name: 'furnace', kind: 'furnace', at: [0, 0, 0], normal: [0, 1, 0], size: [60, 20], wound: null },
  { name: 'rim', kind: 'rim', at: [0, 0, 0], normal: [0, 1, 0], size: [450, 60], wound: null },
  ...THIRDS.map((t) => { const at = world([-Math.sin(turnOf(t + 0.5)) * OUT, 0, -Math.cos(turnOf(t + 0.5)) * OUT]); return { name: `break-${t + 1}`, kind: 'break', at, normal: [0, 1, 0], size: [60, 60], wound: burns(at, [0, 1, 0], 26, 40, 240) }; }),
];
/** Where its hull itself opens as it is worn down: a wall of each third, then its keep. */
const SCARS = [
  ...THIRDS.map((t) => { const a = turnOf(t) + 0.62, out = [-Math.sin(a), 0.45, -Math.cos(a)]; return { name: `wall-${t + 1}`, wound: burns(world([out[0] * (OUT + 1), 1.4, out[2] * (OUT + 1)]), out, 20, 24, 200) }; }),
  ...THIRDS.map((t) => { const a = turnOf(t) - 0.2, out = [-Math.sin(a), -0.5, -Math.cos(a)]; return { name: `bastion-${t + 1}`, wound: burns(world([out[0] * (OUT + 2.6), -2.2, out[2] * (OUT + 2.6)]), out, 17, 18) }; }),
  { name: 'keep', wound: burns(world([0.4, 5.2, -2.6]), [0.2, 0.4, -0.9], 18, 34, 260) },
];

// ---------- as the sim has it, in the world's units ----------

/** A box of its hull at `r` round the ring's middle, `a` round it: half as long (along the ring), tall and deep. */
const slab = (a, r, y, along, tall, deep) => [-Math.sin(a) * r, y, -Math.cos(a) * r, along, tall, deep, a];
/** Its hull: the ring in pieces with its gates left open, its bridges, its inner ring and its keep. */
const BODY = [
  ...THIRDS.flatMap((t) => {
    const a = turnOf(t);
    return [
      slab(a, 188, 0, 22, 30, 34),
      ...SIDES.flatMap((s) => [slab(a + s * 0.25, 180, 0, 24, 30, 26), slab(a + s * 0.48, 172, 0, 22, 21, 14), slab(a + s * 0.73, 172, 0, 22, 21, 14), slab(a + s * 0.83, 174, 0, 9, 30, 20)]),
      ...SIDES.map((y) => slab(a + TAU / 6, 171, 22 * y, 30, 5, 11)),
      slab(a, 113, 0, 9, 8, 43),
      ...SIDES.map((s) => slab(a + s * 0.35, 63, 0, 22, 23, 8)),
    ];
  }),
  ...[0, TAU / 8].map((a) => [0, 0, 0, 24, 34, 24, a]),
  ...SIDES.map((s) => [0, s * 48, 0, 23, 16, 23, TAU / 16]), [0, 74, 1, 13, 14, 16],
];
/** What it falls into (sim/breakup.js): its ring in three at its gates, each with its bridge, and what stood in the middle; each its middle, the way it goes, and the spheres that stand for it, twelve in all (sim/wreck.js MAX_WRECK_HULKS). */
const KEEP = 3; // the last of them
const BREAKS = [
  ...THIRDS.map((t) => {
    const at = (a, r, y = 0) => spun([-Math.sin(a) * r, y, -Math.cos(a) * r], turnOf(t));
    return { center: at(0, 165), out: at(0, 1.3), spheres: [[...at(0, 186), 34], ...SIDES.map((s) => [...at(s * 0.52, 175), 30])] };
  }),
  { center: [0, 8, 0], out: [0.15, 0.35, 0], spheres: [[0, 0, 0, 60], [0, 62, 0, 24], [0, -48, 0, 24]] },
];
/** Which of those the point [x, y, z] of it goes to. */
const pieceOf = ([x, , z]) => (Math.hypot(x, z) < 76 ? KEEP : ((Math.round(Math.atan2(-x, -z) / (TAU / 3)) % 3) + 3) % 3);
/** Its end: small blasts walk round the ring and up the keep, `[when, where, how big]`, then a great one at each gate and in its heart as it parts. */
const RUNS = [...[0.4, 2.6, 4.7, 1.5, 5.8, 3.7].map((a, i) => [0.15 + 0.32 * i, [-Math.sin(a) * 178, i % 2 ? 14 : -12, -Math.cos(a) * 178], 9 + (i % 3)]), [2.1, [0, 40, 10], 12]];
const PARTS_AT = [...THIRDS.map((t) => spun([0, 0, -172], turnOf(t) + TAU / 6)), [0, 0, 0]];
const REACHES = 224; // the ball that holds it, about its middle

/** What it is planned from, for shipplan.js to finish: its mounts one to each fitting the sim has a part at, in their order. */
export function stormfortPlan() {
  const mounts = FITTINGS.filter((f) => f.kind === 'stormcoil' || f.kind === 'speargun').map((f) => ({ kind: f.kind, variant: 'warship', pos: [...f.at], normal: [...f.normal], size: (f.kind === 'stormcoil' ? COIL : SPEAR).radius / REACHES }));
  return {
    design: 'stormfort', reach: REACHES, warship: 1, mounts, boxes: BODY, breaks: BREAKS, falls: { runs: RUNS, at: PARTS_AT, large: 13 }, // four at once, so each smaller than a ship's two
    parts: BODY.map(([x, y, z, w, h, l]) => part('hull', 'box', [2 * w, 2 * h, 2 * l], [x, y, z])),
    guns: [], engines: [],
  };
}

// ---------- its drawing, in the kit's ----------

/** The outline of a ring's wall. Its faces: 0 the upper glacis, 1 the upper deck, 3 the inside, 5 the lower deck, 6 the lower glacis, 7 the rim. */
const wall = (h, o, i = -1.7, slope = 1.3) => mirrored([[h * 0.42, o], [h, o - slope], [h, i + 0.4], [h * 0.75, i]]);
/** A square bar's outline, `h` tall and from `i` to `o` out, about `x`. */
const bar = (x, h, o, i) => mirrored([[h, o], [h, i]]).map(([a, b]) => [a + x, b]);
const eight = (w) => [[w * 0.45, w], [w, w * 0.45], [w, -w * 0.45], [w * 0.45, -w], [-w * 0.45, -w], [-w, -w * 0.45], [-w, w * 0.45], [-w * 0.45, w]];
const STEP = 1.5; // the ring is cut this often to bend
/** Span [a, c] on side `s` of a bastion's point, along the ring. */
const span = (s, a, c) => (s > 0 ? [a, c] : [-c, -a]);

/** A bastion: its shoulders square to the wall, its two faces meeting in a point; armour over it, its rim a deep slot the charge shows in. */
function bastion(k, rig, t) {
  const B = loft(k, [[-6.9, wall(2.5, 1.5)], [-6.5, wall(DECK, 2.2)], [-0.5, wall(DECK, 5.2)], [0.5, wall(DECK, 5.2)], [6.5, wall(DECK, 2.2)], [6.9, wall(2.5, 1.5)]], { step: STEP });
  for (const j of [0, 6]) {
    for (const z of [[-6.4, -0.6], [0.6, 6.4]]) plating(k, B, j, z, { across: 2, long: 2, salt: j + 9 * t, rise: 0.12, cut: 0.04 });
    panel(k, B, j, [-0.45, 0.45], [0.03, 0.97], { rise: 0.24, paint: 'patch', cut: 0.05 });
    for (const z of [-4.4, 4.1]) panel(k, B, j, [z, z + 0.26], [0.02, 0.98], { rise: 0.26, paint: 'patch' });
  }
  for (const j of [1, 5]) { plating(k, B, j, [-6.4, 6.4], { across: 3, long: 2, salt: j * 3 + t, rise: 0.06, paint: 'patch', other: 'dark' }); litter(k, B, j, [-6.2, 6.2], [0.04, 0.96], 16, j + 5 * t, 0.9); }
  for (const j of [2, 4]) plating(k, B, j, [-6.4, 6.4], { across: 1, long: 1.8, salt: j, rise: 0.06, paint: 'patch' });
  for (const s of SIDES) {
    for (const u of [[0.06, 0.36], [0.64, 0.94]]) panel(k, B, 7, span(s, 0.7, 6.3), u, { rise: 0.24, cut: 0.06 });
    rig.act('rim', { when: 'always' }, () => panel(k, B, 7, span(s, 0.8, 6.2), [0.43, 0.57], { rise: 0.06, paint: 'lamp' }));
    for (let a = 0.8; a < 6.2; a += 0.9) panel(k, B, 7, span(s, a, a + 0.3), [0.37, 0.63], { rise: 0.2, paint: 'dark' });
    const p = B.at(7, 0.5, s * GUN_AT, 0), on = (d) => [0, p[1] + d * 0.86, s * GUN_AT + d * s * 0.5]; // the plinth of a spear gun
    k.rod(on(-0.4), on(0.4), 1.5, { r1: 1.3, seg: 10, paint: 'patch' });
    k.rod(on(0.4), on(0.55), 1.12, { seg: 12, paint: 'dark' });
  }
}

/** A capacitor bank on the deck `x` up, on side `s`, and the cables that go off from it to the coils. */
function bank(k, up_, s) {
  const x = DECK + 0.05, d = 0.62;
  capacitorBank(k, { x, y: -0.7, z: s > 0 ? 1.55 : -1.55 - 2 * d, up: up_, d });
  for (const c of [0, 0.5]) { cable(k, [up_ * (x + 0.9), 0.2 - c, s * 2.2], [up_ * (x + 2.2), 2.7, s * (0.35 + c * 0.4)], 0.5, [-up_, 0, 0]); cable(k, [up_ * (x + 0.9), 0.1 - c, s * 2.9], [up_ * (x + 1.5), -0.3 + c * 0.4, s * 3.9], 0.3, [-up_, 0, 0], { r: 0.08 }); }
}

/** The ring from a bastion's shoulder to the middle of the gate on side `s`: two windings bare between their piers, the gate's post, and its rails over and under the way through. */
function windings(k, rig, s) {
  for (const [a, c] of [[6.9, 9.75], [10.75, 13.4]]) { // copper hoops round a dark core, straps of armour over them
    const z = span(s, a, c), core = wall(1.75, 0.8, -1.2, 0.8);
    const C = loft(k, [[z[0], core], [z[1], core]], { step: STEP, paint: () => 'soot', ends: [null, null] });
    rig.act('rim', { when: 'always' }, () => panel(k, C, 7, z, [0.36, 0.64], { rise: 0.08, paint: 'lamp' }));
    for (let q = z[0] + 0.12; q < z[1] - 0.3; q += 0.46) loft(k, [[q, wall(2.02, 1.02, -1.42, 0.85)], [q + 0.07, wall(2.18, 1.16, -1.56, 0.9)], [q + 0.25, wall(2.18, 1.16, -1.56, 0.9)], [q + 0.32, wall(2.02, 1.02, -1.42, 0.85)]], { paint: () => 'accent', ends: [null, null] });
    for (const [x, h, o, i] of [[-1.15, 0.26, 1.5, 1.05], [1.15, 0.26, 1.5, 1.05], [-2.3, 0.14, 0.05, -0.9], [2.3, 0.14, 0.05, -0.9]]) loft(k, z.map((v) => [v, bar(x, h, o, i)]), { step: STEP, ends: [null, null] });
  }
  const pier = ([a, c], h, o) => {
    const z = span(s, a, c), P = loft(k, z.map((v) => [v, wall(h, o)]), { step: STEP });
    for (let j = 0; j < 8; j++) panel(k, P, j, [z[0] + 0.07, z[1] - 0.07], [0.06, 0.94], { rise: j > 1 && j < 5 ? 0.08 : 0.12, paint: j > 1 && j < 5 ? 'patch' : 'body', cut: 0.04 });
    return P;
  };
  lights(k, pier([9.75, 10.75], 2.6, 1.75), 7, 0.2, span(s, 9.85, 10.65), { gap: 0.28, on: 0.8, off: 0.14, salt: s });
  const P = pier([13.4, 15.1], 3.15, 2.3), z = span(s, 13.4, 15.1);
  for (const j of [1, 5]) louvres(k, P, j, [z[0] + 0.3, z[1] - 0.3], [0.2, 0.8], 4, 0.24);
  for (const [u, on, salt] of [[0.24, 0.75, 3], [0.76, 0.6, 5]]) lights(k, P, 7, u, [z[0] + 0.2, z[1] - 0.3], { gap: 0.26, on, off: 0.14, salt: salt + s });
  k.box([3.0, 2.2, 0.12], [0, 0, s * 15.12], { paint: 'soot', both: false, cut: 0 });
  rig.act('rim', { when: 'always' }, () => { for (const y of [-0.55, 0.55]) k.box([1.9, 0.12, 0.06], [0, y, s * 15.2], { paint: 'lamp', both: false, cut: 0 }); });
  for (const x of [-2.2, 2.2]) {
    const R = loft(k, span(s, 15.0, HALF).map((v) => [v, bar(x, 0.55, 1.1, -1.3)]), { step: STEP, ends: [null, null] });
    for (const j of [0, 1, 2, 3]) plating(k, R, j, span(s, 15.2, HALF), { across: 1, long: 1.4, salt: j + x, rise: 0.07 });
  }
}

/** Its bridge to the inner ring: two chords braced across, a cable slung each side on insulators. */
function bridge(k) {
  const [a, b, bays] = [-15.6, -HEART * 6.0, 6];
  for (const x of [-0.62, 0.62]) for (const y of [-0.55, 0.55]) k.rod([x, y, a], [x * 0.8, y * 0.8, b], 0.17, { seg: 6, paint: 'patch' });
  for (let i = 0; i < bays; i++) {
    const [u, v] = [lerp(a, b, i / bays), lerp(a, b, (i + 1) / bays)], f = i % 2 ? 1 : -1;
    k.box([1.5, 1.35, 0.16], [0, 0, u], { paint: 'dark', both: false, cut: 0 });
    for (const x of [-0.6, 0.6]) k.rod([x, 0.52 * f, u], [x, -0.52 * f, v], 0.08, { seg: 4, paint: 'metal' });
    for (const s of SIDES) { k.rod([s * 0.75, 0, u], [s * 1.12, 0, u], 0.16, { r1: 0.12, seg: 6, paint: 'flesh' }); cable(k, [s * 1.15, 0, u], [s * 1.15, 0, v], 0.12, [0, -1, 0], { paint: 'accent', n: 2 }); }
  }
  k.box([2.2, 2.0, 0.7], [0, 0, a + 0.1], { both: false, cut: 0.15 });
  k.box([2.0, 1.9, 0.7], [0, 0, b - 0.2], { paint: 'patch', both: false, cut: 0.15 });
}

/** The inner ring: three armoured walls, a gate between each two. */
function innerRing(k) {
  const outline = (h, o) => mirrored([[h * 0.5, o], [h, o - 0.75], [h, -0.5], [h * 0.72, -0.82]]), gate = (IN * TAU) / 3 - 3.7;
  THIRDS.forEach((t) => about(k, turnOf(t), () => bent(k, IN, () => {
    const W = loft(k, [[-3.75, outline(1.7, 0.6)], [-3.45, outline(2.05, 0.8)], [-1.5, outline(2.05, 0.8)], [-1.25, outline(2.55, 1.05)], [1.25, outline(2.55, 1.05)], [1.5, outline(2.05, 0.8)], [3.45, outline(2.05, 0.8)], [3.75, outline(1.7, 0.6)]], { step: 0.9 });
    for (const j of [0, 6]) for (const z of [[-3.4, -1.55], [-1.2, 1.2], [1.55, 3.4]]) plating(k, W, j, z, { across: 1, long: 1.2, salt: j + t, rise: 0.08 });
    for (const z of [[-3.4, -1.55], [1.55, 3.4]]) { plating(k, W, 7, z, { across: 2, long: 1.8, salt: t, rise: 0.07 }); lights(k, W, 7, 0.5, [z[0] + 0.2, z[1] - 0.3], { gap: 0.28, on: 0.6, salt: t, off: 0.09 }); }
    louvres(k, W, 7, [-0.9, 0.9], [0.2, 0.8], 5);
    for (const z of [-3.3, -1.6, 1.6, 3.3]) for (const j of [0, 6]) panel(k, W, j, [z - 0.11, z + 0.11], [0.02, 0.98], { rise: 0.24, paint: 'dark' });
    for (const x of [-1.35, 1.35]) loft(k, [[3.7, bar(x, 0.2, 0.2, -0.45)], [gate, bar(x, 0.2, 0.2, -0.45)]], { step: 0.9, paint: () => 'dark', ends: [null, null] });
  })));
}

/** The keep: the same over and under, its furnace seen through the gates; then its tower, its bridge along the front. */
function keep(k, rig) {
  const half = (dir) => upright(k, () => {
    const S = loft(k, [[0, eight(2.0)], [1.35, eight(2.0)], [2.3, eight(3.15)], [2.95, eight(3.25)], [3.2, eight(2.25)], [4.9, eight(2.0)], [5.15, eight(1.75)]], { paint: (j, z) => (z < 1.4 ? 'soot' : 'patch'), ends: [null, 'dark'] });
    for (let j = 0; j < 8; j++) {
      rig.act('furnace', { when: 'always' }, () => panel(k, S, j, [0, 0.62], [0.06, 0.94], { rise: 0.05, paint: 'lamp' }));
      panel(k, S, j, [0.7, 1.25], [0.05, 0.95], { rise: 0.12, paint: 'dark' });
      plating(k, S, j, [1.42, 2.26], { across: 1, long: 0.9, salt: j, rise: 0.06 });
      panel(k, S, j, [2.36, 2.9], [0.03, 0.97], { rise: 0.12, paint: j % 2 ? 'patch' : 'body' });
      plating(k, S, j, [3.3, 4.85], { across: 2, long: 1.1, salt: j + 9, rise: 0.08 });
      if (j % 2 === 0) lights(k, S, j, 0.5, [3.4, 4.7], { gap: 0.3, on: 0.5, salt: j, off: 0.12, tall: 0.12, wide: 0.1 });
      const a = (j + 1) * (TAU / 8), c = Math.cos(a), s = Math.sin(a), at = (r, w, z) => [z, [[c * r - s * w, s * r + c * w], [c * 1.6 - s * w, s * 1.6 + c * w], [c * 1.6 + s * w, s * 1.6 - c * w], [c * r + s * w, s * r - c * w]]]; // a buttress down each corner
      loft(k, [at(3.4, 0.15, 2.4), at(3.5, 0.17, 3.0), at(2.6, 0.17, 3.9), at(2.2, 0.13, 5.4)], { paint: () => 'dark' });
    }
    k.drum([0, 0], [[1.36, 2.2, 2.2, 'dark'], [1.36, 4.15, 4.15, 'dark'], [1.66, 4.15, 4.15, 'metal'], [1.66, 2.2, 2.2, 'metal']], { seg: 24, both: false }); // the flange the inner ring rides on
  }, dir);
  half(1);
  half(-1);
  const step = (rows) => loft(k, rows.map(([z, w, y0, y1]) => [z, [[-w, y0], [w, y0], [w * 0.74, y1], [-w * 0.74, y1]]]), { paint: (j) => (j === 2 ? 'body' : 'patch') });
  const T = step([[-1.7, 1.2, 5.0, 5.7], [-1.0, 1.55, 5.0, 6.5], [1.3, 1.5, 5.0, 6.5], [1.75, 1.2, 5.0, 6.0]]);
  for (const j of [1, 3]) { plating(k, T, j, [-0.95, 1.25], { across: 1, long: 0.8, salt: j, rise: 0.06 }); lights(k, T, j, 0.62, [-0.85, 1.05], { gap: 0.26, on: 0.7, off: 0.09, tall: 0.1, wide: 0.14 }); }
  const U = step([[-1.35, 0.8, 6.4, 6.8], [-0.95, 1.12, 6.4, 7.35], [0.55, 1.0, 6.4, 7.35], [0.95, 0.7, 6.4, 6.9]]);
  for (const j of [1, 3]) lights(k, U, j, 0.6, [-0.8, 0.4], { gap: 0.2, on: 0.85, off: 0.03, tall: 0.12, wide: 0.12 });
  for (let x = -0.6; x < 0.65; x += 0.2) k.box([0.13, 0.13, 0.06], [x, 7.03, -1.16], { paint: 'vein', both: false, cut: 0 });
  k.box([0.5, 0.4, 0.6], [0, 7.52, -0.15], { paint: 'patch', both: false, cut: 0 });
  // Under: the engines that hold it where it stands, four mouths in one skirt.
  upright(k, () => {
    for (const [x, y] of [[0.95, 0.95], [-0.95, 0.95], [0.95, -0.95], [-0.95, -0.95]]) {
      k.drum([x, y], [[4.6, 0.8, 0.8, 'patch'], [5.8, 0.89, 0.89, 'dark'], [6.2, 0.72, 0.72, 'dark'], [6.6, 0.8, 0.8, 'dark'], [6.6, 0.66, 0.66, 'soot'], [6.0, 0.6, 0.6, 'soot'], [6.0, 0.01, 0.01, 'soot']], { seg: 12, both: false });
    }
    k.rod([0, 0, 5.0], [0, 0, 6.2], 0.5, { r1: 0.3, seg: 8 });
  }, -1);
}

/** A storm coil's foot on +y, which stays: a bolted plinth, its copper winding, and the stump of the insulators; `small` for one no shot can take off. */
function coilFoot(k, small) {
  upright(k, () => {
    k.drum([0, 0], [[-0.6, 1.62, 1.62, 'patch'], [0.12, 1.62, 1.62, 'body'], [0.34, 1.4, 1.4, 'dark'], [0.34, 1.12, 1.12, 'patch'], [0.95, 1.0, 1.0, 'dark'], [0.95, 0.5, 0.5, 'dark']], { ring: 'square', both: false });
    for (let i = 0; i < 4; i++) { const a = i * (TAU / 4), c = Math.cos(a), t = Math.sin(a), at = (r, w, z) => [z, [[c * r - t * w, t * r + c * w], [c * 0.6 - t * w, t * 0.6 + c * w], [c * 0.6 + t * w, t * 0.6 - c * w], [c * r + t * w, t * r - c * w]]]; loft(k, [at(1.5, 0.17, 0.2), at(1.36, 0.17, 0.95), at(1.04, 0.15, 2.3)], { paint: () => 'body', ends: [null, 'body'] }); }
    const turns = [], n = small ? 3 : 5;
    for (let i = 0; i < n; i++) { const z = 0.95 + (i * 1.14) / n, d = 1.14 / n; turns.push([z, 0.7, 0.7, 'accent'], [z + d * 0.3, 0.84, 0.84, 'accent'], [z + d * 0.7, 0.84, 0.84, 'accent'], [z + d * 0.95, 0.7, 0.7, 'accent']); }
    k.drum([0, 0], turns, { seg: small ? 10 : 14, both: false });
    k.drum([0, 0], [[2.08, 0.5, 0.5, 'dark'], [2.08, 1.1, 1.1, 'patch'], [2.34, 1.1, 1.1, 'dark'], [2.4, 0.3, 0.3, 'soot']], { seg: 8, both: false });
  });
}
/** Its stack, which breaks off: glazed insulators, drawn in as they rise, and the caged head the charge sits in. */
function coilStack(k, small) {
  upright(k, () => {
    const sheds = [], n = small ? 4 : 6, d = 1.9 / n;
    for (let i = 0; i < n; i++) { const z = 2.4 + i * d, r = 0.72 - (i * 0.32) / n, q = 0.35 - (i * 0.12) / n; sheds.push([z, q, q, 'flesh'], [z + d * 0.2, r, r, 'flesh'], [z + d * 0.4, r, r, 'flesh'], [z + d * 0.75, q, q, 'flesh']); }
    k.drum([0, 0], sheds, { seg: small ? 9 : 13, both: false });
    k.drum([0, 0], [[4.2, 0.3, 0.3, 'dark'], [4.2, 0.78, 0.78, 'patch'], [4.42, 0.92, 0.92, 'body'], [4.62, 0.92, 0.92, 'dark'], [4.7, 0.74, 0.74, 'soot'], [4.6, 0.3, 0.3, 'soot']], { seg: 8, both: false });
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) * (TAU / 4), x = Math.cos(a), y = Math.sin(a); k.rod([x * 0.8, y * 0.8, 4.5], [x * 0.84, y * 0.84, 5.05], 0.13, { r1: 0.1, seg: 5, paint: 'metal' }); k.rod([x * 0.84, y * 0.84, 5.05], [x * 0.34, y * 0.34, 5.5], 0.1, { r1: 0.05, seg: 5, paint: 'metal' }); }
  });
}
/** The charge in its head. */
const coilHead = (k, small) => upright(k, () => k.drum([0, 0], [[4.55, 0.02, 0.02, 'lamp'], [4.66, 0.36, 0.36, 'lamp'], [4.88, 0.46, 0.46, 'lamp'], [5.1, 0.36, 0.36, 'lamp'], [5.22, 0.02, 0.02, 'lamp']], { seg: small ? 8 : 12, both: false }));
/** What is left of one: its insulators snapped off short. */
const coilStump = (k, salt) => upright(k, () => {
  k.drum([0, 0], [[2.3, 0.36, 0.36, 'flesh'], [2.5, 0.68, 0.68, 'flesh'], [2.62, 0.6, 0.6, 'soot'], [2.55, 0.1, 0.1, 'soot']], { seg: 9, both: false });
  for (let i = 0; i < 5; i++) { const a = i * 1.3, r = 0.2 + 0.13 * (i % 2); k.rod([Math.cos(a) * r, Math.sin(a) * r, 2.3], [Math.cos(a) * r * 2.2, Math.sin(a) * r * 2.2, 2.8 + 0.7 * hash(i, salt)], 0.1, { r1: 0.03, seg: 5, paint: i % 2 ? 'metal' : 'soot' }); }
});

/**
 * Spear gun `name` standing at `p` on slope `n`: a turntable and two arms, and between them two long open rails with a
 * drum of wire at the breech and a dart lying in the muzzle. Its fitting's `yaw` and `pitch` aim it as the sim's part is
 * aimed; `kick` runs its rails back, and its dart is gone while it has `spent` it.
 */
function spearGun(k, rig, name, { p, n, ahead }) {
  const R = [n[1] * -ahead[2] + n[2] * ahead[1], n[2] * -ahead[0] + n[0] * ahead[2], n[0] * -ahead[1] + n[1] * ahead[0]], over = up(p, n, SPEAR.up);
  const by = (v, d) => v.map((x) => x * d), stand = (at, draw) => stood(k, at, n, ahead, 1, draw);
  rig.act(name, {}, () => k.move(p, ({ fittings }) => ({ turn: by(n, fittings[name].yaw) }), () => {
    stand(p, () => {
      k.rod([0, -0.02, 0], [0, 0.22, 0], 1.05, { seg: 12, paint: 'metal' });
      for (const x of SIDES) {
        const q = (y) => [[x * 0.9 - 0.14, 0.1], [x * 0.9 + 0.14, 0.1], [x * 0.9 + 0.14, y], [x * 0.9 - 0.14, y]];
        loft(k, [[-0.75, q(0.7)], [-0.35, q(1.6)], [0.35, q(1.6)], [0.8, q(0.6)]], { paint: () => 'body' });
        k.rod([x * 0.95, SPEAR.up, 0], [x * 1.2, SPEAR.up, 0], 0.3, { seg: 8 });
      }
    });
    k.move(over, ({ fittings }) => ({ turn: by(R, fittings[name].pitch), slide: by(ahead, -0.5 * fittings[name].kick) }), () => {
      stand(over, () => {
        for (const x of SIDES) { // the rails, deep at the breech and drawn down to the muzzle, a spring under each
          const q = (h, w) => [[w * x - 0.09, -h], [w * x + 0.09, -h], [w * x + 0.09, h], [w * x - 0.09, h]];
          loft(k, [[-3.5, q(0.12, 0.34)], [-2.9, q(0.2, 0.34)], [-1.3, q(0.36, 0.42)], [-0.6, q(0.36, 0.44)]], { paint: () => 'body' });
          for (const z of [-2.4, -1.5]) k.box([0.06, 0.3, 0.34], [x * (0.44 + (z + 1.3) * 0.06), 0, z], { paint: 'dark', both: false, cut: 0 });
          k.rod([x * 0.26, -0.58, -0.5], [x * 0.26, -0.42, -2.5], 0.15, { seg: 6, paint: 'metal' });
        }
        for (const z of [-1.0, -2.2]) k.box([0.95 + z * 0.06, 0.14, 0.2], [0, -0.36 - z * 0.06, z], { paint: 'patch', both: false, cut: 0 });
        k.drum([0, 0], [[-3.62, 0.27, 0.27, 'patch'], [-3.62, 0.39, 0.39, 'patch'], [-3.24, 0.45, 0.45, 'patch'], [-3.24, 0.27, 0.27, 'soot'], [-3.62, 0.27, 0.27, 'soot']], { seg: 10, both: false });
      });
      stand(over, () => {
        for (const x of SIDES) {
          k.rod([x * 0.64, 0, 0], [x * 0.74, 0, 0], 0.82, { seg: 12, paint: 'patch' });
          for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; k.rod([x * 0.75, Math.sin(a) * 0.55, Math.cos(a) * 0.55], [x * 0.8, Math.sin(a) * 0.55, Math.cos(a) * 0.55], 0.15, { seg: 5, paint: i ? 'dark' : 'accent' }); }
        }
        k.rod([-0.62, 0, 0], [0.62, 0, 0], 0.7, { seg: 12, paint: 'metal' });
      });
      rig.act(name, { how: 'round', way: [0, 0, 0] }, () => stand(up(over, ahead, 3.1), () => dart(k)));
    });
  }));
  rig.act(name, { when: 'gone' }, () => stand(p, () => {
    k.rod([0, -0.02, 0], [0, 0.16, 0], 1.0, { seg: 12, paint: 'soot' });
    for (const x of SIDES) k.rod([x * 0.85, 0.1, 0], [x * (0.6 + 0.6 * hash(x + 2, p[0])), 1.1, 0.5 * x], 0.16, { r1: 0.07, seg: 5, paint: x > 0 ? 'metal' : 'dark' });
    k.box([0.18, 0.5, 1.9], [0.3, 0.35, -0.7], { paint: 'body', both: false, cut: 0, rot: [0.25, 0.5, 0.6] });
  }));
}
/** A dart, its point toward -z, its middle at 0: a shaft, a head with four barbs swept back, a glazed collar where the wire is made fast. */
export function dart(k) {
  k.rod([0, 0, 0.45], [0, 0, -0.42], 0.06, { seg: 6, paint: 'metal' });
  k.rod([0, 0, -0.4], [0, 0, -0.86], 0.14, { r1: 0.008, seg: 6, paint: 'patch' });
  for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + 0.785, x = Math.cos(a), y = Math.sin(a); k.rod([x * 0.07, y * 0.07, -0.56], [x * 0.2, y * 0.2, -0.14], 0.045, { r1: 0.012, seg: 4, paint: 'metal' }); }
  k.rod([0, 0, 0.2], [0, 0, 0.4], 0.1, { seg: 7, paint: 'flesh' });
}

/** A cradle, its rod to leave toward -z: a rail on two feet, a saddle at each end of it open at the top, and the drum its cable runs off. */
function cradle(k) {
  k.box([0.6, 0.35, 5.2], [0, 0, -0.15], { paint: 'dark', both: false, cut: 0 });
  for (const z of [-2.2, 0.9]) {
    k.box([1.9, 0.34, 0.5], [0, 0.05, z], { both: false, cut: 0 });
    for (const x of SIDES) { k.rod([x * 0.86, 0.1, z], [x * 1.0, 1.0, z], 0.2, { r1: 0.15, seg: 5, paint: 'patch' }); k.rod([x * 1.0, 1.0, z], [x * 0.78, 1.62, z], 0.15, { r1: 0.07, seg: 5, paint: 'metal' }); }
  }
  k.rod([-0.6, 0.55, 2.7], [0.6, 0.55, 2.7], 0.34, { seg: 9, paint: 'accent' });
  for (const x of SIDES) k.rod([x * 0.6, 0.55, 2.7], [x * 0.72, 0.55, 2.7], 0.62, { seg: 9, paint: 'patch' });
}
/** Half a rod's mast, from its hinge at 0 up +y: an open lattice drawn to a point, horned at two heights and its tip for the wires. */
export function mast(k) {
  upright(k, () => {
    const leg = (i, z) => { const a = ((i % 3) * TAU) / 3, r = 0.16 + 0.4 * (1 - Math.abs(z) / 4.7) ** 1.2; return [Math.cos(a) * r, Math.sin(a) * r, z]; }, rungs = [0.1, 2.5, 4.7];
    for (let n = 0; n < rungs.length - 1; n++) for (let i = 0; i < 3; i++) { k.rod(leg(i, rungs[n]), leg(i, rungs[n + 1]), 0.085, { seg: 4, paint: 'patch' }); k.rod(leg(i, rungs[n]), leg(i + 1, rungs[n + 1]), 0.045, { seg: 3, paint: 'metal' }); }
    k.rod([-0.42, 0, 0], [0.42, 0, 0], 0.2, { seg: 6, paint: 'metal' }); // the hinge
    for (const z of [1.7, 3.1]) k.rod([-0.92, 0, z + 0.05], [0.92, 0, z + 0.05], 0.09, { seg: 5, paint: 'accent' });
    k.rod([0, 0, 4.5], [0, 0, 4.72], 0.32, { seg: 6, paint: 'body' });
    for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + 0.5, x = Math.cos(a), y = Math.sin(a); k.rod([x * 0.24, y * 0.24, 4.66], [x * 0.36, y * 0.36, 5.05], 0.06, { seg: 3, paint: 'metal' }); }
  });
}
/** A rod's middle, that carries both masts: a block with a cable's eye behind it and three motors that push it toward -z. */
export function rodBlock(k) {
  k.drum([0, 0], [[-0.62, 0.3, 0.42, 'dark'], [-0.4, 0.5, 0.62, 'body'], [0.55, 0.5, 0.62, 'dark'], [0.8, 0.3, 0.42, 'dark']], { ring: 'square', both: false });
  for (const [x, y] of [[0, 0.98], [0.86, -0.5], [-0.86, -0.5]]) {
    k.rod([x * 0.4, y * 0.4, 0.4], [x, y, 0.6], 0.1, { seg: 4, paint: 'patch' });
    k.rod([x, y, 0.3], [x, y, 1.15], 0.13, { r1: 0.18, seg: 6, paint: 'body' });
    k.rod([x, y, 1.15], [x, y, 1.32], 0.2, { seg: 6, paint: 'soot' });
  }
}
/** A whole rod, folded, its middle at 0, to leave toward -z: both masts laid along the way it goes. */
function rodFolded(k) {
  rodBlock(k);
  for (const s of SIDES) k.turned(([x, y, z]) => [s * x, s * (HINGE + z), -y], () => mast(k));
}

/** What shows of the ring's gate once it has broken there: rails torn off short, cables hanging. */
function torn(k, s, salt) {
  for (const x of [-2.2, 2.2]) for (let i = 0; i < 4; i++) {
    const y = -1 + 0.6 * i, r = hash(i, salt + x + s);
    k.rod([x + 0.3 * (r - 0.5), y, s * (HALF - 0.4)], [x + 0.9 * (r - 0.5), y + 0.5 * (hash(i, salt + 9) - 0.5), s * (HALF + 0.3 + 0.9 * r)], 0.12, { r1: 0.05, seg: 4, paint: i % 2 ? 'metal' : 'dark' });
  }
}

function* draw(k, rig) {
  for (const t of THIRDS) {
    const each = (f) => about(k, turnOf(t), () => bent(k, OUT, f));
    each(() => { bastion(k, rig, t); for (const u of SIDES) for (const s of SIDES) bank(k, u, s); });
    yield;
    for (const s of SIDES) { each(() => windings(k, rig, s)); yield; }
    each(() => { for (let i = 0; i < 18; i++) k.box([1.5, 0.3, 0.7], [0, -1.82, lerp(-13.4, 13.4, i / 17)], { paint: i % 2 ? 'patch' : 'metal', both: false, cut: 0 }); }); // the race inside, its pole pieces in a row
    about(k, turnOf(t), () => bridge(k));
    for (const s of SIDES) rig.act(`break-${s > 0 ? t + 1 : ((t + 2) % 3) + 1}`, { when: 'gone' }, () => each(() => torn(k, s, t)));
    yield;
  }
  k.place([0, 0, 0], HEART, () => { innerRing(k); keep(k, rig); });
  yield;
  const coil = ({ p, n, ahead, s }, name, small) => stood(k, p, n, ahead, s, () => {
    coilFoot(k, small);
    if (small) coilStack(k, small);
    rig.act(name, { when: small ? 'always' : 'whole' }, () => { if (!small) coilStack(k, small); coilHead(k, small); });
    if (!small) rig.act(name, { when: 'gone' }, () => coilStump(k, p[0]));
  });
  GREAT.forEach((c, i) => { coil(c, `coil-${i + 1}`, false); SHOULDERS[i].forEach((q) => coil(q, `coil-${i + 1}`, true)); });
  yield;
  for (const c of [...CROWN, SPIRE]) coil(c, 'furnace', true);
  GUNS.forEach((g, i) => spearGun(k, rig, `gun-${i + 1}`, g));
  yield;
  CRADLES.forEach(({ p, n, ahead }, i) => {
    stood(k, p, n, ahead, 1, () => cradle(k));
    rig.act(`cradle-${i + 1}`, { how: 'round', way: up([0, 0, 0], n, 1.6) }, () => stood(k, up(up(p, n, LIE), ahead, -1), n, ahead, 1, () => rodFolded(k)));
  });
}

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
/** Its design: `length` across; `fittings` what works or can be shot off it; `scars` where its hull itself opens; `pieces` how many it breaks into and `pieceOf` which a point of it goes to; `look` its paints and light. */
export const STORMFORT = freeze({
  id: 'stormfort', name: 'Storm Fort', unit: UNIT, length: 450, fittings: FITTINGS, scars: SCARS, pieces: BREAKS.length, pieceOf, draw,
  look: { // weathered stone-grey steel and dull copper, its lightning ice white: nobody's colours
    paints: { body: 0x7c7871, patch: 0x605d58, dark: 0x2c2b2b, metal: 0x6a6862, accent: 0x744830, flesh: 0x7f776b, soot: 0x0b0b0c, glass: 0x0a1118, vein: 0xffdfa0, lamp: 0xdfeaff, fire: 0xdfeaff },
    fill: 0.4, window: 0.9, lamp: 2.4, flame: { color: 0xdfeaff, long: 24, radius: 120, burn: 0 },
  },
});
