// The heavy lifters that let a walker down in a siege, for their pictures only (docs/superpowers/specs/2026-12-26-ground-war-design.md, section 13c): each navy's
// kin to its dropship (src/gen/shipkit/dropships.js) and built round its load. The Hegemony's is a back of armour with a brow and teeth, its load in four toothed
// claws under its belly; the Compact's two hulls with the load between them on cables of light, on six ringed fans. Drawn in the world's units, forward -z,
// y 0 the belly; the walker hangs under that (`HUNG`). One dial, `act`: 0 its load drawn up and held, 1 let go.
import { DROPSHIP_PAINTS } from '../../../src/gen/palettes.js';
import { TAU, beam, slab } from '../../../src/gen/shipkit/groundparts.js';
import { bench, ease, posed, tracker } from '../../../src/gen/shipkit/vehicleparts.js';

const UNIT = 4;
const OUT = [[0, 1], [0.58, 1], [0.92, 0.6], [1, 0.05], [0.9, -0.6], [0.7, -1], [0, -1]];
/** A course of armour on hull `h` between stations s0 and s1: `runs` of [from z, to z, paint], each lapped like a tile, on both sides. */
const courses = (b, h, s0, s1, runs, o = {}) => { for (const [z0, z1, paint = 'body'] of runs) b.plate(h, [z0, z1], [s0, s1], { rise: 0.7, lift: 1.3, both: true, paint, ...o }); };
/** Runs of armour from z0 to z1, `n` of them, a gap between each; every `third` in the second paint. */
const runs = (z0, z1, n, third = 3, gap = 0.9) => Array.from({ length: n }, (_, i) => { const l = (z1 - z0) / n; return [z0 + i * l, z0 + (i + 1) * l - gap, i % third === 1 ? 'patch' : 'body']; });

// ---------- the Hegemony's ----------
/** Where each claw takes the walker's hoop, where each engine stands, and how far down a claw's hand is. */
const CLAWS = [[47, -17], [41, 29]], ARMS = [-84, 82], PODS = 88, D = -42;

function spine(b) {
  const { hull, plate, box, bl, vent, row, rod, pair, detail } = b;
  const h = hull([[-104, 27, 20, 20, 0, 36], [-60, 30, 25, 26, 0, 36], [70, 30, 25, 26, 0, 36], [104, 25, 20, 20, 0, 38], [126, 17, 13, 13, 0, 40]], { section: OUT, paint: 'dark', ends: ['dark', 'dark'], steps: 1 });
  courses(b, h, 0.04, 0.96, runs(-100, 122, 11)); courses(b, h, 1.05, 1.95, runs(-102, 120, 9, 4)); courses(b, h, 2.05, 2.95, runs(-98, 118, 10, 3)); courses(b, h, 3.05, 3.95, runs(-96, 112, 7, 9)); courses(b, h, 4.05, 4.9, runs(-92, 104, 6, 2));
  for (const z of [-52, 48]) hull([[z - 6, 31.6, 26.6, 26.6, 0, 36], [z - 4.6, 33.4, 28.4, 28, 0, 36], [z + 4.6, 33.4, 28.4, 28, 0, 36], [z + 6, 31.6, 26.6, 26.6, 0, 36]], { section: OUT, steps: 1, ends: ['dark', 'dark'], paint: (z1, s) => (Math.abs(s) > 5 ? 'dark' : 'accent') });
  detail(() => { for (const z of [-84, -30, 0, 26, 70]) { bl([5, 1.6, 9], [9, 61.8, z], { paint: z % 4 ? 'patch' : 'dark', cut: 0.5 }); vent([9, 5], [29.6, 40, z], { rot: [0, -Math.PI / 2, 0], slats: 4, deep: 0.8 }); } });
  row([29.4, 32, -56], [29.4, 32, 66], 17, [0.8, 1.5, 3.2], 'lamp');
  // Along its belly: the trough its load is drawn up into, lit, and the three winches either side.
  bl([34, 2, 150], [0, 9.4, 0], { paint: 'soot' }); pair((s) => { slab(b, [[-78, 10], [-78, -2], [-70, -6], [70, -6], [78, -2], [78, 10]], s * 19, s * 23, { paint: 'patch', ends: ['body', 'dark'] }); });
  bl([1.2, 1.6, 140], [18.2, 2, 0], { paint: 'lamp' });
  for (const z of WINCH.map(([, q]) => q)) { rod([12, 5, z], [28, 5, z], 5.4, { both: true, seg: 14, paint: 'metal' }); rod([26.6, 5, z], [30, 5, z], 7, { both: true, seg: 14, paint: 'accent' }); rod([29.8, 5, z], [30.6, 5, z], 3.4, { both: true, seg: 10, paint: 'lamp' }); rod([11, 5, z], [13, 5, z], 7, { both: true, seg: 14, paint: 'dark' }); }
  box([20, 9, 26], [0, 38, 128], { both: false, cut: 3, nose: [1, 1], tail: [0.8, 0.7] }); vent([15, 6], [0, 38, 141.4], { rot: [0, Math.PI, 0], slats: 4, deep: 1 });
  plate(h, [88, 100], [-1.98, 1.98], { rise: 1.8, paint: 'accent' });
}
const WINCH = [[20, -56], [20, 0], [20, 56]];
/** Its head: Jaws' own blunt snout, brow and lit windows, and a heavy lip with teeth that stands over its load. */
function head(b) {
  const { hull, box, bl, pair, detail, rod } = b;
  const h = hull([[-150, 22, 8, 7, 0, 33], [-144, 29, 15, 12, 0, 35], [-122, 36, 24, 17, 0, 37], [-100, 38, 27, 19, 0, 38], [-93, 34, 24, 18, 0, 38]], { section: OUT, steps: 1, paint: 'dark', ends: ['dark', 'dark'] });
  courses(b, h, 0.04, 0.96, [[-138, -124], [-123, -110, 'patch'], [-109, -96]], { rise: 1.1, lift: 1.9 }); courses(b, h, 1.05, 1.95, [[-143, -121], [-120, -97]], { rise: 1.1, lift: 1.9 }); courses(b, h, 2.05, 2.95, [[-141, -118, 'patch'], [-117, -97]], { rise: 1.1, lift: 1.9 }); courses(b, h, 3.05, 3.95, [[-138, -97]], { rise: 1, lift: 1.7 });
  // The brow, the dark face under it, nine lit windows.
  slab(b, [[-152, 51], [-150, 48.4], [-136, 54], [-124, 60], [-124, 64], [-131, 64]], -27, 27, { paint: 'body', ends: ['patch', 'patch'] });
  bl([48, 9, 5], [0, 47.4, -143], { paint: 'dark', rot: [0.5, 0, 0], both: false }); for (const x of [0, 5.4, 10.8, 16.2, 21.6]) bl([3.9, 3.8, 2], [x, 47.4, -145.8], { paint: 'lamp', rot: [0.5, 0, 0], both: x > 0 });
  bl([12, 1.4, 14], [0, 64.6, -127], { paint: 'accent', both: false });
  // The lip and its teeth, up and down.
  box([54, 7, 8], [0, 27, -150], { both: false, paint: 'accent', cut: 1.6 }); box([46, 6, 7], [0, 16.6, -145], { both: false, paint: 'patch', cut: 1.5 }); bl([44, 5, 3], [0, 22, -144], { paint: 'soot', both: false }); bl([40, 1.2, 1], [0, 22, -146], { paint: 'lamp', both: false });
  pair((s) => { for (const [x, w] of [[5, 6], [13, 6], [21, 5]]) { beam(b, [[s * x, 25, -151], [s * x, 21, -151], [s * x, 17.4, -150.4]], [[w, 4], [w * 0.8, 3], [w * 0.34, 1.6]], { paint: 'patch', side: [1, 0, 0], ends: ['patch', 'patch'] }); } });
  detail(() => { rod([14, 62, -112], [17, 78, -106], 0.7, { both: true, paint: 'metal', seg: 5 }); bl([6, 4, 9], [24, 60, -106], { paint: 'patch', cut: 1 }); });
}
/** An arm across its back at each end, and a great lift engine at each of its four ends: a hot grille under it, another behind. */
function lifts4(b) {
  const { hull, plate, box, bl, vent, rod, row } = b;
  for (const z of ARMS) {
    box([124, 17, 30], [0, 46, z], { both: false, cut: 4, paint: 'dark' });
    for (const [x, w, p] of [[38, 13, 'body'], [53, 14, 'patch'], [65, 9, 'accent']]) box([w, 19.6, 33], [x, 46, z], { cut: 4.4, paint: p });
    beam(b, [[24, 18, z], [66, 38, z]], [[9, 9], [7, 8]], { paint: 'patch', side: [0, 0, 1] }); beam(b, [[-24, 18, z], [-66, 38, z]], [[9, 9], [7, 8]], { paint: 'patch', side: [0, 0, 1] });
    const y = 42, h = hull([[z - 36, 13, 10, 12, PODS, y], [z - 31, 19, 17, 19, PODS, y], [z + 20, 20, 19, 22, PODS, y], [z + 33, 16, 15, 16, PODS, y], [z + 37, 13, 12, 12, PODS, y]], { section: OUT, steps: 1, both: true, ends: ['dark', 'dark'], paint: 'dark' });
    courses(b, h, 0.04, 0.96, runs(z - 30, z + 32, 4, 2)); courses(b, h, -0.96, -0.04, runs(z - 30, z + 32, 4, 2)); for (const e of [1, -1]) { const s = (a, c) => (e > 0 ? [a, c] : [-c, -a]); for (const [a, c, n] of [[1.05, 1.95, 3], [2.05, 2.95, 4], [3.05, 3.95, 3]]) courses(b, h, ...s(a, c), runs(z - 30, z + 32, n, 2)); }
    plate(h, [z + 8, z + 15], [-3.9, 3.9], { rise: 1.7, both: true, paint: 'accent' });
    bl([25, 20, 2], [PODS, y, z - 37], { paint: 'accent' }); bl([21, 16, 2.4], [PODS, y, z - 37.4], { paint: 'soot' }); for (const q of [-7.8, -2.6, 2.6, 7.8]) bl([2, 16.6, 3], [PODS + q, y, z - 38], { paint: 'patch' }); bl([21, 2.4, 3.4], [PODS, y, z - 38.2], { paint: 'body' }); vent([20, 16], [PODS, y, z + 37.6], { rot: [0, Math.PI, 0], slats: 4, deep: 2, frame: 'metal' });
    // What it stands on in the air: two hot mouths under each.
    for (const q of [-15, 13]) { box([33, 7, 24], [PODS, 19.6, z + q], { cut: 2, paint: 'metal' }); vent([27, 18], [PODS, 15.8, z + q], { rot: [-Math.PI / 2, 0, 0], slats: 5, deep: 2.4, frame: 'dark' }); }
    rod([PODS, 60, z - 14], [PODS, 68, z - 13], 5, { both: true, seg: 12, paint: 'dark' }); rod([PODS, 67.6, z - 13], [PODS, 69, z - 12.8], 5.8, { both: true, seg: 12, paint: 'accent' }); row([PODS + 19.4, 42, z - 24], [PODS + 20.2, 42, z + 16], 5, [0.8, 1.8, 4], 'lamp');
  }
}
/** The four claws that hold its load by the hoop: an arm down out of the trough's side, an outer and an inner fang that open (`act`). */
function claws(b) {
  const { move, rod, box } = b;
  for (const [x, z] of CLAWS) for (const s of [1, -1]) {
    rod([s * 24, 8, z], [s * 34, 8, z], 8, { both: false, seg: 14, paint: 'accent' }); rod([s * 33.6, 8, z], [s * 34.8, 8, z], 4.4, { both: false, seg: 12, paint: 'dark' });
    beam(b, [[s * 28, 9, z], [s * (x + 9), -6, z], [s * (x + 3), D + 3, z]], [[15, 11], [15, 12], [12, 9]], { paint: 'patch', side: [0, 0, 1] }); beam(b, [[s * 34, 14, z], [s * (x + 15), -5, z], [s * (x + 9), D + 10, z]], [[8, 3], [9, 4], [7, 3]], { paint: 'patch', side: [0, 0, 1] });
    rod([s * (x + 13), -6, z - 8.4], [s * (x + 13), -6, z + 8.4], 4, { both: false, seg: 12, paint: 'accent' }); for (const q of [6, -6]) rod([s * 22, 2, z + q], [s * (x - 2), D + 12, z + q], 1.7, { both: false, seg: 8, paint: 'metal' });
    box([12, 7, 17], [s * (x + 1), D, z], { both: false, paint: 'dark', cut: 1.6 });
    for (const [e, long] of [[1, 24], [-1, 20]]) move([s * (x + e * 5), D - 1, z], posed((turn, _, st) => { turn[2] = s * e * 0.72 * ease(st.act, 0.2, 0.7); }), () => {
      const X = (q) => s * (x + e * q);
      rod([X(5), D - 1, z - 8.6], [X(5), D - 1, z + 8.6], 3.6, { both: false, seg: 12, paint: 'accent' });
      beam(b, [[X(5), D - 1, z], [X(14), D - 9, z], [X(12), D - 1 - long, z], [X(4), D - 7 - long, z]], [[13, 7], [12, 7], [9, 6], [4, 2.6]], { paint: 'patch', side: [0, 0, 1], ends: ['dark', 'patch'] });
      beam(b, [[X(16), D - 6, z], [X(17.4), D - 12, z], [X(15.4), D - long, z]], [[6, 2], [6, 2.4], [4, 1.6]], { paint: 'accent', side: [0, 0, 1] });
    });
  }
}
/** Its bridge aft on its back, stepped like Jaws', funnels behind it, and a light gun before and behind. */
function works(b) {
  const { hull, box, bl, rod, row, detail } = b;
  const low = hull([[62, 15, 1, 3, 0, 62], [67, 19, 10, 3, 0, 62], [96, 19, 11, 3, 0, 62], [103, 13, 5, 3, 0, 62]], { section: 'belt', paint: 'patch' }); b.plate(low, [70, 92], [0.1, 1.8], { rise: 1, both: true });
  box([25, 11, 22], [0, 78, 80], { both: false, cut: 3, nose: [0.92, 0.9] }); box([29, 3, 25], [0, 85, 80], { both: false, cut: 1, paint: 'accent' });
  bl([23, 3.2, 1.6], [0, 79.4, 68.6], { paint: 'lamp', both: false }); row([12.4, 79.4, 74], [12.4, 79.4, 88], 4, [0.9, 3, 2.8], 'lamp');
  for (const z of [97, 107]) { rod([8, 60, z], [8, 84 - (z - 97) * 0.5, z + 3], 4, { both: true, seg: 12, paint: 'dark' }); rod([8, 81 - (z - 97) * 0.5, z + 2.7], [8, 85 - (z - 97) * 0.5, z + 3.2], 4.8, { both: true, seg: 12, paint: 'accent' }); }
  detail(() => { rod([0, 86, 84], [0, 112, 87], 0.8, { both: false, paint: 'metal', seg: 5 }); bl([12, 0.8, 1], [0, 104, 86], { paint: 'metal', both: false }); bl([1.6, 1.6, 1.6], [0, 112.6, 87], { paint: 'lamp', both: false }); });
  for (const z of [-74, 30]) { rod([0, 59, z], [0, 64, z], 9, { both: false, seg: 18, paint: 'dark' }); tracker(b, [0, 64, z], 6, [0.7, 0.6]); }
}

// ---------- the Compact's ----------
const HX = 80, FANS = [[-92, 27], [0, 27], [92, 27]], FX = 134, GIRDERS = [-72, 0, 72];
const SHELL = [[0, 1], [0.52, 1], [0.84, 0.66], [1, 0.02], [0.92, -0.5], [0.52, -1], [0, -1]];
/** Its two hulls: armour in courses, a prow in two halves with a light between them. */
function twins(b) {
  const { hull, plate, bl, vent, row, box } = b, y = 14, both = { both: true, section: SHELL, steps: 1 };
  const h = hull([[-112, 13, 15, 12, HX, y], [-96, 18, 20, 17, HX, y], [-40, 21, 23, 20, HX, y], [60, 21, 23, 20, HX, y], [104, 17, 19, 16, HX, y], [126, 11, 12, 10, HX, y]], { ...both, paint: 'dark', ends: ['dark', 'dark'] });
  for (const e of [1, -1]) { const s = (a, c) => (e > 0 ? [a, c] : [-c, -a]); for (const [a, c, n, t] of [[0.04, 0.96, 9, 4], [1.05, 1.95, 7, 3], [2.05, 2.95, 8, 5], [3.05, 3.95, 6, 2], [4.05, 4.95, 7, 3]]) courses(b, h, ...s(a, c), runs(-110, 124, n, t)); }
  for (const z of [-36, 36]) plate(h, [z - 4, z + 4], [-4.9, 4.9], { rise: 2.2, both: true, paint: 'accent' });
  const up = hull([[-141, 4, 3, 2, HX, 19], [-134, 8, 9, 3, HX, 19], [-120, 13, 13, 3.4, HX, 18], [-108, 15, 15, 3.6, HX, 17]], { ...both, ends: ['patch', 'dark'], paint: 'body' }); plate(up, [-131, -111], [0.05, 0.95], { rise: 1, both: true, paint: 'accent' });
  hull([[-137, 4, 2, 3, HX - 1, 8], [-130, 9, 2.6, 9, HX, 8], [-108, 14, 3, 13, HX, 9]], { ...both, ends: ['patch', 'dark'], paint: 'patch' }); bl([15, 3.2, 22], [HX, 12.6, -120], { paint: 'lamp' });
  row([HX + 21.6, 18, -52], [HX + 21.6, 18, 60], 12, [0.8, 1.6, 4], 'lamp'); row([HX - 21.6, 18, -64], [HX - 21.6, 18, 64], 9, [0.8, 1.8, 5], 'lamp');
  vent([15, 15], [HX, y + 1, 126.6], { rot: [0, Math.PI, 0], slats: 4, deep: 1.6, frame: 'metal' }); for (const z of [-60, 10, 70]) box([15, 3, 17], [HX, y + 24, z], { cut: 1, paint: 'patch' });
}
/** One of its six fans, flat, on the end of its arm: a ring in armoured lengths, light round its mouth, blades over it. */
function fans(b) {
  const { move, box, drum, bl } = b;
  for (const [z, r] of FANS) {
    const y = 14, d = 15;
    box([FX - r - HX - 4, 11, 24], [(FX - r + HX + 8) / 2, y, z], { cut: 3, paint: 'dark' }); box([9, 14, 28], [FX - r - 3.5, y, z], { cut: 3, paint: 'accent' });
    const row = (q, w, paint) => [y + q * d, r * w, r * w, paint];
    drum([FX, 0], [row(-0.5, 0.84, 'lamp'), row(-0.56, 0.9, 'lamp'), row(-0.42, 1.0, 'dark'), row(-0.1, 1.05, 'dark'), row(0.34, 1.03, 'dark'), row(0.5, 0.96, 'accent'), row(0.5, 0.88, 'accent'), row(0.4, 0.86, 'lamp'), row(0.2, 0.85, 'dark'), row(-0.5, 0.84, 'dark')], { seg: 40, both: true, stand: [0, z] });
    for (let i = 0; i < 10; i++) { const a0 = ((i + 0.06) / 10) * TAU, a1 = ((i + 0.94) / 10) * TAU, m = (a0 + a1) / 2, w = 2 * Math.sin((a1 - a0) / 2) * r * 1.05; bl([w, d * 0.74, 3.4], [FX + Math.sin(m) * r * 1.03, y - 0.6, z + Math.cos(m) * r * 1.03], { rot: [0, m, 0], paint: i % 5 === 2 ? 'patch' : 'body', cut: 1.2 }); }
    drum([FX, 0], [[y - 6, 0.001, 0.001, 'fire'], [y - 6, r * 0.2, r * 0.2, 'fire'], [y - 4, r * 0.26, r * 0.26, 'dark'], [y + 5, r * 0.26, r * 0.26, 'body'], [y + 8, r * 0.16, r * 0.16, 'accent'], [y + 8, 0.001, 0.001, 'accent']], { seg: 16, both: true, stand: [0, z] });
    for (let i = 0; i < 3; i++) bl([r * 1.7, 1.6, 3], [FX, y - 4.6, z], { rot: [0, (i * Math.PI) / 3, 0], paint: 'dark' });
    for (const s of [1, -1]) move([s * FX, y + 1.6, z], posed((turn, _, st) => { turn[1] = s * st.spin; }), () => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; bl([r * 0.62, 0.9, 6], [s * FX + Math.sin(a) * r * 0.54, y + 1.6, z + Math.cos(a) * r * 0.54], { both: false, rot: [0.0, a + Math.PI / 2, 0.2], paint: 'patch' }); } });
  }
}
/** What crosses over its load: three girders in armour, a winch at each end of each with its cable's lit collar, and the long house along the middle. */
function roof(b) {
  const { hull, plate, box, bl, rod, row, detail } = b;
  for (const z of GIRDERS) {
    box([128, 9, 15], [0, 40, z], { both: false, cut: 2, paint: 'dark' }); for (const [x, w, p] of [[24, 17, 'body'], [43, 17, 'patch'], [62, 15, 'body']]) box([w, 12, 19], [x, 40.6, z], { cut: 3, paint: p });
    box([10, 14, 27], [54, 33, z], { cut: 2.4, paint: 'accent' }); rod([44, 33, z], [50, 33, z], 7, { both: true, seg: 16, paint: 'metal' }); rod([38.6, 33, z], [44, 33, z], 8.4, { both: true, seg: 16, paint: 'dark' }); rod([37.8, 33, z], [38.7, 33, z], 5, { both: true, seg: 12, paint: 'lamp' });
    box([9, 5, 9], [41, 25, z], { cut: 1.4, paint: 'body' }); bl([5, 1.4, 5], [41, 21.9, z], { paint: 'vein' });
  }
  const h = hull([[-100, 6, 3, 3, 0, 47], [-92, 13, 8, 6, 0, 48], [-60, 19, 14, 9, 0, 49], [40, 20, 16, 9, 0, 49], [76, 15, 11, 8, 0, 48], [96, 8, 6, 5, 0, 47]], { section: SHELL, steps: 1, paint: 'dark', ends: ['patch', 'dark'] });
  courses(b, h, 0.04, 0.96, runs(-88, 90, 8, 3)); courses(b, h, 1.05, 1.95, runs(-90, 88, 6, 4)); courses(b, h, 2.05, 2.95, runs(-92, 86, 7, 3));
  bl([25, 3.4, 2.4], [0, 53, -93.4], { paint: 'lamp', both: false, rot: [0.3, 0, 0] }); plate(h, [-84, -78], [-2.9, 2.9], { rise: 1.8, paint: 'accent' }); plate(h, [28, 36], [-2.9, 2.9], { rise: 2, paint: 'accent' });
  box([17, 9, 30], [0, 68, 8], { both: false, cut: 3, nose: [0.7, 0.6], tail: [0.8, 0.8] }); bl([11.6, 2.6, 2], [0, 68.4, -7], { paint: 'lamp', both: false }); row([7.1, 68, 0], [7.1, 68, 17], 4, [0.8, 2.4, 3], 'lamp');
  detail(() => { rod([0, 72, 14], [0, 94, 18], 0.8, { both: false, paint: 'metal', seg: 5 }); rod([5, 72, 20], [7, 84, 23], 0.6, { both: true, paint: 'metal', seg: 5 }); });
  for (const z of [-48, 60]) { rod([0, 60, z], [0, 65 - (z > 0 ? 3 : 0), z], 8.4, { both: false, seg: 18, paint: 'dark' }); tracker(b, [0, 65 - (z > 0 ? 3 : 0), z], 5.4, [0.6, 0.6]); }
}

/** The yoke its cables of light run down to: a spine laid along its walker's back and three arms that take it by the edges; it goes down with the load (`act`). */
function yoke(b) {
  const { move, box, rod, bl } = b, y = -38;
  move([0, y, 0], posed((_, slide, s) => { slide[1] = (-66 * s.act) / UNIT; }), () => {
    box([11, 6, 156], [0, y, 0], { both: false, cut: 1.6, paint: 'body' }); bl([11.6, 1.4, 120], [0, y + 1, 0], { paint: 'vein', both: false });
    for (const z of GIRDERS) { box([34, 7, 13], [0, y + 0.6, z], { both: false, cut: 1.8, paint: 'accent' }); box([6, 20, 11], [18, y - 8, z], { cut: 1.6, both: true, paint: 'patch' }); rod([16, y + 4, z], [16, y + 8, z], 3.2, { both: true, seg: 10, paint: 'metal' }); }
  }, { far: true, name: 'yoke' });
}
/** Each navy's: where its cables come out (on the right), how far under the ship its walker's middle hangs when drawn up, the way that walker lies under it, and where on the walker each cable holds. */
export const LIFTERS = {
  hegemony: { walker: 'siege', cables: WINCH.map(([x, z]) => [x, 0, z]), hung: -61, turn: 0, holds: [[18, 6, -40], [43, 7, 0], [20, 14, 44]] },
  compact: { walker: 'gantry', cables: GIRDERS.map((z) => [41, 21, z]), hung: -60, turn: Math.PI / 2, holds: [[16, 28, -72], [16, 28, 0], [16, 28, 72]] },
};
const ship = (...parts) => (k) => k.measured(UNIT, 0, () => { const b = bench(k); for (const p of parts) p(b); });
export const MODELS = [['hegemony', ship(spine, head, lifts4, claws, works)], ['compact', ship(twins, fans, roof, yoke)]]
  .map(([side, draw]) => ({ name: `lifter ${side}`, draw, unit: UNIT, origin: true, palette: DROPSHIP_PAINTS[side], travel: { act: [0, 1], spin: [0, 1] }, ...(side === 'compact' && { allow: [{ kind: 'loose', part: 'yoke', why: 'let down on its cables of light, which the scene draws' }] }) }));
