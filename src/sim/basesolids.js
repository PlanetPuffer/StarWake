// What a ship flying over your base must keep clear of: its ground, and everything that stands there as it is drawn. The
// drawn triangles are marked in a grid of small cells, grown by a ship's half width, so "may a ship be here" is one look-up and
// a gap you can see through is a gap you can fly through.
import { LEVEL } from '../gen/baseplan.js';
import { layFloor } from './baseground.js';

/** The grid over the plateau: half its side round the tower, its height over the plateau, in units; a cell. */
const HALF = 720, FOOT = LEVEL - 40, TOP = LEVEL + 264, CELL = 2.5;
/** How near a ship's middle may come to what is drawn, beside it and over or under it, and to open ground: a ship is wide and flat. */
export const CLEAR = 5, FLAT = 3, LOW = 4.5;
const HILLS = 280; // over the highest ground in reach (270, out past the land): from there up none need be looked for

/** The cells too near one, as steps from it. */
const GROWN = (() => {
  const out = [], r = Math.ceil(CLEAR / CELL), high = Math.floor(FLAT / CELL);
  for (let y = -high; y <= high; y++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (Math.hypot(x, z) * CELL <= CLEAR) out.push([x, y, z]);
  return out;
})();

/** A grid of cells from corner `[x, y, z]` to `[x, y, z]`: `mark(x, y, z)` a point of something solid, `grow()`, in steps, all marked by a ship's half width, `free(x, y, z)`. */
function createGrid(from, to) {
  const [N, H, D] = from.map((v, i) => Math.ceil((to[i] - v) / CELL)), full = new Uint32Array(Math.ceil((N * H * D) / 32)), drawn = [];
  const has = (c) => ((full[c >>> 5] >>> (c & 31)) & 1) === 1, set = (c) => { full[c >>> 5] |= 1 << (c & 31); }, cell = (v, i) => Math.floor((v - from[i]) / CELL);
  return {
    mark(x, y, z) {
      const i = cell(x, 0), j = cell(y, 1), k = cell(z, 2);
      if (i < 2 || k < 2 || j < 0 || i >= N - 2 || k >= D - 2 || j >= H) return;
      const c = (j * D + k) * N + i;
      if (has(c)) return;
      set(c);
      drawn.push(c);
    },
    *grow() {
      for (let i = 0; i < drawn.length; i++) {
        const c = drawn[i], x = c % N, k = Math.floor(c / N), z = k % D, y = Math.floor(k / D);
        for (const [dx, dy, dz] of GROWN) if (y + dy >= 0 && y + dy < H) set(((y + dy) * D + z + dz) * N + x + dx);
        if (i % 6000 === 5999) yield;
      }
    },
    free(x, y, z) {
      const i = cell(x, 0), j = cell(y, 1), k = cell(z, 2);
      return i < 0 || k < 0 || j < 0 || i >= N || k >= D || j >= H || !has((j * D + k) * N + i);
    },
  };
}
/** Marks what the drawn triangles `p` cover in `grid`, in steps. */
function* markAll({ mark }, p) {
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
/** A grid of its own for the points `p`, as wide as they are, no higher than `top`. */
function round(p, top = Infinity) {
  const least = [Infinity, Infinity, Infinity], most = [-Infinity, -Infinity, -Infinity], by = CLEAR + 3 * CELL;
  for (let i = 0; i < p.length; i++) { const k = i % 3; least[k] = Math.min(least[k], p[i]); most[k] = Math.max(most[k], p[i]); }
  return least[1] < top ? createGrid(least.map((v) => v - by), [most[0] + by, Math.min(most[1], top) + by, most[2] + by]) : null;
}

/**
 * Made in steps, a generator that yields between them: the solids of `pieces` (each the points of drawn triangles, nine
 * numbers a triangle), of `posts` (`[x, y, z, r]`: a gun, a ship at rest) and of `hung`, pieces that reach down the cliff (the trade
 * port), and of `off`, those that stand off the plateau, by where ({ x, z, points }: the outposts), on the ground of `terrain`. Returns `clear(x, y, z)`, whether a ship's middle may be there, and `floor(x, z)`, the ground under it.
 */
export function* buildSolids(terrain, pieces, posts = [], hung = [], off = []) {
  const plateau = createGrid([-HALF, FOOT, -HALF], [HALF, TOP, HALF]), grids = [plateau];
  for (const p of [...pieces, ...hung]) yield* markAll(plateau, p);
  for (const [x, y, z, r] of posts) for (let a = -r; a <= r; a += CELL) for (let b = 0; b <= 2 * r; b += CELL) for (let c = -r; c <= r; c += CELL) plateau.mark(x + a, y + b, z + c);
  for (const [p, own] of [...hung.map((p) => [p, round(p, FOOT)]), ...off.map(({ points }) => [points, round(points)])]) {
    if (!own) continue; // nothing of it hangs under the plateau's grid
    yield* markAll(own, p);
    grids.push(own);
  }
  for (const grid of grids) yield* grid.grow();
  const floor = yield* layFloor(terrain, undefined, off);
  return {
    floor,
    clear(x, y, z) {
      if (y < HILLS && y < floor(x, z) + LOW) return false;
      for (let i = 0; i < grids.length; i++) if (!grids[i].free(x, y, z)) return false;
      return true;
    },
  };
}
