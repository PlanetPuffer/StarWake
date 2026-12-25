// The Maelstrom: an armoured warship whose bow is three great arms round a black energy ball (docs/superpowers/specs/
// 2026-12-24-four-bosses-design.md, §4 and §7). The hull is one piece; an arm is drawn once, lying at the top (its
// outside up, +y out from the ship's axis), and stood three times, hinged at its root: it can be swung open, and at its
// end the three splay. On each arm the clamp the player shoots. It is drawn as a warship (render/warship.js): its six
// gun houses (maelstromgun.js), clamps and arms are its fittings; the ball is its view's (render/maelstromview.js).
// Drawn in the ship kit's units; a unit is UNIT of the world's, forward -z, up +y.
import { Quaternion, Vector3 } from 'three';
import { part } from '../parts.js';
import { hash, torn, face } from './fittings.js';
import { CONE, GUN, GUN_UNIT, HOUSE, TURRETS, barbette, barrels, house } from './maelstromgun.js';
import { TAU, loft, louvres, panel, plating, quads } from './ringwork.js';

export const UNIT = 9;
/** The radius the sim flies it by, world units. Its arms and stern reach past it. */
export const RADIUS = 100;
/** The black ball: how far along its axis (hull units) and how big. */
export const BALL = { z: -6.6, r: 2.75 };
export const HINGE = { out: 3.0, z: -0.9 };
/** Where the arms stand round the axis, turned from the top: one up, two low. */
export const ARMS = [0, (TAU * 2) / 3, (TAU * 4) / 3];
/** How far an arm is swung out (radians) as its fitting's `open` goes from 0, shut over the ball, to 1, hanging loose; and as it fires. */
export const SWING = 1.15, OPEN = (46 * Math.PI) / 180;

/** The hull's sections: [z, half width, deck over the axis, keel under it]. */
const STATIONS = [[-0.9, 3.15, 2.55, 2.55], [1.0, 3.8, 2.95, 2.95], [5.6, 3.85, 2.95, 3.0], [7.4, 3.1, 2.55, 2.7], [11.4, 2.85, 2.1, 2.35]];
/** How high its upper skin stands `x` off the middle at `z`. */
function deckAt(x, z) {
  const i = Math.max(1, STATIONS.findIndex((s) => s[0] >= z)), [a, b] = [STATIONS[i - 1], STATIONS[i]], u = (z - a[0]) / (b[0] - a[0]);
  const [w, t] = [1, 2].map((c) => a[c] + (b[c] - a[c]) * u);
  return t * (1 - 0.66 * Math.max(0, (Math.abs(x) - 0.46 * w) / (0.54 * w)));
}

/** A flat-decked eight-sided section: deck, shoulder, side, under slope, keel; then the left's. */
const ring = (w, t, b, deck = 0.46, keel = 0.4) => {
  const r = [[deck * w, t], [w, 0.34 * t], [w, -0.36 * b], [keel * w, -b]];
  return [...r, ...[...r].reverse().map(([x, y]) => [-x, y])];
};
/** Point or way `p` turned `a` round the ship's axis from the top (toward +x). */
const spunZ = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c + y * s, y * c - x * s, z]; };
/** `draw` turned `a` round the ship's axis from the top. */
const round = (k, a, draw) => k.turned((p) => spunZ(p, a), draw);

/** Small lit windows along face `j` of loft `h` at `u`, from z0 to z1. */
function lights(k, h, j, u, [z0, z1], { gap = 0.42, wide = 0.2, tall = 0.09, off = 0.11, on = 0.8, salt = 1 } = {}) {
  const list = [];
  for (let z = z0, i = 0; z <= z1; z += gap, i++) {
    if (hash(i, salt + j) > on) continue;
    const e = Math.hypot(...[0, 1, 2].map((c) => h.at(j, 1, z)[c] - h.at(j, 0, z)[c])), du = tall / e / 2;
    const q = [h.at(j, u - du, z, off), h.at(j, u + du, z, off), h.at(j, u + du, z + wide, off), h.at(j, u - du, z + wide, off)];
    list.push(h.turn > 0 ? q : q.toReversed());
  }
  quads(k, list, 'lamp');
}

/** A casemate sunk in a belt: a dark port with a stubby gun looking out of it, and its hood. */
function casemate(k, s, x, y, z) {
  k.box([0.14, 0.52, 0.92], [s * x, y, z], { paint: 'soot', both: false, cut: 0 });
  k.box([0.22, 0.14, 1.12], [s * (x + 0.04), y + 0.36, z], { paint: 'body', both: false, cut: 0.05 });
  k.rod([s * (x - 0.1), y - 0.04, z], [s * (x + 0.5), y - 0.04, z - 0.3], 0.1, { r1: 0.075, seg: 6, paint: 'metal' });
}

const ENGINES = [[1.4, 0.85], [1.4, -1.15], [-1.4, 0.85], [-1.4, -1.15]], ENGINE = { z: 12.4, r: 0.96 };

/** The hull that no fitting moves, a section at a time. */
function* hull(k) {
  const H = loft(k, STATIONS.map(([z, w, t, b]) => [z, ring(w, t, b)]));
  // Eight faces: 7 the deck, 0 and 6 the shoulders, 1 and 5 the sides, 2 and 4 the under slopes, 3 the keel.
  for (const [j, across] of [[7, 2], [0, 2], [6, 2], [1, 1], [5, 1], [2, 2], [4, 2], [3, 2]]) for (const [z0, z1] of [[-0.8, 3.3], [3.45, 7.3], [7.5, 11.3]]) plating(k, H, j, [z0, z1], { across, salt: j * 7, long: 2.1, edge: 0.05, gap: 0.07, odd: 0.16 });
  yield;
  // The belt: a thick armoured strake down each flank with its casemates sunk in it, ribbed below them.
  for (const s of [1, -1]) {
    const belt = (z, x, h) => [z, [[3.5, -h], [x - 0.18, -h], [x, -h * 0.6], [x, h * 0.6], [x - 0.18, h], [3.5, h]].map(([a, b]) => [s * a, b - 0.1])];
    const B = loft(k, [belt(0.6, 3.9, 0.45), belt(1.8, 4.4, 0.82), belt(6.0, 4.4, 0.82), belt(7.6, 3.7, 0.5)], { paint: (j) => (j === 2 ? 'body' : 'patch') });
    for (const z of [2.45, 3.85, 5.25]) casemate(k, s, 4.36, -0.12, z);
    for (const z of [1.9, 3.15, 4.55, 5.95]) panel(k, B, 2, [z, z + 0.14], [0.04, 0.96], { rise: 0.09, paint: 'metal' });
    for (const [z0, z1] of [[1.9, 3.0], [3.3, 4.4], [4.7, 5.8]]) louvres(k, B, 1, [z0, z1], [0.2, 0.8], 4, 0.1);
  }
  // Cables and pipes run aft along the under slopes, clamped.
  k.detail(() => {
    for (const s of [1, -1]) for (const [y, x] of [[-2.05, 3.05], [-2.3, 2.75]]) {
      k.rod([s * x, y, 0.8], [s * x, y, 7.2], 0.09, { seg: 6, paint: 'metal' });
      for (let z = 1.2; z < 7; z += 0.9) k.box([0.26, 0.26, 0.14], [s * x, y, z], { paint: 'dark', both: false, cut: 0.03 });
    }
  });
  yield;
  // The bow bulkhead: the projector that feeds the ball, a dish sunk between the three roots.
  k.drum([0, 0], [[-0.86, 2.0, 2.0, 'patch'], [-1.5, 1.8, 1.8, 'patch'], [-1.5, 1.42, 1.42, 'dark'], [-0.95, 0.9, 0.9, 'dark'], [-0.95, 0.01, 0.01, 'dark']], { seg: 16, both: false });
  for (let i = 0; i < 3; i++) round(k, ARMS[i] + TAU / 6, () => k.box([0.28, 0.9, 0.5], [0, 1.0, -1.24], { paint: 'vein', both: false, cut: 0.06, tail: [0.6, 1] }));
  for (let i = 0; i < 12; i++) round(k, (i / 12) * TAU + 0.26, () => k.box([0.18, 0.22, 0.3], [0, 1.92, -1.3], { paint: i % 2 ? 'metal' : 'dark', both: false, cut: 0.04 }));
  k.rod([0, 0, -1.0], [0, 0, -2.5], 0.34, { r1: 0.12, seg: 10, paint: 'dark' });
  for (const z of [-1.5, -1.85, -2.2]) k.rod([0, 0, z], [0, 0, z - 0.09], 0.42 - (z + 2.2) * -0.08, { seg: 12, paint: 'metal' });
  // Each arm's root: two cheeks and a pin across them, the fairing running back into the hull as a ridge.
  for (const a of ARMS) round(k, a, () => {
    for (const s of [1, -1]) {
      const cheek = (z, w, top, keel) => [z, [[s * (1.5 - w), keel], [s * (1.55 + w), keel], [s * (1.55 + w), top - 0.2], [s * (1.55 + w - 0.12), top], [s * (1.5 - w), top]]];
      loft(k, [cheek(-1.7, 0.2, 3.6, -2.1), cheek(-0.7, 0.3, 4.25, -1.6), cheek(1.2, 0.28, 3.75, -1.6), cheek(2.6, 0.2, 2.9, -2.0)], { paint: () => 'dark', ends: ['dark', 'dark'] });
    }
    k.rod([-2.0, HINGE.out, HINGE.z], [2.0, HINGE.out, HINGE.z], 0.42, { seg: 10, paint: 'dark' });
    for (const s of [1, -1]) k.rod([s * 2.0, HINGE.out, HINGE.z], [s * 2.14, HINGE.out, HINGE.z], 0.56, { seg: 10, paint: 'metal' });
    const spine = (z, w, t) => [z, [[-w, 2.4], [w, 2.4], [w * 0.7, t], [-w * 0.7, t]]];
    const S = loft(k, [spine(0.6, 1.3, 3.55), spine(4.2, 1.2, 3.5), spine(6.4, 0.7, 3.05)], { paint: (j) => (j === 2 ? 'body' : 'patch') });
    panel(k, S, 2, [1.1, 3.9], [0.12, 0.42], { rise: 0.08 });
    panel(k, S, 2, [1.1, 3.9], [0.58, 0.88], { rise: 0.08, paint: 'patch' });
    k.detail(() => { for (let z = 1.3; z < 3.8; z += 0.5) k.box([0.14, 0.1, 0.24], [0, 3.56, z], { paint: 'dark', both: false, cut: 0.02 }); });
  });
  yield;
  // Six turrets, all round: each stands on a faired seat of the hull's, its ring on it; round each, on the deck its
  // ring leaves, hatches, ready lockers, vents and the pipes to it. What turns is its fitting's.
  const s = GUN_UNIT / UNIT;
  for (const t of TURRETS) {
    const [R, U, F] = t.frame;
    const on = (u, draw) => k.turned(([x, y, z]) => [0, 1, 2].map((i) => t.p[i] + (R[i] * x + U[i] * y + F[i] * z) * u), draw);
    on(s, () => barbette(k));
    on(1, () => {
      k.drum([0, 0], [[-1.5, 0.62, 0.62, 'patch'], [-0.9, 1.0, 1.0, 'patch'], [-0.5, 1.02, 1.02, 'dark'], [-0.5, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 12, both: false });
      for (let j = 0; j < 9; j++) {
        const a = ((j + 0.3) / 9) * TAU, r = 1.1 + 0.1 * hash(j, t.p[0]), w = 0.2 + 0.2 * hash(j, t.p[2]);
        k.box([w, 0.4, w * (0.7 + hash(j, t.p[1]))], [Math.sin(a) * r, -0.72, Math.cos(a) * r], { paint: ['dark', 'body', 'patch', 'metal'][j % 4], both: false, cut: 0.05 });
        if (j % 3 === 0) k.rod([Math.sin(a) * 0.9, -0.55, Math.cos(a) * 0.9], [Math.sin(a) * r, -0.55, Math.cos(a) * r], 0.05, { seg: 6, paint: 'metal' });
      }
    });
  }
  yield;
  // Aft: the citadel, stepped and raked, its bridge; the keel's own answer under the stern.
  const step = (stationsOf) => loft(k, stationsOf.map(([z, w, y0, y1]) => [z, [[-w, y0], [w, y0], [w * 0.68, y1], [-w * 0.68, y1]]]), { paint: (j) => (j === 2 ? 'body' : 'patch') });
  const C = step([[5.4, 1.0, 2.3, 3.0], [6.8, 1.9, 2.2, 3.75], [10.2, 1.8, 1.9, 3.75], [11.2, 1.2, 1.8, 3.0]]);
  for (const j of [1, 3]) {
    lights(k, C, j, 0.62, [7.3, 9.8], { gap: 0.5, wide: 0.18, on: 0.55, off: 0.03 });
    for (const [z0, z1] of [[6.9, 8.2], [8.4, 10.1]]) panel(k, C, j, [z0, z1], [0.08, 0.4], { rise: 0.05, paint: 'body' });
  }
  // The bridge: a broad low house, one long band of windows across its face and down its sides.
  const B = step([[7.3, 1.0, 3.6, 3.9], [8.0, 1.75, 3.6, 4.55], [10.0, 1.55, 3.6, 4.55], [10.8, 1.0, 3.6, 4.1]]);
  for (const j of [1, 3]) lights(k, B, j, 0.55, [8.1, 9.8], { gap: 0.3, wide: 0.17, on: 0.8, off: 0.03 });
  for (let x = -0.75; x < 0.8; x += 0.3) k.box([0.2, 0.09, 0.08], [x, 4.3, 7.72], { paint: 'lamp', both: false, cut: 0 });
  for (const [x, z, h] of [[0.5, 9.4, 1.0], [-0.7, 9.9, 0.6], [0.0, 10.3, 0.4]]) k.rod([x, 4.5, z], [x * 1.1, 4.5 + h, z + h * 0.5], 0.07, { r1: 0.03, seg: 5, paint: 'metal' });
  k.drum([-0.6, 0], [[4.55, 0.34, 0.34, 'dark'], [4.8, 0.3, 0.3, 'metal'], [4.95, 0.01, 0.01, 'dark']], { stand: [0, 8.5], seg: 10, both: false });
  k.detail(() => {
    for (let i = 0; i < 14; i++) for (const x of [-1, 1]) {
      const z = 5.7 + i * 0.4, w = 0.16 + 0.24 * hash(i, x);
      k.box([w, 0.08 + 0.16 * hash(x, i), w * (0.6 + hash(i, 9))], [x * (2.2 + 0.4 * hash(i, 3 + x)), deckAt(2.2 + 0.4 * hash(i, 3 + x), z) + 0.02, z], { paint: ['body', 'patch', 'dark', 'metal'][i % 4], both: false, cut: 0.03 });
    }
  });
  k.fin([[0, -2.6], [1.5, 0.2], [1.5, 1.6], [0, 1.5]], 0.3, [0, -2.3, 9.4], -Math.PI, { paint: 'patch', both: false });
  yield;
  // Its engines, four great bells in armoured housings.
  for (const [x, y] of ENGINES) {
    const { z, r } = ENGINE;
    k.drum([x, y], [[z - r * 2.3, r * 1.12, r * 1.12, 'patch'], [z - r * 0.7, r * 1.24, r * 1.24, 'dark'], [z - r * 0.5, r * 1.1, r * 1.1, 'dark']], { ring: 'square', both: false });
    k.bell([x, y, z + r * 0.35], r, r, { seg: 20, both: false, still: true, long: 1, petals: 'dark' });
  }
}

/** The outer face's radius and the inner's, half the width, along an arm from its end to its root: a straight boom, flat
 * outside, with a seat stepped into its inner face where the ball lies, and a short lip past it. */
const ARM = [
  // z, outer, inner, half width
  [-12.2, 5.0, 2.2, 1.05], [-11.6, 5.5, 2.15, 1.25], [-9.6, 5.55, 2.4, 1.38], [-8.8, 5.55, 3.6, 1.45], [-4.4, 5.55, 3.6, 1.45], [-3.2, 5.5, 2.75, 1.45], [-1.6, 5.2, 2.7, 1.35], [-0.2, 4.1, 2.1, 1.15],
];
const armSection = ([z, o, i, w]) => [z, [[-w * 0.7, i], [w * 0.7, i], [w, i + (o - i) * 0.3], [w, o - (o - i) * 0.3], [w * 0.55, o], [-w * 0.55, o], [-w, o - (o - i) * 0.3], [-w, i + (o - i) * 0.3]]];

/** An arm's half width at `z`. */
function widthAt(z) {
  const i = Math.max(1, ARM.findIndex((s) => s[0] >= z)), [a, b] = [ARM[i - 1], ARM[i]];
  return a[3] + (b[3] - a[3]) * ((z - a[0]) / (b[0] - a[0]));
}

/** One arm, lying at the top: its boom, armour, rails and ram. Its clamp is drawn apart. */
function arm(k) {
  const A = loft(k, ARM.map(armSection), { paint: (j) => (j === 0 ? 'dark' : 'patch') });
  // Its armour: heavy strakes outside and down both flanks, a raised keel along the back.
  for (const [j, across] of [[4, 2], [3, 1], [5, 1], [2, 1], [6, 1]]) for (const [z0, z1] of [[-12.1, -11.0], [-10.8, -8.9], [-8.7, -4.5], [-4.3, -2.0], [-1.8, -0.3]]) plating(k, A, j, [z0, z1], { across, salt: j * 5 + 3, long: 3, edge: j === 4 ? 0.04 : 0.08, rise: 0.09, gap: 0.07, odd: 0.16 });
  for (const [z0, z1] of [[-10.6, -8.9], [-8.4, -4.6], [-4.2, -2.2]]) panel(k, A, 4, [z0, z1], [0.36, 0.64], { rise: 0.3, paint: 'body' });
  for (const j of [2, 6]) louvres(k, A, j, [-3.9, -2.3], [0.2, 0.8], 5, 0.2);
  for (const s of [1, -1]) for (const [z0, z1, y] of [[-11.2, -9.4, 3.6], [-4.0, -2.0, 4.25]]) for (let at = z0; at < z1; at += 0.42) if (hash(at, s) > 0.45) k.box([0.2, 0.1, 0.17], [s * (widthAt(at) + 0.02), y, at], { paint: 'lamp', both: false, cut: 0 });
  // The end: a narrow armoured chisel, one lit seam down it.
  k.box([1.6, 2.1, 0.16], [0, 3.6, -12.22], { paint: 'soot', both: false, cut: 0.04 });
  k.box([0.12, 1.5, 0.1], [0, 3.6, -12.34], { paint: 'vein', both: false, cut: 0.02 });
  // A straight armoured backbone along its outside, stepped, and a squared counterweight by the root.
  const back = loft(k, [[-11.3, 0.35, 5.95], [-10.2, 0.6, 6.25], [-8.3, 0.6, 6.25]].map(([z, w, y]) => [z, [[-w, 5.2], [w, 5.2], [w * 0.7, y], [-w * 0.7, y]]]), { paint: (j) => (j === 2 ? 'body' : 'patch') });
  panel(k, back, 2, [-10.1, -8.5], [0.2, 0.8], { rise: 0.08 });
  const heel = loft(k, [[-4.7, 0.55, 5.9], [-3.9, 0.75, 6.6], [-2.2, 0.7, 6.6], [-1.8, 0.45, 5.6]].map(([z, w, y]) => [z, [[-w, 4.9], [w, 4.9], [w * 0.75, y], [-w * 0.75, y]]]), { paint: (j) => (j === 2 ? 'body' : 'patch') });
  panel(k, heel, 2, [-3.7, -2.4], [0.2, 0.8], { rise: 0.08, paint: 'patch' });
  // Inside: the rails that hold the field, two lit lines under heavy ribs.
  for (let i = 1; i < ARM.length - 1; i++) {
    const [z0, , i0, w0] = ARM[i], [z1, , i1, w1] = ARM[i + 1];
    for (const u of [-0.36, 0.36]) quads(k, [[[u * w0 - 0.07, i0 - 0.09, z0], [u * w1 - 0.07, i1 - 0.09, z1], [u * w1 + 0.07, i1 - 0.09, z1], [u * w0 + 0.07, i0 - 0.09, z0]]], 'vein');
  }
  for (const [z, i, w] of [[-2.4, 2.85, 1.35], [-3.6, 3.15, 1.4], [-9.4, 2.85, 1.3], [-10.5, 2.3, 1.1]]) k.box([w * 1.6, 0.34, 0.34], [0, i - 0.12, z], { paint: 'dark', both: false, cut: 0.08 });
  // The ram that swings it: a sleeve on the arm's inner side, its rod down into the root.
  for (const s of [1, -1]) { k.rod([s * 0.75, 2.45, -3.2], [s * 0.75, 2.2, -1.9], 0.28, { seg: 8, paint: 'patch' }); k.rod([s * 0.75, 2.24, -2.0], [s * 0.75, 1.9, -0.9], 0.15, { seg: 8, paint: 'dark' }); }
}

/**
 * The clamp: what the player shoots. A block through the arm, standing out of both flanks as an eight-sided boss with a
 * lit slot in a rust frame, its jaw reaching down to the ball.
 */
function clamp(k) {
  const z = BALL.z, mid = 4.55;
  for (const s of [1, -1]) {
    // A saddle wrapped round the arm, standing a little out of each flank, a long lit slot in it between two straps.
    const side = (dz, x) => [z + dz, [[s * 1.2, 3.65], [s * (x - 0.25), 3.65], [s * x, 4.0], [s * x, 5.15], [s * (x - 0.3), 5.62], [s * 1.2, 5.62]]];
    loft(k, [side(-1.45, 1.55), side(-1.0, 1.9), side(1.0, 1.9), side(1.45, 1.55)], { paint: () => 'accent', ends: ['accent', 'accent'] });
    k.box([0.14, 0.72, 1.75], [s * 1.9, mid, z], { paint: 'soot', both: false, cut: 0 });
    k.box([0.14, 0.34, 1.45], [s * 1.95, mid, z], { paint: 'vein', both: false, cut: 0.03 });
    for (const dz of [-0.62, 0.62]) for (const y of [4.12, 4.98]) k.box([0.1, 0.14, 0.14], [s * 1.93, y, z + dz], { paint: 'metal', both: false, cut: 0.02 });
  }
  // The jaw: a stem down off the inner face and a pad across the ball's skin.
  const skin = BALL.r + 0.04;
  k.box([1.5, 3.75 - skin, 1.5], [0, (3.75 + skin) / 2 + 0.06, z], { paint: 'accent', both: false, nose: [0.85, 1], tail: [0.85, 1], cut: 0.18 });
  k.box([2.1, 0.3, 2.2], [0, skin + 0.2, z], { paint: 'dark', both: false, cut: 0.1 });
  for (const s of [-1, 1]) k.box([0.22, 0.12, 1.6], [s * 0.45, skin + 0.02, z], { paint: 'vein', both: false, cut: 0 });
  // Seen from ahead: a lamp on its front face.
  k.box([1.0, 0.34, 0.12], [0, skin + 0.62, z - 0.8], { paint: 'vein', both: false, cut: 0.03 });
  // And on the arm's back, its cap in the same rust, to find it from outside.
  k.box([2.5, 0.22, 2.3], [0, 5.6, z], { paint: 'accent', both: false, nose: [0.82, 1], tail: [0.82, 1], cut: 0.08 });
  k.box([0.26, 0.1, 1.4], [0, 5.74, z], { paint: 'vein', both: false, cut: 0 });
}

/** What is left of a clamp: its straps torn and hanging out of the arm, its slot dark. */
function broken(k, salt) {
  for (const s of [1, -1]) torn(k, face([s * 1.46, 4.55, BALL.z], [0, 0, -s], [0, 1, 0]), { L: 2.4, H: 1.6, D: 0.35, salt: salt + s });
  k.box([1.8, 0.14, 1.6], [0, 5.62, BALL.z], { paint: 'soot', both: false, cut: 0.04 });
}

const CUT_AT = [1.0, 7.4]; // where it breaks, along it
/** The dark inside of a break. */
function inside(k, z) {
  const outline = [[1, 0], [0.62, 0.8], [0, 0.95], [-0.66, 0.74], [-0.96, 0], [-0.6, -0.66], [0.05, -0.8], [0.6, -0.6]].map(([x, y], i) => [x * 3.0 * (0.85 + 0.2 * hash(i, z)), y * 2.4 * (0.85 + 0.2 * hash(z, i))]);
  loft(k, [[z - 0.03, outline], [z + 0.03, outline]], { paint: () => 'soot', ends: ['soot', 'soot'] });
}

/** An arm's hinge (hull units) and the way it swings about. */
const hinge = (a) => ({ at: spunZ([0, HINGE.out, HINGE.z], a), axis: spunZ([1, 0, 0], a) });
const scaled = (v, s) => v.map((c) => c * s);
/** Where point `p` of arm `i` (hull units, shut) is carried with it swung `open` (its fitting's: 0 shut, 1 hanging loose). */
export function swung(i, p, open = 1) {
  const { at, axis } = hinge(ARMS[i]), t = open * SWING, c = Math.cos(t), s = Math.sin(t);
  const v = p.map((x, k) => x - at[k]), along = v.reduce((sum, x, k) => sum + x * axis[k], 0);
  const across = [axis[1] * v[2] - axis[2] * v[1], axis[2] * v[0] - axis[0] * v[2], axis[0] * v[1] - axis[1] * v[0]];
  return v.map((x, k) => at[k] + x * c + across[k] * s + axis[k] * along * (1 - c));
}

function* draw(k, rig) {
  yield* hull(k);
  yield;
  for (const [i, a] of ARMS.entries()) {
    const { at, axis } = hinge(a), name = `arm-${i + 1}`;
    const swung = (draw) => k.move(at, ({ fittings }) => ({ turn: scaled(axis, fittings[name].open * SWING) }), () => round(k, a, draw));
    rig.act(name, { when: 'always' }, () => swung(() => arm(k)));
    rig.act(`clamp-${i + 1}`, {}, () => swung(() => clamp(k)));
    rig.act(`clamp-${i + 1}`, { when: 'gone' }, () => swung(() => broken(k, i * 3)));
    yield;
  }
  const s = GUN_UNIT / UNIT;
  for (const [i, t] of TURRETS.entries()) {
    const name = `turret-${i + 1}`, [R, U, F] = t.frame, map = ([x, y, z]) => [0, 1, 2].map((c) => t.p[c] + (R[c] * x + U[c] * y + F[c] * z) * s);
    rig.act(name, {}, () => k.turned(map, () => k.move([0, 0, 0], ({ fittings }) => ({ turn: scaled(U, fittings[name].yaw) }), () => {
      house(k);
      // Its barrels, drawn about their trunnion, raise on it and run back as they fire.
      k.turned(([x, y, z]) => [x, y + GUN.y, z], () => k.move([0, 0, 0], ({ fittings }) => ({ turn: scaled(R, fittings[name].pitch), slide: scaled(F, 0.45 * s * fittings[name].kick) }), () => barrels(k)));
    })));
    rig.act(name, { when: 'gone' }, () => k.turned(map, () => {
      const f = face([0, 0.3, 0], [1, 0, 0], [0, 0, -1]);
      torn(k, f, { L: 2.1, H: 2.1, D: 0.5, salt: i * 7 });
      f.box(k, [-0.9, 0.6], [-0.7, 0.8], [0.05, 0.55], 'dark', { top: 0.25, turn: 0.5 });
    }));
    yield;
  }
  CUT_AT.forEach((z, i) => rig.act(`break-${i + 1}`, { when: 'gone' }, () => inside(k, z)));
}

// ---------- as the sim has it, in the world's units ----------

const world = (p) => p.map((v) => v * UNIT);
const along = (at, n, d) => at.map((v, i) => v + n[i] * d);
/** What burns where a fitting was (`at` in the kit's units), `r` the reach of the wound in the plate, its flames `long` and its smoke `smoke`. */
const burns = (at, out, r, long, smoke = 0) => ({ at: world(at), out, r, long, smoke });

/** A clamp's: its middle up its arm (hull units), and its box's half width, height and length (world units), standing proud of the arm's boxes on every side of it. */
export const CLAMP = { y: 4.45, half: [19, 19, 16] };
const CLAMPS = ARMS.map((a) => ({ at: spunZ([0, CLAMP.y, BALL.z], a), n: spunZ([0, 1, 0], a) }));
const FITTINGS = [
  ...TURRETS.map((t, i) => ({ name: `turret-${i + 1}`, kind: 'turret', frame: true, at: world(t.p).map((v, c) => v + t.n[c] * HOUSE.high), normal: t.n, size: [11, 11], wound: burns(along(t.p, t.n, 0.2), t.n, 12, 18, 80) })),
  ...CLAMPS.map(({ at, n }, i) => ({ name: `clamp-${i + 1}`, kind: 'clamp', at: world(at), normal: n, size: [18, 14], wound: burns(along(at, n, 1.1), n, 20, 24, 120) })),
  ...ARMS.map((a, i) => ({ name: `arm-${i + 1}`, kind: 'arm', at: world(spunZ([0, 4, -6], a)), normal: spunZ([0, 1, 0], a), size: world([1.5, 6]), wound: null })),
  ...CUT_AT.map((z, i) => ({ name: `break-${i + 1}`, kind: 'break', at: world([0, 0, z]), normal: [0, 1, 0], size: world([4, 4]), wound: burns([0, 2.4, z], [0, 1, 0], 22, 30, 200) })),
];
/** Where its hull itself opens as it is worn down, on its right and on its left. */
const SCARS = Object.entries({ belt: [[4.4, 0, 3.2], [1, 0, 0], 13, 18], shoulder: [[2.6, 2.1, 1.0], [0.6, 0.8, 0], 11, 14], stern: [[2.5, 1.8, 10.2], [0.7, 0.7, 0], 14, 22, 160] })
  .flatMap(([name, [[x, y, z], [a, b, c], r, long, smoke]]) => [1, -1].map((s) => ({ name: s > 0 ? name : `${name}-left`, wound: burns([s * x, y, z], [s * a, b, c], r, long, smoke) })));

// Its hull: boxes, [x, y, z] and half as wide, tall and long: the ball, the roots, the body, the citadel and bridge, the engines.
const BODY = [
  [0, 0, BALL.z, 2.1, 2.1, 2.1], // a shot at the ball lands on it
  [0, 0, -0.4, 2.8, 2.6, 1.1], [0, 0, 3.3, 3.6, 2.6, 2.7], [0, 0, 7.0, 3.2, 2.4, 1.0], [0, 0, 9.7, 2.8, 2.1, 1.7], // the body, fore to aft
  [4.0, -0.1, 4.1, 0.45, 0.8, 2.6], [-4.0, -0.1, 4.1, 0.45, 0.8, 2.6], // the belt
  [0, 3.2, 7.9, 1.6, 0.6, 2.4], [0, 4.1, 9.0, 1.3, 0.5, 1.3], // the citadel and bridge
  [0, -0.15, 12.2, 2.5, 2.0, 1.1], // the engines
].map(world);
/** An arm's solids, shut: boxes along it, [z0, z1, its inner face, its outer], rolled round with it (`roll`, about the ship's axis). */
const ARM_SOLIDS = [[-11.8, -9.6, 2.8, 5.5], [-9.2, -4.4, 4.0, 4.9], [-4.0, -0.6, 3.0, 5.4]];
const SOLIDS = ARMS.flatMap((a) => ARM_SOLIDS.map(([z0, z1, y0, y1]) => ({
  center: world(spunZ([0, (y0 + y1) / 2, (z0 + z1) / 2], a)), half: world([1.45, (y1 - y0) / 2, (z1 - z0) / 2]), roll: -a,
})));
const AHEAD = new Vector3(0, 0, 1);
/** The turn that carries arm `i` as it is swung `open` (0 shut, 1 hanging loose). */
const armTurn = (i, open) => new Quaternion().setFromAxisAngle(new Vector3(...hinge(ARMS[i]).axis), open * SWING);
/** A point of arm `i`'s, in world units, shut, as it lies with the arm swung `open`. */
const carried = (i, p, open) => swung(i, p.map((v) => v / UNIT), open).map((v) => v * UNIT);
/** Where arm `i`'s solids stand, swung `open`: each its middle and its turn, in their order in the plan. */
export const armSolids = (i, open) => SOLIDS.slice(i * ARM_SOLIDS.length, (i + 1) * ARM_SOLIDS.length)
  .map(({ center, roll }) => ({ center: carried(i, center, open), turn: armTurn(i, open).multiply(new Quaternion().setFromAxisAngle(AHEAD, roll)) }));
/** Where arm `i`'s clamp is mounted, swung `open`: its mount's place and its normal (the normal is turned, not moved). */
export function clampMount(i, open) {
  const { at, n } = CLAMPS[i];
  const pos = carried(i, world(at).map((v, c) => v - n[c] * 0.4 * CLAMP.half[0]), open);
  return { pos, normal: new Vector3(...n).applyQuaternion(armTurn(i, open)), turn: armTurn(i, open) };
}
/** The share of SWING an arm is swung out to fire. */
export const FIRES_AT = OPEN / SWING;

/** The three it breaks into, bow first (sim/breakup.js): each its middle, and the spheres that stand for it. */
const BREAKS = [
  // The bow with its arms, which its end has splayed by now: two spheres along each, where it has swung to.
  { center: [0, 0, -5.4], spheres: [[0, 0, -3.0, 3.4], ...ARMS.flatMap((a, i) => [-9.5, -4.5].map((z) => [...swung(i, spunZ([0, 4.2, z], a)), 1.8]))] },
  { center: [0, 0, 4.2], spheres: [[0, 0, 3.0, 3.6], [0, 0, 5.8, 3.4]] },
  { center: [0, 0.4, 9.8], spheres: [[0, 0.4, 9.8, 3.2]] },
].map(({ center, spheres }) => ({ center: world(center), spheres: spheres.map(world) }));
/** Its end: blasts run back down it from the arms' roots, then a greater one at each break. */
const FALLS_AS = { runs: [[0.3, [0, 3, -1], 16], [0.9, [-3.4, -1, 3], 18], [1.5, [3.4, 1, 6], 20], [2.1, [0, 3, 9.5], 22]].map(([when, at, size]) => [when, world(at), size]), at: CUT_AT.map((z) => world([0, 0, z])), large: 44 };

const UP = new Vector3(0, 1, 0);

/** What it is planned from, for shipplan.js to finish: its mounts, a gun house to each turret and then a clamp to each arm. */
export function maelstromPlan() {
  return {
    design: 'maelstrom', reach: RADIUS, warship: 1,
    mounts: [
      // A part sits SEAT of its radius out of its mount (sim/boss.js): this far in from where it is.
      ...TURRETS.map((t) => ({ kind: 'turret', variant: 'gunhouse', pos: world(t.p).map((v, c) => v + t.n[c] * (HOUSE.high - 0.35 * HOUSE.radius)), normal: [...t.n], size: HOUSE.radius / RADIUS, cone: CONE })),
      ...CLAMPS.map(({ at, n }) => ({ kind: 'clamp', variant: 'warship', pos: world(at).map((v, c) => v - n[c] * 0.4 * CLAMP.half[0]), normal: [...n], size: CLAMP.half[0] / RADIUS })),
    ],
    boxes: BODY,
    solids: [
      ...SOLIDS.map(({ center, half, roll }) => ({ type: 'box', center, half, turn: new Quaternion().setFromAxisAngle(AHEAD, roll) })),
      // The seat under each turret's ring, so it stands on something a shot lands on.
      ...TURRETS.map((t) => ({ type: 'box', center: world(along(t.p, t.n, -0.75)), half: world([0.9, 0.75, 0.9]), turn: new Quaternion().setFromUnitVectors(UP, new Vector3(...t.n)) })),
    ],
    breaks: BREAKS, falls: FALLS_AS, ball: world([0, 0, BALL.z]),
    parts: BODY.map(([x, y, z, w, h, l]) => part('hull', 'box', [2 * w, 2 * h, 2 * l], [x, y, z])),
    guns: [], engines: [],
  };
}

/** Soot: fanned aft off its casemates and vents. */
const SOOT = [2.45, 3.85, 5.25].map((z) => ({ at: world([4.4, -0.2, z]), r: 4, along: [0, 0, 1], long: 24, dark: 0.7 }))
  .concat([{ at: world([1.2, 3.5, 1.5]), r: 8, long: 30, scuff: 0.6 }, { at: world([3.0, -2.2, 6.5]), r: 9, along: [0, 0, 1], long: 40, dark: 0.5 }]);

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
/** Its design: `length` along it; `fittings` what works or can be shot off it; `scars` where its hull itself opens; `cuts` where it breaks; `look` its paints and light. */
export const MAELSTROM = freeze({
  id: 'maelstrom', name: 'Maelstrom', unit: UNIT, length: 25.6 * UNIT, fittings: FITTINGS, scars: SCARS, cuts: CUT_AT.map((z) => z * UNIT), soot: SOOT, draw, splays: true,
  look: { // cool warship grey with rust on the clamps alone, violet-white where the field is, warm windows
    paints: { body: 0xaab2bd, patch: 0x8a93a1, dark: 0x525b69, metal: 0x858d99, accent: 0x93491c, flesh: 0x888888, soot: 0x0b0c0f, glass: 0x0a1118, vein: 0xa884ff, lamp: 0xffdfa0, fire: 0xff9a3c },
    fill: 0.46, window: 0.9, lamp: 1.2, worn: 1,
    flame: { color: 0xff9a3c, long: 30, radius: 150, burn: 0.45 },
  },
});
