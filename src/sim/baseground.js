// The ground your base stands on, as a fight there has it: the grass on the plateau's top, where the land's own shape
// (gen/baseplan.js BASE_PLAN) has the rock 26 under it. Looked up from a grid, as the ground's noise is too dear to ask for
// at every step of every ship.
import { BASE_PLAN, SPOTS, brink, drivable, topAt } from '../gen/baseplan.js';
import { offGarage } from '../gen/garageplan.js';
import { createTerrain } from '../gen/terrain.js';

const LAID = 840, OUT = 2400, CELL = 6, EPS = 4; // the grid's half side round the tower and the units between the heights kept: laid ahead over the plateau and round its foot, and in a fight kept as they are asked for out to where whoever leaves it turns back

const PATCH = 120; // half the side of the grid laid round each outpost, which lie past LAID
/** The height of the ground over `terrain` (BASE_PLAN's), `floor(x, z)`, made in steps (a generator that yields between them); past `half` it is the land's own, worked out each time, but round the `posts` ({ x, z } each). */
export function* layFloor(terrain, half = LAID, posts = []) {
  const m = (2 * half) / CELL + 1, heights = new Float32Array(m * m).fill(NaN), onTop = (x, z) => Math.hypot(x, z) < brink(Math.atan2(z, x));
  const height = (k) => {
    if (Number.isNaN(heights[k])) { const x = (k % m) * CELL - half, z = Math.floor(k / m) * CELL - half; heights[k] = onTop(x, z) ? topAt(x, z) : terrain.surfaceAt(x, z); }
    return heights[k];
  };
  const from = (half - LAID) / CELL, to = (half + LAID) / CELL;
  for (let j = from; j <= to; j++) {
    for (let i = from; i <= to; i++) height(j * m + i);
    if ((j - from) % 12 === 11) yield;
  }
  const p = (2 * PATCH) / CELL + 1, patches = [];
  for (const o of posts) {
    const on = new Float32Array(p * p);
    for (let k = 0; k < on.length; k++) on[k] = terrain.surfaceAt(o.x - PATCH + (k % p) * CELL, o.z - PATCH + Math.floor(k / p) * CELL);
    patches.push({ x: o.x - PATCH, z: o.z - PATCH, on });
    yield;
  }
  const offIt = (x, z) => {
    for (let n = 0; n < patches.length; n++) {
      const { x: x0, z: z0, on } = patches[n], u = (x - x0) / CELL, v = (z - z0) / CELL, i = Math.floor(u), j = Math.floor(v);
      if (i < 0 || j < 0 || i >= p - 1 || j >= p - 1) continue;
      const s = u - i, t = v - j, k = j * p + i;
      return (on[k] * (1 - s) + on[k + 1] * s) * (1 - t) + (on[k + p] * (1 - s) + on[k + p + 1] * s) * t;
    }
    return terrain.surfaceAt(x, z);
  };
  return function floor(x, z) {
    const u = (x + half) / CELL, v = (z + half) / CELL, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= m - 1 || j >= m - 1) return offIt(x, z);
    const s = u - i, t = v - j, k = j * m + i;
    return (height(k) * (1 - s) + height(k + 1) * s) * (1 - t) + (height(k + m) * (1 - s) + height(k + m + 1) * s) * t;
  };
}

const LANE_HALF = 640, LANE_CELL = 5, LANES = (2 * LANE_HALF) / LANE_CELL + 1; // the grid ways are found on: out past the landing grounds
const LANE_ROOM = 5, BY_GUN = 16; // units a way keeps clear on either side of walls and houses (a rig's own room, see groundcrew.js), and of a spot's middle
const BESIDE = 24, WAY_ENDS = 45; // a way starts within the one of who asks (a gun's spot is shut to a way), and ends within the other of where it was to go
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/**
 * The ways round the base's walls and houses for what drives there: `wayTo(ax, az, bx, bz)`, the corners of the shortest
 * from the open ground by the one to that nearest the other of all that can be driven to from there (see endsOf). The
 * last asked for is kept, by each fight for itself: a rig takes corners off the way it is given (groundcrew.js seekPatient). Returns what makes a fight's `wayTo`.
 * `open(x, z, w)`: whether something `w` across the half may drive there.
 */
function layLanes(open) {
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
    part[i] = open(x, z, LANE_ROOM) && SPOTS.every((s) => Math.hypot(s.x - x, s.z - z) > BY_GUN) ? -1 : 0;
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
    const n = Math.ceil(Math.hypot(bx - ax, bz - az)); // looked at every unit, every third first: whoever drives it is refused one that cuts a corner
    for (let first = 1; first <= 3; first++) for (let i = first; i < n; i += 3) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      if (!open(x, z, LANE_ROOM) || SPOTS.some((s) => Math.hypot(s.x - x, s.z - z) < BY_GUN)) return false;
    }
    return true;
  };
  return () => { let asked = [-1, -1], told = null; return function wayTo(ax, az, bx, bz) {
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
  }; };
}

/** How high the ground `floor` comes in each square of a grid, CROWN.wide a side, that lies CROWN.half round the tower, row by row along +x. */
export const CROWN = Object.freeze({ half: LAID, wide: 10 * CELL, across: (2 * LAID) / (10 * CELL) });
function crownsOf(floor) {
  const { half, wide, across } = CROWN, crowns = new Float32Array(across * across);
  for (let k = 0; k < crowns.length; k++) {
    const x = (k % across) * wide - half, z = Math.floor(k / across) * wide - half;
    let most = -Infinity;
    for (let i = 0; i <= wide; i += CELL) for (let j = 0; j <= wide; j += CELL) most = Math.max(most, floor(x + i, z + j)); // (between those it is laid straight)
    crowns[k] = most;
  }
  return crowns;
}

const byGarage = (x, z, w) => offGarage(x, z) >= w && drivable(x, z, w);
let _kept = null, _byGarage = null; // the ground and its ways once laid: every fight's are the same, whatever stands on it
function layBase() {
  const land = createTerrain(BASE_PLAN), laying = layFloor(land, OUT);
  let laid = laying.next();
  while (!laid.done) laid = laying.next();
  return { land, floor: laid.value, crowns: crownsOf(laid.value), ways: layLanes(drivable) };
}

/** The base's surface for a sim, `garage` whether it has one: createTerrain's, with its grass for its ground, and `open(x, z, w)`, whether something `w` across the half may drive there, and `wayTo` (see layLanes). */
export function createBaseTerrain(garage = false) {
  _kept ??= layBase();
  if (garage) _byGarage ??= layLanes(byGarage);
  const { land, floor, crowns } = _kept, ways = garage ? _byGarage : _kept.ways;
  return { // (a new one each time: a fight's stands are put on it, see basestands.js)
    ...land, crowns, open: garage ? byGarage : drivable, wayTo: ways(), heightAt: floor, surfaceAt: floor, liquidAt: (x, z) => (Math.abs(x) < LAID && Math.abs(z) < LAID ? null : land.liquidAt(x, z)),
    normalAt: (x, z, out) => out.set(floor(x - EPS, z) - floor(x + EPS, z), 2 * EPS, floor(x, z - EPS) - floor(x, z + EPS)).normalize(),
  };
}
