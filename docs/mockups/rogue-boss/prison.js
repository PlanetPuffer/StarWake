// 5. The prison ship: the navy's transport its prisoners took, now the gang's flagship. Long, narrow and grim; each flank four decks of
// barred cells behind five heavy ribs, with blast doors folded under the eaves that come down leaf by leaf over what is hurt. On her
// back the navy's own catch-beam for runaways; and what the gang has done to her: guns of three navies welded on, her bridge burst open
// and built again, the breach they broke out by closed with whatever plate there was, revolver drums of rockets on turrets, with racks and
// a crane to fill them, and prison shuttles along her keel with riot plates to put on their noses.
import * as THREE from 'three';
import { tinyGun } from '../../../src/gen/capitals/works.js';
import { mirrored } from '../../../src/gen/warships/ringwork.js';
import { NOISE_GLSL } from '../../../src/render/glsl.js';
import { mainGun, smallGun } from '../capital-look/parts.js';
import { PAINTS, TAU, armoured, beam, cabin, cable, clamp, cutBox, flood, hash, hazard, lampOf, lights, loft, louvres, mix, panel, pipes, rolled, truss } from './parts.js';

const GREY = [['body', 0.95], ['dark', 0.05]], BLACK = [['patch', 0.84], ['dark', 0.16]], WHITE = [['iron', 0.9], ['dark', 0.1]];
const box = (k, size, at, paint, o = {}) => k.box(size, at, { paint, both: false, ...o }), oct = (w, h, c, y = 0) => cutBox(w, h, c, 0, y);

// ---------- where everything is ----------

/** Her ribs along her, and the four stretches of cells between them; the decks' floors, from the top; how far out her wall stands. */
export const RIBS = [-48, -16, 16, 48], FLOORS = [12, 6, 0, -6, -12], WALL = 9.4;
export const ACROSS = 10, HALF = 16;
const PITCH = 2.93;
/** Window `n` (0 to 9) of deck `d` (0 the top) in stretch `i` on side `s` (1 or -1), a little outside the bars. */
export const windowAt = (s, i, d, n) => [s * (WALL + 1.2), FLOORS[d] - 2.9, RIBS[i] + HALF + (n - 4.5) * PITCH];
/** Where the gang closed the breach they broke out by: side, stretch, decks and windows it runs over. */
const BREACH = { s: -1, i: 1, d: [0, 1], n: [5, 8] };
const breached = (s, i, d, n) => s === BREACH.s && i === BREACH.i && d >= BREACH.d[0] && d <= BREACH.d[1] && n >= BREACH.n[0] && n <= BREACH.n[1];
/** The rocket drums' turrets and the catch-beam: where they stand, and which way is up for them. */
export const TURRETS = [{ at: [0, 20.6, -42], up: 1 }, { at: [0, 20.6, -20], up: 1 }, { at: [0, -20, -32], up: -1 }], CATCH = { at: [0, 20.4, 2], up: 1 };
export const CHAMBERS = 8, SHUTTLES = [8, 22, 36].flatMap((z) => [[8.4, -18.4, z], [-8.4, -18.4, z]]);
const SIZE = 0.9, PIVOT = 10, BORE = 4.3, EYE = 8.6;

// ---------- her hull ----------

function hull(k) {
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
  pad(0, 20.4, 41, 6.4); mainGun(k, [0, 21.2, 41], [0, 1, 0], { r: 2.4, yaw: 0.9, pitch: 0.12, square: true }); pad(0, 17.6, -56, 6); k.repainted({ body: 'iron', patch: 'keen' }, () => mainGun(k, [0, 18.4, -56], [0, 1, -0.05], { r: 2.3, yaw: 0.5, pitch: 0.1 }));
  for (const s of [-1, 1]) { pipes(k, [[s * 6.6, 16.4, -44], [s * 6.6, 16.4, 44]], 0.3, 2, { side: [0, 1, 0] }); for (const z of [-31, 12, 34]) tinyGun(k, [s * 4.4, 20.4, z], [0, 1, 0], s * 0.9, 1.6); for (const z of [-16, 16]) smallGun(k, [s * 13, 13.8, z], [s * 0.5, 1, 0], { r: 1.5, yaw: s * -1.2, pitch: 0.1, square: s > 0 }); for (const z of [18, 34]) tinyGun(k, [s * 3, -19, z], [0, -1, 0], s * 0.5, 1.5); }
}
/** A stretch of cells: four decks of seven windows, barred, in armoured wall. `glow`: only the light in them. */
function cells(k, s, i, glow) {
  const z0 = RIBS[i] + HALF;
  if (!glow) for (const [f, y] of FLOORS.entries()) { box(k, [5.4, 0.9, 29.2], [s * (WALL - 1.6), y, z0], f % 2 ? 'patch' : 'body', { cut: 0.2 }); box(k, [0.7, 0.42, 29], [s * (WALL + 1.3), y + 0.3, z0], 'metal', { cut: 0.1 }); }
  for (let d = 0; d < 4; d++) for (let n = 0; n < ACROSS; n++) {
    const [, y, z] = windowAt(s, i, d, n); if (breached(s, i, d, n)) continue; const v = hash(n + d * 13, i * 3 + s), out = (x) => s * (WALL + x);
    if (glow) { if (v > 0.12) box(k, [0.2, 2.5, 1.5], [out(-0.16), y, z], v > 0.7 ? 'vein' : 'lamp', { cut: 0 }); continue; }
    box(k, [3.4, 5.2, PITCH - 0.08], [out(-2.1), y, z], v > 0.93 ? 'patch' : 'body', { cut: 0.12 }); box(k, [0.8, 3.5, 2.35], [out(-0.5), y, z], 'dark', { cut: 0.2 }); box(k, [0.24, 2.7, 1.66], [out(-0.22), y, z], 'soot', { cut: 0 });
    for (const w of [-0.52, 0, 0.52]) k.rod([out(0.22), y - 1.5, z + w], [out(0.22), y + 1.5, z + w], 0.13, { seg: 5, paint: 'metal' }); box(k, [0.24, 0.24, 2], [out(0.26), y + 0.2, z], 'metal', { cut: 0 }); box(k, [0.7, 0.34, 2.2], [out(0.1), y - 1.9, z], 'metal', { cut: 0.08 });
  }
  if (!glow && s === BREACH.s && i === BREACH.i) { // the breach: torn lips, and the plate of five wrecks over it
    const c = [FLOORS[1], windowAt(s, i, 1, 6.5)[2]]; box(k, [2, 11.6, 11.6], [s * (WALL - 2.2), c[0], c[1]], 'soot', { cut: 0.4 });
    for (let q = 0; q < 16; q++) { const a = (q / 16) * TAU, y = c[0] + Math.sin(a) * 6.4, z = c[1] + Math.cos(a) * 6.2; box(k, [0.4, 2.4, 1.6], [s * (WALL + 0.5 + hash(q) * 0.8), y, z], q % 3 ? 'dark' : 'primer', { cut: 0.05, rot: [a, 0, (hash(q, 2) - 0.5) * 0.9] }); }
    [[3, -3, 5.6, 6.2, 'accent', 0.1], [3.2, 3.2, 5.4, 5.2, 'patch', -0.12], [-2.6, 2.8, 5.4, 6.2, 'primer', 0.06], [-2.8, -3, 5.6, 5.6, 'patch', -0.05], [0.4, 0, 3.4, 4, 'iron', 0.3]].forEach(([y, z, h, l, paint, a], q) => { const x = WALL + 0.35 + q * 0.16; box(k, [0.6, h, l], [s * x, c[0] + y, c[1] + z], paint, { cut: 0.12, rot: [a, 0, 0] }); for (const e of [-1, 1]) for (let b = 0; b < 4; b++) { const Y = e * (h / 2 - 0.5), Z = (b / 3 - 0.5) * (l - 1), C = Math.cos(a), N = Math.sin(a); k.rod([s * x, c[0] + y + Y * C - Z * N, c[1] + z + Y * N + Z * C], [s * (x + 0.6), c[0] + y + Y * C - Z * N, c[1] + z + Y * N + Z * C], 0.2, { seg: 5, paint: 'metal' }); } });
  }
}
/** The same stretch torn open to space: bare floors, broken walls, fire behind. */
function torn(k, s, i) {
  const z0 = RIBS[i] + HALF - 13.2;
  for (const [f, y] of FLOORS.entries()) for (let q = 0; q < 10; q++) { const out = 1.2 + 4 * hash(q, i * 5 + f); box(k, [out, 0.7, 2.9], [s * (6.4 + out / 2), y + (hash(q, f) - 0.5) * 0.3, z0 + q * 2.94], f % 2 ? 'dark' : 'body', { cut: 0.1, rot: [0, 0, s * (hash(q, f + 3) - 0.6) * 0.3] }); if (hash(q, f + 7) > 0.35) k.rod([s * (6.6 + out), y, z0 + q * 2.94], [s * (7.4 + out + hash(q, 4)), y - 1.8 - 1.6 * hash(q, f), z0 + 0.8 + q * 2.94], 0.17, { seg: 4, paint: 'primer' }); }
  for (let d = 0; d < 4; d++) for (let n = 0; n < ACROSS; n++) { const [, y, z] = windowAt(s, i, d, n), v = hash(n * 3 + d, i + 2); if (v > 0.3) box(k, [0.3, 2.2 + 2.4 * v, 2.2], [s * 6.5, y, z], v > 0.72 ? 'vein' : 'lamp', { cut: 0 }); if (v < 0.42) box(k, [2, 3.4 + v * 2, 2.2], [s * 8.2, y - 0.6, z], 'dark', { cut: 0.3, rot: [v - 0.2, 0, s * 0.3] }); if (v > 0.6) k.rod([s * 9, y - 2.6, z], [s * 9.4, y + 1 + v, z + 0.8], 0.15, { seg: 4, paint: 'metal' }); }
}
/** One leaf of a blast door, its middle at the origin, `s` the side it stands on. */
function leaf(k, s, n) {
  box(k, [1.1, 6.3, 28.6], [0, 0, 0], 'patch', { cut: 0.3 }); for (let q = 0; q < 7; q++) box(k, [0.8, 5.2, 3.5], [s * 0.4, 0, -12 + q * 4], q % 2 ? 'body' : 'patch', { cut: 0.25 }); for (const y of [-2.7, 2.7]) k.rod([s * 0.9, y, -13.8], [s * 0.9, y, 13.8], 0.34, { seg: 6, paint: 'metal' });
  box(k, [0.5, 1, 28], [s * 0.72, -2.2, 0], 'accent', { cut: 0.05 }); for (let q = 0; q < 18; q++) box(k, [0.4, 1.02, 0.6], [s * 0.85, -2.2, -13.2 + q * 1.55], 'soot', { cut: 0, rot: [0.5, 0, 0] }); for (const e of [-1, 1]) box(k, [1.9, 2.6, 1.6], [s * 0.3, 0.6, e * 13.6], n % 2 ? 'dark' : 'accent', { cut: 0.3 });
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

/** What the gang has hung on her: rockets racked along the wall and a crane to fill the drums with them, slabs of black and yellow plate. */
function bolted(k) {
  for (const s of [-1, 1]) {
    for (const [z, y] of [[RIBS[0] + 11, -7], [RIBS[2] + 20, 5]]) { for (const e of [-4.6, 4.6]) box(k, [2.4, 7.6, 0.9], [s * (WALL + 2), y, z + e], 'patch', { cut: 0.2 }); for (const y1 of [2.4, 0, -2.4]) k.turned(([a, b, c]) => [a + s * (WALL + 2.6), b + y + y1, c + z], () => rocket(k)); }
    for (const [y, z, h, l, paint] of [[2, RIBS[1], 7, 5.4, 'accent'], [-7.6, RIBS[2], 6, 5.2, 'patch'], [9, RIBS[0], 5, 5.2, 'primer'], [15.4, RIBS[2] + 9, 3.6, 8, 'accent'], [15.6, RIBS[0] + 22, 3.4, 7, 'patch']]) { const x = Math.abs(y) > 13 ? 13.1 : 12.4; box(k, [1.2, h, l], [s * x, y, z], paint, { cut: 0.35, rot: [0.03, 0, 0] }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([s * x, y + a * (h / 2 - 0.6), z + b * (l / 2 - 0.6)], [s * (x + 1), y + a * (h / 2 - 0.6), z + b * (l / 2 - 0.6)], 0.26, { seg: 5, paint: 'metal' }); }
  }
  k.drum([0, 0], [[20, 4, 4, 'patch'], [22, 3.6, 3.6, 'dark'], [22, 0.01, 0.01, 'dark']], { stand: [0, 33.4], seg: 18, both: false }); truss(k, [0, 22, 33.4], [0, 38, 33.4], 3, 3, 5, { up: [0, 0, 1], r: 0.36, paint: 'accent' }); truss(k, [0, 36.6, 38], [0, 35, 8], 2.6, 2.6, 10, { w1: 1.6, h1: 1.6, r: 0.3, paint: 'accent' }); box(k, [4, 3.4, 3.4], [0, 36.4, 38.6], 'dark', { cut: 0.5 }); k.rod([0, 34, 12], [0, 31, 12], 0.18, { seg: 5, paint: 'metal' }); k.turned(([a, b, c]) => [a, b + 29.6, c + 12], () => rocket(k));
}

// ---------- what stands on her ----------

/** A turret's foot: a barbette, a turntable, and two cheeks that hold what turns between them at `high`. */
function foot(k, wide, high, of) {
  k.drum([0, 0], [[-2.6, 8.4, 8.4, 'patch'], [0.2, 8, 8, 'dark'], [0.2, 7.4, 7.4, 'metal'], [1, 7.4, 7.4, 'accent'], [1.6, 7, 7, 'dark'], [1.6, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 30, both: false }); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; k.rod([Math.cos(a) * 7.8, 0, Math.sin(a) * 7.8], [Math.cos(a) * 7.8, 0.7, Math.sin(a) * 7.8], 0.36, { seg: 6, paint: 'metal' }); }
  for (const s of [-1, 1]) { beam(k, [s * wide, 1.2, 1], [s * wide, high + 2.4, 0], 1.15, 4, { w1: 1, h1: 2.5, up: [0, 0, 1], of, salt: 7 + s, across: 2, long: 2.8, small: 0.6, rise: 0.2 }); k.rod([s * (wide - 1.4), high, 0], [s * (wide + 1.9), high, 0], 1.7, { seg: 14, paint: 'metal' }); k.rod([s * (wide + 1.5), high, 0], [s * (wide + 2.3), high, 0], 1.2, { seg: 10, paint: 'accent' }); k.rod([s * (wide - 0.6), 2, 5.2], [s * (wide - 1), high - 3.6, 2.6], 0.55, { seg: 8, paint: 'metal' }); }
}
/** The frame the rocket drum turns in, like a revolver's: a strap over and under, a shield behind with the pawl on it, and before the top chamber a guide with slots burnt black. */
function cradle(k) {
  for (const y of [-7.5, 7.5]) { box(k, [4.2, 1.7, 18], [0, y, 0.4], 'patch', { cut: 0.4 }); box(k, [2.6, 0.7, 14], [0, y + Math.sign(y) * 1, 0.4], y > 0 ? 'accent' : 'dark', { cut: 0.2 }); }
  for (const s of [-1, 1]) { box(k, [1.7, 5.6, 17.4], [s * 7.3, 0, 0.6], 'body', { cut: 0.4 }); box(k, [1, 3, 7], [s * 8, 0, 0], 'primer', { cut: 0.3 }); }
  k.drum([0, 0], [[7.4, 0.01, 0.01, 'dark'], [7.4, 7.4, 7.4, 'dark'], [8, 7.7, 7.7, 'body'], [9.4, 7.2, 7.2, 'dark'], [9.4, 5, 5, 'patch'], [10.8, 4.2, 4.2, 'dark'], [10.8, 0.01, 0.01, 'dark']], { ring: 'square', both: false }); box(k, [2.2, 4.4, 3], [0, 5, 10.4], 'metal', { cut: 0.4 }); box(k, [1.2, 2.8, 4.6], [0, 8, 10.6], 'accent', { cut: 0.3, rot: [-0.5, 0, 0] });
  k.drum([0, BORE], [[-14.6, 1.9, 1.9, 'soot'], [-14.6, 2.6, 2.6, 'metal'], [-13.6, 2.7, 2.7, 'dark'], [-8.6, 2.5, 2.5, 'body'], [-7.4, 3, 3, 'dark'], [-7.4, 2, 2, 'soot'], [-14.6, 1.9, 1.9, 'soot']], { seg: 18, both: false }); for (const s of [-1, 1]) for (const z of [-12.6, -10.8]) box(k, [0.4, 1.2, 1], [s * 2.55, BORE, z], 'soot', { cut: 0 }); box(k, [3.4, 2.4, 6], [0, 7, -9.4], 'body', { cut: 0.5 }); box(k, [1.4, 5, 1.6], [0, -4.6, -7.6], 'dark', { cut: 0.3 });
}
/** The drum: eight chambers bored through one great fluted block, a toothed ring behind. */
function drum(k) {
  k.drum([0, 0], [[-6.6, 0.01, 0.01, 'dark'], [-6.6, 2.2, 2.2, 'metal'], [-6.2, 2.4, 2.4, 'dark'], [-6.2, 3, 3, 'dark'], [6.2, 3, 3, 'dark'], [6.2, 0.01, 0.01, 'dark']], { seg: 20, both: false });
  for (let i = 0; i < CHAMBERS; i++) rolled(k, [0, 0, 0], -(i / CHAMBERS) * TAU, () => {
    k.drum([0, BORE], [[4.4, 0.01, 0.01, 'soot'], [4.4, 1.62, 1.62, 'soot'], [-6.6, 1.62, 1.62, 'soot']].toReversed(), { seg: 16, both: false }); k.drum([0, BORE], [[-6.6, 1.6, 1.6, 'metal'], [-6.6, 2, 2, 'metal'], [-5.8, 2.1, 2.1, i % 2 ? 'accent' : 'patch'], [-4.9, 2.1, 2.1, 'body'], [5.6, 2.1, 2.1, 'dark'], [5.6, 0.4, 0.4, 'dark']], { seg: 18, both: false });
    box(k, [2.3, 1.1, 10.4], [0, 5.9, 0.4], 'body', { cut: 0.35 }); box(k, [1.1, 0.5, 5], [0, 6.5, 1], i % 4 ? 'patch' : 'primer', { cut: 0.15 }); k.rod([1.7, 5.1, -5], [1.7, 5.1, 5.6], 0.26, { seg: 6, paint: 'metal' });
    box(k, [1.5, 1.3, 1.2], [0, 6.2, 6.5], 'metal', { cut: 0.2 });
  });
  k.drum([0, 0], [[5.7, 3, 3, 'dark'], [5.7, 6, 6, 'metal'], [7.1, 6, 6, 'dark'], [7.1, 3, 3, 'dark']], { seg: 24, both: false });
}
/** One of its rockets, its nose toward -z, its middle at the origin. */
function rocket(k) {
  k.drum([0, 0], [[-6, 0.01, 0.01, 'primer'], [-5.6, 0.45, 0.45, 'primer'], [-4.2, 1.1, 1.1, 'primer'], [-3, 1.36, 1.36, 'mark'], [-2.3, 1.38, 1.38, 'patch'], [2.6, 1.38, 1.38, 'accent'], [3.2, 1.38, 1.38, 'patch'], [4.6, 1.2, 1.2, 'dark'], [4.6, 0.8, 0.8, 'soot'], [4.2, 0.01, 0.01, 'lamp']], { seg: 16, both: false });
}
/** The fins that open when it has left. */
const fins = (k) => { for (let i = 0; i < 4; i++) rolled(k, [0, 0, 0], (i / 4) * TAU + 0.78, () => box(k, [0.24, 1.9, 2.4], [0, 2, 3.4], 'metal', { cut: 0.05, nose: [1, 0.4], drop: [-0.6, 0] })); };
/** The catch-beam: a navy's white housing, a stack of coils out of it, and four long jaws that close in on the beam. */
function catcher(k) {
  armoured(k, [[2, cutBox(4.4, 4.2, 1.2)], [3, cutBox(5, 4.8, 1.5)], [9, cutBox(5, 4.8, 1.5)], [11, cutBox(3.8, 3.8, 1.2)]], { of: WHITE, salt: 4, across: 2, long: 2.6, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], small: 0.8 }); hazard(k, loft(k, [[4, cutBox(5.1, 4.9, 1.5)], [6, cutBox(5.1, 4.9, 1.5)]], { paint: () => 'dark' }), 0, [4.1, 5.9], [0.06, 0.94], { bar: 0.4 });
  k.drum([0, 0], [[-12, 1.6, 1.6, 'metal'], [2.4, 2.4, 2.4, 'dark']], { seg: 18, both: false }); for (let i = 0; i < 6; i++) { const z = 1.2 - i * 1.7, r = 4.4 - i * 0.3; k.drum([0, 0], [[z - 0.5, 1.4, 1.4, 'dark'], [z - 0.5, r - 0.2, r - 0.2, 'mark'], [z - 0.3, r, r, 'mark'], [z + 0.3, r, r, 'dark'], [z + 0.5, r - 0.2, r - 0.2, 'dark'], [z + 0.5, 1.4, 1.4, 'dark']], { seg: 24, both: false }); }
  for (let i = 0; i < 4; i++) rolled(k, [0, 0, 0], (i / 4) * TAU + 0.78, () => { const way = [[0, 5.2, 4], [0, 6.4, -3], [0, 6, -10], [0, 4, -17], [0, 2.3, -20.6]]; for (let j = 0; j < 4; j++) { beam(k, way[j], way[j + 1], 0.95 - j * 0.12, 1.3 - j * 0.16, { w1: 0.83 - j * 0.12, h1: 1.14 - j * 0.16, up: [1, 0, 0], of: j % 2 ? BLACK : WHITE, salt: i * 5 + j, long: 2.4, small: 0.2 }); box(k, [2.3 - j * 0.26, 2.5 - j * 0.3, 1.8], way[j], 'accent', { cut: 0.3 }); } k.rod([0, 3.9, 3], [0, 5, -4], 0.32, { seg: 6, paint: 'metal' }); });
  for (const s of [-1, 1]) cable(k, [s * 2.4, 3.6, 10], [s * 5, -8.6, 5], 1.6, [0, 0, 1], { r: 0.42 }); for (const s of [-1, 1]) box(k, [2.6, 3.4, 4.4], [s * 6, 0, 1], 'patch', { cut: 0.5 });
}
/** The light in it, that grows as it takes hold: rings down its coils and the eye at the end. */
const charge = () => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ toneMapped: false }); g.userData.look = m; for (let i = 0; i < 5; i++) g.add(new THREE.Mesh(new THREE.TorusGeometry(3.5 - i * 0.24, 0.26, 8, 40).translate(0, 0, 0.35 - i * 1.7), m)); g.add(new THREE.Mesh(new THREE.SphereGeometry(1.5, 18, 12).translate(0, 0, -12.6), m)); return g; };
/** A prison shuttle, hung along her keel: a strongbox with a cab and two barred windows a side. */
function shuttle(k) {
  const h = armoured(k, [[-4.6, cutBox(1.3, 0.9, 0.4, 0, -0.3)], [-3.4, cutBox(1.9, 1.5, 0.5)], [3, cutBox(2, 1.6, 0.5)], [3.8, cutBox(1.6, 1.3, 0.4)]], { across: 1, long: 2, of: BLACK, salt: 3, faces: [0, 1, 2, 3, 4, 5, 6, 7], rise: 0.12 }); hazard(k, h, 0, [1.4, 2.8], [0.05, 0.95], { bar: 0.3 });
  box(k, [2.4, 0.6, 0.3], [0, 0.7, -3.7], 'vein', { cut: 0 }); for (const s of [-1, 1]) { for (const z of [-1.4, 0.6]) { box(k, [0.2, 0.9, 1.2], [s * 2.1, 0.2, z], 'lamp', { cut: 0 }); for (const w of [-0.3, 0, 0.3]) k.rod([s * 2.26, -0.4, z + w], [s * 2.26, 0.8, z + w], 0.07, { seg: 4, paint: 'metal' }); } box(k, [1.2, 1.4, 3.4], [s * 2.6, -0.9, 2], 'primer', { cut: 0.3 }); k.bell([s * 2.6, -0.9, 4.6], 0.62, 0.62, { still: true, both: false }); tinyGun(k, [s * 1.2, 1.5, -1.4], [0, 1, 0], 0, 0.7); }
}

// ---------- the models ----------

export const PRISON_PAINTS = { ...PAINTS, body: 0x7c838c, patch: 0x2e3036, dark: 0x202227, accent: 0xb98720, primer: 0x8a4024, iron: 0xaeb9c2, mark: 0xb06a38, lamp: 0xff7a22, vein: 0xffcf96 };
const SIDES = [1, -1], name = (s, i) => `${s > 0 ? 'r' : 'l'}${i}`, all = (of) => Object.fromEntries(SIDES.flatMap((s) => [0, 1, 2].flatMap((i) => of(s, i, name(s, i)))));
const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI), Y = new THREE.Vector3(0, 1, 0);
/** What `aim`, a way in her own drawing, is for a mount that hangs or stands: how far round it turns, and up. */
const bearing = (up, [x, y, z]) => { const l = Math.hypot(x, y, z) || 1, a = up > 0 ? [x / l, y / l, z / l] : [-x / l, -y / l, z / l]; return [Math.atan2(-a[0], -a[2]), Math.asin(clamp(a[1], -1, 1))]; };
export const PRISON = {
  name: 'the prison ship', origin: true, unit: 7, radius: 96, paints: PRISON_PAINTS, travel: { doors: [0, 1] },
  pieces: {
    body: { draw: hull },
    ...all((s, i, n) => [[`cells ${n}`, { draw: (k) => cells(k, s, i, false), on: 'body' }], [`lit ${n}`, { draw: (k) => cells(k, s, i, true), on: 'body' }], [`torn ${n}`, { draw: (k) => torn(k, s, i), on: 'body' }], ...[0, 1, 2, 3].map((d) => [`door ${n} ${d}`, { draw: (k) => leaf(k, s, d), on: 'body' }])]),
    bolted: { draw: bolted, on: 'body' },
    ...Object.fromEntries(TURRETS.flatMap((_, i) => [[`foot${i}`, { draw: (k) => foot(k, 9.6, PIVOT, BLACK), on: 'body' }], [`cradle${i}`, { draw: cradle, on: `foot${i}` }], [`drum${i}`, { draw: drum, on: `cradle${i}` }], ...Array.from({ length: CHAMBERS }, (_, j) => [`rocket${i}.${j}`, { draw: (k) => rolled(k, [0, 0, 0], -(j / CHAMBERS) * TAU, () => k.turned(([x, y, z]) => [x, y + BORE, z - 1.6], () => rocket(k))), on: `drum${i}` }])])),
    stand: { draw: (k) => foot(k, 7.4, EYE, WHITE), on: 'body' }, catcher: { draw: catcher, on: 'stand' }, charge: { object: charge, on: 'catcher' },
    ...Object.fromEntries(SHUTTLES.map((p, i) => [`shuttle${i}`, { draw: (k) => { k.turned(([x, y, z]) => [x + p[0], y + p[1], z + p[2]], () => shuttle(k)); box(k, [5, 1, 2], [p[0] * 0.72, p[1] + 1.9, p[2]], 'accent', { cut: 0.2 }); }, on: 'body' }])),
    glare: { object: lampOf(0xff7a30, 8, 240, [9, 31, 54]), on: 'body' },
  },
  /** `aim`: which way each rocket turret looks, in her own drawing; `turn`: how many notches each drum has gone; `spent`: chambers empty (['0.3']); `catch`: which way the catch-beam looks, `charge` how bright it is;
   *  `doors`: how far each stretch's blast doors are down ({ r1: 0.5 }); `dark`: stretches whose lights are out; `open`: those torn open. */
  pose({ aim = [[-1, 0.2, -1], [-1, 0.3, -0.4], [-1, -0.2, -0.6]], turn = [0, 0, 0], spent = [], catch: hold = [-0.8, 0.1, -1], charge: power = 0.15, doors = {}, dark = [], open = [] }, p) {
    const mount = (base, tilt, { at, up }, way, high, s) => { const [yaw, pitch] = bearing(up, way); base.position.fromArray(at); base.scale.setScalar(s); base.quaternion.setFromAxisAngle(Y, yaw); if (up < 0) base.quaternion.premultiply(FLIP); tilt.position.set(0, high, 0); tilt.rotation.x = pitch; };
    TURRETS.forEach((t, i) => { mount(p[`foot${i}`], p[`cradle${i}`], t, aim[i], PIVOT, SIZE); p[`drum${i}`].rotation.z = (turn[i] / CHAMBERS) * TAU; for (let j = 0; j < CHAMBERS; j++) p[`rocket${i}.${j}`].visible = !spent.includes(`${i}.${j}`); });
    mount(p.stand, p.catcher, CATCH, hold, EYE, 1); p.charge.children[0]?.userData.look.color.set(0x9fe4ff).multiplyScalar(0.3 + 2.4 * power);
    for (const s of SIDES) for (let i = 0; i < 3; i++) { const n = name(s, i), torn_ = open.includes(n); p[`cells ${n}`].visible = !torn_; p[`lit ${n}`].visible = !torn_ && !dark.includes(n); p[`torn ${n}`].visible = torn_; for (let d = 0; d < 4; d++) { const down = [9.2, 3.1, -3.1, -9.2][d]; p[`door ${n} ${d}`].position.set(s * (WALL + 2.1 + d * 0.24), mix(15.2, down, clamp(doors[n] ?? 0)), RIBS[i] + HALF); } }
  },
};
/** Frost-white light that crawls over a ship the beam has hold of: a close skin of bright, wandering cracks. In world units, round a ship of yours. */
export const FROST = { name: 'frost', origin: true, unit: 1, pieces: { all: { object: () => { const g = new THREE.Group(), u = { t: { value: 0 }, k: { value: 1 } }; for (const [x, y, z] of [[13, 4.4, 14], [7, 6.4, 16]]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 24).scale(x, y, z), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: `${NOISE_GLSL} varying vec3 vP, vN, vV; uniform float t, k; void main() { float a = abs(fbm(vP * 0.16 + vec3(t * 0.5, 0.0, -t * 0.7), 4)), b = abs(fbm(vP * 0.42 - vec3(0.0, t * 0.6, t), 3)), crack = smoothstep(0.075, 0.0, a) + 0.55 * smoothstep(0.05, 0.0, b), rim = pow(1.0 - abs(dot(vN, vV)), 2.4); gl_FragColor = vec4((vec3(0.8, 0.95, 1.0) * crack * 1.5 + vec3(0.35, 0.72, 1.0) * rim * (0.25 + 0.5 * b)) * k, 1.0); }` })); g.add(m); } g.userData.set = (s) => { u.t.value = s.time ?? 0; u.k.value = s.power ?? 1; }; return g; } } }, pose(s, p) { p.all.children[0].userData.set(s); } };
const FLY = { origin: true, unit: 7, paints: PRISON_PAINTS, pose() {} };
/** The riot plate on a shuttle's nose: taller than the ship, bowed, a lit slit to see by and two slots to fire through. */
function riot(k) {
  shuttle(k); for (let i = -2; i <= 2; i++) { const x = i * 2.35, z = -7.6 + Math.abs(i) ** 1.6 * 0.42, rot = [0, -i * 0.17, 0]; box(k, [2.5, 13, 0.8], [x, 0, z], i % 2 ? 'body' : 'patch', { cut: 0.25, rot }); box(k, [2.52, 1.5, 0.3], [x, -5, z - 0.45], 'accent', { cut: 0, rot }); for (let q = 0; q < 2; q++) box(k, [0.6, 1.9, 0.34], [x - 0.6 + q * 1.2, -5, z - 0.5], 'soot', { cut: 0, rot: [0, -i * 0.17, 0.6] }); for (const y of [-6.4, 6.4]) box(k, [2.6, 0.8, 1.3], [x, y, z], 'metal', { cut: 0.2, rot }); for (const y of [-3.4, 1, 5.4]) k.rod([x, y, z - 0.3], [x, y, z - 0.75], 0.24, { seg: 6, paint: 'metal' }); }
  box(k, [6.4, 1.5, 0.5], [0, 3.1, -8], 'dark', { cut: 0.2 }); box(k, [5.6, 0.75, 0.3], [0, 3.1, -8.2], 'vein', { cut: 0 }); for (const s of [-1, 1]) { box(k, [1.5, 1.5, 0.7], [s * 2.3, -0.9, -7.8], 'dark', { cut: 0.2 }); k.rod([s * 2.3, -0.9, -7.4], [s * 2.3, -0.9, -10], 0.36, { seg: 8, paint: 'metal' }); box(k, [0.7, 13, 1.6], [s * 5.9, 0, -5.9], 'metal', { cut: 0.2, rot: [0, -s * 0.4, 0] }); for (const y of [-1.2, 1.4]) k.rod([s * 1.5, y * 0.7, -2.6], [s * 4, y * 2.4, -6.6], 0.34, { seg: 6, paint: 'metal' }); }
  for (const [x, y, l, a] of [[-3.4, 5.2, 3, 0.7], [1.2, 0.8, 4, -0.9], [3.6, -2.6, 2.6, 0.5], [-1, -2.8, 2.2, 1.1]]) box(k, [0.16, l, 0.2], [x, y, -7.55 + Math.abs(x / 2.35) ** 1.6 * 0.42 - 0.42], 'mark', { cut: 0, rot: [0, 0, a] });
}
/** One heavy cuff, its hole along z: two jaws of thick steel, a hinge, a lock with a red light. */
function cuff(k) {
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, c = Math.cos(a), n = Math.sin(a); box(k, [1, 1.32, 1.9], [c * 2.15, n * 2.15, 0], i % 6 === 2 ? 'patch' : 'metal', { cut: 0.22, rot: [0, 0, a] }); box(k, [0.4, 0.7, 2.1], [c * 2.62, n * 2.62, 0], i % 2 ? 'dark' : 'patch', { cut: 0.1, rot: [0, 0, a] }); box(k, [0.5, 0.42, 0.5], [c * 1.55, n * 1.55, 0], 'dark', { cut: 0.1, rot: [0, 0, a] }); }
  box(k, [1.5, 1.7, 2.5], [2.9, 0, 0], 'accent', { cut: 0.3 }); box(k, [0.3, 0.7, 0.7], [3.75, 0, 0], 'lamp', { cut: 0.05 }); k.rod([-2.8, 0, -1.4], [-2.8, 0, 1.4], 0.55, { seg: 10, paint: 'dark' }); box(k, [1.2, 0.8, 1], [-3.2, 0, 0], 'metal', { cut: 0.2 });
}
/** One link of the chain, lying along z. */
const link = () => { const m = new THREE.MeshStandardMaterial({ color: 0x9aa2ac, metalness: 0.5, roughness: 0.45 }), g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TorusGeometry(5, 1.5, 8, 18).rotateY(Math.PI / 2).scale(1, 0.72, 1.35), m)); return g; };
/** A lump of wreck: the middle of some ship, torn off at both ends. */
function wreck(k) {
  armoured(k, [[-7, cutBox(3.6, 3, 1, 0.6, 0.4)], [-4, cutBox(5, 4.2, 1.4)], [4, cutBox(5.4, 4.4, 1.5)], [6.4, cutBox(4, 3.2, 1, -0.6)]], { across: 3, long: 2.6, of: [['body', 0.6], ['primer', 0.25], ['dark', 0.15]], salt: 9, faces: [0, 1, 2, 3, 4, 5, 6, 7], rise: 0.3, small: 0.6 });
  for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 : -1, x = (hash(i, 1) - 0.5) * 7, y = (hash(i, 2) - 0.5) * 6, l = 1.4 + 3 * hash(i, 3); k.rod([x, y, e * 5.4], [x + hash(i, 4) - 0.5, y + hash(i, 5) - 0.5, e * (6 + l)], 0.22, { seg: 4, paint: i % 3 ? 'metal' : 'primer' }); if (i < 14) box(k, [2 + 2 * hash(i, 6), 0.4, 2.4], [x, y, e * (6.4 + hash(i, 7))], i % 3 ? 'dark' : 'primer', { cut: 0.05, rot: [hash(i, 8) - 0.5, hash(i, 9) - 0.5, hash(i, 10) * 3] }); }
}
export const ROCKET = { ...FLY, name: 'a rocket', radius: 6, pieces: { all: { draw: (k) => { rocket(k); fins(k); } } } }, RIOT = { ...FLY, name: 'a riot ship', radius: 9, pieces: { all: { draw: riot } } };
export const CUFF = { ...FLY, name: 'a cuff', radius: 4, pieces: { all: { draw: cuff } } }, LINK = { name: 'a link', origin: true, unit: 1, pieces: { all: { object: link } }, pose() {} }, WRECK = { ...FLY, name: 'a wreck', radius: 9, pieces: { all: { draw: wreck } } };
/** Where a rocket leaves turret `i` that looks along `way`, and where the catch-beam's light does, in her drawing. */
const point = ({ at, up }, way, high, s, [y, z]) => { const [yaw, pitch] = bearing(up, way), v = new THREE.Vector3(0, y, z).applyAxisAngle(new THREE.Vector3(1, 0, 0), pitch); v.y += high; v.multiplyScalar(s).applyAxisAngle(Y, yaw); if (up < 0) v.applyQuaternion(FLIP); return v.toArray().map((c, i) => c + at[i]); };
export const muzzleOf = (i, way) => point(TURRETS[i], way, PIVOT, SIZE, [BORE, -15]), eyeOf = (way) => point(CATCH, way, EYE, 1, [0, -20]);
