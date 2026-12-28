// A forest world's wood: where it stands thick, where it opens into clearings, and every tree of it. Trees are only looked at: your ship,
// shots and sight go through them, so the sim knows nothing of one. Plain data, by the planet's seed and the place alone, so the wood is the
// same however you come to it (render/forest/wood.js draws it).
import { createNoise3D } from '../core/noise.js';
import { createRng, hashSeed } from '../core/rng.js';

/** A tree's kinds: a fir; a broad crown, in groves and by the water; an old bare trunk. */
export const FIR = 0, BROAD = 1, BARE = 2;
/** How wide a kind's crown is at most, each way from its trunk, by its height. */
export const CROWN = Object.freeze([0.27, 0.4, 0.14]);
/** The least and most a kind stands high, in units. */
export const TALL = Object.freeze([[17, 44], [12, 22], [15, 32]]);
/** The tallest there is. */
export const TALLEST_TREE = 44;
/** What a tree's tint says, 0 to 1: up to OLD the dark green of an old stand, paler up to a young one's, and from GOLD on golden. */
export const OLD = 0.2, GOLD = 0.8;
/** The side of the squares it is planted by, and its layers: how many a square tries, the least and most a tree of it is seen from (by its luck). */
export const SQUARE = 64;
export const LAYERS = Object.freeze([Object.freeze({ tries: 7, seen: [1000, 1600] }), Object.freeze({ tries: 14, seen: [540, 1000] })]);

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const STEEP = 0.62;   // the ground's normal y under which no tree holds
const OVER = 1.2;    // a tree stands this far over the water at least
const LINE = [120, 158]; // over the mean ground the wood thins between these heights, and ends
const PROBE = 5;     // the ground's slope is taken over this far

/**
 * The wood over `terrain` by `seed`. `open`: the circles nothing grows in ([{ x, z, r }]); `cut`: a road's cutting (render/convoy.js), or null; `ground(x, z)`: the height of
 * the ground as it is drawn, for a tree to have its foot on (render/planetlife/land.js).
 * - `thick(x, z)`: how thick it stands there by its own shape, 0 (a clearing) to 1, whatever the ground is like;
 * - `glade(x, z, here)`: how thick flowers stand there, 0 to 1: in some of its clearings (`here`: its `thick`, where it is known);
 * - `trees(layer, i, j, side, tries, out)`: those of a square `side` wide of one `layer` of it, put in `out` as [x, y, z, height, kind, turn, tint, luck] each.
 */
export function planWoods(terrain, seed, { open = [], cut = null, ground = terrain.heightAt } = {}) {
  const wide = createNoise3D(createRng(seed).fork('woods')), level = terrain.plan.liquid?.level ?? -Infinity;
  const rings = [...terrain.pads.map((p) => ({ x: p.x, z: p.z, r: p.radius + 0.6 * p.rim })), ...open];
  const thick = (x, z) => smooth(-0.3, -0.02, 0.62 * wide(x / 430, 0.5, z / 430) + 0.34 * wide(x / 135, 7.5, z / 135));
  const road = (x, z, y) => cut !== null && [[0, 0], [11, 0], [-11, 0], [0, 11], [0, -11]].some(([a, b]) => { const h = a || b ? ground(x + a, z + b) : y; return cut(x + a, z + b, h) < h - 0.02; });
  const glade = (x, z, here = thick(x, z)) => { const open = smooth(0.4, 0.05, here); return open && open * smooth(-0.12, 0.16, wide(x / 190, 44.5, z / 190)); };
  const woods = {
    thick, glade,
    /** Nothing stands in `circle` ({ x, z, r }) from now on: for what is planted after. */
    keepOff(circle) { rings.push(circle); },
    trees(layer, i, j, side, tries, out) {
      const r = createRng(hashSeed(seed, 'tree', layer, i, j)), near = rings.filter((c) => Math.abs((i + 0.5) * side - c.x) < side + c.r && Math.abs((j + 0.5) * side - c.z) < side + c.r);
      for (let t = 0; t < tries; t++) {
        const x = (i + r.next()) * side, z = (j + r.next()) * side, luck = r.next(), size = r.next(), sort = r.next(), turn = r.next(), tint = r.next(), last = r.next();
        const here = thick(x, z);
        if (here * 1.08 <= luck) continue;
        const y = ground(x, z);
        if (y < level + OVER || smooth(LINE[1], LINE[0], y - terrain.mean) <= last) continue;
        const dx = ground(x + PROBE, z) - y, dz = ground(x, z + PROBE) - y;
        if (PROBE / Math.hypot(dx, PROBE, dz) < STEEP) continue;
        const grove = wide(x / 260, 31.5, z / 260) + 0.45 * smooth(26, 4, y - level) - 0.5 * smooth(-10, 70, y - terrain.mean); // broad crowns gather, low down and by the water most
        const kind = sort < 0.03 + 0.5 * smooth(0.5, 0.66, wide(x / 150, 57.5, z / 150)) ? BARE : grove > 0.34 + 0.3 * (sort - 0.5) ? BROAD : FIR, [least, most] = TALL[kind];
        const young = smooth(-0.32, 0.36, wide(x / 340, 71.5, z / 340)), golden = wide(x / 210, 90.5, z / 210) > 0.48 + 0.1 * (tint - 0.5); // it stands in stands, each of an age, and here and there one is golden
        const edge = 0.62 + 0.38 * here, grown = 1 - 0.5 * young; // lower where the wood ends, and where it is young
        const h = (least + (most - least) * (0.25 * size + 0.75 * size ** (1 + 1.6 * young))) * edge * grown, wideAs = CROWN[kind] * h;
        if (near.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + wideAs) || road(x, z, y)) continue;
        out.push([x, y, z, h, kind, turn, golden ? GOLD + (1 - GOLD) * tint : (GOLD - 0.05) * Math.min(1, 0.72 * young + 0.28 * tint), last]);
      }
      return out;
    },
    /** The tops of the trees within `far` of (x, z) that a bird can sit on, [x, y, z] each, the nearest first. */
    tops(x, z, far) {
      const out = [], from = (v) => Math.floor((v - far) / SQUARE), to = (v) => Math.floor((v + far) / SQUARE);
      LAYERS.forEach((l, id) => { for (let i = from(x); i <= to(x); i++) for (let j = from(z); j <= to(z); j++) woods.trees(id, i, j, SQUARE, l.tries, out); });
      return out.filter((t) => Math.hypot(t[0] - x, t[2] - z) < far).sort((a, b) => Math.hypot(a[0] - x, a[2] - z) - Math.hypot(b[0] - x, b[2] - z)).map(([tx, y, tz, h]) => [tx, y + h, tz]);
    },
  };
  return woods;
}
