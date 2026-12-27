// The bodies of what lives by the sea: a whale and a boat, each 1 long with its bow to +z; a house on its stilts and a length of the walks between
// them, as large as they are; a palm, 1 high. What moves in them is their shaders' (whales.js, seafolk.js, palms.js), by the four numbers of a corner's limb.
import { body } from './living.js';

/** Slate over a pale belly, long fins, a low ridge and wide flukes. Limb: how far down the tail. */
export function whale() {
  const L = 62, girth = 7.5, back = 0x48667e, belly = 0xeef2f0, fin = 0x334a5e, b = body(), move = (p) => [Math.min(1, Math.max(0, 0.08 - p.z / L) / 0.65), 0, 0, 0];
  const z = [-0.5, -0.42, -0.3, -0.12, 0.08, 0.24, 0.36, 0.45, 0.5], r = [0.1, 0.17, 0.4, 0.78, 1, 0.96, 0.74, 0.42, 0.1], mid = [0.1, 0.1, 0.05, 0, 0, 0, -0.04, -0.12, -0.18];
  b.tube(z.map((v, i) => [0, girth * mid[i], v * L]), r.map((v, i) => [v * girth * (i > 5 ? 0.92 : 1), v * girth * (i < 2 ? 1.3 : 1.02)]), { sides: 14, back, belly, move });
  for (const s of [-1, 1]) {
    const on = (p) => [s * p[0] * girth, p[1] * girth, p[2] * L], skin = (lead, trail, look) => b.sheet((s > 0 ? lead : trail).map(on), (s > 0 ? trail : lead).map(on), { ...look, move });
    skin([[0.7, -0.35, 0.2], [2.0, -0.75, 0.13], [3.3, -0.85, -0.01], [4.0, -0.7, -0.12]], [[0.7, -0.35, 0.06], [1.8, -0.75, 0.0], [2.9, -0.85, -0.1], [3.95, -0.7, -0.14]], { back: fin, under: belly, edge: fin });
    skin([[0, 0.1, -0.44], [1.1, 0.16, -0.5], [2.1, 0.2, -0.575]], [[0, 0.1, -0.52], [1.0, 0.16, -0.555], [2.1, 0.2, -0.6]], { back, under: belly, edge: fin });
  }
  const zs = [-0.32, -0.24, -0.16, -0.08, 0.02], foot = [0.35, 0.55, 0.72, 0.85, 0.98], tall = [0.1, 0.5, 0.75, 0.5, 0.05];
  b.sheet(zs.map((v, i) => [0, girth * foot[i], v * L]), zs.map((v, i) => [0, girth * (foot[i] + tall[i]), (v - 0.03) * L]), { back: fin, edge: fin, move });
  return b.finish(2);
}

/** A sailing boat: a carved hull with its bow up, a mast, a main sail and a jib. */
export function boat() {
  const b = body(), z = [-6, -4.6, -1, 3, 6, 8.2], sail = 0xfcf8ec, low = [2.6, 7, 12, 18];
  b.tube(z.map((v, i) => [0, [1.2, 0.9, 0.7, 0.8, 1.3, 2.4][i], v]), [[1, 0.6], [1.7, 1.1], [2.2, 1.3], [1.8, 1.2], [0.9, 0.8], [0.15, 0.2]], { sides: 8, back: 0xb88a58, belly: 0x5a3a26 });
  b.tube([[0, 1, 0.8], [0, 19, 0.2]], [0.24, 0.12], { sides: 5, back: 0x6a4a34 });
  b.tube([[0, 2.4, 0.7], [1.2, 2.5, -3.6], [2.4, 2.6, -7.8]], [0.16, 0.14, 0.1], { sides: 5, back: 0x6a4a34 });
  b.sheet(low.map((y) => [0, y, 0.7]), low.map((y, i) => [[2.4, 3, 2.2, 0.2][i], y - 0.1 * i, [-7.6, -6.6, -4, -0.4][i]]), { back: sail, edge: 0xf0e2c4 });
  b.sheet([[0, 16.5, 0.3], [0.9, 9, 1.4], [0.5, 2.8, 1.4]], [[0, 16.3, 0.4], [1.4, 8, 4.4], [0, 2.4, 7.9]], { back: sail, edge: 0x58b0d0 });
  return b.finish(2);
}

export const HOUSE = Object.freeze({ wide: 2.8, long: 4.2, porch: 1.3, tall: 7, piles: 20 }); // half its width and length, the deck round it, how high its ridge is, how deep its piles go
const WALL = 0x8a6a4a, TRIM = 0xe8dcc0, ROOF = 0xffffff; export const LAMP = [0, 0, 0, 1]; // (a roof is white here: each house has a thatch of its own)
/** Four walls under a steep roof that flares at the eaves, lit windows down both sides: half its width and length, its height, and how wide the eaves reach by that. Limb: 1, its roof; and 1, a lit window. */
export function upper(b, { wide: w, long: l, tall }, { wall: WALL, trim: TRIM, out = 1.42, low = 0.36 }) {
  const eaves = tall * 0.42, thatch = { move: () => [1, 0, 0, 0] };
  const c = [[-w, -l], [w, -l], [w, l], [-w, l]];
  c.forEach((p, i) => { const q = c[(i + 1) % 4]; b.sheet([[p[0], eaves, p[1]], [q[0], eaves, q[1]]], [[p[0], 0, p[1]], [q[0], 0, q[1]]], { back: TRIM, edge: WALL }); });
  for (const q of [-1, 1]) b.sheet([-0.95, 0, 0.95].map((v) => [v * w, eaves, q * l]), [[-0.95 * w, eaves - 0.02, q * l], [0, tall * 0.98, q * l], [0.95 * w, eaves - 0.02, q * l]], { back: WALL, edge: TRIM });
  const q = [-1, -0.5, 0, 0.5, 1], ridge = q.map((v) => [0, tall * (1 + 0.16 * v * v), v * l * 1.22]);
  for (const e of [-1, 1]) {
    const mid = q.map((v) => [e * w * 0.52, tall * 0.64, v * l * 1.2]), eave = q.map((v) => [e * w * out, tall * low, v * l * 1.2]);
    const slope = (a, z, look) => b.sheet(...(e > 0 ? [z, a] : [a, z]), { under: WALL, ...look, ...thatch });
    slope(ridge, mid, { back: ROOF, edge: ROOF });
    slope(mid, eave, { back: ROOF, edge: ROOF });
    for (const z of [-0.5, 0, 0.5]) b.sheet([[e * (w + 0.06), eaves * 0.78, (z - 0.12) * l], [e * (w + 0.06), eaves * 0.78, (z + 0.12) * l]], [[e * (w + 0.06), eaves * 0.32, (z - 0.12) * l], [e * (w + 0.06), eaves * 0.32, (z + 0.12) * l]], { back: 0xfff6dc, move: () => LAMP });
  }
}
/** A house on its deck (y 0) and piles, under a steep roof that flares at the eaves. Limb: 1, its roof; how far along its banner; 1, its banner and mast; 1, a lit window or lamp. */
export function house() {
  const b = body(), { wide: w, long: l, porch, piles } = HOUSE, W = w + porch, Q = l + porch;
  b.sheet([[-W, 0, -Q], [-W, 0, Q]], [[W, 0, -Q], [W, 0, Q]], { back: TRIM, under: WALL, edge: TRIM });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0]]) b.tube([[x * w, 0.2, z * l], [x * (w + 0.4), -piles, z * (l + 0.4)]], [0.24, 0.26], { sides: 5, back: WALL });
  for (const s of [-1, 1]) { // a rail along the deck, on posts
    b.tube([[s * (W - 0.15), 1, -Q + 0.1], [s * (W - 0.15), 1, Q - 0.1]], [0.07, 0.07], { sides: 4, back: TRIM });
    for (const z of [-1, 0, 1]) b.tube([[s * (W - 0.15), -0.1, z * (Q - 0.25)], [s * (W - 0.15), 1.05, z * (Q - 0.25)]], [0.08, 0.08], { sides: 4, back: WALL });
  }
  upper(b, HOUSE, { wall: WALL, trim: TRIM });
  const mx = W - 0.3, mz = Q - 0.3, on = () => [0, 0, 1, 0], fly = (p) => [0, Math.max(0, p.x - mx) / 5, 1, 0], xs = [0, 1.7, 3.4, 5];
  b.tube([[mx, -0.4, mz], [mx, 14, mz]], [0.18, 0.1], { sides: 5, back: TRIM, move: on });
  b.sheet(xs.map((x) => [mx + x, 13.6, mz]), xs.map((x) => [mx + x, 11 + x * 0.3, mz]), { back: 0x3aa0c8, move: fly });
  return b.finish();
}

/** A length of walk, 1 long from where it begins, a pair of posts under its middle and a lamp there. Limb: how far along it a corner is, and how far from there; 1, its lamp and post; 1, lit. */
export function walk() {
  const b = body(), t = [0, 0.25, 0.5, 0.75, 1], off = (lamp, lit) => (p) => [0.5, p.z - 0.5, lamp, lit];
  b.sheet(t.map((v) => [-0.9, 0, v]), t.map((v) => [0.9, 0, v]), { back: 0xa88a64, under: WALL, edge: 0x9a7c58, move: (p) => [p.z, 0, 0, 0] });
  for (const s of [-1, 1]) b.tube([[s * 0.8, 0.05, 0.5], [s * 0.95, -HOUSE.piles, 0.5]], [0.18, 0.2], { sides: 5, back: WALL, move: off(0, 0) });
  b.tube([[0.8, 0, 0.5], [0.8, 3, 0.5]], [0.1, 0.07], { sides: 4, back: WALL, move: off(1, 0) });
  b.tube([[0.8, 2.8, 0.5], [0.8, 3.15, 0.5], [0.8, 3.5, 0.5]], [0.2, 0.34, 0.16], { sides: 6, back: 0xfff6dc, move: off(1, 1) });
  return b.finish();
}

/** A leaning trunk with long drooping leaves folded down their middle. Limb: how far it gives to the wind. */
export function palm() {
  const b = body(), move = (p) => [p.y * p.y, 0, 0, 0];
  b.tube([[0, -0.08, 0], [0.03, 0.25, 0], [0.1, 0.55, 0], [0.2, 0.86, 0]], [0.04, 0.028, 0.022, 0.02], { sides: 5, back: 0x9a8060, belly: 0x5c4a36, move });
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698 + (i % 2) * 0.2, up = i % 2 ? 0.16 : 0.04, c = Math.cos(a), s = Math.sin(a), rib = [0, 0.17, 0.33, 0.46].map((d, k) => [0.2 + c * d, 0.86 + up * [0, 1.1, 0.9, -0.1][k] - d * d * 0.8, s * d]);
    for (const e of [-1, 1]) { const out = rib.map(([x, y, z], k) => [x - s * e * [0.02, 0.075, 0.07, 0.004][k], y - [0.01, 0.045, 0.05, 0.01][k], z + c * e * [0.02, 0.075, 0.07, 0.004][k]]); b.sheet(e > 0 ? rib : out, e > 0 ? out : rib, { back: 0x7fae3c, under: 0x4c7428, edge: 0x4f8a2c, move }); }
  }
  return b.finish();
}
