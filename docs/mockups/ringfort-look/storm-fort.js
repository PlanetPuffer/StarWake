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
const HEAD = 4.75; // how far up a coil its head is
const seat = (R, turn, up, [x, y, z], lean, s) => {
  const a = turn + z / R, out = [-Math.sin(a), 0, -Math.cos(a)], c = Math.cos(lean), l = Math.sin(lean), n = [out[0] * l, up * c, out[2] * l], p = [out[0] * (R + y), x * up, out[2] * (R + y)];
  return { p, n, ahead: [-Math.cos(a), 0, Math.sin(a)], s, head: p.map((v, i) => v + n[i] * HEAD * s) };
};
/** The ring's coils, `third` the bastion each stands on; then the keep's, in the keep's own size. */
export const COILS = [0, 1, 2].flatMap((third) => [1, -1].flatMap((up) => SEATS.map(({ at, lean, s }) => ({ third, up, ...seat(OUT, 0, up, at, lean, s) }))));
export const CROWN = [1, -1].flatMap((up) => [0, 1, 2, 3, 4, 5].map((i) => ({ up, ...seat(0.001, ((i + 0.5) * TAU) / 6, up, [3.0, 2.72, 0], 0.62, 0.5) })));
export const SPIRE = { p: [0, 7.3, 0.55], n: [0, 1, 0], ahead: [0, 0, -1], s: 0.95, head: [0, 7.3 + HEAD * 0.95, 0.55] };

/** A storm coil on +y: an armoured foot, its copper winding, a stack of pale insulators, and the head the charge sits on. */
export function coil(k) {
  upright(k, () => {
    k.drum([0, 0], [[-0.6, 1.25, 1.25, 'patch'], [0.35, 1.25, 1.25, 'body'], [0.6, 1.02, 1.02, 'dark'], [0.6, 0.5, 0.5, 'dark']], { ring: 'square', both: false });
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) * (TAU / 4), x = Math.cos(a), y = Math.sin(a); k.rod([x * 1.02, y * 1.02, 0.3], [x * 0.72, y * 0.72, 1.98], 0.13, { seg: 6, paint: 'patch' }); }
    const turns = [];
    for (let i = 0; i < 6; i++) { const z = 0.6 + i * 0.2; turns.push([z, 0.62, 0.62, 'accent'], [z + 0.05, 0.75, 0.75, 'accent'], [z + 0.14, 0.75, 0.75, 'accent'], [z + 0.19, 0.62, 0.62, 'accent']); }
    k.drum([0, 0], turns, { seg: 18, both: false });
    k.drum([0, 0], [[1.8, 0.5, 0.5, 'dark'], [1.8, 0.88, 0.88, 'dark'], [2.02, 0.88, 0.88, 'dark'], [2.06, 0.4, 0.4, 'dark']], { seg: 18, both: false });
    const sheds = [];
    for (let i = 0; i < 12; i++) { const z = 2.04 + i * 0.185, r = (i % 2 ? 0.44 : 0.56) * (1 - i * 0.022); sheds.push([z, 0.25, 0.25, 'flesh'], [z + 0.06, r, r, 'flesh'], [z + 0.09, r, r, 'flesh'], [z + 0.15, 0.27, 0.27, 'flesh']); }
    k.drum([0, 0], sheds, { seg: 18, both: false });
    const ring = Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i / 8) * TAU, r = 0.52 + 0.15 * Math.cos(a); return [HEAD - 0.12 + 0.15 * Math.sin(a), r, r, 'metal']; });
    k.drum([0, 0], ring, { seg: 22, both: false });
    k.drum([0, 0], [[HEAD - 0.5, 0.3, 0.3, 'metal'], [HEAD - 0.3, 0.36, 0.36, 'vein'], [HEAD, 0.38, 0.38, 'vein'], [HEAD + 0.17, 0.26, 0.26, 'vein'], [HEAD + 0.24, 0.02, 0.02, 'vein']], { seg: 16, both: false });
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
    for (const s of [1, -1]) { // its rim: a deep slot the charge shows in, armour over and under it, three short spark horns
      const z = (a, c) => (s > 0 ? [a, c] : [-c, -a]);
      panel(k, B, 7, z(0.7, 6.3), [0.06, 0.36], { rise: 0.24, paint: 'body' });
      panel(k, B, 7, z(0.7, 6.3), [0.64, 0.94], { rise: 0.24, paint: 'body' });
      panel(k, B, 7, z(0.8, 6.2), [0.43, 0.57], { rise: 0.06, paint: 'vein' });
      for (let a = 0.8; a < 6.2; a += 0.62) panel(k, B, 7, z(a, a + 0.24), [0.37, 0.63], { rise: 0.2, paint: 'dark' });
      for (const a of [1.9, 3.5, 5.1]) {
        const p = B.at(7, 0.5, s * a, 0), n = [0, 0.86, s * 0.5], on = (d) => [0, p[1] + d * n[1], s * a + d * n[2]];
        k.rod(on(0), on(0.55), 0.42, { r1: 0.34, seg: 10, paint: 'patch' });
        for (const d of [0.6, 0.78, 0.96]) k.rod(on(d), on(d + 0.1), 0.3, { r1: 0.26, seg: 10, paint: 'flesh' });
        k.rod(on(0.5), on(1.3), 0.15, { r1: 0.1, seg: 8, paint: 'metal' });
      }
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

/** A rod it plants in space: a tall mast, an insulated head at each end, a weighted middle with the motor that brought it. */
export function rod(k) {
  upright(k, () => {
    k.drum([0, 0], [[-1.5, 0.18, 0.18, 'dark'], [-0.95, 0.62, 0.62, 'body'], [0.95, 0.62, 0.62, 'dark'], [1.5, 0.18, 0.18, 'dark']], { ring: 'square', both: false });
    for (const s of [1, -1]) {
      k.rod([0, 0, s * 0.4], [0, 0, s * 4.6], 0.2, { r1: 0.12, seg: 8, paint: 'metal' });
      for (const z of [1.7, 3.1, 4.5]) for (const d of [0, 0.16, 0.32]) k.rod([0, 0, s * (z + d)], [0, 0, s * (z + d + 0.09)], 0.42 - d * 0.3, { seg: 12, paint: 'flesh' });
      k.rod([0, 0, s * 4.95], [0, 0, s * 5.2], 0.24, { seg: 10, paint: 'vein' });
    }
    for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; k.rod([Math.cos(a) * 0.5, Math.sin(a) * 0.5, -1.25], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 1.25], 0.24, { seg: 8, paint: i ? 'patch' : 'accent' }); }
  });
}

/** A piece of armour torn off, one of a few. */
export const scrap = (n) => (k) => {
  const w = 1.1 + hash(n, 1) * 1.4, h = 0.8 + hash(n, 2), S = loft(k, [[-w, mirrored([[0.12, h], [0.18, -h * 0.8]])], [w * 0.7, mirrored([[0.12, h * 0.6], [0.16, -h]])]], {});
  for (const j of [0, 2]) panel(k, S, j, [-w * 0.85, w * 0.5], [0.1, 0.9], { rise: 0.1 });
  for (const y of [-0.4, 0.3]) k.rod([0, y, w * 0.4], [0.1, y + 0.2, w * 1.2], 0.07, { seg: 5, paint: 'metal' });
};
