// The first drawing, the star fort: a keep standing through two flat armoured rings, one inside the other, that turn
// against each other. The outer ring stands out in three pointed bastions, each a battery of six gun houses of one kind;
// between them its wall is pierced by a gate, and the inner ring's walls have gates of their own.
import { about, bent, clutter, DEG, engine, loft, louvres, mirrored, panel, plating, stood, TAU, upright, windows } from './parts.js';
import { barbette } from './guns.js';

export const OUT = 9.6, IN = 4.9;
const THIRD = (OUT * TAU) / 3, INTHIRD = (IN * TAU) / 3;
/** A battery's six houses in a bastion's own frame (up, out, along), above and below: two behind, one in the point. */
const SEATS = [[1.72, 0.4, 2.6], [1.72, 0.4, -2.6], [1.72, 2.65, 0]];
export const TURRET = 0.72, SMALL = 0.5;
const place = (R, [x, y, z], turn) => { const a = z / R + turn, r = R + y; return [-Math.sin(a) * r, x, -Math.cos(a) * r]; };
/** Where the outer ring's houses stand: `p`, `n` up, `ahead` at rest, and which battery. */
export const HOUSES = [0, 1, 2].flatMap((b) => [1, -1].flatMap((up) => SEATS.map(([x, y, z]) => {
  const turn = (b * TAU) / 3, a = z / OUT + turn;
  return { battery: b, s: TURRET, n: [0, up, 0], p: place(OUT, [x * up, y, z], turn), ahead: [-Math.sin(a), 0, -Math.cos(a)] };
})));
export const INNER = [0, 1, 2].flatMap((b) => [1, -1].map((up) => { const a = (b * TAU) / 3; return { s: SMALL, n: [0, up, 0], p: place(IN, [2.62 * up, -0.02, 0], a), ahead: [-Math.sin(a), 0, -Math.cos(a)] }; }));

/** Faces of a ring's wall: 0 the upper glacis, 1 the upper deck, 3 the inside, 5 the lower deck, 6 the lower glacis, 7 the rim. */
const wall = (h, o, i = -1.25, slope = 1.0) => mirrored([[h * 0.42, o], [h, o - slope], [h, i + 0.35], [h * 0.75, i]]);

export function outer(k) {
  for (let b = 0; b < 3; b++) about(k, (b * TAU) / 3, () => bent(k, OUT, () => {
    // The bastion: its shoulders stand out square from the wall and its two faces meet in a point.
    const B = loft(k, [[-4.85, wall(1.25, 0.95)], [-4.6, wall(1.72, 1.7)], [-0.3, wall(1.72, 4.9)], [0.3, wall(1.72, 4.9)], [4.6, wall(1.72, 1.7)], [4.85, wall(1.25, 0.95)]], { step: 0.5, ends: [null, null] });
    for (const j of [0, 6]) for (const [z0, z1] of [[-4.5, -0.4], [0.4, 4.5]]) plating(k, B, j, [z0, z1], { across: 1, long: 1.35, salt: j + b * 9, rise: 0.11, edge: 0.05 });
    for (const j of [0, 6]) { panel(k, B, j, [-0.32, 0.32], [0.04, 0.96], { rise: 0.18, paint: 'patch' }); for (const z of [-4.1, 3.62]) for (const d of [0, 0.32]) panel(k, B, j, [z + d, z + d + 0.17], [0.1, 0.9], { rise: 0.15, paint: 'accent' }); }
    for (const j of [1, 5]) { plating(k, B, j, [-4.5, 4.5], { across: 3, long: 1.5, salt: j * 3 + b, rise: 0.05, paint: 'patch', other: 'dark' }); clutter(k, B, j, [-4.3, 4.3], [0.05, 0.95], 22, j + b * 5, 0.8); }
    for (const j of [2, 4]) plating(k, B, j, [-4.5, 4.5], { across: 1, long: 1.2, salt: j, rise: 0.05, paint: 'patch' });
    // Its rim: guns in ports, three a face, under one hood.
    for (const s of [1, -1]) {
      const z = (a, c) => (s > 0 ? [a, c] : [-c, -a]);
      panel(k, B, 7, z(0.55, 4.45), [0.1, 0.9], { rise: 0.1, paint: 'patch' });
      for (const at of [1.15, 2.35, 3.55]) {
        panel(k, B, 7, z(at - 0.36, at + 0.36), [0.24, 0.76], { rise: 0.13, paint: 'soot' });
        for (const x of [-0.72, 0.72]) panel(k, B, 7, z(at - 0.48, at + 0.48), x > 0 ? [0.78, 0.9] : [0.1, 0.22], { rise: 0.3, paint: 'body' });
        const out = B.at(7, 0.5, s * at, 0), n = [0, 0.8, s * 0.6];
        const along = (d) => [0, out[1] + d * n[1], s * at + d * n[2]];
        k.rod(along(-0.3), along(0.5), 0.24, { r1: 0.2, seg: 10, paint: 'patch' });
        k.rod(along(0.5), along(1.45), 0.13, { r1: 0.11, seg: 8, paint: 'metal' });
        k.rod(along(1.35), along(1.62), 0.17, { seg: 8, paint: 'dark' });
      }
      panel(k, B, 7, z(0.05, 0.5), [0.02, 0.98], { rise: 0.24, paint: 'body' });
    }
    // The seats of its battery, sunk in the deck, a blast shield low between them.
    for (const up of [1, -1]) for (const [x, y, z] of SEATS) stood(k, [x * up, y, z], [up, 0, 0], [0, 1, 0], TURRET, () => barbette(k));
    // The walls either side, up to the gate's posts.
    for (const s of [1, -1]) {
      const ends = s > 0 ? [4.85, 7.9] : [-7.9, -4.85], W = loft(k, [[ends[0], wall(1.2, 0.95)], [ends[1], wall(1.2, 0.95)]], { step: 0.5 });
      for (const j of [0, 6]) plating(k, W, j, ends, { across: 1, long: 1.0, salt: j + s, rise: 0.09 });
      plating(k, W, 7, ends, { across: 1, long: 1.1, salt: s, rise: 0.09 });
      for (const j of [1, 5]) { louvres(k, W, j, s > 0 ? [5.2, 7.2] : [-7.2, -5.2], [0.25, 0.75], 7); }
      windows(k, W, 7, 0.5, [ends[0] + 0.25, ends[1] - 0.3], { gap: 0.3, on: 0.55, salt: b * 3 + s, off: 0.1 });
      const post = s > 0 ? [7.9, 8.7] : [-8.7, -7.9], P = loft(k, [[post[0], wall(1.62, 1.35, -1.4)], [post[1], wall(1.5, 1.2, -1.4)]], { step: 0.5, ends: ['dark', 'dark'], paint: () => 'patch' });
      for (const j of [0, 1, 5, 6, 7]) panel(k, P, j, [post[0] + 0.08, post[1] - 0.08], [0.08, 0.92], { rise: 0.1, paint: 'body' });
      k.box([1.5, 1.3, 0.1], [0, -0.1, s * 8.74], { paint: 'soot', both: false, cut: 0 });
      k.box([0.9, 0.1, 0.06], [0, 0.72, s * 8.81], { paint: 'lamp', both: false, cut: 0 });
    }
    // The gate: rails over and under it, stepped, with the ring's race showing between.
    for (const s of [1, -1]) for (const x of [-1.0, 1.0]) {
      const R = loft(k, [[s > 0 ? 8.65 : -THIRD / 2, mirrored([[0.24, 0.05], [0.24, -0.75]]).map(([a, c]) => [a + x, c])], [s > 0 ? THIRD / 2 : -8.65, mirrored([[0.24, 0.05], [0.24, -0.75]]).map(([a, c]) => [a + x, c])]], { step: 0.5, paint: () => 'dark', ends: [null, null] });
      for (const j of [0, 1, 2, 3]) panel(k, R, j, s > 0 ? [8.8, 9.6] : [-9.6, -8.8], [0.15, 0.85], { rise: 0.05, paint: 'patch' });
    }
  }));
  // The race its inner face runs on: a toothed rail all the way round.
  bent(k, OUT, () => { for (const x of [-0.55, 0.55]) loft(k, [[-THIRD * 1.5, mirrored([[0.11, -1.2], [0.11, -1.5]]).map(([a, c]) => [a + x, c])], [THIRD * 1.5, mirrored([[0.11, -1.2], [0.11, -1.5]]).map(([a, c]) => [a + x, c])]], { step: 0.45, paint: () => 'metal', ends: [null, null] }); });
}

/** The inner ring's walls and gate rails, bare of guns. */
export function innerWalls(k) {
  const ring = (h, o) => mirrored([[h * 0.5, o], [h, o - 0.75], [h, -0.5], [h * 0.72, -0.82]]);
  for (let b = 0; b < 3; b++) about(k, (b * TAU) / 3, () => {
    bent(k, IN, () => {
      const W = loft(k, [[-3.75, ring(1.7, 0.6)], [-3.45, ring(2.05, 0.8)], [-1.5, ring(2.05, 0.8)], [-1.25, ring(2.55, 1.05)], [1.25, ring(2.55, 1.05)], [1.5, ring(2.05, 0.8)], [3.45, ring(2.05, 0.8)], [3.75, ring(1.7, 0.6)]], { step: 0.35 });
      for (const j of [0, 6]) for (const z of [[-3.4, -1.55], [-1.2, 1.2], [1.55, 3.4]]) plating(k, W, j, z, { across: 2, long: 1.1, salt: j + b, rise: 0.08 });
      for (const z of [[-3.4, -1.55], [1.55, 3.4]]) { plating(k, W, 7, z, { across: 2, long: 1.3, salt: b, rise: 0.07 }); windows(k, W, 7, 0.5, [z[0] + 0.2, z[1] - 0.3], { gap: 0.28, on: 0.6, salt: b, off: 0.09 }); }
      louvres(k, W, 7, [-0.9, 0.9], [0.2, 0.8], 8);
      for (const j of [1, 5]) for (const z of [[-3.4, -1.55], [1.55, 3.4]]) clutter(k, W, j, z, [0.1, 0.9], 5, j + b, 0.6);
      // Ribs down its outer face, heavy as a wall's.
      for (const z of [-3.3, -2.45, -1.6, 1.6, 2.45, 3.3]) for (const j of [0, 6]) panel(k, W, j, [z - 0.11, z + 0.11], [0.02, 0.98], { rise: 0.24, paint: 'dark' });
      // The rails across its gate.
      for (const x of [-1.35, 1.35]) loft(k, [[3.7, mirrored([[0.2, 0.2], [0.2, -0.45]]).map(([a, c]) => [a + x, c])], [INTHIRD - 3.7, mirrored([[0.2, 0.2], [0.2, -0.45]]).map(([a, c]) => [a + x, c])]], { step: 0.35, paint: () => 'dark', ends: [null, null] });
    });
  });
}

export function inner(k) {
  innerWalls(k);
  for (let b = 0; b < 3; b++) about(k, (b * TAU) / 3, () => {
    // The trucks it carries the outer ring on: two arms a third, each a girder with rollers on the race.
    for (const t of [-0.45, 0.45]) about(k, t, () => {
      for (const y of [-0.5, 0.5]) k.box([0.55, 0.28, 2.3], [0, y, -6.6], { paint: 'dark', both: false, cut: 0.05 });
      k.rod([0, -0.75, -6.0], [0, 0.75, -7.4], 0.09, { seg: 5, paint: 'metal' });
      k.box([1.5, 1.5, 0.42], [0, 0, -7.75], { paint: 'patch', both: false, cut: 0.1 });
      for (const x of [-0.5, 0.5]) k.rod([x, -0.8, -7.9], [x, 0.8, -7.9], 0.17, { seg: 8, paint: 'metal' });
    });
  });
  for (const { p, n, ahead, s } of INNER) stood(k, p, n, ahead, s, () => barbette(k));
}

const eight = (w, d) => [[w * 0.45, d], [w, d * 0.45], [w, -d * 0.45], [w * 0.45, -d], [-w * 0.45, -d], [-w, -d * 0.45], [-w, d * 0.45], [-w * 0.45, d]];
export function keep(k) {
  const half = (k, up) => upright(k, () => {
    // From the waist out: the shoulder over the rings, then drawn in, in two steps, to the roof.
    const S = loft(k, [[0, eight(2.0, 2.0)], [1.35, eight(2.0, 2.0)], [2.3, eight(3.15, 3.15)], [2.95, eight(3.25, 3.25)], [3.1, eight(3.05, 3.05)], [3.2, eight(2.25, 2.25)], [4.9, eight(2.0, 2.0)], [5.15, eight(1.75, 1.75)]], { paint: (j, z) => (z < 1.4 ? 'soot' : 'patch'), ends: [null, 'dark'] });
    for (let j = 0; j < 8; j++) {
      panel(k, S, j, [0, 0.62], [0.06, 0.94], { rise: 0.05, paint: 'vein' }); // the furnace, seen through the gates
      panel(k, S, j, [0.7, 1.25], [0.05, 0.95], { rise: 0.12, paint: 'dark' });
      plating(k, S, j, [1.42, 2.26], { across: 2, long: 0.8, salt: j, rise: 0.06 });
      panel(k, S, j, [2.36, 2.9], [0.03, 0.97], { rise: 0.12, paint: j % 2 ? 'patch' : 'body' });
      plating(k, S, j, [3.3, 4.85], { across: 2, long: 0.8, salt: j + 9, rise: 0.08 });
      if (j % 2 === 0) windows(k, S, j, 0.5, [3.4, 4.7], { gap: 0.3, on: 0.5, salt: j, off: 0.12, tall: 0.12, wide: 0.1 });
    }
    // Buttresses down its corners, sloped as they stand out over the inner ring.
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * (TAU / 8) + 22.5 * DEG; const c = Math.cos(a), s = Math.sin(a), at = (r, w, z) => [z, [[c * r - s * w, s * r + c * w], [c * 1.6 - s * w, s * 1.6 + c * w], [c * 1.6 + s * w, s * 1.6 - c * w], [c * r + s * w, s * r - c * w]]]; loft(k, [at(3.4, 0.15, 2.4), at(3.5, 0.17, 3.0), at(2.6, 0.17, 3.9), at(2.2, 0.13, 5.4)], { paint: () => 'dark' }); }
    // The flange the inner ring rides on.
    k.drum([0, 0], [[1.36, 2.2, 2.2, 'dark'], [1.36, 4.15, 4.15, 'dark'], [1.66, 4.15, 4.15, 'metal'], [1.66, 2.2, 2.2, 'metal']], { seg: 40, both: false });
  }, up);
  half(k, 1);
  half(k, -1);
  // Over: the command tower, stepped and set back, its bridge along the front, its masts.
  const step = (rows, paint = 'patch') => loft(k, rows.map(([z, w, y0, y1]) => [z, [[-w, y0], [w, y0], [w * 0.74, y1], [-w * 0.74, y1]]]), { paint: (j) => (j === 2 ? 'body' : paint) });
  const T = step([[-1.7, 1.2, 5.0, 5.7], [-1.0, 1.55, 5.0, 6.5], [1.3, 1.5, 5.0, 6.5], [1.75, 1.2, 5.0, 6.0]]);
  for (const j of [1, 3]) { plating(k, T, j, [-0.95, 1.25], { across: 1, long: 0.8, salt: j, rise: 0.06 }); windows(k, T, j, 0.62, [-0.85, 1.05], { gap: 0.26, on: 0.7, off: 0.09, tall: 0.1, wide: 0.14 }); }
  const U = step([[-1.35, 0.8, 6.4, 6.8], [-0.95, 1.12, 6.4, 7.35], [0.55, 1.0, 6.4, 7.35], [0.95, 0.7, 6.4, 6.9]]);
  for (const j of [1, 3]) windows(k, U, j, 0.6, [-0.8, 0.4], { gap: 0.2, on: 0.85, off: 0.03, tall: 0.12, wide: 0.12 });
  for (let x = -0.6; x < 0.65; x += 0.2) k.box([0.13, 0.13, 0.06], [x, 7.03, -1.16], { paint: 'lamp', both: false, cut: 0 });
  panel(k, U, 2, [-0.8, 0.5], [0.1, 0.9], { rise: 0.1, paint: 'patch' });
  k.rod([-1.25, 7.62, -0.2], [1.25, 7.62, -0.2], 0.13, { seg: 8, paint: 'dark' }); // a rangefinder across the roof
  for (const s of [1, -1]) k.box([0.3, 0.34, 0.36], [s * 1.25, 7.62, -0.2], { paint: 'patch', both: false, cut: 0.05 });
  k.box([0.5, 0.4, 0.6], [0, 7.52, -0.15], { paint: 'patch', both: false, cut: 0.08 });
  k.rod([0.3, 6.6, 1.1], [0.32, 9.0, 1.35], 0.08, { r1: 0.03, seg: 6, paint: 'metal' });
  k.rod([-0.45, 6.5, 1.2], [-0.45, 8.1, 1.35], 0.06, { r1: 0.03, seg: 6, paint: 'metal' });
  for (const [y, w] of [[7.8, 0.45], [8.35, 0.3]]) k.box([w * 2, 0.05, 0.06], [0.31, y, 1.23], { paint: 'metal', both: false, cut: 0 });
  // Under: the engines that hold it where it stands, four bells in one skirt.
  upright(k, () => { for (const [x, y] of [[0.95, 0.95], [-0.95, 0.95], [0.95, -0.95], [-0.95, -0.95]]) engine(k, [x, y, 6.3], 0.72); k.rod([0, 0, 5.0], [0, 0, 6.2], 0.5, { r1: 0.3, seg: 8, paint: 'dark' }); }, -1);
}
