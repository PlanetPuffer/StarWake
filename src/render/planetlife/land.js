// The land as an animal knows it: how high the drawn ground is, where nothing may stand (a steep, a hole, water or lava, whatever
// is solid, a road, a target's ground) and how much room there is from the nearest such place. Read once for each home, a few points
// a frame, and then only looked up: so what walks here never climbs a wall, wades into lava or goes through a rock.
import { createRng, hashSeed } from '../../core/rng.js';

export const CELL = 10; // the drawn ground's own corners stand this far apart (surface.js), so what stands here stands on it
const DIAGONAL = Math.SQRT2 * CELL, ROAD = 16; // …and nothing stands this near where it is cut away for a road

const MOVED = 6;    // you have to fly this far before the homes near you are looked over again…
const SOUGHT = 350; // …and homes are looked for this much farther out than they are shown
export const REST = Infinity; // what a step of a home's making yields when it was a long one: no more of that kind this frame

/** How far each point of an `n` by `n` grid is from the nearest that `blocked` marks, in units. */
function distances(blocked, n) {
  const far = Float32Array.from(blocked, (b) => (b ? 0 : 1e6));
  for (const [from, step] of [[0, 1], [n * n - 1, -1]]) for (let k = from; k >= 0 && k < n * n; k += step) {
    const a = k % n, before = step > 0 ? a > 0 : a < n - 1, after = step > 0 ? a < n - 1 : a > 0, row = k - step * n;
    if (before) far[k] = Math.min(far[k], far[k - step] + CELL);
    if (row < 0 || row >= n * n) continue;
    far[k] = Math.min(far[k], far[row] + CELL, before ? far[row - step] + DIAGONAL : 1e6, after ? far[row + step] + DIAGONAL : 1e6);
  }
  return far;
}

const SIDE = 768, drawn = new WeakMap(); // corners kept each way across the arena and as far past it as a wood is planted; and each terrain's own
/**
 * The ground of `terrain` as it is drawn, flat between its own corners: `at(x, z)`; `corner(a, b)`: the height at CELL times those; `reads`: how many heights that has taken. One for all who
 * ask of a terrain, the chunks that draw it too (surface.js), so that a corner is worked out once.
 */
export function drawnGround(terrain) {
  if (drawn.has(terrain)) return drawn.get(terrain);
  const known = new Float64Array(SIDE * SIDE).fill(NaN), half = SIDE / 2;
  const ground = { reads: 0, corner, at(x, z) {
    const a = Math.floor(x / CELL), b = Math.floor(z / CELL), u = x / CELL - a, v = z / CELL - b, p = corner(a + 1, b), q = corner(a, b + 1);
    return u + v < 1 ? corner(a, b) * (1 - u - v) + u * p + v * q : corner(a + 1, b + 1) * (u + v - 1) + (1 - u) * q + (1 - v) * p;
  } };
  function corner(a, b) {
    const i = a + half, j = b + half, kept = i >= 0 && j >= 0 && i < SIDE && j < SIDE;
    let y = kept ? known[j * SIDE + i] : NaN;
    if (y === y) return y;
    y = terrain.heightAt(a * CELL, b * CELL);
    ground.reads++;
    if (kept) known[j * SIDE + i] = y;
    return y;
  }
  drawn.set(terrain, ground);
  return ground;
}

/**
 * The land `half` each way round (x, z), a generator that yields after every height it reads, and REST between the long steps after them. `bars`: [{ x, z, r }] that nothing
 * may stand in (`from`: only where the ground is that high: what hangs over it is walked under); `cut`: a road's cutting (convoy.js), or null; `steep`: the slope that is a wall; `dry`: how far over the liquid it has to be; `keep`: how near to any of it
 * the middle of an animal may come. Open is only what is joined to the roomiest place within `shift` of (x, z), which it calls `mid`.
 */
export function* surveyLand(terrain, x, z, { half, bars = [], cut = null, steep = 0.5, dry = 2, keep = 12, shift = half / 2 }) {
  const n = 2 * Math.round(half / CELL) + 1, x0 = Math.round((x - half) / CELL) * CELL, z0 = Math.round((z - half) / CELL) * CELL;
  const heights = new Float32Array(n * n), blocked = new Uint8Array(n * n), { corner } = drawnGround(terrain), floor = (terrain.plan.liquid?.level ?? -Infinity) + dry, roads = [];
  for (let k = 0; k < n * n; k++) {
    const px = x0 + (k % n) * CELL, pz = z0 + Math.floor(k / n) * CELL, y = corner(px / CELL, pz / CELL);
    heights[k] = cut ? cut(px, pz, y) : y;
    if (heights[k] < y - 0.02) roads.push({ x: px, z: pz, r: ROAD });
    yield;
  }
  yield REST;
  for (let k = 0; k < n * n; k++) {
    const a = k % n, b = (k - a) / n;
    if (a === 0 || b === 0 || a === n - 1 || b === n - 1 || heights[k] < floor) blocked[k] = 1;
    if (a < n - 1 && Math.abs(heights[k + 1] - heights[k]) > steep * CELL) blocked[k] = blocked[k + 1] = 1;
    if (b < n - 1 && Math.abs(heights[k + n] - heights[k]) > steep * CELL) blocked[k] = blocked[k + n] = 1;
  }
  for (const bar of [...bars, ...roads]) {
    const lo = (v, from) => Math.max(0, Math.ceil((v - bar.r - from) / CELL)), hi = (v, from) => Math.min(n - 1, Math.floor((v + bar.r - from) / CELL));
    for (let b = lo(bar.z, z0); b <= hi(bar.z, z0); b++) for (let a = lo(bar.x, x0); a <= hi(bar.x, x0); a++) if (Math.hypot(x0 + a * CELL - bar.x, z0 + b * CELL - bar.z) < bar.r && !(bar.from > heights[b * n + a])) blocked[b * n + a] = 1;
  }
  yield REST;
  const clear = distances(blocked, n), open = new Uint8Array(n * n), near = Math.round(shift / CELL), centre = (n - 1) / 2;
  let mid = centre * n + centre;
  for (let b = centre - near; b <= centre + near; b++) for (let a = centre - near; a <= centre + near; a++) if (clear[b * n + a] > clear[mid]) mid = b * n + a;
  let area = 0;
  if (clear[mid] >= keep) {
    const queue = [mid];
    open[mid] = 1;
    while (queue.length) {
      const k = queue.pop();
      area++;
      for (const j of [k - 1, k + 1, k - n, k + n]) if (!open[j] && clear[j] >= keep) { open[j] = 1; queue.push(j); } // (the rim is never clear)
    }
  }
  yield REST;
  const room = distances(open.map((o) => 1 - o), n);
  let u = 0, v = 0; // how far across its cell the place last asked for is
  /** The first corner of the cell (px, pz) is in. */
  const spot = (px, pz) => {
    const s = (px - x0) / CELL, t = (pz - z0) / CELL, a = Math.min(n - 2, Math.max(0, Math.floor(s))), b = Math.min(n - 2, Math.max(0, Math.floor(t)));
    u = Math.min(1, Math.max(0, s - a));
    v = Math.min(1, Math.max(0, t - b));
    return b * n + a;
  };
  return {
    x0, z0, n, heights, clear, area, keep, mid: { x: x0 + (mid % n) * CELL, y: heights[mid], z: z0 + Math.floor(mid / n) * CELL },
    /** The ground's height as it is drawn. */
    heightAt(px, pz) {
      const k = spot(px, pz), a = heights[k], b = heights[k + 1], c = heights[k + n], d = heights[k + n + 1];
      return u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
    },
    /** How far (px, pz) is from where it may not go. */
    roomAt(px, pz) {
      const k = spot(px, pz), a = room[k] + (room[k + 1] - room[k]) * u, b = room[k + n] + (room[k + n + 1] - room[k + n]) * u;
      return a + (b - a) * v;
    },
    /** Whether an animal may stand at (px, pz). */
    openAt(px, pz) {
      const k = spot(px, pz);
      return open[k] + open[k + 1] + open[k + n] + open[k + n + 1] === 4;
    },
  };
}

/**
 * Whether what reaches `wide` round (x, z) and `deep` under the sea's surface has only water there. `bars`: as surveyLand's, `to` their tops;
 * what hangs over it or lies under it is no bar.
 */
export function afloat(terrain, x, z, { wide, deep, bars }) {
  const { level } = terrain.plan.liquid;
  if (terrain.heightAt(x, z) > level - deep) return false;
  for (let k = 0; k < 8; k++) if (terrain.heightAt(x + Math.cos(k * 0.785) * wide, z + Math.sin(k * 0.785) * wide) > level - deep) return false;
  return bars.every((b) => b.from > level || b.to < level - deep || Math.hypot(b.x - x, b.z - z) > b.r + wide);
}

/**
 * The homes of one kind of life, the same for a seed: the land in squares of `cell`, at most one home in each, tried at the likeliest of a
 * few places (`likely(x, z, y, rough)`: a cost, or null for not at all; `rough` how much the ground rises or falls within `round`)
 * none where there may be a fight (`fought(x, z)`), and made of it by `*settle({ x, z, rng })`, which may refuse (null) and yields as it reads the land: how many heights, or nothing for one, or REST.
 * `near(x, z, n, reach, budget)`: the `n` nearest known within `reach`, nearest first, looking on into the squares not yet looked at for as many heights as `budget.left`
 * has, which it takes them from (`quick`: so many of this planet's count as one). `around(x, z, far)`: every home in the squares within `far` (what is round a home there must lie in its square with it), a generator that finds those
 * not yet known: for a kind that keeps out of another's way, whichever of the two you come to first.
 */
export function createHomes(terrain, seed, name, { cell, fought, round, tries = 8, quick = 1, likely, settle }) {
  const known = new Map(), half = 1900; // (homes lie inside the arena)
  let work = null, list = [], squares = [], fresh = true, lx = 0, lz = 0; // `list`: what `near` last gave, for (lx, lz)
  function* find(i, j) {
    const rng = createRng(hashSeed(seed, name, i, j));
    let best = null;
    for (let t = 0; t < tries; t++) {
      const x = (i + rng.range(0.15, 0.85)) * cell, z = (j + rng.range(0.15, 0.85)) * cell;
      if (Math.max(Math.abs(x), Math.abs(z)) > half || fought(x, z)) continue;
      const y = terrain.heightAt(x, z);
      let rough = 0;
      yield;
      for (let a = 0; a < 6; a++) { rough = Math.max(rough, Math.abs(terrain.heightAt(x + Math.cos(a) * round, z + Math.sin(a) * round) - y)); yield; }
      const cost = likely(x, z, y, rough);
      if (cost !== null && (!best || cost < best.cost)) best = { cost, x, z };
    }
    return best && (yield* settle({ x: best.x, z: best.z, rng }));
  }
  const far = (x, z, i, j) => Math.hypot(Math.max(0, i * cell - x, x - (i + 1) * cell), Math.max(0, j * cell - z, z - (j + 1) * cell)); // to the square's nearest edge
  /** One square looked at: what is found there is kept, once. */
  const keep = (key, home) => { if (!known.has(key)) { known.set(key, home); fresh = true; } };
  return {
    *around(x, z, reach) {
      const out = [];
      for (let i = Math.floor((x - reach) / cell); i <= Math.floor((x + reach) / cell); i++) for (let j = Math.floor((z - reach) / cell); j <= Math.floor((z + reach) / cell); j++) {
        const key = `${i},${j}`;
        if (!known.has(key)) keep(key, yield* find(i, j));
        if (known.get(key)) out.push(known.get(key));
      }
      return out;
    },
    near(x, z, n, reach, budget) {
      if (fresh || Math.hypot(x - lx, z - lz) > MOVED) {
        fresh = false; lx = x; lz = z;
        squares = []; list = [];
        const k = Math.ceil((reach + SOUGHT) / cell), ci = Math.floor(x / cell), cj = Math.floor(z / cell);
        for (let i = ci - k; i <= ci + k; i++) for (let j = cj - k; j <= cj + k; j++) if (far(x, z, i, j) < reach + SOUGHT) squares.push({ key: `${i},${j}`, i, j, far: far(x, z, i, j) });
        squares.sort((a, b) => a.far - b.far);
        for (const { key } of squares) { const home = known.get(key); if (home) { home.far = Math.hypot(home.x - x, home.z - z); if (home.far < reach) list.push(home); } }
        list = list.sort((a, b) => a.far - b.far).slice(0, n);
      }
      while (budget.left > 0) {
        if (work && known.has(work.key)) work = null; // (another kind asked for it meanwhile)
        if (!work) {
          const next = squares.find((s) => !known.has(s.key));
          if (!next) break;
          work = { key: next.key, steps: find(next.i, next.j) };
        }
        const step = work.steps.next();
        if (step.done) { keep(work.key, step.value); work = null; }
        if (step.done || step.value === REST) break;
        budget.left -= (step.value ?? 1) / quick;
      }
      return list;
    },
  };
}

/**
 * The `n` homes nearest your ship, each in a slot of its own. `follow(dt, ship, budget)` once a frame: `take(i, home)` for one come within `reach`,
 * `leave(i)` for one gone past it; `size[i]`: how much of its size it has. That is nothing where it comes and goes and grows over the next `fade` units, so none is ever seen to appear or to vanish.
 */
export function createSlots(homes, n, { reach, fade }, take, leave) {
  const held = new Array(n).fill(null), size = new Array(n).fill(0), age = new Array(n).fill(0);
  return { held, size, follow(dt, ship, budget) {
    const near = homes.near(ship.x, ship.z, n + 1, reach, budget), far = (home) => Math.hypot(home.x - ship.x, home.z - ship.z), edge = near[n] ? far(near[n]) : reach; // (the next in line takes its place, at no size either)
    for (let i = 0; i < n; i++) if (held[i] && !near.slice(0, n).includes(held[i])) { held[i] = null; size[i] = 0; leave(i); }
    for (let k = 0; k < Math.min(n, near.length); k++) if (!held.includes(near[k])) { const i = held.indexOf(null); held[i] = near[k]; age[i] = 0; take(i, near[k]); }
    for (let i = 0; i < n; i++) if (held[i]) { age[i] += dt; size[i] = Math.max(0, Math.min(1, age[i] * 1.5, (Math.min(reach, edge) - far(held[i])) / fade)); } // (one only just found, as on your arrival, grows with time)
  } };
}
