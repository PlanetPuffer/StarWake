// What every one of the new shapes for the Compact's capital keeps of the Talon (../final/talon.js): the slim ivory hull with
// its hangar gallery and bays, the tower, the three engines, and how its guns, emitters and fire control are stood on it.
import { hash, mix, SIDES } from '../shapes.js';
import { bay, brick, clutter, emitter, fireNode, gallery, pipes, windows } from '../parts.js';
import { dish, frames, lattice, mainBattery, pointGun, rail, slabs, tinyGun, trench } from '../final/works.js';

export const BAYS = [-18.4, -9.1, 9.1, 17.9], MOUTH = 8.1;
const inBay = (z, w = 2.01) => BAYS.some((b) => Math.abs(z - b) < w);

const FLANK = [[0, 1], [0.6, 1], [1, 0.52], [1, -0.52], [0.6, -1], [0, -1]];
/** The core: a slim keeled hull, its gallery and eight bays down its flanks. `top`, `under`: its own plate over and beneath, where no great shape hides it. */
export function* hull(k, { top = true, under = true } = {}) {
  const H = k.hull([[-27, 5.0, 4.4, 6.4, 0, -0.5], [-18, 5.0, 3.9, 6.6, 0, -0.4], [-6, 5.4, 4.0, 7.0, 0, -0.3], [10, 5.8, 4.2, 7.4, 0, -0.3], [26, 6.0, 4.3, 6.6, 0, -0.2], [35, 6.6, 4.2, 5.2, 0, 0], [40, 6.2, 3.6, 4.4, 0, 0]], { section: 'fold', smooth: true, steps: 3, ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) > 4 ? 'dark' : 'patch') });
  if (top) slabs(k, H, [-10, 35], 9, [0.14, 0.94], { rise: 0.2, salt: 40, dress: false, lugs: false });
  if (under) for (const [n, s, o] of [[11, [4.1, 4.94], { salt: 41, lap: 0.1 }], [9, [5.1, 5.9], { salt: 44, dress: false, paint: 'patch' }]]) slabs(k, H, [-26, 38], n, s, { rise: 0.3, lugs: false, ...o });
  slabs(k, H, [27, 38], 2, [1.1, 2.9], { rise: 0.3, salt: 42, lugs: false }); slabs(k, H, [27, 38], 2, [3.1, 3.9], { rise: 0.3, salt: 43, lugs: false });
  if (top) pipes(k, H, -12, 26, [1.0], { r: 0.15 });
  if (under) pipes(k, H, -20, 30, [5.02], { r: 0.2, every: 3.6 });
  yield;
  // The hangar gallery down each flank: bays, and between them a third of the deck open to its machinery.
  const keys = (d) => [[-26, 1.4, 2.4, 2.4, 5.0 - d, 0], [-22, 3.1 - d, 3.8 - d * 0.4, 3.8 - d * 0.4, 5.0, 0], [21.6, 3.1 - d, 3.8 - d * 0.4, 3.8 - d * 0.4, 5.0, 0], [29.5, 0.8, 1.6, 1.6, 5.6 - d, 0]];
  const cuts = [...BAYS.flatMap((z) => [z - 2, z + 2]), -5.8, 5.8], hole = (z, s) => s > 2 && s < 3 && (inBay(z) || Math.abs(z) < 5.8);
  const G = k.hull(keys(0), { section: FLANK, both: true, cuts, paint: (z, s) => (hole(z, s) ? null : Math.abs(s) > 4 ? 'patch' : 'body') }), I = k.hull(keys(0.9), { section: FLANK, both: true, cuts, paint: (z, s) => (s > 1 && s < 4 && Math.abs(z) < 5.8 ? 'soot' : null), ends: [null, null] });
  gallery(k, G, I, [-5.8, 5.8], [2, 3], { salt: 3, every: 1.45 });
  for (const s of SIDES) for (const [i, z] of BAYS.entries()) bay(k, s, { x: MOUTH, y: 0, z }, { salt: i, door: i === 0 || i === 3 ? 0.3 : null });
  const own = { twin: true, lugs: false };
  slabs(k, G, [-21.8, 21.4], 9, [1.08, 1.95], { ...own, rise: 0.3, salt: 60, lap: 0.06 }); slabs(k, G, [-21.8, 21.4], 9, [3.05, 3.92], { ...own, rise: 0.3, salt: 62 }); if (top) slabs(k, G, [-21.8, 21.4], 11, [0.24, 0.92], { ...own, rise: 0.14, salt: 61, dress: false });
  for (const [a, b] of [[-15.9, -11.6], [11.6, 15.4]]) { slabs(k, G, [a, b], 1, [2.06, 2.94], { ...own, rise: 0.26, salt: a, dress: false }); k.plate(G, [a + 0.5, b - 0.5], [2.45, 2.55], { rise: 0.34, both: true, paint: 'accent' }); }
  slabs(k, G, [21.9, 29], 2, [1.1, 3.9], { ...own, rise: 0.24, salt: 66 }); slabs(k, G, [-25.8, -22.1], 1, [1.1, 3.9], { ...own, rise: 0.24, salt: 67, dress: false });
  frames(k, G, [-6.3, 6.3], [1.0, 4.0], { wide: 0.7, rise: 0.55, paint: 'body' });
  trench(k, G, [-20, 20], 4.5, { salt: 12, twin: true, big: 0.5, lights: 0, every: 1.6 });
  // Its decks: a walk along the gallery's edge, tubs of small guns, lockers.
  if (top) for (const s of SIDES) {
    rail(k, [[s * 6.9, 3.95, -21], [s * 6.9, 3.95, -8]], { every: 1.45 }); rail(k, [[s * 6.9, 3.95, 5], [s * 6.9, 3.95, 20]], { every: 1.5 });
    for (const z of [-19.4, -9.6, 7.4, 17.2]) tinyGun(k, [s * 6.0, 4.1, z], [0, 1, 0], -s * 1.2);
    for (const z of [-10, 9]) tinyGun(k, [s * 5.4, -4.05, z], [0, -1, 0], s * 1.2);
  }
  if (top) clutter(k, (a, b) => [mix(3.4, 5.4, a), 3.95, mix(-6, 15, b)], 12, 71);
  return H;
}

/** The tower: four decks, each set back on the last, a bridge under a brim, masts and dishes. */
export function tower(k) {
  const S = [[0, 1], [0.6, 1], [0.86, 0.8], [1, 0.1], [0.94, -1], [0, -1]], deck = (z0, z1, w, y, h) => k.hull([[z0, w * 0.3, h * 0.2, 0.7, 0, y], [z0 + 2.4, w * 0.92, h * 0.94, 0.7, 0, y], [mix(z0, z1, 0.6), w, h, 0.7, 0, y], [z1 - 1.4, w * 0.8, h * 0.9, 0.7, 0, y], [z1, w * 0.5, h * 0.4, 0.7, 0, y]], { section: S, smooth: true, steps: 2, ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'dark') });
  const D = [[3.4, 28.4, 3.5, 4.0, 3.2], [6.6, 25.6, 2.9, 7.2, 3.0], [9.4, 22.4, 2.3, 10.2, 2.8], [11.2, 19.6, 1.7, 13.0, 2.2]].map((q) => deck(...q));
  D.forEach((d, i) => { const z0 = d.z0 + 1.0, z1 = d.z1 - 0.8, n = 5 - i; slabs(k, d, [z0, z1], n, [3.06, 3.94], { rise: 0.26, salt: 5 + i, lugs: false, dress: i < 2 }); slabs(k, d, [z0 + 0.6, z1 - 0.4], n, [1.1, 2.9], { rise: 0.2, salt: 9 + i, lugs: false, dress: false }); if (i) windows(k, d, z0 + 0.8, z1 - 0.8, 2.99, { on: 0.45, salt: 2 + i, tall: 0.05 }); });
  // The bridge: dark glass from wing to wing, brims over and under it.
  k.box([6.4, 0.4, 3.0], [0, 15.4, 13.4], { paint: 'body', both: false, nose: [0.62, 1], cut: 0.1 });
  k.box([5.6, 0.75, 2.5], [0, 15.95, 13.5], { paint: 'soot', both: false, nose: [0.62, 1], cut: 0.05 }); k.box([3.3, 0.18, 0.1], [0, 16.0, 12.2], { paint: 'vein', both: false, cut: 0 });
  k.box([6.8, 0.5, 3.6], [0, 16.55, 13.8], { paint: 'body', both: false, nose: [0.62, 0.5], cut: 0.14 }); k.box([4.6, 0.12, 0.5], [0, 16.84, 14.4], { paint: 'accent', both: false, cut: 0 });
  for (const s of SIDES) k.box([0.7, 1.0, 1.7], [s * 3.3, 15.0, 14.2], { paint: 'patch', both: false, cut: 0.14 });
  k.drum([0, 0], [[16.6, 1.0, 1.0, 'dark'], [17.5, 0.9, 0.9, 'body'], [17.6, 0.7, 0.7, 'dark'], [17.6, 0.02, 0.02, 'dark']], { stand: [0, 15.2], seg: 12, both: false });
  k.box([4.6, 0.4, 0.6], [0, 17.8, 15.1], { paint: 'body', both: false, nose: [1, 0.7], cut: 0.1 });
  lattice(k, [0, 15.0, 17.6], 7.4, { rake: 0.2, r: 0.18 });
  dish(k, [0, 12.9, 21.0], 1.1, { yaw: Math.PI, pitch: 0.5 }); dish(k, [1.5, 9.9, 24.0], 0.8, { yaw: Math.PI - 0.6, pitch: 0.4 });
  for (const s of SIDES) tinyGun(k, [s * 1.9, 10.4, 8.4], [0, 1, 0], -s * 0.6);
}

/** An engine whose mouth is `r` across its half at [x, 0, 45]: a nacelle in long petals over a dark drum, a blue ring round its mouth. */
export function engine(k, x, r, long) {
  const z = 45, N = k.hull([[z - long, r * 0.3, r * 0.3, r * 0.3, x, 0], [z - long * 0.62, r * 1.08, r * 1.1, r * 1.1, x, 0], [z - r * 1.15, r * 1.22, r * 1.24, r * 1.24, x, 0], [z - r * 0.62, r * 1.08, r * 1.1, r * 1.1, x, 0]], { section: 'round', smooth: true, steps: 3, ends: ['body', 'dark'], paint: 'dark' });
  for (let i = 0; i < 8; i++) for (const e of [1, -1]) { const S = (a, b) => (e > 0 ? [i + a, i + b] : [-i - b, -i - a]); k.plate(N, [z - long * 0.9, z - long * 0.56], S(0.06, 0.94), { rise: 0.12, paint: 'body' }); k.plate(N, [z - long * 0.54, z - r * 1.4], S(0.06, 0.94), { rise: 0.24, lift: 0.36, paint: i % 3 === 1 ? 'patch' : 'body' }); k.plate(N, [z - r * 1.3, z - r * 1.0], S(0, 1), { rise: 0.3, paint: 'accent' }); k.plate(N, [z - r * 0.95, z - r * 0.7], S(0.1, 0.9), { rise: 0.16, paint: 'metal' }); }
  k.bell([x, 0, z], r, r, { both: false, still: true, seg: 22 });
}
/** What is between the engines: a bulkhead, its ribs and vents, feeds to each nacelle. */
export function stern(k) {
  const B = k.hull([[36, 7.2, 3.4, 3.4, 0, 0], [40.6, 7.6, 3.4, 3.4, 0, 0], [41.8, 6.8, 2.7, 2.7, 0, 0]], { section: 'belt', ends: [null, 'dark'], paint: 'dark' });
  slabs(k, B, [36.4, 40.4], 1, [1.1, 5.9], { rise: 0.22, lugs: false, dress: false }); slabs(k, B, [36.4, 40.4], 1, [0.1, 0.9], { rise: 0.22, lugs: false, dress: false });
  k.box([1.4, 4.2, 1.2], [3.1, 0, 42], { paint: 'patch', cut: 0.2 }); for (let i = 0; i < 4; i++) brick(k, [1.0, 0.16, 0.3], [3.1, -1.3 + i * 0.86, 42.62], 'dark', true);
  for (const s of SIDES) for (const y of [-1, 1]) k.rod([s * 3.1, y * 1.7, 42.3], [s * 4.6, y * 0.9, 43.2], 0.24, { seg: 5, paint: 'metal' });
}

/** What stands on it: the batteries, small guns, emitters and fire control of `batteries` and `parts`. */
export function* stand(k, batteries, parts) {
  for (const g of batteries) { mainBattery(k, 'compact', g); yield; }
  for (const p of parts) {
    if (p.kind === 'pdturret') pointGun(k, 'compact', p.pos, p.normal, 0.78, -Math.sign(p.pos[0]) * 0.5);
    if (p.kind === 'emitter') emitter(k, p.pos, p.normal);
    if (p.kind === 'firenode') fireNode(k, p.pos, p.normal);
  }
  yield;
}
