// E2, the Kraken again: a squid's outline in armour. It swims mantle first (-z), one great arrowhead before a full hull, a lit
// eye under a brow on each side; behind its head (+z) four arms: at its sides two crushers, each a great cupped
// hand, that shut into the round of its stern; over and under it two long flat ones with a hooked head.
import { EMBER, beam, from, grille, knuckle, lay, lerp } from './shapes.js';
import { shell } from '../../../src/gen/shipkit/growparts.js';
import { LENS } from './d1-ray.js';

const ROUND = [[0, 1], [0.38, 0.92], [0.72, 0.68], [0.94, 0.32], [1, 0], [0.92, -0.4], [0.62, -0.84], [0, -1]];
/** Plates over a tapered length: back, belly and both flanks, from `a` to `b`. */
function clad(k, at, a, b, { rise = 0.16, paint = 'body', n = 6 } = {}) {
  const o = { rise, sink: 0.08, nu: n, cut: 0.02, paint };
  lay(k, at, [[a, -3.3], [b, -3.3], [b, 3.3], [a, 3.3]], { ...o, nv: 8 });
  for (const m of [1, -1]) lay(k, at, [[a + 0.2, 3.7 * m], [b - 0.2, 3.7 * m], [b - 0.2, 6.9 * m], [a + 0.2, 6.9 * m]], { ...o, nv: 4, rise: rise * 0.7 });
}
const tube = (k, keys, o = {}) => k.hull(keys, { section: ROUND, smooth: true, steps: 5, both: false, paint: 'dark', ends: ['dark', 'dark'], ...o }).at;
export const SHOULDER = [5.6, 0, 5.6], LINE = [0, 2.7, 6.2], CR = 9, PA = 10;

function body(k) {
  const at = k.hull([[-25, 0.15, 0.12, 0.12], [-21, 2.4, 1.2, 1.05], [-14, 5.4, 2.7, 2.2], [-6, 7.6, 3.7, 3.0], [0, 7.9, 3.9, 3.2], [4.5, 7.0, 3.5, 3.0], [7.4, 5.0, 2.8, 2.5]], { section: ROUND, smooth: true, steps: 5, paint: 'dark', ends: ['dark', 'dark'] }).at;
  for (const m of [1, -1]) {
    const o = { rise: 0.26, sink: 0.1, cut: 0.02, nu: 8 };
    lay(k, at, [[-23.6, 0.12 * m], [-9.2, 0.12 * m], [-10.4, 3.7 * m], [-22.6, 3.6 * m]], { ...o, nv: 6 });
    lay(k, at, [[-8.9, 0.12 * m], [6.2, 0.12 * m], [4.6, 2.6 * m], [-9.9, 2.8 * m]], { ...o, nv: 6, rise: 0.36 });
    lay(k, at, [[-22.4, 4.1 * m], [-8.4, 4.1 * m], [-8.4, 6.9 * m], [-23, 6.9 * m]], { ...o, nv: 4 });
    lay(k, at, [[-8.1, 4.75 * m], [5.4, 4.75 * m], [5.4, 6.9 * m], [-8.1, 6.9 * m]], { ...o, nv: 4 });
    // The eye: a long lens of light let in under the brow.
    lay(k, at, [[-7.8, 3.1 * m], [1.8, 2.95 * m], [2.2, 4.5 * m], [-7.4, 4.5 * m]], { ...o, nv: 3, rise: 0.06, paint: 'soot' });
    lay(k, at, [[-6, 3.55 * m], [0.4, 3.3 * m], [1.0, 4.15 * m], [-3.8, 4.2 * m]], { ...o, nv: 3, rise: 0.16, paint: 'heat', edge: 'heat' });
    lay(k, at, [[-8.6, 2.85 * m], [5.2, 2.65 * m], [2.8, 3.2 * m], [-6.8, 3.5 * m]], { ...o, nv: 2, rise: 0.9, sink: 0.3 });
  }
  // Three gills a side, let into the plate behind the brow.
  for (const m of [1, -1]) for (const z of [-7.2, -5.4, -3.6]) grille(k, at, z, 1.55 * m, 1.1, 0.42, 1.1);
  // Behind the head: the bell it swims by, in the middle of the arms, and the pins they turn on.
  k.bell([0, 0, 8.4], 2.1, 1.7, { seg: 20, still: true });
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 2 * Math.PI, p = (q, z) => [Math.sin(a) * q * 1.25, Math.cos(a) * q, z]; beam(k, [p(2.35, 7.2), p(2.5, 8.3), p(2.2, 9.6)], [[1.3, 0.5], [1.2, 0.45], [0.5, 0.2]], { paint: i % 2 ? 'metal' : 'body', side: [Math.cos(a), -Math.sin(a), 0] }); }
  for (const m of [1, -1]) { knuckle(k, [SHOULDER[0] * m, -1.9, SHOULDER[2]], [SHOULDER[0] * m, 1.9, SHOULDER[2]], 1.5); knuckle(k, [-1.3, LINE[1] * m, LINE[2]], [1.3, LINE[1] * m, LINE[2]], 0.95, { both: false }); }
}
/** The arrowhead: one broad fin a side, two plates over it. */
const FIN = [[2, 0, -22, -4.6, 1.6], [7, 0, -18.6, -4.4, 1.3], [12.6, 0, -13.2, -3.6, 0.85], [18.4, 0, -6.2, -2.2, 0.24]];
const fin = from([2, 0, -13], (k) => {
  const w = k.wing(FIN, { both: false, paint: 'dark' });
  for (const s of [1, -1]) { lay(k, (x, c, off) => w(x, c, s, off), [[4.4, 0.05], [17.4, 0.08], [17.4, 0.6], [4.4, 0.6]], { nu: 6, nv: 3, rise: 0.14, sink: 0.06, cut: 0.02 }); lay(k, (x, c, off) => w(x, c, s, off), [[4.4, 0.63], [17.4, 0.65], [17.4, 0.94], [4.4, 0.95]], { nu: 6, nv: 2, rise: 0.1, sink: 0.06, cut: 0.02, paint: 'accent' }); }
});
/** A crusher's upper length, and its hand: one great cupped shell, its hollow red; two of them shut are the round stern of it. */
const crushUpper = (k) => { clad(k, tube(k, [[-1.8, 1.8, 1.7, 1.7], [0.8, 3.1, 2.9, 2.8], [4.4, 2.9, 2.7, 2.6], [CR, 2.0, 1.95, 1.9]]), 0.5, 7.4, { rise: 0.24 }); knuckle(k, [0, -1.9, CR], [0, 1.9, CR], 1.3); };
const HAND = [[1, 1.2, 1.5], [3.6, 2.7, 3.5], [8, 3.6, 4.9], [12, 3.3, 4.6], [15.4, 1.9, 3.0], [17.4, 0.4, 1.0]]; // [z, how deep its shell, half its height]
const PALM = -3.6; // where its rim lies in, from the arm's own line
const hand = (k) => {
  clad(k, tube(k, [[-1.1, 1.3, 1.4, 1.4], [0.6, 1.6, 1.8, 1.7], [2.6, 1.5, 1.9, 1.8]]), 0.1, 2.2, { rise: 0.18 });
  const z0 = HAND[0][0], z1 = HAND.at(-1)[0], of = (z) => { let i = 0; while (i < HAND.length - 2 && z > HAND[i + 1][0]) i++; const [a, b] = [HAND[i], HAND[i + 1]], t = (z - a[0]) / (b[0] - a[0]), e = t * t * (3 - 2 * t); return [1, 2].map((n) => a[n] + (b[n] - a[n]) * e); };
  const back = (z, v, off) => { const [d, h] = of(z), a = (v * Math.PI) / 2; return [PALM + Math.cos(a) * (d + 1.7 + off), Math.sin(a) * (h + off), z]; };
  const rows = Array.from({ length: 13 }, (_, i) => z0 + ((z1 - z0) * i) / 12), cols = Array.from({ length: 11 }, (_, i) => -1 + i / 5);
  shell(k, rows.map((z) => cols.map((v) => back(z, v, 0))), [PALM - 1, 0, 8], 0.7, { paint: () => 'dark', inner: 'dark', edge: 'metal' });
  for (const [a, b] of [[-0.97, -0.03], [0.03, 0.97]]) lay(k, back, [[z0 + 0.7, a], [z1 - 1.5, a], [z1 - 1.5, b], [z0 + 0.7, b]], { nu: 9, nv: 6, rise: 0.2, sink: 0.05, cut: 0.02 });
  // Its rim, thick and bare, and three ribs across its hollow.
  for (const v of [-1, 1]) beam(k, Array.from({ length: 13 }, (_, i) => { const [x, y, z] = back(lerp(z0, z1, i / 12), v, 0); return [x + 0.1, y * 0.98, z]; }), [[0.55, 0.7], [0.8, 0.9], [0.5, 0.6]], { paint: 'accent' });
  k.rod([PALM + 1.6, 0, z1 - 1.7], [PALM + 1.9, 0, z1 + 0.5], 1.5, { r1: 0.5, seg: 12, paint: 'metal', both: false });
  for (const z of [4.6, 8, 11.4]) beam(k, Array.from({ length: 9 }, (_, i) => back(z, -0.9 + (1.8 * i) / 8, -0.85)), [[0.6, 0.6]], { paint: 'metal', side: [0, 0, 1] });
  // What it claps with: a lens of heat in the hollow of the palm.
  { const [x, , z] = back(8, 0, -0.7); k.rod([x + 0.3, 0, z], [x - 0.5, 0, z], 1.9, { r1: 1.6, seg: 18, paint: 'metal', both: false }); k.rod([x - 0.45, 0, z], [x - 0.62, 0, z], 1.35, { seg: 18, paint: 'heat', both: false }); }
};
const flat = (k, keys, a, b) => {
  const at = k.hull(keys, { section: LENS, smooth: true, steps: 5, both: false, paint: 'dark', ends: ['dark', 'dark'] }).at;
  lay(k, at, [[a, -3.7], [b, -3.7], [b, 3.7], [a, 3.7]], { rise: 0.12, sink: 0.05, nu: 7, nv: 6, cut: 0.02 });
  for (const m of [1, -1]) lay(k, at, [[a, 4.3 * m], [b, 4.3 * m], [b, 6.95 * m], [a, 6.95 * m]], { rise: 0.1, sink: 0.05, nu: 7, nv: 3, cut: 0.02 });
};
/** A long arm: a flat length, and a flat blade as long again, a hooked head at its end. */
const longUpper = (k) => { flat(k, [[-0.9, 1.1, 0.8, 0.8], [1.4, 2.1, 1.2, 1.05], [6, 1.8, 0.95, 0.9], [PA, 1.2, 0.65, 0.6]], 0.7, PA - 1.2); knuckle(k, [-1.05, 0, PA], [1.05, 0, PA], 0.62, { both: false }); };
const longFore = (k) => { flat(k, [[-0.6, 0.9, 0.5, 0.5], [2, 1.5, 0.66, 0.6], [8, 1.2, 0.55, 0.5], [12, 1.0, 0.45, 0.4]], 0.7, 11.6); k.hull([[11.6, 1.0, 0.45, 0.45], [13.4, 2.1, 0.6, 0.5], [19, 0.08, 0.06, 0.06]], { section: LENS, smooth: true, steps: 4, both: false, paint: 'accent', ends: ['dark', 'accent'] }); };

const pieces = { body: { draw: body, wounds: [[2.4, 3.4, -5], [-3, 2.6, -14], [3, 2.8, 2]] } };
for (const [side, m] of [['R', 1], ['L', -1]]) Object.assign(pieces, {
  [`fin${side}`]: { draw: fin, at: [2 * m, 0, -13], on: 'body', flip: m < 0, wounds: [[7, 0.6, 3]] },
  [`arm${side}`]: { draw: crushUpper, at: [SHOULDER[0] * m, SHOULDER[1], SHOULDER[2]], on: 'body', flip: m < 0, wounds: [[0, 2.4, 4]] },
  [`hand${side}`]: { draw: hand, at: [0, 0, CR], on: `arm${side}`, wounds: [[0.5, 3, 7]] },
});
for (const [side, m] of [['T', 1], ['B', -1]]) Object.assign(pieces, { // over its back, and the same under it
  [`long${side}`]: { draw: longUpper, at: [0, LINE[1] * m, LINE[2]], stood: [0, 0, m > 0 ? 0 : Math.PI], on: 'body', wounds: [[0, 0.9, 5]] },
  [`tip${side}`]: { draw: longFore, at: [0, 0, PA], on: `long${side}`, wounds: [[0, 0.5, 6]] },
});
/** A crusher's stances, `[out, up, bend, cup]`, and a long arm's, `[up, aside, bend]`, in radians: away from the middle line, across it, and its second length turned in again; `cup` the hand turned in. */
export const CRUSH = { shut: [0.0, 0, 0.06, 0], ready: [0.95, 0, 0.75, 0], wide: [1.5, 0, 0.1, 0], clap: [0.55, 0, 0.75, 0], reach: [0.4, 0, 0.3, 0], hug: [0.75, 0, 1.3, 0] };
export const LONG = { shut: [-0.02, 0, 0.0], ready: [0.7, 0, 0.55], wide: [1.25, 0, 0.2], hug: [0.55, 0, 1.0], back: [1.5, 0, -0.5] };
/** `crush` and `long`, a stance for both of a pair, or `crushR`, `crushL`, `longT`, `longB`. `wave`, `beat` its fins. `lost` pieces gone, by name. */
function pose({ crush = CRUSH.shut, crushR = crush, crushL = crush, long = LONG.shut, longT = long, longB = long, wave = 0, beat = 0, lost = [] }, p) {
  for (const [s, c] of [['R', crushR], ['L', crushL]]) {
    p[`fin${s}`].rotation.set(0, 0, 0.3 * Math.sin(beat) * wave);
    p[`arm${s}`].rotation.set(-c[1], c[0], 0, 'YXZ');
    p[`hand${s}`].rotation.set(0, -c[2], c[3]);
  }
  for (const [s, o] of [['T', longT], ['B', longB]]) { p[`long${s}`].rotation.set(-o[0], o[1], 0, 'YXZ'); p[`tip${s}`].rotation.set(o[2], 0, 0); }
  for (const name of lost) p[name].visible = false;
}
export const KRAKEN3 = {
  name: 'E2, the Kraken', pieces, pose, unit: 10, origin: true, moving: true, radius: 60, flame: 10, wound: 2.6, base: { crush: CRUSH.shut, long: LONG.shut, wave: 0.2, beat: 0.6, burn: 1.4, heat: 0.3 },
  palette: EMBER,
  paints: { body: 0x8d9f98, accent: 0xa8552f, patch: 0x70807b, dark: 0x23292b, metal: 0x6d7877, glass: 0x0a1118, soot: 0x07080a, fire: 0xffb050, lamp: 0xffb050, flesh: 0x5a3a2e, vein: 0xffa040, mark: 0xa8552f, heat: 0xff9a3c },
};
/** The middle of a hand's hollow, in the piece `hand`; the head of a long arm, in the piece `tip`. */
export const HOLLOW = [PALM + 1, 0, 8], HEAD = [0, 0, 18.4];
/** A hand by itself, flying on the small jet in its wrist. */
export const FLYER = { name: 'a thrown hand', pieces: { hand: { draw: (k) => k.turned(([x, y, z]) => [x + 1.6, y, z - 8], () => hand(k)) } }, pose() {}, unit: 10, origin: true, base: { heat: 0.7 }, palette: EMBER, paints: KRAKEN3.paints };
