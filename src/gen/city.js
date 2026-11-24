// The city's ground: its buildings, from the seed per block so the sim and the view always agree. Avenues run along
// every multiple of CITY_BLOCK in x and in z; between them each block's lot holds round towers stepped back in tiers,
// long slabs, or a civic dome with towers at its corners, or stands open as a plaza. The city is built up at its
// heart and thins out to open ground toward the arena's edge. Buildings are solid and never break: each is a few
// spheres the sim puts in its obstacle grid, as a formation's pieces are (see formations.js spheresOf), and round so
// the spheres fit what is drawn.
import { createRng } from '../core/rng.js';
import { feetOf, reachOf, spheresOf } from './formations.js';

export const CITY_BLOCK = 160; // a block's side, avenue to avenue…
export const AVENUE = 40;      // …and an avenue's width, centred on the block's edge
const LOT = CITY_BLOCK / 2 - AVENUE / 2; // a lot reaches this far from its block's centre each way
export const CHUNK_BLOCKS = 2; // a prop chunk (props.js PROP_CHUNK) is this many blocks a side
const HEART = 1300;     // blocks this far out (on the larger axis) are built up in full…
const OUTSKIRTS = 2100; // …thinning to none by here
const TALLEST = 1800;   // towers are tallest at the centre, lowest this far out
const RELIEF = 25;      // a building is not raised where the ground under it varies more than this…
const SINK = 1;         // …and its base sits this far under the lowest ground under it
const RING = 16;        // points on each ring round a foot checked for the ground under it
// A block's use: [name, odds].
const USES = [['plaza', 0.18], ['towers', 0.42], ['slabs', 0.22], ['civic', 0.18]];
const QUADRANT = LOT / 2; // a lot's quarters are this far from its centre, as far across

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A tower of `tiers` ([[radius, height]…], each narrower than the one under it) at (x, z). */
const tower = (x, z, tiers) => ({
  kind: 'tower', shape: 'tower', x, z, size: tiers[0][0], height: tiers.reduce((h, [, th]) => h + th, 0), tiers, yaw: 0,
});

/**
 * Tiers for a tower `r0` round and `tall` high: up to 4, each 0.6–0.85 as wide as the one under it and 0.45–0.8 as
 * tall, and none shorter than it is wide (its spheres would rise past its top): a tower too short for its tiers has
 * fewer, down to one as wide as it is tall at most.
 */
function tiers(r, r0, tall) {
  const want = r.int(2, 4), shares = [1], radii = [r0];
  for (let k = 1; k < want; k++) {
    shares.push(shares[k - 1] * r.range(0.45, 0.8));
    radii.push(radii[k - 1] * r.range(0.6, 0.85));
  }
  for (let n = want; n > 1; n--) {
    const sum = shares.slice(0, n).reduce((a, b) => a + b, 0);
    const out = radii.slice(0, n).map((radius, k) => [radius, (tall * shares[k]) / sum]);
    if (out.every(([radius, th]) => th >= radius)) return out;
  }
  return [[Math.min(r0, tall), tall]];
}

/**
 * The buildings a block (bx, bz) proposes, before the ground and the clearings have their say: its use drawn from
 * USES, each building kept with the block's density, towers taller toward the centre.
 */
function propose(r, bx, bz) {
  const cx = (bx + 0.5) * CITY_BLOCK, cz = (bz + 0.5) * CITY_BLOCK;
  const density = 1 - smooth(HEART, OUTSKIRTS, Math.max(Math.abs(cx), Math.abs(cz)));
  const lift = 0.35 + 0.65 * (1 - smooth(0, TALLEST, Math.hypot(cx, cz)));
  let roll = r.next(), use = USES[USES.length - 1][0];
  for (const [name, odds] of USES) { if (roll < odds) { use = name; break; } roll -= odds; }
  const out = [];
  if (use === 'towers') {
    if (r.chance(0.3)) { // one great tower filling the lot
      const r0 = r.range(30, 45), slack = LOT - r0;
      out.push(tower(cx + r.range(-slack, slack), cz + r.range(-slack, slack), tiers(r, r0, r.range(100, 260) * lift)));
    } else {
      const quads = [[-1, -1], [1, -1], [1, 1], [-1, 1]].filter(() => r.chance(0.75));
      for (const [sx, sz] of quads) {
        const r0 = r.range(14, 26), slack = QUADRANT - r0;
        out.push(tower(cx + sx * QUADRANT + r.range(-slack, slack), cz + sz * QUADRANT + r.range(-slack, slack), tiers(r, r0, r.range(60, 220) * lift)));
      }
    }
  } else if (use === 'slabs') {
    const yaw = r.chance(0.5) ? 0 : Math.PI / 2, two = r.chance(0.5);
    for (const side of two ? [-1, 1] : [0]) {
      const depth = r.range(20, two ? 26 : 30), size = r.range(35, LOT - 2), off = side * (LOT - depth / 2 - r.range(0, 6));
      out.push({
        kind: 'slab block', shape: 'block', x: cx - Math.sin(yaw) * off, z: cz + Math.cos(yaw) * off,
        size, depth, height: r.range(30, 80), yaw,
      });
    }
  } else if (use === 'civic') {
    const size = r.range(28, 45);
    out.push({ kind: 'civic dome', shape: 'dome', x: cx, z: cz, size, height: 0.55 * size, yaw: 0 });
    for (const [sx, sz] of [[-1, -1], [1, 1]].filter(() => r.chance(0.6))) {
      const r0 = r.range(10, 14), at = LOT - r0;
      out.push(tower(cx + sx * at, cz + sz * at, tiers(r, r0, r.range(40, 80))));
    }
  }
  return out.filter(() => r.chance(density));
}

/**
 * The city of `terrain` for `seed`, kept out of `clearings` ([{ x, z, r }]): `chunk(i, j)` gives the buildings of
 * chunk (i, j) (its 2 × 2 blocks), the same every time; `big(i, j)` the same, every building being solid.
 */
export function createCity(terrain, seed, clearings) {
  const chunks = new Map();
  const cleared = (x, z, reach) => clearings.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + reach);

  /** The lowest and highest ground under a building's feet: their centres and two rings round each. */
  function relief(p) {
    let low = Infinity, high = -Infinity;
    for (const [x, z, radius] of feetOf(p)) {
      for (const ring of [0, 0.5, 1]) {
        for (let k = 0; k < (ring ? RING : 1); k++) {
          const a = (k / RING) * Math.PI * 2, h = terrain.heightAt(x + Math.cos(a) * radius * ring, z + Math.sin(a) * radius * ring);
          low = Math.min(low, h);
          high = Math.max(high, h);
        }
      }
    }
    return [low, high];
  }

  /** Block (bx, bz)'s buildings, each standing on the ground with its spheres. */
  function block(bx, bz) {
    const out = [];
    for (const p of propose(createRng(seed).fork(`block ${bx} ${bz}`), bx, bz)) {
      if (cleared(p.x, p.z, reachOf(p))) continue;
      const [low, high] = relief(p);
      if (high - low > RELIEF) continue;
      const placed = { ...p, big: true, y: low - SINK };
      placed.spheres = spheresOf(placed);
      out.push(placed);
    }
    return out;
  }

  const chunk = (i, j) => {
    const key = `${i},${j}`;
    if (!chunks.has(key)) {
      const out = [];
      for (let a = 0; a < CHUNK_BLOCKS; a++) for (let b = 0; b < CHUNK_BLOCKS; b++) out.push(...block(i * CHUNK_BLOCKS + a, j * CHUNK_BLOCKS + b));
      chunks.set(key, out);
    }
    return chunks.get(key);
  };
  return { chunk, big: chunk };
}
