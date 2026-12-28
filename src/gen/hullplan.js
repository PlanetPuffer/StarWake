// The measures of the living hull (the story design, "The wound, in 2"), which the sim plans by (sim/wound.js), the kit
// draws to (shipkit/livinghull.js) and its drones work along (render/drones.js): a shard of a great ship's flank, bowed
// round an axis that runs its length (x), its outside to -z, its broken inside to +z. It narrows and rises toward its +x end, as the
// ship's shoulder did; its -x end is where it broke off, and under it stands the stub of a wing. A point of it is `skinAt(u, v, off)`:
// `u` along it and `v` round it, -1 to 1 each, `off` out from the plates.
import { part } from './parts.js';

/** Half its length, and its radius in the world. */
export const HULL_HALF = 100, HULL_REACH = 108;
/** How far round the bow goes to either side, in radians. */
export const BOW = 1.25;
/** The pairs of plates that close the wound, and how much of its length it is of the hull's. */
export const PAIRS = 13, TEAR = 0.52;
const MID = -0.04, GAPE = 0.36; // the wound's middle line and half its height, both in `v`

/** The bow at `u`: its radius, and its axis's height and depth, into `out`. */
export function bowAt(u, out = { r: 0, y: 0, z: 0 }) {
  const on = Math.max(0, u + 0.1);
  out.r = 50 - 4 * u - 17 * on * on;
  out.y = 26 * on * on - 3;
  out.z = 29 + 9 * u * u - 4 * on;
  return out;
}
const _bow = { r: 0, y: 0, z: 0 };
/** The point `u` along the hull, `v` round it, `off` out from its plates, into `out`. */
export function skinAt(u, v, off = 0, out = [0, 0, 0]) {
  const { r, y, z } = bowAt(u, _bow), a = v * BOW;
  out[0] = HULL_HALF * u;
  out[1] = y + (r + off) * Math.sin(a);
  out[2] = z - (r + off) * Math.cos(a);
  return out;
}

const ragged = (u, k) => 1 + 0.09 * Math.sin(u * 23 + k) + 0.06 * Math.sin(u * 51 + 2 * k);
/** The wound at `u`: `[from, to]` in `v`, torn unevenly; shut to a point at both its ends; into `out`. */
export function woundAt(u, out = [0, 0]) {
  const t = Math.abs(u / TEAR);
  out[0] = out[1] = MID;
  if (t >= 1) return out;
  const h = GAPE * (1 - t * t) ** 0.7;
  out[0] = MID - h * ragged(u, 1);
  out[1] = MID + h * ragged(u, 4);
  return out;
}
/** Where pair `i` of its plates stands along it, and where the two meet. */
export const pairAt = (i) => ({ u: TEAR * ((2 * (i + 0.5)) / PAIRS - 1), v: MID });

const WING = { from: -58, to: 34, out: 58, sweep: -26, tip: 0.5, thick: 9 }, DOWN = 0.83, BACK = Math.sqrt(1 - DOWN * DOWN);
/** The point of the broken wing `s` along its chord (0 ahead, +x, to 1), `t` out along it (0 its root, 1 the break), `n` through it, -1 its back to 1 its front, into `out`. */
export function wingAt(s, t, n, out = [0, 0, 0]) {
  const chord = (WING.to - WING.from) * (1 - (1 - WING.tip) * t), lead = WING.to + WING.sweep * t, thick = n * (WING.thick * (1 - 0.6 * t) * Math.sin(Math.PI * (0.06 + 0.9 * s ** 0.8)) ** 0.7) / 2;
  out[0] = lead - chord * s;
  out[1] = -34 - DOWN * WING.out * t - BACK * thick;
  out[2] = 4 + BACK * WING.out * t - DOWN * thick;
  return out;
}

const SHUT = 0.14; // the share of the whole closing that one pair takes
/** How far pair `i` has shut, 0 to 1, with `closed` (0 to 1) of the wound closed: those at its ends first, its middle last. */
export function pairShut(i, closed) {
  const mid = (PAIRS - 1) / 2, in_ = 1 - Math.abs(i - mid) / mid, from = in_ * (1 - SHUT);
  const t = Math.min(1, Math.max(0, (closed - from) / SHUT));
  return t * t * (3 - 2 * t);
}

/** The hull to the sim: solids along its bow, three high, with nothing in the broken corners. */
export function livingHullDesign() {
  const boxes = [], N = 8;
  for (let i = 0; i < N; i++) {
    const u = ((i + 0.5) / N) * 2 - 1, x = HULL_HALF * u * 0.97, half = HULL_HALF / N;
    for (const v of [-0.66, 0, 0.66]) {
      if (Math.abs(u) > 0.8 && v !== 0) continue;
      const [, y, z] = skinAt(u, v, -7), tall = v === 0 ? 17 : 11;
      boxes.push([x, y, z + (v === 0 ? 3 : 1), half, tall, v === 0 ? 10 : 9]);
    }
  }
  for (const t of [0.2, 0.5, 0.8]) { // its wing, in steps
    const [x, y, z] = wingAt(0.5, t, 0);
    boxes.push([x, y, z, 42 - 20 * t, 9, 8]);
  }
  const parts = [part('hull', 'chamfer', [2 * HULL_HALF, 80, 30], [0, 0, 0])];
  return { design: 'living-hull', parts, engines: [], guns: [], boxes, mounts: [], reach: HULL_REACH };
}
