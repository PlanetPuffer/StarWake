// The prison barge (docs/superpowers/specs/2026-12-29-prison-barge-design.md): two cell blocks with a yard between them, which the prisoners
// took over and armed with what they had. Three drums of rockets like a revolver's, one of them under her; a navy's catch-beam on a tower at
// her stern; a battery of scrap guns at the head of the yard. `BARGE` is her design, as render/warship.js builds it. Where everything stands,
// and what the sim flies: bargelayout.js. What she is built of: bargeparts.js.
import { BLACK, GREY, TAU, WHITE, armoured, bars, beam, box, cabin, cable, cutBox, flood, hash, hazard, lights, loft, louvres, mainGun, pipes, placed, rolled, smallGun, tinyGun, truss } from './bargeparts.js';
import { fuel } from './bargesmall.js';
import { BANKS, BARRELS, BELLS, BLOCKS, BOARDS, CATCH, CELLS, CHUTES, CUTS, DRUM, DRUMS, FITTINGS, FUEL, HATCH, LENGTH, LIES, PORTS, RACK, RIBS, ROCKET, SCARS, UNIT, pieceOf } from './bargelayout.js';

const CHAMBERS = DRUM.tubes, BORE = LIES[1]; // a drum's chambers, and how far out from its middle they are bored

/** A turret's foot: a barbette, a turntable, and two cheeks that hold what turns between them at `high`. */
function foot(k, wide, high, of) {
  k.drum([0, 0], [[-2.6, 8.4, 8.4, 'patch'], [0.2, 8, 8, 'dark'], [0.2, 7.4, 7.4, 'metal'], [1, 7.4, 7.4, 'accent'], [1.6, 7, 7, 'dark'], [1.6, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 30, both: false }); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; k.rod([Math.cos(a) * 7.8, 0, Math.sin(a) * 7.8], [Math.cos(a) * 7.8, 0.7, Math.sin(a) * 7.8], 0.36, { seg: 6, paint: 'metal' }); }
  for (const s of [-1, 1]) { beam(k, [s * wide, 1.2, 1], [s * wide, high + 2.4, 0], 1.15, 4, { w1: 1, h1: 2.5, up: [0, 0, 1], of, salt: 7 + s, across: 2, long: 2.8, small: 0.6, rise: 0.2 }); k.rod([s * (wide - 1.4), high, 0], [s * (wide + 1.9), high, 0], 1.7, { seg: 14, paint: 'metal' }); k.rod([s * (wide + 1.5), high, 0], [s * (wide + 2.3), high, 0], 1.2, { seg: 10, paint: 'accent' }); k.rod([s * (wide - 0.6), 2, 5.2], [s * (wide - 1), high - 3.6, 2.6], 0.55, { seg: 8, paint: 'metal' }); }
}
/** The frame the rocket drum turns in, like a revolver's: a strap over and under, a shield behind with the pawl on it, and before the top chamber a guide with slots burnt black. */
function cradle(k) {
  for (const y of [-7.5, 7.5]) { box(k, [4.2, 1.7, 13], [0, y, 0.4], 'patch', { cut: 0.4 }); box(k, [2.6, 0.7, 10], [0, y + Math.sign(y) * 1, 0.4], y > 0 ? 'accent' : 'dark', { cut: 0.2 }); }
  for (const s of [-1, 1]) { box(k, [1.7, 5.6, 17.4], [s * 7.3, 0, 0.6], 'body', { cut: 0.4 }); box(k, [1, 3, 7], [s * 8, 0, 0], 'primer', { cut: 0.3 }); }
  k.drum([0, 0], [[7.4, 0.01, 0.01, 'dark'], [7.4, 7.4, 7.4, 'dark'], [8, 7.7, 7.7, 'body'], [9.4, 7.2, 7.2, 'dark'], [9.4, 5, 5, 'patch'], [10.8, 4.2, 4.2, 'dark'], [10.8, 0.01, 0.01, 'dark']], { ring: 'square', both: false }); box(k, [2.2, 4.4, 3], [0, 5, 10.4], 'metal', { cut: 0.4 }); box(k, [1.2, 2.8, 4.6], [0, 8, 10.6], 'accent', { cut: 0.3, rot: [-0.5, 0, 0] });
  k.drum([0, BORE], [[-14.6, 1.9, 1.9, 'soot'], [-14.6, 2.6, 2.6, 'metal'], [-13.6, 2.7, 2.7, 'dark'], [-8.6, 2.5, 2.5, 'body'], [-7.4, 3, 3, 'dark'], [-7.4, 2, 2, 'soot'], [-14.6, 1.9, 1.9, 'soot']], { seg: 18, both: false }); for (const s of [-1, 1]) for (const z of [-12.6, -10.8]) box(k, [0.4, 1.2, 1], [s * 2.55, BORE, z], 'soot', { cut: 0 }); box(k, [3.4, 2.4, 6], [0, 7, -9.4], 'body', { cut: 0.5 }); box(k, [1.4, 5, 1.6], [0, -4.6, -7.6], 'dark', { cut: 0.3 });
}
/** The drum: eight chambers bored through one great fluted block, a toothed ring behind. */
function drum(k) {
  k.drum([0, 0], [[-6.6, 0.01, 0.01, 'dark'], [-6.6, 2.2, 2.2, 'metal'], [-6.2, 2.4, 2.4, 'dark'], [-6.2, 3, 3, 'dark'], [6.2, 3, 3, 'dark'], [6.2, 0.01, 0.01, 'dark']], { seg: 20, both: false });
  for (let i = 0; i < CHAMBERS; i++) rolled(k, [0, 0, 0], -(i / CHAMBERS) * TAU, () => {
    k.drum([0, BORE], [[4.4, 0.01, 0.01, 'soot'], [4.4, 1.62, 1.62, 'soot'], [-6.6, 1.62, 1.62, 'soot']], { seg: 10, both: false }); k.drum([0, BORE], [[-6.6, 1.6, 1.6, 'metal'], [-6.6, 2, 2, 'metal'], [-5.8, 2.1, 2.1, i % 2 ? 'accent' : 'patch'], [-4.9, 2.1, 2.1, 'body'], [5.6, 2.1, 2.1, 'dark'], [5.6, 0.4, 0.4, 'dark']], { seg: 12, both: false });
    box(k, [2.3, 1.1, 10.4], [0, 5.9, 0.4], 'body', { cut: 0.35 }); box(k, [1.1, 0.5, 5], [0, 6.5, 1], i % 4 ? 'patch' : 'primer', { cut: 0.15 }); k.rod([1.7, 5.1, -5], [1.7, 5.1, 5.6], 0.26, { seg: 6, paint: 'metal' });
    box(k, [1.5, 1.3, 1.2], [0, 6.2, 6.5], 'metal', { cut: 0.2 });
  });
  k.drum([0, 0], [[5.7, 3, 3, 'dark'], [5.7, 6, 6, 'metal'], [7.1, 6, 6, 'dark'], [7.1, 3, 3, 'dark']], { seg: 24, both: false });
}
/** One of its rockets, its nose toward -z, its middle at the origin. */
const rocket = (k) => k.drum([0, 0], ROCKET.map(([z, r, paint]) => [z, r, r, paint]), { seg: 10, both: false });
/** The catch-beam: a navy's white housing, a stack of coils out of it, and four long jaws that close in on the beam. */
function catcher(k) {
  armoured(k, [[2, cutBox(4.4, 4.2, 1.2)], [3, cutBox(5, 4.8, 1.5)], [9, cutBox(5, 4.8, 1.5)], [11, cutBox(3.8, 3.8, 1.2)]], { of: WHITE, salt: 4, across: 2, long: 2.6, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], small: 0.8 }); hazard(k, loft(k, [[4, cutBox(5.1, 4.9, 1.5)], [6, cutBox(5.1, 4.9, 1.5)]], { paint: () => 'dark' }), 0, [4.1, 5.9], [0.06, 0.94], { bar: 0.4 });
  k.drum([0, 0], [[-12, 1.6, 1.6, 'metal'], [2.4, 2.4, 2.4, 'dark']], { seg: 18, both: false }); for (let i = 0; i < 6; i++) { const z = 1.2 - i * 1.7, r = 4.4 - i * 0.3; k.drum([0, 0], [[z - 0.5, 1.4, 1.4, 'dark'], [z - 0.5, r - 0.2, r - 0.2, 'mark'], [z - 0.3, r, r, 'mark'], [z + 0.3, r, r, 'dark'], [z + 0.5, r - 0.2, r - 0.2, 'dark'], [z + 0.5, 1.4, 1.4, 'dark']], { seg: 24, both: false }); }
  for (let i = 0; i < 4; i++) rolled(k, [0, 0, 0], (i / 4) * TAU + 0.78, () => { const way = [[0, 5.2, 4], [0, 6.4, -3], [0, 6, -10], [0, 4, -17], [0, 2.3, -20.6]]; for (let j = 0; j < 4; j++) { beam(k, way[j], way[j + 1], 0.95 - j * 0.12, 1.3 - j * 0.16, { w1: 0.83 - j * 0.12, h1: 1.14 - j * 0.16, up: [1, 0, 0], of: j % 2 ? BLACK : WHITE, salt: i * 5 + j, long: 2.4, small: 0.2 }); box(k, [2.3 - j * 0.26, 2.5 - j * 0.3, 1.8], way[j], 'accent', { cut: 0.3 }); } k.rod([0, 3.9, 3], [0, 5, -4], 0.32, { seg: 6, paint: 'metal' }); });
  for (const s of [-1, 1]) cable(k, [s * 2.4, 3.6, 10], [s * 5, -8.6, 5], 1.6, [0, 0, 1], { r: 0.42 }); for (const s of [-1, 1]) box(k, [2.6, 3.4, 4.4], [s * 6, 0, 1], 'patch', { cut: 0.5 });
}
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
  flood(k, [3.6, 32.4, z - 5], [0.1, -0.4, -1], 0.8); smallGun(k, [4.6, 22.4, z - 6.6], [0, 1, 0], { r: 1.2, yaw: 0.4 });
}
/** One of her two cell blocks, `s` -1 or 1, with the guns on its roof and the prow before it. */
function* block(k, s) {
  const x = s * 25; armoured(k, [[-40, cutBox(8, 9, 1.8, x, 0)], [46, cutBox(8, 9, 1.8, x, 0)]], { of: GREY, salt: 7 + s, across: 3, long: 4.6, faces: [0, 1, 7, 3, 4, 5], ends: ['dark', 'dark'], rise: 0.26 });
  yield;
  placed(k, [x + s * 8.6, -6.4, 3], s > 0 ? 0 : Math.PI, () => bars(k, CELLS.decks, CELLS.across, 5 + s)); placed(k, [x - s * 8.6, -6.4, 8], s > 0 ? Math.PI : 0, () => bars(k, 2, 24, 9 + s));
  yield;
  for (const [i, z] of RIBS.entries()) { beam(k, [x + s * 9.8, 8.4, z], [x + s * 9.8, -8.6, z], 1.5, 2.2, { up: [0, 0, 1], of: i % 2 ? BLACK : GREY, salt: i, small: 0.3 }); beam(k, [x + s * 9.6, 8.6, z], [x + s * 2, 11, z], 1.2, 2, { up: [0, 0, 1], of: BLACK, salt: i + 9 }); for (const y of [7, -7]) box(k, [3.6, 1.8, 5], [x + s * 10, y, z], 'dark', { cut: 0.3 }); }
  // Her two prows, blunt and burnt black, that hold the yard's mouth between them.
  yield;
  const p = armoured(k, [[-66, cutBox(4.4, 6.6, 1.6, x + s * 1.6, 0.4)], [-60, cutBox(7, 9, 2, x + s * 0.6, 0)], [-40, cutBox(8.8, 10.4, 2.2, x, 0)]], { of: s > 0 ? BLACK : GREY, salt: 21 + s, across: 3, long: 4, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.3 }); hazard(k, p, 0, [-48, -43], [0.04, 0.96], { bar: 0.7 }); for (const j of [2, 6]) lights(k, p, j, 0.55, [-58, -42], { gap: 1.4, wide: 0.5, tall: 0.4, off: 0.3, on: 0.5, salt: j }); box(k, [9, 11, 1.6], [x + s * 1.4, 0.2, -66.6], 'patch', { cut: 1.4 });
  yield;
  if (s < 0) { BOARDS.forEach(([y, z, h, l, paint, a], q) => box(k, [0.7, h, l], [x - 10.4 - q * 0.2, y, z], paint, { cut: 0.15, rot: [a, 0, 0] })); }
  yield;
  for (const z of s > 0 ? [-11, 16, 34] : [-32, 6, 40]) tinyGun(k, [x + s * 4, 9.4, z], [0, 1, 0], s * 0.8, 1.7); k.repainted(s > 0 ? { body: 'iron', patch: 'keen' } : {}, () => mainGun(k, [x, 9.6, s > 0 ? 4 : 28], [0, 1, 0], { r: 2.4, yaw: 0.6, pitch: 0.12, square: true })); pipes(k, [[x - s * 5, 9.8, -36], [x - s * 5, 9.8, 44]], 0.34, 2, { side: [0, 1, 0] });
}
/** Between the blocks: the yard, its floor lit along its edges, the scrap guns before it and the engines behind. */
function* middle(k) {
  armoured(k, [[-44, cutBox(16.6, 2.4, 1, 0, -10)], [48, cutBox(16.6, 2.4, 1, 0, -10)]], { of: [['dark', 0.6], ['patch', 0.4]], salt: 33, across: 5, long: 5, faces: [0, 1, 3, 4, 5, 7], rise: 0.12, small: 0.2 });
  yield;
  for (const s of [-1, 1]) { for (let i = 0; i < 15; i++) box(k, [0.8, 0.3, 2.2], [s * 13.6, -7.3, -22 + i * 4.6], i % 3 ? 'vein' : 'accent', { cut: 0 }); box(k, [0.7, 0.24, 62], [s * 4.6, -7.4, 14], 'accent', { cut: 0 }); }
  yield;
  for (const z of [15, 39]) { for (const s of [-1, 1]) truss(k, [s * 17, 9, z], [s * 12, 20, z], 2, 2, 3, { up: [0, 0, 1], r: 0.3 }); truss(k, [-12.6, 20, z], [12.6, 20, z], 2.4, 2.4, 8, { r: 0.32 }); for (const x of [-7, 0, 7]) { box(k, [1, 0.7, 3], [x, 18.7, z], 'dark', { cut: 0.1 }); flood(k, [x, 18.4, z], [0, -1, -0.2], 0.9); } }
  // The battery: short fat barrels in a slab of plate, with the heap of scrap and the chutes that feed them behind.
  yield;
  armoured(k, [[-46, cutBox(16.8, 6.4, 1.6, 0, -4.6)], [-34, cutBox(16.8, 6.8, 1.6, 0, -4.2)]], { of: [['primer', 0.5], ['patch', 0.5]], salt: 44, across: 5, long: 4, faces: [0, 1, 4, 7], ends: ['dark', 'dark'], rise: 0.3 });
  yield;
  for (let i = 0; i < 90; i++) { const u = hash(i, 1), v = hash(i, 2), high = 9 * (1 - Math.abs(u - 0.5) * 1.7) * (1 - v * 0.7); box(k, [2 + 3 * hash(i, 3), 0.6, 1.6 + 3 * hash(i, 4)], [(u - 0.5) * 27, -6.4 + 0.8 * high * hash(i, 5), -32 + 15 * v], ['body', 'primer', 'patch', 'iron', 'dark'][i % 5], { cut: 0, rot: [hash(i, 6) * 2, hash(i, 7) * 3, hash(i, 8) * 2] }); }
  yield;
  for (const s of [-1, 1]) { beam(k, [s * 8, 3, -22], [s * 7, 3.6, -36], 2.4, 0.5, { of: [['accent', 0.6], ['dark', 0.4]], salt: s }); box(k, [6, 3, 4], [s * 7, 3.4, -37], 'patch', { cut: 0.6 }); }
  // Her stern: one great engine block across her whole breadth, the torn bridge on one side of it.
  yield;
  const e = armoured(k, [[44, cutBox(31, 9.6, 2.4)], [60, cutBox(32, 9.8, 2.4)], [68, cutBox(28, 8, 2.2)]], { of: GREY, salt: 55, across: 7, long: 4.6, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.28 }); for (const j of [2, 6]) louvres(k, e, j, [48, 62], [0.16, 0.84], 10, 0.6); hazard(k, e, 0, [45, 47.4], [0.1, 0.9], { bar: 0.8 });
  yield;
  for (const [x, y, z] of BELLS) k.bell([x, y, z], 5, 5, { still: true, both: false, long: 1.1 }); k.turned(([x, y, z]) => [x - 19, y - 8.6, z + 2], () => bridge(k));
}

/** One short barrel of her scrap guns, its mouth at [x, y, z], hot at its breech while it winds up. */
function barrel(k, [x, y, z], i) {
  k.drum([x, y], [[z, 2.1, 2.1, 'soot'], [z, 3, 3, 'metal'], [z + 1.2, 3.1, 3.1, i % 3 ? 'patch' : 'accent'], [z + 3, 2.7, 2.7, 'dark'], [z + 6, 2.7, 2.7, 'metal'], [z + 8, 3, 3, 'dark']], { seg: 20, both: false });
  k.drum([x, y], [[z + 2.4, 0.01, 0.01, 'lamp'], [z + 2.4, 1.9, 1.9, 'lamp'], [z + 2.4, 2.2, 2.2, 'soot'], [z, 2.2, 2.2, 'soot']], { seg: 20, both: false });
}
/** What is left of one: split open, its strips bent back. */
const burst = (k, [x, y, z], i) => { for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU + i, c = Math.cos(a), n = Math.sin(a), w = 3.2 + 2 * hash(i, j); k.rod([x + c * 2.5, y + n * 2.5, z + 8], [x + c * 2.6, y + n * 2.6, z + 4.6], 0.7, { r1: 0.5, seg: 5, paint: j % 2 ? 'metal' : 'dark' }); k.rod([x + c * 2.6, y + n * 2.6, z + 4.6], [x + c * w, y + n * w, z + 2.4 + hash(j, i)], 0.5, { r1: 0.14, seg: 5, paint: 'soot' }); } };

/** `draw` in the frame of a swivel at `at`, `up` 1 or -1, `s` its size. */
const seated = (k, [x, y, z], up, s, draw) => k.turned(([a, b, c]) => [x + up * s * a, y + up * s * b, z + s * c], draw);
const by = (v, d) => v.map((x) => x * d);
/** A swivel called `name`: `stand` turns about its foot with its yaw, `head`, drawn about its trunnions, tips with its pitch as well, and `spins`, if it has one, turns in that about the way it looks; `wreck` is what is left. */
function swivel(k, rig, name, { at, pivot, frame, s }, stand, head, wreck, spins = null) {
  const up = frame[1][1], [right, over] = frame;
  rig.act(name, {}, () => k.move(at, ({ fittings }) => ({ turn: by(over, fittings[name].yaw) }), () => {
    seated(k, at, up, s, () => stand(k));
    k.move(pivot, ({ fittings }) => ({ turn: by(right, fittings[name].pitch) }), () => {
      seated(k, pivot, up, s, () => head(k));
      if (spins) k.move(pivot, ({ fittings }) => ({ turn: [0, 0, fittings[name].turned ?? 0] }), () => seated(k, pivot, up, s, () => spins(k)));
    });
  }));
  rig.act(name, { when: 'gone' }, () => seated(k, at, up, s, () => wreck(k)));
}
/** A swivel's cheeks snapped off over its ring. */
const stumps = (wide) => (k) => {
  k.drum([0, 0], [[-2.6, 8.4, 8.4, 'patch'], [0.2, 8, 8, 'dark'], [0.2, 7.4, 7.4, 'soot'], [1.2, 7, 7, 'soot'], [0.6, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 22, both: false });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.rod([s * wide * 0.7, 0.4, 3 - i * 2], [s * (wide * 0.7 + 1.6 * (hash(i, s + 2) - 0.5)), 2.6 + 3.4 * hash(i, s + 5), 3 - i * 2 + 1.4 * (hash(i, 9) - 0.5)], 0.8, { r1: 0.2, seg: 5, paint: i % 2 ? 'metal' : 'soot' });
};
/** The tower her emitter stands on: a plated trunk with braces to her stern's corners, a rail round its head. */
function mast(k) {
  const [x, y, z] = CATCH.foot, top = CATCH.at[1];
  beam(k, [x, y - 1, z], [x, top - 2.4, z], 6.4, 5.4, { w1: 5.6, h1: 5, up: [0, 0, 1], of: GREY, salt: 91, across: 3, long: 3.2, small: 0.8, rise: 0.24, then: (h, l) => { hazard(k, h, 0, [l - 3.4, l - 0.8], [0.06, 0.94], { bar: 0.5 }); lights(k, h, 2, 0.4, [1.4, l - 4], { gap: 1.3, wide: 0.5, tall: 0.4, off: 0.3, on: 0.7, salt: 3 }); lights(k, h, 6, 0.6, [1.4, l - 4], { gap: 1.3, wide: 0.5, tall: 0.4, off: 0.3, on: 0.7, salt: 5 }); } });
  k.turned(([a, b, c]) => [x + a, top + b, z + c], () => k.drum([0, 0], [[-3, 5, 5, 'dark'], [-2, 8.6, 8.6, 'patch'], [-0.6, 8.6, 8.6, 'metal'], [-0.4, 8.5, 8.5, 'dark'], [-0.4, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 26, both: false }));
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([x + a * 5.2, y, z + b * 6], [x + a * 5.4, top - 2.6, z + b * 4.4], 0.5, { seg: 6, paint: 'metal' });
}
/** The hatch at the back of her yard: a frame of striped beams with lamps in it that light as it opens, dark behind, and a slatted door that swings up out of the way. */
function hatch(k, rig) {
  const { wide, sill, head, face, back } = HATCH, z = (face + back) / 2, long = back - face, high = head - sill;
  for (const s of [-1, 1]) {
    armoured(k, [[face, cutBox(1.1, (head + 9) / 2, 0.3, s * (wide + 1.1), (head - 5.4) / 2)], [back, cutBox(1.1, (head + 9) / 2, 0.3, s * (wide + 1.1), (head - 5.4) / 2)]], { of: BLACK, salt: 61 + s, across: 2, long: 2.4, small: 0.2, rise: 0.12 });
    for (let i = 0; i < 4; i++) box(k, [0.3, high / 4 - 0.5, 0.3], [s * (wide + 1.1), sill + (i + 0.5) * high / 4, face - 0.05], 'accent', { cut: 0.05 });
    k.rod([s * (wide - 0.3), sill, back - 1], [s * (wide - 0.3), head, back - 1], 0.3, { seg: 6, paint: 'metal' });
  }
  const top = armoured(k, [[face, cutBox(wide + 2.2, 0.9, 0.3, 0, head + 0.9)], [back, cutBox(wide + 2.2, 0.9, 0.3, 0, head + 0.9)]], { of: BLACK, salt: 64, across: 4, long: 2.4, small: 0.2, rise: 0.12 });
  hazard(k, top, 0, [face + 0.5, back - 0.6], [0.05, 0.95], { bar: 0.6 });
  box(k, [2 * wide, sill + 7.4, long], [0, (sill - 7.4) / 2, z], 'dark', { cut: 0.2 });
  box(k, [2 * wide, 0.16, long - 0.6], [0, sill + 0.05, z], 'metal', { cut: 0 });
  box(k, [2 * wide, high, 0.3], [0, (sill + head) / 2, back + 0.2], 'soot', { cut: 0 });
  rig.act('hatch', {}, () => {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(k, [0.8, 0.8, 0.4], [s * (wide + 1.1), sill + 0.6 + i * (high - 1.2) / 2, face - 0.5], 'lamp', { cut: 0.1 });
    for (let i = 0; i < 5; i++) box(k, [0.24, 0.2, long - 1.4], [(i - 2) * wide * 0.42, sill + 0.2, z], 'lamp', { cut: 0 });
  });
  rig.act('hatch', { how: 'turn', hinge: [0, head - 0.2, face + 0.3], axis: [1, 0, 0], turn: 1.6 }, () => {
    for (let i = 0; i < 6; i++) box(k, [2 * wide - 0.3, high / 6 - 0.12, 0.5], [0, sill + 0.1 + (i + 0.5) * (high - 0.3) / 6, face + 0.35], i % 3 === 1 ? 'accent' : i % 2 ? 'patch' : 'primer', { cut: 0.12 });
    for (const s of [-1, 1]) box(k, [0.7, high - 0.6, 0.3], [s * wide * 0.55, (sill + head) / 2 - 0.1, face], 'metal', { cut: 0.08 });
  });
}
/** The rack on her stern, two rails on posts aft over its edge, and the house her fire drums roll out of. */
function rack(k) {
  const { x, y, end, house: [z0, z1] } = RACK, low = y - 1.42;
  for (const s of [-1, 1]) { beam(k, [x + s * 1.5, low - 0.35, z1 - 1], [x + s * 1.5, low - 0.35, end], 0.3, 0.34, { of: BLACK, long: 3, small: 0.2, salt: 70 + s }); k.rod([x + s * 2.3, y - 0.2, z1], [x + s * 2.3, y - 0.2, end], 0.16, { seg: 6, paint: 'accent' }); for (let i = 0; i < 4; i++) k.rod([x + s * 2.3, 9.6, z1 + 1 + i * 5.2], [x + s * 2.3, y - 0.1, z1 + 1 + i * 5.2], 0.2, { seg: 6, paint: 'metal' }); }
  for (let i = 0; i < 4; i++) box(k, [4.4, 0.4, 0.6], [x, low - 0.8, z1 + 1 + i * 5.2], 'dark', { cut: 0.1 });
  const roof = armoured(k, [[z0, cutBox(3, 2.8, 0.7, x, 12.6)], [z1, cutBox(3, 2.8, 0.7, x, 12.6)]], { of: [['primer', 0.6], ['patch', 0.4]], salt: 77, across: 2, long: 2.4, faces: [0, 1, 2, 6, 7], ends: ['dark', 'dark'], rise: 0.16 });
  hazard(k, roof, 0, [z0 + 0.4, z1 - 0.4], [0.06, 0.94], { bar: 0.5 });
  box(k, [4.4, 3.3, 0.3], [x, y, z1 + 0.05], 'soot', { cut: 0.3 });
}
/** A chute under her, its mouth toward -y at the origin: a square trunk of plate, so `long`, striped round its lip, black inside, with a flap hung open and a lamp to either side. */
function chute(k, long) {
  for (const s of [-1, 1]) {
    box(k, [0.6, long, 5.4], [s * 2.7, 0.2 + long / 2, 0], 'patch', { cut: 0.1 });
    box(k, [5.4, long, 0.6], [0, 0.2 + long / 2, s * 2.7], 'body', { cut: 0.1 });
    box(k, [0.9, 0.7, 6.2], [s * 2.75, 0.35, 0], 'accent', { cut: 0.12 });
    box(k, [4.6, 0.7, 0.9], [0, 0.35, s * 2.75], 'dark', { cut: 0.12 });
    for (const z of [-1.6, 0, 1.6]) box(k, [0.12, 0.72, 0.7], [s * 3.18, 0.35, z], 'dark', { cut: 0, rot: [0.5, 0, 0] });
    k.rod([s * 2.9, 0.9, 2.2], [s * 2.9, long, 2.2], 0.28, { seg: 6, paint: 'metal' });
    box(k, [0.7, 0.5, 0.7], [s * 2.6, 0.95, -3], 'vein', { cut: 0.1 });
  }
  box(k, [4.8, 0.3, 4.8], [0, 1.6, 0], 'soot', { cut: 0 });
  box(k, [4.6, 3.2, 0.3], [0, -1.2, 3.1], 'primer', { cut: 0.1, rot: [0.18, 0, 0] });
}
/** One of her ports, its mouth toward -y at the origin, `half` its opening: a short square chute of rusted plate with a worn lip, its throat black. */
function portChute(k, half) {
  const w = half + 0.16, long = 5;
  for (const s of [-1, 1]) {
    box(k, [0.32, long, 2 * w + 0.32], [s * w, 0.2 + long / 2, 0], 'primer', { cut: 0 });
    box(k, [2 * w - 0.32, long, 0.32], [0, 0.2 + long / 2, s * w], 'mark', { cut: 0 });
    box(k, [0.5, 0.44, 2 * w + 0.7], [s * (w + 0.1), 0.22, 0], 'metal', { cut: 0.1 });
    box(k, [2 * w - 0.3, 0.44, 0.5], [0, 0.22, s * (w + 0.1)], 'dark', { cut: 0.1 });
  }
  box(k, [2 * half, 0.3, 2 * half], [0, 1.8, 0], 'soot', { cut: 0 });
}
/** Where drum `i` stands in her yard. */
const fuelAt = (i) => [((i % 8) - 3.5) * 3.35 + (hash(i, 1) - 0.5) * 0.4, -5.4, -8 + Math.floor(i / 8) * 5 + (hash(i, 2) - 0.5) * 0.7];

function* draw(k, rig) {
  for (const s of [-1, 1]) { yield* block(k, s); yield; }
  yield* middle(k);
  yield;
  for (let i = 0; i < FUEL; i++) { const [x, y, z] = fuelAt(i); k.turned(([a, b, c]) => [a + x, b + y, c + z], () => fuel(k)); if (i % 16 === 15) yield; }
  yield;
  for (const [i, { barrels }] of BANKS.entries()) {
    rig.act(`bank-${i + 1}`, {}, () => { for (const b of barrels) barrel(k, BARRELS[b], b); });
    rig.act(`bank-${i + 1}`, { when: 'gone' }, () => { for (const b of barrels) burst(k, BARRELS[b], b); });
    yield;
  }
  for (const s of [-1, 1]) { rig.act(s < 0 ? 'break-left' : 'break-right', { when: 'gone' }, () => wound(k, s)); yield; }
  mast(k);
  yield;
  rack(k);
  for (const { at: [x, y, z], way: [out] } of CHUTES) k.turned(([a, b, c]) => (out ? [x - out * b, y + out * a, z + c] : [x + a, y + b, z + c]), () => chute(k, out ? 9 : 4)); // (turned to look out along its `way`)
  yield;
  for (const [i, { at: [x, y, z], way: [out, up], wide }] of PORTS.entries()) { k.turned(([a, b, c]) => (out ? [x - out * b, y + out * a, z + c] : [x - up * a, y - up * b, z + c]), () => portChute(k, wide)); if (i % 4 === 3) yield; }
  yield;
  hatch(k, rig);
  yield;
  for (const [i, d] of DRUMS.entries()) {
    swivel(k, rig, `drum-${i + 1}`, { ...d, s: DRUM.s }, () => foot(k, 9.6, DRUM.high, BLACK), () => { cradle(k); for (const s of [-1, 1]) box(k, [0.5, 1, 3], [s * 8.4, 2, -5], 'lamp', { cut: 0.1 }); }, stumps(9.6), () => {
      drum(k);
      for (let j = 0; j < CHAMBERS; j++) rig.act(`drum-${i + 1}`, { how: 'round', way: [0, 0, 0], delay: j / CHAMBERS }, () => rolled(k, [0, 0, 0], -(j / CHAMBERS) * TAU, () => k.turned(([x, y, z]) => [x, y + BORE, z + LIES[0]], () => rocket(k))));
    });
    yield;
  }
  swivel(k, rig, 'emitter', { ...CATCH, s: 1 }, () => foot(k, 7.4, CATCH.high, WHITE), () => catcher(k), stumps(7.4));
}

/** The side of her yard laid open where block `s` has broken off: posts torn short under her gantries' feet, beams bent out, sheets hanging, all black, embers in it. */
function wound(k, s) {
  const dark = [['soot', 0.5], ['dark', 0.5]];
  for (const z of [15, 39]) beam(k, [s * 16, -8, z], [s * 17, 9.6, z], 1.5, 2.2, { w1: 1.1, h1: 1.7, up: [0, 0, 1], of: dark, salt: z, small: 0 });
  beam(k, [s * 16.4, -7.6, -42], [s * 16.4, -7.6, 47], 1, 1.4, { of: dark, salt: 3, small: 0 });
  for (let i = 0; i < 17; i++) {
    const z = -42 + i * 5.4, l = 2 + 8 * hash(i, 1);
    beam(k, [s * 16, -9 + 7 * hash(i, 2), z], [s * (17 + l), -10 + 11 * hash(i, 3), z + 4 * (hash(i, 4) - 0.5)], 0.9, 1.3, { w1: 0.5, h1: 0.6, of: dark, salt: i, small: 0 });
    box(k, [0.6, 5 + 5 * hash(i, 5), 4.6], [s * (16.6 + 2 * hash(i, 6)), -7 + 5 * hash(i, 7), z], ['soot', 'dark', 'primer', 'patch'][i % 4], { cut: 0.3, rot: [0, 0.4 * (hash(i, 8) - 0.5), s * 0.7 * (hash(i, 9) - 0.5)] });
    if (i % 2) box(k, [0.7, 0.4, 2.4 + hash(i, 11)], [s * 17.4, -9 + 6 * hash(i, 10), z], 'mark', { cut: 0 });
  }
  for (let i = 0; i < 8; i++) { const y = -8 + 2.2 * i; k.rod([s * (18 + 13 * hash(i, 12)), y, 45], [s * (18 + 13 * hash(i, 12)), y + 2 * (hash(i, 13) - 0.5), 42 - 3 * hash(i, 14)], 0.5, { r1: 0.2, seg: 5, paint: i % 2 ? 'metal' : 'soot' }); }
}

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
/** Her design, as the Storm Fort's (stormfort.js). Prison grey and pale navy plate, with the gang's black, hazard yellow and rust over it. */
export const BARGE = freeze({
  id: 'barge', name: 'Prison barge', unit: UNIT, length: LENGTH, fittings: FITTINGS, scars: SCARS, cuts: CUTS, pieces: 9, sheds: BLOCKS, pieceOf, draw,
  look: {
    paints: { body: 0xaab3be, patch: 0x626874, dark: 0x30343c, metal: 0x9a968c, accent: 0xe2a01c, mark: 0xb06a38, primer: 0xb04a24, iron: 0xd2dde6, keen: 0xd8dade, soot: 0x0b0b0d, glass: 0x101820, vein: 0xffcf96, lamp: 0xff7a22, fire: 0xff6a18 },
    fill: 0.55, window: 0.9, lamp: 2.4, flame: { color: 0xff8a3a, long: 37.1 * UNIT, radius: 12.9 * UNIT, burn: 0.7 },
  },
});
