// C. High deck: a long gun deck carried clear above the hull on three raked gates, one to a section, a tall raked sail of a
// bridge at its after end and a shallow keel under the hull. Shield emitters stand on the gates' legs. The deck is in three
// lengths, each on its own gate: a gate tears loose with its length of deck.
import { clutter } from '../parts.js';
import { at, both } from '../places.js';
import { dish, lattice, rail, tinyGun } from '../final/works.js';
import { SIDES, mix } from '../shapes.js';
import { beam, body, bow, lerp, ports } from './armour.js';
import { BAYS, MOUTH, engine, hull, stand, stern } from './ship.js';

const TOP = 15.6, FLOOR = 12.7, RAKE = 0.62; // everything on the deck leans back alike
const lean = (y) => (y - 14) * RAKE;
const LENGTHS = [[[-25.5, 2.6], [-20, 5.0], [-9.4, 5.7]], [[-8.6, 5.7], [-2, 6.6], [6, 6.6], [12.6, 5.9]], [[13.4, 5.9], [22, 6.2], [38.5, 4.6]]];
/** Each gate's leg: from the hull's back up to the deck. `[y, inner x, outer x, forward z, after z]`. */
const LEGS = [-24.5, -5.5, 15.5].map((z) => [[3.4, 4.3, 6.9, z, z + 10.5], [6.4, 3.9, 6.0, z + 3.0 * RAKE + 0.6, z + 9.6 + 2 * RAKE], [10.6, 3.7, 5.6, z + 7.2 * RAKE + 0.6, z + 7.6 + 7.2 * RAKE], [FLOOR + 0.3, 3.7, 6.2, z + 9.6 * RAKE - 1.4, z + 9.6 + 9.6 * RAKE]]);
const SPONSON = 9.4;

const GUNS = [['bow', [0, 4.7, -31.2], [0, 1, 0], 2.0, 0, 1.0], ['fore', [0, TOP + 0.35, -15.4], [0, 1, 0], 2.1, 0, 0.9], ...SIDES.map((s) => [`waist-${s > 0 ? 'r' : 'l'}`, [s * SPONSON, TOP - 0.2, 2.6], [0, 1, 0], 1.95, 0, 0.9]), ['aft', [0, TOP + 0.35, 35.6], [0, 1, 0], 1.75, Math.PI, 0.9], ['keel', [0, -14.9, 6], [0, -1, 0], 2.05, 0, 0.8]];
export const batteries = GUNS.map(([name, pos, up, u, rest, foot]) => ({ name, at: pos, up, u, rest, foot }));
const eye = (l) => { const [a, b] = [l[1], l[2]]; return at('emitter', [(a[2] + b[2]) / 2 + 0.1, 8.6, (a[3] + a[4] + b[3] + b[4]) / 4], [1, 0.05, 0]); };
export const parts = [
  ...both([[5.4, 4.0, -26.6, 1], [4.0, TOP, -21.4, 1], [5.6, TOP, 9.8, 1], [5.6, 4.0, 8.6, 1], [5.0, TOP, 30.4, 1], [5.2, 4.4, 29.8, 1], [4.6, -7.2, -18, -1], [4.6, -7.4, 1.5, -1], [4.6, -6.6, 24, -1]].map(([x, y, z, d]) => at('pdturret', [x, y + d * 0.1, z], [0, d, 0]))),
  ...BAYS.flatMap((z) => SIDES.map((s) => at('bay', [s * (MOUTH - 3.2), 0, z], [s, 0, 0]))),
  ...[-6.2, 0, 6.2].map((x) => at('engine', [x, 0, 45], [0, 0, 1])),
  ...both(LEGS.map(eye)),
  at('firenode', [0, 3.7, -37.6], [0, 1, 0]), at('firenode', [0, -7.6, -14], [0, -1, 0]), at('firenode', [0, TOP + 0.1, -5.6], [0, 1, 0]),
];

/** A tall raked body through `rows` ([y, forward z, after z, half thickness]), narrow at both edges. */
const TALL = ([y, a, b, w]) => [[0, y, a], [w, y, a + w * 1.6], [w, y, b - w * 1.1], [w * 0.4, y, b], [0, y, b]];
const upright = (k, rows, o = {}) => body(k, rows.map(TALL), { both: true, ends: [null, {}], ...o, on: (i, j) => (j > 2 ? (j === 3 ? { dress: 0, paint: 'patch' } : null) : { along: [0, 0, 1], ...(j === 0 ? { along: [0, 1, 0], dress: 0, paint: 'patch' } : {}), ...o.on?.(i, j) }) });

function gate(k, l, i) {
  body(k, l.map(([y, a, b, z0, z1]) => [[a, y, z0 + 0.5], [mix(a, b, 0.5), y, z0], [b, y, z0 + 0.9], [b, y, z1 - 0.7], [mix(a, b, 0.5), y, z1], [a, y, z1 - 0.5]]), { both: true, salt: 30 + 9 * i, ends: [null, null], size: [3.4, 2.0], on: (r, j) => ({ along: [0, 0, 1], dress: j === 2 ? 0.2 : 0, paint: j === 2 ? 'body' : 'patch', ...(r === 2 && j === 2 ? { paint: 'accent', dress: 0 } : {}) }) });
  // Knees under the deck, and the pipes that run up the after side of each leg.
  for (const s of SIDES) for (const x of [4.3, 5.2]) k.rod([s * x, 4.2, l[0][4] + 0.2], [s * (x - 0.4), FLOOR, l[3][4] + 0.1], 0.2, { seg: 5, paint: 'metal' });
  for (const e of [3, 4]) { const d = e === 3 ? -1 : 1; beam(k, [4.7, 9.4, lerp(l[1], l[2], 0.7)[e]], [4.7, FLOOR + 0.1, l[3][e] + d * 3.2], [1, 0, 0], 0.6, 0.7, 'patch', { both: true }); }
}
function deck(k, keys, i) {
  const ring = ([z, w]) => [[0, TOP], [w, TOP], [w + 0.9, TOP - 0.7], [w + 0.9, TOP - 1.5], [w * 0.82, FLOOR], [0, FLOOR]].map(([x, y]) => [x, y, z + lean(y)]);
  body(k, keys.map(ring), { both: true, salt: 60 + 7 * i, ends: [{ dress: 0, paint: 'patch' }, { dress: 0, paint: 'patch' }], on: (a, j) => (j === 5 ? null : j === 2 ? { paint: 'accent', dress: 0, size: [6, 0.8] } : j === 1 ? { dress: 0, paint: 'patch' } : {}) });
  const [a, b] = [keys[0], keys.at(-1)], y = TOP - 1.95;
  ports(k, [a[1] * 0.95 + 0.6, y, a[0] + 2], [b[1] * 0.95 + 0.6, y, b[0] - 1.5], [1, -0.55, 0], { salt: 3 + i, on: 0.45, off: 0.34 });
  for (const s of SIDES) for (let n = 0; n < keys.length - 1; n++) rail(k, [keys[n], keys[n + 1]].map(([z, w]) => [s * (w - 0.2), TOP + 0.15, z + 1.2]), { every: 1.9 });
}
function sail(k) {
  upright(k, [[TOP - 0.2, 11.2, 31.6, 3.4], [18.4, 13.2, 31.8, 3.2]], { salt: 80 });
  upright(k, [[18.2, 14.4, 31.0, 2.7], [25.4, 19.6, 32.6, 2.2]], { salt: 83, on: (i, j) => (j === 1 ? { dress: 0.5 } : {}) });
  upright(k, [[27.4, 21.6, 33.2, 2.0], [33.4, 25.6, 34.4, 1.5]], { salt: 86 });
  // The bridge: glass from wing to wing between two brims, its wings held out on struts.
  upright(k, [[25.2, 17.8, 32.0, 4.8], [25.9, 17.4, 32.4, 5.4]], { salt: 87, on: () => ({ dress: 0 }) });
  body(k, [[25.8, 18.4, 31.6, 4.4], [26.9, 18.9, 31.8, 4.6]].map(TALL), { both: true, ends: [null, null], on: (i, j) => (j === 4 ? null : { plates: false, ground: 'soot' }) });
  upright(k, [[26.8, 17.8, 32.6, 5.6], [27.6, 18.9, 32.4, 4.8]], { salt: 88, on: () => ({ dress: 0 }) });
  for (const s of SIDES) { k.box([1.6, 0.14, 0.1], [s * 1.9, 26.4, 20.0], { paint: 'vein', both: false, cut: 0, rot: null }); k.rod([s * 2.2, 22.4, 25], [s * 4.8, 25.3, 26], 0.26, { seg: 6, paint: 'metal' }); }
  beam(k, [0, 30.6, 24.2], [0, 32.6, 25.4], [0, 0, -1], 2.3, 0.3, 'accent');
  ports(k, [3.2, 17.4, 16.6], [3.2, 17.4, 28.6], [1, 0, 0], { salt: 2, off: 0.42 }); ports(k, [2.6, 21.0, 20], [2.6, 21.0, 29], [1, 0.05, 0], { salt: 5, off: 0.3 }); ports(k, [1.95, 29.6, 26.4], [1.95, 29.6, 31.6], [1, 0, 0], { salt: 8, off: 0.24 });
  lattice(k, [0, 33.4, 30], 6.6, { rake: 0.3, r: 0.18 });
  dish(k, [0, 33.4, 27.4], 0.8, { yaw: 0, pitch: 0.4 }); dish(k, [0, 18.4, 32.4], 1.0, { yaw: Math.PI, pitch: 0.4 });
  for (const s of SIDES) tinyGun(k, [s * 2.4, 18.6, 15.6], [0, 1, 0], -s * 0.5);
}
function keel(k) {
  body(k, [[-6.4, -15, 29, 3.4], [-10, -10, 27.6, 2.9], [-13.4, -3, 25, 2.2]].map(TALL), { both: true, salt: 100, ends: [null, {}], on: (i, j) => (j === 4 ? null : j === 0 || j === 3 ? { paint: 'patch', dress: 0, along: [0, 1, 0] } : {}) });
  body(k, [[-13.2, -1.6, 17, 3.6], [-14.6, 0.4, 14, 4.2]].map(TALL), { both: true, salt: 104, ends: [null, {}], on: (i, j) => (j === 4 ? null : { paint: 'patch', dress: 0 }) });
}

export function* gundeck(k) {
  yield* hull(k);
  bow(k, [[-43.2, 0.7, 2.9, 7.0, 0.26, -0.2], [-36, 3.7, 3.7, 7.2, 0.2, -0.1], [-26, 6.4, 4.4, 7.2, 0.08, 0], [-18, 6.7, 4.5, 7.2, 0, 0]], [[0, 1], [0.84, 1], [1, 0.4], [0.72, -0.45], [0.16, -1], [0, -1]], [-43.2, -36.4, -27.6, -18], { blue: 1, skip: (j) => j === 5 });
  ports(k, [4.6, 1.4, -35], [6.6, 1.4, -26], [1, 0.1, -0.2], { salt: 9, off: 0.7 });
  yield;
  for (const [i, l] of LEGS.entries()) { gate(k, l, i); deck(k, LENGTHS[i], i); yield; }
  for (const s of SIDES) { // the waist batteries' sponsons, out over the flank
    body(k, [[TOP - 0.2, 4.3], [TOP - 1.5, 4.0], [FLOOR - 0.2, 1.6]].map(([y, r]) => Array.from({ length: 8 }, (_, a) => { const t = ((a + 0.5) / 8) * Math.PI * 2; return [s * (SPONSON - (y < 13 ? 2 : 0) + Math.cos(t) * r), y, 2.6 + Math.sin(t) * r * 1.15]; })), { salt: 70, size: [2.6, 1.8], ends: [{ dress: 0 }, { dress: 0, paint: 'patch' }], on: (i) => ({ dress: 0, along: [0, 1, 0], paint: i ? 'patch' : 'body' }) });
  }
  sail(k);
  yield;
  keel(k);
  clutter(k, (a, b) => [mix(3.8, 5.2, a), TOP + 0.15, mix(14, 28, b)], 8, 71);
  for (const s of SIDES) for (const z of [-22.6, -11, 11.4, 33]) tinyGun(k, [s * (z < -20 ? 2.4 : 4.4), TOP + 0.3, z], [0, 1, 0], -s);
  yield* stand(k, batteries, parts);
  for (const x of [-6.2, 0, 6.2]) engine(k, x, 2.35, 17);
  stern(k);
}
