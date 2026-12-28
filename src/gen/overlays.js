// Overlays: one per surface, picked by the seed, a shape at the largest scale, so two surfaces of one biome are
// different places. Two reshape the ground, laid over the biome's noise before anything stands on it: a crater field
// pocks one part of the map; a river canyon winds across all of it, its water the surface's liquid. Two stand on the
// ground instead: overgrowth, a region where the small props thicken into growth and the ground greens, and ruins, a
// cluster of broken walls and columns (planned on the ground by ruins.js). Each is plain data on the surface's plan,
// drawn from a stream of its own so no other stream shifts; createTerrain folds the two that reshape the ground into
// the one height function every consumer shares. Where an overlay is absent the height is the biome's to the bit.
import { createRng } from '../core/rng.js';

/**
 * How each biome's overlay is picked: its first draw `u` from the overlay stream takes the first band whose bound is
 * past it ([kind, bound], the last bound 1). The bands spread the kinds evenly, and each kind a biome had before the
 * standing kinds came keeps the start of its old band (craters under 1/2 of u, rivers over it), so a seed keeping its
 * kind keeps every parameter too. See the surface-detail design for why the city has none and the lava no standing kind.
 */
const bands = (...list) => Object.freeze(list.map((b) => Object.freeze(b)));
const DRY = bands(['craters', 1 / 3], ['ruins', 1 / 2], ['river', 5 / 6], ['ruins', 1]);
export const OVERLAY_BANDS = Object.freeze({
  rocky: bands(['craters', 1 / 4], ['overgrowth', 1 / 2], ['river', 3 / 4], ['ruins', 1]),
  ice: DRY,
  desert: DRY,
  lava: bands(['craters', 1 / 2], ['river', 1]),
  ocean: bands(['overgrowth', 1 / 2], ['ruins', 1]),
  city: bands(),
  forest: bands(['river', 3 / 4], ['ruins', 1]),
  alien: bands(['ruins', 1 / 2], ['craters', 1]), // an alien world's ruins stand overgrown, its craters are burst pits
});
/** The kinds of overlay each biome draws from. */
export const OVERLAYS = Object.freeze(Object.fromEntries(Object.entries(OVERLAY_BANDS).map(([biome, list]) => [biome, Object.freeze([...new Set(list.map(([kind]) => kind))])])));
/** The kinds that reshape the ground (the rest stand on it and leave every height as it is). */
export const SHAPING = Object.freeze(['craters', 'river']);

/** No overlay reaches within this of the start, so the arrival and the ground under it are as they were. */
export const START_CLEAR = 300;

/**
 * A crater field's craters: radius range (the first is big, from `big`), floor depth and rim height as shares of
 * the radius; the floor is flat out to `floor` of the radius, and the apron falls back to the ground over `apron`
 * of it past the rim. Craters keep their aprons apart, so a point is in one at most.
 */
export const CRATER = Object.freeze({ radius: [30, 220], big: 150, depth: [0.18, 0.28], rim: [0.05, 0.09], floor: 0.3, apron: 0.5 });
const FIELD_RADIUS = [650, 950]; // the field's craters stand within this of its centre…
const FIELD_FROM = [450, 900];   // …which stands this far from the start, so the field keeps inside the arena
const CRATERS = [7, 12];         // craters drawn; one that finds no room in CRATER_TRIES is left out
const SMALL_RADIUS = [CRATER.radius[0], 140]; // the craters after the first, skewed small
const CRATER_TRIES = 60;

/**
 * A river canyon: its floor's half width either side of the centreline, the bank its walls rise over, plus `spread`
 * of their height (so a wall through a high ridge is wider, never on average steeper than 1/spread), and its
 * water's depth over the floor. Its centreline meanders by two sine waves `[amplitude, length]` (a wave's
 * wavelength is 2π its length), never sloping more than `slope` off its direction.
 */
export const RIVER = Object.freeze({
  half: [25, 45], bank: [90, 140], spread: 0.35, water: [8, 16],
  waves: [[[120, 250], [400, 600]], [[30, 60], [150, 220]]],
  slope: 250 / 400 + 60 / 150,
});
const RIVER_OFFSET = 1100;     // its centreline passes at most this far from the start
const WATER_UNDER = 5;         // a river's water lies this far under the lowest its biome's ground reaches
const SHIFT = 20;              // a river too near the start is moved away in steps of this

/**
 * Overgrowth: a region of `radius` whose centre stands `from` the start, its edge lobed by a wave of each of `lobes`
 * round it (amplitude `amp` of the radius each), the growth full inside `core` of its edge and fading out to it.
 * The lobes are a mask the ground shader draws alike (grounddetail.js), where a noise field would not match.
 */
export const GROWTH = Object.freeze({ radius: [300, 500], from: [450, 1100], lobes: [3, 5, 8], amp: [0.05, 0.12], core: 0.55 });
const GROWTH_SPOTS = 8; // centres drawn, the one over the most dry, gentle ground kept (an ocean's islands, a rocky map's vales)…
const GROWTH_RINGS = [[0, 1], [0.4, 12], [0.8, 12]]; // …judged on these rings: [share of the radius, points]…
const GROWTH_SLOPE = 8;   // …each point's slope over this either way…
const GROWTH_LEVEL = 0.85; // …gentle where its normal's y is at least this

/** Ruins: a cluster of `radius` holding `pieces` pieces (see ruins.js). */
export const RUINS = Object.freeze({ radius: [200, 350], pieces: [15, 30] });

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The overlay of the surface for `seed` and `biome`, or null for a biome with none: `ground` is what the biome's
 * own noise reaches (`{ low, high }`, the least and most), `liquid` its own liquid or null, and `heightAt(x, z)` its
 * own ground's height (asked only to set overgrowth over an ocean's islands).
 * - `{ kind: 'craters', field: { x, z, radius }, craters: [{ x, z, radius, depth, rim }] }`, the field's radius
 *   reaching past every crater's apron;
 * - `{ kind: 'river', angle, offset, waves: [[amplitude, length, phase]], half, bank, floor, level, reach }`, `level`
 *   its water's (or the lava's) and `reach` the furthest its walls reach from the centreline;
 * - `{ kind: 'overgrowth', x, z, radius, lobes: [[waves, amplitude, phase]] }` (see growthAt);
 * - `{ kind: 'ruins', radius, pieces, yaw, layout }`: the cluster's size and piece count, the grid its pieces are
 *   built on, and the seed ruins.js lays them out from on the ground.
 */
export function planOverlay(seed, biome, { ground, liquid, heightAt }) {
  const list = OVERLAY_BANDS[biome];
  if (!list?.length) return null;
  const r = createRng(seed).fork('overlay');
  const u = r.next(), kind = list.find(([, bound]) => u < bound)[0];
  switch (kind) {
    case 'craters': return planCraters(r);
    case 'river': return planRiver(r, ground, liquid);
    case 'overgrowth': return planGrowth(r, liquid, heightAt);
    default: return { kind: 'ruins', radius: r.range(...RUINS.radius), pieces: r.int(...RUINS.pieces), yaw: r.range(0, Math.PI / 2), layout: r.int(0, 0x7fffffff) };
  }
}

/** An overgrowth region: its size and lobes, then of GROWTH_SPOTS centres the one over the most dry ground, gentle ground twice. */
function planGrowth(r, liquid, heightAt) {
  const radius = r.range(...GROWTH.radius), lobes = GROWTH.lobes.map((waves) => [waves, r.range(...GROWTH.amp), r.range(0, Math.PI * 2)]);
  const level = liquid?.level ?? -Infinity, rise = (2 * GROWTH_SLOPE * Math.sqrt(1 - GROWTH_LEVEL ** 2)) / GROWTH_LEVEL;
  let best = null;
  for (let k = 0; k < GROWTH_SPOTS; k++) {
    const a = r.range(0, Math.PI * 2), d = r.range(...GROWTH.from), x = Math.cos(a) * d, z = Math.sin(a) * d;
    let suits = 0;
    for (const [ring, n] of GROWTH_RINGS) for (let m = 0; m < n; m++) {
      const b = (m / n) * Math.PI * 2, px = x + Math.cos(b) * ring * radius, pz = z + Math.sin(b) * ring * radius;
      if (heightAt(px, pz) < level) continue;
      const dx = heightAt(px + GROWTH_SLOPE, pz) - heightAt(px - GROWTH_SLOPE, pz), dz = heightAt(px, pz + GROWTH_SLOPE) - heightAt(px, pz - GROWTH_SLOPE);
      suits += Math.hypot(dx, dz) <= rise ? 2 : 1; // dry ground counts, gentle ground twice
    }
    if (!best || suits > best.suits) best = { x, z, suits };
  }
  return { kind: 'overgrowth', x: best.x, z: best.z, radius, lobes };
}

/** The furthest from its centre an overgrowth region's lobed edge reaches. */
export const growthReach = (o) => o.radius * (1 + o.lobes.reduce((sum, [, amp]) => sum + amp, 0));

/**
 * How overgrown (x, z) is, in [0, 1]: 1 within GROWTH.core of the region's lobed edge, fading to 0 at it, and 0 off
 * it or for any other overlay (or none).
 */
export function growthAt(overlay, x, z) {
  if (overlay?.kind !== 'overgrowth') return 0;
  const dx = x - overlay.x, dz = z - overlay.z, d2 = dx * dx + dz * dz, reach = growthReach(overlay);
  if (d2 >= reach * reach) return 0;
  const a = Math.atan2(dz, dx);
  let edge = 1;
  for (const [waves, amp, phase] of overlay.lobes) edge += amp * Math.sin(waves * a + phase);
  return 1 - smooth(GROWTH.core, 1, Math.sqrt(d2) / (overlay.radius * edge));
}

function planCraters(r) {
  const spread = r.range(...FIELD_RADIUS), a = r.range(0, Math.PI * 2), d = r.range(...FIELD_FROM);
  const cx = Math.cos(a) * d, cz = Math.sin(a) * d;
  const craters = [], count = r.int(...CRATERS);
  for (let k = 0; k < count; k++) {
    const radius = k === 0 ? r.range(CRATER.big, CRATER.radius[1]) : SMALL_RADIUS[0] + (SMALL_RADIUS[1] - SMALL_RADIUS[0]) * r.next() ** 2;
    const reach = radius * (1 + CRATER.apron);
    for (let t = 0; t < CRATER_TRIES; t++) {
      const b = r.range(0, Math.PI * 2), e = Math.sqrt(r.next()) * Math.max(0, spread - radius);
      const x = cx + Math.cos(b) * e, z = cz + Math.sin(b) * e;
      if (Math.hypot(x, z) < START_CLEAR + reach) continue;
      if (craters.some((c) => Math.hypot(x - c.x, z - c.z) < (radius + c.radius) * (1 + CRATER.apron))) continue;
      craters.push({ x, z, radius, depth: radius * r.range(...CRATER.depth), rim: radius * r.range(...CRATER.rim) });
      break;
    }
  }
  const field = { x: cx, z: cz, radius: Math.max(...craters.map((c) => Math.hypot(c.x - cx, c.z - cz) + c.radius * (1 + CRATER.apron))) };
  return { kind: 'craters', field, craters };
}

function planRiver(r, ground, liquid) {
  const angle = r.range(0, Math.PI), waves = RIVER.waves.map(([amp, len]) => [r.range(...amp), r.range(...len), r.range(0, Math.PI * 2)]);
  const half = r.range(...RIVER.half), bank = r.range(...RIVER.bank), water = r.range(...RIVER.water);
  let offset = r.range(-RIVER_OFFSET, RIVER_OFFSET);
  // A dry biome's river brings water, under the lowest its noise reaches so only the canyon holds it; lava's runs with lava.
  const level = liquid ? liquid.level : ground.low - WATER_UNDER, floor = level - water;
  const reach = half + bank + RIVER.spread * (ground.high - floor);
  const river = { kind: 'river', angle, offset, waves, half, bank, floor, level, reach };
  const side = offset < 0 ? -1 : 1;
  while (!clearOfStart(river)) river.offset += side * SHIFT;
  return river;
}

/** Whether `river` keeps out of START_CLEAR round the start, judged on rings of points out to it. */
function clearOfStart(river) {
  for (let ring = 0; ring <= 4; ring++) {
    for (let k = 0; k < (ring ? 64 : 1); k++) {
      const a = (k / 64) * Math.PI * 2, d = (ring / 4) * START_CLEAR;
      if (overlayReach(river, Math.cos(a) * d, Math.sin(a) * d) < 0) return false;
    }
  }
  return true;
}

/** The river's centreline's offset across its direction at `u` along it, and its slope there. */
function centre(river, u) {
  let v = river.offset, slope = 0;
  for (const [amp, len, phase] of river.waves) {
    v += amp * Math.sin(u / len + phase);
    slope += (amp / len) * Math.cos(u / len + phase);
  }
  return [v, slope];
}

/** How far the point `u` along the river's direction and `v` across it is from its centreline, along the normal. */
function acrossDistance(river, u, v) {
  const [mid, slope] = centre(river, u);
  return Math.abs(v - mid) / Math.sqrt(1 + slope * slope);
}

/** How far (x, z) is from the river's centreline: its offset from it across the river's direction, along the normal. */
function riverDistance(river, x, z) {
  const c = Math.cos(river.angle), s = Math.sin(river.angle);
  return acrossDistance(river, x * c + z * s, -x * s + z * c);
}

/** The point `u` along the river's direction and `across` off its centreline, across its direction: [x, z]. */
export function riverPoint(river, u, across = 0) {
  const c = Math.cos(river.angle), s = Math.sin(river.angle), v = centre(river, u)[0] + across;
  return [u * c - v * s, u * s + v * c];
}

/**
 * How far (x, z) lies outside the ground `overlay` reshapes: positive outside it, zero or less inside (Infinity for
 * none, and for a kind that stands on the ground).
 */
export function overlayReach(overlay, x, z) {
  if (!SHAPING.includes(overlay?.kind)) return Infinity;
  if (overlay.kind === 'river') return riverDistance(overlay, x, z) - overlay.reach;
  let reach = Infinity;
  for (const c of overlay.craters) reach = Math.min(reach, Math.hypot(x - c.x, z - c.z) - c.radius * (1 + CRATER.apron));
  return reach;
}

/** A crater's height over the ground at `t`, the distance from its centre over its radius: floor, bowl, rim, apron. */
function craterProfile(c, t) {
  if (t < CRATER.floor) return -c.depth;
  if (t < 1) return -c.depth + (c.depth + c.rim) * smooth(CRATER.floor, 1, t);
  return c.rim * (1 - smooth(1, 1 + CRATER.apron, t));
}

/** The height function of `base` (`(x, z) => height`) with `overlay` laid over it: `base` itself for a standing kind. */
export function overlaid(overlay, base) {
  if (!SHAPING.includes(overlay.kind)) return base;
  if (overlay.kind === 'river') {
    const { half, bank, floor, offset, reach, waves } = overlay, c = Math.cos(overlay.angle), s = Math.sin(overlay.angle);
    // The band the centreline meanders in, widened so that a point outside it is past the walls at any slope: there
    // a sample skips the meander's sines.
    const swing = waves.reduce((sum, [amp]) => sum + amp, 0), steep = waves.reduce((sum, [amp, len]) => sum + amp / len, 0);
    const band = swing + reach * Math.sqrt(1 + steep * steep);
    return (x, z) => {
      const h = base(x, z), v = -x * s + z * c;
      if (h <= floor || Math.abs(v - offset) >= band) return h;
      const d = acrossDistance(overlay, x * c + z * s, v), wall = half + bank + RIVER.spread * (h - floor);
      return d >= wall ? h : floor + (h - floor) * (1 - smooth(wall, half, d));
    };
  }
  const { field, craters } = overlay, reach2 = field.radius * field.radius, apron = 1 + CRATER.apron;
  return (x, z) => {
    const h = base(x, z), fx = x - field.x, fz = z - field.z;
    if (fx * fx + fz * fz >= reach2) return h;
    for (const c of craters) {
      const dx = x - c.x, dz = z - c.z, d2 = dx * dx + dz * dz, out = c.radius * apron;
      if (d2 < out * out) return h + craterProfile(c, Math.sqrt(d2) / c.radius);
    }
    return h;
  };
}
