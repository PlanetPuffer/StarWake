// D, the Ray with the Kraken's arms: the first round's Ray made thicker, two crushing claws and two gun arms folded in under its
// belly, and wings that hinge along their chords, so that one can be drawn across it as a shield and both shut round it.
// Forward -z, up +y, a unit is ten of the world's.
import { battery, claws, crusher, dome, joint, limb, shoulder, solve, stump } from './arms.js';
import { EMBER, beam, clamp, curve, from, grille, knuckle, lay, web } from './shapes.js';

const FOLD = [[0, 1], [0.3, 0.94], [0.72, 0.56], [1, 0.06], [0.86, -0.5], [0.5, -1], [0, -1]];

function body(k) {
  const h = k.hull([[-9.6, 1.5, 0.7, 0.7], [-7.4, 3.1, 1.6, 1.4], [-4, 4.6, 2.6, 1.9], [0, 5.0, 3.1, 2.1], [4, 4.6, 2.8, 1.9], [7.2, 3.4, 2.0, 1.4], [9.4, 2.1, 1.2, 0.9]], { section: FOLD, smooth: true, steps: 3, paint: (z, s) => (Math.abs(s) > 4 ? 'flesh' : 'dark') });
  const on = (z, s, off) => h.at(z, s, off);
  for (const m of [1, -1]) {
    // Its back: collar, great shoulder plates, haunches, each lapping the one behind it; seams of light between them.
    for (const [q, o] of [
      [[[-9.0, 0.1], [-5.6, 0.3], [-6.4, 1.9], [-8.3, 1.7]], { rise: 0.5, nu: 4 }],
      [[[-5.9, 0.32], [-0.6, 0.4], [-1.4, 1.85], [-6.0, 1.9]], { rise: 0.36, nu: 5 }],
      [[[-0.9, 0.42], [3.4, 0.46], [2.6, 1.9], [-1.5, 1.88]], { rise: 0.28, nu: 5 }],
      [[[3.2, 0.5], [7.6, 0.6], [6.6, 2.05], [2.7, 1.95]], { rise: 0.36, nu: 5 }],
      [[[-7.9, 1.8], [-3.6, 1.95], [-3.0, 2.85], [-6.9, 2.8]], { rise: 0.26, nu: 5, paint: 'patch' }],
      [[[-3.4, 1.98], [1.9, 1.96], [2.0, 2.8], [-2.8, 2.86]], { rise: 0.2, nu: 5, paint: 'patch' }],
      [[[2.2, 2.02], [6.8, 2.1], [6.6, 2.85], [2.3, 2.8]], { rise: 0.26, nu: 4, paint: 'patch' }],
      [[[-7.4, 3.6], [-3.0, 3.6], [-3.2, 4.5], [-7.0, 4.5]], { rise: 0.2, nu: 4, paint: 'patch' }],
      [[[-2.7, 3.6], [4.2, 3.6], [4.0, 4.4], [-2.9, 4.4]], { rise: 0.16, nu: 5, paint: 'patch' }],
    ]) lay(k, on, q.map(([z, s]) => [z, s * m]), o);
    for (const z of [-5.75, -0.75, 3.05]) lay(k, on, [[z - 0.12, 0.5 * m], [z + 0.16, 0.5 * m], [z - 0.4, 1.8 * m], [z - 0.68, 1.8 * m]], { nu: 1, nv: 3, rise: 0.1, sink: 0.05, paint: 'heat', edge: 'dark' });
    for (const [z, st, l] of [[-4.6, 1.05, 1.5], [-2.6, 1.15, 1.1], [0.7, 1.2, 1.6], [4.6, 1.2, 1.4]]) grille(k, on, z, st * m, l, 0.4);
    for (const z of [-5.2, -3.7, -1.9, 0.0, 1.9, 4.0, 5.6]) lay(k, on, [[z, 1.5 * m], [z + 0.62, 1.5 * m], [z + 0.62, 1.74 * m], [z, 1.74 * m]], { rise: 0.46, nu: 1, nv: 1, paint: 'patch', edge: 'dark' });
    // Its belly: lapped scutes either side of the keel, a bay between two of them lit.
    for (const [i, z] of [-7.7, -6.0, -2.3, -0.7, 0.9, 2.5, 4.1].entries()) {
      lay(k, on, [[z, 4.62 * m], [z + 1.42, 4.62 * m], [z + 1.62, 5.74 * m], [z + 0.2, 5.74 * m]], { nu: 2, nv: 3, rise: 0.22, paint: i % 3 === 1 ? 'patch' : 'body' });
      if (i > 1) grille(k, on, z + 0.86, 5.15 * m, 0.8, 0.27, 0.42);
      if (i === 3 || i === 5) lay(k, on, [[z + 1.5, 4.7 * m], [z + 1.62, 4.7 * m], [z + 1.8, 5.7 * m], [z + 1.68, 5.7 * m]], { nu: 1, nv: 2, rise: 0.08, sink: 0.05, paint: 'heat', edge: 'dark' });
    }
    // Its horns: armour in three laps over a beam, a long gun let into the inner side of each.
    const way = curve([[2.7 * m, 0.1, -5.6], [3.9 * m, 0.1, -8.8], [3.7 * m, -0.2, -12.0], [2.3 * m, -0.6, -15.4]], 4);
    beam(k, way, [[2.0, 1.9], [1.7, 1.6], [1.2, 1.1], [0.2, 0.26]], { n: 8, paint: 'accent', ends: ['dark', 'accent'] });
    for (const [a, b, w, t, p] of [[0, 5, 2.4, 1.6, 'body'], [4, 8, 1.95, 1.4, 'patch'], [6, 10, 1.55, 1.15, 'body']]) beam(k, way.slice(a, b).map(([x, y, z]) => [x + 0.16 * m, y + 0.24, z]), [[w, t], [w * 0.98, t], [w * 0.74, t * 0.7]], { n: 6, paint: p, ends: ['patch', 'patch'] });
    k.rod([2.1 * m, -0.2, -6.6], [1.95 * m, -0.5, -13.2], 0.3, { r1: 0.24, seg: 10, paint: 'metal' });
    for (const z of [-8.2, -9.8, -11.4]) k.box([1.5, 0.5, 0.55], [2.55 * m, -0.34, z], { paint: 'dark', both: false });
    k.rod([1.96 * m, -0.49, -13.0], [1.93 * m, -0.53, -13.8], 0.38, { seg: 10, paint: 'soot' });
    // Its brow: two plates drawn down over a slit of light.
    k.box([1.7, 0.16, 0.5], [1.25 * m, 0.98, -9.35], { paint: 'heat', both: false, rot: [0.1, 0.32 * m, -0.24 * m] });
    k.box([2.3, 0.5, 2.6], [1.35 * m, 1.36, -8.6], { paint: 'body', both: false, nose: [0.8, 0.4], rot: [0.22, 0.3 * m, -0.24 * m] });
    // A blade along each haunch; the sockets its arms hang from.
    k.fin([[0, -1.6], [1.7, 0.6], [2.0, 1.9], [0, 2.4]], 0.26, [2.1 * m, 1.9, 4.9], 0.5 * m, { paint: 'accent', both: false });
    dome(k, [CRUSH.at[0] * m, CRUSH.at[1] + 0.35, CRUSH.at[2]], 1.5, [Math.PI - 1.9, Math.PI + 1.9], 1.2, 1, { paint: 'dark', edge: 'metal' });
    k.box([2.2, 1.0, 2.4], [GUN.at[0] * m, GUN.at[1] + 0.5, GUN.at[2]], { paint: 'dark', both: false });
  }
  // Its throat, under the brow: an intake, its vanes, the fire behind them.
  k.box([3.0, 1.5, 1.3], [0, 0.0, -9.0], { paint: 'dark' });
  k.box([2.5, 0.8, 0.2], [0, -0.1, -9.66], { paint: 'heat' });
  for (let i = -4; i <= 4; i++) k.box([0.13, 1.0, 0.55], [i * 0.33, -0.1, -9.72], { paint: 'metal', both: false, rot: [0, i * 0.07, 0] });
  k.box([2.9, 0.5, 2.0], [0, -0.95, -9.3], { paint: 'body', nose: [0.7, 0.6] });
  k.box([2.2, 0.3, 0.7], [0, -1.24, -9.2], { paint: 'dark' });
  // The keel over its back, its watch slit, its spines; the keel under it that its folded arms lie either side of.
  k.hull([[-6.8, 0.12, 0.05, 0.3, 0, 2.0], [-4.6, 0.62, 0.62, 0.6, 0, 2.8], [-0.5, 0.8, 0.95, 0.7, 0, 3.4], [4.5, 0.54, 0.7, 0.7, 0, 3.05], [9.0, 0.18, 0.14, 0.4, 0, 1.6]], { section: 'fold', smooth: true, steps: 3, paint: 'accent' });
  k.box([1.05, 0.18, 0.8], [0, 3.18, -4.5], { paint: 'glass', nose: [0.7, 1] });
  for (const [z, l] of [[-2.9, 1.0], [-1.3, 1.25], [0.5, 1.3], [2.3, 1.15], [4.0, 0.9]]) k.fin([[0, -0.6], [l, 0.7], [l * 1.05, 1.1], [0, 1.0]], 0.24, [0, 4.1 - 0.035 * (z - 0.2) ** 2, z], 0, { paint: 'accent' });
  k.hull([[-8.4, 0.3, 0.3, 0.2, 0, -1.2], [-5, 0.55, 0.6, 0.5, 0, -2.0], [2, 0.6, 0.6, 0.55, 0, -2.2], [7.6, 0.35, 0.5, 0.3, 0, -1.5]], { section: 'belt', paint: 'accent' });
  // Engines: two great bells under the root of the tail and two outside them, each pair in one shroud.
  for (const m of [1, -1]) {
    k.hull([[3.6, 1.0, 0.6, 0.7, 2.2 * m, 0.0], [6.2, 1.4, 1.1, 0.95, 2.35 * m, 0.0], [8.6, 1.3, 1.1, 1.0, 2.35 * m, 0.05]], { section: 'belt', paint: 'body', ends: ['dark', 'dark'] });
    k.bell([2.35 * m, 0.05, 9.8], 1.1, 1.0, { both: false, seg: 16, still: true });
    k.bell([3.95 * m, 0.35, 8.3], 0.52, 0.52, { both: false, seg: 12, still: true });
    k.rod([3.95 * m, 0.35, 5], [3.95 * m, 0.35, 7.7], 0.58, { seg: 10, paint: 'dark' });
  }
  knuckle(k, [-1.35, 0.6, 9.3], [1.35, 0.6, 9.3], 0.72);
  // What it has lived through: three gouges over one shoulder, and a harpoon broken off in the other.
  claws(k, on, [-4.9, 0.95], [3.6, 0.7], [0.55, 0.0], 0.41);
  k.rod([-2.3, 2.1, 1.4], [-3.4, 4.3, 0.3], 0.13, { seg: 8, paint: 'soot' });
  k.rod([-3.2, 3.9, 0.5], [-3.5, 4.5, 0.2], 0.24, { r1: 0.1, seg: 8, paint: 'metal' });
}

// ---------- its wings: three panels each, hinged along their chords ----------
// [x, y, leading z, trailing z, thickness] out from the body, pinched at each hinge so that a panel turns on its own knuckles.
const SPAN = [[4.7, 0.15, -5.9, 6.3, 1.0], [5.7, 0.22, -5.7, 6.8, 2.7], [8.3, 0.34, -4.3, 6.7, 2.3], [10.6, 0.38, -3.0, 6.2, 1.75], [11.2, 0.38, -2.7, 6.1, 0.9], [11.9, 0.38, -2.2, 6.1, 1.55], [14, 0.38, -0.8, 5.9, 1.2], [16, 0.36, 1.1, 5.8, 0.85], [16.6, 0.36, 1.7, 5.9, 0.5], [17.2, 0.34, 2.3, 6.1, 0.72], [19.4, 0.28, 5.0, 7.3, 0.42], [21.8, 0.16, 8.6, 9.8, 0.16]];
export const HINGES = [[4.6, 0.15, 0], [11.2, 0.38, -2.2], [16.6, 0.36, 2.2]];
const spanAt = (x) => { const i = Math.max(0, Math.min(SPAN.length - 2, SPAN.findIndex((s) => s[0] >= x) - 1)), t = (x - SPAN[i][0]) / (SPAN[i + 1][0] - SPAN[i][0]); return SPAN[i].map((v, n) => v + (SPAN[i + 1][n] - v) * t); };
/** A panel's ports along the leading edge, and its wells under it, by how far out they are. */
export const PORTS = [[6.4, 7.9, 9.4], [12.4, 13.7, 15.0], [17.7]], WELLS = [[6.5, 8.0, 9.5], [12.5, 13.8, 15.1], []];
export const portAt = (n, x) => { const [, y, lead] = spanAt(x); return [x - HINGES[n][0], y - HINGES[n][1], lead - 1.7 - HINGES[n][2]]; };
export const wellAt = (n, x) => { const [, y, lead, trail, thick] = spanAt(x); return [x - HINGES[n][0], y - HINGES[n][1] - thick * 0.4 - 0.12, lead + (trail - lead) * 0.5 - HINGES[n][2]]; };

const panel = (n, keys, plates) => from(HINGES[n], (k) => {
  const w = k.wing(keys, { both: false, paint: (_, c) => (c > 0.74 ? 'flesh' : 'dark') });
  const up = (x, c, off) => w(x, c, 1, off), low = (x, c, off) => w(x, c, -1, off), [a, b] = [keys[0], keys.at(-1)], span = b[0] - a[0];
  for (const [corners, o] of plates) lay(k, up, corners, { nu: 5, nv: 2, rise: 0.16, sink: 0.05, ...o });
  if (n < 2) {
    for (const [c0, c1, p] of [[0.03, 0.3, 'patch'], [0.68, 0.8, 'patch']]) lay(k, low, [[a[0] + 0.9, c0], [b[0] - 0.6, c0], [b[0] - 0.6, c1], [a[0] + 0.9, c1]], { nu: 4, nv: 2, rise: 0.12, sink: 0.04, paint: p });
    // Light in the seam between its plates: what fills as it takes fire on itself.
    lay(k, up, [[a[0] + 1.0, 0.355], [b[0] - 0.9, 0.325], [b[0] - 0.9, 0.35], [a[0] + 1.0, 0.38]], { nu: 4, nv: 1, rise: 0.07, sink: 0.04, paint: 'heat', edge: 'dark' });
    for (const [f, c] of [[0.32, 0.52], [0.64, 0.55], [0.48, 0.17], [0.78, 0.19]]) grille(k, (z, s, off) => up(s, z, off), c, a[0] + span * f, 0.09, 0.26, 0.6);
    for (const f of [0.28, 0.5, 0.72]) lay(k, up, [[a[0] + span * f, 0.05], [a[0] + span * f + 0.16, 0.05], [a[0] + span * f + 0.16, 0.3], [a[0] + span * f, 0.3]], { nu: 1, nv: 2, rise: 0.31, sink: -0.1, paint: 'patch', edge: 'dark' });
  }
  // Ribs of armour over the flesh, past its trailing edge, and the skin hung between them.
  const ribs = Math.max(2, Math.round(span / 1.45)), spots = [];
  for (let i = 0; i <= ribs; i++) {
    const x = a[0] + 0.3 + (span - 0.6) * (i / ribs), [, y, , trail] = spanAt(x), out = trail + 0.5 + 0.8 * clamp((21 - x) / 14), end = [x + 0.25, y - 0.05, out];
    spots.push([w(x, 0.86, 1, -0.06), [x + 0.12, y, trail - 0.02], end]);
    if (i < ribs || n === 2) beam(k, [w(x, 0.6, 1, 0.05), w(x, 0.85, 1, 0.1), [x + 0.1, y + 0.05, trail], end], [[0.4, 0.36], [0.34, 0.34], [0.26, 0.26], [0.06, 0.08]], { n: 6, paint: 'patch' });
  }
  for (let i = 0; i < ribs; i++) { const [p, q] = [spots[i], spots[i + 1]], mid = p.map((v, j) => v.map((c, r) => (c + q[j][r]) / 2)); mid[2] = [mid[2][0], mid[2][1], mid[1][2] + (mid[2][2] - mid[1][2]) * 0.25]; web(k, [p, mid, q]); }
  for (const x of PORTS[n]) { // a barrel in a hood at the leading edge
    const [, y, lead, , thick] = spanAt(x), s = 0.8 + 0.25 * clamp((16 - x) / 10);
    k.box([1.1 * s, Math.min(0.95, thick * 0.85) * s, 1.9], [x, y, lead + 0.55], { paint: 'body', nose: [0.72, 0.7], both: false });
    k.rod([x, y, lead + 0.2], [x, y, lead - 1.3], 0.22 * s, { seg: 10, paint: 'metal' });
    k.rod([x, y, lead - 1.15], [x, y, lead - 1.62], 0.3 * s, { seg: 10, paint: 'dark' });
    k.rod([x, y, lead - 1.6], [x, y, lead - 1.65], 0.2 * s, { seg: 8, paint: 'soot' });
  }
  for (const x of WELLS[n]) { // a sill, the glow of what lies in it, two doors
    const [, c, z] = wellAt(n, x).map((v, i) => v + HINGES[n][i]);
    k.box([1.2, 0.3, 2.5], [x, c + 0.06, z], { paint: 'dark', both: false });
    k.box([0.8, 0.1, 2.0], [x, c - 0.09, z], { paint: 'heat', both: false });
    for (const s of [1, -1]) k.move([x + 0.52 * s, c - 0.1, z], (st) => ({ turn: [0, 0, -1.9 * s * st.act] }), () => k.box([0.5, 0.1, 2.2], [x + 0.26 * s, c - 0.16, z], { paint: 'body', both: false }));
  }
  // Its hinge: a sinew along the chord, knuckles on it, and a strap of armour over them.
  const [x, y, lead, trail, thick] = a, r = n === 0 ? 0.95 : thick * 0.8;
  k.rod([x, y, lead + 0.7], [x, y, trail - 0.6], r * 0.62, { r1: r * 0.5, seg: 10, paint: 'flesh' });
  for (const c of [0.14, 0.4, 0.66]) { const z = lead + (trail - lead) * c; k.rod([x, y, z - 0.55], [x, y, z + 0.55], r, { seg: 14, paint: 'patch' }); k.rod([x, y, z - 0.68], [x, y, z + 0.68], r * 0.55, { seg: 10, paint: 'metal' }); }
  if (n === 2) beam(k, [[21.5, 0.17, 8.4], [22.1, 0.12, 10.2], [22.4, 0.05, 12.2]], [[0.4, 0.34], [0.26, 0.24], [0.04, 0.05]], { n: 6, paint: 'accent' });
});
const inner = panel(0, SPAN.slice(0, 5), [
  [[[5.5, 0.02], [10.9, 0.02], [10.9, 0.31], [5.5, 0.34]], { rise: 0.26 }],
  [[[5.5, 0.39], [10.9, 0.36], [10.9, 0.7], [6.0, 0.72]], { rise: 0.2 }],
]);
const mid = panel(1, SPAN.slice(4, 9), [
  [[[11.8, 0.02], [16.3, 0.02], [16.3, 0.31], [11.8, 0.31]], { rise: 0.2 }],
  [[[11.8, 0.36], [16.3, 0.36], [15.8, 0.7], [11.8, 0.7]], { rise: 0.15, paint: 'accent' }],
]);
const tip = panel(2, SPAN.slice(8), [[[[17.2, 0.05], [21.0, 0.08], [20.6, 0.6], [17.2, 0.68]], { rise: 0.12, sink: 0.02 }]]);

// ---------- its tail ----------
const boom = (long, [w0, h0], [w1, h1], plates) => (k) => {
  const h = k.hull([[-0.3, w0 * 0.8, h0 * 0.7, h0 * 0.8], [0.8, w0, h0, h0], [long, w1, h1, h1]], { section: 'fold', paint: (_, s) => (Math.abs(s) > 3.6 ? 'flesh' : 'dark') });
  for (const [a, b] of plates) for (const m of [1, -1]) lay(k, h.at, [[a, 0.02 * m], [b - 0.3, 0.02 * m], [b, 2.8 * m], [a + 0.3, 2.9 * m]], { rise: 0.2, nv: 3, nu: 2 });
  for (const m of [1, -1]) k.rod([0.45 * w0 * m, -h0 * 0.95, 0.4], [0.45 * w1 * m, -h1 * 0.95, long], 0.15, { seg: 6, paint: 'metal' });
  knuckle(k, [-w1 * 1.15, 0, long], [w1 * 1.15, 0, long], h1 * 0.95);
};
const TAIL = [6.4, 6.0];
function sheath(k) {
  k.hull([[-0.2, 0.5, 0.45, 0.45], [0.9, 0.76, 0.8, 0.66], [4.6, 0.68, 0.7, 0.6], [6.2, 0.42, 0.42, 0.42]], { section: 'fold', paint: 'body', ends: ['dark', 'soot'] });
  for (const m of [1, -1]) k.fin([[0, 0], [2.0, 2.7], [1.8, 4.2], [0, 3.7]], 0.2, [0.6 * m, 0.05, 0.8], 1.45 * m, { paint: 'accent', both: false });
  k.fin([[0, 0], [1.6, 2.1], [1.5, 3.4], [0, 3.5]], 0.2, [0, 0.6, 1.0], 0, { paint: 'accent' });
  for (const z of [1.6, 2.6, 3.6]) k.box([1.6, 0.24, 0.38], [0, -0.52, z], { paint: 'metal' });
}
function spear(k) {
  k.rod([0, 0, -13.4], [0, 0, 5.4], 0.24, { seg: 10, paint: 'metal' });
  for (let z = -12.4; z < 4; z += 1.6) k.rod([0, 0, z], [0, 0, z + 0.3], 0.31, { seg: 10, paint: 'dark' });
  k.hull([[5.2, 0.28, 0.28, 0.28], [6.6, 0.66, 0.28, 0.28], [11, 0.02, 0.02, 0.02]], { section: 'facet', paint: 'accent', ends: ['dark', 'accent'] });
  for (const m of [1, -1]) k.sheet([[0.2 * m, 6.8], [1.2 * m, 4.9], [0.3 * m, 5.7]], 0, 0.18, { paint: 'accent' });
}

// ---------- its arms: where each hangs, its lengths, and its stances in the right-hand one's places ----------
export const CRUSH = { at: [1.35, -2.2, -4.2], long: [6.4, 6.0] }, GUN = { at: [3.2, -1.5, 6.6], long: [4.4, 4.0] };
export const CLAW = {
  folded: { at: [4.2, -2.35, -3.9], pole: [0.1, -0.2, 1], aim: [-0.2, -0.03, -1], back: [1, -0.25, 0], grip: -0.18 },
  guard: { at: [8.6, -8.2, -5.0], pole: [1, 0.4, 0.7], aim: [-0.35, -0.8, -0.62], back: [1, -0.2, 0.2], grip: 0.45 },
  wide: { at: [10.6, -7.2, -5.4], pole: [0.6, 0.6, 1], aim: [0.1, -0.86, -0.5], back: [1, 0.1, 0], grip: 0.9 },
  back: { at: [9.4, -3.4, -6.4], pole: [0.9, -0.2, 1], aim: [0.55, -0.35, -0.8], back: [0.6, 0.6, 0.6], grip: 0.6 },
  across: { at: [-1.0, -12.0, -6.4], pole: [1, -0.2, 0.7], aim: [-0.85, -0.45, -0.2], back: [0.4, -0.9, 0], grip: 0.5 },
  reach: { at: [6.4, -11.0, -9.0], pole: [1, 0.3, 0.6], aim: [0.12, -0.75, -0.65], back: [1, 0, 0], grip: 0.9 },
  hug: { at: [5.8, -11.4, -3.4], pole: [1, 0.2, 0.2], aim: [-0.8, -0.6, 0.1], back: [0.6, -0.8, 0], grip: 0.6 },
};
export const BARREL = {
  folded: { at: [1.15, -2.65, 6.5], pole: [0.5, 0.0, -1], aim: [0, -0.04, 1], back: [0, -1, 0] },
  level: { at: [6.9, -5.4, 8.6], pole: [0.8, 0.4, 0.9], aim: [-0.04, -0.87, -0.5], back: [0.6, 0.4, 0.7] },
  under: { at: [5.6, -4.6, 4.6], pole: [1, -0.1, 0.4], aim: [-0.02, -0.12, -1], back: [0.4, 1, 0] },
  hug: { at: [6.8, -7.2, 7.4], pole: [1, 0.3, 0.6], aim: [-0.62, -0.72, -0.4], back: [0.8, 0.2, 0.6] },
};
const own = (st, key) => st[key] ?? (key.startsWith('crush') ? CLAW : BARREL).folded;
const bendOf = (key) => (st) => { const { at, long } = key.startsWith('crush') ? CRUSH : GUN; return solve(at, long, own(st, key)).bend; };
const parts = (side) => {
  const c = `crush${side}`, g = `gun${side}`, CR = { x: 0.8, high: 1.0, head: 2.0 }, GR = { x: 0.6, high: 0.75, head: 1.5 };
  return {
    [`${c}1`]: (k) => { shoulder(k, 1.35, { wide: 0.95 }); limb(k, CRUSH.long[0], [1.22, 1.3], [0.98, 1.02], { ram: { ...CR, side: 'upper', long: CRUSH.long[1], bend: bendOf(c) } }); },
    [`${c}2`]: (k) => { joint(k, 0, 1.0, 0.95, 1); limb(k, CRUSH.long[1], [1.02, 1.08], [0.86, 0.9], { cuts: [0.42, 0.34, 0.24], ram: { ...CR, side: 'fore', long: CRUSH.long[0], bend: bendOf(c) } }); },
    [`${c}3`]: (k) => { joint(k, 0, 0.92, 0.72); crusher(k, 1.0, (st) => own(st, c).grip ?? 0.2); },
    [`${g}1`]: (k) => { shoulder(k, 0.95, { wide: 0.9, n: 2 }); limb(k, GUN.long[0], [0.86, 0.92], [0.72, 0.76], { cuts: [0.55, 0.45], spur: 0.3, ram: { ...GR, side: 'upper', long: GUN.long[1], bend: bendOf(g) } }); },
    [`${g}2`]: (k) => { joint(k, 0, 0.74, 0.7, 1); limb(k, GUN.long[1], [0.76, 0.8], [0.66, 0.68], { cuts: [0.55, 0.45], spur: 0.3, ram: { ...GR, side: 'fore', long: GUN.long[0], bend: bendOf(g) } }); },
    [`${g}3`]: (k) => { joint(k, 0, 0.7, 0.55); battery(k, 0.78, [[-0.52, 0], [0.52, 0]], 9.0, { r: 0.36 }); },
  };
};
/** The mouth of a gun arm, in its hand's places; the middle of a claw's grip. */
export const MUZZLE = [0, 0, 7.1], GRIP = [0, 0, 5.4];

const pieces = {
  body: { draw: body, wounds: [[2.2, 2.6, -3], [-2.6, 2.3, 2.5], [1.6, 2.2, 5]] },
  tail1: { draw: boom(TAIL[0], [1.25, 1.05], [0.9, 0.78], [[0.7, 3.6], [3.8, 6.0]]), at: [0, 0.6, 9.3], on: 'body' },
  tail2: { draw: boom(TAIL[1], [0.88, 0.76], [0.64, 0.56], [[0.5, 5.2]]), at: [0, 0, TAIL[0]], on: 'tail1' },
  sheath: { draw: sheath, at: [0, 0, TAIL[1]], on: 'tail2' },
  spear: { draw: spear, at: [0, 0, 0], on: 'sheath' },
};
for (const [side, flip] of [['R', false], ['L', true]]) {
  const m = flip ? -1 : 1, [a, b, c] = HINGES, arms = parts(side), hang = ([x, y, z]) => [x * m, y, z];
  Object.assign(pieces, {
    [`in${side}`]: { draw: inner, at: hang(a), on: 'body', flip, wounds: [[4.0, 1.2, -1]] },
    [`mid${side}`]: { draw: mid, at: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], on: `in${side}`, wounds: [[2.6, 0.6, 1]] },
    [`tip${side}`]: { draw: tip, at: [c[0] - b[0], c[1] - b[1], c[2] - b[2]], on: `mid${side}`, wounds: [[1, 0.2, 4]] },
  });
  for (const [name, { at, long }] of [['crush', CRUSH], ['gun', GUN]]) {
    const key = `${name}${side}`;
    Object.assign(pieces, {
      [`${key}1`]: { draw: arms[`${key}1`], at: hang(at), on: 'body', flip, wounds: [[0.3, 0.9, 3]] },
      [`${key}2`]: { draw: arms[`${key}2`], at: [0, 0, long[0]], on: `${key}1`, wounds: [[0.2, 0.8, 3]] },
      [`${key}3`]: { draw: arms[`${key}3`], at: [0, 0, long[1]], on: `${key}2`, wounds: [[0, 0.9, 2]] },
      [`${key}0`]: { draw: (k) => stump(k, name === 'crush' ? 1.35 : 0.95), at: hang(at), on: 'body', flip, wounds: [[0, 0.8, 1.6]] },
    });
  }
}

/** A wing's three hinges, spread, drawn across its belly as a shield, and shut round it: the left lies over the right. */
const SHIELD = [-1.25, -1.45, -0.45], TURNED = [0.3, 0.7, 0.45], SHUT = { R: [-1.22, -1.5, -0.42], L: [-1.0, -1.42, -0.52] };
/**
 * `beat` where its wings are in their beat (radians) and `flap` how wide it is; `lift` a wing held up (+) or down; `shieldR`,
 * `shieldL` that wing drawn across its belly; `shut` both closed round it; `sway` its tail to the side, `cock` over its back to
 * strike (under it: minus), `thrust` its spear run out; `act` its wells open; `crushR`... `gunL` where its arms are to be
 * (CLAW, BARREL); `lost` what is gone, by name: a panel, or an arm (crushR), which leaves its stump.
 */
function pose({ beat = 0, flap = 0, lift = 0, liftR = 0, liftL = 0, shieldR = 0, shieldL = 0, shut = 0, sway = 0, cock = 0, thrust = 0, droop = 0, lost = [], ...st }, p) {
  for (const [s, more, shield] of [['R', liftR, shieldR], ['L', liftL, shieldL]]) {
    const wave = (late) => Math.sin(beat - late) * flap, held = lift + more, still = (1 - shield) * (1 - shut);
    const yaw = TURNED.map((v) => v * shield); // (drawn forward in its own plane first, then folded)
    [[`in${s}`, 0.05 + 0.3 * wave(0) + 0.42 * held], [`mid${s}`, 0.02 + 0.38 * wave(0.7) + 0.36 * held], [`tip${s}`, 0.04 + 0.5 * wave(1.4) + 0.36 * held]].forEach(([key, turn], i) => p[key].rotation.set(0, yaw[i], Math.max(i ? -9 : -0.22, turn) * still + SHIELD[i] * shield + SHUT[s][i] * shut, 'ZYX'));
  }
  p.tail1.rotation.set(-0.95 * cock + 0.06 * Math.sin(beat - 1.2) * flap + droop, 0.35 * sway, 0);
  p.tail2.rotation.set(-1.05 * cock + 0.1 * Math.sin(beat - 2) * flap + droop * 0.7, 0.45 * sway, 0);
  p.sheath.rotation.set(-0.95 * cock + 0.1 * Math.sin(beat - 2.8) * flap, 0.5 * sway, 0);
  p.spear.position.z = 13.4 * thrust;
  for (const key of ['crushR', 'crushL', 'gunR', 'gunL']) {
    const { at, long } = key.startsWith('crush') ? CRUSH : GUN, { upper, bend, hand } = solve(at, long, own(st, key));
    p[`${key}1`].quaternion.copy(upper); p[`${key}2`].rotation.set(bend, 0, 0); p[`${key}3`].quaternion.copy(hand);
    const gone = lost.includes(key);
    p[`${key}0`].quaternion.copy(upper); p[`${key}0`].visible = gone; p[`${key}1`].visible = !gone;
  }
  for (const name of lost) if (p[name]) p[name].visible = false;
}
/** All four arms: `claws` and `guns` a stance each, or [right, left]. */
export const arms = (claws_, guns) => { const [a, b] = [claws_, guns].map((s) => (Array.isArray(s) ? s : [s, s])); return { crushR: a[0], crushL: a[1], gunR: b[0], gunL: b[1] }; };

export const RAY2 = {
  name: 'D, the Ray with arms', pieces, pose, unit: 10, origin: true, moving: true, radius: 60, flame: 9, wound: 2.4, base: { flap: 0.35, beat: 0.6, burn: 1.6, heat: 0.12, ...arms(CLAW.folded, BARREL.folded) },
  palette: EMBER,
  paints: { body: 0xb4aa95, accent: 0x7d3b38, patch: 0x8c8473, dark: 0x2c292b, metal: 0x74746f, glass: 0x140d08, soot: 0x08080a, fire: 0xffb050, lamp: 0xffb050, flesh: 0x74323c, vein: 0xffa040, mark: 0x7d3b38, heat: 0xffa040 },
};
