// Two shapes for the Hegemony's capital, in the ship kit's units (ten of the world's to one). Graphite and orange, thick sloped
// plate, square engines, guns first: the yard that built the Bombard (src/gen/shipkit/cruisers.js).
import { curve, hash, mix, SIDES, soup, strap } from './shapes.js';
import { armour, bay, brick, clutter, fireNode, gallery, mainGun, mast, pipes, smallGun, stand, terraceGun, windows } from './parts.js';
import { at, both } from './places.js';

const inBay = (zs, z, w = 2.01) => zs.some((b) => Math.abs(z - b) < w);

/** The forge's furnace at [0, y, 0]: a pot in an armoured cradle, its mouth alight and open to the sky, four feeds into it. */
function furnace(k, y, foot, r = 2.5) {
  k.drum([0, 0], [[foot, r * 1.7, r * 1.7, 'dark'], [y - 3.6, r * 1.5, r * 1.5, 'dark'], [y - 3.2, r * 1.15, r * 1.15, 'patch'], [y - 2.2, r * 1.05, r * 1.05, 'heat'], [y - 1.9, r * 1.05, r * 1.05, 'fire'], [y - 0.7, r * 1.12, r * 1.12, 'fire'], [y - 0.6, r * 1.3, r * 1.3, 'patch'], [y + 0.5, r * 1.26, r * 1.26, 'accent'], [y + 0.75, r * 1.12, r * 1.12, 'dark'], [y + 0.4, r * 0.9, r * 0.9, 'heat'], [y - 0.1, r * 0.8, r * 0.8, 'fire'], [y - 0.1, 0.02, 0.02, 'fire']], { stand: [0, 0], seg: 16, both: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39, c = Math.cos(a), s = Math.sin(a); k.rod([c * r * 1.32, y - 3.4, s * r * 1.32], [c * r * 1.36, y + 0.4, s * r * 1.36], 0.24, { seg: 5, paint: i % 2 ? 'dark' : 'patch' }); }
}
/** A claw over the furnace: a thick rib from `foot` on one flank, up and in, its end short of the middle so that the pot stays open above. */
function claw(k, s, z, pts, { w = 1.5, th = 1.1, lean = 0 } = {}) {
  const c = curve(pts.map(([x, y], i) => [s * x, y, z + lean * i])), b = strap((t) => { const p = c(t), q = c(Math.min(1, t + 0.01)), a = c(Math.max(0, t - 0.01)); return { p, face: [s * (q[1] - a[1]) * 1, -(q[0] - a[0]) * s, 0], wide: w * mix(1.2, 0.62, t), thick: th * mix(1.25, 0.6, t) }; });
  b.draw(k, { n: 9, paint: (i) => (i >= 7 ? 'accent' : 'body') });
  for (const t of [0.2, 0.45, 0.68]) b.draw(k, { t0: t - 0.05, t1: t + 0.05, n: 1, proud: 0.16, paint: () => 'patch' });
}
/** One of the two coolant stacks the forge lives by: a finned cell in a cage, a cold lamp on it. */
function coolant(k, [x, y, z]) {
  k.drum([x, 0], [[-3.0, 1.2, 1.2, 'dark'], [-1.1, 1.2, 1.2, 'patch'], [-0.95, 0.85, 0.85, 'metal'], [0.8, 0.85, 0.85, 'metal'], [0.9, 1.2, 1.2, 'accent'], [1.2, 1.1, 1.1, 'body'], [1.4, 0.6, 0.6, 'lamp'], [1.45, 0.02, 0.02, 'lamp']].map(([h, ...r]) => [y + h, ...r]), { stand: [0, z], seg: 12, both: false });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.rod([x + Math.cos(a) * 1.08, y - 1.1, z + Math.sin(a) * 1.08], [x + Math.cos(a) * 1.08, y + 1.0, z + Math.sin(a) * 1.08], 0.11, { seg: 4, paint: 'dark' }); }
}
/** The citadel, raked back: a keep of sloped plate, its bridge a slit under a brow. */
function citadel(k, [z0, z1, w, y], h, { yard = 1 } = {}) {
  const S = [[0, 1], [0.55, 1], [0.78, 0.2], [1, -1], [0, -1]], l = z1 - z0;
  const A = k.hull([[z0, w * 0.55, 0.3, 0.5, 0, y], [z0 + l * 0.24, w, h * 0.44, 0.5, 0, y], [z1 - l * 0.1, w * 1.04, h * 0.48, 0.5, 0, y], [z1, w * 0.86, h * 0.3, 0.5, 0, y]], { section: S });
  const B = k.hull([[z0 + l * 0.3, w * 0.4, 0.3, 0.5, 0, y + h * 0.42], [z0 + l * 0.46, w * 0.64, h * 0.4, 0.5, 0, y + h * 0.42], [z1 - l * 0.16, w * 0.62, h * 0.44, 0.5, 0, y + h * 0.42], [z1 - l * 0.06, w * 0.44, h * 0.2, 0.5, 0, y + h * 0.42]], { section: S });
  armour(k, A, [z0 + l * 0.26, z1 - l * 0.12], 4, [2.08, 2.9], { salt: 3 }); armour(k, A, [z0 + l * 0.26, z1 - l * 0.12], 3, [1.1, 1.9], { salt: 4 }); armour(k, A, [z0 + 0.4, z0 + l * 0.22], 2, [1.1, 2.9], { salt: 5, slant: 0.3 });
  armour(k, B, [z0 + l * 0.48, z1 - l * 0.18], 3, [2.08, 2.9], { salt: 6 });
  k.plate(A, [z0 + l * 0.42, z0 + l * 0.47], [1.05, 2.95], { rise: 0.18, both: true, paint: 'accent' });
  windows(k, A, z0 + l * 0.3, z1 - l * 0.2, 2.55, { on: 0.35, salt: 8, tall: 0.05 });
  const t = y + h * 0.86, zb = z0 + l * 0.42;
  k.box([w * 1.0, 0.45, 1.9], [0, t, zb + 0.9], { paint: 'glass', both: false, nose: [0.8, 1], cut: 0.05 });
  k.box([w * 1.24, 0.5, 2.8], [0, t + 0.44, zb + 1.2], { paint: 'body', both: false, nose: [0.8, 0.5], cut: 0.12 });
  k.box([w * 1.26, 0.14, 0.4], [0, t + 0.3, zb - 0.1], { paint: 'accent', both: false, cut: 0 });
  for (const s of SIDES) { k.box([1.0, 0.8, 1.5], [s * w * 0.68, t - 0.5, zb + 2.4], { paint: 'patch', both: false, cut: 0.12 }); k.rod([s * w * 0.68, t - 0.3, zb + 1.7], [s * w * 0.8, t - 0.1, zb - 0.2], 0.1, { seg: 5, paint: 'metal' }); }
  const ty = t + 0.6;
  k.box([0.9, 2.6 * yard, 1.1], [0, ty + 1.2 * yard, zb + 2.6], { paint: 'patch', both: false, cut: 0.15 }); k.box([4.2 * yard, 0.34, 0.5], [0, ty + 2.0 * yard, zb + 2.5], { paint: 'dark', both: false, cut: 0.05 }); k.box([2.6 * yard, 0.7, 0.24], [0, ty + 2.9 * yard, zb + 2.3], { paint: 'body', both: false, rot: [0.18, 0, 0], cut: 0.04 });
  brick(k, [0.22, 0.22, 0.22], [0, ty + 3.5 * yard, zb + 2.5], 'lamp');
  mast(k, [w * 0.4, t + 0.6, zb + 3], 2.4 * yard); mast(k, [-w * 0.36, t + 0.6, zb + 3.3], 3.1 * yard);
  clutter(k, (a, b) => [w * 0.44 * a, y + h * 0.46, mix(z0 + l * 0.62, z1 - l * 0.12, b)], 7, 33, { tall: 0.5 });
}
/** A square engine at `[x, y, 45]`: a riveted box of a nacelle, bands, its bell. */
function engine(k, [x, y, z], r, long) {
  const N = k.hull([[z - long, r * 1.1, r * 1.1, r * 1.1, x, y], [z - long * 0.7, r * 1.3, r * 1.34, r * 1.34, x, y], [z - r * 0.8, r * 1.3, r * 1.34, r * 1.34, x, y], [z - r * 0.5, r * 1.1, r * 1.14, r * 1.14, x, y]], { section: 'block', ends: ['body', 'dark'], paint: (q) => (q > z - r * 0.7 ? 'dark' : 'body') });
  for (const f of [0.78, 0.5, 0.26]) k.plate(N, [z - long * f - 0.4, z - long * f + 0.4], [-2.95, 2.95], { rise: 0.2, paint: f === 0.26 ? 'accent' : 'patch' });
  k.bell([x, y, z], r, r, { ring: 'square', both: false, still: true });
}
/** A raked stack: thick, capped, its mouth warm. */
function stack(k, [x, y, z], h, r, back = 0.35) {
  k.turned(([a, b, c]) => [x + a, y + b, z + c + b * back], () => {
    k.drum([0, 0], [[-1, r * 1.35, r * 1.5, 'patch'], [h * 0.2, r * 1.3, r * 1.45, 'body'], [h * 0.24, r, r * 1.15, 'body'], [h * 0.7, r * 0.94, r * 1.08, 'body'], [h * 0.71, r * 1.02, r * 1.16, 'accent'], [h * 0.8, r * 1.02, r * 1.16, 'accent'], [h * 0.81, r * 0.94, r * 1.08, 'dark'], [h, r * 0.98, r * 1.12, 'dark'], [h, r * 0.76, r * 0.9, 'soot'], [h - 0.6, r * 0.7, r * 0.84, 'heat'], [h - 0.6, 0.02, 0.02, 'heat']], { stand: [0, 0], ring: 'square', both: false });
  });
}
/** Closed gun ports in a row on both flanks of `h` along station `s`, each with a hood, a few lit. */
function ports(k, h, z0, z1, s, n, { salt = 0, skip = () => false } = {}) {
  for (let i = 0; i < n; i++) { const z = mix(z0, z1, (i + 0.5) / n); if (skip(z)) continue; for (const side of SIDES) { const p = h.at(z, side * s, 0.06); k.box([0.4, 0.7, 1.0], p, { paint: 'dark', both: false, cut: 0.08 }); brick(k, [0.66, 0.14, 1.3], [p[0], p[1] + 0.46, z], 'patch'); if (hash(i, salt + side) < 0.22) brick(k, [0.48, 0.12, 0.5], p, 'lamp'); } }
}

/** The stern over the engines: a grille of armoured louvres with the furnace's draught glowing in some, from `y0` to `y1`, `w` wide, at `z`. */
function louvres(k, z, y0, y1, w, n) {
  for (let i = 0; i < n; i++) { const y = mix(y0, y1, (i + 0.5) / n), hw = w * mix(1, 0.62, i / n), h = (y1 - y0) / n; k.box([hw * 2, h * 0.5, 0.7], [0, y + h * 0.2, z + 0.3], { paint: 'patch', both: false, rot: [0.4, 0, 0], cut: 0.05 }); if (i % 2 === 0) for (const s of SIDES) brick(k, [hw * 0.34, h * 0.2, 0.1], [s * hw * 0.5, y - h * 0.22, z + 0.1], 'heat'); }
  for (const x of [w * 0.02, w * 0.62]) k.box([0.5, y1 - y0, 1.0], [Math.max(x, 0.3), (y0 + y1) / 2, z + 0.3], { paint: 'dark', cut: 0.1 });
}

// ---------------------------------------------------------------------------------------------------------------------
// A, the Anvil: a broad battle deck drawn out into a horn, its bays cut into its thick flanks, on a narrow waist, on a
// spreading foot; the waist is cut through amidships and the furnace stands in the gap.

const HEAD = [[0, 1], [0.6, 1], [1, 0.38], [1, -0.4], [0.42, -1], [0, -1]]; // roof, shoulder, flank, underside, floor
const HEADS = [[-45, 0.3, 0.3, 0.3, 0, 9.6], [-42, 1.7, 1.2, 1.2, 0, 8.9], [-36, 4.8, 2.8, 2.6, 0, 7.6], [-29, 9.4, 4.8, 4.2, 0, 6.0], [-23.5, 14.4, 6.6, 5.6, 0, 4.7], [-16, 16.4, 7.4, 6.4, 0, 4.2], [-8.4, 16.4, 7.4, 6.4, 0, 4.2], [-6.6, 15.4, 6.4, 5.4, 0, 4.2]];
const TAIL = [[6.6, 15.4, 6.4, 5.4, 0, 4.2], [8.4, 16.4, 7.4, 6.4, 0, 4.2], [24, 16.4, 7.4, 6.4, 0, 4.2], [31, 14.4, 7.0, 6.6, 0, 4.0], [38, 11.8, 5.6, 6.6, 0, 3.4], [41.5, 10.8, 4.4, 6.0, 0, 3.0]];
const BAYS_A = [-20.2, -12.8, 12.8, 20.2], MOUTH_A = 16.4, SILL_A = 4.3;
export const anvilParts = [
  ...both([at('pdturret', [6.4, 11.3, -25.4], [0, 1, 0]), at('pdturret', [8.2, 11.7, 28.6], [0, 1, 0]), at('pdturret', [14.0, 11.0, 0], [0, 1, 0]), at('pdturret', [6.4, -10.9, -17], [0.3, -1, 0]), at('pdturret', [8.6, -11.0, 21], [0.3, -1, 0]), at('pdturret', [8.8, -11.2, 2], [0.3, -1, 0])]),
  ...BAYS_A.flatMap((z) => SIDES.map((s) => at('bay', [s * (MOUTH_A - 3.2), SILL_A, z], [s, 0, 0]))),
  ...both([at('engine', [2.6, -2, 45], [0, 0, 1]), at('engine', [7.8, -2, 45], [0, 0, 1])]),
  ...both([at('terracegun', [12.3, 11.3, -16.4], [0, 1, 0]), at('terracegun', [12.3, 11.3, 16.6], [0, 1, 0])]),
  at('firenode', [0, -3.4, -19], [0, 0, -1]), at('firenode', [0, -11.9, -3], [0, -1, 0]), at('firenode', [-6.4, 11.8, 21], [0, 1, 0]),
  at('coolant', [-5.8, 4.4, -5.0], [0, 1, 0]), at('coolant', [5.8, 4.4, 5.0], [0, 1, 0]), at('forge', [0, 3, 0], [0, 1, 0]),
];
export function anvil(k) {
  const cut = (e) => BAYS_A.filter((b) => b * e > 0).flatMap((b) => [b - 2, b + 2]);
  const headPaint = (z, s) => (z < -42 ? 'accent' : Math.abs(s) > 2 && Math.abs(s) < 3 && inBay(BAYS_A, z) ? null : Math.abs(s) > 3 ? 'patch' : 'body');
  const F = k.hull(HEADS, { section: HEAD, cuts: cut(-1), ends: ['accent', 'dark'], paint: headPaint }), A = k.hull(TAIL, { section: HEAD, cuts: cut(1), ends: ['dark', 'dark'], paint: headPaint });
  for (const [h, z0, z1, n, salt] of [[F, -41, -29.6, 5, 0], [F, -28.6, -8.8, 8, 20], [A, 8.8, 30.6, 9, 40], [A, 31.4, 41, 3, 60]]) {
    armour(k, h, [z0, z1], n, [0.06, 0.5], { salt, rise: 0.16, other: 0.3 }); armour(k, h, [z0, z1], n + 1, [0.55, 0.96], { salt: salt + 9, rise: 0.12, other: 0.3 });
    armour(k, h, [z0, z1], n - 1, [1.05, 1.48], { salt: salt + 1, rise: 0.18, slant: 0.1 }); armour(k, h, [z0, z1], n, [1.54, 1.96], { salt: salt + 2, rise: 0.26, slant: 0.1, other: 0.22 });
    armour(k, h, [z0, z1], n, [3.05, 3.46], { salt: salt + 3, rise: 0.22, other: 0.3 }); armour(k, h, [z0, z1], n + 1, [3.54, 3.96], { salt: salt + 4, rise: 0.16, other: 0.4 });
  }
  for (const [h, a, b, n, salt] of [[F, -40.6, -30, 4, 1], [F, -28.4, -22.8, 2, 2], [F, -17.6, -15.4, 1, 3], [F, -10.2, -8.6, 1, 4], [A, 8.6, 10.2, 1, 5], [A, 15.4, 17.6, 1, 6], [A, 22.8, 30.6, 3, 7], [A, 31.4, 41, 3, 8]]) for (const s of [[2.06, 2.47], [2.53, 2.94]]) armour(k, h, [a, b], n, s, { rise: 0.2, salt: salt + s[0], other: 0.25 });
  // Its edge, bright; the belts that bind the deck; ports between them.
  for (const [h, z0, z1, n] of [[F, -41, -8.8, 9], [A, 8.8, 41, 9]]) armour(k, h, [z0, z1], n, [1.99, 2.05], { rise: 0.3, paint: 'accent', gap: 0.06, other: 0 });
  for (const [h, zs] of [[F, [-29.1]], [A, [31]]]) for (const z of zs) { k.plate(h, [z - 0.6, z + 0.6], [0.05, 3.96], { rise: 0.55, both: true, paint: 'patch' }); k.plate(h, [z - 0.18, z + 0.18], [0.05, 3.96], { rise: 0.7, both: true, paint: 'accent' }); }
  ports(k, F, -39, -30.4, 2.5, 4, { salt: 2 }); ports(k, A, 23.4, 30, 2.5, 3, { salt: 4 }); ports(k, A, 32, 40, 2.5, 3, { salt: 6 });
  windows(k, A, 23, 40, 1.51, { on: 0.2, salt: 3, tall: 0.05 }); windows(k, F, -28, -9, 1.51, { on: 0.16, salt: 5, tall: 0.05 });
  for (const s of SIDES) for (const [i, z] of BAYS_A.entries()) bay(k, s, { x: MOUTH_A + 0.02, y: SILL_A, z, h: 3.7 }, { heavy: true, door: i === 0 || i === 3 ? 0.55 : 0.12, salt: i });
  // The horn: a spine of heavy scales along it, ribs under it.
  for (let i = 0; i < 6; i++) { const z = -41 + i * 2.3; k.plate(F, [z, z + 1.5], [-0.34, 0.34], { rise: 0.42, paint: i % 3 === 1 ? 'accent' : 'patch' }); }
  for (let i = 0; i < 6; i++) { const z = -39.6 + i * 2.7; k.plate(F, [z, z + 0.9], [3.02, 4.96], { rise: 0.5, both: true, paint: 'dark' }); }

  // The waist, cut through amidships, and the foot it stands on, its toe out under the horn.
  const W = k.hull([[-17.6, 1.4, 4.6, 3.4, 0, -4.4], [-14, 4.6, 5.2, 4.2, 0, -4.4], [-6.4, 6.8, 5.4, 4.4, 0, -4.4], [6.4, 7.0, 5.4, 4.4, 0, -4.4], [20, 7.0, 5.4, 4.4, 0, -4.4], [35, 6.4, 5.2, 4.0, 0, -4.4]], { section: [[0, 1], [1, 1], [0.84, -0.1], [1.25, -1], [0, -1]], cuts: [-6.4, 6.4], ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(z) < 6.4 ? null : Math.abs(s) > 1 && Math.abs(s) < 2 ? 'patch' : 'body') });
  const B = k.hull([[-31, 0.5, 0.6, 0.5, 0, -9.4], [-28, 3.4, 1.4, 1.4, 0, -9.3], [-20, 8.6, 2.4, 2.4, 0, -9.0], [-8, 12.0, 2.8, 3.0, 0, -8.8], [10, 12.8, 2.8, 3.0, 0, -8.8], [26, 12.0, 2.8, 2.8, 0, -8.8], [36, 8.6, 2.2, 1.8, 0, -8.6], [39.5, 5.0, 1.0, 0.8, 0, -8.4]], { section: [[0, 1], [0.56, 1], [1, -0.05], [0.95, -0.5], [0.5, -1], [0, -1]], ends: ['accent', 'dark'], paint: (z, s) => (z < -28 ? 'accent' : Math.abs(s) > 2 && Math.abs(s) < 3 ? 'dark' : Math.abs(s) > 3 ? 'patch' : 'body') });
  const q = soup();
  for (const e of [-1, 1]) { const z = e * 6.4; q.facing([0, 0, -e], [-7.0, 1, z], [7.0, 1, z], [6.0, -5.7, z], [-6.0, -5.7, z], 'dark'); }
  q.into(k);
  for (const [a, b, n, salt] of [[-14, -8.2, 2, 1], [8.2, 34, 9, 2]]) { armour(k, W, [a, b], n, [1.08, 1.92], { salt, rise: 0.16 }); armour(k, W, [a, b], n + 1, [2.06, 2.92], { salt: salt + 5, rise: 0.2 }); }
  for (const z of [-12, -8.6, 8.6, 16, 25]) k.plate(W, [z - 0.5, z + 0.5], [1.02, 2.95], { rise: 0.5, both: true, paint: 'dark' });
  armour(k, B, [-27.6, 36], 14, [0.62, 0.96], { salt: 11, rise: 0.12 }); armour(k, B, [-27.6, 36], 13, [1.06, 1.48], { salt: 12, rise: 0.22 }); armour(k, B, [-27.6, 36], 14, [1.54, 1.94], { salt: 13, rise: 0.16 });
  armour(k, B, [-27.6, 36], 9, [2.06, 2.94], { rise: 0.2, paint: 'body', salt: 14, other: 0.3 }); armour(k, B, [-27, 35], 13, [3.06, 3.94], { rise: 0.16, salt: 15, other: 0.3 }); armour(k, B, [-26, 34], 12, [4.1, 4.9], { rise: 0.12, salt: 16 });
  for (const z of [-20.4, 27]) { k.plate(B, [z - 0.5, z + 0.5], [0.6, 3.96], { rise: 0.42, both: true, paint: 'patch' }); k.plate(B, [z - 0.18, z + 0.18], [0.6, 3.96], { rise: 0.55, both: true, paint: 'accent' }); }
  pipes(k, B, 8, 34, [0.85], { r: 0.34 }); pipes(k, B, -22, -8, [0.85], { r: 0.34 });
  for (const s of SIDES) for (let i = 0; i < 5; i++) k.box([0.3, 0.5, 1.4], [s * (6.4 + 0.1), -3.6, 11 + i * 4.6], { paint: i % 2 ? 'heat' : 'soot', both: false, cut: 0.05 }); // stokeholds, some open
  // Buttresses from the foot to the deck's edge: what carries the overhang.
  for (const [z, w] of [[-17, 3.2], [-9.4, 2.4], [9.4, 2.4], [17, 3.2], [26.5, 3.2]]) {
    const hh = z < 0 ? F : A, p = hh.at(z, 3.2), b = B.at(z, 1.55), m = hh.at(z, 3.9), n = W.at(z, 2.6);
    for (const s of SIDES) { // a slab across the ship from the waist out, its outer edge leaning
      const X = ([x, y], zz) => [s * x, y, zz], q = soup(), out = [[b[0], b[1] - 0.3], [p[0], p[1] + 0.3]], inn = [[n[0], b[1] - 0.3], [m[0], m[1] + 0.3]];
      for (const e of [-1, 1]) q.facing([0, 0, e], X(out[0], z + (e * w) / 2), X(out[1], z + (e * w) / 2), X(inn[1], z + (e * w) / 2), X(inn[0], z + (e * w) / 2), 'patch');
      q.facing([s, 0, 0], X(out[0], z - w / 2), X(out[0], z + w / 2), X(out[1], z + w / 2), X(out[1], z - w / 2), 'body');
      q.into(k);
      const at2 = (t, o) => [s * (mix(out[0][0], out[1][0], t) + o), mix(out[0][1], out[1][1], t)];
      for (const [t0, t1] of [[0.06, 0.34], [0.38, 0.62], [0.66, 0.94]]) { const u = at2(t0, 0.2), v = at2(t1, 0.2), r = soup(); r.facing([s, 0, 0], [...u, z - w * 0.4], [...u, z + w * 0.4], [...v, z + w * 0.4], [...v, z - w * 0.4], t0 > 0.3 && t0 < 0.5 ? 'dark' : 'body'); r.into(k); }
    }
  }
  // The gap: the chords that carry the deck over it, the furnace, its claws.
  for (const s of SIDES) {
    k.hull([[-7.4, 1.7, 0.8, 1.0, s * 13.7, 10.1], [7.4, 1.7, 0.8, 1.0, s * 13.7, 10.1]], { section: 'block' });
    k.hull([[-7.4, 0.9, 0.7, 0.7, s * 15.0, 2.6], [7.4, 0.9, 0.7, 0.7, s * 15.0, 2.6]], { section: 'block', paint: 'patch' });
    for (let i = 0; i < 5; i++) { const z = -5 + i * 2.5; k.box([1.5, 7.2, 1.15], [s * 14.5, 6.1, z], { paint: 'body', both: false, cut: 0.25, rot: [0, 0, s * 0.1] }); k.box([0.3, 5.4, 0.5], [s * 15.4, 6.1, z], { paint: 'patch', both: false, cut: 0.05, rot: [0, 0, s * 0.1] }); } // an armoured screen, the furnace behind its bars
    k.box([0.3, 0.4, 13], [s * 15.5, 10.3, 0], { paint: 'accent', both: false, cut: 0.05 });
    for (const z of [-3.4, 3.4]) claw(k, s, z, [[8.2, -5.8], [8.6, -1], [8.0, 3.6], [5.0, 7.4]]);
    for (const e of [-1, 1]) brick(k, [0.5, 3.4, 0.1], [s * 4.4, -2.6, e * 6.33], 'heat');
  }
  furnace(k, 3, -5.6, 2.5);

  citadel(k, [21.5, 38.5, 5.8, 11.0], 10.5, { yard: 1.2 });
  for (const x of [-8.2, 8.2]) stack(k, [x, 10.2, 22.4], 7.6, 1.3, 0.42);
  k.drum([0, 0], [[9.4, 4.0, 4.0, 'patch'], [13.0, 3.7, 3.7, 'body'], [13.0, 0.1, 0.1, 'body']], { stand: [0, -14.6], ring: 'square', both: false });
  mainGun(k, [0, 11.8, -24.4], [0, 1, 0], { square: true, r: 2.1 }); mainGun(k, [0, 13.1, -14.6], [0, 1, 0], { square: true, r: 2.3, foot: 1.2 });
  mainGun(k, [0, 11.8, 15.6], [0, 1, 0], { square: true, r: 2.2 });
  for (const s of SIDES) { mainGun(k, [s * 5.9, 10.4, -31.4], [0, 1, 0], { square: true, r: 1.25, yaw: -s * 0.2, foot: 1.2 }); mainGun(k, [s * 4.0, -11.6, -10], [0, -1, 0], { square: true, r: 1.7 }); }
  mainGun(k, [0, -11.7, 13], [0, -1, 0], { square: true, r: 2.1, yaw: Math.PI });
  for (const p of anvilParts) {
    if (p.kind === 'pdturret') smallGun(k, p.pos, p.normal, { square: true, r: 0.72, yaw: -p.pos[0] * 0.05 }); if (p.kind === 'terracegun') terraceGun(k, p.pos, p.normal, { r: 1.75, yaw: -Math.sign(p.pos[0]) * 0.9 });
    if (p.kind === 'firenode') fireNode(k, p.pos, p.normal, { heavy: true }); if (p.kind === 'coolant') coolant(k, p.pos);
  }
  k.hull([[-18.8, 2.2, 2.2, 2.2, 0, -3.4], [-17.4, 2.8, 2.8, 2.8, 0, -3.4], [-12, 3.0, 3.0, 3.0, 0, -3.4]], { section: 'block', ends: ['patch', null], paint: 'patch' });
  clutter(k, (a, b) => [mix(4.6, 8.6, a), 11.5, mix(-20, -9, b)], 12, 11, { tall: 0.5 }); clutter(k, (a, b) => [mix(3.6, 8.6, a), 11.5, mix(9, 20, b)], 14, 13, { tall: 0.5 });
  louvres(k, 41.5, 0.6, 6.6, 8.6, 5);
  k.box([20, 6.4, 4], [0, -2.0, 41], { paint: 'patch', both: false, cut: 0.9 });
  for (const x of [-7.8, -2.6, 2.6, 7.8]) engine(k, [x, -2, 45], 1.95, 8);
}

// ---------------------------------------------------------------------------------------------------------------------
// B, the Axe: an ironclad. Two axe heads for a prow, a cleft between them, a sloped roof stepping up to a high castle
// aft, a deep keel, and a second cleft across its back with the furnace down in it.

const IRON = [[0, 1], [0.24, 1], [0.86, 0.12], [1, -0.02], [1, -0.62], [0.5, -1], [0, -1]]; // ridge, sloped roof, shoulder, upright flank, bilge, floor
const FORE = [[-31, 9.0, 5.4, 5.2, 0, -0.6], [-26, 12.0, 6.8, 6.4, 0, -0.4], [-20, 14.6, 8.2, 7.2, 0, -0.2], [-12, 14.8, 9.4, 7.4, 0, 0], [-8, 13.0, 9.8, 7.4, 0, 0], [-6, 11.6, 9.2, 7.4, 0, 0]];
const AFT = [[6, 11.6, 10.0, 7.4, 0, 0], [8, 13.0, 11.2, 7.4, 0, 0], [12, 14.8, 11.6, 7.4, 0, 0], [22, 14.8, 12.4, 7.4, 0, 0], [30, 13.6, 11.4, 7.0, 0, 0], [38, 11.6, 7.6, 6.0, 0, 0], [41, 11, 5.6, 5.4, 0, 0]];
const BLADE = [[-43.4, 0.12, 12.6, 14.2, 5.4, 0], [-41.6, 0.7, 12.0, 13.6, 5.7, 0], [-38, 1.7, 10.4, 11.8, 6.4, 0], [-33, 2.7, 8.6, 9.6, 7.2, 0], [-27, 3.8, 7.6, 8.0, 7.9, 0], [-18, 3.6, 7.0, 7.4, 7.6, 0]];
const AXE = [[0, 1], [0.34, 1], [0.86, 0.66], [1, 0.26], [1, -0.18], [0.9, -0.58], [0.34, -1], [0, -1]];
/** The axes' edge is a bow: its horns swept back. */
const rake = ([x, y, z]) => [x, y, z + Math.min(1, Math.max(0, (-24 - z) / 14)) * (0.034 * y * y - 1.6)];
const BAYS_X = [-19.6, -12.4, 12.8, 20], MOUTH_X = 14.7;
export const axeParts = [
  ...both([at('pdturret', [8.0, 5.2, -21.4], [0.62, 1, 0]), at('pdturret', [10.4, 6.0, 26.4], [0.7, 1, 0]), at('pdturret', [11.0, 3.6, 0], [0, 1, 0]), at('pdturret', [10.6, -7.0, -20], [0.5, -1, 0]), at('pdturret', [11.0, -6.7, 20], [0.5, -1, 0]), at('pdturret', [8.6, -7.4, 0], [0, -1, 0])]),
  ...BAYS_X.flatMap((z) => SIDES.map((s) => at('bay', [s * (MOUTH_X - 3.2), -2.4, z], [s, 0, 0]))),
  ...both([at('engine', [2.6, -2, 45], [0, 0, 1]), at('engine', [7.8, -2, 45], [0, 0, 1])]),
  ...both([at('terracegun', [12.6, 4.4, -15.8], [0, 1, 0]), at('terracegun', [12.6, 4.8, 16.4], [0, 1, 0])]),
  at('firenode', [0, -1.0, -32.2], [0, 0, -1]), at('firenode', [0, -16.4, 2], [0, -1, 0]), at('firenode', [-6.4, 9.3, 21.5], [0, 1, 0]),
  at('coolant', [-6.2, 4.4, -4.6], [0, 1, 0]), at('coolant', [6.2, 4.4, 4.6], [0, 1, 0]), at('forge', [0, 3, 0], [0, 1, 0]),
];
export function axe(k) {
  const paint = (z, s) => (Math.abs(s) > 3 && Math.abs(s) < 4 && inBay(BAYS_X, z) ? null : Math.abs(s) > 2 && Math.abs(s) < 3 ? 'dark' : Math.abs(s) > 4 ? 'patch' : 'body');
  const cut = (e) => BAYS_X.filter((b) => b * e > 0).flatMap((b) => [b - 2, b + 2]);
  const F = k.hull(FORE, { section: IRON, cuts: cut(-1), ends: ['dark', 'dark'], paint }), A = k.hull(AFT, { section: IRON, cuts: cut(1), ends: ['dark', 'dark'], paint });
  // Scales down the roof: three rows lapped like slates, thick at the foot.
  for (const [h, z0, z1, n, salt] of [[F, -30.4, -8.2, 7, 0], [A, 8.2, 40.4, 11, 30]]) {
    for (const [j, s] of [[1.04, 1.34], [1.38, 1.66], [1.7, 1.97]].entries()) armour(k, h, [z0, z1], n - j, s, { salt: salt + j, rise: 0.14 + j * 0.07, slant: 0.12, other: 0.2 });
    armour(k, h, [z0, z1], n, [0.1, 0.92], { salt: salt + 5, rise: 0.16, other: 0.35 });
    armour(k, h, [z0, z1], n - 2, [2.12, 2.88], { salt: salt + 6, rise: 0.12, paint: 'patch' });
    armour(k, h, [z0, z1], n - 1, [4.08, 4.92], { salt: salt + 7, rise: 0.18, other: 0.35 });
  }
  for (const [h, a, b, n, salt] of [[F, -30.4, -22.2, 2, 1], [F, -17.2, -14.8, 1, 2], [F, -10, -6.4, 1, 3], [A, 6.4, 10.4, 1, 4], [A, 15.2, 17.6, 1, 5], [A, 22.4, 40.4, 5, 6]]) for (const s of [[3.06, 3.48], [3.54, 3.94]]) armour(k, h, [a, b], n, s, { rise: 0.18, salt: salt + s[0] });
  for (const [h, zs] of [[F, [-27.6, -9.4]], [A, [9.4, 25.4, 37]]]) for (const z of zs) { k.plate(h, [z - 0.55, z + 0.55], [1.02, 2.0], { rise: 0.62, both: true, paint: 'patch' }); k.plate(h, [z - 0.16, z + 0.16], [1.02, 2.0], { rise: 0.76, both: true, paint: 'accent' }); }
  ports(k, A, 26, 38, 3.5, 4, { salt: 3 }); ports(k, F, -30, -23, 3.5, 2, { salt: 5 });
  windows(k, A, 26, 38, 1.68, { on: 0.2, salt: 2, tall: 0.05 }); windows(k, F, -30, -20, 1.68, { on: 0.16, salt: 4, tall: 0.05 });
  for (const s of SIDES) for (const [i, z] of BAYS_X.entries()) bay(k, s, { x: MOUTH_X + 0.05, y: -2.4, z, h: 3.6 }, { heavy: true, door: i === 0 || i === 3 ? 0.55 : 0.12, salt: i });

  // The cleft: its floor, its walls, the furnace, the ribs that reach over it.
  const q = soup();
  const M = k.hull([[-6.4, 10.4, 2.0, 7.4, 0, 0], [6.4, 10.4, 2.0, 7.4, 0, 0]], { section: 'block', paint: (z, s) => (Math.abs(s) < 1 ? 'soot' : 'patch') });
  armour(k, M, [-6, 6], 4, [1.06, 1.94], { rise: 0.18, salt: 4 });
  for (const e of [-1, 1]) for (const s of SIDES) for (let i = 0; i < 4; i++) { const y = 2.6 + i * 1.15; q.facing([0, 0, -e], [s * 1.6, y, e * 5.95], [s * (5 - i * 0.6), y, e * 5.95], [s * (5 - i * 0.6), y + 0.42, e * 5.95], [s * 1.6, y + 0.42, e * 5.95], 'heat'); }
  q.into(k);
  for (const s of SIDES) { for (const z of [-4.2, 0, 4.2]) claw(k, s, z, [[11.2, -4.4], [11.4, 1.5], [9.8, 6.4], [6.2, 10.2]], { w: 1.7, th: 1.3 }); k.rod([s * 10.8, 3.4, -6.4], [s * 10.8, 3.4, 6.4], 0.42, { seg: 6, paint: 'accent' }); k.rod([s * 9.2, 1.9, -6], [s * 9.2, 1.9, 6], 0.5, { seg: 6, paint: 'metal' }); }
  furnace(k, 3, 0, 2.5);

  // The prow: two blades, their cutting edges bright, a cleft between them deep enough to hide a frigate's bow.
  k.turned(rake, () => {
    const B = k.hull(BLADE, { section: AXE, both: true, cuts: [-42.4], ends: ['accent', null], paint: (z, s) => (z < -42.4 ? 'accent' : 'body') });
    for (const [s, n, salt] of [[[1.08, 1.92], 4, 1], [[2.06, 2.48], 5, 2], [[2.54, 2.94], 5, 3], [[3.08, 3.92], 4, 4], [[-1.92, -1.08], 4, 5], [[-2.94, -2.06], 4, 6], [[-3.92, -3.08], 4, 7], [[0.1, 0.9], 5, 8]]) armour(k, B, [-41.2, -19], n + 1, s, { salt, rise: 0.2, other: 0.22 });
    for (const z of [-36.4, -28]) { k.plate(B, [z - 0.45, z + 0.45], [0.05, 6.95], { rise: 0.45, both: true, paint: 'patch' }); }
    k.plate(B, [-28.15, -27.85], [0.05, 6.95], { rise: 0.6, both: true, paint: 'accent' });
    for (let i = 0; i < 9; i++) { const s = 1.3 + i * 0.55; k.plate(B, [-42.1, -40.8], [s + 0.1, s + 0.2], { rise: 0.3, both: true, paint: 'patch' }); } // the edge's shoes
    for (const s of [2.3, 4.7]) { k.plate(B, [-35.2, -29.2], [s - 0.16, s + 0.16], { rise: 0.4, both: true, paint: 'dark' }); for (let i = 0; i < 5; i++) k.plate(B, [-34.9 + i * 1.15, -34.4 + i * 1.15], [s - 0.22, s + 0.22], { rise: 0.55, both: true, paint: 'patch' }); } // gills down its cheeks
  });
  for (const y of [-5.2, 3.6]) k.rod([-6, y, -32.4], [6, y, -32.4], 0.9, { seg: 8, paint: 'patch' });
  for (const s of SIDES) for (let i = 0; i < 3; i++) brick(k, [0.14, 0.9, 1.6], [s * 4.6, -2 + i * 2, -35], 'lamp');
  k.box([8, 7, 3], [0, -1, -30.6], { paint: 'dark', both: false, cut: 0.6 });

  // Its floor and bilges: strakes, sea chests, the pipes between them. The keel.
  for (const [hh, a, b] of [[F, -29, -7], [A, 7, 39]]) { armour(k, hh, [a, b], 6, [5.1, 5.9], { rise: 0.2, salt: 51, other: 0.4 }); pipes(k, hh, a, b, [5.3], { r: 0.26, off: 0.24 }); for (let z = a + 2; z < b - 1; z += 4.4) k.plate(hh, [z, z + 0.7], [4.02, 5.98], { rise: 0.36, both: true, paint: 'dark' }); }
  const KL = k.hull([[-29, 0.3, 1, 1.4, 0, -6], [-20, 1.8, 1, 5.4, 0, -6], [-6, 3.2, 1, 9.2, 0, -6], [10, 3.4, 1, 10.2, 0, -6], [22, 2.8, 1, 8.6, 0, -6], [34, 1.5, 1, 3.0, 0, -6], [39, 0.8, 1, 0.6, 0, -6]], { section: [[0, 1], [1, 1], [1, -0.2], [0.42, -1], [0, -1]], ends: ['accent', 'dark'], paint: (z, s) => (Math.abs(s) > 2 ? 'patch' : 'body') });
  armour(k, KL, [-19, 33], 13, [1.35, 1.94], { rise: 0.18, salt: 3 }); armour(k, KL, [-19, 33], 11, [2.06, 2.9], { rise: 0.16, salt: 5, other: 0.4 });
  for (const z of [-12, 2, 16]) k.plate(KL, [z - 0.6, z + 0.6], [-3.4, 3.4], { rise: 0.5, paint: z === 2 ? 'accent' : 'patch' });
  pipes(k, KL, -16, 30, [1.24], { r: 0.26 });

  citadel(k, [17, 33, 4.6, 11.8], 8.2, { yard: 1.05 });
  for (const x of [-4.6, 4.6]) stack(k, [x, 10.4, 11.2], 7.6, 1.25, 0.42);
  // Its guns: two forward stepping up the roof, one abaft the keep, one on each blade, two on the shoulders, two on the keel.
  for (const [z, y, r] of [[-22.6, 8.0, 1.9], [-13.2, 9.7, 2.3]]) { k.drum([0, 0], [[y - 2, r * 1.75, r * 1.75, 'patch'], [y + 0.4, r * 1.6, r * 1.6, 'body'], [y + 0.4, 0.1, 0.1, 'body']], { stand: [0, z], ring: 'square', both: false }); mainGun(k, [0, y + 0.5, z], [0, 1, 0], { square: true, r }); }
  mainGun(k, [0, 9.4, 36.6], [0, 1, 0], { square: true, r: 1.8, yaw: Math.PI, foot: 1.6 });
  for (const s of SIDES) { mainGun(k, [s * 7.7, 7.6, -27.4], [0, 1, 0], { square: true, r: 1.3, foot: 1.2 }); mainGun(k, [s * 9.0, 7.0, 34], [0.4 * s, 1, 0], { square: true, r: 1.2, yaw: -s * 1.2, foot: 1.4 }); mainGun(k, [s * 8.2, -7.4, -10], [0.25 * s, -1, 0], { square: true, r: 1.7 }); }
  for (const p of axeParts) {
    if (p.kind === 'pdturret') smallGun(k, p.pos, p.normal, { square: true, r: 0.72, yaw: -p.pos[0] * 0.05 }); if (p.kind === 'coolant') coolant(k, p.pos);
    if (p.kind === 'terracegun') { // in a wedge of a casemate let into the slope
      const s = Math.sign(p.pos[0]), [x, y, z] = p.pos, C = k.hull([[z - 6.4, 0.7, 0.4, 2.5, x - s * 1.6, y - 1.6], [z - 2.6, 2.5, 0.1, 4, x - s * 0.4, y], [z + 2.6, 2.5, 0.1, 4, x - s * 0.4, y], [z + 5.6, 1.0, 0.4, 2.5, x - s * 1.6, y - 1.4]], { section: [[0, 1], [0.8, 1], [1, -0.02], [1.06, -1], [0, -1]] });
      for (const e of [-1, 1]) armour(k, C, [z - 2.4, z + 2.4], 2, e > 0 ? [2.1, 2.9] : [-2.9, -2.1], { both: false, rise: 0.2, salt: 3 });
      k.plate(C, [z - 2.5, z + 2.5], [1.1, 1.9], { rise: 0.12, paint: 'accent' }); k.plate(C, [z - 2.5, z + 2.5], [-1.9, -1.1], { rise: 0.12, paint: 'accent' });
      terraceGun(k, p.pos, p.normal, { r: 1.75, yaw: -s * 0.9 }); }
    if (p.kind === 'firenode') fireNode(k, p.pos, p.normal, { heavy: true });
  }
  louvres(k, 41, 1.6, 5.2, 6.6, 3);
  k.box([21.4, 7.0, 4], [0, -2.0, 40.6], { paint: 'patch', both: false, cut: 0.9 });
  for (const x of [-7.8, -2.6, 2.6, 7.8]) engine(k, [x, -2, 45], 1.95, 8);
}
