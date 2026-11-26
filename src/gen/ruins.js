// Ruins: the overlay that stands a cluster of broken walls, colonnades and one toppled tower on a surface, as cover
// that never breaks. Planned from the overlay's own layout seed on the ground levelled round the sites, after the
// landmark, so the sites and the landmark stand as they would without it; the ruins keep clear of both and of the
// start. Each group of pieces stands on a small pad of its own (levelled by createTerrain with the sites' pads), and
// each piece is a formation's shape (a column or a slab, see formations.js) the sim meets as its spheres and the view
// draws as props (render/props.js). An ocean's ruins stand in its shallows, half drowned.
import { createRng } from '../core/rng.js';
import { reachOf, spheresOf } from './formations.js';
import { RUINS, START_CLEAR } from './overlays.js';
import { PAD_RADIUS, PAD_RIM } from './sites.js';
import { SURFACE } from './terrain.js';

/** The kinds of ruin piece. */
export const RUIN_KINDS = Object.freeze(['ruin wall', 'ruin column', 'tower stump', 'tower block']);
export const SITE_GAP = PAD_RADIUS + PAD_RIM + 55; // a ruin's pad keeps this from every site's centre, as the landmark does,
export const LANDMARK_GAP = 40;  // this past the landmark's reach,
const START_GAP = START_CLEAR;   // and this from the start, as every overlay does
const RING = [600, 1500];        // the cluster's centre stands this far from the start…
const EDGE = SURFACE.half - 100; // …and the whole cluster inside this
const CENTRES = 400;             // cluster centres drawn, at most…
const LAYOUTS = 24;              // …this many of those that suit laid out, the first that holds enough pieces kept
const GROUP_TRIES = 10;          // spots tried for each group of pieces
const GROUP_GAP = 8;             // two groups' pads keep this between their rims
const PAD_MARGIN = 2;            // a group's pad reaches this past its pieces…
const RIM = 16;                  // …and blends back to the ground over this:
const RELIEF = 12;               // on dry ground, the middle of the ground under it and its rim, which varies by at most this.
// An ocean's shores are too steep for that (most fall over half a unit a unit), so its pads are drowned plazas: each
// levelled this share of its group's lowest piece under the sea, over shallows whose ground lies within SEA_RELIEF
// of that, blending back over SEA_RIM.
const DROWNED = 0.35;
const SEA_RELIEF = 45;
const SEA_RIM = 25;
const SHORE = 15;                // an ocean's cluster is centred where the sea is at most this deep
const inShallows = (h, sea) => h < sea && h > sea - SHORE;
const SINK = 0.6;                // a piece's base stands this under its pad
const LEVEL_RINGS = [[0, 1], [0.5, 8], [1, 12]]; // a pad's ground is judged on these: [share of its reach, points]

const column = (kind, x, z, size, height, { sides, taper, broken = true, tilt = [0, 0] }) =>
  ({ kind, shape: 'column', x, z, size, height, yaw: 0, taper, tilt, sides, broken, wet: false, minUp: 0 });
const slab = (kind, x, z, size, depth, height, yaw, tilt = [0, 0]) => ({ kind, shape: 'slab', x, z, size, depth, height, yaw, tilt, wet: false, minUp: 0 });

/**
 * The groups a cluster is built of, each `(r, yaw)` laid out in its own frame round its middle: pieces `[{ ...piece,
 * u, v }]`, `u` along `yaw` and `v` across it.
 */
const GROUPS = {
  /** A wall in two to four broken runs stepping down, a breach between some, and sometimes a corner. */
  wall(r, yaw, most) {
    const depth = r.range(2.4, 3.4), lean = r.range(-0.04, 0.04), out = [];
    let u = 0, h = r.range(9, 15);
    const runs = Math.min(most, r.int(2, 4));
    for (let k = 0; k < runs; k++) {
      const half = r.range(4, 7);
      out.push({ ...slab('ruin wall', 0, 0, half, depth, h, yaw, across(yaw, lean)), u: u + half, v: 0 });
      u += 2 * half + (r.chance(0.4) ? r.range(2, 5) : 0);
      h = Math.max(6, h * r.range(0.55, 0.95));
    }
    if (out.length < most && r.chance(0.4)) { // a corner: a run at right angles from the wall's far end
      const half = r.range(4, 7), end = out.at(-1);
      out.push({ ...slab('ruin wall', 0, 0, half, depth, Math.max(6, h), yaw + Math.PI / 2), u: end.u + end.size - depth / 2, v: half - depth / 2 });
    }
    return out;
  },
  /** A colonnade: three to six broken columns in a row. */
  colonnade(r, yaw, most) {
    const n = Math.min(most, r.int(3, 6)), gap = r.range(9, 12), size = r.range(1.6, 2.3), out = [];
    for (let k = 0; k < n; k++) {
      const height = r.chance(0.25) ? r.range(5, 8) : r.range(10, 20);
      out.push({ ...column('ruin column', 0, 0, size * r.range(0.95, 1.05), height, { sides: 10, taper: 0.9, tilt: [r.range(-0.02, 0.02), r.range(-0.02, 0.02)] }), u: k * gap, v: 0 });
    }
    return out;
  },
  /** A toppled tower: its broken stump, and two or three blocks of it lying in a line where it fell. */
  tower(r, yaw) {
    const size = r.range(5, 7), out = [column('tower stump', 0, 0, size, r.range(12, 20), { sides: 8, taper: 0.95 })].map((p) => ({ ...p, u: 0, v: 0 }));
    const depth = 2 * size * 0.85, height = depth * 0.8;
    let u = size + r.range(2, 5);
    for (let k = 0, n = r.int(2, 3); k < n; k++) {
      const half = depth / 2 + r.range(1, 4); // longer than it is thick, so its reach is its length
      out.push({ ...slab('tower block', 0, 0, half, depth, height, yaw + r.range(-0.2, 0.2)), u: u + half, v: r.range(-2, 2) });
      u += 2 * half + r.range(1.5, 4);
    }
    return out;
  },
};
/** A lean of `t` across a piece turned `yaw`. */
const across = (yaw, t) => [-Math.sin(yaw) * t, Math.cos(yaw) * t];

/** `pieces` (in a group's frame) moved so their middle is its origin, and how far they reach from it. */
function centred(pieces) {
  const us = pieces.flatMap((p) => [p.u - reachOf(p), p.u + reachOf(p)]), vs = pieces.flatMap((p) => [p.v - reachOf(p), p.v + reachOf(p)]);
  const mu = (Math.min(...us) + Math.max(...us)) / 2, mv = (Math.min(...vs) + Math.max(...vs)) / 2;
  const moved = pieces.map((p) => ({ ...p, u: p.u - mu, v: p.v - mv }));
  const lean = (p) => Math.hypot(...p.tilt) * p.height; // a leaning piece's top reaches past its base
  return { pieces: moved, reach: Math.max(...moved.map((p) => Math.hypot(p.u, p.v) + reachOf(p) + lean(p))) };
}

/**
 * The ruins of a surface (`terrain`, levelled round its `sites`) for its ruins `overlay` (see planOverlay), `start`
 * its start ({ x, z }), `landmark` its landmark or null, `clear` more circles to keep out of ([{ x, z, r }]):
 * `{ x, z, radius, pieces, pads }`, `pads` ({ x, z, radius, rim, level }) for createTerrain, one under each group of
 * `pieces` (each a column or slab with its `y` and `spheres`, as formations.js makes them). Of the centres tried in the
 * ring round the start whose whole cluster keeps clear, the first whose ground holds at least RUINS' least pieces;
 * null when none does, and the surface has no ruins.
 */
export function planRuins(terrain, overlay, { start, sites, landmark, clear = [] }) {
  const r = createRng(overlay.layout), { radius } = overlay;
  const sea = terrain.plan.biome === 'ocean' ? terrain.plan.liquid.level : null;
  let best = null;
  for (let c = 0, laid = 0; c < CENTRES && laid < LAYOUTS; c++) {
    const a = r.range(0, Math.PI * 2), d = r.range(...RING), x = start.x + Math.cos(a) * d, z = start.z + Math.sin(a) * d;
    if (Math.max(Math.abs(x), Math.abs(z)) + radius > EDGE || !clearOf({ x, z, r: radius }, start, sites, landmark, clear)) continue;
    if (sea === null ? terrain.liquidAt(x, z) : !inShallows(terrain.heightAt(x, z), sea)) continue; // a dry biome's on dry ground, an ocean's by a shore
    laid++;
    const ruins = layOut(terrain, r, { x, z, radius }, overlay, sea);
    if (!best || ruins.pieces.length > best.pieces.length) best = ruins;
    if (best.pieces.length >= overlay.pieces) break;
  }
  return best && best.pieces.length >= RUINS.pieces[0] ? best : null;
}

/** Whether the circle `c` ({ x, z, r }) keeps clear of the start, every site, the landmark and every circle of `clear`. */
function clearOf(c, start, sites, landmark, clear) {
  return Math.hypot(c.x - start.x, c.z - start.z) - c.r >= START_GAP
    && sites.every((s) => Math.hypot(c.x - s.x, c.z - s.z) - c.r >= SITE_GAP)
    && (!landmark || Math.hypot(c.x - landmark.x, c.z - landmark.z) - c.r >= landmark.reach + LANDMARK_GAP)
    && clear.every((o) => Math.hypot(c.x - o.x, c.z - o.z) - c.r >= o.r);
}

/**
 * The cluster round `at` ({ x, z, radius }): the tower first, then walls and colonnades in turn until it holds the
 * overlay's `pieces` (never more than RUINS' most), each group on the old grid (the overlay's `yaw`, by right angles)
 * at the first of GROUP_TRIES spots inside the cluster whose ground suits its pad. A group no spot suits is left out;
 * a cluster whose tower cannot stand holds nothing.
 */
function layOut(terrain, r, at, { yaw, pieces: want }, sea) {
  const pads = [], pieces = [];
  const kinds = ['tower', 'wall', 'colonnade'];
  for (let g = 0; pieces.length < want && g < want; g++) {
    const kind = g === 0 ? 'tower' : kinds[1 + ((g - 1) % 2)], turn = yaw + r.int(0, 3) * (Math.PI / 2) + r.range(-0.06, 0.06);
    const most = RUINS.pieces[1] - pieces.length;
    const group = centred(GROUPS[kind](r, turn, most));
    const rim = sea === null ? RIM : SEA_RIM, out = group.reach + PAD_MARGIN + rim;
    for (let t = 0; t < GROUP_TRIES; t++) {
      const b = r.range(0, Math.PI * 2), e = Math.sqrt(r.next()) * (at.radius - out);
      const x = at.x + Math.cos(b) * e, z = at.z + Math.sin(b) * e;
      if (pads.some((p) => Math.hypot(x - p.x, z - p.z) < out + p.radius + p.rim + GROUP_GAP)) continue;
      const level = padLevel(terrain, x, z, out, sea, Math.min(...group.pieces.map((p) => p.height)));
      if (level === null) continue;
      const pad = { x, z, radius: group.reach + PAD_MARGIN, rim, level };
      pads.push(pad);
      const c = Math.cos(turn), s = Math.sin(turn);
      for (const { u, v, ...p } of group.pieces) {
        const placed = { ...p, x: x + c * u - s * v, z: z + s * u + c * v, y: level - SINK, big: true };
        placed.spheres = spheresOf(placed);
        pieces.push(placed);
      }
      break;
    }
    if (pads.length === 0) break; // no room for the tower
  }
  return { x: at.x, z: at.z, radius: at.radius, pieces, pads };
}

/**
 * The level a pad round (x, z) out to `out` (its rim's edge) would stand at, or null where its ground does not suit.
 * On dry ground (`sea` null): the middle of the ground's least and most there, all dry and varying by at most RELIEF.
 * In an ocean: DROWNED of the group's lowest piece (`low` tall, from its base) under the sea, its middle in the water
 * and all its ground within SEA_RELIEF of that.
 */
function padLevel(terrain, x, z, out, sea, low) {
  const level = sea === null ? null : sea - DROWNED * (low - SINK);
  if (sea !== null && terrain.heightAt(x, z) >= sea) return null;
  let lo = Infinity, hi = -Infinity;
  for (const [ring, n] of LEVEL_RINGS) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, h = terrain.heightAt(x + Math.cos(a) * ring * out, z + Math.sin(a) * ring * out);
      if (sea !== null) { if (Math.abs(h - level) > SEA_RELIEF) return null; continue; }
      lo = Math.min(lo, h); hi = Math.max(hi, h);
      if (hi - lo > RELIEF || terrain.liquidAt(x + Math.cos(a) * ring * out, z + Math.sin(a) * ring * out)) return null;
    }
  }
  return level ?? (lo + hi) / 2;
}
