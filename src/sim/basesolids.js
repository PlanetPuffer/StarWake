// What a ship flying over your base must keep clear of: its ground, and everything that stands there as it is drawn. The
// drawn triangles are marked in a grid of small cells, grown by a ship's half width, so "may a ship be here" is one look-up and
// a gap you can see through is a gap you can fly through.
import { LEVEL, brink, topAt } from '../gen/baseplan.js';

/** The grid: half its side round the tower and its height over the plateau, in units; a cell. */
const HALF = 570, FOOT = LEVEL - 40, TOP = LEVEL + 264, CELL = 2.5;
const N = (2 * HALF) / CELL, H = Math.ceil((TOP - FOOT) / CELL);
/** How near a ship's middle may come to what is drawn, beside it and over or under it, and to open ground: a ship is wide and flat. */
export const CLEAR = 5, FLAT = 3, LOW = 4.5;
const HILLS = 280; // over the highest ground in reach (270, out past the land): from there up none need be looked for
const GROUND = 6; // units between the heights of the ground kept
const M = (2 * HALF) / GROUND + 1;

/** The cells too near one, as steps from it. */
const GROWN = (() => {
  const out = [], r = Math.ceil(CLEAR / CELL), high = Math.floor(FLAT / CELL);
  for (let y = -high; y <= high; y++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (Math.hypot(x, z) * CELL <= CLEAR) out.push([x, y, z]);
  return out;
})();

/**
 * Made in steps, a generator that yields between them: the solids of `pieces` (each the points of drawn triangles, nine
 * numbers a triangle) and of `posts` (`[x, y, z, r]`: a gun, a ship at rest) on the ground of `terrain`. Returns
 * `clear(x, y, z)`, whether a ship's middle may be there, and `floor(x, z)`, the ground under it.
 */
export function* buildSolids(terrain, pieces, posts = []) {
  const full = new Uint32Array(Math.ceil((N * N * H) / 32)), heights = new Float32Array(M * M);
  const at = (v) => Math.floor((v + HALF) / CELL), up = (y) => Math.floor((y - FOOT) / CELL);
  const has = (c) => ((full[c >>> 5] >>> (c & 31)) & 1) === 1, set = (c) => { full[c >>> 5] |= 1 << (c & 31); };
  const drawn = [];
  /** A point of something solid. */
  function mark(x, y, z) {
    const i = at(x), j = up(y), k = at(z);
    if (i < 2 || k < 2 || j < 0 || i >= N - 2 || k >= N - 2 || j >= H) return;
    const c = (j * N + k) * N + i;
    if (has(c)) return;
    set(c);
    drawn.push(c);
  }
  for (const p of pieces) {
    for (let t = 0, n = 0; t < p.length; t += 9) {
      const ux = p[t + 3] - p[t], uy = p[t + 4] - p[t + 1], uz = p[t + 5] - p[t + 2], vx = p[t + 6] - p[t], vy = p[t + 7] - p[t + 1], vz = p[t + 8] - p[t + 2];
      const a = Math.ceil(Math.hypot(ux, uy, uz) / CELL) + 1, b = Math.ceil(Math.hypot(vx, vy, vz) / CELL) + 1;
      for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) {
        const u = i / a, v = j / b;
        if (u + v > 1 + 1e-9) break;
        mark(p[t] + ux * u + vx * v, p[t + 1] + uy * u + vy * v, p[t + 2] + uz * u + vz * v);
      }
      if ((n += a * b) > 12000) { n = 0; yield; }
    }
    yield;
  }
  for (const [x, y, z, r] of posts) for (let a = -r; a <= r; a += CELL) for (let b = 0; b <= 2 * r; b += CELL) for (let c = -r; c <= r; c += CELL) mark(x + a, y + b, z + c);
  for (let i = 0; i < drawn.length; i++) {
    const c = drawn[i], x = c % N, k = Math.floor(c / N), z = k % N, y = Math.floor(k / N);
    for (const [dx, dy, dz] of GROWN) if (y + dy >= 0 && y + dy < H) set(((y + dy) * N + z + dz) * N + x + dx);
    if (i % 6000 === 5999) yield;
  }
  const onTop = (x, z) => Math.hypot(x, z) < brink(Math.atan2(z, x));
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < M; i++) { const x = i * GROUND - HALF, z = j * GROUND - HALF; heights[j * M + i] = onTop(x, z) ? topAt(x, z) : terrain.surfaceAt(x, z); }
    if (j % 12 === 11) yield;
  }
  function floor(x, z) {
    const u = (x + HALF) / GROUND, v = (z + HALF) / GROUND, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= M - 1 || j >= M - 1) return terrain.surfaceAt(x, z);
    const s = u - i, t = v - j, k = j * M + i;
    return (heights[k] * (1 - s) + heights[k + 1] * s) * (1 - t) + (heights[k + M] * (1 - s) + heights[k + M + 1] * s) * t;
  }
  return {
    floor,
    clear(x, y, z) {
      if (y < HILLS && y < floor(x, z) + LOW) return false;
      const i = at(x), j = up(y), k = at(z);
      return i < 0 || k < 0 || j < 0 || i >= N || k >= N || j >= H || !has((j * N + k) * N + i);
    },
  };
}
