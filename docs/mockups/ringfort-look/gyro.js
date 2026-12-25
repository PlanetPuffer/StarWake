// The third drawing, the gyroscope: a crescent of a warship holding two heavy gun rings, one inside the other, on great
// bearings. The outer turns about the ship's beam, the inner about an axle across the outer, and the keep hangs in the
// middle. Every ring carries its guns round its rim and fires out along its own plane.
import { about, bent, clutter, DEG, engine, loft, louvres, mirrored, panel, plating, TAU, windows, stood } from './parts.js';
import { barbette } from './guns.js';

export const YOKE = 11.5, RINGS = [{ R: 8.2, n: 16, h: 1.25, t: 0.8, long: 1.35 }, { R: 5.85, n: 12, h: 1.05, t: 0.62, long: 0.85 }];
export const TURRET = 0.86;
const SEAT = 8.0;
export const HOUSES = [1, -1].flatMap((up) => [1, -1].map((s) => {
  const a = Math.PI + (s * SEAT) / YOKE, r = YOKE + 0.85;
  return { s: TURRET, n: [0, up, 0], p: [-Math.sin(a) * r, up * 1.98, -Math.cos(a) * r], ahead: [0, 0, -1] };
}));
export const KEEPGUNS = [1, -1].map((up) => ({ s: 0.62, n: [0, up, 0], p: [0, up * 2.42, 0.9], ahead: [0, 0, -1] }));

export function yoke(k) {
  about(k, Math.PI, () => bent(k, YOKE, () => {
    const cut = (h, o, i = -1.0) => mirrored([[h * 0.45, o], [h, o - 0.8], [h, i + 0.45], [h * 0.62, i]]);
    const END = (92 * DEG) * YOKE;
    const Y = loft(k, [[-END, cut(1.25, 0.9)], [-END + 0.5, cut(1.75, 1.35)], [-END + 3.4, cut(1.75, 1.35)], [-END + 4.2, cut(1.35, 1.05)], [-10.8, cut(1.45, 1.25)], [-9.9, cut(1.98, 2.6)], [-6.1, cut(1.98, 2.7)], [-5.2, cut(2.35, 2.9)], [5.2, cut(2.35, 2.9)], [6.1, cut(1.98, 2.7)], [9.9, cut(1.98, 2.6)], [10.8, cut(1.45, 1.25)], [END - 4.2, cut(1.35, 1.05)], [END - 3.4, cut(1.75, 1.35)], [END - 0.5, cut(1.75, 1.35)], [END, cut(1.25, 0.9)]], { step: 0.6 });
    // 0 and 6 the shoulders, 1 and 5 the decks, 2, 3, 4 inside, 7 the outer flank.
    for (const s of [1, -1]) {
      const z = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
      for (const span of [z(END - 3.3, END - 0.55), z(10.9, END - 4.3), z(6.2, 9.8), z(0.05, 5.1)]) {
        for (const j of [0, 6]) plating(k, Y, j, span, { across: 1, long: 1.4, salt: j + s, rise: 0.1, edge: 0.05 });
        plating(k, Y, 7, span, { across: 2, long: 1.9, salt: 3 + s, rise: 0.1 });
        plating(k, Y, 3, span, { across: 2, long: 1.5, salt: 5 + s, rise: 0.06, paint: 'patch', other: 'dark' });
        for (const j of [1, 5]) plating(k, Y, j, span, { across: 2, long: 1.5, salt: j * 2 + s, rise: 0.06, paint: 'patch', other: 'body' });
      }
      for (const j of [0, 6]) for (const d of [0, 0.34]) panel(k, Y, j, z(9.0 + d, 9.18 + d), [0.06, 0.94], { rise: 0.17, paint: 'accent' });
      for (const j of [1, 5]) clutter(k, Y, j, z(10.9, END - 4.4), [0.15, 0.85], 7, j + s, 0.7);
      windows(k, Y, 7, 0.5, z(11.0, END - 4.5), { gap: 0.32, on: 0.6, off: 0.12, salt: s });
      windows(k, Y, 7, 0.5, z(6.4, 8.9), { gap: 0.32, on: 0.55, off: 0.12, salt: s + 2 });
      louvres(k, Y, 7, z(END - 3.0, END - 1.0), [0.25, 0.75], 8, 0.2);
    }
  }));
  for (const { p, n, ahead, s } of HOUSES) stood(k, p, n, ahead, s, () => barbette(k));
  // The bearings the outer ring turns in: a stepped boss through each horn.
  for (const s of [1, -1]) for (const [x0, x1, r, paint] of [[9.9, 10.5, 1.15, 'dark'], [12.8, 13.05, 1.15, 'patch'], [13.05, 13.2, 0.8, 'dark'], [9.3, 10.2, 0.8, 'metal']]) k.rod([s * x0, 0, 0], [s * x1, 0, 0], r, { seg: 16, paint });
  for (const s of [1, -1]) {
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; k.box([0.16, 0.2, 0.2], [s * 13.08, Math.sin(a) * 0.96, Math.cos(a) * 0.96], { paint: 'metal', both: false, cut: 0.03 }); }
    const shell = (z, w, h) => [z, [[-w, h * 0.6], [-w * 0.6, h], [w * 0.6, h], [w, h * 0.6], [w, -h * 0.6], [w * 0.6, -h], [-w * 0.6, -h], [-w, -h * 0.6]].map(([x, y]) => [s * 11.65 + x, y])];
    const J = loft(k, [shell(-4.3, 0.3, 0.7), shell(-1.9, 1.15, 2.1), shell(1.6, 1.15, 2.1), shell(2.6, 0.95, 1.6)], { paint: () => 'patch' });
    for (let j = 0; j < 8; j++) { plating(k, J, j, [-4.1, -2.0], { across: 1, long: 1.2, salt: j + s + 4, rise: 0.09, edge: 0.07 }); plating(k, J, j, [-1.74, 1.54], { across: 1, long: 1.1, salt: j + s, rise: 0.1 }); }
  }
  // The hull behind: engines in their block, the bridge over it, a keel under.
  const eight = (w, t, b) => { const r = [[0.62 * w, t], [w, 0.4 * t], [w, -0.4 * b], [0.55 * w, -b]]; return [...r, ...r.toReversed().map(([x, y]) => [-x, y])]; };
  const H = loft(k, [[11.2, eight(4.4, 2.7, 2.7)], [13.6, eight(4.9, 3.0, 3.0)], [16.4, eight(4.5, 2.8, 2.8)], [18.2, eight(3.8, 2.4, 2.4)]]);
  for (const [j, across] of [[7, 4], [0, 2], [6, 2], [1, 2], [5, 2], [2, 2], [4, 2], [3, 4]]) for (const z of [[11.6, 13.5], [13.7, 16.3], [16.5, 18.1]]) plating(k, H, j, z, { across, salt: j * 5, long: 1.4, edge: 0.03 });
  for (const j of [1, 5]) louvres(k, H, j, [13.9, 16.1], [0.2, 0.8], 9, 0.2);
  const step = (rows, up = 1) => loft(k, rows.map(([z, w, y0, y1]) => [z, [[-w, up * y0], [w, up * y0], [w * 0.74, up * y1], [-w * 0.74, up * y1]]]), { paint: (j) => (j === 2 ? 'body' : 'patch') });
  const C = step([[11.6, 1.5, 2.2, 3.2], [12.4, 2.3, 2.6, 4.1], [15.6, 2.2, 2.6, 4.1], [17.0, 1.5, 2.4, 3.3]]);
  for (const j of [1, 3]) { plating(k, C, j, [12.5, 15.5], { across: 1, long: 1.0, salt: j, rise: 0.06 }); windows(k, C, j, 0.68, [12.6, 15.3], { gap: 0.32, on: 0.65, off: 0.09, tall: 0.11 }); }
  const B = step([[12.5, 0.9, 4.0, 4.5], [13.0, 1.55, 4.0, 5.2], [14.7, 1.4, 4.0, 5.2], [15.4, 0.9, 4.0, 4.6]]);
  for (const j of [1, 3]) windows(k, B, j, 0.6, [13.1, 14.5], { gap: 0.23, on: 0.85, off: 0.03, tall: 0.12, wide: 0.14 });
  for (let x = -0.85; x < 0.9; x += 0.24) k.box([0.15, 0.14, 0.06], [x, 4.85, 12.72], { paint: 'lamp', both: false, cut: 0 });
  k.rod([0.5, 5.1, 14.6], [0.55, 7.6, 15.0], 0.09, { r1: 0.03, seg: 6, paint: 'metal' });
  k.rod([-0.5, 5.1, 14.6], [-0.5, 6.6, 14.8], 0.07, { r1: 0.03, seg: 6, paint: 'metal' });
  k.box([1.1, 0.06, 0.08], [0.53, 6.7, 14.86], { paint: 'metal', both: false, cut: 0 });
  const K = step([[11.8, 1.2, 2.4, 3.2], [12.8, 1.9, 2.6, 3.9], [15.4, 1.7, 2.6, 3.7], [16.8, 1.1, 2.4, 3.0]], -1);
  for (const j of [1, 3]) louvres(k, K, j, [13.0, 15.2], [0.2, 0.8], 8);
  for (const s of [1, -1]) for (const y of [1.05, -1.05]) engine(k, [s * 1.9, y, 19.3], 0.95);
}

/** Gun ring `i`, lying flat about +y: plated sectors, a gun in its hood at the middle of each, and the bearings on it. */
export function ring(k, i) {
  const { R, n, h, t, long } = RINGS[i], L = (TAU * R) / n, body = (H, o = t) => mirrored([[H * 0.5, o], [H, o - 0.5], [H, -t + 0.3], [H * 0.68, -t]]);
  for (let m = 0; m < n; m++) about(k, -(m * TAU) / n, () => {
    const cross = m === 0 || m === n / 2, onAxle = i ? cross : m === n / 4 || m === (3 * n) / 4; // the outer hangs in the horns, the inner in the outer
    bent(k, R, () => {
      const S = loft(k, [[-L / 2 + 0.05, body(h * 0.94, t * 0.92)], [-L / 2 + 0.2, body(h)], [L / 2 - 0.2, body(h)], [L / 2 - 0.05, body(h * 0.94, t * 0.92)]], { step: 0.4, ends: ['soot', 'soot'] });
      for (const s of [1, -1]) {
        const z = (a, b) => (s > 0 ? [a, b] : [-b, -a]), end = L / 2 - 0.24;
        for (const j of [0, 6]) panel(k, S, j, z(0.62, end), [0.05, 0.95], { rise: 0.09, paint: (m + (s > 0)) % 3 ? 'body' : 'patch' });
        panel(k, S, 7, z(0.66, end), [0.08, 0.92], { rise: 0.08, paint: 'patch' });
        for (const j of [1, 5]) { panel(k, S, j, z(0.03, end * 0.55), [0.1, 0.9], { rise: 0.06, paint: m % 2 ? 'body' : 'patch' }); panel(k, S, j, z(end * 0.6, end), [0.1, 0.9], { rise: 0.09, paint: 'body' }); }
        panel(k, S, 3, z(0.05, end), [0.1, 0.9], { rise: 0.06, paint: m % 2 ? 'patch' : 'dark' });
        for (const j of [1, 5]) if (hash2(m, j) > 0.55) clutter(k, S, j, z(0.2, end), [0.2, 0.8], 2, m + j, 0.55);
      }
      loft(k, [[-L / 2 - 0.02, body(h * 0.8, t * 0.72)], [-L / 2 + 0.07, body(h * 0.8, t * 0.72)]], { paint: () => 'soot', ends: [null, null] });
      if (onAxle) {
        k.box([1.9, 0.5, 1.6], [0, t + 0.05, 0], { paint: 'patch', both: false, cut: 0.1 });
        k.rod([0, t - 0.2, 0], [0, t + 0.75, 0], 0.72, { seg: 14, paint: 'dark' });
        return;
      }
      // The gun: a hood across the rim, open at its front, two barrels standing out of it and a lit slot either side.
      const wide = i ? 0.42 : 0.5;
      for (const s of [1, -1]) k.box([h * 1.12, 0.62, 0.24], [0, t + 0.2, s * (wide + 0.02)], { paint: 'body', both: false, cut: 0.06, nose: [1, 1] });
      k.box([h * 1.0, 0.3, wide * 1.8], [0, t + 0.02, 0], { paint: 'soot', both: false, cut: 0.02 });
      for (const x of [-h * 0.24, h * 0.24]) { // twin barrels, side by side across the rim: sleeve, barrel, muzzle
        k.rod([x, t - 0.1, 0], [x, t + long * 0.48, 0], 0.2, { r1: 0.17, seg: 10, paint: 'dark' });
        k.rod([x, t + long * 0.48, 0], [x, t + long * 0.85, 0], 0.115, { seg: 8, paint: 'metal' });
        k.rod([x, t + long * 0.8, 0], [x, t + long, 0], 0.17, { seg: 10, paint: 'dark' });
        k.rod([x, t + long, 0], [x, t + long + 0.01, 0], 0.11, { seg: 8, paint: 'vein' });
      }
      for (const s of [1, -1]) k.box([0.12, 0.06, wide * 1.3], [s * h * 0.36, t + 0.2, 0], { paint: 'vein', both: false, cut: 0 });
    });
    if (cross && !i) for (const [r0, r1, r, paint] of [[6.95, 7.6, 0.95, 'patch'], [6.5, 7.0, 0.6, 'metal']]) k.rod([0, 0, -r0], [0, 0, -r1], r, { seg: 14, paint }); // the inner ring's bearings
  });
  if (i) for (const s of [1, -1]) for (const [x0, x1, r, paint] of [[2.4, 5.35, 0.5, 'dark'], [4.6, 5.3, 0.8, 'patch'], [2.6, 3.4, 0.85, 'patch']]) k.rod([s * x0, 0, 0], [s * x1, 0, 0], r, { seg: 14, paint }); // the keep's axle
}
const hash2 = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/** The keep: an armoured wedge, its brow over a shuttered furnace, a gun house above and below. */
export function keep(k) {
  const o = (w, t, b) => { const r = [[0.6 * w, t], [w, 0.3 * t], [w, -0.3 * b], [0.6 * w, -b]]; return [...r, ...r.toReversed().map(([x, y]) => [-x, y])]; };
  const H = loft(k, [[-4.2, o(1.5, 0.95, 0.95)], [-3.7, o(2.0, 1.35, 1.35)], [-1.2, o(2.75, 2.4, 2.4)], [2.2, o(2.8, 2.45, 2.45)], [3.6, o(2.3, 1.9, 1.9)], [4.2, o(1.6, 1.3, 1.3)]], { ends: ['soot', 'dark'] });
  for (const [j, across] of [[7, 2], [0, 1], [6, 1], [1, 1], [5, 1], [2, 1], [4, 1], [3, 2]]) for (const z of [[-3.6, -1.3], [-1.1, 2.1], [2.3, 3.5]]) plating(k, H, j, z, { across, long: 1.2, salt: j * 3, rise: 0.09, edge: 0.05 });
  k.box([1.7, 0.16, 0.1], [0, 0, -4.24], { paint: 'vein', both: false, cut: 0 }); // one slit under a heavy brow
  for (const s of [1, -1]) for (const [y, z, w] of [[0.3, -4.42, 2.5], [0.66, -4.3, 2.2]]) k.box([w, 0.3, 0.6], [0, s * y, z], { paint: s > 0 ? 'patch' : 'dark', both: false, cut: 0.06 });
  for (const j of [1, 5]) windows(k, H, j, 0.5, [-0.9, 1.9], { gap: 0.3, on: 0.7, off: 0.12 });
  for (const j of [0, 6]) for (const d of [0, 0.3]) panel(k, H, j, [1.3 + d, 1.45 + d], [0.08, 0.92], { rise: 0.15, paint: 'accent' });
  for (const { p, n, ahead, s } of KEEPGUNS) stood(k, p, n, ahead, s, () => barbette(k));
  for (const s of [1, -1]) k.bell([s * 0.75, 0, 4.7], 0.6, 0.6, { seg: 16, both: false, still: true, long: 0.8, petals: 'dark' });
}
