// The Hegemony's capital: an ironclad. Sloped armour hung on a dark frame, stepping up to a castle aft; a deep keel; a cleft
// across its back with the furnace down in it under claws. Its front is one of three (bows.js). In the ship kit's units.
import { curve, hash, mix, SIDES, soup, strap } from '../shapes.js';
import { bay, brick, clutter, fireNode, pipes, windows } from '../parts.js';
import { at, both } from '../places.js';
import { BOWS } from './bows.js';
import { bolts, dish, frames, lattice, mainBattery, pointGun, rail, slabs, terrace, tinyGun, trench } from './works.js';

const IRON = [[0, 1], [0.24, 1], [0.86, 0.12], [1, -0.02], [1, -0.62], [0.5, -1], [0, -1]]; // ridge, sloped roof, shoulder, upright flank, bilge, floor
const FORE = [[-22, 14.5, 8.3, 7.3], [-12, 14.8, 9.4, 7.4], [-8, 13.4, 9.8, 7.4], [-6.3, 12.2, 9.3, 7.4]];
const AFT = [[6.3, 12.2, 10.0, 7.4], [8, 13.4, 11.2, 7.4], [12, 14.8, 11.6, 7.4], [22, 14.8, 12.4, 7.4], [30, 13.6, 11.4, 7.0], [38, 11.6, 7.8, 6.0], [41, 11, 6.0, 5.4]];
export const BAYS = [-19.6, -12.4, 12.8, 20], MOUTH = 14.7, SILL = -2.4;
const inBay = (z, w = 2.01) => BAYS.some((b) => Math.abs(z - b) < w);
const CLAWS = [-4.8, -0.6, 4.2];

/** Its main batteries but the two on its front (bows.js): [name, at, up, unit, the way it rests]. */
const GUNS = [
  ['fore-2', [0, 11.3, -13.4], [0, 1, 0], 1.95, 0, 1.4],
  ['aft', [0, 10.5, 37.2], [0, 1, 0], 1.65, Math.PI, 1.7],
  ...SIDES.flatMap((s) => [[`shoulder-${s > 0 ? 'r' : 'l'}`, [s * 9.7, 7.7, 32.6], [0.34 * s, 1, 0], 1.3, -s * 1.25, 1.5], [`keel-${s > 0 ? 'r' : 'l'}`, [s * 8.6, -8.7, -8.2], [0.2 * s, -1, 0], 1.6, 0, 0.9]]),
];
/** The ship's main batteries with front `bow`: `{ name, at, up, u, rest, foot }`. */
export const batteries = (bow) => [...BOWS[bow].guns, ...GUNS].map(([name, pos, up, u, rest, foot]) => ({ name, at: pos, up, u, rest, foot }));
/** The places its functions need (gen/capitalplan.js), with front `bow`. */
export const partsOf = (bow) => [
  ...both([at('pdturret', BOWS[bow].point, [0.5, 1, 0]), at('pdturret', [8.8, 6.3, 26.6], [0.7, 1, 0]), at('pdturret', [11.2, 3.6, 0], [0, 1, 0]), at('pdturret', [10.6, -7.9, -20], [0.5, -1, 0]), at('pdturret', [11.0, -7.6, 20], [0.5, -1, 0]), at('pdturret', [8.6, -8.0, 0], [0, -1, 0])]),
  ...BAYS.flatMap((z) => SIDES.map((s) => at('bay', [s * (MOUTH - 3.2), SILL, z], [s, 0, 0]))),
  ...both([at('engine', [2.6, -2, 45], [0, 0, 1]), at('engine', [7.8, -2, 45], [0, 0, 1])]),
  ...both([at('terracegun', [12.6, 4.6, -15.8], [0, 1, 0]), at('terracegun', [12.6, 5.0, 16.4], [0, 1, 0])]),
  at('firenode', ...BOWS[bow].node), at('firenode', [0, -17.2, 2], [0, -1, 0]), at('firenode', [-6.6, 9.6, 21.5], [0, 1, 0]),
  at('coolant', [-6.2, 4.4, -4.6], [0, 1, 0]), at('coolant', [6.2, 4.4, 4.6], [0, 1, 0]), at('forge', [0, 3, 0], [0, 1, 0]),
];

/** The hull either side of the cleft: dark frame, and what hangs on it. */
function* hull(k, warm) {
  const paint = (z, s) => { const a = Math.abs(s); return a > 3 && a < 4 ? (inBay(z) ? null : 'patch') : a < 1 ? 'patch' : a > 5 ? 'patch' : 'dark'; };
  const cut = (e) => BAYS.filter((b) => b * e > 0).flatMap((b) => [b - 2, b + 2]);
  const F = k.hull(FORE, { section: IRON, cuts: cut(-1), ends: ['dark', 'dark'], paint }), A = k.hull(AFT, { section: IRON, cuts: cut(1), ends: ['dark', 'dark'], paint });
  yield;
  // The slopes: slabs in two courses, the upper lapping the lower, frames showing between.
  slabs(k, F, [-21.8, -7.6], 2, [1.07, 1.52], { rise: 0.62, lap: 0.1, salt: 1 });
  slabs(k, A, [7.6, 37], 5, [1.07, 1.5], { rise: 0.62, lap: 0.1, salt: 9 });
  slabs(k, F, [-21.8, -7.6], 2, [1.56, 1.96], { rise: 0.4, salt: 3, dress: false, paint: 'patch' }); slabs(k, A, [7.6, 40.4], 6, [1.54, 1.96], { rise: 0.4, salt: 21, slant: 0.1, paint: (i) => (i % 3 === 1 ? 'body' : 'patch') });
  for (const [h, zs] of [[F, [-14.7]], [A, [13.5, 19.4, 25.3, 31.1]]]) frames(k, h, zs, [1.02, 1.98], { wide: 0.7, rise: 0.3 });
  // The ridge: a walk between coamings, hatches along it.
  for (const [h, z0, z1, n] of [[F, -21.6, -7.4, 5], [A, 7.4, 16.4, 3]]) { slabs(k, h, [z0, z1], n, [0.12, 0.88], { rise: 0.16, gap: 0.2, salt: 40, lugs: false, dress: false, paint: (i) => (i % 2 ? 'body' : 'patch') }); }
  // The shoulder is a trench: pipes and works along it under the lip of the slope.
  for (const [h, z0, z1, salt] of [[F, -21.6, -6.8, 5], [A, 6.8, 40, 8]]) { trench(k, h, [z0, z1], 2.5, { salt, big: 0.5 }); pipes(k, h, z0, z1, [2.78], { r: 0.17, off: 0.12, every: 3.1 }); }
  // The upright flank between the bays, and the bilge armour hung below them.
  for (const [h, a, b, n, salt] of [[F, -17.4, -14.6, 1, 2], [F, -10.2, -6.6, 1, 3], [A, 6.6, 10.6, 1, 4], [A, 15.0, 17.8, 1, 5], [A, 22.4, 26.6, 1, 6]]) slabs(k, h, [a, b], n, [3.08, 3.94], { rise: 0.34, gap: 0.24, salt, dress: n > 1 });
  slabs(k, F, [-21.8, -6.8], 3, [4.06, 4.9], { rise: 0.46, salt: 12, paint: 'patch' }); slabs(k, A, [6.8, 40], 6, [4.06, 4.9], { rise: 0.46, salt: 15, paint: 'patch' });
  for (const [h, zs] of [[F, [-16.8, -11.8]], [A, [12.4, 17.9, 23.4, 29, 34.5]]]) frames(k, h, zs, [3.98, 5.9], { wide: 0.6, rise: 0.3 });
  for (const [h, a, b] of [[F, -21, -7], [A, 7, 38]]) { trench(k, h, [a, b], 5.5, { salt: 30, big: 0.7, lights: 0, every: 1.5 }); pipes(k, h, a, b, [5.3], { r: 0.26, off: 0.2 }); }
  yield;
  // The great ribs at the cleft's two lips, and one abaft the bays; the only bands of orange on the hull.
  for (const [h, z, w] of [[F, -7.1, 1.0], [A, 7.1, 1.0], [A, 24.2, 0.8]]) { k.plate(h, [z - w / 2, z + w / 2], [0.92, 4.0], { rise: 0.95, both: true, paint: 'body' }); bolts(k, h, [z, 1.1], [z, 1.95], 7, 0.98, { size: 0.3 }); }
  k.plate(A, [24.0, 24.4], [1.04, 1.96], { rise: 1.03, both: true, paint: 'accent' });
  for (const s of SIDES) for (const [i, z] of BAYS.entries()) bay(k, s, { x: MOUTH + 0.05, y: SILL, z, h: 3.6 }, { heavy: true, frame: warm ? 'accent' : 'patch', door: i === 0 || i === 3 ? 0.5 : 0.12, salt: i });
  yield;
  return { F, A };
}

/** What gives it its beam: an armoured shelf over the bays with a deck along it, tubs of small guns at its edge, and quarters flared out round the engines. */
function shelves(k) {
  const S = [[0, 1], [0.55, 1], [1, 0.2], [1, -0.6], [0.8, -1], [0, -1]], own = { section: S, both: true, ends: ['patch', 'patch'], paint: (z, s) => (s > 0 && s < 1 ? 'patch' : 'dark') };
  for (const [keys, n, salt] of [[[[-25.2, 1.6, 0.4, 0.6, 14.0, 1.2], [-22.6, 3.7, 0.9, 1.0, 15.0, 1.3], [-9.2, 3.7, 0.9, 1.0, 15.0, 1.3], [-7.8, 2.8, 0.7, 0.9, 14.0, 1.3]], 4, 3], [[[7.8, 2.8, 0.7, 0.9, 14.0, 1.4], [9.2, 3.7, 0.9, 1.0, 15.0, 1.4], [23.4, 3.7, 0.9, 1.0, 15.0, 1.4], [25.2, 3.0, 0.9, 1.0, 14.8, 1.4]], 4, 8]]) {
    const H = k.hull(keys, own), z0 = keys[1][0], z1 = keys[2][0];
    slabs(k, H, [z0, z1], n, [2.08, 2.94], { rise: 0.24, salt, twin: true, lugs: false }); slabs(k, H, [z0, z1], n, [1.1, 1.92], { rise: 0.18, salt: salt + 1, twin: true, dress: false, lugs: false });
    for (const s of SIDES) {
      for (let i = 0; i < 3; i++) { const z = mix(z0 + 1.2, z1 - 1.2, i / 2); tinyGun(k, [s * 18.0, 2.1, z], [0, 1, 0], -s * (1.2 + 0.3 * i)); k.box([1.6, 0.8, 1.7], [s * 18.0, 1.35, z], { paint: 'patch', both: false, cut: 0.2 }); }
      rail(k, [[s * 16.9, 2.25, z0 + 0.4], [s * 16.9, 2.25, z1 - 0.4]], { every: 1.35 });
      for (let i = 0; i < 9; i++) brick(k, [0.1, 0.14, 0.5], [s * 18.78, 1.05, mix(z0 + 0.8, z1 - 0.8, (i + 0.5) / 9)], hash(i, salt) < 0.4 ? 'vein' : 'soot'); // ports in its edge
      for (let i = 0; i < 4; i++) k.box([3.2, 0.5, 0.4], [s * 15.6, 0.2, mix(z0 + 0.3, z1 - 0.3, i / 3)], { paint: 'dark', both: false, cut: 0.1 }); // brackets under it
    }
  }
  const Q = k.hull([[24.8, 1.6, 2.4, 2.8, 14.2, -1.8], [27.6, 4.2, 3.4, 3.6, 14.4, -1.8], [38.0, 4.6, 3.3, 3.4, 14.4, -1.8], [43.0, 3.6, 2.6, 2.8, 14.0, -1.8]], { section: [[0, 1], [0.6, 1], [1, 0.4], [1, -0.5], [0.6, -1], [0, -1]], both: true, ends: ['body', 'patch'], paint: (z, s) => (Math.abs(s) > 4 ? 'patch' : 'dark') });
  slabs(k, Q, [27.8, 42.6], 4, [2.07, 2.94], { rise: 0.36, salt: 4, twin: true }); slabs(k, Q, [27.8, 42.6], 4, [1.08, 1.92], { rise: 0.32, salt: 6, twin: true, lugs: false }); slabs(k, Q, [27.8, 42.6], 3, [3.08, 3.92], { rise: 0.28, salt: 7, twin: true, dress: false, lugs: false }); slabs(k, Q, [25.2, 27.4], 1, [1.08, 3.9], { rise: 0.3, salt: 9, twin: true, dress: false, lugs: false });
  slabs(k, Q, [27.8, 42.6], 6, [0.1, 0.9], { rise: 0.12, salt: 8, twin: true, dress: false, lugs: false });
  for (const s of SIDES) { // the quarters' after faces: a plate, a barred vent, a lamp
    k.box([3.0, 3.6, 0.5], [s * 15.4, -1.9, 43.1], { paint: 'body', both: false, cut: 0.25 }); k.box([1.7, 1.9, 0.3], [s * 12.6, -1.8, 43.1], { paint: 'soot', both: false, cut: 0.1 }); for (let i = 0; i < 4; i++) k.box([1.6, 0.16, 0.4], [s * 12.6, -2.5 + i * 0.46, 43.2], { paint: 'body', both: false, cut: 0 });
    brick(k, [0.3, 0.3, 0.3], [s * 17.2, 0.2, 43.05], 'lamp');
  }
  for (const s of SIDES) { for (const z of [30, 36.4]) tinyGun(k, [s * 16.4, 1.85, z], [0, 1, 0], -s * 1.6); rail(k, [[s * 17.2, 1.5, 28.2], [s * 17.2, 1.5, 38]], { every: 1.6 }); }
}

/** The cleft: its floor and walls, the furnace in its cradle, its claws, the two coolant stacks. */
function cleft(k) {
  const M = k.hull([[-6.4, 10.4, 2.0, 7.4], [6.4, 10.4, 2.0, 7.4]], { section: 'block', paint: (z, s) => (Math.abs(s) < 1 ? 'soot' : 'patch') }), q = soup();
  slabs(k, M, [-6.2, 6.2], 3, [2.1, 2.9], { rise: 0.3, salt: 4, dress: false });
  for (const e of [-1, 1]) for (const s of SIDES) for (let i = 0; i < 4; i++) { // the walls: louvres, the fire behind them
    const y = 2.7 + i * 1.2, w = 5.2 - i * 0.7;
    q.facing([0, 0, -e], [s * 1.4, y, e * 6.28], [s * w, y, e * 6.28], [s * w, y + 0.5, e * 6.28], [s * 1.4, y + 0.5, e * 6.28], 'heat');
    k.box([w - 1.2, 0.3, 0.5], [s * (w + 1.4) / 2, y + 0.72, e * 6.14], { paint: 'dark', both: false, rot: [e * 0.5, 0, 0], cut: 0 });
  }
  q.into(k);
  for (const s of SIDES) {
    for (const z of CLAWS) {
      const c = curve([[11.4, -5.2], [11.9, 1.2], [10.3, 6.4], [6.7, 10.4]].map(([x, y]) => [s * x, y, z])), b = strap((t) => { const p = c(t), n = c(Math.min(1, t + 0.01)), a = c(Math.max(0, t - 0.01)); return { p, face: [s * (n[1] - a[1]), -(n[0] - a[0]) * s, 0], wide: 1.75 * mix(1.1, 0.55, t), thick: mix(1.7, 0.75, t) }; });
      b.draw(k, { n: 10, paint: () => 'dark' });
      for (const [t0, t1] of [[0.04, 0.27], [0.3, 0.52], [0.55, 0.74], [0.77, 0.9]]) b.draw(k, { t0, t1, n: 2, across: [-0.72, 0.72], proud: 0.2, paint: () => 'body' }); // plated joint by joint
      for (const t of [0.285, 0.535, 0.755]) { const p = c(t); k.rod([p[0], p[1], z - 1.05 * mix(1, 0.6, t)], [p[0], p[1], z + 1.05 * mix(1, 0.6, t)], 0.42 * mix(1.1, 0.7, t), { seg: 8, paint: 'metal' }); }
      k.rod([s * 9.4, 0.6, z], [s * 10.9, 4.6, z], 0.34, { seg: 8, paint: 'metal' }); k.rod([s * 9.2, 0.1, z], [s * 10.1, 2.5, z], 0.52, { seg: 8, paint: 'dark' }); // the ram that works it
    }
    k.rod([s * 10.9, 3.2, -6.4], [s * 10.9, 3.2, 6.4], 0.36, { seg: 8, paint: 'metal' }); k.rod([s * 9.0, 1.9, -6.2], [s * 9.0, 1.9, 6.2], 0.5, { seg: 8, paint: 'dark' });
    for (const z of [-3.1, 3.0]) k.box([3.2, 1.0, 1.3], [s * 5.0, 1.55, z], { paint: 'patch', both: false, cut: 0.2 }); // its feeds
  }
  const y = 3, r = 2.15;
  k.drum([0, 0], [[1.0, r * 1.6, r * 1.6, 'dark'], [y - 0.9, r * 1.34, r * 1.34, 'dark'], [y - 0.7, r * 1.06, r * 1.06, 'heat'], [y - 0.35, r * 1.06, r * 1.06, 'heat'], [y - 0.3, r * 1.3, r * 1.3, 'patch'], [y + 0.5, r * 1.26, r * 1.26, 'dark'], [y + 0.75, r * 1.1, r * 1.1, 'dark'], [y + 0.4, r * 0.92, r * 0.92, 'heat'], [y - 0.1, r * 0.8, r * 0.8, 'heat'], [y - 0.1, 0.02, 0.02, 'heat']], { stand: [0, 0], seg: 18, both: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39, c = Math.cos(a), s = Math.sin(a); k.rod([c * r * 1.36, 1.8, s * r * 1.36], [c * r * 1.3, y + 0.55, s * r * 1.3], 0.24, { seg: 5, paint: i % 2 ? 'dark' : 'body' }); }
}
function coolant(k, [x, y, z]) {
  k.drum([x, 0], [[-3.0, 0.94, 0.94, 'dark'], [-1.1, 0.94, 0.94, 'patch'], [-0.95, 0.7, 0.7, 'metal'], [0.8, 0.7, 0.7, 'metal'], [0.9, 0.94, 0.94, 'body'], [1.2, 0.9, 0.9, 'dark'], [1.4, 0.6, 0.6, 'lamp'], [1.45, 0.02, 0.02, 'lamp']].map(([h, ...r]) => [y + h, ...r]), { stand: [0, z], seg: 12, both: false });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.rod([x + Math.cos(a) * 0.84, y - 1.1, z + Math.sin(a) * 0.84], [x + Math.cos(a) * 0.84, y + 1.0, z + Math.sin(a) * 0.84], 0.11, { seg: 4, paint: 'dark' }); }
}

/** The castle: three raked tiers buttressed at their corners, a bridge under a brow, its director and mast. */
function castle(k, warm) {
  const S = [[0, 1], [0.5, 1], [0.8, 0.3], [1, -1], [0, -1]], own = { section: S, ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'dark') };
  const A = k.hull([[15.6, 3.4, 0.6, 1.4, 0, 11.4], [19.4, 6.0, 4.6, 1.6, 0, 11.4], [31.6, 6.2, 4.8, 1.6, 0, 11.4], [35.0, 4.6, 2.2, 1.6, 0, 11.0]], own);
  const B = k.hull([[19.2, 2.2, 0.5, 0.6, 0, 16.0], [21.8, 4.1, 3.4, 0.6, 0, 16.0], [30.0, 4.2, 3.6, 0.6, 0, 16.0], [32.4, 3.0, 1.6, 0.6, 0, 15.8]], own);
  const C = k.hull([[21.6, 1.8, 0.4, 0.5, 0, 19.4], [23.0, 2.9, 1.6, 0.5, 0, 19.4], [28.4, 2.9, 1.8, 0.5, 0, 19.4], [30.0, 2.0, 0.9, 0.5, 0, 19.4]], own);
  slabs(k, A, [19.6, 31.4], 3, [2.12, 2.94], { rise: 0.36, salt: 3 }); slabs(k, A, [19.6, 31.4], 3, [1.1, 1.9], { rise: 0.3, salt: 7, dress: false }); slabs(k, A, [16.2, 19.2], 1, [1.1, 2.94], { rise: 0.32, salt: 5, dress: false }); slabs(k, A, [31.8, 34.8], 1, [1.1, 2.94], { rise: 0.32, salt: 6, dress: false });
  slabs(k, B, [21.9, 29.9], 2, [2.12, 2.94], { rise: 0.3, salt: 4 }); slabs(k, B, [21.9, 29.9], 2, [1.1, 1.9], { rise: 0.26, salt: 8, dress: false }); slabs(k, B, [19.7, 21.7], 1, [1.1, 2.94], { rise: 0.26, salt: 5, dress: false, lugs: false });
  slabs(k, C, [23.1, 28.3], 2, [2.12, 2.94], { rise: 0.22, salt: 14, dress: false, lugs: false });
  for (const z of [23.4, 27.5]) { k.plate(A, [z - 0.4, z + 0.4], [1.0, 2.98], { rise: 0.8, both: true, paint: 'body' }); } // buttresses
  k.plate(B, [25.6, 26.3], [1.0, 2.98], { rise: 0.6, both: true, paint: 'body' });
  if (warm) for (const [a, b] of [[19.8, 21.6], [22.0, 25.5], [26.4, 29.8]]) k.plate(B, [a, b], [2.03, 2.4], { rise: 0.56, both: true, paint: 'accent' }); // a band of orange round its second deck
  windows(k, B, 22.4, 29.6, 2.99, { on: 0.45, salt: 8, tall: 0.05 }); windows(k, A, 20, 31, 2.99, { on: 0.24, salt: 5, tall: 0.035 });
  // The bridge: dark glass in a slit from wing to wing, a heavy brow over it.
  k.box([8.6, 0.5, 3.4], [0, 20.75, 24.0], { paint: 'body', both: false, nose: [0.72, 1], cut: 0.12 });
  k.box([7.6, 0.8, 2.8], [0, 21.35, 24.1], { paint: 'soot', both: false, nose: [0.72, 1], cut: 0.06 });
  k.box([5.0, 0.2, 0.1], [0, 21.42, 22.64], { paint: 'vein', both: false, cut: 0 });
  k.box([9.0, 0.6, 4.2], [0, 22.0, 24.3], { paint: 'body', both: false, nose: [0.7, 0.5], cut: 0.16 }); k.box([6.0, 0.14, 0.5], [0, 22.34, 23.4], { paint: 'accent', both: false, cut: 0 });
  for (const s of SIDES) { k.box([0.9, 1.3, 2.0], [s * 4.5, 20.2, 24.8], { paint: 'patch', both: false, cut: 0.15 }); k.rod([s * 4.4, 20.4, 25.4], [s * 2.6, 17.6, 25.4], 0.18, { seg: 6, paint: 'metal' }); }
  // Its director on a drum, long arms out both ways; the mast; two dishes; the vents behind.
  k.drum([0, 0], [[21.9, 1.5, 1.5, 'dark'], [23.0, 1.4, 1.4, 'body'], [23.1, 1.2, 1.2, 'dark'], [23.5, 1.2, 1.2, 'dark'], [23.5, 0.02, 0.02, 'dark']], { stand: [0, 25.6], seg: 12, both: false });
  k.box([7.2, 0.6, 0.8], [0, 23.7, 25.4], { paint: 'body', both: false, nose: [1, 0.7], cut: 0.12 }); k.box([0.6, 0.9, 1.1], [3.6, 23.7, 25.3], { paint: 'dark', cut: 0.12 });
  lattice(k, [0, 22.0, 27.6], 8.6, { r: 0.24 });
  dish(k, [2.3, 19.8, 30.2], 1.0, { yaw: -0.7 + Math.PI, pitch: 0.5 }); dish(k, [-2.6, 14.0, 34.0], 0.8, { yaw: Math.PI + 0.5, pitch: 0.4 });
  for (const s of SIDES) { k.rod([s * 1.5, 19, 30.4], [s * 1.6, 21.4, 31.0], 0.5, { r1: 0.42, seg: 8, paint: 'dark' }); k.rod([s * 1.6, 21.39, 31.0], [s * 1.6, 21.41, 31.0], 0.36, { seg: 8, paint: 'soot' }); }
  clutter(k, (a, b) => [3 * a, 19.55, mix(29.3, 30.2, b)], 4, 33, { tall: 0.4 });
}
/** A raked stack: armoured to half its height, bound with bands, a grille in its mouth, its steam pipe behind. */
function stack(k, [x, y, z], h, r, back = 0.4) {
  k.turned(([a, b, c]) => [x + a, y + b, z + c + b * back], () => {
    k.drum([0, 0], [[-1.6, r * 1.6, r * 1.8, 'patch'], [h * 0.12, r * 1.5, r * 1.7, 'body'], [h * 0.42, r * 1.24, r * 1.42, 'body'], [h * 0.44, r, r * 1.15, 'dark'], [h * 0.78, r * 0.96, r * 1.1, 'dark'], [h * 0.79, r * 1.1, r * 1.26, 'accent'], [h * 0.85, r * 1.1, r * 1.26, 'body'], [h, r * 1.16, r * 1.32, 'dark'], [h, r * 0.86, r, 'soot'], [h - 0.7, r * 0.8, r * 0.94, 'soot'], [h - 0.7, 0.02, 0.02, 'heat']], { stand: [0, 0], ring: 'square', both: false });
    for (const d of [-0.5, 0, 0.5]) brick(k, [r * 1.7, 0.14, 0.16], [0, h - 0.12, d * r * 1.3], 'dark');
    k.rod([0, 0, r * 1.75], [0, h * 0.94, r * 1.45], 0.24, { seg: 6, paint: 'metal' });
    for (const s of SIDES) for (const t of [0.52, 0.66]) brick(k, [0.12, 0.2, r * 1.9], [s * r * 1.0, h * t, 0], 'metal');
  });
}

/** The keel: a deep blade of a hull hung under it, ribbed, its flanks slabs on a frame, from station `z0` of the bow. */
function keel(k, z0 = -29) {
  const K = k.hull([[z0, 0.5, 1, 1.0, 0, -6], [z0 + 9, 2.2, 1, 5.4, 0, -6], [-6, 3.4, 1, 9.4, 0, -6], [10, 3.6, 1, 10.4, 0, -6], [22, 3.0, 1, 8.8, 0, -6], [34, 1.7, 1, 3.4, 0, -6], [40, 0.9, 1, 0.8, 0, -6]], { section: [[0, 1], [1, 1], [1, -0.2], [0.46, -1], [0, -1]], ends: ['body', 'dark'], paint: (z, s) => (Math.abs(s) > 3 ? 'patch' : 'dark') });
  slabs(k, K, [z0 + 9, 33], 6, [2.08, 2.88], { rise: 0.36, salt: 3, lap: 0.08 }); slabs(k, K, [z0 + 8, 34], 7, [1.42, 1.94], { rise: 0.24, salt: 5, dress: false, lugs: false });
  frames(k, K, [-14, -2.4, 7, 16, 26].filter((z) => z > z0 + 6), [1.2, 3.9], { wide: 0.7, rise: 0.62, paint: 'body' });
  pipes(k, K, z0 + 10, 30, [1.24], { r: 0.26 });
  k.box([1.5, 1.2, 30], [0, -16.2, 6.4], { paint: 'dark', both: false, nose: [0.6, 0.6], tail: [0.6, 0.6], cut: 0.25 }); // its shoe
}

/** The engines: four square nacelles in an armoured block, dark between, their bells, the furnace's draught above them. */
function stern(k) {
  k.box([22.4, 7.2, 5.4], [0, -2.0, 40.0], { paint: 'dark', both: false, cut: 0.9, tail: [0.96, 0.94] });
  for (const x of [-7.8, -2.6, 2.6, 7.8]) {
    const r = 1.95, N = k.hull([[36.6, r * 1.14, r * 1.3, r * 1.3, x, -2], [38.6, r * 1.26, r * 1.62, r * 1.62, x, -2], [42.7, r * 1.24, r * 1.5, r * 1.5, x, -2], [43.4, r * 1.1, r * 1.24, r * 1.24, x, -2]], { section: 'block', ends: ['dark', 'dark'], paint: 'patch' });
    for (const s of [[0.1, 0.9], [2.1, 2.9], [4.1, 4.9]]) { k.plate(N, [38.8, 42.5], s, { rise: 0.2, both: true, paint: 'body' }); k.plate(N, [39.6, 41.6], [s[0] + 0.25, s[1] - 0.25], { rise: 0.32, both: true, paint: s[0] < 1 ? 'dark' : 'patch' }); }
    k.plate(N, [42.75, 43.1], [-4.9, 4.9], { rise: 0.14, paint: 'accent' });
    k.bell([x, -2, 45], r, r, { ring: 'square', both: false, still: true });
  }
  for (let i = 0; i < 4; i++) { const y = 2.0 + i * 0.95, w = 7.2 - i * 0.8; k.box([w * 2, 0.4, 1.0], [0, y + 0.3, 41.2], { paint: 'body', both: false, rot: [0.45, 0, 0], cut: 0.06 }); for (const s of SIDES) brick(k, [w * 0.62, 0.3, 0.1], [s * w * 0.48, y - 0.2, 41.12], 'heat'); }
  for (const x of [0.6, 4.2]) k.box([0.6, 4.2, 1.3], [x, 3.6, 41.3], { paint: 'dark', cut: 0.1 });
}

/** The whole ship with front `bow`, a section at a time. */
export function* axe(k, bow, warm = false) {
  const { F } = yield* hull(k, warm);
  shelves(k);
  yield;
  cleft(k);
  yield;
  castle(k, warm);
  for (const x of [-4.9, 4.9]) stack(k, [x, 11.0, 11.0], 7.4, 1.3, 0.42);
  yield;
  keel(k, BOWS[bow].keel);
  stern(k);
  yield;
  yield* BOWS[bow].draw(k);
  clutter(k, (a, b) => [mix(1.4, 2.8, a), 11.75, mix(8.4, 15, b)], 8, 61, { tall: 0.5 });
  k.drum([0, 0], [[8.4, 4.0, 4.0, 'dark'], [9.9, 3.8, 3.8, 'patch'], [10.1, 3.5, 3.5, 'dark'], [10.1, 0.1, 0.1, 'dark']], { stand: [0, -13.4], ring: 'square', both: false }); // the step the second battery stands on, over the first
  for (const g of batteries(bow)) { mainBattery(k, 'hegemony', g); yield; }
  for (const p of partsOf(bow)) {
    const s = Math.sign(p.pos[0]), [x, y, z] = p.pos;
    if (p.kind === 'pdturret') pointGun(k, 'hegemony', p.pos, p.normal, 0.84, -s * 0.5);
    if (p.kind === 'coolant') coolant(k, p.pos);
    if (p.kind === 'firenode') fireNode(k, p.pos, p.normal, { heavy: true });
    if (p.kind === 'terracegun') { // in a wedge of a casemate let into the slope
      const C = k.hull([[z - 6.2, 0.8, 0.4, 3.2, x - s * 1.9, y - 1.9], [z - 2.7, 2.7, 0.1, 4.4, x - s * 0.5, y - 0.1], [z + 2.7, 2.7, 0.1, 4.4, x - s * 0.5, y - 0.1], [z + 5.4, 1.1, 0.4, 3.2, x - s * 1.8, y - 1.7]], { section: [[0, 1], [0.8, 1], [1, -0.02], [1.06, -1], [0, -1]], paint: (q, t) => (Math.abs(t) < 1 ? 'patch' : 'dark'), ends: ['body', 'body'] });
      for (const [a, b] of [[z - 2.6, z - 0.1], [z + 0.1, z + 2.6]]) k.plate(C, [a, b], s > 0 ? [2.1, 2.9] : [-2.9, -2.1], { rise: 0.32, paint: 'body' });
      for (const [a, b] of [[z - 6, z - 2.9], [z + 2.9, z + 5.2]]) for (const e of [1, -1]) k.plate(C, [a, b], e > 0 ? [1.1, 2.9] : [-2.9, -1.1], { rise: 0.26, paint: 'body' });
      terrace(k, 'hegemony', p.pos, p.normal, 1.7, -s * 0.9);
    }
  }
}
