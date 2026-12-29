// Three designs for the prison ship, each a hull its prisoners took with one great weapon of its own (prison.js has what all three carry):
// the long block with a battleship's gun, the barge with its scrap guns, the wheel with its burners.
import { tinyGun } from '../../../src/gen/capitals/works.js';
import { mirrored } from '../../../src/gen/warships/ringwork.js';
import { mainGun, smallGun } from '../capital-look/parts.js';
import { BLACK, GREY, PITCH, WHITE, bars, box, oct, placed, rocket, shipOf, shuttle } from './prison.js';
import { TAU, armoured, beam, cabin, cable, clamp, cutBox, flood, hash, hazard, lights, louvres, mix, panel, pipes, truss } from './parts.js';

// ---------- 1. the long block ----------

/** Her ribs along her, and the stretches of cells between them; the decks' floors, from the top; how far out her wall stands; windows a stretch. */
const RIBS = [-48, -16, 16, 48], FLOORS = [12, 6, 0, -6], WALL = 10, ACROSS = 10, HALF = 16;
const windowAt = (s, i, d, n) => [s * (WALL + 1.2), FLOORS[d] - 2.9, RIBS[i] + HALF + (n - 4.5) * PITCH];
/** Where the gang closed the breach they broke out by: side, stretch. */
const BREACH = { s: -1, i: 1 };
function longHull(k) {
  const top = 17.4, spine = armoured(k, [[-52, oct(3.6, 2, 1, top)], [-46, oct(6, 3, 1.4, top)], [46, oct(6, 3, 1.4, top)], [54, oct(4.4, 3, 1.4, top)]], { across: 3, long: 4.2, of: GREY, salt: 3, rise: 0.24, small: 0.7, faces: [0, 1, 2, 6, 7] });
  const keel = armoured(k, [[-50, oct(4.4, 2.2, 1.1, -17)], [50, oct(4.4, 2.2, 1.1, -17)]], { across: 2, long: 4.4, of: GREY, salt: 23, rise: 0.22, small: 0.6, faces: [1, 2, 3, 4, 5, 6, 7] });
  for (const j of [2, 6]) { lights(k, spine, j, 0.55, [-42, 42], { gap: 1.15, wide: 0.44, tall: 0.4, off: 0.3, on: 0.32, salt: j }); lights(k, keel, j, 0.5, [-44, 44], { gap: 1.4, wide: 0.44, tall: 0.34, off: 0.3, on: 0.26, salt: j }); }
  // Her middle, set back behind the cells; its shoulders sloped up to the spine and down to the keel.
  armoured(k, [[-49, mirrored([[4, 16], [10.6, 12.6], [6.2, 12.2], [6.2, -12.2], [10.2, -12.6], [4, -16]])], [49, mirrored([[4, 16], [10.6, 12.6], [6.2, 12.2], [6.2, -12.2], [10.2, -12.6], [4, -16]])]], { across: 2, long: 4.6, of: GREY, salt: 31, rise: 0.26, small: 0.4, faces: [0, 4, 6, 10] });
  for (const [i, z] of RIBS.entries()) for (const s of [-1, 1]) { // a rib: a post as thick as a house, bolted, with a lamp on it
    beam(k, [s * 10.2, 13.6, z], [s * 10.2, -13.6, z], 1.6, 2.5, { up: [0, 0, 1], of: i % 3 ? BLACK : GREY, salt: 54 + i, long: 3.4, small: 0.3, rise: 0.3 }); for (const y of [12.4, 6, 0, -6, -12.4]) { box(k, [3.9, 1.7, 5.9], [s * 10.2, y, z], 'dark'); for (const e of [-1, 1]) k.rod([s * 12.1, y, z + e * 2.1], [s * 12.6, y, z + e * 2.1], 0.5, { seg: 6, paint: 'metal' }); }
    beam(k, [s * 10.4, 13, z], [s * 5, 18, z], 1.5, 2.4, { up: [0, 0, 1], of: GREY, salt: 60 + i, small: 0.3 }); beam(k, [s * 10.2, -13, z], [s * 4, -17.4, z], 1.3, 2.2, { up: [0, 0, 1], of: GREY, salt: 64 + i, small: 0.3 });
    if (i % 2) box(k, [0.6, 3.4, 3.4], [s * 12, 3, z], 'accent', { cut: 0.1 });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = RIBS[i] + HALF; box(k, [3.6, 4.6, 27.4], [s * 11, 15, z], 'body', { cut: 0.9, rot: [0, 0, s * -0.12] }); box(k, [3.2, 0.9, 27], [s * 11.6, 12.7, z], 'dark'); for (let q = 0; q < 7; q++) box(k, [0.6, 2.6, 2.6], [s * 12.6, 15.2, z - 11.4 + q * 3.8], 'patch', { cut: 0.15, rot: [0, 0, s * -0.12] }); } // the eaves the blast doors fold into
  bow(k); stern(k); bridge(k);
  // Guns of three navies, each on a pad of plate the gang has welded down.
  const pad = (x, y, z, w) => { box(k, [w, 1.2, w * 1.1], [x, y, z], 'primer', { cut: 0.3 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.rod([x + a * w * 0.42, y, z + b * w * 0.45], [x + a * w * 0.42, y + 1, z + b * w * 0.45], 0.3, { seg: 6, paint: 'metal' }); };
  pad(0, 17.6, -56, 6); k.repainted({ body: 'iron', patch: 'keen' }, () => mainGun(k, [0, 18.4, -56], [0, 1, -0.05], { r: 2.3, yaw: 0.5, pitch: 0.1 }));
  for (const s of [-1, 1]) { pipes(k, [[s * 6.6, 16.4, -44], [s * 6.6, 16.4, 44]], 0.3, 2, { side: [0, 1, 0] }); for (const z of [-31, 12, 34]) tinyGun(k, [s * 4.4, 20.4, z], [0, 1, 0], s * 0.9, 1.6); for (const z of [-16, 16]) smallGun(k, [s * 13, 13.8, z], [s * 0.5, 1, 0], { r: 1.5, yaw: s * -1.2, pitch: 0.1, square: s > 0 }); for (const z of [18, 34]) tinyGun(k, [s * 3, -19, z], [0, -1, 0], s * 0.5, 1.5); }
}
/** A stretch of cells: four decks of seven windows, barred, in armoured wall. */
function cells(k, s, i) {
  const z0 = RIBS[i] + HALF, open = s === BREACH.s && i === BREACH.i; placed(k, [s * WALL, FLOORS.at(-1) - 6, z0], s > 0 ? 0 : Math.PI, () => bars(k, 4, ACROSS, i * 3 + s));
  if (open) { // the breach: torn lips, and the plate of five wrecks over it
    const c = [FLOORS[1], windowAt(s, i, 1, 6.5)[2]]; box(k, [2, 11.6, 11.6], [s * (WALL + 0.1), c[0], c[1]], 'soot', { cut: 0.4 });
    for (let q = 0; q < 16; q++) { const a = (q / 16) * TAU, y = c[0] + Math.sin(a) * 6.4, z = c[1] + Math.cos(a) * 6.2; box(k, [0.4, 2.4, 1.6], [s * (WALL + 0.5 + hash(q) * 0.8), y, z], q % 3 ? 'dark' : 'primer', { cut: 0.05, rot: [a, 0, (hash(q, 2) - 0.5) * 0.9] }); }
    [[3, -3, 5.6, 6.2, 'accent', 0.1], [3.2, 3.2, 5.4, 5.2, 'patch', -0.12], [-2.6, 2.8, 5.4, 6.2, 'primer', 0.06], [-2.8, -3, 5.6, 5.6, 'patch', -0.05], [0.4, 0, 3.4, 4, 'iron', 0.3]].forEach(([y, z, h, l, paint, a], q) => { const x = WALL + 0.35 + q * 0.16; box(k, [0.6, h, l], [s * x, c[0] + y, c[1] + z], paint, { cut: 0.12, rot: [a, 0, 0] }); for (const e of [-1, 1]) for (let b = 0; b < 4; b++) { const Y = e * (h / 2 - 0.5), Z = (b / 3 - 0.5) * (l - 1), C = Math.cos(a), N = Math.sin(a); k.rod([s * x, c[0] + y + Y * C - Z * N, c[1] + z + Y * N + Z * C], [s * (x + 0.6), c[0] + y + Y * C - Z * N, c[1] + z + Y * N + Z * C], 0.2, { seg: 5, paint: 'metal' }); } });
  }
}
const prow = (w, h, y = 0) => mirrored([[3.2, 13.4], [7.2, 9.6], [8.4, 1], [6.4, -9], [2.8, -12.4]].map(([a, b]) => [a * w, b * h + y]));
function bow(k) {
  // Narrow and tall, a stem like a breaker's, a raised deck stepped up to the spine.
  const h = armoured(k, [[-92, prow(0.2, 0.8, -1.4)], [-88, prow(0.4, 0.9, -1.2)], [-74, prow(0.68, 0.98, -0.6)], [-60, prow(0.86, 1.06, 0)], [-47.6, prow(0.92, 1.16, 0)]], { across: 3, long: 4.2, of: GREY, salt: 70, rise: 0.26, small: 0.6 });
  armoured(k, [[-76, cutBox(1.8, 1.4, 0.6, 0, 13.4)], [-72, cutBox(3, 2.4, 0.9, 0, 14)], [-58, cutBox(3.8, 2.8, 1, 0, 14.6)], [-47, cutBox(4.6, 3.6, 1.2, 0, 15.6)]], { across: 2, long: 3.4, of: BLACK, salt: 73 }); mainGun(k, [0, 17, -63], [0, 1, -0.04], { r: 2.2, yaw: 0.3, pitch: 0.12, square: true });
  for (const j of [1, 7]) { // her name and number, burnt off: the pale band and its figures, and the scorch over them
    panel(k, h, j, [-82, -56], [0.3, 0.72], { rise: 0.42, paint: 'iron', cut: 0.08 }); 
    for (let i = 0; i < 13; i++) { const z = -79.6 + i * 1.75, u = 0.3 + 0.34 * hash(i, j); panel(k, h, j, [z, z + 1.4 + 1.6 * hash(i, 4)], [clamp(u - 0.06), clamp(u + 0.12 + 0.2 * hash(i, 2), 0, 0.98)], { rise: 0.47 + 0.02 * (i % 3), paint: i % 4 === 3 ? 'dark' : 'soot' }); }
    lights(k, h, j, 0.16, [-78, -50], { gap: 1, wide: 0.44, tall: 0.42, off: 0.34, on: 0.5, salt: j }); }
  for (const j of [2, 6]) { hazard(k, h, j, [-54.6, -50], [0.08, 0.92], { bar: 0.62, rise: 0.36 }); lights(k, h, j, 0.3, [-82, -57], { gap: 1.2, wide: 0.44, tall: 0.42, off: 0.34, on: 0.3, salt: j }); }
  // A ram of doubled plate on her stem, rogue black.
  armoured(k, [[-95, cutBox(1, 9, 0.5, 0, -1)], [-92, cutBox(2.3, 10.8, 1, 0, -1)], [-84, cutBox(4, 11.6, 1.6, 0, -1)]], { of: BLACK, salt: 77, long: 2.6, across: 4, faces: [0, 1, 2, 3, 4, 5, 6, 7], rise: 0.34 });
  for (const s of [-1, 1]) for (const y of [4.6, -3.4]) { k.box([2.2, 2.4, 6], [s * 7.4, y, -62], { paint: 'patch', both: false }); k.rod([s * 7.8, y, -64], [s * 7.8, y, -77], 0.6, { r1: 0.5, seg: 8, paint: 'metal' }); k.rod([s * 7.8, y, -76], [s * 7.8, y, -78], 0.84, { seg: 8, paint: 'dark' }); }
}
function stern(k) {
  const h = armoured(k, [[47.4, prow(0.94, 1.16, 0)], [58, prow(1.02, 1.1, 0)], [68, prow(0.92, 0.94, 0)], [73, prow(0.8, 0.8, 0)]], { across: 3, long: 3.8, of: GREY, salt: 100, small: 0.7 });
  for (const j of [2, 6]) { louvres(k, h, j, [54, 66], [0.14, 0.86], 12, 0.6); panel(k, h, j, [54.2, 65.6], [0.12, 0.88], { rise: 0.1, paint: 'lamp' }); } for (const j of [1, 7]) { lights(k, h, j, 0.5, [50, 68], { gap: 1.1, wide: 0.44, tall: 0.4, off: 0.3, on: 0.4, salt: j }); }
  for (const s of [-1, 1]) { for (const y of [4.6, -4.4]) k.bell([s * 3.7, y, 78.4], 3.5, 3.5, { still: true, both: false, long: 1.3 });
    // Engines the gang has hung on her sides.
    beam(k, [s * 7.6, -1, 58], [s * 17, -4, 60], 2.8, 1.3, { of: BLACK, salt: s, across: 2 }); armoured(k, [[50, cutBox(2, 2.2, 0.8, s * 19.6, -4.6)], [54, cutBox(3.6, 4, 1.1, s * 19.6, -4.6)], [68, cutBox(3.6, 4, 1.1, s * 19.6, -4.6)], [71, cutBox(2.8, 3.2, 1, s * 19.6, -4.6)]], { of: s > 0 ? [['primer', 0.7], ['dark', 0.3]] : BLACK, salt: 120 + s, long: 2.8 }); k.bell([s * 19.6, -4.6, 75.4], 3.1, 3.1, { still: true, both: false, ring: s > 0 ? 'square' : 'round', long: 1.2 }); }
}
/** Her bridge: half of the navy's tower, its side blown out, its decks bare; and the gang's own work leant into the gap. */
function bridge(k) {
  k.turned(([x, y, z]) => [x * 1.16, 20 + (y - 19) * 1.16, 54 + (z - 44) * 1.16], () => tower(k)); }
function tower(k) {
  const z = 44;
  armoured(k, [[z - 8, cutBox(5.4, 2.6, 1, 0, 19)], [z + 9, cutBox(6, 2.6, 1, 0, 19)]], { of: GREY, salt: 130, across: 2 });
  const wall = armoured(k, [[z - 5.6, cutBox(2.2, 5.6, 0.8, -3.2, 26.6)], [z + 6, cutBox(2.6, 6, 0.8, -3.2, 26.6)]], { of: GREY, salt: 133, across: 3, faces: [0, 1, 6, 7, 2], long: 2.6 });
  for (const u of [0.2, 0.44, 0.68]) lights(k, wall, 6, u, [z - 5, z + 5.4], { gap: 0.95, wide: 0.5, tall: 0.46, off: 0.3, on: 0.7, salt: u * 10 }); lights(k, wall, 7, 0.5, [z - 5, z + 5], { gap: 1, wide: 0.4, tall: 0.3, off: 0.3, on: 0.4 });
  for (let d = 0; d < 4; d++) { const y = 21.6 + d * 3.1, out = 4.6 - d * 0.7 + hash(d) * 1.2; k.box([out + 2, 0.4, 10.4 - d], [-1 + out / 2, y, z + 0.2], { paint: 'dark', both: false }); for (let i = 0; i < 6; i++) { const x = out + hash(i, d) * 1.2 - 0.6; k.rod([x, y, z - 4.6 + i * 1.8], [x + 0.9 * (hash(i, d + 4) - 0.2), y + 0.9 + 1.5 * hash(i, d + 2), z - 4.6 + i * 1.8 + hash(i, 5) - 0.5], 0.16, { seg: 4, paint: 'primer' }); if (hash(i, d + 9) > 0.35) k.box([0.5, 1.3, 1], [-0.9, y + 1, z - 4.4 + i * 1.7], { paint: 'vein', both: false, cut: 0 }); } }
  truss(k, [4.6, 21, z - 4], [2.6, 35, z - 3], 2.6, 2.6, 6, { w1: 1.8, h1: 1.8, up: [0, 0, 1], r: 0.24 }); truss(k, [5, 21, z + 5], [2.8, 33, z + 4], 2.4, 2.4, 5, { w1: 1.8, h1: 1.8, up: [0, 0, 1], r: 0.24 });
  cabin(k, [6.4, 2.8, 8], [2.2, 27.4, z + 0.4], { salt: 7, paint: 'primer', on: 0.9, turn: 0.1 }); cabin(k, [8.4, 2.6, 6.6], [0.4, 34, z - 1], { salt: 8, paint: 'patch', on: 1, turn: -0.06 }); k.box([9.6, 0.6, 7.6], [0.4, 35.9, z - 1], { paint: 'accent', both: false });
  for (const [x, h, r] of [[-3, 11, 0.3], [2.6, 7, 0.2]]) k.rod([x, 35.6, z + 1], [x - 0.8, 35.6 + h, z + 2.6], r, { r1: 0.07, seg: 5, paint: 'metal' }); k.box([5, 0.2, 0.24], [-3.4, 42, z + 1.9], { paint: 'metal', both: false }); k.box([0.6, 0.6, 0.6], [-3.8, 46.6, z + 2.6], { paint: 'lamp', both: false });
  flood(k, [3.6, 32.4, z - 5], [0.1, -0.4, -1], 0.8); smallGun(k, [4.6, 22.4, z - 6.6], [0, 1, 0], { r: 1.2, yaw: 0.4 }); for (const s of [-1, 1]) cable(k, [s * 3, 36.4, z], [s * 5, 18, z - 24], 1.4, [0, -1, 0], { r: 0.14 });
}

/** What the gang has hung on her: rockets racked along the wall, slabs of black and yellow plate. */
function bolted(k) {
  for (const s of [-1, 1]) {
    for (const [z, y] of [[RIBS[0] + 11, -7], [RIBS[2] + 20, 5]]) { for (const e of [-4.6, 4.6]) box(k, [2.4, 7.6, 0.9], [s * (WALL + 2), y, z + e], 'patch', { cut: 0.2 }); for (const y1 of [2.4, 0, -2.4]) k.turned(([a, b, c]) => [a + s * (WALL + 2.6), b + y + y1, c + z], () => rocket(k)); }
    for (const [y, z, h, l, paint] of [[2, RIBS[1], 7, 5.4, 'accent'], [-7.6, RIBS[2], 6, 5.2, 'patch'], [9, RIBS[0], 5, 5.2, 'primer'], [15.4, RIBS[2] + 9, 3.6, 8, 'accent'], [15.6, RIBS[0] + 22, 3.4, 7, 'patch']]) { const x = Math.abs(y) > 13 ? 13.1 : 12.4; box(k, [1.2, h, l], [s * x, y, z], paint, { cut: 0.35, rot: [0.03, 0, 0] }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([s * x, y + a * (h / 2 - 0.6), z + b * (l / 2 - 0.6)], [s * (x + 1), y + a * (h / 2 - 0.6), z + b * (l / 2 - 0.6)], 0.26, { seg: 5, paint: 'metal' }); }
  }
}

/** How her drawing is stretched: narrower and taller than it was drawn. */
const TALL = ([x, y, z]) => [x * 0.84, y * 1.26, z], DECK = 26;
function long(k) {
  k.turned(TALL, () => { longHull(k); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) cells(k, s, i); bolted(k); });
  for (const s of [-1, 1]) for (const z of [30, 42]) placed(k, [s * 7, -23.4, z], 0, () => shuttle(k));
  // What holds the great gun down: a ring of girders welded to her ribs, and the deck cracked all round it.
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.26, c = Math.cos(a), n = Math.sin(a); beam(k, [c * 12.4, DECK + 1, -8 + n * 12.4], [Math.sign(c) * Math.min(9, Math.abs(c * 17)), DECK - 9 - 5 * Math.abs(c), -8 + n * 20], 1.1, 1.5, { of: i % 3 ? BLACK : [['accent', 0.8], ['dark', 0.2]], salt: i, small: 0.2 }); }
  for (let i = 0; i < 22; i++) { const a = hash(i, 3) * TAU, r = 11 + 4 * hash(i, 4); box(k, [0.34, 0.5, 3 + 4 * hash(i, 5)], [Math.cos(a) * r * 0.6, DECK + 0.1, -8 + Math.sin(a) * r * 1.5], i % 3 ? 'lamp' : 'soot', { cut: 0, rot: [0, hash(i, 6) * 3, 0] }); }
}
/** A battleship's turret, torn off its ship and far too large for this one: two barrels as long as half her hull. It looks along -z. */
function cannon(k) {
  k.drum([0, 0], [[-1.6, 11, 11, 'dark'], [0.4, 12.4, 12.4, 'patch'], [2, 12.4, 12.4, 'accent'], [2.6, 11.4, 11.4, 'dark'], [2.6, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 36, both: false }); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; k.rod([Math.cos(a) * 11.9, 1.8, Math.sin(a) * 11.9], [Math.cos(a) * 11.9, 2.9, Math.sin(a) * 11.9], 0.5, { seg: 6, paint: 'metal' }); }
  const h = armoured(k, [[-14, cutBox(7.4, 3, 1.6, 0, 5.6)], [-7, cutBox(10.4, 5, 2.4, 0, 7.8)], [11, cutBox(11, 5.4, 2.6, 0, 8.2)], [16, cutBox(8.6, 4.2, 2, 0, 8)]], { of: [['iron', 0.92], ['body', 0.08]], salt: 41, across: 3, long: 4.4, faces: [0, 1, 2, 3, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.3, small: 0.6 }); hazard(k, h, 0, [10.4, 13], [0.05, 0.95], { bar: 0.6 });
  for (const x of [-6.2, 6.2]) box(k, [1.6, 0.4, 15], [x, 13.7, 2], 'keen', { cut: 0.1 }); box(k, [28, 2.6, 3.2], [0, 11, 7], 'iron', { cut: 0.7 }); for (const s of [-1, 1]) { box(k, [2.4, 3.6, 4.2], [s * 14.4, 11, 7], 'patch', { cut: 0.6 }); box(k, [1.6, 1.6, 0.3], [s * 14.4, 11, 4.8], 'vein', { cut: 0.2 }); box(k, [0.5, 6, 7], [s * 11.3, 7.6, 4], s > 0 ? 'primer' : 'accent', { cut: 0.2, rot: [0.06, 0, 0] }); }
  for (const x of [-4.8, 4.8]) {
    k.drum([x, 6.8], [[-84, 1.7, 1.7, 'soot'], [-84, 3.3, 3.3, 'metal'], [-82.6, 3.5, 3.5, 'patch'], [-76.6, 3.5, 3.5, 'dark'], [-76.6, 2.5, 2.5, 'iron'], [-58, 2.7, 2.7, 'accent'], [-55, 2.7, 2.7, 'iron'], [-40, 2.9, 2.9, 'dark'], [-40, 3.4, 3.4, 'iron'], [-22, 3.7, 3.7, 'dark'], [-22, 4.3, 4.3, 'patch'], [-11, 4.5, 4.5, 'dark']], { seg: 24, both: false }); for (const z of [-81, -78.6]) for (const s of [-1, 1]) box(k, [0.4, 2.6, 1.2], [x + s * 3.45, 6.8, z], 'soot', { cut: 0 });
    k.drum([x, 6.8], [[-84, 0.01, 0.01, 'soot'], [-83.9, 1.8, 1.8, 'soot']], { seg: 16, both: false }); for (const z of [-34, -28]) { k.drum([x, 6.8], [[z - 0.6, 3.4, 3.4, 'dark'], [z - 0.6, 4.1, 4.1, 'metal'], [z + 0.6, 4.1, 4.1, 'dark'], [z + 0.6, 3.4, 3.4, 'dark']], { seg: 20, both: false }); }
  }
  truss(k, [0, 11, -13], [0, 9, -38], 2.6, 2.6, 6, { r: 0.3, paint: 'accent' }); for (const s of [-1, 1]) for (let q = 0; q < 3; q++) cable(k, [s * (3 + q * 2), 8, 16], [s * (6 + q * 2.4), -3, 17 + q], 3, [0, 0, 1], { r: 0.36, paint: q % 2 ? 'dark' : 'metal' }); smallGun(k, [0, 13.6, 9], [0, 1, 0], { r: 1.5, yaw: 0.3 }); flood(k, [-7, 13.6, -4], [0.1, -0.2, -1], 1);
}
export const LONG = shipOf({ name: 'the long block', radius: 110, hull: long, turrets: [{ at: [0, -24.6, -34], up: -1 }, { at: [0, -24.6, 10], up: -1 }], beam: { at: [0, DECK, 31], up: 1 }, gun: { draw: cannon, at: [0, DECK, -8], paints: { iron: 0xb9c6d0, keen: 0x2f66a8 } } });
/** The mouth of her great gun's barrel `s` (-1 or 1), trained `yaw`, in her drawing. */
export const muzzleAt = (yaw, s) => { const x = s * 4.8, z = -85, c = Math.cos(yaw), n = Math.sin(yaw); return [x * c + z * n, DECK + 6.8, -8 - x * n + z * c]; };

// ---------- 2. the barge ----------

/** Her scrap guns, at the head of the yard: where each short barrel's mouth is. */
export const BARRELS = [0, 1].flatMap((row) => Array.from({ length: 5 - row }, (_, i) => [(i - (4 - row) / 2) * 6.6, -7.6 + row * 6, -52 + row * 2]));
/** One of her two cell blocks, `s` -1 or 1, with the guns on its roof and the prow before it. */
export function block(k, s) {
  const x = s * 25; armoured(k, [[-40, cutBox(8, 9, 1.8, x, 0)], [46, cutBox(8, 9, 1.8, x, 0)]], { of: GREY, salt: 7 + s, across: 3, long: 4.6, faces: [0, 1, 7, 3, 4, 5], ends: ['dark', 'dark'], rise: 0.26 });
  placed(k, [x + s * 8.6, -6.4, 3], s > 0 ? 0 : Math.PI, () => bars(k, 2, 28, 5 + s)); placed(k, [x - s * 8.6, -6.4, 8], s > 0 ? Math.PI : 0, () => bars(k, 2, 24, 9 + s));
  for (const [i, z] of [-41, -19.5, 3, 25.5, 47].entries()) { beam(k, [x + s * 9.8, 8.4, z], [x + s * 9.8, -8.6, z], 1.5, 2.2, { up: [0, 0, 1], of: i % 2 ? BLACK : GREY, salt: i, small: 0.3 }); beam(k, [x + s * 9.6, 8.6, z], [x + s * 2, 11, z], 1.2, 2, { up: [0, 0, 1], of: BLACK, salt: i + 9 }); for (const y of [7, -7]) box(k, [3.6, 1.8, 5], [x + s * 10, y, z], 'dark', { cut: 0.3 }); }
  // Her two prows, blunt and burnt black, that hold the yard's mouth between them.
  const p = armoured(k, [[-66, cutBox(4.4, 6.6, 1.6, x + s * 1.6, 0.4)], [-60, cutBox(7, 9, 2, x + s * 0.6, 0)], [-40, cutBox(8.8, 10.4, 2.2, x, 0)]], { of: s > 0 ? BLACK : GREY, salt: 21 + s, across: 3, long: 4, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.3 }); hazard(k, p, 0, [-48, -43], [0.04, 0.96], { bar: 0.7 }); for (const j of [2, 6]) lights(k, p, j, 0.55, [-58, -42], { gap: 1.4, wide: 0.5, tall: 0.4, off: 0.3, on: 0.5, salt: j }); box(k, [9, 11, 1.6], [x + s * 1.4, 0.2, -66.6], 'patch', { cut: 1.4 });
  if (s < 0) { [[2, -4, 8, 9, 'accent', 0.1], [-2.6, 3, 7, 8, 'primer', -0.12], [3, 6, 6, 6, 'patch', 0.2]].forEach(([y, z, h, l, paint, a], q) => box(k, [0.7, h, l], [x - 10.4 - q * 0.2, y, 14 + z], paint, { cut: 0.15, rot: [a, 0, 0] })); }
  for (const z of [-32, 14, 34]) tinyGun(k, [x + s * 4, 9.4, z], [0, 1, 0], s * 0.8, 1.7); k.repainted(s > 0 ? { body: 'iron', patch: 'keen' } : {}, () => mainGun(k, [x, 9.6, s > 0 ? 4 : 28], [0, 1, 0], { r: 2.4, yaw: 0.6, pitch: 0.12, square: s < 0 })); pipes(k, [[x - s * 5, 9.8, -36], [x - s * 5, 9.8, 44]], 0.34, 2, { side: [0, 1, 0] });
}
/** The shuttles that stand in her yard. */
export const parked = (k) => { for (const [i, [x, z]] of [[-9, 4], [0, -2], [9, 6], [-9, 20], [9, 22], [0, 30]].entries()) placed(k, [x, -5.7, z], 0.06 * (i - 2), () => shuttle(k)); };
/** Between the blocks: the yard, its floor lit along its edges, the scrap guns before it and the engines behind. */
export function middle(k) {
  armoured(k, [[-44, cutBox(16.6, 2.4, 1, 0, -10)], [48, cutBox(16.6, 2.4, 1, 0, -10)]], { of: [['dark', 0.6], ['patch', 0.4]], salt: 33, across: 5, long: 5, faces: [0, 1, 3, 4, 5, 7], rise: 0.12, small: 0.2 });
  for (const s of [-1, 1]) { for (let i = 0; i < 15; i++) box(k, [0.8, 0.3, 2.2], [s * 13.6, -7.3, -22 + i * 4.6], i % 3 ? 'vein' : 'accent', { cut: 0 }); box(k, [0.7, 0.24, 62], [s * 4.6, -7.4, 14], 'accent', { cut: 0 }); }
  for (const z of [15, 39]) { for (const s of [-1, 1]) truss(k, [s * 17, 9, z], [s * 12, 20, z], 2, 2, 3, { up: [0, 0, 1], r: 0.3 }); truss(k, [-12.6, 20, z], [12.6, 20, z], 2.4, 2.4, 8, { r: 0.32 }); for (const x of [-7, 0, 7]) flood(k, [x, 18.4, z], [0, -1, -0.2], 0.9); }
  // The battery: short fat barrels in a slab of plate, with the heap of scrap and the chutes that feed them behind.
  armoured(k, [[-46, cutBox(16.8, 6.4, 1.6, 0, -4.6)], [-34, cutBox(16.8, 6.8, 1.6, 0, -4.2)]], { of: [['primer', 0.5], ['patch', 0.5]], salt: 44, across: 5, long: 4, faces: [0, 1, 4, 7], ends: ['dark', 'dark'], rise: 0.3 });
  for (const [i, [x, y, z]] of BARRELS.entries()) { k.drum([x, y], [[z, 2.1, 2.1, 'soot'], [z, 3, 3, 'metal'], [z + 1.2, 3.1, 3.1, i % 3 ? 'patch' : 'accent'], [z + 3, 2.7, 2.7, 'dark'], [z + 6, 2.7, 2.7, 'metal'], [z + 8, 3, 3, 'dark']], { seg: 20, both: false }); k.drum([x, y], [[z + 1.6, 0.01, 0.01, 'soot'], [z + 1.6, 2.2, 2.2, 'soot'], [z, 2.2, 2.2, 'soot']].toReversed(), { seg: 20, both: false }); }
  for (let i = 0; i < 90; i++) { const u = hash(i, 1), v = hash(i, 2), high = 9 * (1 - Math.abs(u - 0.5) * 1.7) * (1 - v * 0.7); box(k, [2 + 3 * hash(i, 3), 0.6, 1.6 + 3 * hash(i, 4)], [(u - 0.5) * 27, -6 + high * hash(i, 5), -32 + 15 * v], ['body', 'primer', 'patch', 'iron', 'dark'][i % 5], { cut: 0.05, rot: [hash(i, 6) * 2, hash(i, 7) * 3, hash(i, 8) * 2] }); }
  for (const s of [-1, 1]) { beam(k, [s * 8, 3, -22], [s * 7, 3.6, -36], 2.4, 0.5, { of: [['accent', 0.6], ['dark', 0.4]], salt: s }); box(k, [6, 3, 4], [s * 7, 3.4, -37], 'patch', { cut: 0.6 }); }
  // Her stern: one great engine block across her whole breadth, the torn bridge on one side of it.
  const e = armoured(k, [[44, cutBox(31, 9.6, 2.4)], [60, cutBox(32, 9.8, 2.4)], [68, cutBox(28, 8, 2.2)]], { of: GREY, salt: 55, across: 7, long: 4.6, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.28 }); for (const j of [2, 6]) louvres(k, e, j, [48, 62], [0.16, 0.84], 10, 0.6); hazard(k, e, 0, [45, 47.4], [0.1, 0.9], { bar: 0.8 });
  for (const x of [-21, -7, 7, 21]) k.bell([x, 0, 74], 5, 5, { still: true, both: false, long: 1.1 }); k.turned(([x, y, z]) => [x - 19, y - 8.6, z + 2], () => bridge(k));
}
/** What stands where on her. */
export const BARGE_MOUNTS = { radius: 90, turrets: [{ at: [25, 9.6, -26], up: 1 }, { at: [-25, 9.6, -12], up: 1 }, { at: [0, -12.6, 18], up: -1 }], beam: { at: [8, 9.8, 56], up: 1 } };
export const BARGE = shipOf({ name: 'the barge', ...BARGE_MOUNTS, hull: (k) => { block(k, -1); block(k, 1); middle(k); parked(k); } });

// ---------- 3. the wheel ----------

const SLOTS = 10, R = 43; export const TORCHES = 5, TIP = 70;
/** Where torch `i`'s mouth is with the ring turned `spin`, and which way it blows, in her drawing. */
export const torchAt = (i, spin) => { const a = ((i * 2 + 0.5) / SLOTS) * TAU + spin, w = [Math.cos(a), Math.sin(a), 0]; return [[w[0] * TIP, w[1] * TIP, -9], w]; };
/** `draw` with +x turned to point out of the ring at angle `a`. */
const outward = (k, a, draw) => { const c = Math.cos(a), n = Math.sin(a); k.turned(([x, y, z]) => [x * c - y * n, x * n + y * c, z], draw); };
function spine(k) {
  const h = armoured(k, [[-78, oct(5, 5, 1.8)], [46, oct(6, 6, 2)]], { of: GREY, salt: 3, across: 2, long: 4.4, faces: [0, 1, 2, 3, 4, 5, 6, 7], rise: 0.26 }); for (const j of [1, 3, 5, 7]) lights(k, h, j, 0.5, [-74, -18], { gap: 1.3, wide: 0.5, tall: 0.4, off: 0.3, on: 0.4, salt: j }); for (const j of [2, 6]) lights(k, h, j, 0.4, [16, 42], { gap: 1.3, wide: 0.5, tall: 0.4, off: 0.3, on: 0.4, salt: j });
  const nose = armoured(k, [[-94, cutBox(4.4, 6.4, 1.6)], [-88, cutBox(7.4, 8.6, 2.2)], [-78, cutBox(8, 9, 2.2)], [-75, cutBox(5.6, 6, 1.8)]], { of: BLACK, salt: 8, across: 2, long: 3.6, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.3 }); hazard(k, nose, 2, [-86, -80], [0.06, 0.94], { bar: 0.6 }); hazard(k, nose, 6, [-86, -80], [0.06, 0.94], { bar: 0.6 });
  // The watchtower at the hub, that once saw into every cell: two rings of windows, all lit.
  k.drum([0, 0], [[-17, 0.01, 0.01, 'dark'], [-17, 8, 8, 'patch'], [-14.6, 12, 12, 'body'], [-12, 13.4, 13.4, 'dark'], [-12, 12.4, 12.4, 'soot'], [-8, 12.4, 12.4, 'dark'], [-8, 13.8, 13.8, 'body'], [-4, 13.8, 13.8, 'dark'], [-4, 12.4, 12.4, 'soot'], [0, 12.4, 12.4, 'dark'], [0, 14.4, 14.4, 'patch'], [10, 14.4, 14.4, 'body'], [15, 9, 9, 'dark'], [15, 0.01, 0.01, 'dark']], { seg: 20, both: false });
  for (let i = 0; i < 20; i++) outward(k, ((i + 0.5) / 20) * TAU, () => { for (const z of [-10, -2]) { box(k, [0.4, 2.7, 2.8], [12.5, 0, z], hash(i, z + 20) > 0.2 ? 'vein' : 'lamp', { cut: 0 }); box(k, [1, 0.5, 4], [12.9, 2, z], 'metal', { cut: 0.05 }); } });
  const e = armoured(k, [[42, cutBox(8, 7.6, 2.2)], [48, cutBox(12.6, 10, 2.6)], [64, cutBox(12.6, 10, 2.6)], [70, cutBox(10, 8, 2.2)]], { of: GREY, salt: 71, across: 3, long: 4, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.28 }); for (const j of [2, 6]) louvres(k, e, j, [50, 62], [0.16, 0.84], 9, 0.6); for (const x of [-5.4, 5.4]) for (const y of [-4, 4]) k.bell([x, y, 76], 3.9, 3.9, { still: true, both: false, long: 1.2 }); k.turned(([x, y, z]) => [x, y - 8.6, z + 2], () => bridge(k));
  for (const s of [-1, 1]) { beam(k, [s * 11, -2, 56], [s * 21, -5, 58], 2.4, 1.2, { of: BLACK, salt: s }); armoured(k, [[46, cutBox(2.4, 2.6, 0.9, s * 23, -6)], [50, cutBox(4, 4.4, 1.2, s * 23, -6)], [66, cutBox(4, 4.4, 1.2, s * 23, -6)]], { of: s > 0 ? [['primer', 0.7], ['dark', 0.3]] : WHITE, salt: 80 + s, ends: ['dark', 'dark'] }); k.bell([s * 23, -6, 71], 3.5, 3.5, { still: true, both: false }); smallGun(k, [s * 6, 0, -28], [s, 0.2, 0], { r: 1.8, yaw: 0.4, square: s > 0 }); }
}
function wheel(k) {
  for (let i = 0; i < SLOTS; i++) {
    const a = (i / SLOTS) * TAU, burnt = i === 6, next = ((i + 0.5) / SLOTS) * TAU, of = [GREY, GREY, BLACK, GREY, [['primer', 0.6], ['body', 0.4]], GREY, BLACK, WHITE, GREY, BLACK][i];
    outward(k, a, () => k.turned(([x, y, z]) => [x + R, y, z], () => {
      if (burnt) { // the block they burnt their way out of: bare floors and girders, still alight
        for (let f = 0; f < 4; f++) box(k, [9 - 4 * hash(f, 1), 0.7, 16], [-1.4 - 2 * hash(f, 2), -8.6 + f * 5.6, 0], f % 2 ? 'dark' : 'primer', { cut: 0.1, rot: [0.06 * (f - 1), 0, (hash(f, 3) - 0.5) * 0.3] }); for (let q = 0; q < 16; q++) k.rod([-5 + 10 * hash(q, 4), -9 + 18 * hash(q, 5), -8 + 16 * hash(q, 6)], [-3 + 11 * hash(q, 7), -9 + 18 * hash(q, 8), -8 + 16 * hash(q, 9)], 0.3, { seg: 4, paint: q % 3 ? 'metal' : 'primer' }); for (let q = 0; q < 9; q++) box(k, [0.4, 2.6, 3], [-3, -7 + 5.6 * (q % 3), -5 + 5 * Math.floor(q / 3)], hash(q, 3) > 0.4 ? 'lamp' : 'vein', { cut: 0 });
        return;
      }
      armoured(k, [[-9, cutBox(6, 9.6, 1.6)], [9, cutBox(6, 9.6, 1.6)]], { of, salt: i * 5, across: 2, long: 4.5, faces: [1, 2, 3, 4, 5, 6, 7, 0], ends: ['dark', 'dark'], rise: 0.3 });
      placed(k, [6.8, -9.2, 0], 0, () => bars(k, 3, 6, i)); placed(k, [0.4, -9.2, -9.8], Math.PI / 2, () => bars(k, 3, 4, i + 20)); for (const e of [-1, 1]) for (const z of [-9.4, 9.4]) box(k, [15, 1.4, 2.2], [0.4, e * 9.6, z], 'dark', { cut: 0.3 });
      if (i % 3 === 2) box(k, [1, 7, 8], [8.6, 3 - i * 0.6, 3], i % 2 ? 'accent' : 'primer', { cut: 0.2, rot: [0.1 * i, 0, 0] }); if (i % 2) tinyGun(k, [2, 9.8, -4], [0, 1, 0], 0.6, 1.8); else k.repainted(i % 4 ? { body: 'iron', patch: 'keen' } : {}, () => mainGun(k, [-0.5, 4, 9.6], [0, 0, 1], { r: 2.2, yaw: 0.4, pitch: 0.1, square: i % 4 > 0 }));
    }));
    const p = (r, q, z) => [Math.cos(q) * r, Math.sin(q) * r, z], b = ((i + 1) / SLOTS) * TAU; for (const z of [-5.4, 5.4]) beam(k, p(R - 1, a + 0.2, z), p(R - 1, b - 0.2, z), 1.7, 1.7, { up: [0, 0, 1], of: i % 2 ? BLACK : GREY, salt: i, small: 0.2 });
    if (i % 2) truss(k, p(13, a, 0), p(R - 6.4, a, 0), 4.4, 4.4, 5, { up: [0, 0, 1], r: 0.44, paint: 'patch' });
    if (i % 2 === 0) outward(k, next, () => { // a cutting torch as long as a frigate, on the ring's edge, with its tanks
      beam(k, [R - 2, 0, 0], [R + 9, 0, -7], 2, 2.6, { w1: 1.6, h1: 2, up: [0, 1, 0], of: [['accent', 0.8], ['dark', 0.2]], salt: i }); for (const s of [-1, 1]) k.drum([R + 2, s * 3.4], [[-8, 0.01, 0.01, 'primer'], [-7, 1.6, 1.6, 'primer'], [-5, 2, 2, 'primer'], [2, 2, 2, 'patch'], [5, 2, 2, 'primer'], [7, 1.6, 1.6, 'primer'], [8, 0.01, 0.01, 'primer']], { seg: 14, both: false });
      k.turned(([x, y, z]) => [TIP - z, y, -9 + x], () => { k.drum([0, 0], [[0, 1.5, 1.5, 'soot'], [0, 2.5, 2.5, 'metal'], [3, 1.9, 1.9, 'soot'], [9, 1.7, 1.7, 'metal'], [9, 2.3, 2.3, 'patch'], [13, 2.5, 2.5, 'accent'], [16, 2.5, 2.5, 'patch'], [22, 2.8, 2.8, 'dark'], [22, 0.01, 0.01, 'dark']], { seg: 18, both: false }); k.drum([0, 0], [[0.2, 0.01, 0.01, 'vein'], [0.2, 1.6, 1.6, 'vein']], { seg: 14, both: false }); for (const s of [-1, 1]) k.rod([s * 2.6, 0, 5], [s * 2.2, 0, 21], 0.42, { seg: 6, paint: 'metal' }); });
    });
  }
}
export const WHEEL = shipOf({ name: 'the wheel', radius: 100, hull: spine, ring: wheel, turrets: [{ at: [0, 5.4, -44], up: 1 }, { at: [0, -5.4, -44], up: -1 }, { at: [0, 6.2, 27], up: 1 }], beam: { at: [0, 5.4, -66], up: 1 } });
