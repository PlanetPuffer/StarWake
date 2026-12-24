// The Dreadnought as a boss, redrawn from the monitor and the trident the game flies today: a tall slab of a hull round one
// long gun, a gun deck down each flank with a row of great turrets on it, armour hung on frames below them, a tower aft.
// Drawn with the ship kit; a unit is 10 of the world's. `plan.js` says where its parts stand.
import { armour, dish, fittings, hash, lamp, mast, posts, windows } from './parts.js';
import { DREADNOUGHT } from './plan.js';

const SHELF = 1.5; // the gun deck's top

/** Its hull, without its turrets, slabs and cheeks. `lance` 0 shut away to 1 laid bare. */
export function dreadnoughtHull(k, { form = 3, bare = false } = {}) {
  // The lower hull: straight-sided, deep, its flanks bare frames where the armour hangs.
  const H = k.hull([[-12.4, 1.7, 1.2, 2.2, 0, -0.9], [-10, 2.5, 1.7, 2.9, 0, -0.9], [-5, 3.0, 1.9, 3.3, 0, -0.9], [11, 3.1, 1.9, 3.4, 0, -0.9], [15.5, 2.7, 1.8, 2.8, 0, -0.8], [17.6, 2.3, 1.5, 2.2, 0, -0.7]], { section: 'belt', smooth: true, paint: (z, s) => (Math.abs(s) > 3 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
  armour(k, H, [-11.4, 16.6], 11, [4.06, 4.94], { rise: 0.12, gap: 0.16, paint: (i) => (i % 4 === 2 ? 'patch' : 'body') });
  for (const [s, on, salt] of [[2.9, 0.5, 1], [4.0, 0.25, 7]]) windows(k, H, -9, 16, s, { tall: 0.035, gap: 0.24, on, salt });
  // The flank behind its armour: frames, a feed pipe, lit conduits, all of it soft.
  for (let z = -10.4, i = 0; z <= 13.6; z += 1.0, i++) {
    k.box([0.5, 3.6, 0.2], [2.95, -1.3, z], { paint: i % 3 ? 'dark' : 'metal', both: true, cut: 0 });
    if (hash(i, 2) > 0.4) k.box([0.3, 0.7 + hash(i, 3), 0.6], [2.95, -1.2 - 1.2 * hash(i, 4), z + 0.5], { paint: ['metal', 'dark', 'soot'][i % 3], both: true, cut: 0.03 });
    if (hash(i, 5) > 0.55) lamp(k, [0.06, 0.5, 0.12], [3.13, -1.0 - hash(i, 6), z + 0.5], { both: true, paint: 'vein' });
  }
  for (const [y, r] of [[-0.3, 0.17], [-2.2, 0.22]]) k.rod([3.08, y, -10.6], [3.08, y, 13.8], r, { seg: 8, paint: 'metal', both: true });

  // The gun decks: a shelf each side on brackets, a coaming, the barbettes of its guns let into it.
  k.sheet([[-4.9, -12], [4.9, -12], [5.35, -9.5], [5.35, 13.4], [4.6, 15.6], [-4.6, 15.6], [-5.35, 13.4], [-5.35, -9.5]], SHELF - 0.3, 0.62, { paint: 'patch', edge: 'body', cut: 0.14 });
  for (let z = -11, i = 0; z <= 14.8; z += 1.29, i++) k.box([1.5, 0.75, 0.28], [4.1, 0.72, z], { paint: i % 2 ? 'dark' : 'body', both: true, cut: 0.05 });
  for (const [z0, z1] of [[-9.4, -1.8], [-1.6, 5.8], [6, 13.2]]) k.box([0.16, 0.3, z1 - z0], [5.32, SHELF - 0.08, (z0 + z1) / 2], { paint: 'body', both: true, cut: 0 });
  DREADNOUGHT.guns.forEach(([x, , z], i) => {
    const live = DREADNOUGHT.forms[form].guns.includes(i);
    k.drum([x / 10, 0], [[0.7, 1.0, 1.0, 'dark'], [1.4, 1.62, 1.62, 'dark'], [1.95, 1.62, 1.62, 'body'], [2.08, 1.5, 1.5, 'patch'], [2.08, 1.3, 1.3, 'dark'], [1.85, 1.28, 1.28, 'soot'], [1.85, 0.01, 0.01, 'soot']], { stand: [0, z / 10], seg: 22, both: true });
    if (!live) { // no gun yet: the ring lidded, a crane over it
      k.drum([x / 10, 0], [[1.8, 1.26, 1.26, 'patch'], [2.14, 1.26, 1.26, 'patch'], [2.3, 0.8, 0.8, 'body'], [2.3, 0.01, 0.01, 'body']], { stand: [0, z / 10], seg: 12, both: true });
    }
  });
  fittings(k, [2.6, 5.1], SHELF + 0.03, [-11, 15], 44, 5, { both: true, big: 0.8, keep: (x, z) => DREADNOUGHT.guns.every((g) => Math.hypot(x - g[0] / 10, z - g[2] / 10) > 1.75) });

  // The citadel over the gun decks: two steps, sloped, armoured, with the missile racks along its spine.
  const C = k.hull([[-12.6, 0.8, 0.3, 0.5, 0, 1.9], [-9.5, 1.7, 1.1, 0.7, 0, 1.9], [12.5, 1.9, 1.3, 0.7, 0, 1.9], [15.4, 1.3, 0.7, 0.6, 0, 1.9]], { section: 'belt', paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
  armour(k, C, [-9, 12], 9, [2.08, 2.92], { rise: 0.11, gap: 0.13, slant: 0.14, paint: (i) => (i % 3 === 1 ? 'patch' : 'body') });
  armour(k, C, [-9, 6], 7, [1.1, 1.9], { rise: 0.08, gap: 0.12, paint: 'patch' });
  windows(k, C, -8.6, 12, 2.96, { tall: 0.06, gap: 0.24, on: 0.55, salt: 4, off: 0.12 });
  // Racks: three hatched boxes of tubes, down the middle.
  for (const [, , Z] of DREADNOUGHT.tubes) {
    const z = Z / 10;
    k.box([1.5, 0.5, 2.6], [0, 3.35, z], { paint: 'body', both: false, nose: [0.9, 0.8], tail: [0.9, 0.8] });
    for (const x of [-0.36, 0.36]) for (const d of [-0.8, 0, 0.8]) { k.box([0.56, 0.08, 0.62], [x, 3.61, z + d], { paint: 'dark', both: false, cut: 0.02 }); k.box([0.34, 0.05, 0.36], [x, 3.66, z + d], { paint: 'accent', both: false, cut: 0.01 }); }
  }
  // Radiators either side of the spine, raked back.
  for (let i = 0; i < 5; i++) k.fin([[0, -0.7], [1.0, -0.1], [1.0, 0.7], [0, 0.6]], 0.07, [1.0, 2.7, 6.5 - i * 1.05 + 1.2], 1.15, { paint: i % 2 ? 'metal' : 'dark', both: true });

  brow(k);
  tower(k);
  lance(k, bare);

  // The keel: a ventral blade with a sensor sail, for something below the line.
  k.hull([[-8, 0.5, 0.3, 0.6, 0, -4.2], [-5, 0.9, 0.5, 1.0, 0, -4.3], [8, 0.95, 0.5, 1.1, 0, -4.4], [12, 0.5, 0.4, 0.6, 0, -4.1]], { section: 'belt', paint: 'dark' });
  posts(k, [0.93, -4.5, -4], [0.93, -4.5, 7.6], 8, [0.16, 0.8, 0.34], { paint: 'body' });
  k.fin([[0, -1.6], [1.9, 0.2], [1.9, 1.2], [0, 1.7]], 0.3, [0, -5.2, 5.4], -Math.PI / 2, { paint: 'body', both: false });

  // The stern: four great bells in a square, a frame round them.
  k.box([5.6, 5.2, 2.2], [0, -0.6, 17.4], { paint: 'body', both: false, section: 'belt', nose: [1.04, 1.02], tail: [0.9, 0.9] });
  k.box([4.9, 4.5, 0.4], [0, -0.6, 18.5], { paint: 'dark', both: false, section: 'belt' });
  for (const z of [16.9, 17.7]) k.box([5.8, 0.6, 0.28], [0, -0.6, z], { paint: 'dark', both: false });
  k.bell([1.25, 0.55, 20], 0.98, 0.98, { both: true });
  k.bell([1.25, -1.75, 20], 0.98, 0.98, { both: true });
}

/** The tower aft: a slab of three steps, its bridge a slot, a director on top, a mast. */
function tower(k) {
  const A = k.hull([[6.6, 0.9, 0.5, 0.6, 0, 3.9], [7.6, 1.35, 1.1, 0.8, 0, 3.9], [12.4, 1.35, 1.2, 0.8, 0, 3.9], [13.8, 0.9, 0.7, 0.7, 0, 3.8]], { section: 'belt', paint: 'body' });
  for (const [z0, z1] of [[7.8, 10], [10.15, 12.3]]) k.plate(A, [z0, z1], [2.06, 2.94], { rise: 0.1, both: true });
  windows(k, A, 7.6, 13, 2.98, { tall: 0.13, gap: 0.24, on: 0.6, salt: 2, off: 0.13 });
  const B = k.hull([[7.4, 0.7, 0.5, 0.5, 0, 5.6], [8.3, 1.0, 0.9, 0.7, 0, 5.6], [11, 1.0, 1.0, 0.7, 0, 5.6], [12.2, 0.65, 0.6, 0.6, 0, 5.5]], { section: 'belt', paint: 'body' });
  windows(k, B, 8.2, 11.4, 2.5, { tall: 0.12, gap: 0.24, on: 0.6, salt: 8, off: 0.04 });
  k.box([2.7, 0.2, 1.7], [0, 6.62, 8.7], { paint: 'body', both: false, nose: [0.75, 1] });
  k.box([2.3, 0.5, 1.5], [0, 6.95, 8.75], { paint: 'dark', both: false, nose: [0.75, 0.9], cut: 0.05 });
  lamp(k, [1.75, 0.13, 0.06], [0, 6.96, 7.98], { paint: 'vein' });
  k.box([2.6, 0.24, 1.9], [0, 7.28, 8.85], { paint: 'accent', both: false, nose: [0.72, 0.7] });
  k.drum([0, 0], [[7.3, 0.62, 0.62, 'dark'], [7.6, 0.62, 0.62, 'metal'], [7.7, 0.5, 0.5, 'dark']], { stand: [0, 9.1], seg: 14, both: false });
  k.box([3.3, 0.4, 0.5], [0, 7.9, 9.1], { paint: 'body', both: false, nose: [1, 0.7] }); // the rangefinder
  k.box([0.3, 0.5, 0.62], [1.6, 7.9, 9.06], { paint: 'dark', both: true });
  mast(k, [0, 6.9, 10.6], 3.0, { r: 0.11, arms: [[0.35, 1.0], [0.62, 0.7]] });
  dish(k, [0.8, 5.2, 13], 0.45, { yaw: 2.5, pitch: 0.4 });
  for (const x of [-0.45, 0.45]) { k.rod([x, 5.4, 12.4], [x, 7.0, 12.9], 0.36, { r1: 0.3, seg: 10, paint: 'dark' }); k.rod([x, 7.0, 12.9], [x, 7.01, 12.903], 0.24, { seg: 8, paint: 'soot' }); }
}

/** A lower director house forward of the racks, so the ship has a brow. */
function brow(k) {
  const B = k.hull([[-12.2, 0.5, 0.3, 0.4, 0, 3.3], [-11.2, 1.0, 0.8, 0.6, 0, 3.3], [-9.2, 1.05, 0.9, 0.6, 0, 3.3], [-8.4, 0.7, 0.5, 0.5, 0, 3.3]], { section: 'belt', paint: 'body' });
  windows(k, B, -11.1, -9.2, 2.5, { tall: 0.12, gap: 0.24, on: 0.8, salt: 3, off: 0.03 });
  k.box([2.4, 0.3, 0.4], [0, 4.35, -10.2], { paint: 'dark', both: false, nose: [1, 0.7] });
  k.box([0.26, 0.42, 0.5], [1.2, 4.35, -10.24], { paint: 'metal', both: true });
}

/** The lance: a barrel of four rails from the hull's heart out past the bow, coils round it; shut away while its cheeks stand. */
function lance(k, bare) {
  const Y = -0.3;
  // Its breech: a stepped housing built out of the bow, and a cradle under and over the first half of the barrel.
  k.box([4.4, 4.0, 1.6], [0, Y, -12.8], { paint: 'body', both: false, section: 'belt', nose: [0.84, 0.84] });
  k.box([3.3, 3.2, 1.7], [0, Y, -14.0], { paint: 'dark', both: false, section: 'belt', nose: [0.84, 0.84] });
  for (const s of [1, -1]) k.box([0.8, 0.5, 5.4], [0, Y + s * 1.5, -16.4], { paint: 'body', both: false, nose: [0.7, 0.5], cut: 0.12 });
  k.box([0.42, 0.7, 5.0], [1.5, Y, -16.2], { paint: 'patch', both: true, nose: [0.6, 0.6], cut: 0.1 });
  for (const [x, y] of [[0.62, 0.62], [0.62, -0.62]]) k.box([0.34, 0.34, 9.0], [x, Y + y, -17.2], { paint: 'metal', both: true, cut: 0.08 });
  for (let i = 0; i < 6; i++) { // coils: a dark ring in four plates, a light in each
    const z = -14.9 - i * 1.17, w = 1.14 - i * 0.045;
    for (const s of [1, -1]) k.box([w * 1.5, 0.34, 0.5], [0, Y + s * w, z], { paint: i % 2 ? 'body' : 'dark', both: false, cut: 0.08 });
    k.box([0.34, w * 1.5, 0.5], [w, Y, z], { paint: i % 2 ? 'body' : 'dark', both: true, cut: 0.08 });
    for (const s of [1, -1]) lamp(k, [0.5, 0.1, 0.16], [0, Y + s * (w + 0.18), z]);
    lamp(k, [0.1, 0.5, 0.16], [w + 0.18, Y, z], { both: true });
  }
  k.rod([0, Y, -12.8], [0, Y, -21.0], 0.3, { seg: 12, paint: bare ? 'lamp' : 'dark' }); // what it charges
  k.box([1.9, 1.9, 0.7], [0, Y, -21.7], { paint: 'body', both: false, section: 'belt', nose: [0.8, 0.8] });
  k.rod([0, Y, -22.05], [0, Y, -22.1], 0.62, { seg: 16, paint: 'soot' });
  k.rod([0, Y, -22.0], [0, Y, -22.13], 0.4, { seg: 16, paint: 'lamp' });
}

/** One cheek of the prow (the right's; the left is its mirror): a wedge of armour that shuts over the lance, about its mount. */
export function cheek(k, side = 1) {
  const at = [-DREADNOUGHT.cheeks[0][0] / 10, -DREADNOUGHT.cheeks[0][1] / 10, -DREADNOUGHT.cheeks[0][2] / 10];
  const p = ([x, y, z]) => [side * (x + at[0]), y + at[1], z + at[2]], lean = side * -0.2;
  // Three plates one behind another, each lapping the next, with a return over the top and the bottom: together a ram.
  for (const [z0, z1, w0, w1, h0, h1, paint] of [[-23.6, -19.2, 0.62, 1.6, 0.95, 1.95, 'body'], [-19.7, -15.6, 1.5, 2.3, 1.85, 2.65, 'patch'], [-16.1, -11.5, 2.2, 2.95, 2.55, 3.35, 'body']]) {
    const mz = (z0 + z1) / 2, l = z1 - z0, yaw = side * Math.atan2(w1 - w0, l), mx = (w0 + w1) / 2;
    k.box([0.55, h1 * 1.2, l], p([mx + 0.1, 0.2, mz]), { paint, both: false, rot: [0, yaw, lean], nose: [0.9, h0 / h1], cut: 0.16 });
    k.box([0.5, h1 * 0.95, l * 0.98], p([mx - 0.22, -h1 * 0.72, mz]), { paint: 'patch', both: false, rot: [0, yaw, side * -0.62], nose: [0.9, h0 / h1], cut: 0.14 });
    k.box([mx * 1.1, 0.42, l * 0.98], p([mx * 0.52, (h0 + h1) * 0.36 + 0.16, mz]), { paint: 'body', both: false, rot: [-Math.atan2((h1 - h0) * 0.7, l), yaw * 0.5, side * -0.3], nose: [w0 / w1, 0.9], cut: 0.12 });
    for (const d of [-0.32, 0, 0.32]) k.box([0.16, 0.14, 0.5], p([mx + 0.36 + d * (w1 - w0), 0.55 * h1 * 0.6, mz + d * l]), { paint: 'dark', both: false, rot: [0, yaw, lean], cut: 0 });
    k.box([0.12, 0.12, l * 0.72], p([mx + 0.4, -0.05, mz]), { paint: 'dark', both: false, rot: [0, yaw, lean], cut: 0 });
  }
  for (const d of [0, 0.62]) k.box([0.12, 1.7 + d * 0.3, 0.26], p([1.42 + d * 0.22 + 0.36, 0.1, -20.4 + d]), { paint: 'accent', both: false, rot: [0.35, side * 0.22, lean], cut: 0 });
  lamp(k, [0.08, 0.1, 0.5], p([2.95, -0.3, -13.6]), { paint: 'vein' });
}

/** One slab of flank armour about its mount, facing +x (`side` 1) or -x: overlapping sloped plates on a frame, their ends raked, `long` of the world's. */
export function slab(k, side = 1, long = 60) {
  const L = long / 10, lean = side * -0.16;
  const n = 3, l = L / n;
  k.box([0.4, 3.3, L - 0.3], [0, 0, 0], { paint: 'patch', both: false, rot: [0, 0, lean], cut: 0.12 });
  for (let i = 0; i < n; i++) {
    const z = -L / 2 + (i + 0.5) * l;
    k.box([0.3, 1.5, l + 0.12], [side * (0.42 + 0.05 * (i % 2)), 0.86, z - 0.1], { paint: 'body', both: false, rot: [0, 0, lean], nose: [0.8, 0.86], cut: 0.12 });
    k.box([0.3, 1.7, l - 0.05], [side * (0.2 + 0.06 * ((i + 1) % 2)), -0.8 - 0.14 * (i % 2), z + 0.12], { paint: 'patch', both: false, rot: [0, 0, lean], tail: [0.8, 0.84], cut: 0.12 });
    k.box([0.1, 0.14, l * 0.6], [side * 0.44, 0.02, z], { paint: 'dark', both: false, rot: [0, 0, lean], cut: 0 });
    for (const [x, y] of [[0.76, 1.36], [0.34, -1.4]]) for (const d of [-0.34, 0, 0.34]) k.box([0.1, 0.12, 0.12], [side * x, y, z + d * l], { paint: 'metal', both: false, cut: 0 });
  }
  for (const d of [0, 0.42]) k.box([0.1, 0.9, 0.2], [side * 0.63, 0.8, L * 0.36 + d], { paint: 'accent', both: false, rot: [0.5, 0, lean], cut: 0 }); // two bars of paint at its aft end
  for (const y of [1.5, -1.5]) for (const z of [-L * 0.36, L * 0.36]) k.box([0.8, 0.34, 0.34], [side * -0.45, y, z], { paint: 'dark', both: false });
}

/** One of its great guns about its ring, muzzles to -z: a long low house, three barrels, each its own sleeve. `run` 0 drawn in, 1 run out. */
export function greatGun(k, { run = 1 } = {}) {
  const H = k.hull([[-1.75, 0.95, 0.22, 0.3, 0, 0.62], [-1.0, 1.42, 0.62, 0.45, 0, 0.62], [0.9, 1.5, 0.78, 0.45, 0, 0.62], [1.75, 1.05, 0.55, 0.42, 0, 0.62]], { section: 'belt', paint: 'body', ends: ['dark', 'dark'] });
  k.plate(H, [-0.95, 0.85], [0.08, 0.96], { rise: 0.09, both: true, paint: 'patch' });
  k.box([0.24, 0.05, 1.7], [0.95, 1.36, -0.05], { paint: 'accent', both: true, rot: [0.05, 0, -0.3], cut: 0 });
  k.plate(H, [-0.9, 0.95], [2.04, 2.94], { rise: 0.1, both: true, paint: 'body' });
  k.box([2.1, 0.5, 0.4], [0, 0.66, -1.66], { paint: 'dark', both: false });
  for (const x of [-0.62, 0, 0.62]) {
    const f = -2.6 - 1.5 * run;
    k.rod([x, 0.66, -1.7], [x, 0.66, -2.5], 0.29, { r1: 0.25, seg: 10, paint: 'dark' });
    k.rod([x, 0.66, -2.5], [x, 0.66, f], 0.17, { r1: 0.15, seg: 10, paint: 'metal' });
    k.rod([x, 0.66, f + 0.05], [x, 0.66, f - 0.45], 0.24, { seg: 10, paint: 'dark' });
    k.rod([x, 0.66, f - 0.45], [x, 0.66, f - 0.46], 0.15, { seg: 8, paint: 'soot' });
  }
  k.box([3.5, 0.26, 0.36], [0, 1.02, 1.0], { paint: 'dark', both: false }); // its own rangefinder, out both sides
  for (const s of [-1, 1]) lamp(k, [0.05, 0.12, 0.2], [s * 1.76, 1.02, 0.96]);
  lamp(k, [1.2, 0.08, 0.06], [0, 1.03, -1.2]);
  k.drum([0, 0], [[-0.7, 1.24, 1.24, 'dark'], [0.24, 1.24, 1.24, 'dark']], { stand: [0, 0], seg: 18, both: false });
}
