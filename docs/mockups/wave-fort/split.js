// THE SPLIT TOWER: the tower is its satellites. Six armoured wedges close into each other to make one blade standing on
// end; they slide out and unfold, and leave a lattice spine with clamps, cables and a lit core.
import { loft, plating, panel, lights, upright, lerp, skinned, truss, solar, tank, antenna, gunBlock, slabOn, v3 } from './common.js';
import { board } from './board.js';

const CUTS = [-15, -9, -3, 3, 9, 15, 21];
const SLANT = [0, 0.3, -0.26, 0.3, -0.3, 0.24, -0.3];
export const HEIGHTS = CUTS.slice(0, 6).map((y) => y + 3);
const SIDE = [-1, 1, -1, 1, -1, 1];
/** The blade's left edge, right edge and half depth at height y: lopsided, widest low, drawn to a point. */
const KEYS = [[-16, -5.0, 6.4, 3.4], [-6, -6.4, 7.4, 3.8], [4, -7.0, 6.0, 3.6], [13, -4.6, 5.6, 3.0], [22, -2.8, 3.2, 2.2]];
const edge = (y, k) => { let i = 0; while (i < KEYS.length - 2 && y > KEYS[i + 1][0]) i++; return lerp(KEYS[i][k], KEYS[i + 1][k], (y - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0])); };
const RIDGE = 0.7;
/** The five corners of the blade's section on cut `y`, slanted by `k`, lifted `by`. */
const section = (y, k, by = 0) => {
  const l = edge(y, 1), r = edge(y, 2), d = edge(y, 3);
  return [[RIDGE, -d], [r, -d * 0.12], [r * 0.62, d * 0.85], [l * 0.62, d * 0.85], [l, -d * 0.12]].map(([x, z]) => [x, y + by + k * (x - RIDGE), z]);
};

/** Segment `i`: the armoured wedge itself. */
export function segment(k, i) {
  const low = section(CUTS[i], SLANT[i], 0.24), high = section(CUTS[i + 1], SLANT[i + 1], -0.24);
  const mid = low.map((p, j) => { const q = high[j], y = (p[1] + q[1]) / 2; const s = section(y, 0)[j]; return [s[0], y, s[2]]; });
  skinned(k, [low, mid, high], () => 'dark', ['patch', 'patch']);
  for (const [a, b, c, d] of [[low, mid, 0, 1], [mid, high, 0, 1]].map(([p, q]) => [p, q])) {
    for (let j = 0; j < 5; j++) {
      const q = [a[j], a[(j + 1) % 5], b[(j + 1) % 5], b[j]], lower = a === low, v = lower ? [0.09, 0.97] : [0.03, 0.9];
      if (j === 0 || j === 4) {
        // The two front faces: three plates with seams between, each at its own height.
        const cols = j === 0 ? [[0.06, 0.55], [0.58, 0.94]] : [[0.06, 0.4], [0.43, 0.94]];
        cols.forEach(([u0, u1], n) => slabOn(k, q, [u0, u1], v, (i + n + (lower ? 1 : 0)) % 4 === 0 ? 'patch' : 'body', 0.24));
      } else if (j === 2) slabOn(k, q, [0.08, 0.92], v, 'patch', 0.18);
      else slabOn(k, q, [0.1, 0.9], v, 'body', 0.18);
    }
  }
  const front = (j, a, b) => [a[j], a[(j + 1) % 5], b[(j + 1) % 5], b[j]];
  // An accent bar along its upper seam: what counts the six.
  for (const j of [0, 4]) {
    const q = front(j, mid, high), on = (p, o) => [p[0], p[1], p[2] + o];
    k.rod(on(v3.add(q[0], v3.mul(v3.sub(q[3], q[0]), 0.82)), -0.45), on(v3.add(q[1], v3.mul(v3.sub(q[2], q[1]), 0.82)), -0.45), 0.34, { seg: 4, paint: 'accent' });
  }
  // Vents on one face, lit ports on the other, latches at the seams.
  const odd = i % 2 ? 0 : 4;
  for (let n = 0; n < 4; n++) slabOn(k, front(odd, low, mid), [0.14 + (odd ? 0.45 : 0), 0.46 + (odd ? 0.4 : 0)], [0.22 + n * 0.17, 0.31 + n * 0.17], 'soot', 0.34);
  for (let n = 0; n < 4; n++) slabOn(k, front(4 - odd, low, mid), [0.2 + n * 0.16, 0.28 + n * 0.16], [0.62, 0.72], 'vein', 0.3);
  // Hatches and equipment boxes on every face, and pipes down two of them.
  for (let j = 0; j < 5; j++) {
    const q = front(j, mid, high), u = ((i + j) % 3) * 0.22 + 0.14;
    slabOn(k, q, [u, u + 0.2], [0.12, 0.34], (i + j) % 2 ? 'dark' : 'patch', 0.42);
    slabOn(k, q, [u + 0.24, u + 0.32], [0.16, 0.3], 'body', 0.5);
  }
  for (const j of [1, 3]) {
    const at = (p, q, t) => v3.add(p, v3.mul(v3.sub(q, p), t)), n = j === 1 ? [0.12, 0, 0.1] : [-0.12, 0, 0.1];
    for (const t of [0.3, 0.42]) k.rod(v3.add(at(low[j], low[j + 1], t), n), v3.add(at(high[j], high[j + 1], t), n), 0.14, { seg: 4, paint: 'metal' });
  }
  for (const j of [1, 4]) for (const [row, v] of [[low, -0.1], [high, 0.1]]) {
    const p = row[j];
    k.box([0.9, 0.55, 1.1], [p[0] * 0.95, p[1] - v * 2.5, p[2] + 0.5], { paint: 'metal', both: false });
  }
}

/** Wedge `i` as it rides on the tower: its board shut against its face and its two wings folded down one flank. */
function docked(k, i) {
  segment(k, i);
  const y = HEIGHTS[i], x = SIDE[i], d = edge(y, 3), e = x > 0 ? edge(y, 2) : edge(y, 1);
  const c = [RIDGE + x * 2.7, y - 0.2, -d * 0.62 - 0.6];
  k.box([2.2, 2.2, 1.4], [c[0], c[1], c[2] + 1.0], { paint: 'dark', both: false });
  board(k, c, 0.86);
  for (let n = 0; n < 3; n++) solar(k, x > 0 ? [e + 0.15 + n * 0.45, y - 2.5, 1.7 + n * 0.25] : [e - 0.15 - n * 0.45, y - 2.5, -1.3 + n * 0.25], [0, 0, x > 0 ? -1 : 1], [0, 1, 0], 3.0, 4.6, 2, 3, { salt: i + n });
  for (const h of [-1.8, 1.6]) k.box([2.0, 0.5, 0.8], [e + x * 0.4, y + h, 0.2], { paint: 'metal', both: false });
}

/** Satellite `i`: its wedge, the board unfolded before it on a short neck, a panel out on each side, its motors behind. */
export function satellite(k, i) {
  const y = HEIGHTS[i], d = edge(y, 3), l = edge(y, 1), r = edge(y, 2);
  segment(k, i);
  const c = [RIDGE, y, -d - 2.1];
  for (const x of [-1.2, 1.2]) k.rod([RIDGE + x, y, -d * 0.6], [RIDGE + x * 0.4, y, c[2] + 0.4], 0.3, { r1: 0.22, seg: 4, paint: 'metal' });
  board(k, c, 1.2);
  for (const [x, e] of [[1, r], [-1, l]]) {
    truss(k, [e * 0.7, y, 1.0], [e + x * 2.2, y, 1.0], 0.55, { r: 0.11 });
    const u = [0.94, 0, x * 0.34], W = 3.6, o = x > 0 ? [e + 2.1, y - 2.2, 1.0] : [e - 2.1 - W * u[0], y - 2.2, 1.0 - W * u[2]];
    solar(k, o, u, [0, 1, 0], W, 4.4, 3, 3, { salt: i + x });
  }
  for (const x of [-1.5, 1.7]) {
    k.box([1.2, 1.2, 1.3], [x, y, d * 0.85 + 0.6], { paint: 'dark', both: false });
    k.box([0.75, 0.75, 0.25], [x, y, d * 0.85 + 1.35], { paint: 'lamp', both: false, cut: 0 });
  }
  // Gear a wedge only shows once it is out: tanks on its deck and a bay in each front flank.
  const top = (x) => y + 3 + SLANT[i + 1] * (x - RIDGE) + 0.35;
  for (const z of [0.2, 1.9]) tank(k, [-2.6, top(-2.6), z], [2.4, top(2.4), z], 0.72, 'flesh');
  for (const e of [l, r]) {
    const x = lerp(e, RIDGE, 0.24), z = lerp(-d * 0.12, -d, 0.24) - 0.45;
    // An equipment bay: a dark box sunk in the face, slats across it and two pipes down from it.
    k.box([1.5, 2.6, 1.0], [x, y - 0.7, z + 0.55], { paint: 'dark', both: false });
    for (let n = 0; n < 4; n++) k.box([1.7, 0.22, 0.3], [x, y - 1.6 + n * 0.6, z + 0.05], { paint: 'metal', both: false, cut: 0 });
    for (const dx of [-0.4, 0.4]) k.rod([x + dx, y - 1.9, z + 0.1], [x + dx, y - 3.2, z + 0.5], 0.13, { seg: 4, paint: 'metal' });
  }
  antenna(k, [-0.8, y + 1.6, d * 0.8], [-1.8, y + 4.4, d * 0.8 + 1.4], { r: 0.09, wide: 0.5, bars: 2 });
}

/** What the wedges hang on: a lattice with a lit core down its middle, a clamp at each height, cables. */
function spine(k, away) {
  truss(k, [0, -16, 0.4], [0, 22.4, 0.4], 2.1, { r: 0.24, bays: 20 });
  k.rod([0, -16, 0.4], [0, 22, 0.4], 0.42, { seg: 6, paint: 'dark' });
  for (let y = -14.2; y < 21; y += 1.5) k.rod([0, y, 0.4], [0, y + 0.8, 0.4], 0.56, { seg: 4, paint: 'lamp' });
  HEIGHTS.forEach((y, i) => {
    const x = SIDE[i], full = !away.includes(i);
    k.box([3.0, 0.8, 2.8], [0, y - 1.3, 0.4], { paint: 'patch', both: false });
    const reach = full ? 2.9 : 3.6;
    k.rod([x * 0.8, y - 1.3, 0.4], [x * reach, y - 1.3, 0.4], 0.45, { seg: 4, paint: 'body' });
    k.rod([x * 0.8, y - 2.8, 0.4], [x * (reach - 0.6), y - 1.4, 0.4], 0.18, { seg: 4, paint: 'metal' });
    for (const s of [1, -1]) {
      const a = [x * reach, y - 1.3, 0.4], b = [x * (reach + 0.7), y - 1.3 + s * (full ? 0.5 : 1.5), 0.4];
      k.rod(a, b, 0.3, { r1: 0.18, seg: 4, paint: 'accent' });
      if (!full) k.rod(b, [x * (reach + 0.2), y - 1.3 + s * 2.1, 0.4], 0.18, { r1: 0.07, seg: 4, paint: 'accent' });
    }
    for (const [s, z] of [[-x, 1.4], [x, -0.6]]) {
      const p = [s * 1.0, y - 1.3, z], q = [s * 1.0, y + 4.7, z];
      if (i < 5) for (let n = 0; n < 5; n++) {
        const at = (t) => [p[0] + s * 1.1 * t * (1 - t) * 4, lerp(p[1], q[1], t), z];
        k.rod(at(n / 5), at((n + 1) / 5), 0.11, { seg: 4, paint: 'soot' });
      }
    }
  });
}

/** Below the six: the keep that stays, with its tanks, guns, the one long wing and a keel drawn to a point. */
function foot(k) {
  const plan = (s, d) => [[RIDGE, d], [6.4 * s, d * 0.12], [4.0 * s, -d * 0.85], [-3.4 * s, -d * 0.85], [-5.2 * s, d * 0.12]];
  upright(k, () => {
    const S = loft(k, [[-24.0, plan(0.3, 1.2)], [-21.4, plan(1.05, 4.4)], [-17.6, plan(1.12, 4.6)], [-15.5, plan(0.8, 3.2)]], { paint: () => 'dark' });
    for (let j = 0; j < 5; j++) { plating(k, S, j, [-21.3, -17.7], { across: 2, long: 1.9, salt: j + 80, rise: 0.18, paint: 'patch', other: 'body', cut: 0.06 }); plating(k, S, j, [-17.4, -15.8], { across: 1, long: 3, salt: j, rise: 0.1, paint: 'body' }); }
    for (const j of [0, 4]) lights(k, S, j, 0.5, [-20.8, -18.4], { gap: 0.42, on: 0.6, salt: j + 3, off: 0.24, tall: 0.14, wide: 0.18 });
  });
  for (const x of [-3.6, -1.4, 1.2, 3.6]) tank(k, [x, -22.4, 4.0], [x, -16.6, 4.0], 1.05, x < 0 ? 'body' : 'flesh');
  for (const y of [-21.0, -18.0]) k.box([8.4, 0.5, 1.4], [0, y, 3.0], { paint: 'dark', both: false, cut: 0 });
  gunBlock(k, [6.8, -19.4, -0.6], [1, 0, 0], [0, 0, -1], 1.0);
  gunBlock(k, [-5.6, -18.4, -0.6], [-1, 0, 0], [0, 0, -1], 1.15);
  truss(k, [-5.0, -20.6, 1.0], [-12.0, -20.6, 1.0], 1.3, { r: 0.17 });
  truss(k, [-12.0, -20.6, 1.0], [-25.0, -20.6, 1.0], 0.6, { r: 0.11 });
  for (const [y, h] of [[-19.9, 5.4], [-26.6, 5.3]]) solar(k, [-24.6, y, 1.0], [1, 0, 0], [0, 1, 0], 12.0, h, 6, 2, { salt: y });
  for (const x of [-12.4, -18.6, -24.4]) k.rod([x, -25.6, 1.0], [x, -15.6, 1.0], 0.14, { seg: 4, paint: 'dark' });
  antenna(k, [RIDGE * 0.3, -23.8, 0], [0.6, -28.4, -0.6], { r: 0.12, wide: 0.8 });
}

/** The point that stays on the spine's head. */
function tip(k) {
  const low = section(21, SLANT[6], 0.3);
  const apex = [-1.0, 28.0, -0.6], rows = [low, low.map((p) => [lerp(p[0], apex[0], 0.55), lerp(p[1], 24.4, 0.6), lerp(p[2], apex[2], 0.5)]), low.map((p) => v3.add(apex, v3.mul(v3.sub(p, apex), 0.04)))];
  skinned(k, rows, (j, i) => (i === 0 ? ['body', 'patch', 'dark', 'patch', 'body'] : ['patch', 'body', 'dark', 'body', 'patch'])[j], ['dark', 'patch']);
  antenna(k, [-1.0, 27.4, -0.6], [-1.6, 32.0, -0.8], { r: 0.13, wide: 0.8 });
  k.rod([RIDGE, 21.6, -2.6], [-1.0, 28.0, -0.7], 0.24, { seg: 4, paint: 'accent' });
  antenna(k, [0.8, 23.0, 0.4], [2.6, 28.6, 0.6], { r: 0.1, wide: 0.6, bars: 2 });
}

/** The tower with its wedges docked, but those of `away`. */
export function split(k, away = []) {
  spine(k, away);
  foot(k);
  tip(k);
  CUTS.slice(0, 6).forEach((_, i) => { if (!away.includes(i)) docked(k, i); });
}
