// The destroyers' third round, one a navy, still nothing of it in the game: the Hegemony's is H1's long carriage with H2's sliding
// muzzle; the Compact's is C1's body with C2's folding fan, its two arms now the halves of one blunt bow. Drawn as the rounds before
// (shapes.js): 20 long, nose -z, up +y, stood five times as large and finished as the game's warships are. `open` draws it ready to fire.
import { armour } from '../../../src/gen/warships/fittings.js';
import { box, charge, drone, fatMissile, greatHatch, hatch, pair } from './shapes.js';

const SIDES = [1, -1];
// The paints of each navy's own guard ships (src/render/capitalguards.js), as in the second round.
const HEGEMONY = Object.freeze({ body: 0x6d747d, accent: 0xf07818, patch: 0x51575f, dark: 0x26292e, metal: 0x80868d, soot: 0x07080a, glass: 0x0a1118, fire: 0xff8a2c, lamp: 0xff9a2a, vein: 0xffc070, mark: 0x5a2414 });
const COMPACT = Object.freeze({ body: 0xe2dbc8, accent: 0x2d7fd6, patch: 0xb9b3a1, dark: 0x343a44, metal: 0x8b929b, soot: 0x07080a, glass: 0x0a1118, fire: 0x9fd8ff, lamp: 0x58c8ff, vein: 0xdcecff, iron: 0xa9b1bb, keen: 0x858e9a });

/** `draw` leaned forward: what stands `up` above `y0` goes `a` times that ahead. */
const lean = (k, a, y0, draw) => k.turned(([x, y, z]) => [x, y, z - a * (y - y0)], draw);
/** `draw` turned `a` about the upright through `at` (what lies aft goes to the right for a > 0) and stood there. */
const swung = (k, at, a, draw) => { const [c, s] = [Math.cos(a), Math.sin(a)]; k.turned(([x, y, z]) => [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c], draw); };
/** A hull of the square section, its ends dark. */
const slab = (k, rows, o = {}) => k.hull(rows, { section: 'block', ends: ['dark', 'dark'], ...o });
/** One storey of a tower, from `y0` to `y1` and `z0` to `z1`, `w` across its half, its front raked back by `rake` and its corners cut. */
function storey(k, x, [y0, y1], [z0, z1], w, { rake = 0.3, paint = 'body', cut = 0.24 } = {}) {
  const m = (y0 + y1) / 2, h = (y1 - y0) / 2, at = (q) => { const c = cut * 0.9; return [[x - w + c, z0 + q], [x + w - c, z0 + q], [x + w, z0 + q + c], [x + w, z1 - c], [x + w - c, z1], [x - w + c, z1], [x - w, z1 - c], [x - w, z0 + q + c]]; };
  const ring = (y, q) => { const r = at(q).map(([a, b]) => [a, y, b]); return [...r, r[0]]; };
  k.drape([ring(m - h, 0), ring(m + h, rake)], { paint, ends: [paint, paint] });
}
/** A band of lit panes round a storey's front and both its sides, `y` up, the front's `n` panes at `z`, the sides' from there aft. */
function panes(k, x, y, z, w, n, back, tall = 0.17) {
  const step = (w * 1.62) / n;
  for (let i = 0; i < n; i++) box(k, [step * 0.72, tall, 0.06], [x + (i - (n - 1) / 2) * step, y, z], 'vein', { cut: 0 });
  for (const s of SIDES) for (let i = 0; i < back; i++) box(k, [0.06, tall, 0.26], [x + s * w, y, z + 0.52 + i * 0.4], 'vein', { cut: 0 });
}

// ---------- the Hegemony's ----------

/** The gun's two rails in their yokes, open on top, the bed hot between them; `y` its axis, from `tip` to `end`, a yoke at each of `yokes`. */
function barrel(k, { y, tip, end, lit, yokes, w = 1.12 }) {
  const long = end - tip, mid = (tip + end) / 2;
  for (const s of SIDES) {
    box(k, [0.54, 1.3, long], [s * 0.62, y, mid], 'patch', { cut: 0.12 });
    box(k, [0.06, 0.8, long - 0.3], [s * 0.34, y + 0.06, mid], lit ? 'lamp' : 'mark', { cut: 0 });
    box(k, [0.16, 0.34, long - 4.2], [s * 0.94, y + 0.1, mid + 1.9], 'metal', { cut: 0 });
  }
  box(k, [0.8, 0.2, long - 0.2], [0, y - 0.5, mid], 'soot', { cut: 0 });
  box(k, [0.34, 0.12, long - 0.5], [0, y - 0.36, mid], lit ? 'vein' : 'mark', { cut: 0 });
  for (const z of yokes) {
    box(k, [w * 2 + 0.36, 0.44, 0.66], [0, y - 0.78, z], 'body', { cut: 0.1 });
    for (const s of SIDES) { box(k, [0.4, 1.7, 0.66], [s * w, y - 0.02, z], 'body', { cut: 0.1 }); box(k, [0.44, 0.16, 0.42], [s * w, y + 0.86, z], 'accent', { cut: 0 }); }
  }
}

/**
 * The muzzle: two square blocks that shut to one blunt hammer over the rails' tips and slide straight apart to fire. They ride on
 * three bars across a cradle under the rails and one over them; ribs of burnt steel line their inner faces.
 */
function muzzle(k, y, tip, open) {
  const x = open ? 1.86 : 0.87, back = tip + 3.3;
  slab(k, [[tip + 0.3, 0.7, 0.16, 0.12, 0, y - 0.82], [tip + 0.7, 0.84, 0.18, 0.3, 0, y - 0.82], [back + 0.5, 0.84, 0.18, 0.3, 0, y - 0.82]], { paint: 'patch' });
  for (const z of [tip + 1.0, tip + 2.6]) box(k, [open ? 4.4 : 2.4, 0.44, 0.56], [0, y - 0.84, z], 'metal', { cut: 0.07 });
  box(k, [open ? 4.4 : 2.4, 0.3, 0.6], [0, y + 0.84, tip + 2.6], 'metal', { cut: 0.07 });
  const j = slab(k, [[tip - 0.75, 0.66, 0.98, 1.04, x, y], [tip - 0.45, 0.82, 1.16, 1.24, x, y], [tip + 2.5, 0.84, 1.24, 1.32, x, y], [tip + 2.6, 0.74, 1.08, 1.16, x, y], [back, 0.7, 1.0, 1.08, x, y]], { both: true, paint: (z, s) => (s < -1 && s > -3 ? 'soot' : z > tip + 2.5 ? 'dark' : 'patch') });
  k.plate(j, [tip - 0.42, tip - 0.06], [-0.9, 3.9], { rise: 0.1, paint: 'accent', both: true });
  pair(k, [0.94, 1.5, 0.16], [x, y - 0.03, tip - 0.78], 'body', { cut: 0.06 });
  // Its armour in three breaks, the middle one a vent.
  for (const [a, b, paint] of [[0.04, 0.9, 'body'], [1.62, 2.44, 'body']]) { k.plate(j, [tip + a, tip + b], [1.06, 2.94], { rise: 0.12, paint, both: true }); k.plate(j, [tip + a, tip + b], [-0.86, 0.94], { rise: 0.1, paint, both: true }); }
  for (let i = 0; i < 3; i++) k.plate(j, [tip + 1.0 + i * 0.2, tip + 1.1 + i * 0.2], [1.14, 1.86], { rise: 0.06, paint: 'soot', both: true });
  for (const z of [0.2, 1.0, 1.8]) pair(k, [0.12, 1.7, 0.34], [x - 0.8, y, tip + z], open ? 'mark' : 'dark', { cut: 0 });
  // The square frame behind the blocks, fixed to the gun, that they slide against.
  pair(k, [0.5, 2.3, 0.62], [1.14, y - 0.06, back + 0.42], 'body', { cut: 0.12 });
  box(k, [2.78, 0.42, 0.62], [0, y - 1.02, back + 0.42], 'body', { cut: 0.1 });
  pair(k, [0.54, 0.18, 0.4], [1.14, y + 1.12, back + 0.42], 'accent', { cut: 0 });
}

/** The breech: a heavy sleeve over the gun's after end, slots in it open on the heat. */
function breech(k, y, z0, z1, w, lit) {
  const h = slab(k, [[z0, w * 0.8, 0.95, 1.1, 0, y], [z0 + 0.7, w, 1.25, 1.2, 0, y], [z1 - 0.8, w, 1.25, 1.2, 0, y], [z1, w * 0.72, 0.7, 1.1, 0, y]], { paint: 'patch' });
  k.plate(h, [z0 + 0.72, z0 + 1.06], [-2.6, 2.6], { rise: 0.12, paint: 'accent' });
  armour(k, h, [z0 + 1.1, z1 - 0.85], 2, [0.84, 1.9], { rise: 0.09, gap: 0.12, paint: 'body' });
  for (let i = 0; i < 4; i++) {
    box(k, [w * 1.2, 0.24, 0.58], [0, y + 1.22, z0 + 1.55 + i * 0.8], 'body', { cut: 0.05 });
    box(k, [w * 1.0, 0.1, 0.3], [0, y + 1.32, z0 + 1.55 + i * 0.8], 'soot', { cut: 0 });
    box(k, [w * 0.86, 0.1, 0.16], [0, y + 1.35, z0 + 1.55 + i * 0.8], lit ? 'lamp' : 'mark', { cut: 0 });
  }
}

/**
 * Blast plates, three a side, lapped and raked like a tank's scales: each a slab of steel with an orange edge, held off the hull
 * (its side at `from`) by two arms, its after edge out over the next one's front. `gone`: the right one of the middle has blown off.
 */
function scales(k, { x, y, zs, high, long, rake, from, gone }) {
  const cut = (i) => [[i, i], [i, long - i], [high * 0.62, long - i - rake * 0.62], [high - i, long - i * 1.4 - rake - 0.35], [high - i, i - rake], [high * 0.3, i * 0.9 - rake * 0.3]].map(([h, d]) => [h - high / 2, d - (long - rake) / 2]);
  for (const s of SIDES) zs.forEach((z, i) => {
    for (const q of SIDES) {
      const my = y + q * high * 0.2, mz = z - q * rake * 0.2;
      box(k, [x - from + 0.5, 0.42, 0.5], [s * ((x + from) / 2 - 0.2), my, mz], 'metal', { cut: 0 });
      box(k, [0.2, 0.8, 0.86], [s * (from + 0.12), my, mz], 'dark', { cut: 0 });
    }
    if (gone && s > 0 && i === 1) return;
    swung(k, [s * x, y, z], s * 0.24, () => {
      k.fin(cut(0), 0.34, [0, 0, 0], 0, { paint: 'accent', cut: 0.1, both: false });
      k.fin(cut(0.2), 0.5, [0, 0, 0], 0, { paint: 'patch', cut: 0.08, both: false });
      for (const q of SIDES) box(k, [0.66, 0.42, 0.42], [0, q * high * 0.2, -q * rake * 0.2], 'body', { cut: 0 });
    });
  });
}

/** The slanted chute: a roofed run falling aft between the engines, the next charge in its mouth behind two orange stops, another above it in the dark. */
function chute(k, open) {
  const fall = 0.42, z0 = 5.2;
  k.turned(([x, y, z]) => [x, y - fall * (z - z0), z], () => {
    box(k, [1.9, 0.3, 5.2], [0, 0.55, 7.7], 'dark', { cut: 0.05 });
    for (const s of SIDES) { slab(k, [[5.0, 0.16, 1.0, 0.6, s * 0.95, 1.2], [8.7, 0.16, 1.0, 0.6, s * 0.95, 1.2], [10.3, 0.16, 0.1, 0.6, s * 0.95, 1.2]], { paint: 'patch' }); box(k, [0.24, 0.14, 1.7], [s * 0.95, 1.85, 9.5], 'accent', { cut: 0.03, rot: [0.54, 0, 0] }); }
    const roof = slab(k, [[4.9, 0.9, 0.1, 0.3, 0, 2.15], [5.4, 1.12, 0.24, 0.2, 0, 2.15], [8.4, 1.12, 0.24, 0.2, 0, 2.15]], { paint: 'patch' });
    armour(k, roof, [5.5, 8.0], 2, [0.06, 0.94], { rise: 0.08, gap: 0.14, paint: 'body' });
    box(k, [2.26, 0.5, 0.34], [0, 2.2, 8.3], 'accent', { cut: 0.06 });
    charge(k, [0, 1.42, 9.25], 0.74);
    if (!open) charge(k, [0, 1.42, 7.6], 0.74);
    for (const s of SIDES) box(k, [0.34, 0.5, 0.3], [s * 0.72, 0.85, 10.0], 'accent', { cut: 0.05 });
  });
}

/** The bridge, low and broad on the right engine block: one sloped house, a slit of lit panes under a heavy brow, and set into its roof the gun's director, a squat hood with one slot. */
function island(k, x, y, z) {
  storey(k, x, [y - 0.2, y + 0.72], [z - 1.3, z + 1.4], 1.24, { rake: 0.62, paint: 'patch', cut: 0.34 });
  for (const s of SIDES) box(k, [0.16, 0.5, 1.3], [x + s * 1.2, y + 0.26, z + 0.5], 'body', { cut: 0.05 });
  storey(k, x, [y + 0.7, y + 1.06], [z - 0.72, z + 1.18], 1.04, { rake: 0, paint: 'glass' });
  panes(k, x, y + 0.89, z - 0.73, 1.05, 6, 3);
  storey(k, x, [y + 1.04, y + 1.4], [z - 1.02, z + 1.34], 1.22, { rake: 0.3, cut: 0.34 });
  storey(k, x, [y + 1.38, y + 1.74], [z - 0.1, z + 1.1], 0.66, { rake: 0.24, paint: 'patch' });
  box(k, [0.8, 0.1, 0.1], [x, y + 1.55, z], 'soot', { cut: 0 });
  box(k, [1.7, 0.1, 0.22], [x, y + 1.42, z - 0.46], 'accent', { cut: 0 });
}

/** The gun's radiator on the left engine block: five thick fins in a tray, hot between. */
function radiator(k, x, y, z, lit) {
  storey(k, x, [y - 0.2, y + 0.26], [z - 1.25, z + 1.3], 1.16, { rake: 0.2, paint: 'patch' });
  for (let i = 0; i < 5; i++) box(k, [1.8, 0.74, 0.2], [x, y + 0.52, z - 0.8 + i * 0.42], i % 2 ? 'body' : 'metal', { cut: 0 });
  box(k, [1.5, 0.3, 1.8], [x, y + 0.4, z + 0.04], lit ? 'lamp' : 'mark', { cut: 0 });
  for (const s of SIDES) box(k, [0.22, 0.66, 2.1], [x + s * 0.98, y + 0.44, z + 0.04], 'body', { cut: 0.06 });
}

/** The Hegemony's: the gun laid high along its back, bare for a third of the ship ahead of it, its blunt muzzle in two blocks; two armoured shoulders lean ahead over it; the one missile lies in a cradle under the barrel; three blast plates cover either side of the waist; the charges come down a chute between the engines. */
function hegemony(k, { open = false } = {}) {
  const y = 1.5, tip = -10.2;
  barrel(k, { y, tip, end: 2.4, lit: open, yokes: [-3.9, -0.2] });
  breech(k, y, 0.9, 6.4, 1.6, open);
  muzzle(k, y, tip, open);
  slab(k, [[-7.0, 0.7, 0.25, 0.4, 0, 0.35], [-5.6, 1.35, 0.4, 0.7, 0, 0.35], [-1, 1.55, 0.5, 1.4, 0, 0.35], [5.8, 1.75, 0.6, 1.6, 0, 0.35]], { paint: 'patch' });
  // The shoulders, their tops ahead of their feet: a glacis, an orange edge, three breaks of armour on the flank and the top.
  lean(k, 0.5, 0, () => {
    const h = slab(k, [[-4.2, 0.62, 1.7, 1.1, 2.0, 0.3], [-3.0, 1.02, 2.5, 1.6, 2.4, 0.3], [-0.2, 1.14, 2.6, 1.75, 2.52, 0.3], [1.0, 0.8, 1.9, 1.4, 2.25, 0.3]], { both: true, paint: 'patch' });
    pair(k, [0.84, 1.9, 0.16], [2.0, 0.6, -4.22], 'patch', { cut: 0.06 });
    k.plate(h, [-4.05, -3.2], [1.12, 2.88], { rise: 0.08, paint: 'body', both: true });
    k.plate(h, [-3.12, -2.8], [-1.0, 2.94], { rise: 0.17, paint: 'accent', both: true });
    for (const [a, b] of [[1.08, 1.52], [1.6, 2.92]]) armour(k, h, [-2.74, -0.24], 2, [a, b], { rise: 0.13, gap: 0.14, paint: 'body' });
    armour(k, h, [-2.74, -0.24], 2, [-0.8, 0.94], { rise: 0.1, gap: 0.14, paint: 'body' });
    k.plate(h, [-0.18, 0.08], [-1.0, 2.94], { rise: 0.15, paint: 'accent', both: true });
    });
  // The one missile, half sunk in the belly: a rail along either side, three frames of the hull round it.
  fatMissile(k, [0, -1.1, -3.7], 1.02, 8.0);
  slab(k, [[-6.6, 0.16, 0.2, 0.2, 1.24, -1.5], [-6.0, 0.24, 0.3, 0.3, 1.28, -1.5], [0.6, 0.24, 0.3, 0.3, 1.28, -1.5]], { both: true, paint: 'body' });
  for (const z of [-5.6, -3.4, -0.6]) { pair(k, [0.42, 2.0, 0.7], [1.36, -1.05, z], 'body', { cut: 0.1 }); box(k, [2.7, 0.28, 0.7], [0, -2.14, z], 'accent', { cut: 0.08 }); }
  // The waist, its pipes and frames bare behind the plates.
  for (const z of [1.2, 2.8, 4.4]) pair(k, [0.6, 1.7, 0.44], [1.75, 0.1, z], 'dark');
  for (const yy of [-0.35, 0.45]) k.rod([2.0, yy, -0.4], [2.0, yy, 6.0], 0.17, { seg: 8, paint: 'metal', both: true, ends: false });
  scales(k, { x: 3.05, y: 0.25, zs: [1.5, 3.05, 4.6], high: 3.4, long: 2.5, rake: 1.1, from: 1.95, gone: open });
  // The stern, parted by the chute: a block a side, and in it, under a cowl of its own armour, two flat engines.
  const stern = slab(k, [[5.6, 1.05, 1.4, 1.3, 2.2, 0.1], [6.3, 1.4, 1.85, 1.7, 2.5, 0.1], [8.8, 1.4, 1.85, 1.7, 2.5, 0.1], [9.1, 1.2, 1.55, 1.45, 2.5, 0.1]], { both: true, paint: 'patch' });
  k.plate(stern, [5.72, 6.24], [1.1, 2.9], { rise: 0.08, paint: 'body', both: true });
  for (const [a, b] of [[1.08, 1.46], [1.54, 2.92]]) armour(k, stern, [6.34, 8.3], 2, [a, b], { rise: 0.12, gap: 0.12, paint: 'body' });
  k.plate(stern, [8.4, 8.74], [-0.95, 2.95], { rise: 0.15, paint: 'accent', both: true });
  k.drum([2.5, 0.03], [[8.9, 1.22, 1.5, 'body'], [9.9, 1.22, 1.5, 'body'], [10.15, 1.12, 1.4, 'dark'], [10.15, 0.98, 1.26, 'soot'], [9.3, 0.98, 1.26, 'soot'], [9.3, 0.02, 0.02, 'soot']], { ring: 'square', both: true });
  pair(k, [2.1, 0.16, 0.9], [2.5, 0.03, 9.7], 'dark', { cut: 0 });
  for (const yy of [0.62, -0.56]) k.bell([2.5, yy, 10.1], 0.9, 0.52, { still: true, both: true, ring: 'square' });
  box(k, [3.0, 1.4, 4.0], [0, -0.95, 6.9], 'patch', { cut: 0.2 });
  chute(k, open);
  island(k, 2.5, 2.0, 7.3);
  radiator(k, -2.5, 2.0, 7.3, open);
}

// ---------- the Compact's ----------

/** Six-sided cells down each flank as on the Swarm's own ship, a drone in each, in a rack let on to the hull: `x` (by z) the hull's side. `open`: the first a side is out, at `out`. */
function racks(k, { x, y, zs, open, out }) {
  const long = zs.at(-1) - zs[0] + 2.3, mid = (zs[0] + zs.at(-1)) / 2, turn = Math.atan2(x(zs.at(-1)) - x(zs[0]), zs.at(-1) - zs[0]);
  for (const s of SIDES) {
    swung(k, [s * (x(mid) - 0.12), y, mid], s * turn, () => {
      for (const q of SIDES) { box(k, [0.92, 0.24, long], [s * 0.15, q * 1.02, 0], 'patch', { cut: 0.07 }); box(k, [0.18, 0.56, 0.4], [s * 0.44, q * 0.72, q * (long / 2 - 0.3)], 'patch', { cut: 0 }); }
      box(k, [0.1, 0.12, long - 0.5], [s * 0.6, 1.02, 0], 'accent', { cut: 0 });
      box(k, [0.16, 1.9, long - 0.2], [0, 0, 0], 'dark', { cut: 0.03 });
      zs.forEach((z, i) => {
        const at = z - mid;
        k.turned(([a, b, c]) => [s * c, b, at - s * a], () => k.drum([0, 0], [[-0.1, 0.96, 0.94, 'iron'], [0.56, 0.96, 0.94, 'iron'], [0.56, 0.82, 0.8, 'soot'], [0.09, 0.82, 0.8, 'soot'], [0.09, 0.02, 0.02, 'soot']], { seg: 6, both: false }));
        if (!(open && i === 0)) drone(k, [s * 0.3, 0, at], s);
      });
    });
    if (open) drone(k, [s * out[0], out[1], out[2]]);
  }
}
/** The great missile's hatch, `w` across: shut, two thick leaves in a blue coaming with a bar of dogs along their seam; open, as last round's. */
function great(k, [x, y, z], w, open) {
  if (open) { greatHatch(square(k), [x, y, z], w, true); return; }
  for (const q of SIDES) {
    box(k, [0.26, 0.32, w], [x + q * (w - 0.26) / 2, y + 0.16, z], 'accent', { cut: 0.05 });
    box(k, [w - 0.52, 0.32, 0.26], [x, y + 0.16, z + q * (w - 0.26) / 2], 'accent', { cut: 0.05 });
    box(k, [w / 2 - 0.3, 0.3, w - 0.56], [x + q * (w / 4 - 0.11), y + 0.22, z], 'body', { cut: 0.07 });
    for (const d of SIDES) box(k, [0.34, 0.1, 0.18], [x + q * 0.2, y + 0.4, z + d * 0.5], 'iron', { cut: 0 });
  }
}
/** The kit with its boxes' edges left square: for what is drawn many times and small. */
const square = (k) => ({ ...k, box: (size, at, o) => k.box(size, at, { ...o, cut: 0 }) });
/** Eight hatches at `spots` ([x, z] on the right) and their mirrors, on a deck `y` high. */
const eight = (k, y, w, spots, open) => { for (const [x, z] of spots) for (const s of SIDES) hatch(square(k), [s * x, y, z], w, s, open); };

/**
 * The fan: five flat radar faces, a leaf between each two, hinged round a hub at `at`. Folded (`open` false) they lie aft along the back, edge to edge, a
 * faceted shell over the drum that holds their works; at work each stands up about its own hinge and they make a crown, faces ahead.
 */
function fan(k, at, open) {
  const L = 4.1, [w0, w1] = [0.4, 0.87], rho = 1.25, tip = open ? 1.3 : 0.38, step = 0.62, z = (d) => at[2] + d;
  k.drum([at[0], at[1]], [[z(-0.75), 0.02, 0.02, 'glass'], [z(-0.75), 0.5, 0.5, 'glass'], [z(-0.75), 0.55, 0.55, open ? 'vein' : 'dark'], [z(-0.7), 0.62, 0.62, 'accent'], [z(-0.45), 1.0, 1.0, 'accent'], [z(-0.3), 1.34, 1.34, 'body'], [z(0.35), 1.34, 1.34, 'body'], [z(0.6), 0.9, 0.9, 'dark'], [z(0.6), 0.02, 0.02, 'dark']], { seg: 20, both: false });
  // What the shell lies over: the works, banded, a door in the after end.
  k.drum([at[0], at[1]], [[z(0.3), 0.62, 0.62, 'patch'], [z(1.3), 1.0, 1.0, 'dark'], [z(1.5), 1.0, 1.0, 'dark'], [z(1.5), 1.08, 1.08, 'patch'], [z(2.5), 1.45, 1.45, 'dark'], [z(2.7), 1.45, 1.45, 'dark'], [z(2.7), 1.54, 1.54, 'patch'], [z(3.45), 1.8, 1.8, 'body'], [z(3.7), 1.8, 1.8, 'body'], [z(3.85), 1.6, 1.6, 'dark'], [z(3.85), 0.02, 0.02, 'dark']], { seg: 16, both: false });
  const [sa, ca] = [Math.sin(tip), Math.cos(tip)];
  /** Local x across a face, y out of it, z along it from its hinge; `sink` how far under the faces. */
  const stand = (i, sink, draw) => { const [sp, cp] = [Math.sin(i * step), Math.cos(i * step)]; k.turned(([x, y, d]) => { const out = rho + d * sa + (y - sink) * ca; return [at[0] + sp * out + cp * x, at[1] + cp * out - sp * x, at[2] + d * ca - (y - sink) * sa]; }, draw); };
  for (let i = -2; i <= 2; i++) stand(i, 0, () => {
    const half = (d, m) => (w0 + ((w1 - w0) * d) / L) - m, trap = (a, b, m) => [[-half(a, m), a], [half(a, m), a], [half(b, m), b], [-half(b, m), b]];
    k.sheet([[-w0, -0.2], [w0, -0.2], [w1, L - 0.2], [w1 * 0.86, L], [-w1 * 0.86, L], [-w1, L - 0.2]], 0, 0.34, { paint: 'body', cut: 0.08, both: false });
    for (const [a, b] of [[0.4, 1.45], [1.6, 2.65], [2.8, 3.75]]) k.sheet(trap(a, b, 0.16), 0.16, 0.14, { paint: 'accent', cut: 0.03, both: false });
    if (open) for (const d of [1.525, 2.725]) box(k, [half(d, 0.2) * 2, 0.1, 0.09], [0, 0.17, d], 'vein', { cut: 0 });
    if (open) box(k, [0.3, 0.34, L * 0.8], [0, -0.26, L * 0.44], 'patch', { cut: 0.06 });
    box(k, [w0 * 2.0, 0.5, 0.5], [0, -0.05, -0.1], 'dark', { cut: 0.1 });
  });
  // The leaves between them: folded double under the faces when shut, filling the gaps at work.
  const wide = open ? 1.1 : 0.62;
  for (let i = -1.5; i <= 1.5; i++) stand(i, 0.36, () => {
    k.sheet([[-0.3, -0.2], [0.3, -0.2], [wide, L - 0.12], [-wide, L - 0.12]], 0, 0.24, { paint: 'patch', cut: 0.05, both: false });
    if (open) for (const [a, b] of [[1.0, 2.2], [2.4, 3.75]]) k.sheet([[-0.2 - a * 0.13, a], [0.2 + a * 0.13, a], [0.2 + b * 0.13, b], [-0.2 - b * 0.13, b]], 0.12, 0.1, { paint: 'accent', cut: 0.02, both: false });
  });
}

/** One of its engines: the Swarm's command ship's, an armoured square shell stepped down to its collar, `w` by `h` its half, its mouth at `z`. */
function engine(k, x, y, z, w, h, both) {
  const r = (d, t, p) => [z + d, w * t, h * t, p];
  k.drum([x, y], [r(-3.0, 0.8, 'patch'), r(-2.75, 1, 'body'), r(-1.75, 1, 'accent'), r(-1.45, 1, 'body'), r(-1.0, 0.96, 'patch'), r(-0.6, 0.86, 'dark'), r(-0.5, 0.78, 'dark'), r(-0.5, 0.02, 'dark')], { ring: 'square', both });
  k.bell([x, y, z], w * 0.74, h * 0.74, { still: true, both, ring: 'square' });
}

/** The Compact's bridge, stepped and swept back: two deckhouses, the bridge deck with its wings and its band of panes, and behind it one broad raked stack. */
function castle(k, z) {
  storey(k, 0, [0.8, 1.9], [z - 1.7, z + 1.6], 2.0, { rake: 0.5, paint: 'patch' });
  storey(k, 0, [1.9, 2.9], [z - 1.0, z + 1.4], 1.5, { rake: 0.4 });
  for (const s of SIDES) for (let i = 0; i < 3; i++) box(k, [0.05, 0.16, 0.34], [s * 2.0, 1.45, z - 0.5 + i * 0.6], 'vein', { cut: 0 });
  // The bridge deck and its wings.
  storey(k, 0, [2.86, 3.2], [z - 1.15, z + 1.2], 1.8, { rake: 0 });
  pair(k, [0.9, 0.3, 1.1], [2.05, 3.03, z - 0.1], 'body', { cut: 0.08 });
  pair(k, [0.12, 0.3, 1.1], [2.44, 3.2, z - 0.1], 'patch', { cut: 0 });
  storey(k, 0, [3.2, 3.62], [z - 0.95, z + 1.0], 1.5, { rake: 0.1, paint: 'glass' });
  panes(k, 0, 3.42, z - 0.92, 1.51, 7, 3, 0.2);
  storey(k, 0, [3.6, 3.86], [z - 1.2, z + 1.15], 1.7, { rake: 0.14 });
  box(k, [2.6, 0.1, 0.34], [0, 3.88, z - 0.78], 'accent', { cut: 0.02 });
  // The stack.
  const t = [[3.7, -0.1, 1.3, 0.5], [4.9, 0.55, 1.45, 0.34]].map(([y, a, b, w]) => { const r = [[-w * 0.6, a], [w * 0.6, a], [w, a + 0.25], [w, b], [-w, b], [-w, a + 0.25]].map(([x, d]) => [x, y, z + d]); return [...r, r[0]]; });
  k.drape(t, { paint: 'patch', ends: ['patch', 'dark'] });
  box(k, [0.7, 0.14, 0.06], [0, 4.4, z + 0.32], 'accent', { cut: 0, rot: [-0.5, 0, 0] });
}

/** The Compact's: a deep body between two side hulls that run forward as the halves of one broad, blunt bow, a slip between them for its drones; the fan radar at the slip's head, folded along the deck; the missiles behind it, then the bridge. */
function compact(k, { open = false } = {}) {
  const deck = slab(k, [[-5.6, 1.5, 0.3, 0.9, 0, 0], [-4.6, 2.0, 0.85, 1.3, 0, 0], [0.2, 2.9, 0.9, 1.45, 0, 0], [5.8, 3.0, 0.95, 1.6, 0, 0], [8.4, 2.3, 0.9, 1.3, 0, 0]], { paint: 'patch' });
  armour(k, deck, [-0.1, 6.0], 3, [0.02, 0.96], { rise: 0.06, gap: 0.1, paint: 'body' });
  // The side hulls: square and as broad as they are deep at the bow, out to the racks, in again to the engines.
  const side = k.hull([[-9.4, 1.42, 0.78, 0.86, 2.42, -0.3], [-9.05, 1.6, 1.0, 1.12, 2.5, -0.28], [-5.6, 1.6, 1.15, 1.5, 2.76, -0.12], [-1, 1.2, 1.32, 1.62, 4.0, 0], [4, 1.1, 1.32, 1.58, 3.8, 0.1], [7.6, 1.0, 1.2, 1.35, 3.2, 0.1]], { section: 'block', smooth: true, both: true, steps: 5, paint: 'patch', ends: ['dark', 'dark'] });
  k.plate(side, [-9.0, -8.6], [-3.9, 3.9], { rise: 0.1, paint: 'accent', both: true });
  armour(k, side, [-8.52, -0.3], 4, [1.04, 1.9], { rise: 0.1, gap: 0.12, paint: 'body' });
  armour(k, side, [-8.52, -0.3], 4, [2.0, 2.96], { rise: 0.1, gap: 0.12, paint: (i) => (i === 1 ? 'patch' : 'body') });
  armour(k, side, [-8.52, 6.9], 6, [-0.88, 0.9], { rise: 0.08, gap: 0.12, paint: (i) => (i === 4 ? 'patch' : 'body') });
  k.plate(side, [-8.2, -2.9], [1.9, 2.12], { rise: 0.16, paint: 'accent', both: true });
  pair(k, [2.1, 1.06, 0.16], [2.42, -0.34, -9.42], 'body', { cut: 0.05 });
  // The shallow slip between the bow's halves: a floor that runs down and out to the same face as they, lamps set in it, a blue lip.
  slab(k, [[-9.05, 1.2, 0.1, 0.9, 0, -0.42], [-8.75, 1.2, 0.2, 1.0, 0, -0.38], [-5.0, 1.3, 0.2, 0.9, 0, 0.05]], { paint: (z, q) => (q < 1 ? 'dark' : 'patch') });
  for (let i = 0; i < 3; i++) box(k, [1.3, 0.08, 0.14], [0, -0.1 + i * 0.065, -8.3 + i * 0.56], 'lamp', { cut: 0 });
  box(k, [2.0, 0.26, 0.3], [0, -0.3, -8.92], 'accent', { cut: 0.06 });
  // The foredeck that joins the halves, down to its step at the slip's head, and the fan on its block.
  const fore = slab(k, [[-6.95, 1.3, 0.3, 0.7, 0, 0.42], [-6.7, 1.3, 0.42, 0.7, 0, 0.42], [-4.6, 1.5, 0.5, 0.7, 0, 0.42]], { paint: 'patch' });
  k.plate(fore, [-6.66, -5.2], [-0.94, 0.94], { rise: 0.08, paint: 'body' });
  box(k, [1.9, 0.16, 0.1], [0, 0.5, -6.97], 'accent', { cut: 0 });
  slab(k, [[-5.5, 1.1, 0.3, 0.9, 0, 0.2], [-5.0, 1.5, 0.6, 0.9, 0, 0.2], [-0.6, 1.9, 0.9, 0.9, 0, 0.2], [-0.2, 1.7, 0.7, 0.9, 0, 0.2]], { paint: 'body' });
  fan(k, [0, 1.15, -4.2], open);
  great(k, [0, 0.94, 1.45], 2.3, open);
  eight(k, 0.96, 1.2, [[0.66, 3.35], [1.94, 3.35], [0.66, 4.7], [1.94, 4.7]], open);
  racks(k, { x: (z) => (z < 1 ? 5.2 : z < 3 ? 5.08 : 4.94), y: -0.15, zs: [0.3, 2.35, 4.4], open, out: [8.2, 0.6, -4.5] });
  castle(k, 7.3);
  engine(k, 3.15, 0, 10.2, 1.3, 1.36, true);
  slab(k, [[7.6, 1.8, 0.9, 1.1, 0, 0], [9.0, 1.7, 0.8, 0.95, 0, 0]], { paint: 'patch' });
  k.bell([0.86, -0.05, 9.9], 0.74, 0.66, { still: true, both: true, ring: 'square' });
}

/** What the game finishes and lights a warship with (render/warship.js), about as much of its paint given off as its navy's guard ships do. */
const LOOK = { hegemony: { paints: HEGEMONY, fill: 0.36, flame: 0xffa040 }, compact: { paints: COMPACT, fill: 0.12, flame: 0x9fd8ff } };
const stood = (name, side, draw) => ({ name, warship: {
  id: name, name, unit: 5, length: 100, fittings: [], scars: [], soot: [], draw,
  look: { ...LOOK[side], window: 0.8, lamp: 1.4, flame: { color: LOOK[side].flame, long: 14, radius: 60, burn: 0.45 } },
} });
const TWO = [['HD', 'hegemony', hegemony], ['CD', 'compact', compact]];
/** The two as they fly: what `modelcheck --from` reads. */
export const MODELS = TWO.map(([name, side, draw]) => stood(name, side, (k) => draw(k)));
/** The two ready to fire (the Compact's two drones are out, joined to nothing, as meant). */
export const OPEN = TWO.map(([name, side, draw]) => stood(`${name}, open`, side, (k) => draw(k, { open: true })));
