// The small things that move: independent traders in three sizes, shuttles, small planes, tugs, carts, people, crates and cranes.
// Bows to +z; drawn from the base's own shapes and skin. No navy's colours, and no red: sea green, straw and violet on cream.
import { L, P, hash, jib, within } from '../../../src/render/base/parts.js';
import { SECTION, TAU, paint, KIND } from '../../../src/render/base/soup.js';

const lamp = (r, g, b) => [r, g, b, KIND.light];
/** Lamps, all under the bloom's threshold by day. */
export const LIT = { warm: lamp(0.95, 0.66, 0.4), white: lamp(0.85, 0.82, 0.74), green: lamp(0.3, 0.85, 0.5), jet: lamp(0.95, 0.74, 0.5), amber: lamp(1.0, 0.6, 0.12) };
const COAT = [0x3d8f80, 0xc9a04a, 0x7566ad, 0x9c6a48];
export const TRADES = COAT.map((hex) => ({ coat: paint(hex, 'plate', 1.02), flat: paint(hex), pale: paint(0xe9e0cd, 'plate', 1.04) }));
const GLASS = paint(0x2c4150), DARK = P.dark;
/** A freight box [w, h, l], ribbed, at `at`. */
export function crate(c, at, [w, h, l], k) { const t = TRADES[k % 4]; c.s.box([w, h, l], at, k % 5 === 4 ? t.pale : t.coat, { cap: k % 5 === 4 ? t.pale : t.flat }); for (const e of [-0.36, 0, 0.36]) c.s.box([w + 0.25, h + 0.15, l * 0.05], [at[0], at[1], at[2] + e * l], P.edge); }
const jets = (c, list) => { for (const [x, y, z, r] of list) { c.s.hull([[z - r * 0.9, r * 0.86, r * 0.86, x, y], [z + r * 1.6, r * 1.1, r * 1.1, x, y], [z + r * 3.4, r * 0.7, r * 0.7, x, y]], (v) => (v < z ? P.steel : P.shell), { section: SECTION.round, ends: [null, P.dark] }); c.s.lathe([0, 0, 0], [[0.01, 0]], P.dark, { seg: 3 }); const ring = Array.from({ length: 8 }, (_, i) => [x + Math.cos((i / 8) * TAU) * r * 0.74, y + Math.sin((i / 8) * TAU) * r * 0.74, z - r * 0.8]); c.s.fan(ring, LIT.jet); } };

/** A small carrier, 14 long: a blunt cab, a round pod either side of its back, short wings turned down. */
export function skiff(c, k) {
  const { s } = c, t = TRADES[k];
  const on = s.hull([[-6, 1.4, 1.1, 0, 1.6], [-4.6, 2.1, 1.5, 0, 1.7], [2.4, 2.2, 1.6, 0, 1.8], [4.8, 1.8, 1.3, 0, 1.6], [7.4, 0.9, 0.55, 0, 1.1]], (z, j) => (z > 2.4 && z < 4.8 && j > 1 && j < 5 ? GLASS : z > 4.8 ? t.flat : j === 3 ? t.coat : j === 1 || j === 5 ? t.pale : P.shell), { ends: [DARK, P.edge] });
  s.plate(on, [-4.4, 1.8], [2.1, 2.9], P.edge, 0.2); s.plate(on, [-4.4, 1.8], [4.1, 4.9], P.edge, 0.2);
  for (const e of [-1, 1]) {
    s.hull([[-4.4, 0.7, 0.7, e * 3.3, 1], [-3.6, 1.2, 1.2, e * 3.3, 1], [1.4, 1.2, 1.2, e * 3.3, 1], [2.4, 0.5, 0.5, e * 3.3, 1]], (z) => (z > -3.6 && z < 1.4 ? t.coat : P.edge), { section: SECTION.round, ends: [P.dark, P.dark] });
    s.hull([[-4.6, 0.12, 0.9, e * 5.4, 1.2], [-1.4, 0.12, 1.4, e * 5.4, 1.4], [0.6, 0.1, 0.4, e * 5.4, 1.2]], t.flat, { ends: [P.dark, P.edge] }); s.quad([e * 1.8, 2.2, -4], [e * 5.4, 1.5, -4.2], [e * 5.4, 1.5, -0.2], [e * 1.8, 2.2, 0.4], P.shell);
    s.box([0.3, 1, 1.2], [e * 1.6, 0, -2], P.steel); s.box([0.5, 0.35, 0.5], [e * 5.4, 2.5, -1.6], e > 0 ? LIT.green : LIT.warm);
  }
  jets(c, [[-1.1, 1.7, -6, 0.75], [1.1, 1.7, -6, 0.75]]); s.box([0.9, 0.35, 0.3], [0, 1.35, 7.2], LIT.white);
}
/** A middle trader, 34 long: a high bridge at the bow, a spine, six freight boxes slung in pairs, two drums of engines on arms. */
export function trader(c, k) {
  const { s } = c, t = TRADES[k];
  s.hull([[9, 3, 2.6, 0, 5], [10.4, 3.7, 3.3, 0, 5.2], [14, 3.6, 3.1, 0, 5.2], [16.6, 2.6, 1.9, 0, 4.7], [18.6, 1.2, 0.8, 0, 4]], (z, j) => (z > 14 && z < 16.6 && j > 1 && j < 5 ? GLASS : z > 16.6 ? t.flat : j === 1 || j === 5 ? P.windows : t.coat), { ends: [DARK, P.edge] });
  s.hull([[9.2, 3.95, 3.5, 0, 5.2], [10, 3.95, 3.5, 0, 5.2]], t.flat, { ends: [P.edge, P.edge] }); s.box([2.6, 1.6, 3], [0, 8.2, 11.6], P.shell, { cut: 0.5, top: [0.7, 0.7] }); s.rod([0.7, 9.6, 11], [0.7, 13, 10.4], 0.12, P.metal, 0.06, 4);
  s.hull([[-13, 1.3, 1.5, 0, 6.2], [9.4, 1.3, 1.5, 0, 6.2]], (z, j) => (j === 3 ? P.dim : t.coat), {});
  for (let q = 0; q < 3; q++) for (const e of [-1, 1]) { const z = 5.2 - q * 6.7; crate(c, [e * 2.7, 1.1, z], [3.6, 4.1, 6], (k * 2 + q * 3 + (e > 0 ? 1 : 0)) % 9); }
  for (let q = 0; q < 4; q++) s.box([6.6, 0.8, 0.7], [0, 5.6, 8.6 - q * 6.7], P.edge);
  s.hull([[-17.6, 2, 2, 0, 5.8], [-15.6, 3.1, 2.7, 0, 5.8], [-12.8, 2.7, 2.4, 0, 5.8]], (z, j) => (j === 1 || j === 5 ? t.pale : t.coat), { ends: [DARK, P.edge] });
  for (const e of [-1, 1]) { s.quad([e * 2, 7, -16], [e * 7, 6.7, -17], [e * 7, 6.7, -13.6], [e * 2, 7, -12.8], t.pale); s.quad([e * 6.6, 7, -17.6], [e * 8.2, 11.4, -20], [e * 8.2, 11.4, -18], [e * 6.6, 7, -13.8], t.flat); s.box([0.5, 1.2, 1.6], [e * 2.6, 0, 10.6], P.steel); s.box([0.5, 0.5, 0.5], [e * 8.2, 11.2, -19], e > 0 ? LIT.green : LIT.warm); }
  jets(c, [[-7, 6, -16.5, 1.7], [7, 6, -16.5, 1.7], [0, 5.8, -17.4, 1.3]]); s.box([1.8, 0.4, 0.4], [0, 4.1, 18.4], LIT.white);
}
/** The great hauler, 104 long: a whale's bow, twenty great boxes in a ribbed cage, a bridge tower astern, five drums of engines. */
export function hauler(c) {
  const { s } = c, t = TRADES[0];
  const bow = s.hull([[31, 11, 8.6, 0, 11], [33, 12.6, 10, 0, 11.4], [40, 12.4, 9.6, 0, 11.4], [47, 10, 7.4, 0, 10.6], [52, 6.4, 4, 0, 9], [55, 3, 1.4, 0, 7.8]], (z, j) => (z < 33 ? t.flat : j === 3 ? t.pale : j === 1 || j === 5 ? (z < 47 ? P.windows : t.coat) : t.coat), { ends: [DARK, P.edge] });
  s.plate(bow, [34, 45], [2.15, 2.85], t.pale, 0.5); s.plate(bow, [34, 45], [4.15, 4.85], t.pale, 0.5); s.plate(bow, [35, 39], [3.2, 3.8], P.edge, 0.6);
  s.hull([[41, 5, 2.6, 0, 21], [43, 5.6, 3, 0, 21.4], [47, 4, 2, 0, 19.6]], (z, j) => (z > 43 && j > 1 && j < 5 ? GLASS : j === 1 || j === 5 ? P.windows : t.pale), { ends: [P.shell, P.edge] });
  s.hull([[-36, 3, 3.4, 0, 14], [32, 3, 3.4, 0, 14]], (z, j) => (j === 3 ? P.floor : P.shell), {}); s.hull([[-36, 8, 1.6, 0, 2.6], [32, 8, 1.6, 0, 2.6]], P.dim, {});
  for (let q = 0; q < 5; q++) for (const e of [-1, 1]) for (const v of [0, 1]) crate(c, [e * 6.6, 4 + v * 8.6, 24.6 - q * 13.2], [7.4, 8.2, 12.2], (q * 3 + v * 2 + (e > 0 ? 1 : 0) * 5) % 13);
  for (let q = 0; q <= 5; q++) { const z = 31.2 - q * 13.2; for (const e of [-1, 1]) { s.box([1.2, 18.6, 1.3], [e * 11, 3, z], P.edge, { cut: 0.2 }); s.box([0.8, 0.8, 0.8], [e * 11, 22, z], q % 2 ? LIT.white : LIT.warm); } s.box([22.6, 1.2, 1.3], [0, 21.2, z], P.edge); s.box([22.6, 1.2, 1.3], [0, 2, z], P.edge); }
  const aft = s.hull([[-49, 9, 7, 0, 11.6], [-46, 12.4, 9.6, 0, 11.8], [-37, 12.6, 9.8, 0, 11.8], [-35, 11, 8.6, 0, 11.4]], (z, j) => (z > -37 ? t.flat : j === 3 ? t.pale : j === 1 || j === 5 ? t.coat : P.shell), { ends: [DARK, P.edge] });
  s.plate(aft, [-46, -38], [0.1, 0.9], t.pale, 0.5); s.plate(aft, [-46, -38], [6.1, 6.9], t.pale, 0.5);
  s.box([12, 7, 7], [0, 20.6, -41], t.pale, { cut: 1.4, top: [0.8, 0.8] }); s.box([15, 3.6, 5.4], [0, 27.2, -40.4], P.windows, { cut: 1, cap: P.edge }); s.box([16, 0.9, 6.2], [0, 30.6, -40.4], t.flat, { cut: 1 }); for (const e of [-1, 1]) { s.rod([e * 5, 31, -42], [e * 6, 41, -44], 0.35, P.metal, 0.12, 4); s.quad([e * 11.6, 16, -48], [e * 21, 28, -54], [e * 21, 28, -48.6], [e * 11.6, 16, -37], t.coat); s.box([1, 1, 1], [e * 21, 27.8, -51], e > 0 ? LIT.green : LIT.warm); }
  jets(c, [[-7, 15.6, -49, 3.2], [7, 15.6, -49, 3.2], [-7, 7.4, -49, 3.2], [7, 7.4, -49, 3.2], [0, 11.6, -50, 2.4]]); s.box([4, 0.8, 0.8], [0, 8, 54.6], LIT.white);
}
/** A town shuttle, 8 long: a glazed capsule between two arms with a lifting fan at each corner. */
export function shuttle(c, k) {
  const { s } = c, t = k % 3 === 2 ? { flat: P.rose, pale: P.shell } : TRADES[k % 3];
  s.hull([[-3.6, 0.8, 0.7, 0, 1.7], [-2.6, 1.35, 1.15, 0, 1.7], [1.6, 1.4, 1.2, 0, 1.7], [3.4, 0.9, 0.7, 0, 1.4], [4.1, 0.3, 0.25, 0, 1.2]], (z, j) => (z < -2.6 ? t.flat : (j === 1 || j === 5 || (z > 1.6 && j > 1 && j < 5)) ? GLASS : j === 3 ? t.flat : P.shell), { ends: [P.dark, P.shell] });
  for (const e of [-1, 1]) for (const z of [-2.5, 2.1]) { s.lathe([e * 2.7, 1.5, z], [[0.75, -0.25], [1.05, -0.3], [1.05, 0.3], [0.75, 0.3], [0.7, 0]], [t.flat, t.flat, P.edge, P.dark], { seg: 8 }); s.rod([e * 1, 1.7, z], [e * 2.1, 1.5, z], 0.2, P.steel, 0.2, 4); }
  s.box([0.7, 0.3, 0.2], [0, 1, 4], LIT.white); s.box([0.5, 0.3, 0.3], [0, 2.9, -2], LIT.warm);
}
/** An outpost's small plane, 9 long: a high straight wing, twin booms, a round nose. */
export function plane(c, k) {
  const { s } = c, t = TRADES[(k + 1) % 4];
  s.hull([[-2.6, 0.5, 0.5, 0, 1.4], [-1.4, 0.95, 0.95, 0, 1.4], [2.2, 0.95, 0.95, 0, 1.4], [3.6, 0.7, 0.6, 0, 1.2], [4.4, 0.2, 0.2, 0, 1.1]], (z, j) => (z > 0.4 && z < 3.6 && j > 1 && j < 5 ? GLASS : z > 3.6 ? t.flat : P.edge), { ends: [LIT.jet, P.edge] });
  s.box([13, 0.28, 1.9], [0, 2.3, 0.2], P.edge, { top: [0.98, 0.7], cap: P.shell }); for (const e of [-1, 1]) { s.box([2.2, 0.32, 1.95], [e * 5.6, 2.32, 0.2], t.flat, { top: [0.98, 0.7] }); s.hull([[-5.4, 0.16, 0.18, e * 2, 2.1], [0.6, 0.32, 0.34, e * 2, 2.1], [1.6, 0.16, 0.18, e * 2, 2.1]], t.flat, { ends: [P.dark, P.edge] }); s.quad([e * 2, 2.1, -5.4], [e * 2, 3.8, -5.8], [e * 2, 3.8, -4.9], [e * 2, 2.1, -4], t.flat); s.box([0.16, 1, 0.7], [e * 0.9, 0, 0.4], P.steel); }
  s.box([4.4, 0.14, 1], [0, 3.1, -5], P.edge); s.box([0.3, 0.3, 0.3], [6.5, 2.4, 0.2], LIT.green); s.box([0.3, 0.3, 0.3], [-6.5, 2.4, 0.2], LIT.warm);
}
/** A cart of the town, 6 long: a cab, a bed with its load, lamps before and behind. */
export function cart(c, k) {
  const { s } = c, t = TRADES[k % 3];
  s.box([2.3, 0.6, 5.8], [0, 0.55, 0], P.steel, { cut: 0.2 }); s.box([2.2, 1.7, 1.7], [0, 1.1, 2], k % 2 ? P.edge : P.rose, { cut: 0.3, top: [0.86, 0.7] }); s.box([1.9, 0.8, 0.2], [0, 1.7, 2.78], GLASS);
  if (k % 3 === 0) { crate(c, [0, 1.1, -0.9], [2, 1.7, 3.2], k + 1); } else if (k % 3 === 1) { for (const z of [-2, -0.4]) s.box([1.8, 1.1, 1.3], [0, 1.1, z], P.green, { cut: 0.3 }); } else for (const z of [-2, -0.3]) s.lathe([0, 1.1, z], [[0.75, 0], [0.75, 1.5], [0.01, 1.7]], t.coat, { seg: 7 });
  for (const e of [-1, 1]) { for (const z of [-1.9, 1.9]) s.box([0.4, 1.1, 1.2], [e * 1.2, 0, z], P.dark); s.box([0.6, 0.4, 0.2], [e * 0.7, 0.9, 2.96], LIT.white); s.box([0.5, 0.3, 0.2], [e * 0.8, 1, -2.96], LIT.warm); }
}
/** A strip tug, 4 long, low and heavy, an amber lamp on its cab. */
export function tug(c) { const { s } = c; s.box([2.8, 1.3, 4.6], [0, 0.5, 0], TRADES[1].flat, { cut: 0.4, top: [0.9, 0.9] }); s.box([1.9, 1.4, 1.7], [0, 1.8, -0.9], GLASS, { top: [0.85, 0.85], cap: P.edge }); s.box([0.6, 0.45, 0.6], [0, 3.2, -0.9], LIT.amber); s.box([2.6, 0.4, 0.3], [0, 0.8, 2.3], P.dark); for (const e of [-1, 1]) { for (const z of [-1.4, 1.4]) s.box([0.5, 1.2, 1.3], [e * 1.4, 0, z], P.dark); s.box([0.5, 0.35, 0.2], [e * 0.9, 1.2, 2.3], LIT.white); } s.box([0.4, 0.3, 5], [0, 0.8, -4.4], P.steel); }
/** Someone, 1.9 tall. `coat` a paint. */
export function person(c, limb, coat, hat = null) {
  const { s } = c; for (const e of [-1, 1]) limb(e * 0.42, 0.95, () => s.box([0.26, 0.95, 0.3], [e * 0.17, 0, 0], P.dark));
  s.box([0.66, 0.8, 0.4], [0, 0.85, 0], coat, { top: [0.82, 0.9] }); limb(-0.3, 1.6, () => s.box([0.16, 0.7, 0.2], [0.42, 0.9, 0], coat)); limb(0.3, 1.6, () => s.box([0.16, 0.7, 0.2], [-0.42, 0.9, 0], coat)); s.box([0.32, 0.36, 0.34], [0, 1.65, 0], hat ?? paint(0x9b6e55), { cut: 0.08 });
}
export const COATS = [P.edge, P.rose, TRADES[0].flat, TRADES[1].flat, TRADES[2].flat, P.shell, P.steel];
/** A harbour crane of the builders' kind, a freight box on its hook. */
export const crane = (c, h, reach, k) => jib(c, [0, 0, 0], h, reach, 0, { drop: h * 0.45, load: () => crate(c, [0, -3.4, 0], [4.4, 3.2, 7], k) });
/** A gantry over a pier of half width `w`: two legs, a beam, a box in its grip. */
export function gantry(c, w, h, k) {
  const { s } = c; for (const e of [-1, 1]) { for (const z of [-3.4, 3.4]) s.rod([e * w, 0, z], [e * w, h, z * 0.6], 0.55, P.rose, 0.45, 4); s.box([1.6, 1.2, 10], [e * w, 0, 0], P.steel, { cut: 0.2 }); s.rod([e * w, h * 0.5, -2.7], [e * w, h * 0.5, 2.7], 0.3, P.rose, 0.3, 4); }
  s.box([2 * w + 14, 1.8, 2.2], [3, h, 1.8], P.rose); s.box([2 * w + 14, 1.8, 2.2], [3, h, -1.8], P.rose); s.box([3.6, 2.4, 5.4], [w * 0.2, h + 1.6, 0], P.edge, { cut: 0.4 }); for (const z of [-2, 2]) s.rod([w * 0.2, h, z], [w * 0.2, h * 0.62, z], 0.12, P.dark, 0.12, 3); crate(c, [w * 0.2, h * 0.62 - 3.2, 0], [4, 3.2, 7], k); s.box([0.7, 0.7, 0.7], [w + 9.6, h + 1.9, 0], LIT.warm);
}
