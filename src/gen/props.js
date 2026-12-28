// Props: the things standing on a surface, from the seed per chunk so the sim and the view always agree. Small ones
// (under 8 units) are only to look at and to read speed by, scattered per chunk by a density field so they gather in
// fields and leave open ground between. Big ones (30–150 units) are solid, each a few spheres the sim puts in its
// obstacle grid, and stand in formations (formations.js): designed groups placed where the ground suggests, with wide
// open stretches between them. A formation, with the rubble at its foot, belongs to its anchor's chunk.
import { createRng } from '../core/rng.js';
import { createNoise3D } from '../core/noise.js';
import { SURFACE } from './terrain.js';
import { CHUNK_BLOCKS, CITY_BLOCK, createCity } from './city.js';
import { FORMATIONS, FORMATION_GAP, FORMATION_REACH, ROUGH, buildFormation, feetOf, groundSuit, groupSuit, normalUp, reachOf, spheresOf } from './formations.js';
import { growthAt, growthReach } from './overlays.js';

/** The side of the square chunks props are scattered in (the surface's drawn chunks are the same). */
export const PROP_CHUNK = 320;
if (PROP_CHUNK !== CHUNK_BLOCKS * CITY_BLOCK) throw new Error('a prop chunk must hold whole city blocks');
const NEAR = Math.ceil(FORMATION_GAP / PROP_CHUNK); // chunks each way a rival proposal can lie within FORMATION_GAP

const SMALL_TRIES = 60;      // tries per chunk for small props; the density field keeps some share of them
const DENSITY_SCALE = 450;   // the density field's feature size, in units
const SINK = 0.15;           // a prop's base sinks this share of its size under the lowest ground round it
const RING = 16;             // points on each ring round a foot checked for its lowest and highest ground…
const RINGS = [0.35, 0.7];   // …at these shares of its radius, and on one out past it where its drawn shape reaches (a
                             // big piece's ROUGH, a small one's jitter), so a crevasse under it is not missed
export const SMALL_JITTER = 0.1; // a small prop is drawn in or out by up to this share of its size (src/render/props.js)
const RELIEF = 3;            // a base whose ground rises or falls more than this many times its size is a cliff edge
const WET_BIG_DEPTH = 4;     // a big prop standing in water needs at least this much of it, and at most this share
const WET_BIG_SUNK = 0.5;    // of its height under the surface (one deeper would stand unseen under the water)…
const WET_SMALL_DEPTH = 5;   // …and a small one (a reef head) at most this much
const CANDIDATES = 8;        // a chunk proposes a formation at the best-suited of this many spots in it, for any of its groups…
const SUIT_MIN = 0.25;       // …if that suits it at least this well (see groupSuit)
const OUTRANK = 0.25;        // a proposal's priority is its suit plus up to this much chance
const BARE_OF = { forest: 0.5 }; // this share of a wood's chunks propose none: its hills are rock enough
const RUBBLE = [6, 14];      // small props at a formation's foot…
const RUBBLE_TRIES = 160;    // …from this many tries, round the foot of a piece…
const RUBBLE_OUT = 3;        // …out to this many times its size, and within this of the anchor
const RUBBLE_REACH = 1.3 * FORMATION_REACH;
const DRAWN_PAST = 20;       // nothing of a formation is drawn further than this past RUBBLE_REACH (a tilted top, a small prop's size)
const ARCH_SLOTS = [[0, 0.3], [1, 0.4], [2, 0.3]]; // a desert map's great arches: how many, and how often
const GROWTH_TRIES = 120;    // an overgrown chunk's tries for growth past its scatter's, kept as overgrown as where they fall

/**
 * The furthest from its chunk's centre anything of a chunk's props is drawn: a formation's anchor stands anywhere in
 * its chunk, and the rest of it within RUBBLE_REACH and DRAWN_PAST of the anchor (a city's buildings stand inside
 * their chunk). A view builds a chunk while its centre is within this of anything it shows.
 */
export const PROP_REACH = PROP_CHUNK * Math.SQRT1_2 + RUBBLE_REACH + DRAWN_PAST;

const kind = (name, shape, size, { minUp = 0.85, wet = false, ring = RING } = {}) => ({ name, shape, size, minUp, wet, ring });

/** Per biome, the small kinds of prop: shape, base radius range, the least normal `y` it stands on, and whether it stands in water. */
export const PROP_KINDS = Object.freeze({
  rocky: [kind('boulder', 'lump', [1.5, 3.5]), kind('scree', 'lump', [0.8, 1.6])],
  ice: [kind('shard', 'cone', [0.8, 2.5])],
  desert: [kind('shrub', 'shrub', [1, 2.5]), kind('stone', 'lump', [1, 2.5])],
  lava: [kind('spike', 'cone', [0.8, 2.5]), kind('vent', 'cone', [2, 3.5])],
  ocean: [kind('reef head', 'lump', [1.5, 3.5], { wet: true }), kind('scrub', 'shrub', [1, 2.2]), kind('rock', 'lump', [1, 2.5])],
  forest: [kind('boulder', 'lump', [1.5, 3.5], { ring: 6 }), kind('fern', 'shrub', [1, 2.2], { ring: 6 })],
  alien: [kind('blister', 'lump', [1.2, 3]), kind('frond', 'shrub', [1, 2.6]), kind('tendril', 'cone', [0.7, 2])],
});

/**
 * The growth an overgrowth overlay's region thickens into (see overlays.js growthAt): moss mounds and fern clumps,
 * standing on steeper ground than stones do, and small enough that a coarser ring of their ground suffices.
 */
export const GROWTH_KINDS = Object.freeze([kind('moss', 'lump', [1.2, 3], { ring: 8, minUp: 0.75 }), kind('fern', 'shrub', [0.8, 2], { ring: 8, minUp: 0.75 })]);
/** What each dry small kind of an overgrowable biome turns to where it is overgrown. */
const GROWS_INTO = { boulder: GROWTH_KINDS[0], scree: GROWTH_KINDS[1], rock: GROWTH_KINDS[0], scrub: GROWTH_KINDS[1] };

/** A small prop's height for its shape and size: lumps are squat, cones and shrubs taller, all under 8. */
const SMALL_HEIGHT = { lump: 1.1, cone: 2.4, shrub: 2.2 };

/**
 * The chunks [i, j] covering the arena square `half` each way, and one ring of chunks round it: every chunk whose
 * formation can reach into the arena (none reaches past the chunks next to its own), so the sim, reading `big` over
 * these, meets every solid piece inside it. Past that ring the view draws pieces the sim does not know, from some 380 past `half`
 * out, where nothing flies: a ship past the arena's edge is turned home.
 */
export function fieldChunks(half) {
  const lo = Math.floor(-half / PROP_CHUNK) - 1, hi = Math.floor(half / PROP_CHUNK) + 2; // hi is past the last
  const out = [];
  for (let i = lo; i < hi; i++) for (let j = lo; j < hi; j++) out.push([i, j]);
  return out;
}

/**
 * The props of `terrain` for `seed`, kept out of `clearings` ([{ x, z, r }]; one `tall` lets the small ones lie): `chunk(i, j)` gives chunk (i, j)'s
 * (its formation's pieces and rubble, then its small scatter), the same every time; `big(i, j)` its formation's
 * pieces alone (what the sim needs).
 */
export function createProps(terrain, seed, clearings, rails) {
  const biome = terrain.plan.biome;
  if (biome === 'city') return createCity(terrain, seed, clearings, rails); // a city's big things are its buildings
  const smallKinds = PROP_KINDS[biome];
  const density = createNoise3D(createRng(seed).fork('props'));
  const full = new Map(), formations = new Map(), proposals = new Map(); // by chunk key
  const level = terrain.plan.liquid?.level ?? -Infinity;
  const growth = terrain.plan.overlay?.kind === 'overgrowth' ? terrain.plan.overlay : null;

  /**
   * The lowest and highest ground under `feet` ([[x, z, r]]), each sampled at its centre, on RINGS rings and on one
   * `edge` times its radius out, as far as its drawn shape reaches, `points` round each ring: [low, high], or null as soon
   * as they are more than `most` apart.
   */
  const relief = (feet, edge, most, points = RING) => {
    let low = Infinity, high = -Infinity;
    for (const [x, z, r] of feet) {
      const h0 = terrain.heightAt(x, z);
      low = Math.min(low, h0);
      high = Math.max(high, h0);
      for (const ring of [edge, ...RINGS]) { // (the widest first: it soonest shows what will not do)
        for (let k = 0; k < points; k++) {
          const a = (k / points) * Math.PI * 2, h = terrain.heightAt(x + Math.cos(a) * r * ring, z + Math.sin(a) * r * ring);
          low = Math.min(low, h);
          high = Math.max(high, h);
        }
        if (high - low > most) return null;
      }
    }
    return [low, high];
  };
  const cleared = (x, z, reach, small = false) => clearings.some((c) => !(small && c.tall) && Math.hypot(x - c.x, z - c.z) <= c.r + reach);
  /** Whether the ground at (x, z) suits a prop: dry for a dry one, water of the right depth for a wet one. */
  const footing = (wet, big, x, z) => {
    const depth = level - terrain.heightAt(x, z);
    if (!wet) return depth <= 0;
    return big ? depth >= WET_BIG_DEPTH : depth > 0 && depth <= WET_SMALL_DEPTH;
  };

  /** A small prop of kind `k` at (x, z), or null where it cannot stand. */
  function small(k, x, z, s, yaw) {
    if (!footing(k.wet, false, x, z) || (!k.wet && normalUp(terrain, x, z) < k.minUp) || cleared(x, z, s, true)) return null;
    const ground = relief([[x, z, s]], 1 + SMALL_JITTER, RELIEF * s, k.ring);
    if (!ground) return null;
    return { kind: k.name, shape: k.shape, big: false, wet: k.wet, x, y: ground[0] - SINK * s, z, size: s, height: Math.min(7.5, s * SMALL_HEIGHT[k.shape]), yaw, spheres: [] };
  }

  /** A formation's piece standing on the ground (its `y` and spheres set), or null where it cannot. */
  function place(p) {
    if (!footing(p.wet, true, p.x, p.z) || (!p.wet && normalUp(terrain, p.x, p.z) < p.minUp)) return null;
    if (cleared(p.x, p.z, reachOf(p))) return null;
    const ground = relief(feetOf(p), 1 + ROUGH, RELIEF * p.size);
    if (!ground) return null;
    const y = ground[0] - SINK * p.size;
    if (p.wet && level - y > WET_BIG_SUNK * p.height) return null;
    const placed = { ...p, big: true, y };
    placed.spheres = spheresOf(placed);
    return placed;
  }

  // A desert's great arches: up to two chunks of the arena, drawn once for the map, that always propose one.
  const arches = new Set();
  if (biome === 'desert') {
    const r = createRng(seed).fork('arches');
    let roll = r.next(), count = 0;
    for (const [n, odds] of ARCH_SLOTS) { if (roll < odds) { count = n; break; } roll -= odds; }
    const arena = fieldChunks(SURFACE.half).filter(([i, j]) => Math.abs((i + 0.5) * PROP_CHUNK) < SURFACE.half && Math.abs((j + 0.5) * PROP_CHUNK) < SURFACE.half);
    while (arches.size < count) arches.add(r.pick(arena).join(','));
  }

  /**
   * Chunk (i, j)'s proposal: the best-suited of CANDIDATES spots in it and the group it suits (its biome's groups in a
   * drawn order, the first best winning: a dry biome's two groups both score the ground, alike, so there the order
   * alone picks the group), built there (its pieces, anchor first), with a priority (its suit, plus up to OUTRANK of
   * chance) and the rng its rubble draws on; null when nowhere suits (SUIT_MIN) or it cannot stand there. A great
   * arch's chunk proposes the arch and outranks any rival.
   */
  function proposal(i, j) {
    const key = `${i},${j}`;
    if (proposals.has(key)) return proposals.get(key);
    const rng = createRng(seed).fork(`formation ${i} ${j}`);
    if (BARE_OF[biome] && rng.chance(BARE_OF[biome])) { proposals.set(key, null); return null; }
    const arch = arches.has(key);
    const groups = arch ? ['great arch'] : rng.chance(0.5) ? FORMATIONS[biome] : [...FORMATIONS[biome]].reverse();
    let best = null;
    for (let t = 0; t < CANDIDATES; t++) {
      const x = (i + rng.next()) * PROP_CHUNK, z = (j + rng.next()) * PROP_CHUNK;
      if (cleared(x, z, FORMATION_REACH)) continue;
      let ground = null;
      const groundAt = () => (ground ??= groundSuit(terrain, x, z)); // scored once for the spot, whichever groups ask
      for (const group of groups) {
        const suit = groupSuit(terrain, group, x, z, WET_BIG_DEPTH, groundAt);
        if (suit >= SUIT_MIN && (!best || suit > best.suit)) best = { x, z, suit, group };
      }
    }
    let p = null;
    if (best) {
      const priority = arch ? Infinity : best.suit + OUTRANK * rng.next(), build = rng.fork('build');
      const pieces = buildFormation(best.group, best, build, { place, terrain, wetDepth: WET_BIG_DEPTH })
        .map((q) => ({ ...q, group: best.group, formation: key }));
      if (pieces.length > 0) p = { ...best, priority, pieces, rng: build };
    }
    proposals.set(key, p);
    return p;
  }

  /** Chunk (i, j)'s formation, built once: its pieces (anchor first) and its rubble. */
  function formation(i, j) {
    const key = `${i},${j}`;
    if (!formations.has(key)) formations.set(key, standing(i, j));
    return formations.get(key);
  }

  /** Chunk (i, j)'s formation as built: none unless its proposal outranks every rival's within FORMATION_GAP. */
  function standing(i, j) {
    const p = proposal(i, j);
    if (!p) return { pieces: [], rubble: [] };
    for (let di = -NEAR; di <= NEAR; di++) {
      for (let dj = -NEAR; dj <= NEAR; dj++) {
        const q = di || dj ? proposal(i + di, j + dj) : null;
        if (q && q.priority > p.priority && Math.hypot(q.x - p.x, q.z - p.z) < FORMATION_GAP) return { pieces: [], rubble: [] };
      }
    }
    const { pieces, rng } = p, id = `${i},${j}`;
    const anchor = pieces[0], want = rng.int(...RUBBLE), rubble = [];
    for (let t = 0; t < RUBBLE_TRIES && rubble.length < want; t++) {
      const k = rng.pick(smallKinds), at = rng.pick(pieces), a = rng.range(0, Math.PI * 2), d = rng.range(at.size, at.size * RUBBLE_OUT);
      const x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d;
      if (Math.hypot(x - anchor.x, z - anchor.z) > RUBBLE_REACH) continue;
      const q = small(k, x, z, rng.range(...k.size), rng.range(0, Math.PI * 2));
      if (q) rubble.push({ ...q, formation: id });
    }
    return { pieces, rubble };
  }

  /**
   * Chunk (i, j)'s small scatter: kept by the density field, and where overgrown (`m`, see growthAt) kept at least
   * that often and turned to growth that often, its size the same share of the growth's range. Off the region every
   * draw and prop is as with no overgrowth.
   */
  function scatter(i, j) {
    const r = createRng(seed).fork(`props ${i} ${j}`);
    const x0 = i * PROP_CHUNK, z0 = j * PROP_CHUNK;
    const out = [];
    for (let t = 0; t < SMALL_TRIES; t++) {
      let k = r.pick(smallKinds);
      const x = x0 + r.next() * PROP_CHUNK, z = z0 + r.next() * PROP_CHUNK;
      const keep = r.next();
      let s = r.range(...k.size);
      const yaw = r.range(0, Math.PI * 2), g = GROWS_INTO[k.name], m = g ? growthAt(growth, x, z) : 0;
      if (keep > Math.max(m, density(x / DENSITY_SCALE, 0.5, z / DENSITY_SCALE) * 0.5 + 0.5)) continue;
      if (keep < m) {
        const share = (s - k.size[0]) / (k.size[1] - k.size[0]);
        k = g;
        s = g.size[0] + share * (g.size[1] - g.size[0]);
      }
      const p = small(k, x, z, s, yaw);
      if (p) out.push(p);
    }
    return out;
  }

  /** Chunk (i, j)'s growth past its scatter, in an overgrowth region: GROWTH_TRIES, each kept as overgrown as where it falls. */
  function overgrowth(i, j) {
    if (!growth) return [];
    const x0 = i * PROP_CHUNK, z0 = j * PROP_CHUNK;
    const gap = Math.hypot(Math.max(x0 - growth.x, 0, growth.x - x0 - PROP_CHUNK), Math.max(z0 - growth.z, 0, growth.z - z0 - PROP_CHUNK));
    if (gap >= growthReach(growth)) return [];
    const r = createRng(seed).fork(`growth ${i} ${j}`), out = [];
    for (let t = 0; t < GROWTH_TRIES; t++) {
      const k = r.pick(GROWTH_KINDS);
      const x = x0 + r.next() * PROP_CHUNK, z = z0 + r.next() * PROP_CHUNK;
      const keep = r.next(), s = r.range(...k.size), yaw = r.range(0, Math.PI * 2);
      if (keep >= growthAt(growth, x, z)) continue;
      const p = small(k, x, z, s, yaw);
      if (p) out.push(p);
    }
    return out;
  }

  return {
    chunk(i, j) {
      const key = `${i},${j}`;
      if (!full.has(key)) {
        const f = formation(i, j);
        full.set(key, [...f.pieces, ...f.rubble, ...scatter(i, j), ...overgrowth(i, j)]);
      }
      return full.get(key);
    },
    big(i, j) {
      return formation(i, j).pieces;
    },
  };
}
