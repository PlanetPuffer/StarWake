// The mimic, awake, two ways (round one): asleep each is the sector's own rock, cut along cracks the size of a pixel.
// Drawn round its middle, 6.5 out at most asleep and 8 awake, as the game's own are planned.
import * as THREE from 'three';
import { BONE, DARK, FLESH, GUM, PLUM, SAC, STONE, WINE, clay, each, model, tint } from './sculpt.js';

const AMBER = 0xff9a2a, LOOK = { size: 1.5, inner: AMBER, eyes: 0xffc050, rim: 0x7a3a70, wet: 0.4 };
const lit = ({ charge = 0, hurt = 0, dead = 0 }) => ({ ...LOOK, charge, hurt, dead, beat: 0.5 + charge });
const ROCK = tint(STONE, { c: [0.135, 0.13, 0.14] });
/** The lump it lies as, about `at`. */
const boulder = (c, at = [0, 0, 0], r = 6.3, o = {}) => c.lumps(0.85, 0.42).ball(at, [r, r * 0.8, r * 0.88], { paint: ROCK, ...o }).ball([at[0] + r * 0.42, at[1] + r * 0.2, at[2] + r * 0.25], [r * 0.6, r * 0.62, r * 0.62], { paint: ROCK, k: 1.4 }).ball([at[0] - r * 0.45, at[1] - r * 0.12, at[2] - r * 0.3], [r * 0.55, r * 0.6, r * 0.55], { paint: ROCK, k: 1.4 });
const turned = (mesh, at, x, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(...at); g.rotation.set(x, y, z); mesh.position.set(...at.map((v) => -v)); g.add(mesh); return g; };

/** A: the rock splits across into two jaws. `open` 0 (a rock) to 1. */
export function jaws({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const wide = dead ? 0.75 : open * 0.95, hinge = [0, 0, 4.4], look = lit({ charge, hurt, dead }), out = [];
  if (!open && !dead) return boulder(clay(0.42)).finish(look);
  for (const s of [1, -1]) {
    const c = boulder(clay(0.42)).slice([0, -s, 0], -0.1, { jag: -s * 1.3 });
    {
      c.carve([0, 0, -1.2], [4.9, 3.6, 4.7], { paint: tint(GUM, { c: [0.3, 0.035, 0.1] }), k: 0.5 });
      // Teeth of bone along the break, the great ones in front.
      each(17, (a, i) => {
        const b = -2.3 + (i / 16) * 4.6, x = Math.sin(b) * 5.35, z = -Math.cos(b) * 4.9 - 0.15, big = (0.8 + 0.75 * Math.cos(b * 0.6) ** 2) * (i % 2 ? 1 : 0.6);
        c.spine([x, s * 0.75, z], [x * 0.9, -s * 1.55 * big, z * 0.93], 0.42 * (0.55 + 0.45 * big), { bend: [x * 0.05, 0, z * 0.05] });
      });
      if (s < 0 && !dead) c.limb([[0, -1.6, 2.6], [0, -1.9, -0.4], [0.3, -1.2, -3.2]], [1.5, 1.35, 0.5], { k: 0.6, paint: WINE, rings: [7, 0.12], flow: [0.4, 1] });
      if (s > 0) for (const [x, y, z, r] of [[1.7, 1.2, -3.5, 0.62], [-1.7, 1.2, -3.5, 0.62], [3.3, 1.0, -2.2, 0.42], [-3.3, 1.0, -2.2, 0.42]]) { c.ball([x, y + 0.35, z + 0.5], r * 1.5, { paint: WINE, k: 0.4 }); if (!dead) c.eye([x, y, z], [r, r * 0.72, r]); }
    }
    out.push(turned(c.finish(look), hinge, s * wide * (s > 0 ? 0.62 : 0.38)));
  }
  { // the muscle between, and the throat
    const c = clay(0.42).lumps(0.1, 0.8);
    c.ball([0, 0, 3.3], [3.7, 2.5, 2.0], { paint: WINE, k: 0.8, flow: () => 0.4 }).carve([0, 0, 0.9], [2.1, 1.5, 1.7], { k: 0.6, paint: DARK });
    if (!dead) c.eye([0, 0, 2.3], [1.3, 0.9, 0.5]);
    for (const s of [1, -1]) c.limb([[s * 3.2, 2.2 * wide, 1.6], [s * 4.3, 0, 2.6], [s * 3.2, -1.8 * wide, 1.6]], [0.7, 0.85, 0.7], { k: 0.6, paint: GUM, rings: [6, 0.08], flow: [0.3, 0.9] });
    each(5, (a, i) => { const x = (i - 2) * 1.3, w = Math.sin(i * 7.3); c.limb([[x, w * 0.5, 4.6], [x * 1.35, w * 1.4, 6.6], [x * 1.2 + w, w * 2.2, 8.4 + 0.5 * w]], [0.62, 0.34, 0.05], { k: 0.5, paint: PLUM, flow: [0.3, 0.9] }); });
    out.push(c.finish(look));
  }
  return out;
}

/** B: a heap of stones, which are a head and two fists. */
export function fists({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const look = lit({ charge, hurt, dead }), c = clay(0.4).lumps(0.5, 0.5), u = dead ? 0.7 : open, mix = (a, b) => a.map((v, i) => v + (b[i] - v) * u);
  const HEAD = mix([0.3, 1.9, -0.8], dead ? [0.3, 0.4, -2.6] : [0, 1.3, -2.4]), HANDS = [1, -1].map((s) => mix([s * 2.9, -1.7, s * 0.9 + 0.3], dead ? [s * 4.2, -3.2, -0.4 + s] : [s * 4.5, -0.7 - 0.6 * charge, -2.6 - 0.6 * charge]));
  const lump = (at, r, seed) => { c.ball(at, [r, r * 0.86, r * 0.92], { paint: ROCK, k: 0.12 }); each(3, (a, i) => { const b = a + seed; c.ball([at[0] + Math.sin(b) * r * 0.5, at[1] + Math.sin(b * 2 + seed) * r * 0.35, at[2] + Math.cos(b) * r * 0.5], r * 0.62, { paint: ROCK, k: 0.7 }); }); };
  if (u > 0) {
    c.ball([0, 0, 1.6], [2.9, 2.4, 3.0], { paint: FLESH, k: 1.2, flow: () => 0.2 });
    HANDS.forEach((h, i) => { const s = i ? -1 : 1; c.limb([[s * 1.6, 0.6, 1.8], [s * (2.8 + 1.9 * u), 1.5 * u, 1.8 - 0.6 * u], [h[0] * 0.98, h[1] + 0.4, h[2] + 1.2]], [1.7, 1.45, 1.35], { k: 0.9, paint: FLESH, rings: [8, 0.16], flow: [0.25, 0.95] }); });
    c.limb([[0, 0.4, 1.4], [0, 1.0, -0.6], [HEAD[0], HEAD[1], HEAD[2] + 0.8]], [2.0, 1.75, 1.6], { k: 0.8, paint: WINE, rings: [5, 0.12], flow: [0.25, 0.7] });
    c.limb([[0, 0, 3.0], [0, 0.5, 5.6], [0, -0.6, 7.6]], [1.9, 1.0, 0.1], { k: 0.9, paint: PLUM, rings: [8, 0.14], flow: [0.2, 0.5] });
    for (let i = 0; i < 4; i++) c.spine([0, 1.9 - 0.35 * i, 1.6 + i * 1.3], [0, 3.6 - 0.75 * i, 2.8 + i * 1.4], 0.5 - 0.08 * i);
  }
  lump(HEAD, 3.3, 0.4); lump(HANDS[0], 3.0, 1.7); lump(HANDS[1], 2.7, 3.1);
  if (u > 0) {
    const [x, y, z] = HEAD;
    c.carve([x, y - 0.9, z - 2.6], [2.0, 0.55 + 0.75 * u, 1.9], { k: 0.4, paint: GUM });
    if (!dead) c.eye([x, y - 0.9, z - 1.5], [1.0, 0.6, 0.4]);
    each(9, (a, i) => { const q = -1.15 + (i / 8) * 2.3, w = Math.sin(q) * 1.95, d = z - 2.5 - Math.cos(q) * 0.55, l = i % 2 ? 1.0 : 0.65; c.spine([x + w, y - 0.15, d], [x + w * 0.92, y - 0.2 - l, d - 0.12], 0.24); c.spine([x + w, y - 1.95, d + 0.1], [x + w * 0.92, y - 1.9 + l * 0.8, d - 0.1], 0.22); });
    for (const s of [1, -1]) { c.carve([x + s * 1.35, y + 0.75, z - 2.65], [0.8, 0.42, 0.7], { k: 0.2 }); if (!dead) c.eye([x + s * 1.3, y + 0.75, z - 2.5], [0.5, 0.2, 0.4]); }
    HANDS.forEach((h, i) => { const s = i ? -1 : 1; for (let j = 0; j < 3; j++) { const b = (j - 1) * 0.75; c.spine([h[0] + Math.sin(b) * 1.8, h[1] - 0.2 + 0.3 * Math.cos(b), h[2] - 2.0], [h[0] + Math.sin(b) * 1.7 - s * 0.7, h[1] - 1.0, h[2] - 3.7], 0.55, { bend: [0, 0.55, 0] }); } });
  }
  return c.finish(look);
}
export const MIMICS = [model('mimic A', [13, 11, 13], jaws, { ground: null }), model('mimic B', [13, 11, 13], fists, { ground: null })];
export { AMBER, BONE, SAC };
