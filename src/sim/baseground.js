// The ground your base stands on, as a fight there has it: the grass on the plateau's top, where the land's own shape
// (gen/baseplan.js BASE_PLAN) has the rock 26 under it. Looked up from a grid, as the ground's noise is too dear to ask for
// at every step of every ship.
import { BASE_PLAN, SPOTS, brink, drivable, topAt } from '../gen/baseplan.js';
import { createTerrain } from '../gen/terrain.js';

const HALF = 840, CELL = 6; // the grid's half side round the tower, as far out as most who attack it fly, and the units between the heights kept
const M = (2 * HALF) / CELL + 1, EPS = 4;

/** The height of the ground over `terrain` (BASE_PLAN's), `floor(x, z)`, made in steps (a generator that yields between them). */
export function* layFloor(terrain) {
  const heights = new Float32Array(M * M), onTop = (x, z) => Math.hypot(x, z) < brink(Math.atan2(z, x));
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < M; i++) { const x = i * CELL - HALF, z = j * CELL - HALF; heights[j * M + i] = onTop(x, z) ? topAt(x, z) : terrain.surfaceAt(x, z); }
    if (j % 12 === 11) yield;
  }
  return function floor(x, z) {
    const u = (x + HALF) / CELL, v = (z + HALF) / CELL, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= M - 1 || j >= M - 1) return terrain.surfaceAt(x, z);
    const s = u - i, t = v - j, k = j * M + i;
    return (heights[k] * (1 - s) + heights[k + 1] * s) * (1 - t) + (heights[k + M] * (1 - s) + heights[k + M + 1] * s) * t;
  };
}

const LANE_HALF = 640, LANE_CELL = 5, LANES = (2 * LANE_HALF) / LANE_CELL + 1; // the grid ways are found on: out past the landing grounds
const LANE_ROOM = 5, BY_GUN = 16; // units a way keeps clear on either side of walls and houses (a rig's own room, see groundcrew.js), and of a spot's middle
const BESIDE = 24, WAY_ENDS = 45; // a way starts within the one of who asks (a gun's spot is shut to a way), and ends within the other of where it was to go
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/**
 * The ways round the base's walls and houses for what drives there: `wayTo(ax, az, bx, bz)`, the corners of the shortest
 * from the open ground by the one to that nearest the other of all that can be driven to from there (see endsOf). The
 * last asked for is kept.
 */
function layLanes() {
  const part = new Int32Array(LANES * LANES), from = new Int32Array(LANES * LANES), queue = new Int32Array(LANES * LANES);
  const at = (i) => [(i % LANES) * LANE_CELL - LANE_HALF, Math.floor(i / LANES) * LANE_CELL - LANE_HALF];
  /** Goes out from `start` over what is open, each square met told `seen(square, the one before)`, till that is true. */
  const spread = (start, fresh, seen) => {
    queue[0] = start;
    for (let head = 0, tail = 1; head < tail; head++) {
      const i = queue[head], x = i % LANES, z = Math.floor(i / LANES);
      for (const [dx, dz] of NEXT) {
        const u = x + dx, v = z + dz, k = v * LANES + u;
        if (u < 0 || v < 0 || u >= LANES || v >= LANES || !fresh(k)) continue;
        if (seen(k, i)) return;
        queue[tail++] = k;
      }
    }
  };
  // Each open square's `part`: 1 up, one number for all that can be driven to from it; 0 where nothing may drive.
  for (let i = 0; i < part.length; i++) {
    const [x, z] = at(i);
    part[i] = drivable(x, z, LANE_ROOM) && SPOTS.every((s) => Math.hypot(s.x - x, s.z - z) > BY_GUN) ? -1 : 0;
  }
  for (let i = 0, parts = 0; i < part.length; i++) {
    if (part[i] !== -1) continue;
    part[i] = ++parts;
    spread(i, (k) => part[k] === -1, (k) => { part[k] = parts; });
  }
  const gap = (i, x, z) => Math.hypot((i % LANES) * LANE_CELL - LANE_HALF - x, Math.floor(i / LANES) * LANE_CELL - LANE_HALF - z);
  /** Tells `each` of every square that may be within `by` of (x, z), and how far off it is. */
  const round = (x, z, by, each) => {
    const span = (v) => [Math.max(0, Math.ceil((v - by + LANE_HALF) / LANE_CELL)), Math.min(LANES - 1, Math.floor((v + by + LANE_HALF) / LANE_CELL))], [i0, i1] = span(x), [j0, j1] = span(z);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) each(j * LANES + i, gap(j * LANES + i, x, z));
  };
  /** The two ends of a way: of the parts open beside (ax, az), the one that comes nearest (bx, bz), at its square nearest each; null when none comes within WAY_ENDS. */
  function endsOf(ax, az, bx, bz) {
    const here = new Map(); // by part: its square nearest (ax, az)
    round(ax, az, BESIDE, (i, d) => { if (part[i] && d < BESIDE && !(gap(here.get(part[i]), ax, az) <= d)) here.set(part[i], i); });
    let end = -1, least = WAY_ENDS;
    round(bx, bz, WAY_ENDS, (i, d) => { if (d < least && here.has(part[i])) [end, least] = [i, d]; });
    return end < 0 ? null : [here.get(part[end]), end];
  }
  const straight = ([ax, az], [bx, bz]) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3);
    for (let i = 1; i < n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      if (!drivable(x, z, LANE_ROOM) || SPOTS.some((s) => Math.hypot(s.x - x, s.z - z) < BY_GUN)) return false;
    }
    return true;
  };
  let asked = [-1, -1], told = null;
  return function wayTo(ax, az, bx, bz) {
    const ends = endsOf(ax, az, bx, bz);
    if (!ends) return null;
    const [start, end] = ends;
    if (start === asked[0] && end === asked[1]) return told;
    from.fill(-1);
    from[start] = start;
    if (start !== end) spread(start, (k) => part[k] > 0 && from[k] < 0, (k, i) => { from[k] = i; return k === end; });
    const all = [at(end)];
    for (let i = end; i !== start;) all.push(at(i = from[i]));
    all.reverse();
    const corners = [all[0]];
    for (let i = 0; i < all.length - 1;) { // on to the furthest it can see
      let k = all.length - 1;
      while (k > i + 1 && !straight(all[i], all[k])) k--;
      corners.push(all[i = k]);
    }
    asked = ends;
    return told = corners.map(([x, z]) => Object.freeze({ x, z }));
  };
}

/** The base's surface for a sim: createTerrain's, with its grass for its ground, and `open(x, z, w)`, whether something `w` across the half may drive there, and `wayTo` (see layLanes). */
export function createBaseTerrain() {
  const land = createTerrain(BASE_PLAN), laying = layFloor(land);
  let laid = laying.next();
  while (!laid.done) laid = laying.next();
  const floor = laid.value;
  return {
    ...land, open: drivable, wayTo: layLanes(), heightAt: floor, surfaceAt: floor, liquidAt: (x, z) => (Math.abs(x) < HALF && Math.abs(z) < HALF ? null : land.liquidAt(x, z)),
    normalAt: (x, z, out) => out.set(floor(x - EPS, z) - floor(x + EPS, z), 2 * EPS, floor(x, z - EPS) - floor(x, z + EPS)).normalize(),
  };
}
