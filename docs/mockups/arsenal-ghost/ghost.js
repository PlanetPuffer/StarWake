// The Ghost, two shapes, drawn with the ship kit (src/gen/shipkit/kit.js) and fittings.js. A unit is 8 of the world's.
// Forward is -z, up +y. Bare flat faces, few fittings: a hull made to send nothing back. Each returns its veil masts,
// which rise before it fades, its gun ports and its engines' mouths.
import { armour, createTags, face, hash, hullOf, tagged, windows } from './fittings.js';

const VEILS = 0, PORTS = 4; // the first of the veil masts' banks and of the gun ports'

/** A veil mast: a tall ribbed blade that slides up out of its slot in the hull. `at` its foot, `lean` outward. */
function veil(k, tags, no, [x, y, z], { lean = 0, tall = 1.7, long = 2.6 } = {}) {
  const s = Math.sign(x) || 1, f = face(k, [x, y, z], [0, 0, -1], [-Math.cos(lean), Math.sin(lean) * s, 0]), slot = { bank: no, when: 0, kind: 0, delay: 0 };
  tagged(k, tags, slot, () => { for (const b of [-0.3, 0.16]) f.box([-long / 2 - 0.2, long / 2 + 0.2], [b, b + 0.14], [-0.25, 0.14], 'patch', { top: 0.04 }); f.box([-long / 2, long / 2], [-0.16, 0.16], [-0.2, 0.02], 'soot'); });
  const n = f.n.toArray();
  tagged(k, tags, { bank: no, when: 1, kind: 4, delay: 0, axis: n.map((v) => v * tall), hinge: [0, 0, 0] }, () => {
    const sweep = (a, b, c) => [a - 0.5 * (c + tall), b, c];
    f.box([-long / 2 + 0.1, long / 2 - 0.1], [-0.13, 0.13], [-tall, 0.1], 'metal', { top: 0.0, warp: sweep });
    for (let i = 0; i < 7; i++) f.box([-long / 2 + 0.2 + i * (long - 0.55) / 6.4, -long / 2 + 0.34 + i * (long - 0.55) / 6.4], [-0.17, 0.17], [-tall + 0.12, 0.02], 'vein', { warp: sweep });
    f.box([-long / 2 + 0.04, long / 2 - 0.04], [-0.17, 0.17], [0.04, 0.16], 'patch', { warp: sweep, top: 0.03 });
  });
  tagged(k, tags, { bank: no, when: 2, kind: 0, delay: 0 }, () => { for (let i = 0; i < 5; i++) f.box([-long / 2 + i * long / 5, -long / 2 + (i + 0.8) * long / 5], [-0.12, 0.1], [-0.1, 0.2 + 0.8 * hash(i, no)], i % 2 ? 'metal' : 'dark', { top: 0.08, turn: hash(i, no + 3) - 0.5 }); });
  return f.at(0, 0, 0.6);
}

/** Its guns: a long port in the hull's side, whose shutter slides back from three muzzles. */
function port(k, tags, no, O, V, s, { L = 4.2, H = 0.62 } = {}) {
  const f = face(k, O, [0, 0, -s], V);
  f.box([-L / 2, L / 2], [-H / 2, H / 2], [0.0, 0.05], 'soot');
  tagged(k, tags, { bank: no, when: 0, kind: 3, delay: 0 }, () => f.box([-L / 2 + 0.1, L / 2 - 0.1], [-H / 2 + 0.05, -H / 2 + 0.12], [0.05, 0.1], 'lamp'));
  tagged(k, tags, { bank: no, when: 0, kind: 4, delay: 0, axis: f.n.toArray().map((v) => v * 0.75), hinge: [0, 0, 0] }, () => {
    for (let i = 0; i < 3; i++) { const a = -L / 2 + (i + 0.5) * (L / 3); f.box([a - 0.36, a + 0.36], [-H * 0.34, H * 0.34], [-0.75, -0.28], 'metal', { top: 0.06 }); k.rod(f.at(a, 0, -0.4), f.at(a, 0, 0.1), 0.15, { seg: 10, paint: 'dark' }); k.rod(f.at(a, 0, 0.1), f.at(a, 0, 0.13), 0.09, { seg: 10, paint: 'lamp' }); }
  });
  for (const e of [-1, 1]) tagged(k, tags, { bank: no, when: 0, kind: 4, delay: 0, axis: [f.u.x, f.u.y, f.u.z].map((v) => v * e * L * 0.5), hinge: [0, 0, 0] }, () => f.box(e > 0 ? [0.01, L / 2] : [-L / 2, -0.01], [-H / 2 - 0.02, H / 2 + 0.02], [0.06, 0.12], 'body', { top: 0.02 }));
  for (const b of [-H / 2 - 0.12, H / 2 + 0.02]) f.box([-L - 0.05, L + 0.05], [b, b + 0.1], [0, 0.18], 'patch', { top: 0.03 });
  return { at: f.at(0, 0, 0.2), n: f.n.toArray(), muzzles: [0, 1, 2].map((i) => f.at(-L / 2 + (i + 0.5) * (L / 3), 0, 0.9)) };
}

/** A: one long blade of a hull whose sides lean in, a prow raked back over the foot, a tall leaning house aft of the middle. */
export function ghostA(k) {
  const tags = createTags(), hull = hullOf(k), LEAN = [[0, 1], [0.42, 1], [0.94, -0.3], [1, -0.5], [0.5, -1], [0, -1]];
  const H = hull([[-15.6, 0.06, 0.16, 0.26, 0, -0.9], [-13.4, 0.55, 0.72, 0.62, 0, -0.62], [-7.5, 1.6, 1.25, 1.35, 0, -0.1], [0, 2.3, 1.35, 1.6], [7, 2.45, 1.35, 1.5], [10.6, 2.1, 1.2, 1.05, 0, 0.08]], {
    section: LEAN, ends: ['body', 'dark'], paint: (z, s) => (Math.abs(s) > 2 && Math.abs(s) < 3 ? 'accent' : Math.abs(s) > 3 ? 'patch' : 'body'),
  });
  armour(k, H, [-13, 10.2], 8, [1.06, 1.94], { rise: 0.06, gap: 0.1, slant: 0.4, paint: (i) => (i % 3 === 1 ? 'patch' : 'body') });
  armour(k, H, [-13, 10.2], 8, [3.1, 3.92], { rise: 0.06, gap: 0.1, slant: -0.4 });
  armour(k, H, [-12.4, -1.8], 5, [0.1, 0.9], { rise: 0.05, gap: 0.1, paint: (i) => (i % 2 ? 'body' : 'patch') });
  // Its house: two leaning tiers in one piece, a slit of glass round the brow, no mast and no rail anywhere.
  const LOW = hull([[-1.6, 0.7, 0.1, 0.3, 0, 1.4], [0.4, 1.35, 1.3, 0.3, 0, 1.4], [6.2, 1.35, 1.3, 0.3, 0, 1.4], [9.6, 0.8, 0.1, 0.3, 0, 1.3]], { section: [[0, 1], [0.56, 1], [1, -0.7], [1, -1], [0, -1]], paint: 'body' });
  const TOP = hull([[0.5, 0.4, 0.1, 0.3, 0, 2.8], [1.4, 0.85, 1.1, 0.3, 0, 2.8], [4.2, 0.8, 1.1, 0.3, 0, 2.8], [6.0, 0.4, 0.1, 0.3, 0, 2.7]], { section: [[0, 1], [0.52, 1], [1, -0.7], [1, -1], [0, -1]], paint: 'body' });
  k.plate(LOW, [-0.2, 0.2], [0.1, 1.6], { rise: 0.04, both: true, paint: 'glass' });
  k.plate(LOW, [0.7, 3.2], [1.14, 1.8], { rise: 0.06, both: true, paint: 'patch' });
  k.plate(LOW, [3.5, 6.0], [1.14, 1.8], { rise: 0.06, both: true, paint: 'body' });
  k.plate(TOP, [1.7, 3.9], [1.14, 1.8], { rise: 0.06, both: true, paint: 'patch' });
  windows(k, LOW, 0.9, 5.8, 1.86, { tall: 0.05, gap: 0.46, on: 0.3 });
  // Its bow gun, under a leaning shield that lies flush with the deck.
  hull([[-10.6, 0.3, 0.05, 0.3, 0, 0.95], [-9.6, 0.62, 0.62, 0.3, 0, 1.0], [-7.6, 0.66, 0.66, 0.3, 0, 1.05], [-6.6, 0.4, 0.05, 0.3, 0, 1.1]], { section: [[0, 1], [0.5, 1], [1, -0.6], [1, -1], [0, -1]], paint: 'body' });
  k.rod([0, 1.35, -9.8], [0, 1.35, -12.8], 0.17, { r1: 0.12, seg: 10, paint: 'dark' });
  // The stern: cut square, one slit of fire across it.
  k.box([3.9, 1.8, 0.8], [0, 0.0, 10.7], { paint: 'dark', both: false, tail: [0.92, 0.9] });
  k.bell([0, 0.1, 11.8], 0.56, 0.42, { ring: 'slot', both: false });
  k.bell([1.3, 0.1, 11.8], 0.56, 0.42, { ring: 'slot', both: true });
  const veils = [veil(k, tags, 0, [1.18, 1.0, -5.0], { lean: 0.45 }), veil(k, tags, 1, [-1.18, 1.0, -5.0], { lean: 0.45 }), veil(k, tags, 2, [1.5, 1.05, 8.0], { lean: 0.45 }), veil(k, tags, 3, [-1.5, 1.05, 8.0], { lean: 0.45 })];
  const ports = [1, -1].map((s, i) => port(k, tags, PORTS + i, [s * 1.86, 0.28, 0.6], [-s * 0.55, 0.83, 0], s, { L: 5, H: 0.6 }));
  return { tags, veils, ports, trail: [[-1.3, 0.1, 11.9], [0, 0.1, 11.9], [1.3, 0.1, 11.9]] };
}

/** B: three blades on edge: a long knife of a hull, a slim one out on each side, a swept bridge deck between them. */
export function ghostB(k) {
  const tags = createTags(), hull = hullOf(k), KNIFE = [[0, 1], [0.3, 1], [0.86, 0.24], [1, -0.2], [0.74, -0.56], [0.26, -1], [0, -1]];
  // The middle hull. Its prow leans forward at the foot, and its top falls to it in one line.
  const H = hull([[-15.4, 0.05, 0.1, 0.24, 0, -0.95], [-13.6, 0.3, 0.52, 0.72, 0, -0.62], [-9, 0.86, 1.15, 1.5, 0, -0.1], [-3, 1.42, 1.65, 1.9], [4, 1.62, 1.8, 1.8], [9, 1.4, 1.55, 1.35, 0, 0.1], [11, 1.15, 1.2, 1.0, 0, 0.15]], { section: KNIFE, ends: ['body', 'dark'], paint: (z, s) => (Math.abs(s) > 3 && Math.abs(s) < 4 ? 'accent' : Math.abs(s) >= 4 ? 'patch' : 'body') });
  armour(k, H, [-12.6, 10.6], 8, [1.08, 1.94], { rise: 0.06, gap: 0.1, slant: 0.5, paint: (i) => (i % 3 === 1 ? 'patch' : 'body') });
  armour(k, H, [-11.6, -3.4], 3, [2.1, 2.92], { rise: 0.06, gap: 0.1, slant: 0.4 });
  armour(k, H, [2.6, 10.6], 3, [2.1, 2.92], { rise: 0.06, gap: 0.1, slant: 0.4 });
  armour(k, H, [-11.6, 10.6], 8, [4.08, 4.92], { rise: 0.06, gap: 0.1, slant: -0.4 });
  armour(k, H, [-12, 10.4], 6, [0.1, 0.9], { rise: 0.05, gap: 0.1, paint: (i) => (i % 2 ? 'body' : 'patch') });
  // The bridge deck: swept back to the outer hulls, open between its two arms.
  const deck = (keys, o) => k.wing(keys, { section: [[0, 0], [0.12, 0.8], [0.3, 1], [0.8, 1], [1, 0.3], [1, -0.3], [0.8, -1], [0.3, -1], [0.12, -0.7], [0, 0]], ...o });
  deck([[1.1, 0.1, -4.6, 0.4, 0.95], [3.6, -0.35, -0.9, 2.2, 0.72], [6.2, -0.75, 2.4, 4.6, 0.6]], { paint: (i, b) => (b < 0.14 ? 'patch' : 'body') });
  deck([[1.1, 0.1, 5.4, 9.4, 0.95], [3.6, -0.35, 7.2, 9.8, 0.72], [6.2, -0.75, 8.8, 10.8, 0.6]], { paint: (i, b) => (b < 0.14 ? 'patch' : 'body') });
  for (const [a, b] of [[[2.0, 0.1, 0.0], [5.8, -0.6, 9.3]], [[2.0, 0.1, 6.0], [5.8, -0.6, 3.6]]]) k.rod(a, b, 0.13, { seg: 6, paint: 'dark', both: true });
  k.detail(() => { for (const x of [2.2, 3.4, 4.6]) { k.box([0.7, 0.08, 1.3], [x, 0.5 - x * 0.19 + 0.12, -4.4 + x * 1.5 + 2.2], { paint: 'patch', both: true, rot: [0, 0, -0.18], cut: 0.03 }); } });
  // The outer hulls.
  const O = hull([[-3.2, 0.04, 0.1, 0.18, 6.5, -1.3], [-1.6, 0.24, 0.42, 0.55, 6.5, -1.1], [2.2, 0.56, 0.92, 1.15, 6.5, -0.85], [8.4, 0.62, 0.98, 1.15, 6.5, -0.8], [11.6, 0.46, 0.75, 0.8, 6.5, -0.7]], { section: KNIFE, both: true, ends: ['body', 'dark'], paint: (z, s) => (Math.abs(s) > 3 && Math.abs(s) < 4 ? 'accent' : Math.abs(s) >= 4 ? 'patch' : 'body') });
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const z = -0.8 + i * 2.4; k.plate(O, [z, z + 2.3], s > 0 ? [1.1, 1.94] : [-1.94, -1.1], { rise: 0.05, slant: 0.3 * s, both: true, paint: i % 2 ? 'patch' : 'body' }); k.plate(O, [z, z + 2.3], s > 0 ? [4.1, 4.9] : [-4.9, -4.1], { rise: 0.05, both: true }); }
  // Its house: two leaning tiers in one piece, a slit of glass round the brow, no mast and no rail anywhere.
  const lean = [[0, 1], [0.5, 1], [1, -0.6], [1, -1], [0, -1]];
  const P = hull([[-1.4, 0.3, 0.08, 0.3, 0, 1.75], [0.4, 0.98, 1.15, 0.3, 0, 1.8], [5.0, 0.98, 1.15, 0.3, 0, 1.8], [8.2, 0.5, 0.1, 0.3, 0, 1.7]], { section: lean, paint: 'body' });
  const Q = hull([[0.9, 0.24, 0.08, 0.3, 0, 3.0], [1.7, 0.6, 0.85, 0.3, 0, 3.0], [3.8, 0.56, 0.85, 0.3, 0, 3.0], [5.6, 0.26, 0.1, 0.3, 0, 2.9]], { section: lean, paint: 'body' });
  k.plate(P, [-0.1, 0.22], [0.1, 1.6], { rise: 0.03, both: true, paint: 'glass' });
  k.plate(P, [0.7, 2.7], [1.14, 1.8], { rise: 0.05, both: true, paint: 'patch' });
  k.plate(Q, [1.9, 3.6], [1.14, 1.8], { rise: 0.05, both: true, paint: 'patch' });
  windows(k, P, 1.0, 4.2, 1.82, { tall: 0.07, gap: 0.46, on: 0.3 });
  windows(k, H, -6, 8.4, 2.9, { tall: 0.05, gap: 0.7, on: 0.16, salt: 4 });
  // The spine gun: a slot in the prow with the muzzle at the back of it.
  for (const x of [0.3]) k.box([0.2, 0.7, 3.4], [x, -0.72, -13.4], { paint: 'patch', both: true, nose: [0.5, 0.3], tail: [1, 1] });
  k.rod([0, -0.72, -11.8], [0, -0.72, -15.1], 0.17, { r1: 0.13, seg: 10, paint: 'dark' });
  k.rod([0, -0.72, -15.1], [0, -0.72, -15.4], 0.2, { seg: 10, paint: 'metal' });
  // Its masts: two on the middle hull, one on each outer.
  const veils = [veil(k, tags, 0, [0, 1.42, -4.6], { tall: 1.7, long: 3 }), veil(k, tags, 1, [0, 1.72, 8.6], { tall: 1.7, long: 2.6 }), veil(k, tags, 2, [6.5, 0.05, 5.6], { lean: 0.22, tall: 1.5 }), veil(k, tags, 3, [-6.5, 0.05, 5.6], { lean: 0.22, tall: 1.5 })];
  const ports = [1, -1].map((s, i) => port(k, tags, PORTS + i, [s * 1.38, 0.42, 1.4 - 2.4], [-s * 0.34, 0.94, 0], s, { L: 4.6, H: 0.66 }));
  // Engines: two flat mouths in the middle hull, one in each outer: three lines of light behind it.
  k.box([1.9, 1.7, 0.8], [0, 0.1, 11.1], { paint: 'dark', both: false, tail: [0.94, 0.92] });
  for (const y of [0.52, -0.3]) k.bell([0, y, 12.3], 0.72, 0.3, { ring: 'slot', both: false });
  k.box([0.72, 1.2, 0.6], [6.5, -0.72, 11.7], { paint: 'dark', both: true });
  k.bell([6.5, -0.7, 12.7], 0.24, 0.52, { ring: 'slot', both: true });
  return { tags, veils, ports, trail: [[-6.5, -0.7, 12.8], [0, 0.1, 12.6], [6.5, -0.7, 12.8]] };
}
export const BANKS = { VEILS, PORTS };
