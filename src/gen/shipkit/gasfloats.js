// What floats over a gas giant besides its works, drawn into a kit in the works' own parts and paint: way buoys, sounding
// balloons, the barges that carry the gas, the loading station, a works long given up and the flare towers. ../gasfloats.js
// has where they are and what of each is solid. A unit is ten of the world's.
import { BALL, POD, PODS, TOWER } from '../gasfloats.js';
import { DECK } from '../gasworks.js';
import { beam, each, lattice, rail, upright, windows } from './gasworks.js';
import { TAU, ngon, rect, stack } from './groundparts.js';

const lampAt = (k, at, s = 0.2, both = false) => k.box([s, s, s], at, { paint: 'lamp', cut: 0, both });
/** A bag of gas standing on its end, belted: `rows` [height, radius], its seams run down it. */
function bag(k, rows, { seg = 18, seams = 6, belt = null } = {}) {
  upright(k, 0, 0, [[rows[0][0], 0.01, 'dark'], ...rows.map(([y, r], i) => [y, r, belt && y >= belt[0] && y < belt[1] ? 'accent' : i === rows.length - 1 ? 'dark' : 'patch']), [rows.at(-1)[0], 0.01, 'dark']], seg);
  each(seams, (i) => { const a = ((i + 0.5) / seams) * TAU, at = ([y, r]) => [Math.sin(a) * (r + 0.02), y, Math.cos(a) * (r + 0.02)]; for (let j = 0; j < rows.length - 1; j++) k.rod(at(rows[j]), at(rows[j + 1]), 0.045, { seg: 4, paint: 'dark' }); });
}
/** `n` stays from a ring `r0` at y0 to one `r1` at y1. */
const stays = (k, n, r0, y0, r1, y1, w = 0.045, paint = 'dark') => each(n, (i) => { const a = ((i + 0.5) / n) * TAU; k.rod([Math.sin(a) * r0, y0, Math.cos(a) * r0], [Math.sin(a) * r1, y1, Math.cos(a) * r1], w, { seg: 4, paint }); });
/** A cable down from `y` to `to`, `r` thick, with something strung on it at each of `at` ([y, radius, height]). */
function tether(k, y, to, r, at = []) {
  k.rod([0, y, 0], [0, to, 0], r, { seg: 5, paint: 'dark' });
  for (const [h, wide, high] of at) upright(k, 0, 0, [[h - high / 2, 0.01, 'dark'], [h - high / 2, wide * 0.5, 'dark'], [h - high / 2 + 0.08, wide, 'accent'], [h + high / 2 - 0.08, wide, 'dark'], [h + high / 2, wide * 0.5, 'dark'], [h + high / 2, 0.01, 'dark']], 8);
}

/** A way buoy: a small lift cell in a cage, its weather mast over it and its weights under, on a cable down into the cloud. */
export function waybuoy(k) {
  bag(k, [[0.85, 0.35], [1.1, 0.72], [1.6, 1.02], [2.2, 1.15], [2.6, 1.15], [3.2, 0.98], [3.65, 0.62], [3.85, 0.3]], { seg: 16, belt: [2.2, 2.6] });
  stays(k, 6, 0.72, 0.45, 1.2, 2.2, 0.06, 'metal');
  stays(k, 6, 1.2, 2.2, 0.4, 3.95, 0.06, 'metal');
  upright(k, 0, 0, [[2.12, 1.1, 'dark'], [2.12, 1.26, 'dark'], [2.3, 1.26, 'dark'], [2.3, 1.1, 'dark']], 16);
  // The platform under it: the lamp's case, its batteries, a ladder up.
  upright(k, 0, 0, [[-0.1, 0.01, 'dark'], [-0.1, 0.92, 'accent'], [0.08, 0.92, 'dark'], [0.08, 0.01, 'dark']], 12);
  each(3, (i) => { const a = (i / 3) * TAU; k.box([0.42, 0.5, 0.42], [Math.sin(a) * 0.5, 0.3, Math.cos(a) * 0.5], { paint: i ? 'body' : 'patch', both: false, cut: 0.05, rot: [0, a, 0] }); lampAt(k, [Math.sin(a) * 0.95, -0.01, Math.cos(a) * 0.95], 0.16); });
  upright(k, 0, 0, [[-1.35, 0.01, 'dark'], [-1.35, 0.4, 'dark'], [-1.22, 0.62, 'body'], [-0.55, 0.62, 'accent'], [-0.4, 0.62, 'dark'], [-0.02, 0.3, 'dark'], [-0.02, 0.01, 'dark']], 10);
  // Its mast: a lamp at the head, a vane, a cup that turns the wind to numbers, two boards.
  upright(k, 0, 0, [[3.8, 0.42, 'dark'], [4.05, 0.42, 'accent'], [4.15, 0.2, 'dark'], [4.15, 0.01, 'dark']], 10);
  k.rod([0, 4.0, 0], [0, 6.7, 0], 0.07, { seg: 6, paint: 'metal' });
  k.rod([-0.85, 5.35, 0], [0.85, 5.35, 0], 0.045, { seg: 4, paint: 'metal' });
  for (const s of [-1, 1]) upright(k, s * 0.85, 0, [[5.22, 0.05, 'dark'], [5.3, 0.17, 'dark'], [5.5, 0.17, 'dark'], [5.58, 0.05, 'dark']], 8);
  k.box([0.05, 0.5, 0.8], [0, 5.95, 0.42], { paint: 'accent', both: false, cut: 0 });
  k.rod([0, 5.95, 0], [0, 5.95, -0.6], 0.04, { seg: 4, paint: 'metal' });
  k.box([0.62, 0.62, 0.05], [0, 4.72, -0.1], { paint: 'patch', both: false, cut: 0, rot: [0, 0, Math.PI / 4] });
  k.box([0.34, 0.34, 0.07], [0, 4.72, -0.1], { paint: 'accent', both: false, cut: 0, rot: [0, 0, Math.PI / 4] });
  lampAt(k, [0, 6.82, 0], 0.32);
  tether(k, -1.3, -22, 0.06, [[-4.5, 0.2, 0.6], [-11, 0.2, 0.6]]);
}

/** A sounding balloon: a tall bag, its basket of instruments slung under it, more of them down the cable that goes into the cloud. */
export function balloon(k) {
  bag(k, [[2.45, 0.42], [3.0, 1.0], [3.7, 1.62], [4.5, 2.08], [5.3, 2.3], [6.0, 2.3], [6.7, 2.05], [7.3, 1.5], [7.65, 0.8], [7.8, 0.35]], { seg: 22, seams: 11, belt: [5.3, 6.0] });
  upright(k, 0, 0, [[7.7, 0.4, 'dark'], [7.95, 0.4, 'accent'], [8.0, 0.2, 'dark'], [8.0, 0.01, 'dark']], 10);
  upright(k, 0, 0, [[2.2, 0.4, 'dark'], [2.2, 0.55, 'dark'], [2.5, 0.55, 'dark'], [2.5, 0.35, 'dark']], 14);
  stays(k, 4, 0.72, 0.62, 0.48, 2.3, 0.05, 'metal');
  // The basket: a frame round its set of instruments.
  k.box([1.15, 0.12, 1.15], [0, 0.62, 0], { paint: 'accent', both: false, cut: 0 });
  k.box([1.15, 0.12, 1.15], [0, -0.55, 0], { paint: 'dark', both: false, cut: 0 });
  each(4, (i) => { const a = ((i + 0.5) / 4) * TAU, r = 0.75; k.rod([Math.sin(a) * r, -0.55, Math.cos(a) * r], [Math.sin(a) * r, 0.62, Math.cos(a) * r], 0.07, { seg: 5, paint: 'metal' }); });
  k.box([0.72, 0.8, 0.72], [0, 0.03, 0], { paint: 'body', both: false, cut: 0.08 });
  k.box([0.76, 0.18, 0.76], [0, 0.18, 0], { paint: 'glass', both: false, cut: 0 });
  for (const [x, z] of [[0.6, 0], [-0.6, 0]]) { k.rod([x * 0.6, -0.2, z], [x * 2.6, -0.05, z], 0.045, { seg: 4, paint: 'metal' }); k.box([0.3, 0.34, 0.3], [x * 2.7, -0.05, z], { paint: 'patch', both: false, cut: 0.04 }); }
  k.drum([0, 0], [[-0.62, 0.01, 0.01, 'patch'], [-0.7, 0.3, 0.3, 'patch'], [-1.02, 0.62, 0.62, 'dark'], [-0.92, 0.62, 0.62, 'dark'], [-0.52, 0.2, 0.2, 'dark'], [-0.32, 0.14, 0.14, 'dark'], [-0.32, 0.01, 0.01, 'dark']], { both: false, seg: 14 }); // its dish, looking out ahead
  for (const s of [-1, 1]) lampAt(k, [s * 0.5, -0.72, 0.5], 0.18);
  tether(k, -0.55, -36, 0.05, [[-3.2, 0.3, 0.9], [-7.4, 0.24, 0.7], [-12.5, 0.3, 0.9], [-19, 0.24, 0.7]]);
}

/** A gas barge: a long keel with its tanks laid on it, slung under a cell of its own, a cab at its bow and two screws at its stern. */
export function gasbarge(k) {
  const cy = 1.75, prof = [[-3.15, 0.12], [-2.95, 0.42], [-2.3, 0.86], [-1.2, 1], [1.2, 1], [2.3, 0.86], [2.95, 0.46], [3.2, 0.14]], r = 1.32;
  k.hull(prof.map(([z, w]) => [z, r * w, r * w, r * w, 0, cy]), { section: 'round', smooth: true, both: false, steps: 3, paint: (z) => (Math.abs(z + 1.75) < 0.3 || Math.abs(z - 1.75) < 0.3 ? 'accent' : Math.abs(z) > 2.9 ? 'dark' : 'patch'), cuts: [-2.05, -1.45, 1.45, 2.05, -2.9, 2.9] });
  for (const z of [-0.95, 0.95]) {
    k.drum([0, cy], [[z - 0.1, r * 0.92, r * 0.92, 'dark'], [z - 0.1, r + 0.1, r + 0.1, 'dark'], [z + 0.1, r + 0.1, r + 0.1, 'dark'], [z + 0.1, r * 0.92, r * 0.92, 'dark']], { both: false, seg: 20 });
    k.rod([0.74, -0.2, z], [1.24, cy - 0.35, z], 0.09, { seg: 5, paint: 'metal', both: true });
  }
  for (const s of [-1, 1]) { // the fins at its tail
    k.sheet([[0, 1.9], [1.05, 2.9], [1.05, 3.5], [0, 3.15]].map(([x, z]) => [s * (0.55 + x), z]), cy, 0.1, { paint: 'accent' });
  }
  k.box([0.1, 1.15, 1.0], [0, cy + 1.25, 2.75], { paint: 'accent', both: false, cut: 0, tail: [1, 1] });
  k.box([0.34, 0.2, 3.0], [0, cy + r + 0.02, 0], { paint: 'dark', both: false, cut: 0.05 });
  for (const z of [-1.3, 1.3]) lampAt(k, [0, cy + r + 0.18, z], 0.16);
  // The keel, and what it carries: four round tanks across it, piped together.
  k.hull([[-3.1, 0.3, 0.16, 0.2, 0, -0.55], [-2.6, 0.72, 0.3, 0.4, 0, -0.55], [2.5, 0.72, 0.3, 0.4, 0, -0.55], [3.0, 0.5, 0.24, 0.24, 0, -0.5]], { section: 'block', paint: (z) => (z < -2.4 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  each(4, (i) => { const z = -1.2 + i * 0.98; k.turned(([x, y, along]) => [along, y - 0.02, z - x], () => k.hull([[-0.82, 0.3], [-0.68, 0.43], [0.68, 0.43], [0.82, 0.3]].map(([t, w]) => [t, w, w, w, 0, 0]), { section: 'round', paint: i % 2 ? 'accent' : 'patch', ends: ['dark', 'dark'] })); });
  k.rod([0.5, 0.36, -1.5], [0.5, 0.36, 2.0], 0.06, { seg: 5, paint: 'metal', both: true });
  k.box([0.98, 0.72, 0.95], [0, 0.12, -2.35], { paint: 'body', both: false, cut: 0.12 });
  k.box([1.02, 0.26, 0.8], [0, 0.22, -2.48], { paint: 'glass', both: false, cut: 0 });
  k.box([0.86, 0.12, 0.86], [0, 0.52, -2.35], { paint: 'accent', both: false, cut: 0 });
  lampAt(k, [0.62, -0.5, -2.55], 0.16, true);
  lampAt(k, [0.56, -0.45, 2.75], 0.16, true);
  // Its screws, in their rings, on outriggers.
  k.rod([0.5, -0.5, 2.3], [1.35, -0.35, 2.5], 0.11, { seg: 5, paint: 'dark', both: true });
  k.drum([1.35, -0.35], [[2.2, 0.62, 0.62, 'accent'], [2.2, 0.74, 0.74, 'dark'], [2.85, 0.7, 0.7, 'dark'], [2.85, 0.58, 0.58, 'dark'], [2.2, 0.62, 0.62, 'dark']], { both: true, seg: 14 });
  k.drum([1.35, -0.35], [[2.15, 0.01, 0.01, 'metal'], [2.3, 0.15, 0.15, 'metal'], [2.75, 0.13, 0.13, 'metal'], [2.95, 0.01, 0.01, 'metal']], { both: true, seg: 8 });
  each(3, (i) => { const a = (i / 3) * TAU; k.box([0.13, 1.16, 0.05], [1.35, -0.35, 2.52], { paint: 'metal', both: true, cut: 0, rot: [0, 0, a / 2] }); });
}

/** A cargo pod, hung by its head at (x, y, 0). */
function pod(k, x, y, i) {
  const { r, high } = POD;
  upright(k, x, 0, [[y - high, r * 0.5, 'dark'], [y - high + 0.12, r, i % 2 ? 'patch' : 'accent'], [y - high * 0.62, r, 'dark'], [y - high * 0.54, r, i % 2 ? 'accent' : 'patch'], [y - 0.16, r, 'dark'], [y, r * 0.5, 'dark'], [y, 0.01, 'dark']], 12);
}

/** The loading station: a control tower on a round deck, a gas tank at each corner to hold it up, and an arm out to either side with a berth at its end and pods hung under it. */
export function station(k) {
  upright(k, 0, 0, [[-1.9, 0.9, 'dark'], [-1.75, 1.7, 'dark'], [-0.62, 3.3, 'dark'], [-0.55, 3.6, 'accent'], [-0.12, 3.6, 'body'], [0, 3.45, 'body'], [0, 0.01, 'body']], 24);
  upright(k, 0, 0, [[-2.6, 0.3, 'dark'], [-2.6, 0.75, 'accent'], [-1.8, 0.95, 'dark']], 14);
  k.rod([0, -2.5, 0], [0, -30, 0], 0.32, { seg: 10, paint: 'metal' });
  each(5, (i) => upright(k, 0, 0, [[-6.2 - i * 5, 0.28, 'dark'], [-6.2 - i * 5, 0.55, 'dark'], [-5.7 - i * 5, 0.55, 'dark'], [-5.7 - i * 5, 0.28, 'dark']], 12));
  // The tower: a shaft with ribs, a lit room at its head, a mast and a dish.
  stack(k, [[-0.05, ngon(8, 1.5)], [0.9, ngon(8, 1.3)], [4.7, ngon(8, 0.95)]], { paint: 'body', ends: [null, 'dark'] });
  each(4, (i) => { const a = ((i + 0.5) / 4) * TAU; k.rod([Math.sin(a) * 1.42, 0.2, Math.cos(a) * 1.42], [Math.sin(a) * 0.95, 4.7, Math.cos(a) * 0.95], 0.13, { seg: 5, paint: 'accent' }); });
  for (const y of [1.7, 3.1]) for (const s of [-1, 1]) windows(k, [-0.4, y, s * (1.27 - y * 0.075)], [0.4, y, s * (1.27 - y * 0.075)], 2, 'x');
  stack(k, [[4.5, ngon(8, 1.1)], [5.05, ngon(8, 2.0)], [5.2, ngon(8, 2.1)]], { paint: 'accent', ends: ['dark', 'dark'] });
  stack(k, [[5.18, ngon(8, 1.85)], [5.95, ngon(8, 2.05)]], { paint: 'glass', ends: ['dark', 'dark'] });
  stack(k, [[5.93, ngon(8, 2.2)], [6.15, ngon(8, 2.15)], [6.42, ngon(8, 1.2)]], { paint: 'body', ends: ['dark', 'accent'] });
  each(8, (i) => { const a = (i / 8) * TAU; k.box([0.5, 0.2, 0.08], [Math.sin(a) * 1.86, 5.55, Math.cos(a) * 1.86], { paint: 'lamp', both: false, cut: 0, rot: [0, a, 0] }); });
  k.rod([0.5, 6.3, 0], [0.5, 9.2, 0], 0.08, { seg: 6, paint: 'metal' });
  lampAt(k, [0.5, 9.3, 0], 0.26);
  k.rod([-0.6, 6.3, 0], [-0.6, 7.1, 0], 0.12, { seg: 6, paint: 'dark' });
  k.drum([-0.6, 0], [[0, 0.01, 0.01, 'patch'], [0.1, 0.5, 0.5, 'patch'], [0.4, 0.95, 0.95, 'dark'], [0.28, 0.95, 0.95, 'dark'], [-0.12, 0.28, 0.28, 'dark'], [-0.12, 0.01, 0.01, 'dark']], { both: false, seg: 16, stand: [7.1, 0] });
  // The four tanks that hold it up, each in a cradle off the deck.
  const [bx, by, bz] = BALL.at, R = BALL.r;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    upright(k, x * bx, z * bz, [[by - R, 0.01, 'patch'], ...[2.7, 2.25, 1.85].map((a) => [by + Math.cos(a) * R, Math.sin(a) * R, 'patch']), [by - 0.24, R * 0.99, 'accent'], [by + 0.24, R * 0.99, 'patch'], ...[1.3, 0.9, 0.45].map((a) => [by + Math.cos(a) * R, Math.sin(a) * R, a < 0.5 ? 'dark' : 'patch']), [by + R, 0.01, 'dark']], 20);
    upright(k, x * bx, z * bz, [[by - 0.34, R * 0.95, 'dark'], [by - 0.34, R + 0.14, 'dark'], [by - 0.2, R + 0.14, 'dark'], [by - 0.2, R * 0.95, 'dark']], 20);
    k.rod([x * 2.3, -0.2, z * 2.3], [x * (bx - 0.75), by - R + 0.45, z * (bz - 0.75)], 0.24, { seg: 6, paint: 'body' });
    for (const [dx, dz] of [[1, 0], [0, 1]]) k.rod([x * (dx ? 3.0 : 1.4), -0.2, z * (dz ? 3.0 : 1.4)], [x * (bx + (dx ? 0.2 : -1.3)), by - 0.55, z * (bz + (dz ? 0.2 : -1.3))], 0.1, { seg: 5, paint: 'metal' });
    k.rod([x * bx, by + R - 0.1, z * bz], [x * bx, by + R + 0.4, z * bz], 0.22, { seg: 8, paint: 'accent' });
    lampAt(k, [x * bx, by + R + 0.5, z * bz], 0.2);
    k.rod([x * bx, by + 0.7, z * (bz - R + 0.1)], [x * 0.9, 1.6, z * 0.9], 0.14, { seg: 6, paint: 'metal' }); // its pipe to the tower
  }
  // The arms, their rails, the berths at their ends with hoses for a barge, and the pods under them.
  for (const s of [-1, 1]) {
    for (const [y, z] of [[0.35, 0.45], [0.35, -0.45], [-0.5, 0.3], [-0.5, -0.3]]) k.rod([s * 3.0, y - 0.05, z], [s * 10.4, y - 0.05, z], 0.11, { seg: 5, paint: 'accent' });
    each(7, (i) => { const x0 = s * (3.2 + i), x1 = s * (4.2 + i); for (const z of [-1, 1]) k.rod([x0, i % 2 ? 0.3 : -0.55, z * (i % 2 ? 0.45 : 0.3)], [x1, i % 2 ? -0.55 : 0.3, z * (i % 2 ? 0.3 : 0.45)], 0.055, { seg: 4, paint: 'dark' }); k.rod([x1, 0.3, -0.45], [x1, 0.3, 0.45], 0.06, { seg: 4, paint: 'dark' }); });
    k.box([7.2, 0.06, 0.86], [s * 6.8, 0.42, 0], { paint: 'dark', both: false, cut: 0 });
    k.box([1.5, 0.55, 2.8], [s * 10.7, 0.05, 0], { paint: 'body', both: false, cut: 0.16 });
    k.box([1.54, 0.14, 2.84], [s * 10.7, 0.36, 0], { paint: 'accent', both: false, cut: 0 });
    k.box([0.9, 0.62, 0.9], [s * 10.6, 0.7, 0.55], { paint: 'patch', both: false, cut: 0.1 });
    for (const z of [-1, 1]) {
      lampAt(k, [s * 11.3, 0.52, z * 1.2], 0.22);
      k.rod([s * 10.9, 0.0, z * 0.7], [s * 11.9, -0.5, z * 0.8], 0.13, { seg: 6, paint: 'dark' });
      k.rod([s * 11.9, -0.5, z * 0.8], [s * 12.0, -1.7, z * 0.85], 0.13, { seg: 6, paint: 'dark' });
      upright(k, s * 12.0, z * 0.85, [[-2.0, 0.12, 'dark'], [-1.95, 0.24, 'accent'], [-1.65, 0.24, 'dark'], [-1.6, 0.1, 'dark']], 8);
    }
    k.rod([s * 1.1, 4.2, 0], [s * 9.8, 0.45, 0], 0.06, { seg: 4, paint: 'dark' });
  }
  for (const [x, n, down] of PODS) {
    const top = -0.55 - down, foot = top - (n - 1) * POD.apart;
    k.rod([x, -0.45, 0], [x, foot - 0.1, 0], 0.05, { seg: 4, paint: 'dark' });
    k.box([0.5, 0.24, 0.8], [x, -0.6, 0], { paint: 'dark', both: false, cut: 0 });
    each(n, (i) => pod(k, x, top - i * POD.apart, i + n));
  }
}

/** A works long given up: its fires out, two of its cells burst down to their hoops, the head of its derrick fallen across the deck. It lies over on that side (../gasfloats.js floatAt). */
export function spentworks(k) {
  const [HW, HL] = DECK.half, { keel: [kx, kz], deep } = DECK;
  stack(k, [[-0.34, rect(HW * 1.9, HL * 1.9, 2.0)], [-1.15, rect(HW * 1.72, HL * 1.68, 1.9)], [-deep + 0.35, rect(kx * 2.1, kz * 2.1, 0.8)], [-deep, rect(kx * 1.7, kz * 1.7, 0.7)]], { paint: 'dark', ends: ['dark', 'dark'] });
  k.sheet(rect(HW * 2, HL * 2, DECK.cut), -DECK.thick / 2, DECK.thick, { paint: 'body', edge: 'soot', cut: 0.14 });
  // Planks gone in patches, and soot where the fire was.
  for (const [x, z, r, salt, paint] of [[5.0, -3.3, 1.75, 1, 'dark'], [2.1, -4.7, 1.0, 4, 'soot'], [-2.0, 4.6, 1.05, 2, 'dark'], [6.0, 0.5, 1.2, 6, 'dark'], [5.4, -3.6, 0.95, 3, 'soot'], [-4.5, -4.6, 0.95, 5, 'accent']]) {
    k.sheet(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU, d = r * (0.62 + 0.38 * Math.sin(i * 2.4 + salt * 1.7)); return [x + Math.sin(a) * d * 1.25, z - Math.cos(a) * d]; }), 0.02 + salt * 0.006, 0.05, { paint, cut: 0 });
  }
  const cell = (z0, z1, cy, r, sag) => { // one that still holds: slack, its belly hung down
    const mid = (z0 + z1) / 2, half = (z1 - z0) / 2;
    k.hull([[-1, 0.2], [-0.94, 0.5], [-0.78, 0.84], [-0.45, 1], [0.1, 0.94], [0.5, 1], [0.8, 0.8], [0.94, 0.46], [1, 0.2]].map(([d, w]) => [mid + d * half, r * w, r * w * 0.92, r * w * sag, -9.7, cy]), { section: 'round', smooth: true, both: false, steps: 3, paint: (z) => (Math.abs(z - mid) < 0.66 ? 'accent' : Math.abs(z - mid) > half - 0.34 ? 'dark' : 'patch'), cuts: [mid - 0.66, mid + 0.66, z0 + 0.34, z1 - 0.34] });
  };
  cell(-8.5, -0.3, 2.0, 1.85, 1.12);
  cell(0.7, 7.7, 0.95, 1.4, 1.5);
  // The hoops the cells sat in: round the two that hold, and bare on the side where they burst, one of them torn open.
  for (const z of [-5.9, -2.8, 2.8, 5.9]) {
    const inner = Math.min(HL - 1.2, Math.abs(z)) * Math.sign(z);
    for (const s of [-1, 1]) {
      const cx = s * 9.9, torn = s > 0 && z === 2.8, steps = 16, on = torn ? 10 : steps;
      each(on, (i) => { const a = (i / steps) * TAU + 1.2, b = ((i + 1) / steps) * TAU + 1.2, R = 2.02; k.rod([cx + Math.cos(a) * R, 2.3 + Math.sin(a) * R, z], [cx + Math.cos(b) * R, 2.3 + Math.sin(b) * R, z], 0.13, { seg: 5, paint: 'dark' }); });
      k.rod([s * (HW - 0.5), -0.3, inner], [cx - s * 0.5, 0.4, z], 0.2, { seg: 6, paint: 'body' });
      k.rod([s * (HW - 0.5), 0, inner], [cx - s * 1.95, 2.0, z], 0.13, { seg: 6, paint: 'metal' });
    }
  }
  for (const [a, z0, z1] of [[0.5, -6.7, -2.0], [2.6, -6.4, -2.2], [1.55, -6.8, 3.4], [2.6, 2.3, 6.6], [4.3, -6.3, 6.3]]) k.rod([9.9 + Math.cos(a) * 1.95, 2.3 + Math.sin(a) * 1.95, z0], [9.9 + Math.cos(a) * 1.95, 2.3 + Math.sin(a) * 1.95, z1], 0.085, { seg: 5, paint: 'metal' });
  // What is left of their skins, hung over the hoops in rags.
  for (const [z, w, drop, x] of [[-5.9, 1.9, 1.9, 0.8], [-2.8, 1.2, 2.6, 1.3], [5.9, 1.6, 2.2, 0.9]]) k.turned(([a, t, y]) => [9.9 + x + a * 0.94, 2.32 + Math.sqrt(2.02 ** 2 - x * x) - y - a * 0.3, z + t], () => k.sheet([[-w / 2, 0], [w / 2, 0], [w * 0.32, drop], [w * 0.05, drop * 0.7], [-w * 0.3, drop * 1.1]], 0, 0.07, { paint: 'patch', edge: 'dark', cut: 0 }));
  // The derrick: its foot stands, its head has come down over the deck.
  k.box([4.0, 0.5, 4.0], [0, 0.2, 0], { paint: 'dark', both: false, cut: 0.1 });
  lattice(k, 0.4, 5.6, 1.7, 1.12, 3, 0.16);
  k.turned(([x, y, z]) => { const a = 2.28, c = Math.cos(a), s = Math.sin(a); return [1.0 + x * c + y * s, 5.55 - x * s + y * c, z + 0.1 + y * 0.18]; }, () => {
    lattice(k, 0, 5.1, 1.0, 0.45, 3, 0.15);
    k.box([1.5, 0.8, 1.5], [0, 5.2, 0], { paint: 'body', both: false, cut: 0.2 });
  });
  upright(k, -4.7, -1.3, [[-0.05, 0.9, 'dark'], [0.25, 0.9, 'dark'], [0.25, 1, 'patch'], [1.6, 1, 'soot'], [2.1, 1, 'patch'], [2.6, 1, 'dark'], [2.92, 0.6, 'dark'], [2.96, 0.01, 'dark']], 20);
  k.turned(([x, y, z]) => [-4.4 + z * 0.9 + x * 0.436, 0.97 + y, 2.6 + z * 0.436 - x * 0.9], () => k.hull([[-1.3, 0.6], [-1.02, 1], [0.4, 1], [0.7, 1], [1.02, 1], [1.3, 0.6]].map(([z, r]) => [z, r, r, r, 0, 0]), { section: 'round', paint: (z) => (z > 0.4 && z < 0.7 ? 'accent' : 'patch'), cuts: [0.4, 0.7], ends: ['dark', 'dark'] })); // a tank gone over
  k.box([2.7, 1.6, 3.0], [4.7, 0.75, 3.6], { paint: 'body', both: false, cut: 0.16 }); // the house, dark, its roof off
  k.box([2.3, 0.14, 2.6], [4.7, 1.55, 3.6], { paint: 'soot', both: false, cut: 0 });
  for (const s of [-1, 1]) each(4, (i) => k.box([0.08, 0.3, 0.36], [4.7 + s * 1.36, 0.85, 2.6 + i * 0.66], { paint: 'soot', cut: 0, both: false }));
  beam(k, [3.4, 1.7, 5.0], [6.2, 1.62, 2.4], 0.16, 0.16, { paint: 'accent' });
  const e = HW - 0.16, f = HL - 0.16, c = DECK.cut;
  rail(k, [[-e, 0, HL - c], [-HW + c, 0, f], [-0.6, 0, f]]);
  rail(k, [[-1.4, 0, -f], [-HW + c, 0, -f], [-e, 0, -HL + c]]);
  // Its pipe, broken off short under the keel.
  upright(k, 0, 0, [[-deep - 0.9, 0.5, 'dark'], [-deep - 0.9, 1.1, 'accent'], [-deep - 0.3, 1.5, 'dark'], [-deep + 0.1, 1.5, 'dark'], [-deep + 0.1, 0.5, 'dark']], 18);
  k.rod([0, -deep + 0.4, 0], [0, -8.5, 0], 0.55, { seg: 14, paint: 'metal' });
}

/** A flare tower: a tall lattice on a collar of floats, a gallery two thirds up, and the burners at its head. */
export function flaretower(k) {
  const { high } = TOWER;
  // The collar: eight fat floats round a ring, the tower's feet on a frame across it.
  each(8, (i) => {
    const a = ((i + 0.5) / 8) * TAU, x = Math.sin(a) * 2.05, z = Math.cos(a) * 2.05;
    upright(k, x, z, [[0.05, 0.3, 'dark'], [0.3, 0.72, i % 2 ? 'accent' : 'patch'], [1.3, 0.72, 'dark'], [1.65, 0.35, 'dark'], [1.65, 0.01, 'dark']], 14);
  });
  upright(k, 0, 0, [[0.62, 2.1, 'dark'], [0.62, 2.95, 'dark'], [0.95, 2.95, 'dark'], [0.95, 2.1, 'dark'], [0.62, 2.1, 'dark']], 24);
  stack(k, [[1.2, ngon(8, 1.9)], [1.75, ngon(8, 1.75)]], { paint: 'body', ends: ['dark', 'dark'] });
  lattice(k, 1.7, 15, 1.3, 0.82, 7, 0.14);
  lattice(k, 15, high, 0.78, 0.42, 4, 0.11);
  k.rod([0, 1.7, 0], [0, high + 0.3, 0], 0.2, { seg: 8, paint: 'metal' }); // the gas goes up it
  each(6, (i) => upright(k, 0, 0, [[3.4 + i * 3, 0.15, 'dark'], [3.4 + i * 3, 0.33, 'accent'], [3.75 + i * 3, 0.33, 'dark'], [3.75 + i * 3, 0.15, 'dark']], 10));
  // The gallery, its rail and its lamps; a cab on it.
  upright(k, 0, 0, [[14.75, 0.8, 'dark'], [14.75, 1.7, 'accent'], [15.0, 1.75, 'body'], [15.0, 0.6, 'body']], 16);
  const ring = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [Math.sin(a) * 1.62, 15, Math.cos(a) * 1.62]; });
  rail(k, ring);
  each(4, (i) => { const a = (i / 4) * TAU; lampAt(k, [Math.sin(a) * 1.72, 14.85, Math.cos(a) * 1.72], 0.2); });
  k.box([0.8, 0.95, 0.8], [1.02, 15.45, 0], { paint: 'patch', both: false, cut: 0.08 });
  k.box([0.84, 0.26, 0.5], [1.02, 15.6, 0], { paint: 'lamp', both: false, cut: 0 });
  // The head: a wide mouth for the great flame, two thin ones by it, a shield under them.
  stack(k, [[high - 0.25, ngon(8, 0.5)], [high + 0.1, ngon(8, 0.95)], [high + 0.22, ngon(8, 0.95)]], { paint: 'soot', ends: ['dark', 'dark'] });
  upright(k, 0, 0, [[high + 0.1, 0.3, 'soot'], [high + 0.9, 0.42, 'soot'], [high + 1.15, 0.42, 'dark'], [high + 1.15, 0.3, 'fire'], [high + 1.0, 0.01, 'fire']], 12);
  for (const s of [-1, 1]) { k.rod([s * 0.62, high + 0.1, 0], [s * 0.8, high + 0.85, 0], 0.12, { seg: 6, paint: 'soot' }); }
  stays(k, 4, 2.5, 0.95, 0.9, 11.2, 0.05);
  tether(k, 1.6, -12, 0.16, [[-2.5, 0.75, 1.6]]);
}

/** Every kind's drawing, by its name in ../gasfloats.js. */
export const FLOATS = Object.freeze({ waybuoy, balloon, gasbarge, station, spentworks, flaretower });
