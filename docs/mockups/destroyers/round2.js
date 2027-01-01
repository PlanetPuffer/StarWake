// The destroyers' second round, still rough shapes and nothing of it in the game: the Hegemony's gun carriage twice (H1, H2) and
// the Compact's fork three ways (C1 to C3). Drawn as the first round's (shapes.js): 20 long, nose -z, up +y, stood five times
// as large and finished as the game's warships are. `open` draws a take ready to fire.
import { armour, windows } from '../../../src/gen/warships/fittings.js';
import { box, bridge, charge, drone, fatMissile, greatHatch, hatch, pair } from './shapes.js';

const SIDES = [1, -1];
// The paints of each navy's own guard ships (src/render/capitalguards.js); vein from its cruiser's, mark the gun's cooled heat, iron and keen the Swarm's steel.
const HEGEMONY = Object.freeze({ body: 0x6d747d, accent: 0xf07818, patch: 0x51575f, dark: 0x26292e, metal: 0x80868d, soot: 0x07080a, glass: 0x0a1118, fire: 0xff8a2c, lamp: 0xff9a2a, vein: 0xffc070, mark: 0x5a2414 });
const COMPACT = Object.freeze({ body: 0xe2dbc8, accent: 0x2d7fd6, patch: 0xb9b3a1, dark: 0x343a44, metal: 0x8b929b, soot: 0x07080a, glass: 0x0a1118, fire: 0x9fd8ff, lamp: 0x58c8ff, vein: 0xdcecff, iron: 0xa9b1bb, keen: 0x858e9a });

/** `draw` leaned forward: what stands `up` above `y0` goes `a` times that ahead. */
const lean = (k, a, y0, draw) => k.turned(([x, y, z]) => [x, y, z - a * (y - y0)], draw);
/** `draw` turned `a` about the upright through `at` (what lies aft goes to the right for a > 0) and stood there. */
const swung = (k, at, a, draw) => { const [c, s] = [Math.cos(a), Math.sin(a)]; k.turned(([x, y, z]) => [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c], draw); };
/** A hull of the square section, its ends dark. */
const slab = (k, rows, o = {}) => k.hull(rows, { section: 'block', ends: ['dark', 'dark'], ...o });

// ---------- the Hegemony's ----------

/** The gun's two rails in their yokes, open on top, the bed hot between them; `y` its axis, from `tip` to `end`, a yoke at each of `yokes`. */
function barrel(k, { y, tip, end, lit, yokes, w = 1.12 }) {
  const long = end - tip, mid = (tip + end) / 2;
  for (const s of SIDES) {
    box(k, [0.54, 1.3, long], [s * 0.62, y, mid], 'patch', { cut: 0.12 });
    box(k, [0.06, 0.8, long - 0.3], [s * 0.34, y + 0.06, mid], lit ? 'lamp' : 'mark', { cut: 0 });
    box(k, [0.16, 0.34, long - 1.2], [s * 0.94, y + 0.1, mid + 0.4], 'metal', { cut: 0.05 });
  }
  box(k, [0.8, 0.2, long - 0.2], [0, y - 0.5, mid], 'soot', { cut: 0 });
  box(k, [0.34, 0.12, long - 0.5], [0, y - 0.36, mid], lit ? 'vein' : 'lamp', { cut: 0 });
  for (const z of yokes) {
    box(k, [w * 2 + 0.36, 0.44, 0.66], [0, y - 0.78, z], 'body', { cut: 0.1 });
    for (const s of SIDES) { box(k, [0.4, 1.7, 0.66], [s * w, y - 0.02, z], 'body', { cut: 0.1 }); box(k, [0.44, 0.16, 0.42], [s * w, y + 0.86, z], 'accent', { cut: 0.04 }); }
  }
}

/** The breech: a heavy sleeve over the gun's after end, slots in it open on the heat. */
function breech(k, y, z0, z1, w, lit) {
  const h = slab(k, [[z0, w * 0.8, 0.95, 1.1, 0, y], [z0 + 0.7, w, 1.25, 1.2, 0, y], [z1 - 0.8, w, 1.25, 1.2, 0, y], [z1, w * 0.72, 0.7, 1.1, 0, y]], { paint: 'body' });
  k.plate(h, [z0 + 0.75, z0 + 1.1], [-2.6, 2.6], { rise: 0.1, paint: 'accent' });
  const n = Math.floor((z1 - z0 - 2.4) / 0.8);
  for (let i = 0; i < n; i++) {
    box(k, [w * 1.05, 0.2, 0.46], [0, y + 1.22, z0 + 1.7 + i * 0.8], 'soot', { cut: 0.03 });
    box(k, [w * 0.86, 0.1, 0.2], [0, y + 1.31, z0 + 1.7 + i * 0.8], lit ? 'lamp' : 'mark', { cut: 0 });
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
      box(k, [x - from + 0.5, 0.42, 0.5], [s * ((x + from) / 2 - 0.2), my, mz], 'metal', { cut: 0.06 });
      box(k, [0.2, 0.8, 0.86], [s * (from + 0.12), my, mz], 'dark', { cut: 0.05 });
    }
    if (gone && s > 0 && i === 1) return;
    swung(k, [s * x, y, z], s * 0.24, () => {
      k.fin(cut(0), 0.34, [0, 0, 0], 0, { paint: 'accent', cut: 0.1, both: false });
      k.fin(cut(0.2), 0.48, [0, 0, 0], 0, { paint: 'patch', cut: 0.08, both: false });
      for (const q of SIDES) box(k, [0.6, 0.3, 0.3], [0, q * high * 0.2, -q * rake * 0.2], 'metal', { cut: 0.08 });
    });
  });
}

/** H1's mouth: two long jaws of armour hinged behind it, shut to one blunt chisel over the rails' tips, swung apart to fire. */
function hingedJaws(k, y, tip, open) {
  const turn = open ? -0.3 : 0, o = { both: true, rot: [0, turn, 0], pivot: [1.36, y, tip + 3.0] };
  const j = slab(k, [[tip - 1.0, 0.32, 0.5, 0.65, 0.4, y], [tip - 0.2, 0.58, 0.88, 0.98, 0.72, y], [tip + 1.5, 0.62, 1.08, 1.08, 0.96, y], [tip + 3.0, 0.42, 0.95, 0.95, 1.36, y], [tip + 3.5, 0.3, 0.7, 0.7, 1.3, y]], { ...o, paint: (z, s) => (s < -1 && s > -3 ? 'soot' : 'body') });
  k.plate(j, [tip - 0.6, tip - 0.25], [0.1, 3.9], { rise: 0.08, paint: 'accent', both: true });
  k.plate(j, [tip + 0.1, tip + 2.6], [1.1, 2.9], { rise: 0.12, paint: 'patch', both: true });
  pair(k, [0.6, 2.1, 0.7], [1.3, y, tip + 3.0], 'dark', { cut: 0.14 }); // the hinge
}

/** H2's mouth: two square hammer blocks that slide straight apart on four bars, an orange lip where they meet. */
function slidingJaws(k, y, tip, open) {
  const x = open ? 1.72 : 0.86;
  for (const q of SIDES) box(k, [open ? 4.1 : 2.5, 0.32, 0.5], [0, y + q * 0.84, tip + 1.3], 'metal', { cut: 0.08 });
  const j = slab(k, [[tip - 0.7, 0.54, 0.75, 0.85, x - 0.12, y], [tip - 0.15, 0.7, 1.12, 1.18, x, y], [tip + 1.7, 0.72, 1.22, 1.22, x + 0.03, y], [tip + 2.2, 0.52, 0.95, 0.95, x + 0.08, y]], { both: true, paint: (z, s) => (s < -1 && s > -3 ? 'soot' : 'body') });
  k.plate(j, [tip + 0.35, tip + 1.6], [1.1, 2.9], { rise: 0.12, paint: 'patch', both: true });
  k.plate(j, [tip - 0.1, tip + 0.2], [-0.9, 3.9], { rise: 0.1, paint: 'accent', both: true });
}

/** H1: the gun laid high along its back and bare for a third of the ship ahead of it; two armoured shoulders stand over it, leaning ahead; the one missile lies in a cradle of the hull under the barrel, its nose showing; and the seismic charges come down a slanted chute through the stern. */
function hegemony1(k, { open = false } = {}) {
  const y = 1.5, tip = -10.2;
  barrel(k, { y, tip, end: 2.4, lit: open, yokes: [-6.1, -4.7, -0.2] });
  breech(k, y, 0.9, 6.4, 1.6, open);
  hingedJaws(k, y, tip, open);
  slab(k, [[-7.0, 0.7, 0.25, 0.4, 0, 0.35], [-5.6, 1.35, 0.4, 0.7, 0, 0.35], [-1, 1.55, 0.5, 1.4, 0, 0.35], [5.8, 1.75, 0.6, 1.6, 0, 0.35]], { paint: 'body' });
  // The shoulders, their tops ahead of their feet.
  lean(k, 0.5, 0, () => {
    const h = slab(k, [[-4.1, 0.5, 1.6, 1.0, 1.95, 0.3], [-2.9, 1.0, 2.5, 1.6, 2.4, 0.3], [-0.2, 1.12, 2.6, 1.75, 2.52, 0.3], [1.0, 0.7, 1.9, 1.4, 2.2, 0.3]], { both: true });
    armour(k, h, [-2.6, -0.4], 2, [1.1, 2.9], { rise: 0.12, lift: 0.2, gap: 0.16, paint: (i) => (i ? 'body' : 'patch') });
    k.plate(h, [-3.05, -2.75], [-1.0, 2.9], { rise: 0.16, paint: 'accent', both: true });
    k.plate(h, [-0.15, 0.1], [-1.0, 2.9], { rise: 0.14, paint: 'accent', both: true });
  });
  // The one missile, half sunk in the belly: a rail along either side, three frames of the hull round it.
  fatMissile(k, [0, -1.1, -3.7], 1.02, 8.0);
  slab(k, [[-6.6, 0.16, 0.2, 0.2, 1.24, -1.5], [-6.0, 0.24, 0.3, 0.3, 1.28, -1.5], [0.6, 0.24, 0.3, 0.3, 1.28, -1.5]], { both: true, paint: 'body' });
  for (const z of [-5.6, -3.4, -0.6]) { pair(k, [0.42, 2.0, 0.7], [1.36, -1.05, z], 'body', { cut: 0.1 }); box(k, [2.7, 0.28, 0.7], [0, -2.14, z], 'accent', { cut: 0.08 }); }
  // The waist, its pipes and frames bare behind the plates.
  for (const z of [1.2, 2.8, 4.4]) pair(k, [0.6, 1.7, 0.44], [1.75, 0.1, z], 'dark');
  for (const yy of [-0.35, 0.45]) k.rod([2.0, yy, -0.4], [2.0, yy, 6.0], 0.17, { seg: 8, paint: 'metal', both: true });
  scales(k, { x: 3.05, y: 0.25, zs: [1.5, 3.05, 4.6], high: 3.4, long: 2.5, rake: 1.1, from: 1.95, gone: open });
  // The stern, parted by the chute.
  const stern = slab(k, [[5.6, 1.1, 1.4, 1.3, 1.95, 0.1], [6.3, 1.5, 1.85, 1.7, 2.35, 0.1], [8.2, 1.5, 1.85, 1.7, 2.35, 0.1], [9.3, 1.2, 1.2, 1.35, 2.25, 0.1]], { both: true });
  armour(k, stern, [6.4, 7.9], 1, [1.1, 2.9], { rise: 0.12, gap: 0.16, paint: 'patch' });
  k.plate(stern, [8.1, 8.4], [-0.95, 2.95], { rise: 0.12, paint: 'accent', both: true });
  box(k, [3.0, 1.4, 4.0], [0, -0.95, 6.9], 'patch', { cut: 0.2 });
  chute(k, open);
  pair(k, [1.9, 2.0, 0.7], [2.25, 0.05, 9.3], 'dark', { cut: 0.12 });
  for (const yy of [0.6, -0.55]) k.bell([2.25, yy, 10.2], 0.8, 0.5, { still: true, both: true, ring: 'square' });
  bridge(k, [2.4, 1.85, 6.9], 0.8, 0.95, 1.7);
}

/** The slanted chute: a roofed run falling aft between the engines, the next charge in its mouth behind two orange stops, another above it in the dark. */
function chute(k, open) {
  const fall = 0.42, z0 = 5.2;
  k.turned(([x, y, z]) => [x, y - fall * (z - z0), z], () => {
    box(k, [1.9, 0.3, 5.2], [0, 0.55, 7.7], 'dark', { cut: 0.05 });
    for (const s of SIDES) { slab(k, [[5.0, 0.16, 1.0, 0.6, s * 0.95, 1.2], [8.7, 0.16, 1.0, 0.6, s * 0.95, 1.2], [10.3, 0.16, 0.1, 0.6, s * 0.95, 1.2]], { paint: 'patch' }); box(k, [0.24, 0.14, 1.7], [s * 0.95, 1.85, 9.5], 'accent', { cut: 0.03, rot: [0.54, 0, 0] }); }
    slab(k, [[4.9, 0.9, 0.1, 0.3, 0, 2.15], [5.4, 1.12, 0.24, 0.2, 0, 2.15], [8.4, 1.12, 0.24, 0.2, 0, 2.15]], { paint: 'body' });
    box(k, [2.26, 0.5, 0.34], [0, 2.2, 8.3], 'accent', { cut: 0.06 });
    charge(k, [0, 1.42, 9.25], 0.74);
    if (!open) charge(k, [0, 1.42, 7.6], 0.74);
    for (const s of SIDES) box(k, [0.34, 0.5, 0.3], [s * 0.72, 0.85, 10.0], 'accent', { cut: 0.05 });
  });
}

/** H2: the gun is the ship's spine from end to end. Two great shoulders lean ahead over it, the missile lies in a trough in the right one and the bridge stands on the left; six seismic charges sit in a heavy drum high at the stern, and the engines splay out either side of it like the trails of a field gun. */
function hegemony2(k, { open = false } = {}) {
  const y = 0.9, tip = -10.4;
  barrel(k, { y, tip, end: 2.6, lit: open, yokes: [-6.9, -5.5, 0.9], w: 1.16 });
  breech(k, y, 1.2, 6.0, 1.5, open);
  slidingJaws(k, y, tip, open);
  // The shoulders: the right one cut down for the missile's trough, the left one whole.
  lean(k, 0.55, 0, () => {
    for (const s of SIDES) {
      const top = s > 0 ? 1.0 : 2.7;
      const h = slab(k, [[-4.7, 0.9, top * 0.6, 1.0, s * 2.35, 0], [-3.4, 1.55, top, 1.85, s * 2.95, 0], [0.2, 1.6, top, 2.0, s * 3.0, 0], [1.4, 1.1, top * 0.8, 1.5, s * 2.6, 0]]);
      const out = s > 0 ? [1.1, 2.9] : [-2.9, -1.1], plate = (z, st, o) => k.plate(h, z, st, { both: false, ...o });
      plate([-3.1, -1.65], out, { rise: 0.12, lift: 0.22, paint: 'patch' });
      plate([-1.5, 0.1], out, { rise: 0.12, lift: 0.22, paint: 'body' });
      plate([-3.55, -3.25], s > 0 ? [0.9, 2.95] : [-2.95, 0.9], { rise: 0.16, paint: 'accent' });
      if (s < 0) plate([-3.0, 0], [-0.8, 0.8], { rise: 0.1, paint: 'patch' });
    }
  });
  box(k, [6.0, 0.9, 2.2], [0, -0.9, -1.2], 'patch', { cut: 0.2 });
  box(k, [3.4, 0.5, 1.5], [0, 2.2, -1.9], 'body', { cut: 0.14 });       // the bridge of steel over the gun
  box(k, [3.44, 0.16, 0.36], [0, 2.42, -1.9], 'accent', { cut: 0.05 });
  for (const s of SIDES) box(k, [0.5, 1.6, 1.5], [s * 1.55, 1.5, -1.9], 'body', { cut: 0.12 });
  // The missile in its trough.
  for (const [x, h] of [[2.02, 0.8], [4.06, 0.55]]) slab(k, [[-4.9, 0.16, 0.2, 0.5, x, 1.25], [-4.2, 0.24, h, 0.6, x, 1.25], [0.6, 0.24, h, 0.6, x, 1.25], [1.6, 0.2, 0.3, 0.6, x, 1.25]], { paint: 'body' });
  fatMissile(k, [3.04, 1.7, -2.0], 0.86, 7.2);
  for (const z of [-3.2, -0.3]) k.hull([[z - 0.22, 1.2, 0.98, 0.1, 3.04, 1.7], [z + 0.22, 1.2, 0.98, 0.1, 3.04, 1.7]], { section: 'block', paint: 'accent', ends: ['accent', 'accent'] });
  bridge(k, [-3.0, 2.65, -1.5], 0.95, 1.15, 2.4);
  // The keel, and the recoil cylinders bare along the waist.
  slab(k, [[-7.4, 0.7, 0.3, 0.4, 0, -0.2], [-5, 1.35, 0.4, 1.0, 0, -0.35], [6.0, 1.6, 0.5, 1.3, 0, -0.6], [9.2, 1.5, 0.3, 0.8, 0, -1.4]], { paint: 'body' });
  for (const yy of [0.95, -0.15]) k.drum([1.98, yy], [[0.2, 0.44, 0.44, 'metal'], [4.0, 0.44, 0.44, 'metal'], [4.01, 0.32, 0.32, 'metal'], [6.6, 0.32, 0.32, 'metal']], { seg: 10, both: true });
  for (const z of [1.6, 3.8]) pair(k, [1.3, 2.0, 0.5], [1.9, 0.2, z], 'dark', { cut: 0.1 });
  scales(k, { x: 3.2, y: 0.2, zs: [2.1, 3.65, 5.2], high: 3.8, long: 2.6, rake: 1.4, from: 2.5, gone: open });
  // The engines, splayed; a heavy floor between them, and the drum of charges.
  const e = slab(k, [[6.0, 0.7, 1.1, 1.3, 2.35, 0.1], [7.1, 1.0, 1.7, 1.8, 3.35, 0.1], [9.0, 1.05, 1.8, 1.9, 4.0, 0.1], [9.8, 0.85, 1.4, 1.5, 4.1, 0.1]], { both: true });
  k.plate(e, [7.2, 8.4], [1.1, 2.9], { rise: 0.12, paint: 'patch', both: true });
  k.plate(e, [8.6, 8.9], [-0.95, 2.95], { rise: 0.12, paint: 'accent', both: true });
  box(k, [6.0, 0.8, 1.4], [0, -0.9, 7.2], 'patch', { cut: 0.14 });
  pair(k, [1.5, 2.6, 0.5], [4.1, 0, 9.8], 'dark', { cut: 0.12 });
  for (const yy of [0.72, -0.68]) k.bell([4.1, yy, 10.6], 0.74, 0.6, { still: true, both: true, ring: 'square' });
  drumOfCharges(k, [0, 1.1], 6.1, open);
}

/** The drum: six chambers round a spindle, an orange bar down its rim between each two, a seismic charge sat in each; `open`, the lowest has gone. */
function drumOfCharges(k, [x, y], z, open) {
  const R = 2.42, L = 2.7;
  k.drum([x, y], [[z - 0.5, 0.9, 0.9, 'dark'], [z, R * 0.8, R * 0.8, 'body'], [z + 0.35, R, R, 'body'], [z + L - 0.3, R, R, 'body'], [z + L, R * 0.93, R * 0.93, 'dark'], [z + L, 0.02, 0.02, 'dark']], { seg: 24, both: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, b = a + Math.PI / 6, [cx, cy] = [x + Math.sin(a) * 1.5, y + Math.cos(a) * 1.5];
    k.drum([cx, cy], [[z + L - 0.2, 0.74, 0.74, 'patch'], [z + L + 0.22, 0.74, 0.74, 'patch'], [z + L + 0.22, 0.62, 0.62, 'soot'], [z + L + 0.03, 0.62, 0.62, 'soot'], [z + L + 0.03, 0.02, 0.02, 'soot']], { seg: 14, both: false });
    if (!(open && i === 3)) charge(k, [cx, cy, z + L + 0.16], 0.58);
    box(k, [0.5, 0.2, L - 0.8], [x + Math.sin(b) * R, y + Math.cos(b) * R, z + L / 2], 'accent', { cut: 0.05, rot: [0, 0, -b] });
  }
  k.drum([x, y], [[z + L - 0.1, 0.62, 0.62, 'metal'], [z + L + 0.5, 0.62, 0.62, 'metal'], [z + L + 0.8, 0.4, 0.4, 'metal'], [z + L + 0.8, 0.02, 0.02, 'metal']], { seg: 12, both: false });
}

// ---------- the Compact's ----------

/** Six-sided cells down each flank as on the Swarm's own ship, their mouths at `x` (a number, or by z), a drone in each; `open`, the first a side is out, at `out`. */
function cells(k, { x, y, zs, open, out }) {
  const at = typeof x === 'function' ? x : () => x;
  for (const s of SIDES) zs.forEach((z, i) => {
    k.turned(([a, b, c]) => [s * (at(z) + c), b + y, z - s * a], () => k.drum([0, 0], [[-0.8, 0.98, 0.98, 'iron'], [0.12, 0.98, 0.98, 'iron'], [0.12, 0.82, 0.82, 'soot'], [-0.24, 0.82, 0.82, 'soot'], [-0.24, 0.02, 0.02, 'soot']], { seg: 6, both: false }));
    if (!(open && i === 0)) drone(k, [s * (at(z) + 0.24), y, z], s);
  });
  if (open) for (const s of SIDES) drone(k, [s * out[0], out[1], out[2]]);
}
/** Eight hatches at `spots` ([x, z] on the right) and their mirrors, on a deck `y` high. */
const eight = (k, y, w, spots, open) => { for (const [x, z] of spots) for (const s of SIDES) hatch(k, [s * x, y, z], w, s, open); };

/** The great eye, facing ahead, `R` across its half: a thick ring of twelve sides, two blue rings stepped down into it, a dark lens in the middle. */
function eye(k, at, R, tilt, lit) {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)], r = (z, t, p) => [z, R * t, R * t, p];
  k.turned(([x, y, z]) => [at[0] + x, at[1] + y * c - z * s, at[2] + y * s + z * c], () => {
    k.drum([0, 0], [r(-0.5, 0.01, 'glass'), r(-0.42, 0.16, 'glass'), r(-0.2, 0.27, 'glass'), r(-0.2, 0.28, lit ? 'vein' : 'dark'), r(-0.2, 0.33, 'dark'), r(0.0, 0.35, 'accent'), r(-0.18, 0.54, 'accent'), r(-0.18, 0.55, lit ? 'vein' : 'patch'), r(-0.2, 0.58, 'patch'), r(-0.2, 0.6, 'accent'), r(-0.5, 0.84, 'accent'), r(-0.52, 0.85, 'patch'), r(-0.95, 0.88, 'body'), r(-0.95, 0.97, 'body'), r(-0.5, 1.08, 'body'), r(0.5, 1.08, 'body'), r(1.2, 0.8, 'patch'), r(1.7, 0.45, 'dark'), r(1.7, 0.01, 'dark')], { seg: 12, both: false });
  });
}

/** C1: a deep swept body with two long arms ahead of it, and between them, on struts from either arm, the radar as one great eye. */
function compact1(k, { open = false } = {}) {
  const body = slab(k, [[-1.6, 1.7, 0.35, 0.7, 0, 0], [0.2, 2.8, 0.85, 1.35, 0, 0], [5.8, 3.0, 0.95, 1.6, 0, 0], [8.8, 2.3, 0.8, 1.2, 0, 0.1]]);
  armour(k, body, [0.4, 8.4], 4, [2.95, 3.95], { rise: 0.08, gap: 0.14, paint: (i) => (i % 2 ? 'patch' : 'body') });
  // The arms: out from the stern, broadest at the eye, in again to a blunt chisel.
  const arm = k.hull([[-10.4, 0.28, 0.22, 0.4, 2.05, -0.75], [-8.8, 0.6, 0.55, 0.8, 2.75, -0.55], [-5, 0.95, 1.0, 1.35, 3.8, -0.2], [-1, 1.15, 1.3, 1.6, 4.15, 0], [4, 1.05, 1.3, 1.55, 3.75, 0.15], [8.4, 0.75, 1.0, 1.1, 2.9, 0.3]], { section: 'block', smooth: true, both: true, ends: ['dark', 'dark'] });
  armour(k, arm, [-8.4, -1.4], 3, [1.05, 2.95], { rise: 0.1, gap: 0.14, paint: (i) => (i % 2 ? 'patch' : 'body') });
  armour(k, arm, [-8.4, 1.2], 4, [-0.85, 0.85], { rise: 0.08, gap: 0.14, paint: (i) => (i % 2 ? 'body' : 'patch') });
  k.plate(arm, [-8.95, -8.55], [-2.9, 2.9], { rise: 0.1, paint: 'accent', both: true });
  k.plate(arm, [-8.1, -4.9], [2.0, 2.35], { rise: 0.16, paint: 'accent', both: true });
  // The eye and what holds it: a stout strut to each arm, a keel under it from the body.
  eye(k, [0, 1.3, -4.3], 2.6, 0.1, open);
  pair(k, [1.3, 0.95, 1.3], [2.75, 0.5, -4.0], 'patch', { cut: 0.16 });
  pair(k, [0.5, 1.25, 0.5], [2.62, 0.5, -4.0], 'accent', { cut: 0.1 });
  slab(k, [[-4.5, 0.55, 0.5, 0.5, 0, -1.0], [-3.4, 0.9, 1.1, 0.6, 0, -0.9], [0.6, 1.5, 0.9, 0.7, 0, -0.6]], { paint: 'patch' });
  greatHatch(k, [0, 0.92, 1.5], 2.3, open);
  eight(k, 0.94, 1.2, [[0.66, 3.4], [1.94, 3.4], [0.66, 4.75], [1.94, 4.75]], open);
  cells(k, { x: (z) => (z < 1 ? 5.2 : z < 3 ? 5.0 : 4.76), y: -0.15, zs: [0.1, 2.1, 4.1], open, out: [8.2, 0.6, -4.5] });
  // The bridge, stepped and swept back.
  const t = slab(k, [[5.5, 1.3, 0.2, 0.6, 0, 1.1], [6.5, 1.9, 1.5, 0.6, 0, 1.1], [8.6, 1.5, 1.2, 0.6, 0, 1.1]]);
  k.plate(t, [6.6, 8.4], [1.1, 1.9], { rise: 0.08, paint: 'patch', both: true });
  windows(k, t, 6.7, 8.3, 1.5, { tall: 0.18, gap: 0.3, on: 0.6, salt: 5 });
  slab(k, [[6.6, 1.0, 0.1, 0.4, 0, 2.7], [7.3, 1.35, 1.0, 0.4, 0, 2.7], [8.9, 1.0, 0.75, 0.4, 0, 2.7]]);
  box(k, [1.9, 0.18, 0.12], [0, 3.3, 6.97], 'vein', { cut: 0, rot: [-0.91, 0, 0] });
  box(k, [2.3, 0.14, 0.4], [0, 3.62, 7.9], 'accent', { cut: 0.03 });
  pair(k, [1.2, 1.5, 0.7], [2.95, -0.05, 8.5], 'dark', { cut: 0.1 });
  box(k, [3.6, 1.7, 0.6], [0, -0.1, 8.8], 'dark', { cut: 0.12 });
  for (const x of [1.0, 2.95]) k.bell([x, -0.05, 9.7], 0.8, 0.74, { still: true, both: true, ring: 'square' });
}

/**
 * The fan: five flat radar faces, a leaf between each two, hinged round a hub at `at`. Folded (`open` false) they lie aft along the back, edge to edge, a
 * faceted shell; at work each stands up about its own hinge and they make a crown, faces ahead.
 */
function fan(k, at, open) {
  const L = 4.1, [w0, w1] = [0.46, 0.94], rho = 1.25, tip = open ? 1.3 : 0.38, step = 0.62;
  k.drum([at[0], at[1]], [[at[2] - 0.75, 0.02, 0.02, 'glass'], [at[2] - 0.75, 0.5, 0.5, 'glass'], [at[2] - 0.75, 0.55, 0.55, open ? 'vein' : 'dark'], [at[2] - 0.7, 0.62, 0.62, 'accent'], [at[2] - 0.45, 1.0, 1.0, 'accent'], [at[2] - 0.3, 1.34, 1.34, 'body'], [at[2] + 0.35, 1.34, 1.34, 'body'], [at[2] + 0.7, 0.9, 0.9, 'dark'], [at[2] + 0.7, 0.02, 0.02, 'dark']], { seg: 20, both: false });
  const [sa, ca] = [Math.sin(tip), Math.cos(tip)];
  for (let i = -2; i <= 2; i++) {
    const [sp, cp] = [Math.sin(i * step), Math.cos(i * step)];
    // Local x across the face, y out of it, z along it from its hinge.
    k.turned(([x, y, z]) => { const out = rho + z * sa + y * ca; return [at[0] + sp * out + cp * x, at[1] + cp * out - sp * x, at[2] + z * ca - y * sa]; }, () => {
      const at4 = (z, m) => (w0 + ((w1 - w0) * z) / L) - m, trap = (a, b, m) => [[-at4(a, m), a], [at4(a, m), a], [at4(b, m), b], [-at4(b, m), b]];
      k.sheet([[-w0, -0.25], [w0, -0.25], [w1, L - 0.2], [w1 * 0.86, L], [-w1 * 0.86, L], [-w1, L - 0.2]], 0, 0.34, { paint: 'body', cut: 0.08, both: false });
      for (const [a, b] of [[0.4, 1.45], [1.6, 2.65], [2.8, 3.75]]) k.sheet(trap(a, b, 0.16), 0.16, 0.14, { paint: 'accent', cut: 0.03, both: false });
      if (open) for (const z of [1.525, 2.725]) box(k, [at4(z, 0.2) * 2, 0.1, 0.09], [0, 0.17, z], 'vein', { cut: 0 });
      box(k, [0.3, 0.34, L * 0.8], [0, -0.26, L * 0.44], 'patch', { cut: 0.06 });
      box(k, [w0 * 2.2, 0.5, 0.5], [0, -0.05, -0.1], 'dark', { cut: 0.1 });
    });
  }
  // The leaves between them: under the faces when shut, filling the gaps at work.
  for (let i = -1.5; i <= 1.5; i++) {
    const [sp, cp] = [Math.sin(i * step), Math.cos(i * step)];
    k.turned(([x, y, z]) => { const out = rho + z * sa + (y - 0.36) * ca; return [at[0] + sp * out + cp * x, at[1] + cp * out - sp * x, at[2] + z * ca - (y - 0.36) * sa]; }, () => {
      k.sheet([[-0.3, -0.2], [0.3, -0.2], [1.1, L - 0.12], [-1.1, L - 0.12]], 0, 0.24, { paint: 'patch', cut: 0.05, both: false });
      for (const [a, b] of [[1.0, 2.2], [2.4, 3.75]]) k.sheet([[-0.2 - a * 0.13, a], [0.2 + a * 0.13, a], [0.2 + b * 0.13, b], [-0.2 - b * 0.13, b]], 0.12, 0.1, { paint: 'accent', cut: 0.02, both: false });
    });
  }
}

/** C2: the fork, its deck drawn out to a long swept bow, its two hulls splaying and rising aft from a waist; the radar is five flat faces, folded to a shell along its back as it cruises and opened to a crown at work. */
function compact2(k, { open = false } = {}) {
  const deck = slab(k, [[-10.2, 0.8, 0.25, 0.45, 0, 0.1], [-8.6, 1.9, 0.6, 1.0, 0, 0.1], [-5.6, 2.8, 0.85, 1.4, 0, 0.1], [-1.4, 3.0, 0.9, 1.5, 0, 0.1], [0.9, 2.6, 0.6, 1.2, 0, 0.1]]);
  armour(k, deck, [-8.4, -0.8], 3, [1.1, 2.9], { rise: 0.1, gap: 0.14, paint: (i) => (i % 2 ? 'body' : 'patch') });
  armour(k, deck, [-9.9, -7.8], 1, [0.06, 0.9], { rise: 0.06, paint: 'patch' });
  k.plate(deck, [-7.6, -7.15], [-2.9, 2.9], { rise: 0.13, paint: 'accent' });
  k.plate(deck, [-9.9, -7.9], [1.6, 2.2], { rise: 0.1, paint: 'accent', both: true });
  greatHatch(k, [0, 0.96, -5.6], 2.3, open);
  eight(k, 0.98, 1.2, [[0.66, -3.4], [2.0, -3.4], [0.66, -2.0], [2.0, -2.0]], open);
  const boom = k.hull([[-4.6, 0.3, 0.3, 0.8, 2.5, -0.2], [-2.0, 0.85, 0.8, 1.3, 2.75, -0.1], [1, 1.1, 0.95, 1.45, 3.2, 0], [5.4, 1.15, 1.05, 1.4, 4.1, 0.3], [9.0, 0.85, 1.0, 1.0, 4.9, 0.7]], { section: 'block', smooth: true, both: true, ends: ['dark', 'dark'] });
  armour(k, boom, [5.8, 8.6], 2, [-0.85, 0.85], { rise: 0.08, gap: 0.14, paint: (i) => (i % 2 ? 'patch' : 'body') });
  k.plate(boom, [8.0, 8.4], [-2.9, 2.9], { rise: 0.12, paint: 'accent', both: true });
  cells(k, { x: (z) => 4.12 + (z - 0.4) * 0.215, y: 0, zs: [0.4, 2.4, 4.4], open, out: [8.4, 0.4, -1.2] });
  // The hub on a block between the hulls, the long pier the shell lies over.
  box(k, [4.8, 1.3, 1.8], [0, 0.1, 1.3], 'patch', { cut: 0.16 });
  slab(k, [[1.2, 1.1, 0.8, 1.0, 0, 0.3], [5.2, 0.95, 0.9, 1.0, 0, 0.3], [6.6, 0.8, 0.3, 0.8, 0, 0.3]], { paint: 'dark' });
  box(k, [7.2, 0.8, 1.5], [0, 0.1, 6.6], 'patch', { cut: 0.14 });
  fan(k, [0, 1.25, 1.5], open);
  const t = slab(k, [[6.1, 0.8, 0.5, 0.7, 0, 0.7], [6.8, 1.0, 1.1, 0.7, 0, 0.7], [8.2, 0.8, 0.7, 0.7, 0, 0.7]]);
  k.plate(t, [6.9, 8.0], [-0.85, 0.85], { rise: 0.08, paint: 'patch' });
  windows(k, t, 6.9, 8.0, 1.4, { tall: 0.18, gap: 0.3, on: 0.6, salt: 3 });
  pair(k, [1.6, 1.8, 0.7], [4.9, 0.7, 9.0], 'dark', { cut: 0.1 });
  for (const y of [1.2, 0.2]) k.bell([4.9, y, 9.9], 0.7, 0.46, { still: true, both: true, ring: 'square' });
}

/** C3: two hulls side by side and a great arch over them, leaning ahead: the command deck is the arch's head, three flat radar faces its brow; the missiles stand on two terraces below, before the gate. */
function compact3(k, { open = false } = {}) {
  const hull = k.hull([[-10, 0.3, 0.2, 0.4, 1.95, -0.5], [-8.4, 0.85, 0.55, 1.0, 2.5, -0.25], [-3, 1.15, 0.8, 1.5, 3.2, -0.1], [4, 1.2, 0.95, 1.55, 3.3, -0.1], [9.0, 0.9, 0.75, 1.15, 2.9, 0]], { section: 'block', smooth: true, both: true, ends: ['dark', 'dark'] });
  armour(k, hull, [-8.2, -2.4], 3, [1.05, 2.95], { rise: 0.1, gap: 0.14, paint: (i) => (i % 2 ? 'patch' : 'body') });
  armour(k, hull, [-8.2, 2.6], 4, [0, 0.9], { rise: 0.08, gap: 0.14, paint: (i) => (i % 2 ? 'body' : 'patch') });
  k.plate(hull, [-8.7, -8.3], [-2.9, 2.9], { rise: 0.1, paint: 'accent', both: true });
  // The terraces.
  const low = slab(k, [[-8.2, 1.6, 0.2, 0.5, 0, 0.1], [-7.2, 2.1, 0.45, 0.8, 0, 0.1], [0, 2.7, 0.45, 1.0, 0, 0.1]]);
  k.plate(low, [-7.9, -7.4], [-0.95, 0.95], { rise: 0.08, paint: 'accent' });
  slab(k, [[-4.5, 2.5, 0.35, 0.4, 0, 0.8], [-4.1, 2.65, 0.5, 0.4, 0, 0.8], [1.6, 2.65, 0.5, 0.4, 0, 0.8]], { paint: 'body' });
  eight(k, 0.56, 1.2, [[0.7, -6.55], [0.7, -5.2]], open);
  eight(k, 1.3, 1.16, [[1.9, -3.2], [1.9, -1.9]], open);
  greatHatch(k, [0, 1.3, -2.5], 2.4, open);
  // The after house between the hulls.
  const house = slab(k, [[2.4, 2.2, 0.5, 0.9, 0, 0.3], [3.8, 2.6, 1.2, 1.2, 0, 0.3], [7.6, 2.4, 1.1, 1.2, 0, 0.3], [9.0, 1.8, 0.6, 0.9, 0, 0.3]]);
  armour(k, house, [3.9, 7.5], 2, [0, 0.9], { rise: 0.08, gap: 0.14, paint: (i) => (i ? 'body' : 'patch') });
  k.plate(house, [7.8, 8.2], [-0.95, 0.95], { rise: 0.1, paint: 'accent' });
  cells(k, { x: (z) => (z > 4 ? 4.5 : 4.44), y: -0.3, zs: [0.2, 2.2, 4.2], open, out: [8.2, 0.6, -5] });
  // The arch: a leg from each hull, in and ahead, and the head across them.
  for (const s of SIDES) leg(k, [s * 3.3, 0.2, 6.0], [s * 2.3, 4.9, 2.2], s);
  head(k, [0, 5.1, 1.6], open);
  pair(k, [1.5, 1.6, 0.7], [2.9, -0.1, 9.0], 'dark', { cut: 0.1 });
  for (const y of [0.42, -0.62]) k.bell([2.9, y, 9.9], 0.74, 0.48, { still: true, both: true, ring: 'square' });
}

/** A leg of the arch from `a` to `b`: a deep slab, broad at its foot, a blue band at its knee. */
function leg(k, a, b, s) {
  const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d), Z = d.map((v) => v / L), n = Math.hypot(1 - Z[0] * Z[0], Z[0] * Z[1], Z[0] * Z[2]);
  const X = [(1 - Z[0] * Z[0]) / n, (-Z[0] * Z[1]) / n, (-Z[0] * Z[2]) / n], Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
  k.turned(([x, y, z]) => [0, 1, 2].map((i) => a[i] + X[i] * x + Y[i] * y + Z[i] * z), () => {
    const h = slab(k, [[0, 0.75, 1.6, 1.6, 0, 0], [L * 0.35, 0.62, 1.25, 1.25, 0, 0], [L, 0.55, 1.0, 1.0, 0, 0]], { paint: 'body' });
    const out = s > 0 ? [1.1, 2.9] : [-2.9, -1.1];
    k.plate(h, [L * 0.4, L * 0.82], out, { rise: 0.1, paint: 'patch' });
    k.plate(h, [L * 0.26, L * 0.34], [-3.9, 3.9], { rise: 0.1, paint: 'accent' });
  });
}

/** The arch's head: a broad swept blade over both hulls, the command deck on it with a lit band of windows, three flat radar faces along its front; at work the outer two swing ahead on their inner ends into line. */
function head(k, [x, y, z], open) {
  k.sheet([[-1.7, -2.3], [1.7, -2.3], [5.0, 0.3], [5.2, 1.7], [2.2, 2.2], [-2.2, 2.2], [-5.2, 1.7], [-5.0, 0.3]].map(([a, b]) => [x + a, z + b]), y, 1.5, { paint: 'body', cut: 0.22, both: false });
  const face = (at, turn, w, n) => swung(k, at, turn, () => {
    box(k, [w, 1.6, 0.36], [0, 0, 0], 'patch', { cut: 0.08 });
    for (let q = 0; q < n; q++) box(k, [(w - 0.2) / n - 0.12, 1.26, 0.16], [(q - (n - 1) / 2) * ((w - 0.2) / n), 0, -0.17], 'accent', { cut: 0.03 });
    if (open) for (let q = 1; q < n; q++) box(k, [0.09, 1.26, 0.12], [(q - n / 2) * ((w - 0.2) / n), 0, -0.18], 'vein', { cut: 0 });
  });
  face([x, y, z - 2.36], 0, 3.0, 2);
  for (const s of SIDES) {
    const turn = open ? 0.12 : 0.667;
    face([x + s * (1.75 + 1.95 * Math.cos(turn)), y, z - 2.3 + 1.95 * Math.sin(turn) - 0.06], s * turn, 3.7, 3);
    if (open) box(k, [0.6, 0.6, 1.9], [x + s * 3.3, y, z - 1.3], 'dark', { cut: 0.08 }); // the arm that pushes it
  }
  const t = slab(k, [[z - 1.7, 1.3, 0.1, 0.3, x, y + 0.9], [z - 0.7, 2.0, 1.0, 0.3, x, y + 0.9], [z + 1.0, 1.8, 0.85, 0.3, x, y + 0.9], [z + 2.0, 1.2, 0.2, 0.3, x, y + 0.9]]);
  k.plate(t, [z - 0.6, z + 0.9], [-0.85, 0.85], { rise: 0.08, paint: 'patch' });
  box(k, [2.5, 0.18, 0.12], [x, y + 1.5, z - 1.18], 'vein', { cut: 0, rot: [-0.73, 0, 0] });
}

/** What the game finishes and lights a warship with (render/warship.js), about as much of its paint given off as its navy's guard ships do. */
const LOOK = { hegemony: { paints: HEGEMONY, fill: 0.36, flame: 0xffa040 }, compact: { paints: COMPACT, fill: 0.12, flame: 0x9fd8ff } };
const stood = (name, side, draw) => ({ name, warship: {
  id: name, name, unit: 5, length: 100, fittings: [], scars: [], soot: [], draw,
  look: { ...LOOK[side], window: 0.8, lamp: 1.4, flame: { color: LOOK[side].flame, long: 14, radius: 60, burn: 0.45 } },
} });
const FIVE = [['H1', 'hegemony', hegemony1], ['H2', 'hegemony', hegemony2], ['C1', 'compact', compact1], ['C2', 'compact', compact2], ['C3', 'compact', compact3]];
/** The five as they fly: what `modelcheck --from` reads. */
export const MODELS = FIVE.map(([name, side, draw]) => stood(name, side, (k) => draw(k)));
/** The five ready to fire (the Compact's two drones are out, joined to nothing, as meant). */
export const OPEN = FIVE.map(([name, side, draw]) => stood(`${name}, open`, side, (k) => draw(k, { open: true })));
