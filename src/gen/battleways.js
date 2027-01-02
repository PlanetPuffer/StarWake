// How one vehicle finds its way over the ground two armies fight on (battlefield.js): from end to end of the strip, near where its squad wishes
// to go, round pits, wire, hulks, posts and what is too steep, and over a trench only where that is broken. Nothing here is a lane: a way is worked out for
// each as it sets out, and again when others stand in it. `u` is along the strip, `v` across.

/** A way is worked out at places this far apart along the strip, and driven by every second of them. */
export const WAY = 10;
const ACROSS = 8;                // between two places across, and so its steepest turn aside: one of these in one WAY
const WIDE = 5;                  // half a vehicle's width, and a little
const SHUT = 200;                // what a place in something costs, and as much again at its middle: any way round is cheaper
const THROUGH = 1.3 * SHUT;      // a way that goes this deep into something is none
const NO_WAY = 5000;             // …and what each place so deep in it costs besides, so that a way over the wrecks that lie in every gap (they shut a place like the rest, and can be driven over) is always cheaper
const NEAR = 22;                 // so far from where it wishes to be costs one, further off in proportion
const TURNS = 0.8, ASIDE = 0.25; // what turning costs, and going aside at all
const EASY = 0.21, STEEP = 900;  // ground that rises more than this in one costs so much a unit more
const APART = 20, SHARED = 4;      // a way this near to one of its squad's costs up to so much the more: each has its own, or one that stops stands before the next
const DRAWN_TO = 4, IN = 15;     // a scrape so near is worth this much of a way round
const ROOM = Object.freeze({ gun: 13, bunker: 17, mast: 6, trench: 12, belt: 7, hulk: 10 }); // how far each reaches, from its middle or its line (a trench: with its bank, as steep for a small one)
const RIM = 2;                   // …and a pit, past what it slopes to, or a way with its corners cut leads over its edge
const BENDS = 220;               // a wish wanders from one place to the next this far on

/** `(u) => v` through `knots` `[[u, v]]`, eased at each. */
export const through = (knots) => (u) => {
  let i = 1;
  while (i < knots.length - 1 && u > knots[i][0]) i++;
  const [a, b] = [knots[i - 1], knots[i]], t = Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
};

/** The ways over a strip (`strip`, battlefield.js STRIP; `side` where it is wider) whose land is `high(u, v)`, round what is dug and strewn there (planDug's) and its `posts`; `at` its frame. */
export function createWays({ strip, high, side, at, pits, cuts, scrapes, belts, hulks, posts }) {
  const cols = Math.round((strip.to - strip.from) / WAY) + 1, low = -strip.half - (side < 0 ? strip.wide : 0) + WIDE, rows = Math.floor((2 * strip.half + strip.wide - 2 * WIDE) / ACROSS) + 1;
  const uOf = (i) => strip.from + i * WAY, vOf = (j) => low + j * ACROSS;
  let costs = null;
  const over = new Float32Array(cols * rows), sum = new Float32Array(rows * 3), next = new Float32Array(rows * 3), from = new Int8Array(cols * rows * 3);

  /** Whatever reaches `r` from the line (a, b) to (c, d) is shut in `grid`. */
  function shut(grid, a, b, c, d, r) {
    r += WIDE;
    const x = c - a, y = d - b, long = x * x + y * y || 1;
    for (let i = Math.max(0, Math.ceil((Math.min(a, c) - r - strip.from) / WAY)); i < cols && uOf(i) <= Math.max(a, c) + r; i++) {
      for (let j = Math.max(0, Math.ceil((Math.min(b, d) - r - low) / ACROSS)); j < rows && vOf(j) <= Math.max(b, d) + r; j++) {
        const p = uOf(i) - a, q = vOf(j) - b, t = Math.min(1, Math.max(0, (p * x + q * y) / long)), off = Math.hypot(p - t * x, q - t * y);
        if (off < r) grid[i * rows + j] = Math.max(grid[i * rows + j], SHUT * (2 - off / r));
      }
    }
  }
  /** In `grid` the way through `points` (`path`'s) costs the next of its squad more, the nearer to it. */
  function share(grid, points) {
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1], b = points[k], lo = Math.min(a.u, b.u), hi = Math.max(a.u, b.u);
      for (let i = Math.max(0, Math.ceil((lo - strip.from) / WAY)); i < cols && uOf(i) < hi; i++) {
        const v = a.v + ((b.v - a.v) * (uOf(i) - a.u)) / (b.u - a.u);
        for (let j = Math.max(0, Math.ceil((v - APART - low) / ACROSS)); j < rows && vOf(j) < v + APART; j++) grid[i * rows + j] += SHARED * (1 - Math.abs(vOf(j) - v) / APART);
      }
    }
  }
  /** What each place costs to drive over, worked out the first time it is asked for. */
  function ground() {
    if (costs) return costs;
    costs = new Float32Array(cols * rows);
    const h = new Float32Array(cols * rows);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) h[i * rows + j] = high(uOf(i), vOf(j));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const a = Math.max(0, i - 1), b = Math.min(cols - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(rows - 1, j + 1);
      const rise = Math.hypot((h[b * rows + j] - h[a * rows + j]) / ((b - a) * WAY), (h[i * rows + d] - h[i * rows + c]) / ((d - c) * ACROSS));
      costs[i * rows + j] = Math.max(0, rise - EASY) * STEEP;
    }
    for (const { u, v, r } of pits) shut(costs, u, v, u, v, r * 1.2 + RIM);
    for (const { line } of cuts) for (let i = 1; i < line.length; i++) shut(costs, ...line[i - 1], ...line[i], ROOM.trench);
    for (const { u, v, long, turn } of belts) shut(costs, u - long * Math.sin(turn), v - long * Math.cos(turn), u + long * Math.sin(turn), v + long * Math.cos(turn), ROOM.belt);
    for (const { u, v } of hulks) shut(costs, u, v, u, v, ROOM.hulk);
    for (const post of posts) for (const [kind, [u, v]] of Object.entries(post)) shut(costs, u, v, u, v, ROOM[kind]);
    for (const { u, v } of scrapes) for (let i = Math.ceil((u - IN - strip.from) / WAY); uOf(i) <= u + IN; i++) for (let j = Math.ceil((v - IN - low) / ACROSS); vOf(j) <= v + IN; j++) if (costs[i * rows + j] === 0) costs[i * rows + j] = -DRAWN_TO;
    for (let i = 0; i < costs.length; i++) if (costs[i] > THROUGH) costs[i] += NO_WAY;
    return costs;
  }

  /**
   * How far across one is at each WAY from (u0, v0) to the strip's end the way it goes (`way` 1: toward larger u), near `wish(u)`, round what the strip has and `stands` besides, `[{ u, v, r }]`, and aside of the ways of its `mates` (`path`'s): a Float32Array.
   */
  function line(way, u0, v0, wish, stands = null, mates = null) {
    const first = Math.min(cols - 1, Math.max(0, Math.round((u0 - strip.from) / WAY))), n = way > 0 ? cols - first : first + 1, col = (k) => first + way * k;
    let grid = ground();
    if (stands?.length || mates?.length) {
      over.set(grid);
      grid = over;
      for (const { u, v, r } of stands ?? []) shut(over, u, v, u, v, r);
      for (const points of mates ?? []) share(over, points);
    }
    sum.fill(Infinity);
    sum[3 * Math.min(rows - 1, Math.max(0, Math.round((v0 - low) / ACROSS))) + 1] = 0;
    for (let k = 1; k < n; k++) {
      const i = col(k), to = wish(uOf(i));
      for (let j = 0; j < rows; j++) {
        const off = Math.abs(vOf(j) - to) / NEAR, here = grid[i * rows + j] + (off < 1 ? off * off : 2 * off - 1);
        for (let d = 0; d < 3; d++) {
          const j0 = j - (d - 1), s = 3 * j + d;
          let best = Infinity, by = 0;
          if (j0 >= 0 && j0 < rows) for (let e = 0; e < 3; e++) { const c = sum[3 * j0 + e] + TURNS * Math.abs(d - e); if (c < best) { best = c; by = e; } }
          next[s] = best + here + (d === 1 ? 0 : ASIDE);
          from[k * rows * 3 + s] = by;
        }
      }
      sum.set(next);
    }
    let s = 0;
    for (let i = 1; i < sum.length; i++) if (sum[i] < sum[s]) s = i;
    const out = new Float32Array(n);
    for (let k = n - 1; k >= 0; k--) {
      const j = Math.floor(s / 3), d = s % 3;
      out[k] = vOf(j);
      if (k > 0) s = 3 * (j - (d - 1)) + from[k * rows * 3 + s];
    }
    out[0] = v0;
    for (let t = 0; t < 2; t++) for (let k = 1, was = out[0]; k < n - 1; k++) { const now = out[k]; out[k] = (was + 2 * now + out[k + 1]) / 4; was = now; } // (its corners cut)
    return out;
  }

  return {
    line,
    /** `line` as the points one drives by, `[{ x, z, u, v }]`, from (u0, v0) on: null where that leads through something, for one that stands too near it to turn. */
    path(way, u0, v0, wish, stands = null, mates = null) {
      const across = line(way, u0, v0, wish, stands, mates), first = Math.min(cols - 1, Math.max(0, Math.round((u0 - strip.from) / WAY))), points = [{ x: at.x(u0, v0), z: at.z(u0, v0), u: u0, v: v0 }];
      for (let k = 1; k < across.length; k++) if (costs[(first + way * k) * rows + Math.max(0, Math.min(rows - 1, Math.round((across[k] - low) / ACROSS)))] > THROUGH) return null;
      for (let k = 2; k < across.length; k += 2) { const u = uOf(first + way * k); points.push({ x: at.x(u, across[k]), z: at.z(u, across[k]), u, v: across[k] }); }
      return points;
    },
    /** Whether (u, v) is clear of all that lies or is dug there, and level. */
    open(u, v) {
      const i = Math.round((u - strip.from) / WAY), j = Math.round((v - low) / ACROSS);
      return i >= 0 && j >= 0 && i < cols && j < rows && ground()[i * rows + j] <= 0;
    },
    /** A wish that wanders by up to `by` either side of `v`, from end to end. */
    wander(r, v, by = 90) {
      const knots = [];
      for (let u = strip.from; u < strip.to + BENDS; u += BENDS) knots.push([u, Math.max(-strip.half + 20, Math.min(strip.half - 20, v + r.range(-by, by)))]);
      return through(knots);
    },
  };
}
