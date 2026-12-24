// The Arsenal, two shapes, drawn with the ship kit (src/gen/shipkit/kit.js) and fittings.js. A unit is 8 of the world's,
// so a ship 29 long is 232 there. Forward is -z, up +y. Each returns its banks: where each stands and which way it faces.
import { armour, bank, createTags, face, fittings, hatch, hullOf, round, twinGun, windows } from './fittings.js';

const GABLE = [[0, 1], [0.34, 1], [1, -0.2], [1, -0.46], [0.5, -1], [0, -1]]; // a narrow deck, one long slope each side, a cut belt, a keel
const W = 3.6, T = 3.0, B = 2.6;
const SLOPE = [W * 0.66, T + 0.2 * B], LONG = Math.hypot(...SLOPE), N = [SLOPE[1] / LONG, SLOPE[0] / LONG]; // the slope's rise and the way it faces
/** The slope's face on side `s`, its middle at z, `sunk` in from the outer shape. */
const flank = (k, s, z, sunk, V = 0.5) => face(k, [s * (W * 0.34 + SLOPE[0] * V - N[0] * sunk), T - SLOPE[1] * V - N[1] * sunk, z], [0, 0, -s], [-s * N[1], N[0], 0]);
const HOUSE = [[0, 1], [0.52, 1], [1, -0.8], [1, -1], [0, -1]]; // walls that lean in the way the flanks do

/** A: a roof with engines behind it: one long slope down each flank from a narrow deck, and every slope launch doors. */
export function arsenalA(k) {
  const tags = createTags(), banks = [], hull = hullOf(k), shape = (z, w, t, b, y = 0) => [z, W * w, T * t, B * b, 0, y];
  // The bow: a blunt ram under a long brow, the deck coming down to it in one line.
  const bow = hull([shape(-17.0, 0.14, 0.16, 0.34, -0.62), shape(-16.1, 0.27, 0.32, 0.52, -0.5), shape(-12.4, 0.7, 0.76, 0.84, -0.1), shape(-8.7, 1, 1, 1)], { section: GABLE, cuts: [-16.1, -9.3, -9.0], paint: (z, s) => (z > -9.3 && z < -9.0 ? 'accent' : z < -16.1 ? 'dark' : Math.abs(s) > 4 ? 'patch' : 'body') });
  armour(k, bow, [-15.9, -9.4], 3, [1.12, 1.88], { rise: 0.15, slant: 0.35, gap: 0.16 });
  armour(k, bow, [-15.9, -9.4], 3, [3.15, 3.9], { rise: 0.12, paint: 'patch' });
  armour(k, bow, [-15.2, -11.6], 3, [0.12, 0.86], { rise: 0.08, paint: (i) => (i % 2 ? 'patch' : 'body') });
  // In each cheek, rocket tubes in a well whose rim slopes back into the plating.
  for (const s of [1, -1]) {
    const a = bow.at(-10.0, s * 2.5), b = bow.at(-13.2, s * 2.5), long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), u = b.map((v, i) => (s * (v - a[i])) / long);
    const f = face(k, a.map((v, i) => (v + b[i]) / 2), u, [0, 1, 0]);
    const X = [-2.15, -1.55, 1.55, 2.15], Y = [-0.95, -0.52, 0.52, 0.95], slope = (x, y, c) => (c > 0 ? [Math.max(-1.66, Math.min(1.66, x)), Math.max(-0.63, Math.min(0.63, y)), c] : [x, y, c]);
    for (const [x0, x1, y0, y1] of [[X[0], X[3], Y[2], Y[3]], [X[0], X[3], Y[0], Y[1]], [X[0], X[1], Y[0], Y[3]], [X[2], X[3], Y[0], Y[3]]]) f.box([x0, x1], [y0, y1], [-0.3, 0.26], 'body', { warp: slope });
    f.box([-1.6, 1.6], [-0.52, 0.52], [-0.1, 0.1], 'soot');
    for (let i = 0; i < 6; i++) for (const y of [-0.25, 0.25]) { const x = -1.3 + i * 0.52; k.rod(f.at(x, y, 0), f.at(x, y, 0.18), 0.2, { seg: 8, paint: 'metal' }); k.rod(f.at(x, y, 0.16), f.at(x, y, 0.2), 0.14, { seg: 8, paint: 'soot' }); }
  }

  // Amidships: a narrower core, and round it the frames, the rail under the deck and the belt that the banks stand between.
  const core = [[0, 1], [0.24, 1], [0.8, -0.32], [0.8, -0.5], [0.5, -0.96], [0, -0.96]];
  hull([shape(-8.8, 1, 0.96, 1), shape(6.6, 1, 0.96, 1)], { section: core, paint: (z, s) => (Math.abs(s) > 1 && Math.abs(s) < 2 ? 'soot' : 'dark') });
  k.box([2.7, 0.5, 15.4], [0, T - 0.2, -1.1], { paint: 'body', both: false });
  const belt = hull([[-8.8, 0.62, 0.36, 0.56, 3.1, -1.12], [6.6, 0.62, 0.36, 0.56, 3.1, -1.12]], { section: 'belt', both: true, paint: (z, s) => (Math.abs(s) > 3 ? 'patch' : 'body') });
  for (let i = 0; i < 9; i++) k.plate(belt, [-8.6 + i * 1.7, -7.05 + i * 1.7], [1.3, 3.3], { rise: 0.07, both: true });
  const keel = hull([[-8.8, 2.3, 0.5, 0.95, 0, -1.72], [6.6, 2.3, 0.5, 0.95, 0, -1.72]], { section: [[0, 1], [1, 1], [1, 0.1], [0.62, -1], [0, -1]], paint: (z, s) => (Math.abs(s) > 3 ? 'patch' : 'body') });
  armour(k, keel, [-8.6, 6.4], 9, [2.1, 2.9], { rise: 0.08, gap: 0.12 });
  hull([[-7.5, 0.3, 0.2, 0.4, 0, -2.6], [-6, 0.55, 0.2, 0.75, 0, -2.6], [5, 0.55, 0.2, 0.75, 0, -2.6], [6.4, 0.3, 0.2, 0.3, 0, -2.6]], { section: 'block', paint: 'dark' });
  windows(k, belt, -7.6, 6, 2.5, { tall: 0.16, gap: 0.62, on: 0.2, salt: 3 });
  // The frames between the banks stand proud of them, like the ribs of a roof.
  for (const z of [-8.55, -3.62, 1.32, 6.28]) {
    const r = hull([shape(z - 0.24, 1.03, 1.04, 1.0), shape(z + 0.24, 1.03, 1.04, 1.0)], { section: GABLE, paint: 'body' });
    k.plate(r, [z - 0.16, z + 0.16], [1.06, 1.94], { rise: 0.16, both: true, paint: 'body' });
    k.box([0.3, 0.56, 0.62], [3.66, -1.1, z], { paint: 'dark', both: true });
  }
  for (const [i, z] of [-6.08, -1.15, 3.8].entries()) for (const s of [1, -1]) {
    const no = i + (s > 0 ? 0 : 3), f = flank(k, s, z, 1.24, 0.49);
    bank(k, tags, f, no, { L: 4.4, H: 3.6, D: 1.22, salt: no * 3 + 1 });
    banks[no] = { at: f.at(0, 0, 0.9), n: f.n.toArray(), size: [4.4, 3.6] };
  }
  // The deck: two great hatches, a rail each side of them, and the crane that feeds them.
  for (const [i, z] of [-5.2, 1.2].entries()) { const f = face(k, [0, T + 0.02, z], [0, 0, -1], [-1, 0, 0]); hatch(k, tags, f, 6 + i, { L: 4.0, H: 2.1, D: 0.42, salt: i }); banks[6 + i] = { at: f.at(0, 0, 0.3), n: [0, 1, 0], size: [4, 2.1] }; }
  k.box([0.09, 0.16, 14.6], [1.24, T + 0.1, -1.1], { paint: 'metal', both: true, cut: 0 });
  k.box([0.34, 1.0, 0.5], [1.24, T + 0.55, -2.0], { paint: 'body', both: true, tail: [1, 1], nose: [0.8, 0.94] });
  k.box([2.9, 0.34, 0.6], [0, T + 1.14, -2.0], { paint: 'body', both: false });
  k.box([0.8, 0.42, 0.9], [0.45, T + 1.06, -2.0], { paint: 'dark', both: false });
  fittings(k, [0.2, 1.0], T + 0.08, [-8.2, -7.4], 6, 4);
  fittings(k, [0.2, 1.0], T + 0.08, [3.6, 6.2], 10, 9);

  // The stern: an engine house in the same roof, vents down its slope, and the bridge standing on it with the flanks' own lean.
  const stern = hull([shape(6.2, 1, 1, 1), shape(9.6, 1, 1, 1), shape(12.6, 0.86, 0.82, 0.86), shape(13.4, 0.8, 0.74, 0.8)], { section: GABLE, cuts: [6.9, 7.2], ends: ['dark', 'dark'], paint: (z, s) => (z > 6.9 && z < 7.2 ? 'accent' : Math.abs(s) > 4 ? 'patch' : 'body') });
  for (let i = 0; i < 6; i++) k.plate(stern, [7.6 + i * 0.4, 7.86 + i * 0.4], [1.3, 1.86], { rise: 0.05, lift: 0.24, both: true, paint: 'dark' });
  armour(k, stern, [10.2, 13.0], 2, [1.1, 1.9], { rise: 0.13, gap: 0.16, slant: -0.3 });
  armour(k, stern, [6.6, 13.0], 4, [2.1, 2.9], { rise: 0.14, gap: 0.14 });
  armour(k, stern, [7.4, 13.0], 4, [3.1, 3.9], { rise: 0.08, paint: 'patch' });
  const D1 = hull([[5.6, 1.1, 0.2, 0.5, 0, 3.2], [7.1, 1.75, 1.35, 0.6, 0, 3.2], [10.8, 1.75, 1.35, 0.6, 0, 3.2], [13.0, 1.1, 0.1, 0.6, 0, 2.7]], { section: HOUSE, paint: 'body' });
  k.plate(D1, [7.3, 8.9], [1.14, 1.82], { rise: 0.1, both: true, paint: 'dark' }); // the plates that find you
  k.plate(D1, [7.5, 8.7], [1.24, 1.72], { rise: 0.13, both: true, paint: 'metal' });
  k.plate(D1, [9.2, 10.7], [1.14, 1.82], { rise: 0.08, both: true, paint: 'patch' });
  const D2 = hull([[6.6, 0.7, 0.15, 0.3, 0, 4.7], [7.3, 1.15, 0.72, 0.3, 0, 4.7], [9.4, 1.0, 0.72, 0.3, 0, 4.7], [10.6, 0.6, 0.1, 0.3, 0, 4.6]], { section: HOUSE, paint: 'body' });
  k.plate(D2, [7.02, 7.26], [0.05, 1.7], { rise: 0.05, both: true, paint: 'glass' });
  windows(k, D1, 9.4, 11.4, 1.9, { tall: 0.07, gap: 0.36, on: 0.5, salt: 2 });
  windows(k, D2, 7.5, 9.6, 1.45, { tall: 0.12, gap: 0.3, on: 0.35, salt: 6 });
  for (const x of [-0.32, 0.32]) k.rod([x, 5.3, 8.4], [x * 0.25, 7.3, 9.3], 0.07, { r1: 0.05, seg: 6, paint: 'patch' }); // a mast on three legs
  k.rod([0, 5.2, 10.0], [0, 8.3, 9.3], 0.08, { r1: 0.03, seg: 6, paint: 'patch' });
  for (const [y, w] of [[6.2, 1.5], [7.0, 1.0]]) k.box([w, 0.08, 0.14], [0, y, 9.0 + (y - 6) * 0.2], { paint: 'patch', both: false, cut: 0 });
  // Its engines: three broad mouths in one block, armoured cheeks either side.
  k.box([5.5, 3.2, 1.2], [0, -0.15, 13.5], { paint: 'dark', both: false, section: 'belt' });
  k.bell([0, -0.1, 15.5], 0.9, 1.12, { ring: 'square', both: false });
  k.bell([1.95, -0.3, 15.2], 0.74, 0.9, { ring: 'square', both: true });
  hull([[11.4, 0.2, 0.7, 0.9, 3.2, -0.35], [12.6, 0.36, 1.1, 1.2, 3.18, -0.35], [14.6, 0.32, 0.95, 1.05, 3.04, -0.35], [15.3, 0.14, 0.5, 0.6, 2.98, -0.35]], { section: 'block', both: true, paint: 'body' });
  // Its guns, in wells: one before the deck, one under the bow, one in each quarter.
  twinGun(k, [0, bow.at(-10.3, 0)[1] - 0.02, -10.3], 0.78, 1, 0);
  twinGun(k, [0, -2.5, -9.9], 0.66, -1, 0);
  for (const s of [1, -1]) twinGun(k, [s * 2.55, -2.1, 8.4], 0.56, -1, s * 0.5);
  return { tags, banks };
}

/** B: a rack: four long magazines slung round an open truss, an armoured head at one end and the engines at the other. */
export function arsenalB(k) {
  const tags = createTags(), banks = [], hull = hullOf(k);
  // The spine: four chords and their cross braces, a pressure tube down the middle.
  for (const y of [0.8, -0.8]) k.box([0.34, 0.34, 20], [0.8, y, 0], { paint: 'patch', both: true, cut: 0.05 });
  k.drum([0, 0], [[-9.5, 0.6, 0.6, 'dark'], [9.5, 0.6, 0.6, 'dark']], { seg: 12, both: false });
  for (let i = 0; i < 12; i++) { const z = -9 + i * 1.55; for (const y of [0.8, -0.8]) { k.rod([-0.8, y, z], [0.8, y, z + 1.55], 0.08, { paint: 'dark' }); k.rod([0.8, y, z], [0.8, -y, z + 1.55], 0.08, { paint: 'dark', both: true }); } }
  // Four magazines, each on its arms, its outer face two banks of doors, its ends cut back like a chisel.
  const POD = [[0, 1], [0.78, 1], [1, 0.62], [0.86, -0.5], [0.5, -1], [0, -1]];
  for (const [q, [sx, sy]] of [[1, 1], [-1, 1], [1, -1], [-1, -1]].entries()) {
    const cx = sx * 2.75, cy = sy * 2.2, a = Math.atan2(sy, sx * 1.15), turn = a - Math.PI / 2, out = [Math.cos(a), Math.sin(a)]; // each stands with its top facing out
    const ends = (z, w, t, b, drop = 0) => [z, w, t, b, cx - out[0] * drop, cy - out[1] * drop];
    const h = hull([[-12.2, 0.5, 0.12, 0.2, cx, cy], ends(-9.0, 1.72, 0.55, 1.2), ends(-8.4, 1.8, 0.5, 1.3), ends(6.3, 1.8, 0.5, 1.3), ends(6.9, 1.6, 0.6, 1.2), ends(8.8, 0.9, 0.3, 0.6)], { section: POD, rot: [0, 0, turn], pivot: [cx, cy, 0], cuts: [-9.7, -9.4], paint: (z, s) => (z > -9.7 && z < -9.4 ? 'accent' : z > -8.4 && z < 6.3 && Math.abs(s) < 1 ? 'soot' : Math.abs(s) > 3 ? 'patch' : 'body') });
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) k.plate(h, [-8.2 + i * 2.4, -5.95 + i * 2.4], s > 0 ? [2.1, 2.9] : [-2.9, -2.1], { rise: 0.1 });
    for (const s of [1, -1]) k.plate(h, [-11.4, -9.9], s > 0 ? [0.08, 0.92] : [-0.92, -0.08], { rise: 0.1 });
    const V = [-out[1], out[0], 0];
    for (const z of [-8.4, -1.05, 6.3]) face(k, [cx, cy, z], [0, 0, -1], V).box([-0.24, 0.24], [-1.95, 1.95], [0.35, 1.85], 'body', { top: 0.12 });
    for (const [i, z] of [-4.72, 2.62].entries()) {
      const no = q * 2 + i, f = face(k, [cx + out[0] * 0.5, cy + out[1] * 0.5, z], [0, 0, -1], V);
      bank(k, tags, f, no, { L: 6.7, H: 3.5, D: 1.15, cols: 4, salt: no * 5 + 2 });
      banks[no] = { at: f.at(0, 0, 0.8), n: f.n.toArray(), size: [6.7, 3.5] };
    }
    for (const z of [-6.2, -1.05, 5.0]) { k.rod([sx * 0.6, sy * 0.6, z], [cx - out[0], cy - out[1], z], 0.34, { seg: 8, paint: 'patch' }); k.rod([sx * 0.6, sy * 0.6, z + 1.3], [cx - out[0], cy - out[1], z + 0.2], 0.16, { seg: 6, paint: 'dark' }); }
  }
  // The head: an armoured wedge held out ahead of the magazines, the bridge a slit across its brow.
  const H = hull([[-17.6, 0.5, 0.12, 0.3, 0, -0.35], [-15.8, 1.35, 0.7, 0.85, 0, -0.1], [-12.6, 1.95, 1.3, 1.3], [-10.2, 1.7, 1.3, 1.2], [-9.2, 0.9, 0.9, 0.9]], { section: GABLE, cuts: [-16.6], paint: (z, s) => (z < -16.6 ? 'dark' : Math.abs(s) > 3 ? 'patch' : 'body') });
  armour(k, H, [-16.4, -10.2], 3, [1.1, 1.9], { rise: 0.12, slant: 0.25, gap: 0.14 });
  armour(k, H, [-16.4, -10.2], 3, [3.1, 3.9], { rise: 0.1, gap: 0.14 });
  const D = hull([[-14.6, 0.5, 0.1, 0.3, 0, 0.95], [-13.7, 0.95, 0.75, 0.3, 0, 1.1], [-11.2, 0.95, 0.85, 0.3, 0, 1.2], [-9.8, 0.5, 0.1, 0.3, 0, 1.2]], { section: HOUSE, paint: 'body' });
  k.plate(D, [-13.98, -13.74], [0.05, 1.6], { rise: 0.05, both: true, paint: 'glass' });
  windows(k, D, -13.3, -11, 1.5, { tall: 0.12, gap: 0.34, on: 0.4 });
  k.rod([0.3, 2.0, -11.2], [0.3, 3.6, -10.8], 0.07, { r1: 0.03, paint: 'metal' });
  twinGun(k, [0, -1.25, -12.4], 0.6, -1, 0);
  // The engine: a drum with four mouths.
  k.drum([0, 0], [[8.6, 1.2, 1.2, 'patch'], [9.4, 2.2, 2.2, 'body'], [12.4, 2.2, 2.2, 'dark'], [12.9, 1.8, 1.8, 'dark'], [12.9, 0.01, 0.01, 'dark']], { seg: 8, both: false });
  round(8, (t) => k.box([1.3, 0.3, 2.6], [Math.sin(t) * 2.1, Math.cos(t) * 2.1, 10.9], { paint: 'body', both: false, rot: [0, 0, -t] }), Math.PI / 8);
  for (const y of [0.95, -0.95]) k.bell([0.95, y, 14.6], 0.8, 0.8, { both: true });
  return { tags, banks };
}
