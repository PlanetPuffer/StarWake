// The Compact's ground vehicles, the second round, for its pictures only (docs/superpowers/specs/2026-12-26-ground-war-design.md, section 7a): the owner did not
// like the needles of the first. Three shapes of its light and heavy hull, broad and without a point, each with a ring; what stands on the ring in the
// Compact's own make; its crawler in the shape picked. Lengths are the game's; -z is the front.
import { VEHICLE_PAINTS } from '../../../src/gen/palettes.js';
import { TAU, slab, solid } from '../../../src/gen/shipkit/groundparts.js';
import { bench, ease, lifts, posed, tracker, yaws } from '../../../src/gen/shipkit/vehicleparts.js';
import { SHEET, flares, halo } from './vehicles.js';

/** Flat armour that folds to a chine low down each flank. */
const FOLD = [[0, 1], [0.5, 0.97], [0.74, 0.78], [1, 0.02], [0.95, -0.42], [0.7, -1], [0, -1]];
const RING = 1.4; // how far along z its ring stands, in every one
/** The two sizes: half the width and length, how high the deck is, the ring's half, and how thick what lies on it is. */
const LIGHT = { W: 5.6, L: 8.5, D: 3.35, r: 1.9, u: 1 }, HEAVY = { W: 7.8, L: 13.4, D: 4.4, r: 3.1, u: 1.42 };
/** A folded body through `rows` ([share of L, of W, how full], bow to stern), from `under` to `top`. */
const folded = (b, { W, L, z0 = 0, under, top, rows, o = {} }) => { const mid = under + (top - under) * 0.42; return b.hull(rows.map(([q, w, t]) => [z0 + q * L, W * w, (top - mid) * t, (mid - under) * (0.4 + 0.6 * t), 0, mid]), { section: FOLD, steps: 1, ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) > 3.6 ? 'dark' : 'body'), ...o }); };
/** The ring that takes a weapon, its light round it. */
const ring = (b, { D, r }) => b.drum([0, 0], [[D - 0.7, r * 1.2, r * 1.2, 'dark'], [D, r * 1.14, r * 1.14, 'metal'], [D + 0.06, r * 1.0, r * 1.0, 'lamp'], [D + 0.1, r * 0.9, r * 0.9, 'dark'], [D + 0.02, r * 0.86, r * 0.86, 'soot'], [D + 0.02, r * 0.5, r * 0.5, 'metal'], [D + 0.16, r * 0.42, r * 0.42, 'dark'], [D + 0.16, 0.001, 0.001, 'dark']], { seg: 24, both: false, stand: [0, RING] });
/** A lift fan sunk in a square shoulder of armour, looked down into: blades over blue light; more of it under its foot. */
function fan(b, x, z, r, h, u) {
  b.box([r * 2.3, h - 0.9 * u, r * 2.7], [x, (h + 0.9 * u) / 2, z], { cut: 0.42 * u, nose: [0.84, 0.72], tail: [0.86, 0.78], drop: [-0.12 * u, -0.06 * u] }); b.bl([r * 1.7, 0.5 * u, r * 2.0], [x, 0.8 * u, z], { paint: 'dark' }); b.bl([r * 1.3, 0.14 * u, r * 1.6], [x, 0.52 * u, z], { paint: 'vein' });
  b.box([0.5 * u, h * 0.42, r * 1.7], [x + r * 1.14, h * 0.56, z], { paint: 'patch', cut: 0.16 * u }); b.bl([0.16 * u, 0.2 * u, r * 0.9], [x + r * 1.14 + 0.26 * u, h * 0.6, z], { paint: 'lamp' });
  b.drum([x, 0], [[h - 0.3 * u, r * 0.98, r * 0.98, 'dark'], [h + 0.12 * u, r * 0.96, r * 0.96, 'patch'], [h + 0.12 * u, r * 0.8, r * 0.8, 'dark'], [h - 0.02 * u, r * 0.78, r * 0.78, 'vein'], [h - 0.02 * u, 0.001, 0.001, 'vein']], { seg: 22, both: true, stand: [0, z] });
  for (let i = 0; i < 4; i++) b.bl([r * 1.56, 0.1 * u, r * 0.3], [x, h + 0.03 * u, z], { rot: [0, (i * TAU) / 8 + 0.2, 0], paint: 'dark' });
  b.drum([x, 0], [[h - 0.05 * u, r * 0.24, r * 0.24, 'patch'], [h + 0.16 * u, r * 0.2, r * 0.2, 'accent'], [h + 0.16 * u, 0.001, 0.001, 'accent']], { seg: 10, both: true, stand: [0, z] });
}
/** A wide slot across the stern with its fire in it. */
const sternSlot = (b, w, y, z, u) => b.vent([w, 0.7 * u], [0, y, z], { rot: [0, Math.PI, 0], slats: 0, deep: 0.5, frame: 'metal', both: false });

// ---------- A. a broad shield on four fans ----------
function shield(k, S) {
  const b = bench(k), { W, L, D, u } = S;
  const h = folded(b, { W, L, under: 0.9 * u, top: D, rows: [[-1, 0.34, 0.42], [-0.95, 0.44, 0.66], [-0.6, 0.72, 0.94], [-0.18, 0.98, 1], [0.5, 1, 1], [0.86, 0.84, 0.9], [1, 0.66, 0.6]] });
  b.plate(h, [-L * 0.93, -L * 0.62], [0, 1.9], { rise: 0.12, lift: 0.12, both: true, slant: 0.4 }); b.plate(h, [-L * 0.56, -L * 0.42], [0, 2.9], { rise: 0.1, lift: 0.1, both: true, paint: 'accent' });
  b.plate(h, [-L * 0.36, L * 0.04], [1.2, 2.9], { rise: 0.12, lift: 0.12, both: true, slant: 0.5, paint: 'patch' }); b.plate(h, [L * 0.62, L * 0.84], [0, 1.9], { rise: 0.12, both: true, paint: 'patch' });
  const r = 1.8 * u;
  for (const z of [-0.52, 0.72]) { fan(b, W * 0.74, z * L, r, D * 0.94, u); b.box([W * 0.52, D * 0.44, r * 1.7], [W * 0.52, D * 0.56, z * L], { cut: 0.34 * u }); }
  // Its eyes: a band of glass across the bow, a brow over it.
  b.box([W * 0.56, 0.46 * u, 0.5 * u], [0, D * 0.62, -L * 0.985], { both: false, paint: 'lamp', cut: 0.1 }); b.box([W * 0.7, 0.36 * u, 1.3 * u], [0, D * 0.79, -L * 0.93], { both: false, paint: 'accent', cut: 0.12 });
  for (const q of [-0.05, 0.2]) b.bl([0.3 * u, 0.36 * u, L * 0.2], [W * 0.95, D * 0.45, q * L], { paint: 'lamp' });
  sternSlot(b, W * 0.8, D * 0.56, L + 0.04, u); ring(b, S);
  b.box([W * 0.3, 0.5 * u, 1.3 * u], [0, D + 0.05, L * 0.74], { both: false, paint: 'dark', cut: 0.16 * u });
  if (u > 1) { tracker(b, [0, D + 0.25, -L * 0.42], 1.45, [0.7, 0.7]); b.box([W * 0.62, 1.4, 4.6], [0, D + 0.5, L * 0.62], { both: false, cut: 0.4, nose: [0.9, 0.5], tail: [0.8, 0.7] }); b.vent([W * 0.44, 1.8], [0, D + 1.16, L * 0.62], { rot: [Math.PI / 2, 0, 0], slats: 4, deep: 0.2, both: false }); }
}

// ---------- B. a ring round its gun ----------
function hoop(k, S) {
  const b = bench(k), { W, L, D, u } = S, z0 = 0.4 * u, T = 2.5 * u, R = L * 0.9, n = 14;
  // The ring's core, dark, light under it and round its inside; armour laid on it in broad pieces with a gap between each.
  const row = (y, q, paint) => [y, W + q, R + q, paint];
  b.drum([0, 0], [row(0.9 * u, -T, 'dark'), row(0.6 * u, -T * 0.66, 'vein'), row(0.6 * u, -T * 0.4, 'dark'), row(1.1 * u, -0.3 * u, 'dark'), row(D * 0.6, -0.3 * u, 'dark'), row(D * 0.84, -T * 0.4, 'dark'), row(D * 0.8, -T * 0.86, 'vein'), row(D * 0.6, -T * 0.94, 'dark'), row(0.9 * u, -T, 'dark')], { seg: 42, both: false, stand: [0, z0] });
  const at = (a, q) => [Math.sin(a) * (W + q), Math.cos(a) * (R + q)];
  for (let i = 0; i < n; i++) {
    const a0 = ((i + 0.05) / n) * TAU, a1 = ((i + 0.95) / n) * TAU, shape = [[1.0 * u, 0], [D * 0.6, 0.22 * u], [D * 0.86, -0.36 * u], [D * 0.98, -T * 0.42]];
    const rows = shape.map(([y, q]) => [at(a0, q), at(a1, q), at(a1, -T * 0.8), at(a0, -T * 0.8)].map(([x, z]) => [x, y, z + z0]));
    solid(b, rows, { paint: i % 7 === 3 ? 'patch' : 'body', ends: ['dark', 'body'] });
  }
  // Its hub, and the four arms that hold it.
  b.drum([0, 0], [[0.8 * u, 0.001, 0.001, 'vein'], [0.8 * u, S.r, S.r, 'vein'], [0.7 * u, S.r * 1.2, S.r * 1.2, 'dark'], [D - 0.4, S.r * 1.2, S.r * 1.2, 'dark']], { seg: 20, both: false, stand: [0, RING] });
  for (const s of [-1, 1]) { const [px, pz] = [W * 0.72, z0 + R * s * 0.56]; b.box([1.5 * u, 1.1 * u, Math.hypot(px, pz - RING)], [px / 2, D * 0.62, (pz + RING) / 2], { rot: [0, Math.atan2(px, pz - RING), 0], paint: 'patch', cut: 0.24 * u }); }
  const p = folded(b, { W: W * 0.52, L: L * 0.24, z0: -L * 0.84, under: 0.8 * u, top: D * 1.1, rows: [[-1, 0.66, 0.5], [-0.8, 0.86, 0.8], [-0.2, 1, 1], [0.7, 1, 1], [1, 0.8, 0.8]] });
  b.plate(p, [-L * 0.9, -L * 0.7], [0, 1.9], { rise: 0.1, lift: 0.1, both: true, paint: 'accent' }); b.box([W * 0.56, 0.5 * u, 0.5 * u], [0, D * 0.66, -L * 1.07], { both: false, paint: 'lamp', cut: 0.1 });
  const e = folded(b, { W: W * 0.74, L: L * 0.2, z0: L * 0.9, under: 0.8 * u, top: D * 1.08, rows: [[-1, 0.8, 0.86], [-0.5, 1, 1], [0.5, 1, 1], [1, 0.84, 0.7]] });
  b.plate(e, [L * 0.78, L * 0.96], [0, 1.9], { rise: 0.1, both: true, paint: 'patch' });
  sternSlot(b, W * 0.9, D * 0.55, L * 1.1 + 0.04, u); ring(b, S);
  if (u > 1) tracker(b, [0, D + 0.8, -L * 0.8], 1.45, [0.7, 0.7]);
}

// ---------- C. a turtle's back: broad plates, each over the next ----------
/** An arched back over upright flanks. */
const ARCH = [[0, 1], [0.36, 0.94], [0.68, 0.72], [0.92, 0.3], [1, -0.2], [0.98, -0.7], [0.8, -1], [0, -1]];
function turtle(k, S, n) {
  const b = bench(k), { W, L, u } = S, D = S.D + 0.75 * u;
  // What it rides on: a dark shoe with blue light all round its foot.
  folded(b, { W: W * 0.9, L: L * 0.96, under: 0.55 * u, top: 2.3 * u, rows: [[-1, 0.6, 0.7], [-0.86, 0.84, 1], [-0.5, 1, 1], [0.6, 1, 1], [0.9, 0.86, 1], [1, 0.7, 0.8]], o: { paint: () => 'dark' } });
  b.box([0.34 * u, 0.3 * u, L * 1.3], [W * 0.88, 0.9 * u, 0], { paint: 'lamp', cut: 0 }); b.box([W * 0.9, 0.3 * u, 0.3 * u], [0, 1.0 * u, -L * 0.93], { paint: 'lamp', cut: 0, both: false });
  // Under the plates, a dark body that shows between them, and light with it.
  const mid = 1.9 * u, high = D - mid, len = (2 * L) / n;
  b.hull([[-0.8, 0.8, 0.7], [-0.4, 0.94, 0.9], [0.5, 0.94, 0.9], [0.85, 0.8, 0.72]].map(([q, a, c]) => [q * L, W * a, high * c, 0.7 * u, 0, mid]), { section: ARCH, steps: 1, ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) > 2 ? 'dark' : 'vein') });
  // The plates, bow to stern: each rises to a lip at its rear and stands clear of the next.
  for (let i = 0; i < n; i++) {
    const z0 = -L + i * len, front = i === 0, back = i === n - 1, arch = Math.sin(Math.PI * (0.22 + (0.56 * i) / (n - 1)));
    const w = W * (0.8 + 0.22 * arch), t = high * (0.72 + 0.3 * arch), at = (q, a, c) => [z0 + q * len, w * a, t * c, 0.95 * u, 0, mid];
    const keys = front ? [at(0, 0.5, 0.3), at(0.1, 0.68, 0.62), at(0.5, 0.92, 0.92), at(0.9, 1.02, 1.03)] : back ? [at(0, 0.94, 0.9), at(0.4, 1, 1), at(0.8, 0.9, 0.84), at(0.98, 0.74, 0.5)] : [at(0, 0.93, 0.9), at(0.86, 1.03, 1.05), at(0.9, 1.02, 1.0)];
    const lip = z0 + len * (back ? 2 : 0.7), h = b.hull(keys, { section: ARCH, steps: 1, ends: ['dark', 'dark'], cuts: back ? [] : [lip], paint: (z, s) => (Math.abs(s) > 5 ? 'dark' : z > lip ? (front ? 'accent' : 'patch') : 'body') });
    if (front) { b.box([W * 0.78, 0.6 * u, 0.9 * u], [0, mid + t * 0.4, z0 + 0.1 * len], { both: false, paint: 'lamp', cut: 0.12 }); b.box([W * 0.86, 0.5 * u, 1.5 * u], [0, mid + t * 0.7, z0 + 0.2 * len], { both: false, cut: 0.2, paint: 'body' }); }
    else b.plate(h, [z0 + len * 0.14, z0 + len * 0.56], [2.1, 3.9], { rise: 0.12, lift: 0.12, both: true, slant: 0.2, paint: i % 2 ? 'patch' : 'body' });
    if (back) b.vent([1.9 * u, 1.1 * u], [w * 0.3, mid + t * 1.0, z0 + len * 0.42], { rot: [Math.PI / 2, 0, 0], slats: 3, deep: 0.2 });
  }
  sternSlot(b, W * 0.8, D * 0.5, L * 0.99, u); ring(b, { ...S, D: D + 0.12 });
  if (u > 1) tracker(b, [0, D - 0.2, -L * 0.56], 1.45, [0.7, 0.7]);
}

/** Each shape: its two hulls, and how much higher than the ring's own height a weapon stands on it. */
const HULLS = {
  A: { light: (k) => shield(k, LIGHT), heavy: (k) => shield(k, HEAVY), up: 0 },
  B: { light: (k) => hoop(k, LIGHT), heavy: (k) => hoop(k, HEAVY), up: 0 },
  C: { light: (k) => turtle(k, LIGHT, 4), heavy: (k) => turtle(k, HEAVY, 5), up: 0.75 },
};

// ---------- what stands on the ring, in the Compact's make ----------
/** The tank's split gun, as it was, but for its points: two square rails with the charge between them, on a broad house with no fins. */
function cannon(k, e) {
  const b = bench(k), { box, bl, move, plate, hull, vent, rod } = b, y = 4.0 + e;
  move([0, 3.4 + e, RING], yaws(0), () => {
    rod([0, 3.3 + e, RING], [0, 3.8 + e, RING], 1.8, { both: false, seg: 18, paint: 'metal' });
    const h = hull([[-3.0, 1.9, 0.6, 0.3], [-1.8, 2.7, 1.15, 0.5], [2.8, 3.3, 1.4, 0.5], [4.6, 2.9, 1.15, 0.4], [5.4, 2.2, 0.7, 0.3]].map((r) => [...r, 0, y]), { section: FOLD, steps: 1, ends: ['dark', 'dark'] });
    plate(h, [-1.5, 1.0], [0.9, 2.8], { rise: 0.12, both: true, slant: 0.4, paint: 'patch' }); plate(h, [1.4, 3.4], [0.9, 2.8], { rise: 0.12, both: true, slant: 0.4 }); plate(h, [3.6, 4.4], [-1.9, 1.9], { rise: 0.1, paint: 'accent' });
    box([1.1, 1.0, 3.0], [3.15, y + 0.05, 2.4], { cut: 0.24, nose: [0.8, 0.7], paint: 'patch' }); bl([0.14, 0.3, 1.6], [3.72, y + 0.1, 2.3], { paint: 'lamp' });
    move([0, y + 0.1, -1.6], lifts(0, 1.1), () => {
      box([2.6, 1.3, 2.4], [0, y + 0.1, -3.4], { both: false, cut: 0.24, nose: [0.9, 0.8], paint: 'patch' });
      box([0.62, 1.1, 8.0], [0.86, y + 0.1, -8.2], { cut: 0.16, both: true }); box([0.74, 1.3, 1.3], [0.88, y + 0.1, -12.2], { cut: 0.2, both: true, paint: 'accent' });
      bl([0.9, 0.56, 7.6], [0, y + 0.14, -8.0], { both: false, paint: 'vein' });
      for (const q of [-5.4, -7.6, -9.8]) { box([2.9, 1.36, 0.9], [0, y + 0.1, q], { both: false, paint: 'dark', cut: 0.24 }); bl([1.1, 0.16, 0.5], [0, y + 0.84, q], { both: false, paint: 'accent' }); }
    });
    tracker(b, [0, y + 1.4, 2.2], 1.25, [0.6, 0.6]);
    vent([2.6, 0.5], [0, y + 0.36, 5.42], { rot: [0, Math.PI, 0], slats: 0, frame: 'metal' });
  });
}
/** The flak tank's two hands of five, as they were, but for their points: each hand's barrels lie side by side in one shroud and end square. */
function quick(k, e, z = RING) {
  const b = bench(k), { box, bl, move, rod, barrel, vent } = b, y = 5.3 + e;
  move([0, 3.4 + e, z], yaws(0), () => {
    rod([0, 3.3 + e, z], [0, 4.0 + e, z], 1.9, { both: false, seg: 18, paint: 'metal' }); box([3.4, 2.6, 4.4], [0, y - 0.3, z + 0.6], { both: false, cut: 0.4, nose: [0.8, 0.8] }); box([2.2, 0.5, 2.4], [0, y + 1.1, z + 0.9], { both: false, cut: 0.14, paint: 'accent' });
    vent([2.0, 0.9], [0, y - 0.1, z + 2.86], { rot: [0, Math.PI, 0], slats: 3 }); bl([1.6, 0.36, 0.3], [0, y + 0.3, z - 1.55], { both: false, paint: 'lamp' });
    move([0, y, z], lifts(0, 0.5), () => {
      rod([1.0, y, z], [2.6, y, z], 0.8, { both: true, seg: 12, paint: 'dark' });
      box([3.9, 1.5, 3.6], [3.9, y, z - 0.4], { cut: 0.36, nose: [0.96, 0.8], tail: [0.8, 0.7] }); box([4.05, 1.62, 0.7], [3.9, y, z - 1.4], { cut: 0.36, paint: 'accent' }); box([3.6, 1.2, 1.4], [3.9, y, z - 2.7], { cut: 0.3, paint: 'dark' });
      for (let i = 0; i < 5; i++) barrel([2.42 + i * 0.74, y], z - 5.9, z - 3.1, [[0, 0.35, 'accent'], [0.24, 0.35, 'dark'], [0.26, 0.3, 'metal'], [1, 0.3, 'metal']], 0.18, { seg: 8, deep: 0.4 });
      bl([3.0, 0.2, 0.4], [3.9, y + 0.78, z + 0.5], { paint: 'lamp' });
    });
  });
}
/** The rack: the Hegemony's twelve rockets in a smooth case that stands up over the stern (`act`). */
function rack(k, e) {
  const b = bench(k), { box, bl, move, pair, rod, drum, vent } = b, y = 5.7 + e, Z = RING + 1.2;
  move([0, 3.4 + e, RING], yaws(0), () => {
    drum([0, 0], [[y - 2.3, 2.0, 2.0, 'metal'], [y - 1.8, 2.3, 2.3, 'body'], [y - 1.4, 1.9, 1.9, 'dark']], { seg: 18, both: false, stand: [0, RING] });
    pair((s) => slab(b, [[RING - 0.9, y - 1.7], [Z - 0.7, y + 0.7], [Z + 0.7, y + 0.7], [RING + 2.2, y - 1.7]], s * 2.2, s * 2.8, { paint: 'patch', ends: ['body', 'body'] })); rod([2.0, y, Z], [2.95, y, Z], 0.55, { both: true, seg: 12, paint: 'accent' });
    move([0, y, Z], posed((turn, _, s) => { turn[0] = 0.62 * ease(s.act); }), () => {
      box([3.6, 0.7, 6], [0, y - 0.1, Z - 1], { both: false, paint: 'dark', cut: 0.14 });
      b.hull([[Z - 4.0, 3.4, 1.75, 1.75], [Z - 3.7, 3.7, 2.0, 2.0], [Z + 1.4, 3.7, 2.0, 2.0], [Z + 2.2, 3.2, 1.6, 1.6], [Z + 2.5, 2.4, 1.1, 1.1]].map((r) => [...r, 0, y + 2.3]), { section: FOLD, steps: 1, ends: ['soot', 'dark'] });
      box([7.5, 4.1, 0.5], [0, y + 2.3, Z - 2.6], { both: false, paint: 'accent', cut: 0.9 }); vent([3.4, 1.4], [0, y + 2.3, Z + 2.54], { rot: [0, Math.PI, 0], slats: 4, frame: 'metal' });
      for (let r = 0; r < 3; r++) for (const x of [0.86, 2.5]) { const h = y + 1.12 + r * 1.18, X = r === 1 ? x : x * 0.9; rod([X, h, Z - 4.3], [X, h, Z - 3.9], 0.5, { both: true, seg: 12, paint: 'metal' }); rod([X, h, Z - 4.75], [X, h, Z - 4.2], 0.24, { both: true, r1: 0.4, seg: 10, paint: 'lamp' }); }
    });
  });
}
/** Two arms swung out ahead (`act`) that hold the wall of light up, its coils in a round house on the ring. */
function wallArms(k, e) {
  const b = bench(k), { box, bl, move, rod, drum, hose } = b, Z = RING, y = 7.0 + e, [lo, hi] = SHEET.y;
  drum([0, 0], [[4.4 + e, 3.3, 3.3, 'metal'], [4.9 + e, 3.5, 3.5, 'body'], [6.0 + e, 3.4, 3.4, 'body'], [6.6 + e, 2.6, 2.6, 'dark'], [6.7 + e, 1.9, 1.9, 'vein'], [8.9 + e, 1.9, 1.9, 'vein'], [9.0 + e, 2.7, 2.7, 'body'], [9.7 + e, 2.6, 2.6, 'body'], [10.2 + e, 1.7, 1.7, 'patch'], [10.4 + e, 0.8, 0.8, 'lamp'], [10.5 + e, 0.001, 0.001, 'lamp']], { seg: 22, both: false, stand: [0, Z] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; bl([0.7, 2.7, 0.6], [Math.sin(a) * 2.3, y + 0.8, Z + Math.cos(a) * 2.3], { both: false, rot: [0, a, 0], paint: 'patch' }); }
  box([9.0, 1.2, 2.6], [0, y - 0.9, -3.6], { both: false, paint: 'dark', cut: 0.3 }); box([3.0, 1.0, 4], [0, y - 1.0, -1.6], { both: false, paint: 'patch', cut: 0.2 });
  move([4.2, y, -4.0], posed((turn, _, s) => { turn[1] = -2.45 * (1 - ease(s.act)); }), () => {
    const q0 = -4.0, a = Math.atan2(SHEET.x - 4.2, -(SHEET.z - q0)), l = Math.hypot(SHEET.x - 4.2, SHEET.z - q0), at = (t, up = y) => [4.2 + (SHEET.x - 4.2) * t, up, q0 + (SHEET.z - q0) * t];
    rod([4.2, y - 1.1, q0], [4.2, y + 1.1, q0], 1.5, { both: true, seg: 14, paint: 'accent' });
    box([1.9, 1.7, l], at(0.5), { rot: [0, -a, 0], cut: 0.4, both: true }); for (const t of [0.3, 0.66]) box([2.2, 2.0, 1.3], at(t), { rot: [0, -a, 0], paint: 'dark', cut: 0.3, both: true }); bl([0.5, 0.3, l * 0.24], at(0.49, y + 0.92), { rot: [0, -a, 0], paint: 'accent' });
    const [px, , pz] = at(1);
    box([1.7, hi - lo + 0.6, 3.4], [px, (hi + lo) / 2, pz + 0.7], { cut: 0.4, nose: [0.7, 1], both: true }); box([1.9, 1.5, 3.7], [px, lo + 0.5, pz + 0.7], { paint: 'dark', cut: 0.3, both: true }); box([1.9, 1.5, 3.7], [px, hi - 0.6, pz + 0.7], { paint: 'accent', cut: 0.3, both: true });
    bl([0.9, hi - lo - 3, 0.3], [px, (hi + lo) / 2, pz - 1.02], { paint: 'vein' });
  });
  hose([[2.6, y - 1.8, -1.2], [3.3, y - 0.7, -2.2], [3.6, y - 0.6, -3.4]], 0.2, { paint: 'metal' });
}
/** The command crawler: the light hull's shape three times as long, on six fans, a house on its back and one broad mast with two rings of light. */
function crawler(k) {
  const b = bench(k), { plate, box, bl, vent, row, rod } = b, W = 13.5, L = 32, D = 9.6, u = 2.6;
  const h = folded(b, { W, L, under: 2.4, top: D, rows: [[-1, 0.36, 0.42], [-0.95, 0.48, 0.66], [-0.66, 0.78, 0.94], [-0.3, 0.98, 1], [0.6, 1, 1], [0.9, 0.86, 0.9], [1, 0.7, 0.6]] });
  plate(h, [-L * 0.93, -L * 0.72], [0, 1.9], { rise: 0.3, lift: 0.3, both: true, slant: 1 }); plate(h, [-L * 0.3, -L * 0.22], [0, 2.9], { rise: 0.24, lift: 0.24, both: true, paint: 'accent' });
  for (const [z, p] of [[-0.18, 'patch'], [0.14, 'body'], [0.46, 'patch']]) plate(h, [L * z, L * (z + 0.28)], [1.2, 2.9], { rise: 0.3, lift: 0.3, both: true, slant: 1.2, paint: p });
  for (const z of [-0.62, 0.08, 0.76]) fan(b, W * 0.94, z * L, 5.0, D * 0.9, u);
  box([W * 0.62, 1.2, 1.3], [0, D * 0.62, -L * 0.985], { both: false, paint: 'lamp', cut: 0.3 }); box([W * 0.76, 1, 3.6], [0, D * 0.8, -L * 0.93], { both: false, paint: 'accent', cut: 0.34 });
  sternSlot(b, W * 0.9, D * 0.55, L + 0.1, u);
  // The house: two broad steps with a band of glass round the upper, a light gun at either shoulder.
  const low = folded(b, { W: 8.6, L: 13, z0: 7, under: D - 1.5, top: D + 4.4, rows: [[-1, 0.6, 0.5], [-0.86, 0.8, 0.9], [-0.4, 1, 1], [0.7, 1, 1], [1, 0.8, 0.7]] });
  plate(low, [-3.4, 1], [0.9, 1.95], { rise: 0.24, both: true, slant: 0.8, paint: 'patch' }); plate(low, [12, 16], [0, 1.95], { rise: 0.24, both: true, slant: 0.8 });
  const top = folded(b, { W: 6.2, L: 7.6, z0: 6, under: D + 3.4, top: D + 8.2, rows: [[-1, 0.7, 0.6], [-0.8, 0.88, 0.94], [0.7, 1, 1], [1, 0.84, 0.8]] });
  plate(top, [-0.4, 0.8], [0, 2.9], { rise: 0.2, both: true, paint: 'accent' });
  box([8.4, 1.3, 0.8], [0, D + 5.8, -1.5], { both: false, paint: 'lamp', cut: 0.2 }); for (const z of [2.4, 5.6, 8.8]) bl([0.5, 1.3, 2.2], [6.0, D + 5.5, z], { paint: 'lamp' });
  for (const x of [6.6, -6.6]) { rod([x, D + 2, 12], [x, D + 5, 12], 1.7, { seg: 14, both: false, paint: 'dark' }); tracker(b, [x, D + 5.2, 12], 2.1, [0.7, 0.7]); }
  // Its mast: a broad blade cut square, lit up its edge.
  const y0 = D + 7, m = [[0, 5.6, 2.8], [6, 4.8, 2.4], [14, 4.0, 2.1], [19, 3.8, 2.0]];
  for (let i = 1; i < m.length; i++) { const [p, a, w] = m[i - 1], [q, c, v] = m[i]; bl([2 * w, q - p, 2 * a], [0, y0 + (p + q) / 2, 8], { both: false, paint: i === 2 ? 'patch' : 'body', top: [v / w, c / a] }); }
  box([5.4, 2, 9], [0, y0 + 19.6, 8], { both: false, paint: 'accent', cut: 0.4 }); row([0, y0 + 2.6, 2.7], [0, y0 + 17, 4.0], 6, [1.6, 1.3, 0.6], 'lamp', { both: false });
  halo(b, 8, y0 + 10, 9.4, 1.8); halo(b, 8, y0 + 15.4, 7.2, 1.5);
  vent([8, 3], [0, D + 4.5, 15.5], { rot: [Math.PI / 2, 0, 0], slats: 5, deep: 0.5, both: false });
  flares(b, [8.4, D + 0.6, 22], 1.25);
  rod([0, D - 1, -13], [0, D + 1.4, -13], 4.4, { seg: 24, paint: 'metal' });
  k.place([0, D - 4.6, -15.4], 1.7, () => quick(k, 0));
}
const MOUNTS = { cannon: [cannon, 'light'], rack: [rack, 'light'], quick: [quick, 'light'], wall: [wallArms, 'heavy'] };

const DRAWN = {};
for (const [id, hull] of Object.entries(HULLS)) {
  for (const size of ['light', 'heavy']) DRAWN[`pale ${id} ${size}`] = hull[size];
  for (const [name, [mount, size]] of Object.entries(MOUNTS)) DRAWN[`pale ${id} ${name}`] = (k) => { hull[size](k); mount(k, hull.up * (size === 'light' ? 1 : HEAVY.u)); };
}
DRAWN['pale crawler'] = crawler;
export const COMPACT = Object.entries(DRAWN).map(([name, draw]) => ({ name, draw, ground: 0, palette: VEHICLE_PAINTS.compact, paints: { vein: VEHICLE_PAINTS.compact.charge }, travel: { turretYaw: [0, 0], turretPitch: [0, 0], spin: [0, 0], ...(/rack|cannon|quick/.test(name) && { turretYaw: [-3.1, 3.1] }) } }));
export { COMPACT as MODELS };
