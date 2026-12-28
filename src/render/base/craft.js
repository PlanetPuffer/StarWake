// The small things that move about Cairn, and who works there: shuttles, a plane, a tug, carts, the lift's car, a crew and its gear. Bows to +z,
// drawn from the base's own shapes and skin; each a `draw(c)` of movers.js `shape`. No navy's colours, and no red: sea green, straw and violet on cream.
import { P } from './parts.js';
import { KIND, SECTION, TAU, paint } from './soup.js';

const lamp = (r, g, b) => [r, g, b, KIND.light];
/** Lamps, all under the bloom's threshold by day. */
export const LIT = { warm: lamp(0.95, 0.66, 0.4), white: lamp(0.85, 0.82, 0.74), green: lamp(0.3, 0.85, 0.5), amber: lamp(1.0, 0.6, 0.12), jet: lamp(0.95, 0.74, 0.5) };
/** What traffic shows by night, stronger than a lamp that stands: white before and amber behind, to be told from the lit town far off. */
const HEAD = [1, 0.92, 0.72], TAIL = [1, 0.5, 0.12];
const TRADES = [0x3d8f80, 0xc9a04a, 0x7566ad].map((hex) => ({ coat: paint(hex, 'plate', 1.02), flat: paint(hex) }));
const PALE = paint(0xe9e0cd, 'plate', 1.04), CREAM = paint(0xd9cdbb, 'plate', 0.96), GLASS = paint(0x2c4150), FACE = paint(0x9b6e55);
/** What a crew wears, by who they are. */
export const COATS = [P.edge, P.rose, TRADES[0].flat, TRADES[1].flat, P.steel];

/** A freight box [w, h, l], ribbed, standing at `at`. */
export function crate(c, at, [w, h, l], k) {
  const t = TRADES[k % 3], pale = k % 5 === 4;
  c.s.box([w, h, l], at, pale ? PALE : t.coat, { cap: pale ? PALE : t.flat });
  for (const e of [-0.36, 0, 0.36]) c.s.box([w + 0.25, h + 0.15, l * 0.05], [at[0], at[1], at[2] + e * l], P.edge);
}
/** A town shuttle, 8 long: a glazed capsule between two arms with a lifting fan at each corner. */
export const shuttle = (k) => (c) => {
  const { s } = c, [flat, belly] = k === 2 ? [P.rose, P.shell] : [TRADES[k].flat, P.shell];
  s.hull([[-3.6, 0.8, 0.7, 0, 1.7], [-2.6, 1.35, 1.15, 0, 1.7], [1.6, 1.4, 1.2, 0, 1.7], [3.4, 0.9, 0.7, 0, 1.4], [4.1, 0.3, 0.25, 0, 1.2]], (z, j) => (z < -2.6 ? flat : (j === 1 || j === 5 || (z > 1.6 && j > 1 && j < 5)) ? GLASS : j === 3 ? flat : belly), { ends: [P.dark, P.shell] });
  for (const e of [-1, 1]) {
    for (const z of [-2.5, 2.1]) {
      s.lathe([e * 2.7, 1.5, z], [[0.72, 0.28], [0.72, -0.28], [1.05, -0.28], [1.05, 0.28], [0.72, 0.28]], [P.dark, flat, flat, P.edge], { seg: 5 });
      s.rod([e * 1, 1.7, z], [e * 2, 1.5, z], 0.2, P.steel, 0.2, 4);
    }
    s.box([0.2, 0.5, 3.4], [e * 1.1, 0, -0.4], P.steel);
    s.rod([e * 1.1, 0.4, -0.4], [e * 0.8, 1.1, -0.4], 0.14, P.steel, 0.14, 4);
  }
  s.box([0.7, 0.3, 0.3], [0, 1, 3.95], LIT.white); s.box([0.5, 0.4, 0.3], [0, 2.7, -2], LIT.warm);
  c.lamp([0, 1, 4.4], 4, LIT.white); c.lamp([0, 3, -2], 3, LIT.warm);
};
/** A skiff, the town's own small craft, 9 long: one plain tone, to be told far off, a glazed bow and a lifting pod on each side. */
export const skiff = (k) => (c) => {
  const { s } = c, flat = [CREAM, TRADES[1].flat, TRADES[0].flat][k];
  s.hull([[-4.4, 0.7, 0.6, 0, 1.3], [-2.6, 1.4, 1.1, 0, 1.3], [1.4, 1.4, 1.1, 0, 1.3], [4.5, 0.4, 0.35, 0, 1]], (z, j) => (z > 1.4 && j > 1 && j < 5 ? GLASS : j > 5 || j < 1 ? CREAM : flat), { ends: [P.dark, flat] });
  for (const e of [-1, 1]) {
    s.box([2, 0.5, 5], [e * 2.1, 0.9, -1], flat, { top: [0.8, 0.8] });
  }
  s.box([0.3, 1.3, 1.6], [0, 2.1, -3], flat, { top: [1, 0.5], shift: [0, -0.4] }); s.box([0.7, 0.3, 0.3], [0, 1, 4.6], LIT.white);
  c.lamp([0, 1.1, 5], 4.5, HEAD); c.lamp([0, 2.6, -3.6], 4.5, TAIL, k === 1 ? 0 : 0.55 + k * 0.12);
};
/** How high a freighter's bed lies over its foot. */
export const BED = 3.3;
/** A freighter from space, 27 long: a glazed cab and a tall tail in sea green, and between them an open bed for its freight, a fan on an arm at each corner. */
export function freighter(c) {
  const { s } = c, TEAL = TRADES[0].flat;
  s.hull([[-13, 1.8, 1.6, 0, 2.6], [-11, 3.1, 2.8, 0, 2.8], [-7.6, 3.1, 2.6, 0, 2.7]], (z, j) => (j === 2 || j === 4 ? TEAL : CREAM), { ends: [P.dark, P.steel] });
  s.hull([[6.6, 3.1, 2.7, 0, 2.8], [9, 3, 2.7, 0, 2.8], [11.8, 2.2, 1.8, 0, 2.5], [13.6, 0.9, 0.7, 0, 2.2]], (z, j) => (z > 8 && z < 12 && j > 0 && j < 6 ? GLASS : j === 3 ? TEAL : CREAM), { ends: [P.steel, CREAM] });
  s.box([5.6, 2, 15], [0, 1.2, -0.6], CREAM, { cut: 0.8, cap: P.dark }); s.box([6.2, 0.7, 14.6], [0, 1.9, -0.6], TEAL);
  for (const e of [-1, 1]) {
    s.box([0.35, 0.7, 14], [e * 2.95, 2.9, -0.6], P.edge);
    for (const z of [-8.6, 7.4]) {
      s.lathe([e * 6, 3.4, z], [[1.55, 0.6], [1.55, -0.6], [2.3, -0.6], [2.3, 0.6], [1.55, 0.6]], [P.dark, TEAL, TEAL, P.edge], { seg: 8 });
      s.rod([e * 2.8, 3, z], [e * 4.4, 3.4, z], 0.5, P.steel, 0.5, 4);
    }
    s.box([0.5, 0.4, 0.8], [e * 7.95, 3.9, 7.4], LIT.white); s.box([0.5, 0.4, 0.8], [e * 7.95, 3.9, -8.6], LIT.warm);
  }
  s.box([4.4, 2, 2.6], [0, 4.6, -10], CREAM, { cut: 0.7, top: [0.8, 0.8], cap: TEAL }); s.box([0.5, 3.4, 3], [0, 6.2, -10.6], TEAL, { top: [1, 0.6], shift: [0, -0.5] });
  s.box([1.4, 0.5, 0.4], [0, 2.4, 13.5], LIT.white); c.lamp([0, 2.6, 14.2], 7, HEAD); c.lamp([0, 9.8, -11.4], 6, TAIL, 0.45);
}
/** Its freight, as it lies on its bed: two long boxes, one behind the other, hung from a frame whose four fans lift it over to the stack and back. */
export function freight(c) {
  const { s } = c, top = BED + 3.2;
  for (const e of [-1, 1]) {
    crate(c, [0, BED, e * 3.3], [4.6, 2.9, 6.2], e + 2); s.box([0.45, 0.5, 13], [e * 1.7, top - 0.2, 0], P.steel);
    for (const z of [-5.2, 5.2]) s.lathe([e * 1.7, top + 0.7, z], [[1.05, 0.5], [1.05, -0.5], [1.55, -0.5], [1.55, 0.5]], [P.dark, P.rose, P.edge], { seg: 6 });
  }
  s.box([3.8, 0.5, 0.6], [0, top - 0.1, 0], P.steel); s.box([0.6, 0.5, 0.6], [0, top + 0.4, 0], LIT.amber);
}
/** What a hauler brings a gun: a rack of six shells standing in a straw box, tall and pale, their noses bright. */
export function ammunition({ s }) {
  s.box([4.4, 1.7, 8.6], [0, 0, 0], TRADES[1].coat, { cap: P.dark }); for (const z of [-3.4, 3.4]) s.box([4.7, 0.6, 0.7], [0, 0.7, z], P.dark);
  for (const e of [-1, 1]) for (const z of [-2.7, 0, 2.7]) s.lathe([e * 1.05, 1.2, z], [[0.82, 0], [0.82, 1.7], [0.6, 2.5], [0.01, 3.3]], [P.white, P.edge, LIT.amber], { seg: 7 });
}
/** Parts for a ship: an engine's bell on its cradle, and a wing's plate leaning by it. */
export function parts({ s }) {
  s.box([4.4, 0.6, 8.6], [0, 0, 0], P.steel); for (const z of [-2.6, 1.4]) s.box([3, 1, 0.7], [0, 0.6, z], P.rose);
  s.hull([[-3.8, 1.7, 1.7, 0, 2.3], [-1.6, 0.9, 0.9, 0, 2.3], [-1, 1.3, 1.3, 0, 2.3], [2.4, 1.3, 1.3, 0, 2.3]], (z) => (z < -1.6 ? P.steel : z < -1 ? P.dark : TRADES[0].flat), { ends: [P.dark, P.edge] });
  s.box([3.2, 0.3, 1.4], [0, 0.6, 3.6], P.rose); for (const e of [-1, 1]) s.box([0.3, 2.6, 6], [e * 1.95, 0.6, 0.2], P.rose, { top: [1, 0.6], shift: [0, -0.6] });
}
/** A landing plate, 1 across the half, a ring and a mark on it and a lamp at each quarter: its foot is deep in what it lies on. */
export const pad = (r) => (c) => {
  const { s } = c, seg = r > 10 ? 20 : 14;
  s.lathe([0, 0, 0], [[r, -4], [r, 0], [r * 0.84, 0.02], [r * 0.72, 0.02]], [P.shell, P.edge, P.rose], { seg }); s.fan(Array.from({ length: seg }, (_, i) => { const a = (i / seg) * TAU; return [Math.cos(a) * r * 0.72, 0.02, Math.sin(a) * r * 0.72]; }), P.deck); s.box([r * 0.16, 0.06, r * 0.7], [0, 0.02, 0], P.edge);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4, x = Math.cos(a) * r * 0.92, z = Math.sin(a) * r * 0.92; s.box([0.6, 0.4, 0.6], [x, 0, z], LIT.warm); c.lamp([x, 0.7, z], 3.5, LIT.warm); }
};
/** A cutter of the port's watch, 13 long, cream with a violet tail: a long flat bow, two swept fins, one bright engine. */
export function cutter(c) {
  const { s } = c, { flat } = TRADES[2];
  s.hull([[-5.6, 0.9, 0.7, 0, 1.3], [-3.6, 1.7, 1.1, 0, 1.3], [1.6, 1.3, 1, 0, 1.3], [7, 0.35, 0.3, 0, 1]], (z, j) => (z < -3.6 ? flat : z > 0 && j > 1 && j < 5 ? GLASS : j > 5 || j < 1 ? PALE : CREAM), { ends: [P.dark, PALE] });
  for (const e of [-1, 1]) { s.box([3.6, 0.3, 2.6], [e * 2.8, 1.1, -3], CREAM, { top: [0.9, 0.5], shift: [e * 0.1, -0.6], cap: flat }); s.box([0.3, 2.2, 1.9], [e * 1.3, 1.7, -4.2], flat, { top: [1, 0.5], shift: [e * 0.5, -0.8] }); }
  s.box([0.9, 0.5, 0.3], [0, 1, -5.7], LIT.white);
  c.lamp([0, 1.2, 7], 5, HEAD); c.lamp([0, 1.4, -6], 5, LIT.white, 0.8);
}
/** A hauler, 21 long: a straw spine on four tall legs that stand over the crate it carries, a cab at its bow, a great fan at each corner. */
export function hauler(c) {
  const { s } = c, { flat, coat } = TRADES[1];
  s.box([2.6, 2, 17], [0, 5.2, -1], coat, { cut: 0.7, cap: flat }); s.box([5.6, 0.7, 11.6], [0, 4.6, 0], P.steel, { cut: 0.6 });
  s.hull([[6.6, 1.5, 1.5, 0, 5.6], [8.4, 1.9, 1.7, 0, 5.4], [10.4, 1.1, 0.9, 0, 5]], (z, j) => (z > 8 && j > 0 && j < 6 ? GLASS : j === 3 ? flat : CREAM), { ends: [P.dark, GLASS] });
  s.box([3.4, 2.2, 3.4], [0, 5.4, -8.6], P.edge, { cut: 0.8, cap: flat }); s.box([0.4, 2.4, 2.2], [0, 7.4, -9.2], flat, { top: [1, 0.6], shift: [0, -0.5] });
  for (const e of [-1, 1]) for (const z of [-5.6, 5.6]) {
    s.rod([e * 1, 6, z], [e * 5, 6.2, z], 0.5, P.steel, 0.4, 5);
    s.lathe([e * 6.6, 6.2, z], [[1.3, 0.6], [1.3, -0.6], [2.1, -0.6], [2.1, 0.6], [1.3, 0.6]], [P.dark, flat, flat, P.edge], { seg: 8 });
    s.rod([e * 2.4, 4.8, z * 0.92], [e * 3.3, 0.2, z], 0.28, P.steel, 0.24, 4); s.box([1.2, 0.3, 1.6], [e * 3.3, 0, z], P.dark);
  }
  s.box([1.4, 0.4, 0.3], [0, 4.6, 10.2], LIT.white); s.box([0.7, 0.4, 0.7], [0, 9.8, -9.7], LIT.amber);
  c.lamp([0, 4.8, 10.8], 6, HEAD); c.lamp([0, 10.2, -9.7], 6, LIT.amber, 0.6); for (const e of [-1, 1]) c.lamp([e * 8.8, 6.4, 5.6], 5, LIT.warm);
}
/** A small plane, 9 long: a high straight wing, twin booms, a round nose. */
export function plane({ s, lamp }) {
  const { flat } = TRADES[1];
  s.hull([[-2.6, 0.5, 0.5, 0, 1.4], [-1.4, 0.95, 0.95, 0, 1.4], [2.2, 0.95, 0.95, 0, 1.4], [3.6, 0.7, 0.6, 0, 1.2], [4.4, 0.2, 0.2, 0, 1.1]], (z, j) => (z > 0.4 && z < 3.6 && j > 1 && j < 5 ? GLASS : z > 3.6 ? flat : P.edge), { ends: [P.dark, P.edge] });
  s.box([13, 0.28, 1.9], [0, 2.3, 0.2], P.edge, { top: [0.98, 0.7], cap: P.shell });
  for (const e of [-1, 1]) {
    s.box([2.2, 0.32, 1.95], [e * 5.6, 2.32, 0.2], flat, { top: [0.98, 0.7] });
    s.hull([[-5.4, 0.16, 0.18, e * 2, 2.1], [0.6, 0.32, 0.34, e * 2, 2.1], [1.6, 0.16, 0.18, e * 2, 2.1]], flat, { ends: [P.dark, P.edge] });
    s.box([0.2, 1.8, 0.9], [e * 2, 2.1, -4.9], flat, { top: [1, 0.7], shift: [0, -0.3] });
    s.box([0.16, 0.8, 0.7], [e * 0.6, 0, 0.4], P.steel);
  }
  s.box([4.4, 0.14, 1], [0, 3.1, -5], P.edge);
  s.box([0.3, 0.3, 0.3], [6.4, 2.4, 0.2], LIT.green); s.box([0.3, 0.3, 0.3], [-6.4, 2.4, 0.2], LIT.warm);
  lamp([0, 2.6, 4.6], 5, LIT.white); lamp([0, 4.2, -5], 5, TAIL, 0.9);
}
const wheels = (s, x, zs) => { for (const e of [-1, 1]) for (const z of zs) s.box([0.45, 1.1, 1.2], [e * x, 0, z], P.dark); };
/** A cart of the town, 6 long: a cab, a bed with its load, lamps before and behind. */
export const cart = (k) => (c) => {
  const { s } = c;
  s.box([2.3, 0.6, 5.8], [0, 0.55, 0], P.steel, { cut: 0.2 }); s.box([2.2, 1.7, 1.7], [0, 1.1, 2], k % 2 ? P.edge : P.rose, { cut: 0.3, top: [0.86, 0.7] }); s.box([1.9, 0.7, 0.3], [0, 1.6, 2.6], GLASS);
  if (k % 3 === 0) crate(c, [0, 1.1, -0.9], [2, 1.7, 3.2], k + 1);
  else for (const z of [-2, -0.4]) { if (k % 3 === 1) s.box([1.8, 1.1, 1.3], [0, 1.1, z], P.green, { cut: 0.3 }); else s.lathe([0, 1.1, z], [[0.75, 0], [0.75, 1.5], [0.01, 1.7]], TRADES[2].coat, { seg: 7 }); }
  wheels(s, 1.2, [-1.9, 1.9]);
  s.box([2, 0.35, 0.2], [0, 0.7, 2.94], LIT.white); s.box([2, 0.3, 0.2], [0, 0.8, -2.94], LIT.warm);
  c.lamp([0, 0.95, 3.3], 7, HEAD); c.lamp([0, 0.95, -3.3], 6, TAIL); // one before, one behind: far off two run into one
};
/** The yard's cart after an attack: a tank of water, an amber lamp going round on its cab. */
export function fireCart(c) {
  const { s } = c, { flat } = TRADES[1];
  s.box([2.6, 0.7, 7], [0, 0.6, 0], P.steel); s.box([2.5, 1.8, 2], [0, 1.2, 2.4], P.edge, { cut: 0.3 }); s.box([2.1, 0.8, 0.3], [0, 1.9, 3.2], GLASS); s.box([2.7, 0.4, 7.1], [0, 1.1, 0], flat);
  s.lathe([0, 1.3, -1.4], [[1.1, 0], [1.1, 1.8], [0.01, 2.2]], flat, { seg: 8 }); s.box([0.9, 0.5, 0.5], [0, 2.9, 2.4], LIT.amber); wheels(s, 1.3, [-2.2, 2.2]);
  c.lamp([0, 3.4, 2.4], 11, LIT.amber, 0.9);
}
/** One of the town's sirens, on its post: four horns and the amber lamp over them. They are put up as an attack begins. */
export function siren(c) {
  const { s } = c;
  s.box([1.1, 7, 1.1], [0, 0, 0], P.white, { top: [0.6, 0.6] });
  for (const e of [-1, 1]) for (const yaw of [0, TAU / 4]) s.stand([0, 5.2, 0], yaw, () => s.box([1.9, 1.5, 2.3], [0, 0, e * 1.3], P.rose, { top: [0.8, 0.8] }));
  s.box([1.5, 2.4, 1.5], [0, 6.5, 0], LIT.amber, { cut: 0.4 });
  c.lamp([0, 9, 0], 30, [1.7, 0.76, 0.1], 0.55);
}
/** What mends the town from the air, 20 long: a cream hull hung between four fans, a straw crane arm down its back, its work lamps on what is under it, an amber one blinking behind. */
export function mender(c) {
  const { s } = c, { flat, coat } = TRADES[1];
  s.hull([[-9.5, 1.3, 1, 0, 5.4], [-7.4, 2.3, 1.7, 0, 5.2], [4.6, 2.3, 1.8, 0, 5.2], [7.6, 2, 1.5, 0, 4.9], [9.8, 0.9, 0.6, 0, 4.4]], (z, j) => (z > 4 && j > 0 && j < 6 ? GLASS : j === 3 ? flat : CREAM), { ends: [P.dark, GLASS] });
  s.box([1.1, 1.1, 14], [0, 6.8, -0.5], coat, { top: [0.6, 1] });
  for (const e of [-1, 1]) for (const z of [-5, 4]) { s.box([3.4, 0.6, 1], [e * 3.4, 5.4, z], P.steel); s.lathe([e * 6.4, 5.7, z], [[1.3, 0.5], [1.3, -0.5], [2.1, -0.5], [2.1, 0.5], [1.3, 0.5]], [P.dark, flat, flat, P.edge], { seg: 5 }); }
  c.lamp([0, 3, 4.6], 17, [0.95, 0.9, 0.8]); c.lamp([0, 3, -4.6], 17, [0.95, 0.9, 0.8]); c.lamp([0, 7.6, -7.8], 20, [1.5, 0.8, 0.15], 0.7);
}
/** Where metal is being cut and joined: a blue-white spark that comes and goes. */
export const weld = (c) => { c.s.box([0.8, 0.5, 0.8], [0, 0, 0], P.steel); c.lamp([0, 0.6, 0], 17, [0.8, 1.15, 1.7], 1.9); c.lamp([1.6, 0.9, 0.8], 13, [1.1, 1.3, 1.7], 3.1); };
/** A strip tug, 4 long, low and heavy, an amber lamp on its cab, its bar out behind. */
export function tug(c) {
  const { s } = c;
  s.box([2.8, 1.3, 4.6], [0, 0.5, 0], TRADES[1].flat, { cut: 0.4, top: [0.9, 0.9] }); s.box([1.9, 1.4, 1.7], [0, 1.8, -0.9], GLASS, { top: [0.85, 0.85], cap: P.edge }); s.box([0.6, 0.45, 0.6], [0, 3.1, -0.9], LIT.amber); s.box([2.6, 0.4, 0.3], [0, 0.8, 2.3], P.dark); wheels(s, 1.4, [-1.4, 1.4]);
  for (const e of [-1, 1]) s.box([0.5, 0.35, 0.2], [e * 0.9, 1.2, 2.3], LIT.white);
  s.box([0.4, 0.3, 5], [0, 0.8, -4.4], P.steel);
  c.lamp([0, 3.5, -0.9], 8, LIT.amber, 0.7); c.lamp([0, 1.3, 2.6], 6, LIT.white);
}
/** One of a crew, 1.9 tall, in `coat`. */
export const hand = (coat) => ({ s, limb }) => {
  for (const e of [-1, 1]) { limb(e * 0.42, 0.95, () => s.box([0.26, 0.95, 0.3], [e * 0.17, 0, 0], P.dark)); limb(e * -0.3, 1.6, () => s.box([0.16, 0.7, 0.2], [e * 0.4, 0.9, 0], coat)); }
  s.box([0.66, 0.8, 0.4], [0, 0.85, 0], coat, { top: [0.82, 0.9] }); s.box([0.32, 0.36, 0.34], [0, 1.63, 0], FACE, { cut: 0.08 }); s.box([0.4, 0.14, 0.44], [0, 1.95, 0], P.edge, { cut: 0.08 });
};
/** Three who came or go together, on foot, plainer than a crew: there are many. */
export const party = ({ s, limb }) => [[-0.8, 0.9], [0.7, 0.4], [-0.3, -1.2]].forEach(([x, z], i) => s.stand([x, 0, z], 0, () => {
  for (const e of [-1, 1]) limb(e * 0.42, 0.95, () => s.box([0.28, 0.95, 0.3], [e * 0.17, 0, 0], P.dark));
  s.box([0.86, 0.85, 0.46], [0, 0.85, 0], COATS[[1, 2, 3][i]], { top: [0.7, 0.8] }); s.box([0.36, 0.4, 0.36], [0, 1.66, 0], FACE);
}));
/** What a crew has about a ship that stands along z: steps, crates, a drum, its hose, two lamps on poles. */
export function gear(c) {
  const { s } = c;
  for (const e of [-1, 1]) for (const z of [2.4, 3.2]) s.rod([e * 2.2, 0, z], [e * 1.4, 2.6, z], 0.12, P.edge, 0.12, 4);
  for (const e of [-1, 1]) for (let k = 1; k < 5; k++) s.rod([e * (2.2 - k * 0.16), k * 0.52, 2.4], [e * (2.2 - k * 0.16), k * 0.52, 3.2], 0.07, P.rose, 0.07, 3);
  crate(c, [-7, 0, -4], [2.2, 1.8, 3.4], 1); crate(c, [-7, 0, 0.4], [2.2, 1.8, 3.4], 2); s.box([1.6, 1.1, 2.4], [6.2, 0, 1], TRADES[1].flat, { cut: 0.3 }); s.lathe([6.4, 0, -3], [[0.9, 0], [0.9, 2.2], [0.01, 2.5]], P.edge, { seg: 8 });
  const hose = (t) => [6.2 - 4.8 * t, 1 + 0.6 * t - 2 * t * (1 - t), 1 - 3 * t];
  for (let k = 0; k < 8; k++) s.rod(hose(k / 8), hose((k + 1) / 8), 0.13, P.dark, 0.13, 4);
  for (const e of [-1, 1]) { s.rod([e * 8, 0, 6], [e * 8, 4.6, 6], 0.12, P.metal, 0.12, 4); s.box([1.4, 0.8, 0.5], [e * 8, 4.4, 5.9], P.steel); s.box([1, 0.5, 0.2], [e * 8, 4.55, 5.6], LIT.white); c.lamp([e * 8, 4.8, 5.3], 13, LIT.white); }
}
/** What a crew has behind two ships that stand side by side on a pad, their tails to +z: crates, a trolley, a drum, two lamps on poles. In the world's own units. */
export function stores(c) {
  const { s } = c;
  crate(c, [-4.6, 0, 6.6], [2.4, 1.1, 1.3], 1); crate(c, [-1.4, 0, 6.6], [2.4, 1.1, 1.3], 2);
  s.box([1.6, 0.7, 1.1], [2.6, 0, 6.6], TRADES[1].flat, { cut: 0.2 }); s.lathe([6.4, 0, 6.6], [[0.55, 0], [0.55, 1.4], [0.01, 1.55]], P.edge, { seg: 8 });
  for (const e of [-1, 1]) { s.rod([e * 9.4, 0, 6.6], [e * 9.4, 2.8, 6.6], 0.08, P.metal, 0.08, 4); s.box([0.9, 0.5, 0.3], [e * 9.4, 2.7, 6.5], P.steel); s.box([0.6, 0.3, 0.12], [e * 9.4, 2.8, 6.3], LIT.white); c.lamp([e * 9.4, 2.9, 6.1], 8, LIT.white); }
}
/** The lift's car: a railed floor on its hangers, two boxes of freight. */
export function liftCar(c) {
  const { s } = c;
  s.box([10, 1.2, 12], [0, 0, 6.4], P.edge, { cap: P.floor }); s.box([10.4, 0.7, 12.4], [0, 0.3, 6.4], P.rose);
  for (const x of [-4.7, 4.7]) { s.box([0.5, 7, 0.8], [x, 0.5, 0.6], P.steel); s.rod([x, 7.4, 0.6], [x, 1, 11.8], 0.2, P.steel, 0.2, 4); s.box([0.3, 0.3, 11], [x, 2, 6.6], P.metal); for (const z of [4, 8, 11.6]) s.box([0.3, 1.2, 0.3], [x, 1, z], P.metal); }
  s.box([9.6, 0.6, 0.6], [0, 7, 0.6], P.steel); crate(c, [-2, 1.2, 5.4], [4, 3.2, 7], 0); crate(c, [2.6, 1.2, 6], [3.2, 2.8, 6], 2); s.box([0.8, 0.8, 0.8], [0, 7.6, 0.6], LIT.amber);
  c.lamp([0, 8.2, 0.6], 9, LIT.amber); for (const x of [-4.7, 4.7]) { s.box([0.5, 0.5, 0.5], [x, 2.2, 12], LIT.warm); c.lamp([x, 2.6, 12.4], 6, LIT.warm); }
}

// ---------- the port's own ----------
/** Engines at [x, y, z, r], each a drum with a lit throat. */
const jets = (c, list) => { for (const [x, y, z, r] of list) { c.s.hull([[z - r * 0.9, r * 0.86, r * 0.86, x, y], [z + r * 1.6, r * 1.1, r * 1.1, x, y], [z + r * 3.4, r * 0.7, r * 0.7, x, y]], (v) => (v < z ? P.steel : P.shell), { section: SECTION.round, ends: [null, P.dark] }); const ring = Array.from({ length: 8 }, (_, i) => [x + Math.cos((i / 8) * TAU) * r * 0.74, y + Math.sin((i / 8) * TAU) * r * 0.74, z - r * 0.8]); c.s.fan(ring, LIT.jet); } };
/** A trader, 38 long: a glazed cab, six boxes of freight slung along its spine, three engines astern. */
export const trader = (k) => (c) => {
  const { s } = c, t = TRADES[k];
  s.hull([[9, 3, 2.6, 0, 5], [10.4, 3.7, 3.3, 0, 5.2], [14, 3.6, 3.1, 0, 5.2], [16.6, 2.6, 1.9, 0, 4.7], [18.6, 1.2, 0.8, 0, 4]], (z, j) => (z > 14 && z < 16.6 && j > 1 && j < 5 ? GLASS : z > 16.6 ? t.flat : j === 1 || j === 5 ? P.windows : t.coat), { ends: [P.dark, P.edge] });
  s.hull([[9.2, 3.95, 3.5, 0, 5.2], [10, 3.95, 3.5, 0, 5.2]], t.flat, { ends: [P.edge, P.edge] }); s.box([2.6, 1.6, 3], [0, 8.2, 11.6], P.shell, { cut: 0.5, top: [0.7, 0.7] }); s.rod([0.7, 9.6, 11], [0.7, 13, 10.4], 0.12, P.metal, 0.06, 4);
  s.hull([[-13, 1.3, 1.5, 0, 6.2], [9.4, 1.3, 1.5, 0, 6.2]], (z, j) => (j === 3 ? P.dim : t.coat), {});
  for (let q = 0; q < 3; q++) for (const e of [-1, 1]) { const z = 5.2 - q * 6.7; crate(c, [e * 2.7, 1.1, z], [3.6, 4.1, 6], (k * 2 + q * 3 + (e > 0 ? 1 : 0)) % 9); }
  for (let q = 0; q < 4; q++) s.box([6.6, 0.8, 0.7], [0, 5.6, 8.6 - q * 6.7], P.edge);
  s.hull([[-17.6, 2, 2, 0, 5.8], [-15.6, 3.1, 2.7, 0, 5.8], [-12.8, 2.7, 2.4, 0, 5.8]], (z, j) => (j === 1 || j === 5 ? PALE : t.coat), { ends: [P.dark, P.edge] });
  for (const e of [-1, 1]) { s.quad([e * 2, 7, -16], [e * 7, 6.7, -17], [e * 7, 6.7, -13.6], [e * 2, 7, -12.8], PALE); s.quad([e * 6.6, 7, -17.6], [e * 8.2, 11.4, -20], [e * 8.2, 11.4, -18], [e * 6.6, 7, -13.8], t.flat); s.box([0.5, 2.4, 1.6], [e * 2.6, 0, 10.6], P.steel); s.box([0.5, 0.5, 0.5], [e * 8.2, 11.2, -19], e > 0 ? LIT.green : LIT.warm); }
  jets(c, [[-7, 6, -16.5, 1.7], [7, 6, -16.5, 1.7], [0, 5.8, -17.4, 1.3]]); s.box([1.8, 0.4, 0.4], [0, 4.1, 18.4], LIT.white); c.lamp([0, 4.3, 19], 9, HEAD); c.lamp([0, 6, -19.4], 8, TAIL, 0.4);
};
/** The bulker of the great arch, 104 long: a whale's bow, twenty great boxes in a ribbed cage, a bridge astern, five drums of engines. */
export function bulker(c) {
  const { s } = c, t = TRADES[0];
  const bow = s.hull([[31, 11, 8.6, 0, 11], [33, 12.6, 10, 0, 11.4], [40, 12.4, 9.6, 0, 11.4], [47, 10, 7.4, 0, 10.6], [52, 6.4, 4, 0, 9], [55, 3, 1.4, 0, 7.8]], (z, j) => (z < 33 ? t.flat : j === 3 ? PALE : j === 1 || j === 5 ? (z < 47 ? P.windows : t.coat) : t.coat), { ends: [P.dark, P.edge] });
  s.plate(bow, [34, 45], [2.15, 2.85], PALE, 0.5); s.plate(bow, [34, 45], [4.15, 4.85], PALE, 0.5); s.plate(bow, [35, 39], [3.2, 3.8], P.edge, 0.6);
  s.hull([[41, 5, 2.6, 0, 21], [43, 5.6, 3, 0, 21.4], [47, 4, 2, 0, 19.6]], (z, j) => (z > 43 && j > 1 && j < 5 ? GLASS : j === 1 || j === 5 ? P.windows : PALE), { ends: [P.shell, P.edge] });
  s.hull([[-36, 3, 3.4, 0, 14], [32, 3, 3.4, 0, 14]], (z, j) => (j === 3 ? P.floor : P.shell), {}); s.hull([[-36, 8, 1.6, 0, 2.6], [32, 8, 1.6, 0, 2.6]], P.dim, {});
  for (let q = 0; q < 5; q++) for (const e of [-1, 1]) for (const v of [0, 1]) crate(c, [e * 6.6, 4 + v * 8.6, 24.6 - q * 13.2], [7.4, 8.2, 12.2], (q * 3 + v * 2 + (e > 0 ? 1 : 0) * 5) % 13);
  for (let q = 0; q <= 5; q++) { const z = 31.2 - q * 13.2; for (const e of [-1, 1]) { s.box([1.2, 18.6, 1.3], [e * 11, 3, z], P.edge, { cut: 0.2 }); s.box([0.8, 0.8, 0.8], [e * 11, 22, z], q % 2 ? LIT.white : LIT.warm); } s.box([22.6, 1.2, 1.3], [0, 21.2, z], P.edge); s.box([22.6, 1.2, 1.3], [0, 2, z], P.edge); }
  const aft = s.hull([[-49, 9, 7, 0, 11.6], [-46, 12.4, 9.6, 0, 11.8], [-37, 12.6, 9.8, 0, 11.8], [-35, 11, 8.6, 0, 11.4]], (z, j) => (z > -37 ? t.flat : j === 3 ? PALE : j === 1 || j === 5 ? t.coat : P.shell), { ends: [P.dark, P.edge] });
  s.plate(aft, [-46, -38], [0.1, 0.9], PALE, 0.5); s.plate(aft, [-46, -38], [6.1, 6.9], PALE, 0.5);
  s.box([12, 7, 7], [0, 20.6, -41], PALE, { cut: 1.4, top: [0.8, 0.8] }); s.box([15, 3.6, 5.4], [0, 27.2, -40.4], P.windows, { cut: 1, cap: P.edge }); s.box([16, 0.9, 6.2], [0, 30.6, -40.4], t.flat, { cut: 1 }); for (const e of [-1, 1]) { s.rod([e * 5, 31, -42], [e * 6, 41, -44], 0.35, P.metal, 0.12, 4); s.quad([e * 11.6, 16, -48], [e * 21, 28, -54], [e * 21, 28, -48.6], [e * 11.6, 16, -37], t.coat); s.box([1, 1, 1], [e * 21, 27.8, -51], e > 0 ? LIT.green : LIT.warm); }
  jets(c, [[-7, 15.6, -49, 3.2], [7, 15.6, -49, 3.2], [-7, 7.4, -49, 3.2], [7, 7.4, -49, 3.2], [0, 11.6, -50, 2.4]]); s.box([4, 0.8, 0.8], [0, 8, 54.6], LIT.white);
  c.lamp([0, 8.4, 55.4], 14, HEAD); c.lamp([0, 11.6, -53], 14, TAIL, 0.3); for (const e of [-1, 1]) c.lamp([e * 21, 28.6, -51], 8, HEAD);
}
