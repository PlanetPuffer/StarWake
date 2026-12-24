// Two shapes for the Compact's capital, in the ship kit's units (ten of the world's to one). Ivory and azure, swept arcs and
// long blades, a stepped tower: the yard that built the Vigil (src/gen/shipkit/cruisers.js).
import { arch, curve, hash, keyed, mix, SIDES, soup, strap } from './shapes.js';
import { armour, bay, brick, clutter, emitter, fireNode, gallery, mainGun, mast, pipes, smallGun, windows } from './parts.js';
import { at, both } from './places.js';

const FLANK = [[0, 1], [0.6, 1], [1, 0.52], [1, -0.52], [0.6, -1], [0, -1]]; // a flank that stands upright, for a bay's mouth
const inBay = (zs, z) => zs.some((b) => Math.abs(z - b) < 2.01);

/** A stay from `a` to `b`: a blade `w` along the ship and `th` through, a shoe at its foot. */
function stay(k, a, b, w, th, paint = 'body') {
  const way = b.map((v, i) => v - a[i]), face = [way[1], -way[0], 0], l = Math.hypot(...face) || 1;
  const s = strap((t) => ({ p: a.map((v, i) => mix(v, b[i], t)), face: face.map((v) => v / l), wide: w * mix(1.25, 0.85, Math.min(1, t * 2)), thick: th }));
  s.draw(k, { n: 4, paint: (i, j) => (j === 0 || j === 9 ? 'accent' : paint) });
  for (const t of [0.12, 0.5, 0.86]) s.draw(k, { t0: t - 0.035, t1: t + 0.035, n: 1, proud: 0.12, paint: () => 'patch' });
}
/**
 * The web that joins blade `s` to the hull behind it, from `t0` to its foot: a thick skin from the blade's edge down to
 * `foot(z)`, ribbed and plated on both faces, so that the blade is a wing's leading edge there and stands free only ahead.
 */
function web(k, s, t0, foot, { n = 9, thick = 0.9, salt = 0, wing = 0 } = {}) {
  const q = soup(), row = (t, u, d) => { const a = s.spot(t, wing, -0.2), b = foot(a[2]), p = a.map((v, i) => mix(v, b[i], u)), way = b.map((v, i) => v - a[i]), out = [way[1], -way[0], 0], l = Math.hypot(...out) || 1; return p.map((v, i) => v + (d * out[i]) / l); };
  for (const d of [-1, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    const e = 0.0025, t = [mix(t0, 0.985, i / n) + e, mix(t0, 0.985, (i + 1) / n) - e], u = [j / 4 + 0.008, (j + 1) / 4 - 0.008], lift = (d * thick) / 2 + d * 0.16 * hash(i * 4 + j, salt + d), mid = row(t[0], u[0], d * 5), o = row(t[0], u[0], 0), way = mid.map((v, c) => v - o[c]);
    q.facing(way, ...[[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => row(t[a], u[b], lift)), hash(i * 5 + j, salt + 2) < 0.2 ? 'patch' : 'body');
    q.facing(way, ...[[-e, -0.02], [e, -0.02], [e, 0.02], [-e, 0.02]].map(([a, b], c2) => row((c2 === 0 || c2 === 3 ? t[0] : t[1]) + a, (c2 < 2 ? u[0] : u[1]) + b, (d * thick) / 2 - d * 0.02)), 'patch');
  }
  // its forward edge, hollowed and bright
  const E = curve([0, 0.33, 0.66, 1].map((u) => { const a = row(t0, u, 0); return [a[0], a[1], a[2] + 1.6 * Math.sin(Math.PI * u)]; })), face = (() => { const a = row(t0, 0.5, 1), b = row(t0, 0.5, 0); return a.map((v, i) => v - b[i]); })();
  strap((t) => ({ p: E(t), face, wide: 1.8, thick: thick * 1.9 })).draw(k, { n: 8, paint: (i, j) => (j === 0 || j === 9 || j === 4 || j === 5 ? 'accent' : 'patch') });
  q.into(k);
}
/** Plates, ribs, a bright edge and what runs along the inside of blade `s`, from `t0` to `t1` of it, `n` lengths. */
function dress(k, s, n, { t0 = 0.04, t1 = 0.96, salt = 0, edge = 1, ribs = 1 } = {}) {
  const step = (t1 - t0) / n, g = 0.0035;
  for (let i = 0; i < n; i++) {
    const a = t0 + i * step + g, b = t0 + (i + 1) * step - g, wide = s.at((a + b) / 2).wide;
    const cuts = wide > 3.2 ? [[-0.8, -0.36], [-0.32, 0.12], [0.16, 0.56]] : [[-0.76, 0.0], [0.04, 0.6]];
    for (const [j, [c0, c1]] of cuts.entries()) if (hash(i * 3 + j, salt) > 0.06) s.draw(k, { t0: a, t1: b, n: 1, across: [c0, c1], proud: 0.06 + 0.07 * hash(i, salt + j), paint: () => (hash(i * 5 + j, salt + 3) < 0.18 ? 'patch' : 'body') });
    if (i % ribs === 0 && wide > 1.6) s.draw(k, { t0: a - 0.0065, t1: a + 0.0055, n: 1, proud: 0.2, paint: () => 'patch' });
    // inside: a run of conduit and boxes between the ribs, a light here and there
    for (let j = 0; j < 4; j++) { const c = mix(-0.5, 0.5, hash(i * 7 + j, salt + 6)), t = mix(a, b, hash(i * 7 + j, salt + 7)); brick(k, [0.3 + 0.5 * hash(j + i, 4), 0.25, 0.4 + 0.9 * hash(i, j)], s.spot(t, c, -0.04), ['metal', 'dark', 'patch', 'dark'][(i + j) % 4]); }
    if (wide > 2.4 && hash(i, salt + 8) < 0.5) brick(k, [0.1, 0.1, 0.8], s.spot((a + b) / 2, 0.1, -0.2), 'lamp');
  }
  s.draw(k, { t0, t1, n: n * 2, across: edge > 0 ? [0.72, 0.99] : [-0.99, -0.72], proud: 0.1, paint: () => 'accent' });
}
/** The stepped tower: `base` its lowest deck's [z0, z1, half width, y], three decks high. */
function tower(k, [z0, z1, w, y], { tall = 1 } = {}) {
  const deck = (a, b, hw, yy, h, inset) => k.hull([[a, hw * 0.45, 0.1 * h, 0.6, 0, yy], [a + inset, hw, h * 0.92, 0.6, 0, yy], [b - inset * 0.7, hw, h, 0.6, 0, yy], [b, hw * 0.6, h * 0.35, 0.6, 0, yy]], { section: 'belt', paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body') });
  const l = z1 - z0, D1 = deck(z0, z1, w, y, 1.5 * tall, 1.8), D2 = deck(z0 + l * 0.17, z1 - l * 0.13, w * 0.74, y + 1.45 * tall, 1.35 * tall, 1.3), D3 = deck(z0 + l * 0.28, z1 - l * 0.3, w * 0.54, y + 2.75 * tall, 1.5 * tall, 1.0);
  armour(k, D1, [z0 + 2, z1 - 1.6], 6, [1.1, 2.9], { salt: 5 }); armour(k, D2, [z0 + l * 0.17 + 1.5, z1 - l * 0.13 - 1.2], 4, [1.1, 2.9], { salt: 9 });
  windows(k, D1, z0 + 2.4, z1 - 2, 2.94, { on: 0.45, salt: 2, tall: 0.1 }); windows(k, D2, z0 + l * 0.17 + 1.4, z1 - l * 0.13 - 1.4, 2.4, { on: 0.5, salt: 3, tall: 0.12 });
  const zb = z0 + l * 0.28, top = y + 4.2 * tall;
  k.box([w * 1.24, 0.5, 2.0], [0, top - 0.1, zb + 1.7], { paint: 'glass', both: false, nose: [0.7, 1], cut: 0.05 }); // the bridge: a band of glass under a brim
  k.box([w * 1.42, 0.28, 2.9], [0, top + 0.28, zb + 2.0], { paint: 'body', both: false, nose: [0.72, 0.7], cut: 0.06 });
  k.box([w * 1.42, 0.12, 0.5], [0, top + 0.44, zb + 2.6], { paint: 'accent', both: false, cut: 0 });
  for (const s of SIDES) k.box([0.5, 0.7, 1.6], [s * (w * 0.74 + 0.1), y + 2.2 * tall, z0 + l * 0.42], { paint: 'patch', both: false });
  mast(k, [0, top + 0.3, zb + l * 0.26], 4.6 * tall, 0.18); mast(k, [w * 0.4, y + 2.7 * tall, z1 - l * 0.2], 2.6 * tall); mast(k, [-w * 0.4, y + 2.7 * tall, z1 - l * 0.24], 3.1 * tall);
  k.drum([0, 0], [[top + 0.4, 0.12, 0.12, 'metal'], [top + 1.1, 0.1, 0.1, 'metal'], [top + 1.35, 1.0, 1.0, 'body'], [top + 1.42, 1.0, 1.0, 'dark'], [top + 1.2, 0.1, 0.1, 'dark']], { stand: [0, zb + 3.6], seg: 16, both: false });
  clutter(k, (a, b) => [w * 0.7 * a, y + 1.5 * tall, mix(z0 + 1.6, z0 + l * 0.2, b)], 6, 21); clutter(k, (a, b) => [w * 0.5 * a, y + 2.75 * tall, mix(z1 - l * 0.32, z1 - l * 0.18, b)], 5, 23);
  return top;
}
/** An engine whose mouth is `r` across its half at `[x, y, 45]`: a faired nacelle, its cowl in long petals, bands. */
function engine(k, [x, y, z], r, long) {
  const N = k.hull([[z - long, r * 0.3, r * 0.3, r * 0.3, x, y], [z - long * 0.62, r * 1.1, r * 1.12, r * 1.12, x, y], [z - r * 1.15, r * 1.24, r * 1.26, r * 1.26, x, y], [z - r * 0.7, r * 1.12, r * 1.14, r * 1.14, x, y]], { section: 'round', smooth: true, steps: 4, ends: ['body', 'dark'], paint: (q) => (q > z - r * 0.95 ? 'accent' : 'body') });
  for (let i = 0; i < 8; i++) for (const s of i ? (i === 8 ? [] : [i]) : [0]) { if (s < 8) k.plate(N, [z - long * 0.6, z - r * 1.3], [s + 0.12, s + 0.88], { rise: 0.1, paint: i % 3 === 1 ? 'patch' : 'body' }); if (s < 8) k.plate(N, [z - long * 0.6, z - r * 1.3], [-s - 0.88, -s - 0.12], { rise: 0.1, paint: i % 3 === 2 ? 'patch' : 'body' }); }
  k.bell([x, y, z], r, r, { both: false, still: true, seg: 22 });
}

/** What is between the engines: a bulkhead `w` wide and `h` high each way, ribbed, its vents warm, feeds to each nacelle. */
function stern(k, w, h) {
  k.hull([[36, w * 0.96, h, h, 0, 0], [40.6, w, h, h, 0, 0], [41.8, w * 0.9, h * 0.8, h * 0.8, 0, 0]], { section: 'belt', ends: [null, 'dark'], paint: (z, s) => (z > 40.6 ? 'accent' : Math.abs(s) < 1 ? 'patch' : 'body') });
  for (const x of [3.1]) { k.box([1.3, h * 1.2, 1.2], [x, 0, 42], { paint: 'patch', cut: 0.2 }); for (let i = 0; i < 4; i++) brick(k, [0.9, 0.16, 0.3], [x, -h * 0.4 + i * h * 0.27, 42.6], 'dark', true); }
  for (const s of SIDES) for (const y of [-1, 1]) k.rod([s * 3.1, y * h * 0.5, 42.3], [s * 4.6, y * 0.9, 43.2], 0.22, { seg: 5, paint: 'metal' });
}

// ---------------------------------------------------------------------------------------------------------------------
// A, the Talon: a long blade of a hull, and three great scythes that grow out of its stern and sweep forward to free points,
// two over its shoulders and one under its keel.

const over = curve([[7.6, 11.6, -40], [11.6, 13.8, -29], [15.0, 15.0, -13], [16.6, 14.6, 4], [15.4, 12.6, 20], [10.8, 7.6, 33], [6.4, 2.8, 41]]);
const wideOver = keyed([[0, 0.3], [0.22, 4.2], [0.6, 8.6], [0.84, 6.6], [1, 2.6]]), thickOver = keyed([[0, 0.3], [0.2, 1.7], [0.6, 2.8], [1, 1.6]]);
const BOW = (s) => strap((t) => { const p = over(t); return { p: [s * p[0], p[1], p[2]], face: [s * 0.72, 0.69, 0], wide: wideOver(t), thick: thickOver(t) }; });
const under = curve([[0, -11.4, -31], [0, -14.4, -20], [0, -16.6, -6], [0, -16.8, 8], [0, -14.0, 22], [0, -8.6, 32], [0, -4.0, 38]]);
const KEEL = strap((t) => ({ p: under(t), face: [0, -1, 0], wide: keyed([[0, 0.3], [0.25, 3.4], [0.6, 6.4], [0.85, 4.6], [1, 2]])(t), thick: keyed([[0, 0.3], [0.2, 1.4], [0.6, 2.4], [1, 1.4]])(t) }));
/** Where along a bow it is at `z`. */
const where = (c, z) => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (c(m)[2] < z) a = m; else b = m; } return (a + b) / 2; };
const onBow = (z, c, off = 0, s = 1) => { const b = BOW(s), t = where(over, z); return { pos: b.spot(t, c, off), normal: b.frame(t).n.toArray() }; };
const BAYS_A = [-18.4, -9.1, 9.1, 17.9], MOUTH_A = 8.1;
export const talonParts = [
  ...both([onBow(-23, 0, 0.1), onBow(28.5, 0, 0.1), onBow(-6, -0.45, 0)].map(({ pos, normal }) => at('pdturret', pos, normal))),
  ...both([at('pdturret', [5.0, 3.72, -14.2], [0, 1, 0]), at('pdturret', [5.0, -3.72, -14.2], [0, -1, 0]), at('pdturret', [5.6, 3.72, 1.6], [0, 1, 0]), at('pdturret', [5.6, -3.72, 1.6], [0, -1, 0]), at('pdturret', [5.6, 3.72, 23.4], [0, 1, 0]), at('pdturret', [5.6, -3.72, 23.4], [0, -1, 0])]),
  ...BAYS_A.flatMap((z) => SIDES.map((s) => at('bay', [s * (MOUTH_A - 3.2), 0, z], [s, 0, 0]))),
  ...[-6.2, 0, 6.2].map((x) => at('engine', [x, 0, 45], [0, 0, 1])),
  ...both([-17, 5, 23].map((z) => { const { pos, normal } = onBow(z, 0, 0.1); return at('emitter', pos, normal); })),
  at('firenode', [0, 1.75, -30.5], [0, 1, 0]), at('firenode', [0, -6.9, -1.4], [0, -1, 0]), at('firenode', [0, 4.3, 31.5], [0, 1, 0]),
];
export function talon(k) {
  const holes = (z, s) => Math.abs(s) > 2 && Math.abs(s) < 3 && (inBay(BAYS_A, z) || Math.abs(z) < 5.8);
  const keysH = [[-45, 0.06, 0.05, 0.3, 0, -1.4], [-40, 0.95, 1.1, 1.9, 0, -1.0], [-32, 2.6, 2.4, 3.8, 0, -0.7], [-20, 4.6, 3.3, 5.6, 0, -0.4], [-6, 5.4, 4.0, 6.8, 0, -0.3], [10, 5.8, 4.2, 7.2, 0, -0.3], [26, 6.0, 4.3, 6.4, 0, -0.2], [35, 6.6, 4.2, 5.0, 0, 0], [40, 6.2, 3.6, 4.2, 0, 0]];
  const H = k.hull(keysH, { section: 'fold', smooth: true, steps: 5, cuts: [-40.2, -33.4, -32.8, -28, -27.4], ends: ['accent', 'dark'], paint: (z, s) => (z < -40.2 || (z > -33.4 && z < -32.8) || (z > -28 && z < -27.4) ? 'accent' : Math.abs(s) > 4 ? 'patch' : 'body') });
  // Bow: long lapped plates, louvres, the eyes of its sensors.
  for (const [s, n, salt] of [[[0.2, 0.95], 5, 1], [[1.08, 1.92], 6, 2], [[2.08, 2.94], 7, 3], [[3.06, 3.92], 6, 4], [[4.1, 4.9], 5, 5]]) { armour(k, H, [-39.6, -33.6], Math.ceil(n / 2), s, { salt, slant: s[0] < 3 ? 0.35 : -0.35, rise: 0.08 }); armour(k, H, [-27.2, -14], n, s, { salt: salt + 20, slant: s[0] < 3 ? 0.3 : -0.3, rise: 0.11 }); }
  for (let i = 0; i < 6; i++) k.plate(H, [-32.4 + i * 0.7, -32.05 + i * 0.7], [2.15, 2.9], { rise: 0.07, both: true, paint: 'dark' });
  windows(k, H, -26, -15, 2.02, { on: 0.35, salt: 4 }); windows(k, H, -26, -15, 3.0, { on: 0.3, salt: 7 });
  // Its back and belly amidships.
  armour(k, H, [-13.4, 34], 16, [0.12, 0.94], { rise: 0.12, salt: 40, other: 0.3 }); armour(k, H, [-13.4, 34], 13, [4.12, 4.92], { rise: 0.12, salt: 41, other: 0.4 });
  armour(k, H, [26, 34.6], 3, [1.1, 1.92], { salt: 42 }); armour(k, H, [26, 34.6], 3, [2.1, 2.9], { salt: 43 }); armour(k, H, [26, 34.6], 3, [3.1, 3.9], { salt: 44 });
  pipes(k, H, -12, 24, [1.0], { r: 0.14 }); pipes(k, H, -12, 24, [5.6], { r: 0.18, every: 3.2 });
  // The hangar gallery down each flank: bays, and between them a third of the deck open to its machinery.
  const keysG = (d) => [[-27, 0.4, 0.5, 0.5, 5.0 - d, -0.1], [-21.4, 3.1 - d, 3.7 - d * 0.4, 3.7 - d * 0.4, 5.0, 0], [21.6, 3.1 - d, 3.7 - d * 0.4, 3.7 - d * 0.4, 5.0, 0], [29.5, 0.6, 1.4, 1.4, 5.6 - d, 0]];
  const cuts = [...BAYS_A.flatMap((z) => [z - 2, z + 2]), -5.8, 5.8, -21, 21.2];
  const G = k.hull(keysG(0), { section: FLANK, both: true, cuts, paint: (z, s) => (holes(z, s) ? null : Math.abs(s) > 4 ? 'patch' : 'body') }), GI = k.hull(keysG(0.9), { section: FLANK, both: true, cuts, paint: (z, s) => (s > 2 && s < 3 && Math.abs(z) < 5.8 ? 'soot' : null), ends: [null, null] });
  gallery(k, G, GI, [-5.8, 5.8], [2, 3], { salt: 3, every: 1.45 });
  for (const s of SIDES) for (const [i, z] of BAYS_A.entries()) bay(k, s, { x: MOUTH_A, y: 0, z }, { salt: i });
  armour(k, G, [-21, 21], 17, [1.12, 1.94], { rise: 0.12, salt: 60, slant: 0.2 }); armour(k, G, [-21, 21], 14, [0.3, 0.9], { salt: 61, other: 0.4 }); armour(k, G, [-21, 21], 15, [3.06, 3.88], { rise: 0.12, salt: 62, slant: -0.2, paint: 'body', other: 0.4 });
  for (const [a, b] of [[-15.9, -11.6], [11.6, 15.4], [-21.2, -20.9]]) for (const s of [[2.08, 2.48], [2.54, 2.94]]) armour(k, G, [a, b], 2, s, { rise: 0.1, salt: a });
  k.plate(G, [-15.6, -11.9], [2.44, 2.56], { rise: 0.16, both: true, paint: 'accent' }); k.plate(G, [11.9, 15.1], [2.44, 2.56], { rise: 0.16, both: true, paint: 'accent' });
  windows(k, G, -20, 20, 1.99, { twin: true, on: 0.3, salt: 12, tall: 0.05 });
  clutter(k, (a, b) => [mix(3.8, 6.4, a), 3.7, mix(-20, 21, b)], 26, 71);

  // The three scythes.
  for (const s of SIDES) {
    const B = BOW(s);
    B.draw(k, { n: 44, paint: (i, j) => (i < 2 || i === 4 ? 'accent' : j < 5 ? 'body' : 'patch') });
    dress(k, B, 26, { t0: 0.1, t1: 0.97, salt: 3, ribs: 5, edge: -s });
    web(k, B, where(over, -1), (z) => [s * (z > 30 ? 5.2 : 4.6), 2.6, z + 1], { n: 11, salt: 5, wing: s * -0.55, thick: 1.3 });
    for (const [z, foot, w] of [[-13, [4.2, 2.6, -9.6], 4.2]]) {
      const top = B.spot(where(over, z), 0, -0.4), a = [s * foot[0], foot[1], foot[2]];
      stay(k, a, top, w, 0.8);
      stay(k, [a[0], a[1], a[2] + 4], B.spot(where(over, z + 1), 0.1, -0.4), w * 0.5, 0.5, 'patch');
      k.box([1.8, 1.0, 5.6], [a[0], a[1] + 0.3, a[2] + 1.8], { paint: 'patch', both: false, nose: [0.6, 0.6], tail: [0.6, 0.6] });
      for (let i = 1; i < 4; i++) { const f = i / 4, p = a.map((v, c) => mix(v, top[c], f)), q = [a[0], a[1], a[2] + 4].map((v, c) => mix(v, B.spot(where(over, z + 1), 0.1, -0.4)[c], f + 0.1)); k.rod(p, q, 0.14, { seg: 5, paint: 'metal' }); }
    }
  }
  KEEL.draw(k, { n: 34, paint: (i, j) => (i < 3 ? 'accent' : j < 5 ? 'body' : 'patch') });
  dress(k, KEEL, 18, { t0: 0.06, t1: 0.96, salt: 9, ribs: 4 }); 
  web(k, KEEL, where(under, 3), (z) => [0, -5.6, z], { n: 10, salt: 8, thick: 1.3 });
  for (const [z, y, w] of [[-7, -6.6, 4.0]]) { const t = where(under, z - 2), b = KEEL.spot(t, 0, -0.4); stay(k, [0, y, z], b, w, 0.8); stay(k, [0, y, z + 4], KEEL.spot(where(under, z - 0.6), 0, -0.4), w * 0.5, 0.45, 'patch'); }

  tower(k, [6, 27, 2.5, 3.7], { tall: 1.12 });
  for (const p of talonParts) { if (p.kind === 'pdturret') smallGun(k, p.pos, p.normal, { yaw: p.pos[0] * 0.05 * Math.sign(p.normal[1] || 1) }); if (p.kind === 'emitter') emitter(k, p.pos, p.normal); if (p.kind === 'firenode') fireNode(k, p.pos, p.normal); }
  mainGun(k, [0, 3.6, -21.5], [0, 1, 0], { r: 2.1 }); k.drum([0, 0], [[3, 3.7, 3.7, 'patch'], [4.9, 3.3, 3.3, 'body'], [4.9, 0.1, 0.1, 'body']], { stand: [0, -13], both: false }); mainGun(k, [0, 5.1, -13.0], [0, 1, 0], { r: 2.3 });
  mainGun(k, [0, 4.4, 37], [0, 1, 0], { yaw: Math.PI, r: 1.5 });
  mainGun(k, KEEL.spot(where(under, 2), 0, 0.3), [0, -1, 0], { r: 2.3 });
  for (const s of SIDES) { const { pos, normal } = onBow(13.5, 0, 0.3, s); mainGun(k, pos, normal, { r: 2.4 }); }
  // The stern.
  for (const x of [-6.2, 0, 6.2]) engine(k, [x, 0, 45], 2.35, 17);
  stern(k, 7.6, 3.2);
  clutter(k, (a, b) => [mix(1, 4, a), 4.0, mix(29, 39, b)], 12, 90);
  mast(k, [0, 1.4, -36], 2.6, 0.3);
}

// ---------------------------------------------------------------------------------------------------------------------
// B, the Lyre: a hull that parts amidships into two long horns which sweep out and up like a galley's prow, its heart
// hung between them and a bar across their throats.

const HORN = [[-45, 0.08, 0.4, 0.3, 8.8, 19.0], [-42.6, 0.9, 1.9, 2.2, 10.2, 14.9], [-38, 1.8, 3.0, 3.5, 11.8, 9.7], [-32, 2.5, 3.8, 4.5, 12.8, 5.0], [-25, 3.0, 4.3, 5.0, 12.9, 1.8], [-17, 3.3, 4.5, 5.2, 12.1, 0.4], [-8, 3.3, 4.6, 5.4, 11.0, 0], [4, 3.4, 4.7, 5.6, 9.4, 0], [16, 3.5, 4.8, 5.7, 7.4, 0], [27, 3.8, 4.9, 5.6, 5.7, 0.1], [36, 3.9, 4.5, 4.9, 5.0, 0.3], [40.5, 3.6, 3.8, 4.1, 4.9, 0.3]];
const LYR = [[0, 1], [0.52, 0.94], [1, 0.43], [1, -0.36], [0.72, -0.8], [0.25, -1], [0, -1]];
/** The bar across the horns' throats, bowed up; and the crescent of a keel that hangs under the gap. */
const BAR = arch({ z: -33.5, y: 5.6, wide: 12.4, tall: 6.4, up: 1, sweep: 3.4, chord: [4.6, 3.0, 5], thick: [1.3, 0.9, 1.2], foot: 0.0, pow: 1.4 });
const KEELS = curve([[0, -4.2, 27], [0, -9.6, 20], [0, -14.2, 9], [0, -15.0, -3], [0, -11.4, -14], [0, -6.0, -22]]);
const CRESCENT = strap((t) => ({ p: KEELS(t), face: [0, -1, 0], wide: keyed([[0, 1.6], [0.45, 5.2], [0.8, 3.6], [1, 0.4]])(t), thick: keyed([[0, 1.8], [0.45, 2.2], [1, 0.4]])(t) }));
const hornX = (z) => { let i = 0; while (i < HORN.length - 2 && z > HORN[i + 1][0]) i++; const [a, b] = [HORN[i], HORN[i + 1]], t = (z - a[0]) / (b[0] - a[0]); return [mix(a[4], b[4], t) + mix(a[1], b[1], t), mix(a[4], b[4], t) - mix(a[1], b[1], t), mix(a[5] + a[2], b[5] + b[2], t), mix(a[5] - a[3], b[5] - b[3], t)]; };
const BAYS_B = [-17.4, -10.0, 10.2, 17.8];
const top = (z, x, up) => [x, (up > 0 ? hornX(z)[2] : hornX(z)[3]) - up * 0.12, z];
export const lyreParts = [
  ...both([[-30.5, 12.1], [-15.8, 11.5], [-3.5, 10.4], [12.4, 8.0], [21.8, 6.4]].map(([z, x]) => at('pdturret', top(z, x, 1), [0, 1, 0]))),
  ...both([[-27, 12.9], [-9, 11.1], [21.4, 6.5], [31, 5.4]].map(([z, x]) => at('pdturret', top(z, x, -1), [0, -1, 0]))),
  ...BAYS_B.flatMap((z) => SIDES.map((s) => at('bay', [s * (hornX(z)[0] - 3.2), 0, z], [s, 0, 0]))),
  ...[-6.2, 0, 6.2].map((x) => at('engine', [x, 0, 45], [0, 0, 1])),
  ...both([-25.4, 1, 28.6].map((z) => at('emitter', [hornX(z)[0] + 1.5, z < -20 ? 1.8 : 0.2, z], [1, 0, 0]))),
  at('firenode', [0, 7.05, -16.4], [0, 1, 0]), at('firenode', [0, -2.4, 3], [0, -1, 0]), at('firenode', [0, 7.3, 33.4], [0, 1, 0]),
];
export function lyre(k) {
  const hole = (z, s) => s > 2 && s < 3 && inBay(BAYS_B, z);
  const cuts = [...BAYS_B.flatMap((z) => [z - 2, z + 2]), -43.6, -42.6, -42, -33.6, -33, 36.6, 37.2];
  const H = k.hull(HORN, { section: LYR, smooth: true, steps: 4, both: true, cuts, ends: ['accent', 'dark'], paint: (z, s) => (hole(z, s) ? null : z < -43.6 || (z > -42.6 && z < -42) || (z > -33.6 && z < -33) || (z > 36.6 && z < 37.2) ? 'accent' : Math.abs(s) > 4 ? 'patch' : 'body') });
  for (const s of SIDES) for (const [i, z] of BAYS_B.entries()) bay(k, s, { x: hornX(z)[0] - 0.05, y: 0.15, z, h: 3.4 }, { salt: i });
  for (const [s, n, salt] of [[[0.1, 0.92], 24, 1], [[1.1, 1.92], 26, 2], [[3.08, 3.92], 24, 4], [[4.1, 4.9], 20, 5], [[-0.92, -0.1], 22, 6], [[-1.92, -1.1], 24, 7], [[-2.95, -2.05], 20, 8], [[-3.92, -3.08], 22, 9]]) armour(k, H, [-32.6, 36.2], n, s, { salt, slant: Math.sign(s[0]) * (Math.abs(s[0]) < 3 ? 0.25 : -0.25), rise: 0.11, other: 0.2 });
  for (const [s, salt] of [[[1.1, 2.9], 11], [[-2.9, -1.1], 12], [[3.1, 4.8], 13], [[-4.8, -3.1], 14]]) armour(k, H, [-40.6, -34], 4, s, { salt, slant: 0.4 * Math.sign(s[0]), rise: 0.08 });
  for (const [a, b, n] of [[-32.6, -19.8, 5], [-15.0, -12.4, 1], [-7.6, 8, 5], [12.6, 15.4, 1], [20.2, 36.2, 6]]) for (const s of [[2.06, 2.47], [2.53, 2.94]]) armour(k, H, [a, b], n, s, { rise: 0.1, salt: a + s[0] });
  // The horns: a strake down each one's back, a dark cutwater under it, collars where they bend, gills.
  for (const z of [-39.4, -36.6, -29.4]) k.plate(H, [z - 0.5, z + 0.5], [-4.9, 4.9], { rise: 0.34, both: true, paint: 'patch' });
  armour(k, H, [-41.4, -20], 7, [-0.34, 0.34], { rise: 0.5, salt: 21, other: 0 }); armour(k, H, [-41.8, -21], 9, [4.72, 4.98], { rise: 0.34, salt: 22, paint: 'dark', other: 0 }); armour(k, H, [-41.8, -21], 9, [-4.98, -4.72], { rise: 0.34, salt: 22, paint: 'dark', other: 0 });
  for (let i = 0; i < 6; i++) k.plate(H, [-32.2 + i * 0.7, -31.85 + i * 0.7], [2.2, 2.9], { rise: 0.09, both: true, paint: 'dark' });
  windows(k, H, -31, 34, 1.98, { twin: true, on: 0.24, salt: 12, tall: 0.05 }); windows(k, H, -31, -20, 3.0, { twin: true, on: 0.3, salt: 14, tall: 0.05 });
  pipes(k, H, -20, 18, [-2.5, -2.7], { r: 0.16, twin: true });
  clutter(k, (a, b) => { const z = mix(-26, 26, b), q = hornX(z); return [mix(q[1] + 1.7, q[0] - 1.9, a), q[2] - 0.15, z]; }, 34, 71);
  pipes(k, H, -40, -21, [3.35, 3.7], { r: 0.34, twin: true, n: 9, every: 3.1, off: 0.2 });
  // The inner faces: a lit slipway down the gap, light in short lengths.
  for (let i = 0; i < 9; i++) { const z = -26 + i * 4.4, q = hornX(z); brick(k, [0.12, 0.14, 1.5], [q[1] - 0.12, 0.6, z], 'lamp', true); brick(k, [0.4, 1.5, 0.5], [q[1] - 0.1, 0.4, z + 2.0], 'patch', true); }

  // The neck: out of the stern, up and forward over the gap, the tower on its back.
  const NK = [[-20, 0.2, 0.15, 0.4, 0, 6.6], [-17, 1.4, 0.8, 1.2, 0, 6.3], [-8, 1.7, 1.2, 1.9, 0, 6.1], [4, 2.0, 1.6, 2.7, 0, 5.9], [16, 2.8, 2.0, 4.0, 0, 5.6], [28, 3.2, 1.9, 5.0, 0, 5.4], [38, 2.6, 1.0, 4.4, 0, 4.8]];
  const N = k.hull(NK, { section: 'fold', smooth: true, steps: 4, cuts: [-19.2, 8, 8.6], ends: ['accent', 'dark'], paint: (z, s) => (z < -19.2 || (z > 8 && z < 8.6) ? 'accent' : Math.abs(s) > 3 ? 'patch' : 'body') });
  for (const [s, salt] of [[[0.12, 0.92], 31], [[1.1, 1.92], 32], [[2.08, 2.92], 33], [[3.1, 3.9], 34], [[4.1, 4.9], 35]]) armour(k, N, [-15.6, 37], 15, s, { salt, rise: 0.09, other: 0.25 });
  tower(k, [7, 26, 2.5, 7.1], { tall: 1.35 });
  // The heart: a caged spindle in the gap, held by three pairs of arms.
  k.drum([0, 0], [[-13, 0.06, 0.06, 'metal'], [-10.4, 0.5, 0.5, 'metal'], [-9.6, 1.5, 1.5, 'body'], [-6.8, 2.0, 2.0, 'body'], [-6.5, 2.2, 2.2, 'accent'], [-5.9, 2.2, 2.2, 'dark'], [-5.8, 1.3, 1.3, 'lamp'], [4.6, 1.5, 1.5, 'dark'], [4.7, 2.3, 2.3, 'accent'], [5.4, 2.3, 2.3, 'body'], [9, 2.1, 2.1, 'body'], [16, 1.2, 1.2, 'patch'], [20, 0.8, 0.8, 'patch']], { seg: 20, both: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; k.box([0.34, 0.5, 10.8], [Math.cos(a) * 1.95, Math.sin(a) * 1.95, -0.6], { paint: i % 2 ? 'patch' : 'body', both: false, rot: [0, 0, a - Math.PI / 2], cut: 0.05 }); }
  for (const z of [-3.6, -0.6, 2.4]) k.drum([0, 0], [[z - 0.2, 1.7, 1.7, 'dark'], [z - 0.16, 2.1, 2.1, 'metal'], [z + 0.16, 2.1, 2.1, 'metal'], [z + 0.2, 1.7, 1.7, 'dark']], { seg: 20, both: false });
  for (const s of SIDES) for (const z of [-8, 6.6]) { const q = hornX(z); stay(k, [s * 1.8, 0, z], [s * (q[1] + 0.5), 0.3, z - 1.4], 1.9, 0.6); }
  for (const z of [-7.6, 7]) stay(k, [0, 1.6, z], [0, 4.6, z + 1.4], 2.2, 0.7);
  // The bar, and what stands on it.
  const B = strap((t) => { const q = BAR.at(t); return { p: [q.p[0], q.p[1], q.p[2] + (q.trail - q.lead) / 2], face: [...q.out, 0], wide: q.lead + q.trail, thick: q.thick }; });
  B.draw(k, { n: 26, paint: (i, j) => (j < 5 ? 'body' : 'patch') }); dress(k, B, 9, { t0: 0.12, t1: 0.88, salt: 60 });
  mainGun(k, B.spot(0.5, 0, 0.3), [0, 1, 0], { r: 2.0 });
  // The keel: a crescent hung from the neck and the stern by stays, like the rib of a hull not planked.
  CRESCENT.draw(k, { n: 34, paint: (i, j) => (j < 5 ? 'body' : 'patch') }); dress(k, CRESCENT, 16, { t0: 0.05, t1: 0.95, salt: 66, ribs: 4 });
  for (const [z, y, w] of [[-10, -2.2, 2.0], [0, -1.8, 2.6], [10, -2.2, 2.6]]) { let t = 0; for (let i = 0; i <= 60; i++) if (Math.abs(KEELS(i / 60)[2] - (z - 1)) < Math.abs(KEELS(t)[2] - (z - 1))) t = i / 60; stay(k, [0, y, z], CRESCENT.spot(t, 0, -0.4), w, 0.7); for (const s of SIDES) k.rod([s * (hornX(z)[1] + 0.6), -2.6, z + 2], CRESCENT.spot(t, 0, -0.3), 0.26, { seg: 6, paint: 'metal' }); }
  mainGun(k, CRESCENT.spot(0.5, 0, 0.3), [0, -1, 0], { r: 2.2 });
  for (const s of SIDES) for (const z of [-25.4, 1, 28.6]) { const x = hornX(z)[0], y = z < -20 ? 1.8 : 0.2; k.hull([[z - 5.4, 0.2, 0.6, 0.6, s * (x - 0.3), y], [z - 2.4, 1.3, 2.4, 2.4, s * (x - 0.1), y], [z + 2.4, 1.3, 2.4, 2.4, s * (x - 0.1), y], [z + 6, 0.2, 0.6, 0.6, s * (x - 0.3), y]], { section: 'belt' }); }
  for (const p of lyreParts) { if (p.kind === 'pdturret') smallGun(k, p.pos, p.normal, { yaw: p.pos[0] * 0.05 * Math.sign(p.normal[1]) }); if (p.kind === 'emitter') emitter(k, p.pos, p.normal); if (p.kind === 'firenode') fireNode(k, p.pos, p.normal); }
  for (const s of SIDES) mainGun(k, [s * 12.6, 6.0, -22.4], [0, 1, 0], { yaw: -s * 0.08, r: 2.4, foot: 1.0 }); mainGun(k, [0, 6.8, 32 + 5], [0, 1, 0], { yaw: Math.PI, r: 2.0, foot: 1.4 });
  mainGun(k, [0, 8.0, 1], [0, 1, 0], { r: 2.3, foot: 1.0 });
  for (const x of [-6.2, 0, 6.2]) engine(k, [x, 0, 45], 2.35, x ? 14 : 20);
  stern(k, 7.2, 3.0);
  for (const s of SIDES) mast(k, [s * 11.9, 11.6, -38.4], 2.4, 0.3);
}
