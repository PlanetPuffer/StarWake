// D. Outriggers: the slim hull rides between two long armoured booms held out and down on raked arms. Each boom is in three
// lengths joined by open necks, a length and its arm to a section: they carry the shield's emitters and two main batteries.
// A pair of lengths tears loose with its arms.
import { at, both } from '../places.js';
import { rail, slabs, tinyGun } from '../final/works.js';
import { SIDES, mix } from '../shapes.js';
import { beam, body, bow, ports } from './armour.js';
import { BAYS, MOUTH, engine, hull, stand, stern, tower } from './ship.js';

const OUT = 18.0, LOW = -9.8;
/** A boom's section at `z`, `w` across its half and `h` up its half, its ends raked with the bow. */
const ring = ([z, w, h]) => [[-0.5, 1], [0.55, 1], [1, 0.3], [1, -0.25], [0.45, -1], [-0.55, -1], [-1, -0.1], [-0.95, 0.35]].map(([x, y]) => [OUT + x * w, LOW + y * h, z - y * h * 0.62]);
const BOOMS = [[[-41.5, 0.9, 1.3], [-34, 2.5, 2.5], [-24, 3.1, 3.0], [-16.4, 3.1, 3.0]], [[-12.6, 3.1, 3.0], [11.4, 3.1, 3.0]], [[15.2, 3.1, 3.0], [28, 2.8, 2.7], [39.5, 1.5, 1.9]]];
const DECK = LOW + 3.0, ARMS = [[-20.5, -24.5], [2, -1], [23.5, 23]]; // each arm: where it leaves the hull, where it meets the boom

const GUNS = [['fore-1', [0, 6.9, -21.6], [0, 1, 0], 2.1, 0, 1.2], ['fore-2', [0, 9.0, -11.6], [0, 1, 0], 2.2, 0, 1.0], ['aft', [0, 6.0, 36.4], [0, 1, 0], 1.5, Math.PI, 1.6], ['keel', [0, -8.3, 0], [0, -1, 0], 2.1, 0, 1.0], ...SIDES.map((s) => [`boom-${s > 0 ? 'r' : 'l'}`, [s * OUT, DECK + 0.5, -26.6], [0, 1, 0], 1.75, 0, 0.8])];
export const batteries = GUNS.map(([name, pos, up, u, rest, foot]) => ({ name, at: pos, up, u, rest, foot }));
export const parts = [
  ...both([[OUT, -35.6, 2.3], [OUT, 6.8, 3.0], [OUT, 31.4, 2.6]].map(([x, z, h]) => at('pdturret', [x, LOW + h + 0.1, z], [0, 1, 0]))),
  ...both([[-20, 3.0], [-8.6, 3.0], [19, 3.0]].map(([z, h]) => at('pdturret', [OUT, LOW - h - 0.1, z], [0, -1, 0]))),
  ...both([[-15, 1], [3, 1], [23.4, 1]].map(([z, d]) => at('pdturret', [5.6, d * 3.9, z], [0, d, 0]))),
  ...BAYS.flatMap((z) => SIDES.map((s) => at('bay', [s * (MOUTH - 3.2), 0, z], [s, 0, 0]))),
  ...[-6.2, 0, 6.2].map((x) => at('engine', [x, 0, 45], [0, 0, 1])),
  ...both([-21.5, -1, 22].map((z) => at('emitter', [OUT + 3.1, LOW + 0.1, z], [1, 0, 0]))),
  at('firenode', [0, 5.0, -29.4], [0, 1, 0]), at('firenode', [0, -8.0, -13], [0, -1, 0]), at('firenode', [0, 5.1, 30.8], [0, 1, 0]),
];

function boom(k, keys, i) {
  body(k, keys.map(ring), { both: true, salt: 30 + 11 * i, ends: [{ dress: 0, paint: 'patch', size: [2.4, 2] }, { dress: 0, paint: 'patch', size: [2.4, 2] }], on: (a, j) => (j === 1 || j === 5 || j === 7 ? { paint: 'patch', dress: 0 } : j === 2 ? { paint: 'accent', dress: 0, size: [6, 2] } : {}) });
  const [a, b] = [keys[i ? 0 : 1], keys.at(i === 2 ? -2 : -1)];
  for (const s of SIDES) rail(k, [[s * (OUT + 1.5), LOW + a[2] + 0.2, a[0] + 0.5], [s * (OUT + 1.5), LOW + b[2] + 0.2, b[0] - 2.4]], { every: 1.8 });
  for (const s of SIDES) for (const e of [-1, 1]) k.rod([s * (OUT - 3.0 + e * 0.1), LOW + e * 0.5 - 0.6, a[0] + 0.6], [s * (OUT - 3.0 + e * 0.1), LOW + e * 0.5 - 0.6, b[0] - 0.6], 0.2, { seg: 5, paint: 'metal' }); // the tram's rails, along its inner side
}
/** What joins two lengths: a core and a cage of struts round it. */
function neck(k, z0, z1) {
  for (const s of SIDES) k.rod([s * OUT, LOW, z0 - 2.4], [s * OUT, LOW, z1 + 2.4], 1.35, { seg: 10, paint: 'dark' });
  for (const [x, y] of [[-1.8, 1.7], [1.8, 1.7], [1.8, -1.7], [-1.8, -1.7]]) for (const [a, b] of [[1, 1], [1, -1]]) beam(k, [OUT + x, LOW + y * a, z0 - 1.6 - y * a * 0.6], [OUT + x, LOW + y * b, z1 + 1.6 - y * b * 0.6], [1, 0, 0], 0.4, 0.4, 'metal', { both: true });
}
function arm(k, [z, zb], i) {
  const row = (x, y, zz, l, t) => [[x, y, zz - l], [x, y + t, zz - l * 0.55], [x, y + t, zz + l * 0.7], [x, y, zz + l], [x, y - t, zz + l * 0.7], [x, y - t, zz - l * 0.55]];
  body(k, [row(4.4, -5.4, z, 5.6, 1.5), row(9.6, -6.9, mix(z, zb, 0.4), 4.6, 1.15), row(15.8, LOW + 0.6, zb, 4.0, 1.0)], { both: true, salt: 50 + 7 * i, ends: [null, null], size: [3.2, 2.0], on: (a, j) => ({ along: j === 1 || j === 4 ? [0, 0, 1] : [1, 0, 0], dress: j === 1 || j === 4 ? 0.3 : 0, paint: j === 1 || j === 4 ? 'body' : 'patch' }) });
  for (const e of [-1, 1]) { beam(k, [6.2, -4.2, z + e * 3], [14.2, LOW + 2.0, zb + e * 2.4], [0, 1, 0], 0.45, 0.45, 'metal', { both: true }); beam(k, [10.4, -6.2, mix(z, zb, 0.5) + e * 2.7], [10.4, -5.6 - 1.2, mix(z, zb, 0.5) + e * 2.7], [0, 0, 1], 0.4, 0.4, 'metal', { both: true }); }
}
/** The deckhouse the two forward batteries stand on, the after one a deck above the first. */
function house(k) {
  const box = (keys) => k.hull(keys, { section: [[0, 1], [0.8, 1], [1, 0.72], [1, -1], [0, -1]], ends: ['patch', 'patch'], paint: 'dark' });
  for (const [i, h] of [box([[-26, 2.6, 1.2, 1.1, 0, 4.4], [-23.8, 4.0, 1.4, 1.3, 0, 4.4], [-7, 4.2, 1.4, 1.3, 0, 4.4]]), box([[-16.0, 2.2, 1.1, 1.1, 0, 6.7], [-14.2, 3.4, 1.3, 1.2, 0, 6.7], [-5.6, 3.0, 1.3, 1.2, 0, 6.7]])].entries()) for (const [n, s, o] of [[5 - i, [2.08, 2.92], { rise: 0.24 }], [4 - i, [0.1, 0.94], { rise: 0.12, dress: false }], [4 - i, [1.08, 1.92], { rise: 0.16, dress: false, paint: 'patch' }]]) slabs(k, h, [h.z0 + 0.4, h.z1 - 0.3], n, s, { salt: 20 + i, lugs: false, ...o });
}

export function* outriggers(k) {
  yield* hull(k);
  // A clipper's bow: the deck runs out ahead of the foot, over a flared, hollowed stem.
  bow(k, [[-41.6, 1.5, 4.7, 5.6, -0.68, 0], [-35, 4.6, 4.6, 6.2, -0.44, 0], [-27, 7.0, 4.5, 7.0, -0.2, 0], [-20, 7.0, 4.3, 7.0, 0, 0]], [[0, 1], [1, 1], [0.96, 0.55], [0.6, -0.4], [0.16, -1], [0, -1]], [-41.6, -35, -28, -20], { blue: 1, skip: (j) => j === 5 });
  for (const s of SIDES) rail(k, [[s * 1.3, 4.9, -43.6], [s * 4.4, 4.9, -36.4], [s * 6.4, 5.2, -29]], { every: 1.6 });
  ports(k, [4.4, 1.6, -36], [6.4, 1.6, -26.5], [1, -0.3, -0.25], { salt: 9, off: 0.8 });
  yield;
  for (let i = 0; i < 3; i++) { boom(k, BOOMS[i], i); arm(k, ARMS[i], i); yield; }
  neck(k, -16.4, -12.6); neck(k, 11.4, 15.2);
  for (const s of SIDES) for (const [z, d] of [[-14, 0], [-17.8, 1], [9.6, 1], [17, 1], [27.6, 1]]) if (d) tinyGun(k, [s * OUT, DECK + 0.3, z], [0, 1, 0], -s);
  tower(k); house(k);
  yield;
  yield* stand(k, batteries, parts);
  for (const x of [-6.2, 0, 6.2]) engine(k, x, 2.35, 17);
  stern(k);
}
