// The second drawing, the siege ring: a long warship with a ring of six great segments locked round its waist. Each
// segment is a gun platform with engines of its own; unlocked, they fly out and close their ring round somebody else.
import { clutter, DEG, engine, loft, louvres, mirrored, panel, plating, wheel, windows, stood } from './parts.js';
import { barbette } from './guns.js';

export const RING = 8.3, TURRET = 0.86, SMALL = 0.48;
/** The hull's two houses (above and below its bow), and a segment's: the great one on its face, two small on its rim (its own frame: the ship's, the segment at the top). */
export const HOUSES = [1, -1].map((up) => ({ s: 0.78, n: [0, up, 0], p: [0, up * 1.86, -8.0], ahead: [0, 0, -1] }));
const HALF = (RING * 30 * DEG) - 0.1;
const at = ([x, y, z]) => { const a = z / RING, r = RING + y; return [-Math.sin(a) * r, Math.cos(a) * r, x]; };
export const SEATS = [
  { s: TURRET, n: [0, 0, -1], p: at([-1.95, -0.05, 0]), ahead: [0, 1, 0] },
  ...[1, -1].map((s) => { const a = (s * 3.25) / RING; return { s: SMALL, n: [-Math.sin(a), Math.cos(a), 0], p: at([0, 1.12, s * 3.25]), ahead: [0, 0, -1] }; }),
];

const eight = (w, t, b, deck = 0.5, keel = 0.45) => { const r = [[deck * w, t], [w, 0.3 * t], [w, -0.34 * b], [keel * w, -b]]; return [...r, ...r.toReversed().map(([x, y]) => [-x, y])]; };
export function hull(k) {
  const H = loft(k, [[-15.2, eight(0.14, 0.7, 1.3, 0.9, 0.9)], [-13.4, eight(0.8, 1.15, 1.5)], [-9.6, eight(1.9, 1.75, 1.75)], [-6.4, eight(2.1, 1.85, 1.85)], [-5.6, eight(2.55, 2.25, 2.25)], [3.6, eight(2.7, 2.35, 2.35)], [4.4, eight(3.25, 2.8, 2.8)], [9.6, eight(3.1, 2.65, 2.65)], [11.4, eight(2.5, 2.2, 2.2)]].map(([z, o]) => [z, o]));
  for (const [j, across] of [[7, 2], [0, 2], [6, 2], [1, 1], [5, 1], [2, 2], [4, 2], [3, 2]]) for (const z of [[-14.9, -13.5], [-13.3, -9.7], [-9.5, -6.5], [-5.5, -1.7], [1.7, 3.5], [4.5, 9.5], [9.7, 11.3]]) plating(k, H, j, z, { across, salt: j * 7, long: 1.7, edge: 0.05 });
  // Its bow: slabs of armour laid over each flank, stepped back like scales, and two lit chart ports.
  for (const s of [1, -1]) for (const [z0, z1, x] of [[-13.4, -10.6, 1.95], [-10.9, -8.0, 2.45], [-8.3, -5.2, 2.95]]) {
    const slab = (z, x1, h) => [z, [[s * (x1 - 0.8), -h - 0.2], [s * x1, -h * 0.6], [s * x1, h * 0.3], [s * (x1 - 0.8), h]].map(([a, b]) => [a, b - 0.05])];
    const S = loft(k, [slab(z0, x - 0.95, 0.5), slab(z0 + 0.7, x - 0.35, 0.9), slab(z1, x, 1.05)], { paint: () => 'patch', ends: ['patch', 'dark'] });
    for (const j of [0, 1, 2]) panel(k, S, j, [z0 + 0.78, z1 - 0.1], [0.06, 0.94], { rise: 0.07 });
    if (z0 > -9) for (const d of [0, 0.34]) panel(k, S, 1, [z1 - 1.0 + d, z1 - 0.82 + d], [0.06, 0.94], { rise: 0.12, paint: 'accent' });
  }
  for (const { p, n, ahead, s } of HOUSES) stood(k, p, n, ahead, s, () => barbette(k));
  // A raised spine from each house back to the collar, its flanks lit; and a chase gun let into each cheek of the bow.
  for (const up of [1, -1]) {
    const R = loft(k, [[-6.5, 0.7, 2.0], [-6.0, 1.05, 2.75], [-2.3, 1.1, 2.9], [-1.7, 0.9, 2.5]].map(([z, w, y]) => [z, [[-w, up * 1.6], [w, up * 1.6], [w * 0.7, up * y], [-w * 0.7, up * y]]]), { paint: () => 'patch' });
    plating(k, R, 2, [-5.9, -2.4], { across: 2, long: 0.9, salt: up + 4, rise: 0.07 });
    for (const j of [1, 3]) windows(k, R, j, 0.62, [-5.7, -2.6], { gap: 0.32, on: 0.65, off: 0.02 });
  }
  for (const s of [1, -1]) {
    const nest = (z, w, h) => [z, [[s * 0.4, 0.75 - h], [s * w, 0.75 - h * 0.6], [s * w, 0.75 + h * 0.5], [s * 0.4, 0.75 + h]]];
    const N = loft(k, [nest(-12.9, 1.45, 0.34), nest(-12.2, 1.75, 0.5), nest(-9.9, 2.0, 0.55)], { paint: () => 'patch', ends: ['soot', 'dark'] });
    panel(k, N, 1, [-12.1, -10.0], [0.08, 0.92], { rise: 0.07 });
    k.rod([s * 1.12, 0.75, -12.6], [s * 1.12, 0.75, -13.6], 0.22, { r1: 0.19, seg: 10, paint: 'dark' });
    k.rod([s * 1.12, 0.75, -13.6], [s * 1.12, 0.75, -15.2], 0.13, { r1: 0.11, seg: 8, paint: 'metal' });
    k.rod([s * 1.12, 0.75, -15.0], [s * 1.12, 0.75, -15.35], 0.18, { seg: 8, paint: 'dark' });
  }
  // The collar the arms stand on: a heavy band round the waist, dark gear in its groove.
  for (const [z0, z1, w, paint] of [[-1.6, -0.95, 3.05, 'patch'], [-0.95, 0.95, 2.8, 'dark'], [0.95, 1.6, 3.05, 'patch']]) { const C = loft(k, [[z0, eight(w, w * 0.92, w * 0.92, 0.5, 0.5)], [z1, eight(w, w * 0.92, w * 0.92, 0.5, 0.5)]], { paint: () => paint }); if (paint === 'patch') for (let j = 0; j < 8; j++) panel(k, C, j, [z0 + 0.06, z1 - 0.06], [0.05, 0.95], { rise: 0.07 }); }
  for (let i = 0; i < 6; i++) arm(k, i * 60 * DEG + 30 * DEG);
  // The citadel aft: stepped and raked, its bridge, its masts; the keel's own answer under it.
  const step = (rows, up = 1) => loft(k, rows.map(([z, w, y0, y1]) => [z, [[-w, up * y0], [w, up * y0], [w * 0.7, up * y1], [-w * 0.7, up * y1]]]), { paint: (j) => (j === 2 ? 'body' : 'patch') });
  const C = step([[4.7, 1.0, 2.5, 3.0], [5.4, 1.75, 2.5, 3.85], [9.4, 1.7, 2.3, 3.85], [10.4, 1.2, 2.2, 3.2]]);
  for (const j of [1, 3]) { plating(k, C, j, [5.5, 9.3], { across: 1, long: 1.1, salt: j, rise: 0.06 }); windows(k, C, j, 0.7, [5.7, 9.1], { gap: 0.36, on: 0.6, off: 0.09, tall: 0.11 }); }
  const B = step([[5.9, 0.75, 3.7, 4.2], [6.4, 1.25, 3.7, 4.9], [8.3, 1.15, 3.7, 4.9], [8.9, 0.8, 3.7, 4.3]]);
  for (const j of [1, 3]) windows(k, B, j, 0.6, [6.6, 8.1], { gap: 0.24, on: 0.85, off: 0.03, tall: 0.12, wide: 0.14 });
  for (let x = -0.65; x < 0.7; x += 0.22) k.box([0.14, 0.14, 0.06], [x, 4.55, 6.14], { paint: 'lamp', both: false, cut: 0 });
  k.rod([0.4, 4.8, 7.9], [0.45, 7.1, 8.3], 0.08, { r1: 0.03, seg: 6, paint: 'metal' });
  k.rod([-0.4, 4.8, 8.0], [-0.4, 6.2, 8.2], 0.06, { r1: 0.03, seg: 6, paint: 'metal' });
  k.box([1.0, 0.06, 0.08], [0.43, 6.2, 8.14], { paint: 'metal', both: false, cut: 0 });
  const K = step([[4.9, 0.9, 2.4, 2.9], [5.8, 1.4, 2.4, 3.7], [8.9, 1.2, 2.2, 3.4], [10.2, 0.7, 2.1, 2.8]], -1);
  for (const j of [1, 3]) louvres(k, K, j, [6.0, 8.6], [0.2, 0.8], 9);
  for (const j of [1, 5]) { louvres(k, H, j, [6.4, 8.8], [0.2, 0.8], 9, 0.18); windows(k, H, j, 0.5, [2.0, 3.3], { gap: 0.3, on: 0.7, off: 0.1 }); }
  for (const s of [1, -1]) for (const y of [0.98, -1.12]) engine(k, [s * 1.18, y, 12.5], 0.86);
}

/** An arm out to a seam of the ring, `a` round from the top: two cheeks with rams between, and the clamp that takes two segments' ends. */
function arm(k, a) {
  const c = Math.cos(a), s = Math.sin(a);
  k.turned(([x, y, z]) => [x * c - z * s, x * s + z * c, y], () => { // local z out along the arm, x across it, y aft
    for (const m of [1, -1]) {
      const cheek = (z, y0, y1, x0 = 0.42, x1 = 0.72) => [z, [[m * x0, y0], [m * x1, y0 + 0.2], [m * x1, y1 - 0.2], [m * x0, y1]]];
      const A = loft(k, [cheek(2.3, -1.3, 1.3), cheek(3.4, -1.05, 1.05), cheek(5.4, -0.7, 0.7), cheek(6.3, -0.95, 0.95)], { paint: () => 'patch' });
      panel(k, A, 1, [2.95, 5.2], [0.1, 0.9], { rise: 0.08 });
      k.rod([0, m * 0.45, 2.6], [0, m * 0.35, 4.9], 0.24, { seg: 8, paint: 'dark' });
      k.rod([0, m * 0.35, 4.9], [0, m * 0.3, 6.4], 0.13, { seg: 8, paint: 'metal' });
    }
    k.box([1.9, 3.7, 0.55], [0, 0, 6.5], { paint: 'patch', both: false, cut: 0.12 });
    k.box([1.5, 1.6, 0.2], [0, 0, 6.82], { paint: 'dark', both: false, cut: 0.03 });
    for (const m of [1, -1]) { // the jaws, over both faces of the ring
      k.box([1.7, 0.42, 1.9], [0, m * 2.08, 7.3], { paint: 'body', both: false, cut: 0.12, tail: [0.75, 0.8] });
      for (const x of [-0.62, 0.62]) k.box([0.2, 0.5, 1.6], [x, m * 2.1, 7.25], { paint: 'dark', both: false, cut: 0.03 });
      k.box([0.6, 0.06, 0.16], [0, m * 2.32, 7.4], { paint: 'lamp', both: false, cut: 0 });
    }
  });
}

/** One segment, at the top of the ring: a curved monitor, thick at its middle, its ends drawn in to a tongue that fits its neighbour. */
export function segment(k) {
  wheel(k, RING, () => {
    const cut = (h, o, i) => mirrored([[h * 0.52, o], [h, o - 0.7], [h, i + 0.55], [h * 0.6, i]]);
    const S = loft(k, [[-HALF, cut(1.3, 0.85, -0.95)], [-HALF + 0.25, cut(1.5, 1.05, -1.15)], [-2.4, cut(1.55, 1.1, -1.2)], [-2.0, cut(1.95, 1.6, -1.65)], [2.0, cut(1.95, 1.6, -1.65)], [2.4, cut(1.55, 1.1, -1.2)], [HALF - 0.25, cut(1.5, 1.05, -1.15)], [HALF, cut(1.3, 0.85, -0.95)]], { step: 0.5 });
    // Faces: 7 the rim, 0 and 6 its shoulders (aft, fore), 1 aft, 5 fore, 2 and 4 the inner slopes, 3 inside.
    for (const [j, across] of [[0, 1], [6, 1], [7, 2], [2, 1], [4, 1]]) for (const z of [[-HALF + 0.3, -2.45], [-1.95, 1.95], [2.45, HALF - 0.3]]) plating(k, S, j, z, { across, long: 1.25, salt: j * 3, rise: 0.09, edge: 0.05 });
    for (const j of [1, 5]) for (const z of [[-HALF + 0.3, -2.45], [2.45, HALF - 0.3]]) plating(k, S, j, z, { across: 2, long: 1.1, salt: j, rise: 0.08 });
    plating(k, S, 5, [-1.95, 1.95], { across: 3, long: 1.0, salt: 4, rise: 0.05, paint: 'patch', other: 'dark' });
    for (const s of [1, -1]) {
      const z = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
      for (const d of [0, 0.32]) panel(k, S, 6, z(2.55 + d, 2.72 + d), [0.08, 0.92], { rise: 0.15, paint: 'accent' });
      plating(k, S, 3, z(0.1, 1.95), { across: 3, long: 0.9, salt: 6 + s, rise: 0.08, paint: 'patch' });
      plating(k, S, 3, z(2.5, HALF - 0.3), { across: 2, long: 0.9, salt: 8 + s, rise: 0.08, paint: 'patch' });
      for (const y of [-0.62, 0.62]) k.rod([y, -1.78, s * 0.2], [y, -1.78, s * 1.8], 0.1, { seg: 6, paint: 'dark' });
      windows(k, S, 4, 0.5, z(2.5, 3.6), { gap: 0.26, on: 0.7, off: 0.11 });
      clutter(k, S, 1, z(0.3, 1.9), [0.1, 0.9], 6, s + 3, 0.8);
      // The tongue at its end: a dark block with two bright pins.
      k.box([1.5, 1.1, 0.35], [0, 0, s * (HALF + 0.02)], { paint: 'dark', both: false, cut: 0.05 });
      for (const x of [-0.95, 0.95]) k.rod([x, 0, s * (HALF - 0.1)], [x, 0, s * (HALF + 0.12)], 0.2, { seg: 8, paint: 'metal' });
    }
    // A low armoured spine along its rim, between its two small guns.
    const R = loft(k, [[-1.9, mirrored([[0.35, 1.7], [0.6, 1.5]])], [-1.4, mirrored([[0.4, 2.25], [0.75, 1.5]])], [1.4, mirrored([[0.4, 2.25], [0.75, 1.5]])], [1.9, mirrored([[0.35, 1.7], [0.6, 1.5]])]], { step: 0.5 });
    panel(k, R, 3, [-1.35, 1.35], [0.12, 0.88], { rise: 0.06 });
    for (const j of [0, 2]) windows(k, R, j, 0.5, [-1.2, 1.1], { gap: 0.24, on: 0.75, off: 0.02 });
  });
  for (const { p, n, ahead, s } of SEATS) stood(k, p, n, ahead, s, () => barbette(k));
  // Its engines, on the face away from the guns.
  for (const s of [1, -1]) { const [x, y, z] = at([2.6, -0.1, s * 1.15]); engine(k, [x, y, z], 0.66); }
}
