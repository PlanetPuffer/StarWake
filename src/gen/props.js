// Props: the things standing on a surface, scattered per chunk from the seed so the sim and the view always agree.
// Small ones (under 8 units) are only to look at and to read speed by; big ones (30–150 units) are solid, each a few
// spheres the sim puts in its obstacle grid. Density comes from a noise field, so props gather in fields and leave
// open ground between.
import { createRng } from '../core/rng.js';
import { createNoise3D } from '../core/noise.js';

/** The side of the square chunks props are scattered in (the surface's drawn chunks are the same). */
export const PROP_CHUNK = 320;

const SMALL_TRIES = 60;      // tries per chunk for small props…
const BIG_TRIES = 6;         // …and for big ones; the density field keeps some share of each
const DENSITY_SCALE = 450;   // the density field's feature size, in units
const SINK = 0.15;           // a prop's base sinks this share of its size under the lowest ground round it
const RING = 16;             // points on each ring round a foot checked for its lowest and highest ground…
const RINGS = [0.35, 0.7, 1.1]; // …at these shares of its radius (out past it, where the drawn shape's jitter reaches),
                             // so a crevasse under it is not missed
const ARCH_LEG = 0.125;      // an arch's legs are this share of its span in radius
const RELIEF = 3;            // a base whose ground rises or falls more than this many times its size is a cliff edge
const WET_BIG_DEPTH = 4;     // a big prop standing in water needs at least this much of it, and at most this share
const WET_BIG_SUNK = 0.5;    // of its height under the surface (one deeper would stand unseen under the water)…
const WET_SMALL_DEPTH = 5;   // …and a small one (a reef head) at most this much
const TAPER = 0.6;           // a column's top sphere is this share of its base's radius
const SPACING = 1.2;         // spheres in a stack are at most this many times the smaller radius apart
const EPS = 2;               // the slope's finite difference

const kind = (name, shape, size, { height = null, minUp = 0.85, wet = false } = {}) => ({ name, shape, size, height, minUp, wet });

/**
 * Per biome, the small and big kinds of prop: shape, base radius range (`size`; an arch's is its span), height range
 * (a small prop's height follows its size), the least normal `y` it stands on, and whether it stands in water.
 */
export const PROP_KINDS = Object.freeze({
  rocky: {
    small: [kind('boulder', 'lump', [1.5, 3.5]), kind('scree', 'lump', [0.8, 1.6])],
    big: [kind('spire', 'column', [8, 14], { height: [50, 120], minUp: 0.6 }), kind('slab', 'column', [12, 18], { height: [30, 50], minUp: 0.75 })],
  },
  ice: {
    small: [kind('shard', 'cone', [0.8, 2.5])],
    big: [kind('pillar', 'column', [6, 10], { height: [40, 90], minUp: 0.75 }), kind('blade', 'column', [5, 8], { height: [60, 130], minUp: 0.6 })],
  },
  desert: {
    small: [kind('shrub', 'shrub', [1, 2.5]), kind('stone', 'lump', [1, 2.5])],
    big: [kind('arch', 'arch', [25, 45], { height: [40, 80] }), kind('growth', 'column', [4, 6], { height: [30, 60], minUp: 0.75 })],
  },
  lava: {
    small: [kind('spike', 'cone', [0.8, 2.5]), kind('vent', 'cone', [2, 3.5])],
    big: [kind('tower', 'column', [7, 12], { height: [50, 130], minUp: 0.6 }), kind('basalt', 'column', [10, 16], { height: [30, 55], minUp: 0.75 })],
  },
  ocean: {
    small: [kind('reef head', 'lump', [1.5, 3.5], { wet: true }), kind('scrub', 'shrub', [1, 2.2]), kind('rock', 'lump', [1, 2.5])],
    big: [kind('sea stack', 'column', [12, 20], { height: [40, 100], wet: true })],
  },
});

/** A small prop's height for its shape and size: lumps are squat, cones and shrubs taller, all under 8. */
const SMALL_HEIGHT = { lump: 1.1, cone: 2.4, shrub: 2.2 };

/** The chunks [i, j] covering the arena square `half` each way, and one ring of chunks round it. */
export function fieldChunks(half) {
  const lo = Math.floor(-half / PROP_CHUNK) - 1, hi = Math.floor(half / PROP_CHUNK) + 2; // hi is past the last
  const out = [];
  for (let i = lo; i < hi; i++) for (let j = lo; j < hi; j++) out.push([i, j]);
  return out;
}

/** A stack of spheres up from (x, y, z) to `height`, tapering from `radius` to TAPER × it. */
function column(x, y, z, radius, height) {
  const spheres = [];
  let h = 0;
  while (h <= height) {
    const r = radius * (1 - (1 - TAPER) * Math.min(1, h / height));
    spheres.push({ pos: [x, y + h, z], radius: r });
    if (h === height) break;
    h = Math.min(height, h + r * SPACING);
  }
  return spheres;
}

/** An arch's spheres: two legs at ±span/2 along `yaw`, joined by a half circle peaking at `height`. */
function arch(x, y, z, span, height, yaw) {
  const r = span * ARCH_LEG, half = span / 2, legTop = height - half;
  const dx = Math.cos(yaw), dz = Math.sin(yaw);
  const spheres = [...column(x - dx * half, y, z - dz * half, r, legTop), ...column(x + dx * half, y, z + dz * half, r, legTop)]
    .map((s) => ({ pos: s.pos, radius: r }));
  const steps = Math.max(2, Math.ceil((Math.PI * half) / (r * SPACING)));
  for (let k = 1; k < steps; k++) {
    const a = Math.PI * (k / steps);
    spheres.push({ pos: [x - dx * half * Math.cos(a), y + legTop + half * Math.sin(a), z - dz * half * Math.cos(a)], radius: r });
  }
  return spheres;
}

/**
 * The props of `terrain` for `seed`, kept out of `clearings` ([{ x, z, r }]): `chunk(i, j)` gives chunk (i, j)'s,
 * which covers [i, i + 1) × [j, j + 1) chunk sides, the same every time; `big(i, j)` its big ones alone, without
 * scattering the small (what the sim needs).
 */
export function createProps(terrain, seed, clearings) {
  const kinds = PROP_KINDS[terrain.plan.biome];
  const density = createNoise3D(createRng(seed).fork('props'));
  const full = new Map(), bigs = new Map(); // by chunk key: its whole scatter, and its big props alone
  const level = terrain.plan.liquid?.level ?? -Infinity;

  /** The ground's normal y at (x, z) (the ground's, under any liquid). */
  const up = (x, z) => {
    const dx = terrain.heightAt(x + EPS, z) - terrain.heightAt(x - EPS, z), dz = terrain.heightAt(x, z + EPS) - terrain.heightAt(x, z - EPS);
    return (2 * EPS) / Math.hypot(dx, 2 * EPS, dz);
  };
  /** The lowest and highest ground under `feet` ([[x, z, r]]), each sampled at its centre and on RINGS rings: [low, high]. */
  const relief = (feet) => {
    let low = Infinity, high = -Infinity;
    for (const [x, z, r] of feet) {
      const h0 = terrain.heightAt(x, z);
      low = Math.min(low, h0);
      high = Math.max(high, h0);
      for (const ring of RINGS) {
        for (let k = 0; k < RING; k++) {
          const a = (k / RING) * Math.PI * 2, h = terrain.heightAt(x + Math.cos(a) * r * ring, z + Math.sin(a) * r * ring);
          low = Math.min(low, h);
          high = Math.max(high, h);
        }
      }
    }
    return [low, high];
  };
  /** Where a prop of `shape` stands on the ground: [[x, z, r]], one foot, or one under each leg of an arch. */
  const feetOf = (shape, x, z, s, yaw) => {
    if (shape !== 'arch') return [[x, z, s]];
    const half = s / 2, dx = Math.cos(yaw) * half, dz = Math.sin(yaw) * half;
    return [[x - dx, z - dz, s * ARCH_LEG], [x + dx, z + dz, s * ARCH_LEG]];
  };
  const cleared = (x, z, reach) => clearings.some((c) => Math.hypot(x - c.x, z - c.z) <= c.r + reach);
  /** Whether the ground at (x, z) suits `k`: dry for a dry kind, water of the right depth for a wet one. */
  const footing = (k, big, x, z) => {
    const depth = level - terrain.heightAt(x, z);
    if (!k.wet) return depth <= 0;
    return big ? depth >= WET_BIG_DEPTH : depth > 0 && depth <= WET_SMALL_DEPTH;
  };

  /** Chunk (i, j)'s props: its big ones, then (with `small`) its small ones, which draw on after the big ones'. */
  function scatter(i, j, small) {
    const r = createRng(seed).fork(`props ${i} ${j}`);
    const x0 = i * PROP_CHUNK, z0 = j * PROP_CHUNK;
    const out = [];
    for (const big of small ? [true, false] : [true]) {
      for (let t = 0; t < (big ? BIG_TRIES : SMALL_TRIES); t++) {
        const k = r.pick(big ? kinds.big : kinds.small);
        const x = x0 + r.next() * PROP_CHUNK, z = z0 + r.next() * PROP_CHUNK;
        const keep = r.next(), s = r.range(...k.size), hgt = k.height ? r.range(...k.height) : 0, yaw = r.range(0, Math.PI * 2);
        if (keep > density(x / DENSITY_SCALE, 0.5, z / DENSITY_SCALE) * 0.5 + 0.5) continue;
        if (!footing(k, big, x, z) || (!k.wet && up(x, z) < k.minUp)) continue;
        const size = k.shape === 'arch' ? s / 2 : s;
        const feet = feetOf(k.shape, x, z, s, yaw);
        if (cleared(x, z, k.shape === 'arch' ? size + s * ARCH_LEG : size)) continue;
        if (big && out.some((p) => p.big && Math.hypot(p.x - x, p.z - z) < p.size + size)) continue;
        const [low, high] = relief(feet);
        if (high - low > RELIEF * size) continue;
        const y = low - SINK * size;
        if (big && k.wet && level - y > WET_BIG_SUNK * hgt) continue;
        const height = big ? hgt : Math.min(7.5, s * SMALL_HEIGHT[k.shape]);
        const spheres = !big ? [] : k.shape === 'arch' ? arch(x, y, z, s, hgt, yaw) : column(x, y, z, s, hgt);
        out.push({ kind: k.name, shape: k.shape, big, x, y, z, size, height, yaw, spheres });
      }
    }
    return out;
  }

  return {
    chunk(i, j) {
      const key = `${i},${j}`;
      if (!full.has(key)) full.set(key, scatter(i, j, true));
      return full.get(key);
    },
    big(i, j) {
      const key = `${i},${j}`;
      if (!bigs.has(key)) bigs.set(key, full.has(key) ? full.get(key).filter((p) => p.big) : scatter(i, j, false));
      return bigs.get(key);
    },
  };
}
