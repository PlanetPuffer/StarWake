// The storm fort: the star fort grown until a ship can fly round inside it. Its ring is a dynamo, its windings open to
// view between the bastions, and joined to the inner ring by three bridges that carry its cables; storm coils stand on the
// bastions and round the keep, where the star fort had guns. A unit is 10 of the world's. Forward is -z, up +y.
import { bent, clutter, hash, lerp, loft, louvres, mirrored, panel, plating, TAU, upright, windows } from './parts.js';

/** The ring's middle radius, and how much bigger than the star fort's its keep and inner ring are drawn. */
export const OUT = 17.2, HEART = 1.2;
const HALF = (OUT * TAU) / 6; // half a third of the ring, along it
/** Faces of a ring's wall: 0 the upper glacis, 1 the upper deck, 3 the inside, 5 the lower deck, 6 the lower glacis, 7 the rim. */
const wall = (h, o, i = -1.7, slope = 1.3) => mirrored([[h * 0.42, o], [h, o - slope], [h, i + 0.4], [h * 0.75, i]]);
const DECK = 3.0;

/** A bastion's coils in its own frame: `at` [up, out, along], `lean` outward, `s` its size. The first is the great one, on the point. */
const SEATS = [{ at: [DECK, 2.35, 0], lean: 0.3, s: 1.3 }, { at: [DECK, -0.35, 4.1], lean: 0.12, s: 0.92 }, { at: [DECK, -0.35, -4.1], lean: 0.12, s: 0.92 }];
export const HEAD = 4.9; // how far up a coil its head is
const seat = (R, turn, up, [x, y, z], lean, s) => {
  const a = turn + z / R, out = [-Math.sin(a), 0, -Math.cos(a)], c = Math.cos(lean), l = Math.sin(lean), n = [out[0] * l, up * c, out[2] * l], p = [out[0] * (R + y), x * up, out[2] * (R + y)];
  return { p, n, ahead: [-Math.cos(a), 0, Math.sin(a)], s, head: p.map((v, i) => v + n[i] * HEAD * s) };
};
/** The ring's coils, `third` the bastion each stands on; then the keep's, in the keep's own size. */
export const COILS = [0, 1, 2].flatMap((third) => [1, -1].flatMap((up) => SEATS.map(({ at, lean, s }) => ({ third, up, ...seat(OUT, 0, up, at, lean, s) }))));
export const CROWN = [1, -1].flatMap((up) => [0, 1, 2, 3, 4, 5].map((i) => ({ up, ...seat(0.001, ((i + 0.5) * TAU) / 6, up, [3.0, 2.72, 0], 0.62, 0.5) })));
export const SPIRE = { p: [0, 7.3, 0.55], n: [0, 1, 0], ahead: [0, 0, -1], s: 0.95, head: [0, 7.3 + HEAD * 0.95, 0.55] };

/** The ring's spear guns, two to a bastion, one on each face of its point: where each swings (`p`), the way off the hull (`n`). */
const GUN_AT = 3.0;
export const GUNS = [0, 1, 2].flatMap((third) => [1, -1].map((s) => {
  const a = (s * GUN_AT) / OUT, out = [-Math.sin(a), 0, -Math.cos(a)], along = [-Math.cos(a), 0, Math.sin(a)], r = OUT + 3.72, mix = (u, v) => out.map((o, i) => o * u + along[i] * v);
  return { third, p: mix(r, 0).map((v, i) => v + 0.5 * mix(0.86, s * 0.5)[i]), n: mix(0.86, s * 0.5), ahead: mix(0.5, -s * 0.86) };
}));
/** A spear gun's place in its stand: the pivot's height, the muzzle's reach, a dart's length. */
export const SPEAR = { up: 1.25, long: 3.5, dart: 1.0 };
/** What turns: a turntable and two arms up to the pivot. */
export function speargunStand(k) {
  k.rod([0, -0.02, 0], [0, 0.22, 0], 1.05, { seg: 16, paint: 'metal' });
  for (const s of [1, -1]) { loft(k, [[-0.75, [[s * 0.9 - 0.14, 0.1], [s * 0.9 + 0.14, 0.1], [s * 0.9 + 0.14, 0.7], [s * 0.9 - 0.14, 0.7]]], [-0.35, [[s * 0.9 - 0.14, 0.1], [s * 0.9 + 0.14, 0.1], [s * 0.9 + 0.14, 1.6], [s * 0.9 - 0.14, 1.6]]], [0.35, [[s * 0.9 - 0.14, 0.1], [s * 0.9 + 0.14, 0.1], [s * 0.9 + 0.14, 1.6], [s * 0.9 - 0.14, 1.6]]], [0.8, [[s * 0.9 - 0.14, 0.1], [s * 0.9 + 0.14, 0.1], [s * 0.9 + 0.14, 0.6], [s * 0.9 - 0.14, 0.6]]]], { paint: () => 'body' }); k.rod([s * 0.95, SPEAR.up, 0], [s * 1.2, SPEAR.up, 0], 0.3, { seg: 10, paint: 'dark' }); }
}
/** The drum, on its own pivot, so it can be seen to turn: a copper core between two flanges, their rims notched. */
export function spearDrum(k) {
  k.rod([-0.62, 0, 0], [0.62, 0, 0], 0.4, { seg: 14, paint: 'accent' });
  for (const s of [1, -1]) {
    k.rod([s * 0.64, 0, 0], [s * 0.74, 0, 0], 0.82, { seg: 14, paint: 'patch' });
    for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; k.rod([s * 0.75, Math.sin(a) * 0.58, Math.cos(a) * 0.58], [s * 0.8, Math.sin(a) * 0.58, Math.cos(a) * 0.58], 0.12, { seg: 6, paint: i % 3 ? 'dark' : 'accent' }); k.rod([s * 0.65, Math.sin(a) * 0.86, Math.cos(a) * 0.86], [s * 0.73, Math.sin(a) * 0.86, Math.cos(a) * 0.86], 0.12, { seg: 6, paint: 'body' }); }
  }
}
/** The wire wound on it, less of it as it pays out. */
export function spearWire(k) { for (let i = 0; i < 9; i++) k.rod([-0.58 + i * 0.13, 0, 0], [-0.5 + i * 0.13, 0, 0], 0.72, { seg: 18, paint: 'metal' }); }
/** What lifts, its pivot at the middle and its muzzle toward -z: two long open rails, the drum between them at the breech, with a ring at the end that holds the dart. */
export function speargun(k) {
  for (const s of [1, -1]) { // the rails, deep at the breech and drawn down to the muzzle
    const R = (h, x) => [[x * s - 0.09, -h], [x * s + 0.09, -h], [x * s + 0.09, h], [x * s - 0.09, h]];
    loft(k, [[-3.5, R(0.12, 0.34)], [-2.9, R(0.2, 0.34)], [-1.3, R(0.36, 0.42)], [-0.6, R(0.36, 0.44)]], { paint: () => 'body' });
    for (const z of [-2.5, -1.9, -1.3]) k.box([0.06, 0.3, 0.34], [s * (0.44 + (z + 1.3) * 0.06), 0, z], { paint: 'dark', both: false, cut: 0.02 });
    k.rod([s * 0.26, -0.58, -0.5], [s * 0.26, -0.42, -2.5], 0.13, { seg: 8, paint: 'metal' }); // its two springs
    k.rod([s * 0.26, -0.6, -0.4], [s * 0.26, -0.52, -1.5], 0.19, { seg: 8, paint: 'dark' });
  }
  for (const z of [-1.0, -2.2]) { k.box([0.95 + z * 0.06, 0.14, 0.2], [0, -0.36 - z * 0.06, z], { paint: 'patch', both: false, cut: 0.03 }); }
  k.drum([0, 0], [[-3.62, 0.27, 0.27, 'patch'], [-3.62, 0.39, 0.39, 'patch'], [-3.24, 0.45, 0.45, 'patch'], [-3.24, 0.27, 0.27, 'soot'], [-3.62, 0.27, 0.27, 'soot']], { seg: 12, both: false });
}
/** A dart, its point toward -z, its middle at 0: a shaft, a head with four barbs swept back, a glazed collar where the wire is made fast. */
export function dart(k) {
  k.rod([0, 0, 0.45], [0, 0, -0.42], 0.06, { seg: 8, paint: 'metal' });
  k.rod([0, 0, -0.4], [0, 0, -0.86], 0.14, { r1: 0.008, seg: 6, paint: 'patch' });
  for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + 0.785, x = Math.cos(a), y = Math.sin(a); k.rod([x * 0.07, y * 0.07, -0.56], [x * 0.2, y * 0.2, -0.14], 0.045, { r1: 0.012, seg: 5, paint: 'metal' }); }
  for (const z of [0.2, 0.28, 0.36]) k.rod([0, 0, z], [0, 0, z + 0.04], 0.1, { seg: 10, paint: 'flesh' });
  k.rod([0, 0, 0.45], [0, 0, 0.52], 0.07, { seg: 8, paint: 'vein' });
}

/** A storm coil on +y, in two pieces. The foot, which stays: a bolted plinth, buttressed, its copper winding, and the stump of the insulators. */
export function coilFoot(k) {
  upright(k, () => {
    k.drum([0, 0], [[-0.6, 1.62, 1.62, 'patch'], [0.12, 1.62, 1.62, 'body'], [0.34, 1.4, 1.4, 'dark'], [0.34, 1.12, 1.12, 'patch'], [0.95, 1.0, 1.0, 'dark'], [0.95, 0.5, 0.5, 'dark']], { ring: 'square', both: false });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * (TAU / 8), x = Math.cos(a), y = Math.sin(a); k.rod([x * 1.42, y * 1.42, 0.1], [x * 1.42, y * 1.42, 0.5], 0.11, { seg: 6, paint: 'metal' }); }
    for (let i = 0; i < 4; i++) { const a = i * (TAU / 4), c = Math.cos(a), t = Math.sin(a), at = (r, w, z) => [z, [[c * r - t * w, t * r + c * w], [c * 0.6 - t * w, t * 0.6 + c * w], [c * 0.6 + t * w, t * 0.6 - c * w], [c * r + t * w, t * r - c * w]]]; loft(k, [at(1.5, 0.17, 0.2), at(1.36, 0.17, 0.95), at(1.04, 0.15, 2.3)], { paint: () => 'body' }); }
    const turns = [];
    for (let i = 0; i < 6; i++) { const z = 0.95 + i * 0.19; turns.push([z, 0.7, 0.7, 'accent'], [z + 0.05, 0.84, 0.84, 'accent'], [z + 0.13, 0.84, 0.84, 'accent'], [z + 0.18, 0.7, 0.7, 'accent']); }
    k.drum([0, 0], turns, { seg: 18, both: false });
    k.drum([0, 0], [[2.08, 0.5, 0.5, 'dark'], [2.08, 1.1, 1.1, 'patch'], [2.34, 1.1, 1.1, 'dark'], [2.4, 0.3, 0.3, 'soot']], { seg: 8, both: false });
    for (let i = 0; i < 5; i++) { const a = i * 1.3, r = 0.2 + 0.13 * (i % 2); k.rod([Math.cos(a) * r, Math.sin(a) * r, 2.3], [Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, 2.55 + 0.3 * hash(i, 3)], 0.12, { r1: 0.03, seg: 5, paint: i % 2 ? 'metal' : 'soot' }); }
  });
}
/** The stack, which breaks off: glazed insulators, drawn in as they rise, and the caged head the charge sits in. */
export function coilStack(k) {
  upright(k, () => {
    k.rod([0, 0, 2.2], [0, 0, 2.5], 0.34, { seg: 10, paint: 'soot' });
    const sheds = [];
    for (let i = 0; i < 7; i++) { const z = 2.42 + i * 0.27, r = 0.72 - i * 0.05; sheds.push([z, 0.34 - i * 0.02, 0.34 - i * 0.02, 'flesh'], [z + 0.05, r, r, 'flesh'], [z + 0.1, r, r, 'flesh'], [z + 0.2, 0.36 - i * 0.02, 0.36 - i * 0.02, 'flesh']); }
    k.drum([0, 0], sheds, { seg: 18, both: false });
    k.drum([0, 0], [[4.2, 0.3, 0.3, 'dark'], [4.2, 0.78, 0.78, 'patch'], [4.42, 0.92, 0.92, 'body'], [4.62, 0.92, 0.92, 'dark'], [4.7, 0.74, 0.74, 'soot'], [4.6, 0.3, 0.3, 'soot']], { seg: 8, both: false });
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) * (TAU / 4), x = Math.cos(a), y = Math.sin(a); k.rod([x * 0.8, y * 0.8, 4.5], [x * 0.84, y * 0.84, 5.05], 0.13, { r1: 0.1, seg: 6, paint: 'metal' }); k.rod([x * 0.84, y * 0.84, 5.05], [x * 0.34, y * 0.34, 5.5], 0.1, { r1: 0.05, seg: 6, paint: 'metal' }); }
    k.drum([0, 0], [[4.55, 0.02, 0.02, 'vein'], [4.62, 0.34, 0.34, 'vein'], [4.88, 0.46, 0.46, 'vein'], [5.12, 0.34, 0.34, 'vein'], [5.22, 0.02, 0.02, 'vein']], { seg: 14, both: false });
  });
}

/** Cans of a capacitor bank on a deck `x` up: `n` by `m`, [y0, z0] its corner, on a tray, a bus bar over each row. */
function bank(k, up, x, [y0, z0], [n, m], d = 0.52) {
  k.box([0.3, n * d + 0.2, m * d + 0.2], [up * x, y0 + ((n - 1) * d) / 2, z0 + ((m - 1) * d) / 2], { paint: 'dark', both: false, cut: 0.05 });
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) { const at = (h) => [up * (x + h), y0 + i * d, z0 + j * d]; k.rod(at(0), at(0.72), 0.2, { seg: 9, paint: 'metal' }); k.rod(at(0.72), at(0.94), 0.09, { seg: 6, paint: 'flesh' }); }
    k.rod([up * (x + 0.95), y0 + i * d, z0 - 0.15], [up * (x + 0.95), y0 + i * d, z0 + (m - 1) * d + 0.15], 0.06, { seg: 5, paint: 'accent' });
  }
}
/** A cable from a to b that hangs `sag` toward `down`. */
function cable(k, a, b, sag, down, r = 0.1, paint = 'dark') {
  const at = (t) => a.map((v, i) => lerp(v, b[i], t) + down[i] * sag * 4 * t * (1 - t));
  for (let i = 0; i < 7; i++) k.rod(at(i / 7), at((i + 1) / 7), r, { seg: 6, paint });
}

/** A third of the ring, its bastion dead ahead: the walls and windings either side, half a gate at each end, its bridge. */
export function third(k) {
  bent(k, OUT, () => {
    const B = loft(k, [[-6.9, wall(2.5, 1.5)], [-6.5, wall(DECK, 2.2)], [-0.5, wall(DECK, 5.2)], [0.5, wall(DECK, 5.2)], [6.5, wall(DECK, 2.2)], [6.9, wall(2.5, 1.5)]], { step: 0.6 });
    for (const j of [0, 6]) {
      for (const z of [[-6.4, -0.6], [0.6, 6.4]]) plating(k, B, j, z, { across: 2, long: 1.7, salt: j, rise: 0.12, edge: 0.04 });
      panel(k, B, j, [-0.45, 0.45], [0.03, 0.97], { rise: 0.24, paint: 'patch' });
      for (const z of [-4.4, -2.5, 2.2, 4.1]) panel(k, B, j, [z, z + 0.26], [0.02, 0.98], { rise: 0.26, paint: 'patch' });
    }
    for (const j of [1, 5]) { plating(k, B, j, [-6.4, 6.4], { across: 3, long: 1.6, salt: j * 3, rise: 0.06, paint: 'patch', other: 'dark' }); clutter(k, B, j, [-6.2, 6.2], [0.04, 0.96], 26, j, 0.9); }
    for (const j of [2, 4]) plating(k, B, j, [-6.4, 6.4], { across: 1, long: 1.4, salt: j, rise: 0.06, paint: 'patch' });
    for (const s of [1, -1]) { // its rim: a deep slot the charge shows in, armour over and under it, and the plinth of a spear gun
      const z = (a, c) => (s > 0 ? [a, c] : [-c, -a]);
      panel(k, B, 7, z(0.7, 6.3), [0.06, 0.36], { rise: 0.24, paint: 'body' });
      panel(k, B, 7, z(0.7, 6.3), [0.64, 0.94], { rise: 0.24, paint: 'body' });
      panel(k, B, 7, z(0.8, 6.2), [0.43, 0.57], { rise: 0.06, paint: 'vein' });
      for (let a = 0.8; a < 6.2; a += 0.62) panel(k, B, 7, z(a, a + 0.24), [0.37, 0.63], { rise: 0.2, paint: 'dark' });
      const p = B.at(7, 0.5, s * GUN_AT, 0), n = [0, 0.86, s * 0.5], on = (d) => [0, p[1] + d * n[1], s * GUN_AT + d * n[2]];
      k.rod(on(-0.4), on(0.4), 1.5, { r1: 1.3, seg: 12, paint: 'patch' });
      k.rod(on(0.4), on(0.55), 1.12, { seg: 16, paint: 'dark' });
    }
    for (const up of [1, -1]) for (const s of [1, -1]) { // its deck: a bank of cans either side, cabled to the coils
      const z = s > 0 ? 1.55 : -1.55 - 0.52 * 3;
      bank(k, up, DECK + 0.05, [-0.7, z], [3, 4]);
      for (const d of [0, 0.3, 0.6]) { cable(k, [up * (DECK + 0.95), 0.2 - d, s * 2.2], [up * (DECK + 2.3), 2.7, s * (0.35 + d * 0.4)], 0.5, [-up, 0, 0]); cable(k, [up * (DECK + 0.95), 0.1 - d, s * 3.0], [up * (DECK + 1.6), -0.3 + d * 0.4, s * 3.9], 0.3, [-up, 0, 0], 0.08); }
      cable(k, [up * (DECK + 0.1), -0.9, s * 4.9], [up * 1.9, -0.9, s * 7.4], -0.3, [-up, 0, 0], 0.16);
    }
    for (const s of [1, -1]) {
      const span = (a, c) => (s > 0 ? [a, c] : [-c, -a]);
      const pier = ([a, c], h, o) => { const z = span(a, c), P = loft(k, [[z[0], wall(h, o)], [z[1], wall(h, o)]], { step: 0.5 }); for (const j of [0, 1, 5, 6, 7]) panel(k, P, j, [z[0] + 0.07, z[1] - 0.07], [0.06, 0.94], { rise: 0.12 }); for (const j of [2, 3, 4]) panel(k, P, j, [z[0] + 0.07, z[1] - 0.07], [0.06, 0.94], { rise: 0.08, paint: 'patch' }); return P; };
      // The dynamo's windings, bare between the piers: copper hoops round a dark core, two straps of armour over them.
      for (const [a, c] of [[6.9, 9.75], [10.75, 13.4]]) {
        const z = span(a, c), C = loft(k, [[z[0], wall(1.75, 0.8, -1.2, 0.8)], [z[1], wall(1.75, 0.8, -1.2, 0.8)]], { step: 0.5, paint: () => 'soot', ends: [null, null] });
        panel(k, C, 7, [z[0], z[1]], [0.36, 0.64], { rise: 0.08, paint: 'vein' });
        for (let q = z[0] + 0.12; q < z[1] - 0.25; q += 0.36) loft(k, [[q, wall(2.05, 1.05, -1.45, 0.85)], [q + 0.05, wall(2.18, 1.16, -1.56, 0.9)], [q + 0.19, wall(2.18, 1.16, -1.56, 0.9)], [q + 0.24, wall(2.05, 1.05, -1.45, 0.85)]], { paint: () => 'accent', ends: ['dark', 'dark'] });
        for (const x of [-1.15, 1.15]) loft(k, [[z[0], mirrored([[0.26, 1.5], [0.26, 1.05]]).map(([h, o]) => [h + x, o])], [z[1], mirrored([[0.26, 1.5], [0.26, 1.05]]).map(([h, o]) => [h + x, o])]], { step: 0.5, ends: [null, null] });
        for (const x of [-2.3, 2.3]) loft(k, [[z[0], mirrored([[0.14, 0.05], [0.14, -0.9]]).map(([h, o]) => [h + x, o])], [z[1], mirrored([[0.14, 0.05], [0.14, -0.9]]).map(([h, o]) => [h + x, o])]], { step: 0.5, ends: [null, null] });
      }
      const M = pier([9.75, 10.75], 2.6, 1.75);
      windows(k, M, 7, 0.2, span(9.85, 10.65), { gap: 0.28, on: 0.8, off: 0.13, salt: s });
      // The gate's post, and half the rails over and under the way through.
      const P = pier([13.4, 15.1], 3.15, 2.3), z = span(13.4, 15.1);
      louvres(k, P, 1, [z[0] + 0.3, z[1] - 0.3], [0.2, 0.8], 5, 0.24); louvres(k, P, 5, [z[0] + 0.3, z[1] - 0.3], [0.2, 0.8], 5, 0.24);
      windows(k, P, 7, 0.24, [z[0] + 0.2, z[1] - 0.3], { gap: 0.26, on: 0.75, off: 0.13, salt: 3 + s }); windows(k, P, 7, 0.76, [z[0] + 0.2, z[1] - 0.3], { gap: 0.26, on: 0.6, off: 0.13, salt: 5 + s });
      k.box([3.0, 2.2, 0.12], [0, 0, s * 15.12], { paint: 'soot', both: false, cut: 0 });
      for (const y of [-0.55, 0.55]) k.box([1.9, 0.12, 0.06], [0, y, s * 15.2], { paint: 'vein', both: false, cut: 0 });
      for (const x of [-2.2, 2.2]) {
        const R = loft(k, [15.0, HALF].map((v) => [s * v, mirrored([[0.55, 1.1], [0.55, -1.3]]).map(([h, o]) => [h + x, o])]).sort((a, b) => a[0] - b[0]), { step: 0.5, ends: [null, null] });
        for (const j of [0, 1, 2, 3]) plating(k, R, j, span(15.2, HALF), { across: 1, long: 0.9, salt: j + x, rise: 0.07 });
      }
    }
    // The race inside, its pole pieces in a row.
    for (let i = 0; i < 27; i++) { const z = lerp(-13.4, 13.4, i / 26); k.box([1.5, 0.3, 0.5], [0, -1.82, z], { paint: i % 2 ? 'patch' : 'metal', both: false, cut: 0.06 }); }
  });
  // Its bridge to the inner ring: two chords braced across, a cable slung under each on insulators.
  const [a, b] = [-15.6, -HEART * 6.0];
  for (const x of [-0.62, 0.62]) for (const y of [-0.55, 0.55]) k.rod([x, y, a], [x * 0.8, y * 0.8, b], 0.17, { seg: 6, paint: 'patch' });
  for (let i = 0; i < 7; i++) {
    const [u, v] = [lerp(a, b, i / 7), lerp(a, b, (i + 1) / 7)], f = i % 2 ? 1 : -1;
    k.box([1.5, 1.35, 0.16], [0, 0, u], { paint: 'dark', both: false, cut: 0.05 });
    for (const x of [-0.6, 0.6]) k.rod([x, 0.52 * f, u], [x, -0.52 * f, v], 0.08, { seg: 5, paint: 'metal' });
    for (const s of [1, -1]) { k.rod([s * 0.75, 0, u], [s * 1.12, 0, u], 0.16, { r1: 0.12, seg: 8, paint: 'flesh' }); cable(k, [s * 1.15, 0, u], [s * 1.15, 0, v], 0.12, [0, -1, 0], 0.1, 'accent'); }
  }
  k.box([2.2, 2.0, 0.7], [0, 0, a + 0.1], { paint: 'body', both: false, cut: 0.15 });
  k.box([2.0, 1.9, 0.7], [0, 0, b - 0.2], { paint: 'patch', both: false, cut: 0.15 });
}

/** The cradles the rods of its walls lie in, four to a bastion, along the shoulders of its point, over and under: the middle of each (`p`), the way off the hull (`n`), the way a rod leaves (`ahead`), the same way round the ring from every one. */
export const CRADLES = [0, 1, 2].flatMap((third) => [1, -1].flatMap((up) => [1, -1].map((s) => {
  const z = 4.4, out = 3.25, a = (s * z) / OUT, o = [-Math.sin(a), 0, -Math.cos(a)], l = [-Math.cos(a) * s, 0, Math.sin(a) * s], mix = (x, y, w) => o.map((v, i) => v * y + l[i] * w + (i === 1 ? x : 0));
  const slope = Math.hypot(1, 0.5), n = mix(0.6 * up, 0.8, 0.36), k = Math.hypot(...n);
  return { third, up, s, p: mix(2.45 * up, OUT + out, 0), n: n.map((v) => v / k), ahead: mix(0, (-0.5 * s) / slope, s / slope) };
})));
/** How high a rod lies over its cradle's foot, and how far its hinges are from its middle. */
export const LIE = 1.05, HINGE = 0.42;
/** A cradle, its rod to leave toward -z: a rail on two feet, a saddle at each end of it open at the top, and the drum its cable runs off. */
export function cradle(k) {
  k.box([0.5, 0.3, 5.0], [0, -0.05, -0.1], { paint: 'dark', both: false, cut: 0.06 });
  for (const x of [1, -1]) k.box([0.16, 0.2, 5.3], [x * 0.3, 0.16, -0.2], { paint: 'metal', both: false, cut: 0.04 });
  for (const z of [-2.2, 0.9]) {
    k.box([1.9, 0.34, 0.5], [0, 0.05, z], { paint: 'body', both: false, cut: 0.06 });
    for (const x of [1, -1]) { k.rod([x * 0.86, 0.1, z], [x * 1.0, 1.0, z], 0.2, { r1: 0.15, seg: 6, paint: 'patch' }); k.rod([x * 1.0, 1.0, z], [x * 0.78, 1.62, z], 0.15, { r1: 0.07, seg: 6, paint: 'metal' }); }
  }
  k.rod([-0.6, 0.55, 2.7], [0.6, 0.55, 2.7], 0.34, { seg: 12, paint: 'accent' });
  for (const x of [1, -1]) { k.rod([x * 0.6, 0.55, 2.7], [x * 0.72, 0.55, 2.7], 0.62, { seg: 12, paint: 'patch' }); k.box([0.14, 0.7, 0.4], [x * 0.8, 0.25, 2.7], { paint: 'body', both: false, cut: 0.03 }); }
}
/** Half a rod's mast, from its hinge at 0 up +y: an open lattice drawn to a point, horned at three heights for the wires and the lightning. */
export function mast(k) {
  upright(k, () => {
    const leg = (i, z) => { const a = ((i % 3) * TAU) / 3, r = 0.16 + 0.4 * (1 - Math.abs(z) / 4.7) ** 1.2; return [Math.cos(a) * r, Math.sin(a) * r, z]; }, rungs = [0.1, 1.0, 1.9, 2.6, 3.3, 4.0, 4.7];
    for (let n = 0; n < rungs.length - 1; n++) for (let i = 0; i < 3; i++) { k.rod(leg(i, rungs[n]), leg(i, rungs[n + 1]), 0.075, { seg: 5, paint: 'patch' }); k.rod(leg(i, rungs[n]), leg(i + 1, rungs[n + 1]), 0.04, { seg: 4, paint: 'metal' }); }
    k.rod([-0.42, 0, 0], [0.42, 0, 0], 0.2, { seg: 8, paint: 'metal' }); // the hinge
    for (const z of [1.7, 3.1]) { k.rod([0, 0, z - 0.09], [0, 0, z + 0.09], 0.5 - z * 0.06, { seg: 8, paint: 'flesh' }); for (const x of [1, -1]) { k.rod([x * 0.2, 0, z], [x * 0.85, 0, z + 0.1], 0.09, { r1: 0.05, seg: 6, paint: 'accent' }); k.rod([x * 0.82, 0, z + 0.1], [x * 0.96, 0, z + 0.12], 0.09, { seg: 6, paint: 'vein' }); } }
    k.rod([0, 0, 4.5], [0, 0, 4.72], 0.32, { seg: 8, paint: 'body' });
    for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + 0.5, x = Math.cos(a), y = Math.sin(a); k.rod([x * 0.24, y * 0.24, 4.66], [x * 0.36, y * 0.36, 5.05], 0.06, { seg: 5, paint: 'metal' }); k.rod([x * 0.36, y * 0.36, 5.05], [x * 0.12, y * 0.12, 5.4], 0.05, { r1: 0.02, seg: 5, paint: 'metal' }); }
    k.rod([0, 0, 4.72], [0, 0, 5.12], 0.13, { r1: 0.07, seg: 8, paint: 'vein' });
  });
}
/** A rod's middle, that carries both masts: a block with a cable's eye behind it, three motors that push it toward -z, small ones about its nose that brake it. */
export function rodBlock(k) {
  k.drum([0, 0], [[-0.62, 0.3, 0.42, 'dark'], [-0.4, 0.5, 0.62, 'body'], [0.55, 0.5, 0.62, 'dark'], [0.8, 0.3, 0.42, 'dark']], { ring: 'square', both: false });
  for (const [x, y] of [[0, 0.98], [0.86, -0.5], [-0.86, -0.5]]) {
    const l = Math.hypot(x, y), u = [x / l, y / l], at = (r, w) => [[u[0] * r - u[1] * w, u[1] * r + u[0] * w], [u[0] * 0.4 - u[1] * w, u[1] * 0.4 + u[0] * w], [u[0] * 0.4 + u[1] * w, u[1] * 0.4 - u[0] * w], [u[0] * r + u[1] * w, u[1] * r - u[0] * w]];
    loft(k, [[-0.2, at(l * 0.55, 0.06)], [0.5, at(l, 0.07)], [1.0, at(l, 0.06)]], { paint: () => 'patch' });
    k.rod([x, y, 0.3], [x, y, 1.15], 0.13, { r1: 0.18, seg: 8, paint: 'body' });
    k.rod([x, y, 1.15], [x, y, 1.32], 0.2, { seg: 8, paint: 'soot' });
  }
  for (const [x, y] of [[0.42, 0.3], [-0.42, 0.3], [0.42, -0.3], [-0.42, -0.3]]) k.rod([x, y, -0.5], [x * 1.25, y * 1.25, -0.78], 0.09, { r1: 0.12, seg: 6, paint: 'soot' });
  k.rod([0, 0, 0.8], [0, 0, 1.05], 0.14, { seg: 8, paint: 'accent' });
}

/** A piece of armour torn off, one of a few. */
export const scrap = (n) => (k) => {
  const w = 1.1 + hash(n, 1) * 1.4, h = 0.8 + hash(n, 2), S = loft(k, [[-w, mirrored([[0.12, h], [0.18, -h * 0.8]])], [w * 0.7, mirrored([[0.12, h * 0.6], [0.16, -h]])]], {});
  for (const j of [0, 2]) panel(k, S, j, [-w * 0.85, w * 0.5], [0.1, 0.9], { rise: 0.1 });
  for (const y of [-0.4, 0.3]) k.rod([0, y, w * 0.4], [0.1, y + 0.2, w * 1.2], 0.07, { seg: 5, paint: 'metal' });
};
