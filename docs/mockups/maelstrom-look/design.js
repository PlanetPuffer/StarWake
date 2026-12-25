// The Maelstrom redrawn: an armoured warship whose bow is three great arms round a black energy ball. The hull is one
// piece; an arm is drawn once, lying at the top (its outside up, +y out from the ship's axis), and stood three times,
// hinged at its root. Drawn with the ship kit; a unit is 10 of the world's, forward -z.
import { engine, hash, loft, louvres, panel, plating, quads, TAU, windows } from './parts.js';
import { twinGun } from '../warship-bosses/parts.js';

export const BALL = { z: -6.6, r: 2.75 };
export const HINGE = { out: 3.0, z: -0.9 };
/** Where the arms stand round the axis, turned from the top: one up, two low. */
export const ARMS = [0, (TAU * 2) / 3, (TAU * 4) / 3];
/** How far each arm is swung out: nearly shut over the ball, wide as it fires, and one whose clamp is broken. */
export const SHUT = 0, OPEN = 0.62, LOOSE = 1.15;

/** A flat-decked eight-sided section: deck, shoulder, side, under slope, keel; then the left's. */
const ring = (w, t, b, deck = 0.46, keel = 0.4) => {
  const r = [[deck * w, t], [w, 0.34 * t], [w, -0.36 * b], [keel * w, -b]];
  return [...r, ...[...r].reverse().map(([x, y]) => [-x, y])];
};
/** `draw` turned `a` round the ship's axis from the top (toward +x). */
const round = (k, a, draw) => { const c = Math.cos(a), s = Math.sin(a); k.turned(([x, y, z]) => [x * c + y * s, y * c - x * s, z], draw); };
/** `draw` (drawn upright at the origin) stood at `p` with its up along `n`, its forward kept toward the bow. */
function stood(k, p, n, draw) {
  const l = Math.hypot(...n), U = n.map((v) => v / l);
  let F = [-U[2] * U[0], -U[2] * U[1], 1 - U[2] * U[2]]; // +z laid on the face
  const f = Math.hypot(...F);
  F = F.map((v) => v / f);
  const R = [U[1] * F[2] - U[2] * F[1], U[2] * F[0] - U[0] * F[2], U[0] * F[1] - U[1] * F[0]];
  k.turned(([x, y, z]) => [0, 1, 2].map((i) => p[i] + R[i] * x + U[i] * y + F[i] * z), draw);
}

/** A turret in its barbette on the hull at `p`, facing out along `n`. */
function turret(k, p, n) {
  stood(k, p, n, () => {
    k.drum([0, 0], [[-0.5, 1.2, 1.2, 'dark'], [0.16, 1.2, 1.2, 'patch'], [0.26, 1.08, 1.08, 'soot'], [0.05, 0.98, 0.98, 'soot'], [0.05, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 18, both: false });
    twinGun(k, 0.86, { part: 'house', accent: 'patch', long: 3.5 });
  });
}

/** A casemate sunk in a belt: a dark port with a stubby gun looking out of it, and its hood. */
function casemate(k, s, x, y, z) {
  k.box([0.14, 0.52, 0.92], [s * x, y, z], { paint: 'soot', both: false, cut: 0 });
  k.box([0.22, 0.14, 1.12], [s * (x + 0.04), y + 0.36, z], { paint: 'body', both: false, cut: 0.05 });
  k.rod([s * (x - 0.1), y - 0.04, z], [s * (x + 0.5), y - 0.04, z - 0.3], 0.1, { r1: 0.075, seg: 6, paint: 'metal' });
}

export function hull(k) {
  const stations = [[-0.9, 3.15, 2.55, 2.55], [1.0, 3.8, 2.95, 2.95], [5.6, 3.85, 2.95, 3.0], [7.4, 3.1, 2.55, 2.7], [11.4, 2.85, 2.1, 2.35]];
  const H = loft(k, stations.map(([z, w, t, b]) => [z, ring(w, t, b)]), { paint: () => 'patch', ends: ['dark', 'dark'] });
  // Eight faces: 7 the deck, 0 and 6 the shoulders, 1 and 5 the sides, 2 and 4 the under slopes, 3 the keel.
  for (const [j, across] of [[7, 2], [0, 2], [6, 2], [1, 1], [5, 1], [2, 2], [4, 2], [3, 2]]) for (const [z0, z1] of [[-0.8, 3.3], [3.45, 7.3], [7.5, 11.3]]) plating(k, H, j, [z0, z1], { across, salt: j * 7, long: 2.1, edge: 0.05 });
  // The belt: a thick armoured strake down each flank with its casemates sunk in it.
  for (const s of [1, -1]) {
    const belt = (z, x, h) => [z, [[3.5, -h], [x - 0.18, -h], [x, -h * 0.6], [x, h * 0.6], [x - 0.18, h], [3.5, h]].map(([a, b]) => [s * a, b - 0.1])];
    const B = loft(k, [belt(0.6, 3.9, 0.45), belt(1.8, 4.4, 0.82), belt(6.6, 4.4, 0.82), belt(8.4, 3.55, 0.5)], { paint: (j) => (j === 2 ? 'body' : 'patch') });
    for (const z of [2.45, 3.85, 5.25]) casemate(k, s, 4.36, -0.12, z);
    louvres(k, H, s > 0 ? 1 : 5, [8.3, 10.4], [0.18, 0.82], 6);
  }
  // The bow bulkhead: the projector that feeds the ball, a dish sunk between the three roots.
  k.drum([0, 0], [[-0.86, 2.0, 2.0, 'patch'], [-1.5, 1.8, 1.8, 'patch'], [-1.5, 1.42, 1.42, 'dark'], [-0.95, 0.9, 0.9, 'dark'], [-0.95, 0.01, 0.01, 'dark']], { seg: 12, both: false });
  for (let i = 0; i < 3; i++) round(k, ARMS[i] + TAU / 6, () => k.box([0.28, 0.9, 0.5], [0, 1.0, -1.24], { paint: 'vein', both: false, cut: 0.06, tail: [0.6, 1] }));
  k.rod([0, 0, -1.0], [0, 0, -2.5], 0.34, { r1: 0.12, seg: 8, paint: 'dark' });
  // Each arm's root: two cheeks and a pin across them, the fairing running back into the hull as a ridge.
  for (const a of ARMS) round(k, a, () => {
    for (const s of [1, -1]) k.hull([[-1.7, 0.2, HINGE.out + 0.6, -HINGE.out + 0.9, s * 1.5], [-0.7, 0.3, HINGE.out + 1.25, -HINGE.out + 1.4, s * 1.55], [1.2, 0.28, HINGE.out + 0.75, -HINGE.out + 1.4, s * 1.55], [2.6, 0.2, 2.9, -2.0, s * 1.5]], { section: 'block', paint: 'patch', ends: ['dark', 'patch'] });
    k.rod([-2.0, HINGE.out, HINGE.z], [2.0, HINGE.out, HINGE.z], 0.42, { seg: 10, paint: 'dark' });
    const spine = (z, w, t) => [z, [[-w, 2.4], [w, 2.4], [w * 0.7, t], [-w * 0.7, t]]];
    const S = loft(k, [spine(0.6, 1.3, 3.55), spine(4.2, 1.2, 3.5), spine(6.4, 0.7, 3.05)], { paint: (j) => (j === 2 ? 'body' : 'patch') });
    panel(k, S, 2, [1.1, 3.9], [0.12, 0.42], { rise: 0.08 });
    panel(k, S, 2, [1.1, 3.9], [0.58, 0.88], { rise: 0.08, paint: 'patch' });
  });
  // Six turrets, all round: two on the shoulders, two on the flanks, two under the belly.
  for (const s of [1, -1]) {
    const up = [s * 0.63, 0.78, 0], down = [s * 0.63, -0.78, 0];
    turret(k, [s * 2.9, 2.0, 3.3], up);
    turret(k, [s * 3.5, 0.35, 7.6], [s, 0.25, 0]);
    turret(k, [s * 2.55, -2.3, 3.4], down);
  }
  // Aft: the citadel, stepped and raked, its bridge; the keel's own answer under the stern.
  const step = (stationsOf, paint = 'patch') => loft(k, stationsOf.map(([z, w, y0, y1]) => [z, [[-w, y0], [w, y0], [w * 0.68, y1], [-w * 0.68, y1]]]), { paint: (j) => (j === 2 ? 'body' : paint) });
  const C = step([[5.4, 1.0, 2.3, 3.0], [6.8, 1.9, 2.2, 3.75], [10.2, 1.8, 1.9, 3.75], [11.2, 1.2, 1.8, 3.0]]);
  for (const j of [1, 3]) windows(k, C, j, 0.62, [7.3, 9.8], { gap: 0.5, wide: 0.18, on: 0.55, off: 0.03 });
  // The bridge: a broad low house, one long band of windows across its face and down its sides.
  const B = step([[7.3, 1.0, 3.6, 3.9], [8.0, 1.75, 3.6, 4.55], [10.0, 1.55, 3.6, 4.55], [10.8, 1.0, 3.6, 4.1]]);
  for (const j of [1, 3]) windows(k, B, j, 0.55, [8.1, 9.8], { gap: 0.3, wide: 0.17, on: 0.8, off: 0.03 });
  for (let x = -0.75; x < 0.8; x += 0.3) k.box([0.2, 0.09, 0.08], [x, 4.3, 7.72], { paint: 'lamp', both: false, cut: 0 });
  k.rod([0.5, 4.5, 9.4], [0.55, 5.5, 9.9], 0.07, { r1: 0.03, seg: 5, paint: 'metal' });
  k.fin([[0, -2.6], [1.5, 0.2], [1.5, 1.6], [0, 1.5]], 0.3, [0, -2.3, 9.4], -Math.PI, { paint: 'patch', both: false });
  // Its engines, four great bells in armoured housings.
  for (const s of [1, -1]) for (const y of [0.85, -1.15]) engine(k, [s * 1.4, y, 12.4], 0.96);
}

/** The outer face's radius and the inner's, half the width, along an arm from its end to its root: a straight boom, flat
 * outside, with a seat stepped into its inner face where the ball lies, and a short lip past it. */
const ARM = [
  // z, outer, inner, half width
  [-12.2, 5.0, 2.2, 1.05], [-11.6, 5.5, 2.15, 1.25], [-9.6, 5.55, 2.4, 1.38], [-8.8, 5.55, 3.6, 1.45], [-4.4, 5.55, 3.6, 1.45], [-3.2, 5.5, 2.75, 1.45], [-1.6, 5.2, 2.7, 1.35], [-0.2, 4.1, 2.1, 1.15],
];
const armSection = ([z, o, i, w]) => [z, [[-w * 0.7, i], [w * 0.7, i], [w, i + (o - i) * 0.3], [w, o - (o - i) * 0.3], [w * 0.55, o], [-w * 0.55, o], [-w, o - (o - i) * 0.3], [-w, i + (o - i) * 0.3]]];

/** One arm, lying at the top. `dead`: its clamp broken. */
export function arm(k, { dead = false } = {}) {
  const A = loft(k, ARM.map(armSection), { paint: (j) => (j === 0 ? 'dark' : 'patch'), ends: ['dark', 'dark'] });
  // Its armour: heavy strakes outside and down both flanks, a raised keel along the back.
  for (const [j, across] of [[4, 2], [3, 1], [5, 1], [2, 1], [6, 1]]) for (const [z0, z1] of [[-12.1, -11.0], [-10.8, -8.9], [-8.7, -4.5], [-4.3, -2.0], [-1.8, -0.3]]) plating(k, A, j, [z0, z1], { across, salt: j * 5 + 3, long: 3, edge: j === 4 ? 0.04 : 0.08, rise: 0.09 });
  for (const [z0, z1] of [[-10.6, -8.9], [-8.4, -4.6], [-4.2, -2.2]]) panel(k, A, 4, [z0, z1], [0.36, 0.64], { rise: 0.3, paint: 'body' });
  for (const j of [2, 6]) louvres(k, A, j, [-3.9, -2.3], [0.2, 0.8], 5, 0.2);
  for (const s of [1, -1]) for (const [z0, z1, y, x] of [[-11.2, -9.4, 3.6, 1.36], [-4.0, -2.0, 3.55, 1.47]]) for (let at = z0; at < z1; at += 0.42) if (hash(at, s) > 0.45) k.box([0.06, 0.1, 0.17], [s * x, y, at], { paint: 'lamp', both: false, cut: 0 });
  // The end: a narrow armoured chisel, one lit seam down it.
  k.box([1.6, 2.1, 0.16], [0, 3.6, -12.22], { paint: 'soot', both: false, cut: 0.04 });
  k.box([0.12, 1.5, 0.1], [0, 3.6, -12.34], { paint: dead ? 'dark' : 'vein', both: false, cut: 0.02 });
  // A straight armoured backbone along its outside, stepped, and a squared counterweight by the root.
  const back = loft(k, [[-11.3, 0.35, 5.95], [-10.2, 0.6, 6.25], [-8.3, 0.6, 6.25]].map(([z, w, y]) => [z, [[-w, 5.2], [w, 5.2], [w * 0.7, y], [-w * 0.7, y]]]), { paint: (j) => (j === 2 ? 'body' : 'patch') });
  panel(k, back, 2, [-10.1, -8.5], [0.2, 0.8], { rise: 0.08 });
  const heel = loft(k, [[-4.7, 0.55, 5.9], [-3.9, 0.75, 6.6], [-2.2, 0.7, 6.6], [-1.8, 0.45, 5.6]].map(([z, w, y]) => [z, [[-w, 4.9], [w, 4.9], [w * 0.75, y], [-w * 0.75, y]]]), { paint: (j) => (j === 2 ? 'body' : 'patch') });
  panel(k, heel, 2, [-3.7, -2.4], [0.2, 0.8], { rise: 0.08, paint: 'patch' });
  // Inside: the rails that hold the field, two lit lines under heavy ribs.
  for (let i = 1; i < ARM.length - 1; i++) {
    const [z0, , i0, w0] = ARM[i], [z1, , i1, w1] = ARM[i + 1];
    for (const u of [-0.36, 0.36]) quads(k, [[[u * w0 - 0.07, i0 - 0.09, z0], [u * w1 - 0.07, i1 - 0.09, z1], [u * w1 + 0.07, i1 - 0.09, z1], [u * w0 + 0.07, i0 - 0.09, z0]]], dead ? 'dark' : 'vein');
  }
  for (const [z, i, w] of [[-2.4, 2.85, 1.35], [-3.6, 3.15, 1.4], [-9.4, 2.85, 1.3], [-10.5, 2.3, 1.1]]) k.box([w * 1.6, 0.34, 0.34], [0, i - 0.12, z], { paint: 'dark', both: false, cut: 0.08 });
  // The ram that swings it: a sleeve on the arm's inner side, its rod down into the root.
  for (const s of [1, -1]) { k.rod([s * 0.75, 2.45, -3.2], [s * 0.75, 2.05, -1.3], 0.28, { seg: 8, paint: 'patch' }); k.rod([s * 0.75, 2.1, -1.5], [s * 0.75, 1.75, -0.1], 0.15, { seg: 8, paint: 'dark' }); }
  clamp(k, dead);
}

/**
 * The clamp: what the player shoots. A block through the arm, standing out of both flanks as an eight-sided boss with a
 * lit ring in a rust frame, its jaw reaching down to the ball.
 */
function clamp(k, dead) {
  const z = BALL.z, mid = 4.55, lit = dead ? 'soot' : 'vein';
  for (const s of [1, -1]) {
    // A saddle wrapped round the arm, standing a little out of each flank, a long lit slot in it between two straps.
    const side = (dz, x) => [z + dz, [[s * 1.2, 3.65], [s * (x - 0.25), 3.65], [s * x, 4.0], [s * x, 5.15], [s * (x - 0.3), 5.62], [s * 1.2, 5.62]]];
    loft(k, [side(-1.45, 1.55), side(-1.0, 1.9), side(1.0, 1.9), side(1.45, 1.55)], { paint: () => 'accent', ends: ['accent', 'accent'] });
    k.box([0.14, 0.72, 1.75], [s * 1.9, mid, z], { paint: 'soot', both: false, cut: 0 });
    k.box([0.14, 0.34, 1.45], [s * 1.95, mid, z], { paint: lit, both: false, cut: 0.03 });
  }
  // The jaw: a stem down off the inner face and a pad across the ball's skin.
  const skin = BALL.r + 0.04;
  k.box([1.5, 3.75 - skin, 1.5], [0, (3.75 + skin) / 2 + 0.06, z], { paint: 'accent', both: false, nose: [0.85, 1], tail: [0.85, 1], cut: 0.18 });
  k.box([2.1, 0.3, 2.2], [0, skin + 0.2, z], { paint: 'dark', both: false, cut: 0.1 });
  for (const s of [-1, 1]) k.box([0.22, 0.12, 1.6], [s * 0.45, skin + 0.02, z], { paint: lit, both: false, cut: 0 });
  // Seen from ahead: a lamp on its front face.
  k.box([1.0, 0.34, 0.12], [0, skin + 0.62, z - 0.8], { paint: lit, both: false, cut: 0.03 });
  // And on the arm's back, its cap in the same rust, to find it from outside.
  k.box([2.5, 0.22, 2.3], [0, 5.6, z], { paint: 'accent', both: false, nose: [0.82, 1], tail: [0.82, 1], cut: 0.08 });
  k.box([0.26, 0.1, 1.4], [0, 5.74, z], { paint: lit, both: false, cut: 0 });
}
