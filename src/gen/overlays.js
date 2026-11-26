// Overlays: one per surface, picked by the seed, a shape at the largest scale laid over the biome's noise before
// anything stands on it, so two surfaces of one biome are different places. A crater field pocks one part of the map;
// a river canyon winds across all of it, its water the surface's liquid. Each is plain data on the surface's plan,
// drawn from a stream of its own so no other stream shifts, and folded by createTerrain into the one height function
// every consumer shares. Where an overlay is absent the height is the biome's to the bit.
import { createRng } from '../core/rng.js';

/** The kinds of overlay each biome draws from (see the surface-detail design for why the ocean and the city have none). */
const BOTH = Object.freeze(['craters', 'river']);
export const OVERLAYS = Object.freeze({ rocky: BOTH, ice: BOTH, desert: BOTH, lava: BOTH, ocean: Object.freeze([]), city: Object.freeze([]) });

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

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The overlay of the surface for `seed` and `biome`, or null for a biome with none: `ground` is what the biome's
 * own noise reaches (`{ low, high }`, the least and most), `liquid` its own liquid or null.
 * - `{ kind: 'craters', field: { x, z, radius }, craters: [{ x, z, radius, depth, rim }] }`, the field's radius
 *   reaching past every crater's apron;
 * - `{ kind: 'river', angle, offset, waves: [[amplitude, length, phase]], half, bank, floor, level, reach }`, `level`
 *   its water's (or the lava's) and `reach` the furthest its walls reach from the centreline.
 */
export function planOverlay(seed, biome, { ground, liquid }) {
  const kinds = OVERLAYS[biome];
  if (!kinds?.length) return null;
  const r = createRng(seed).fork('overlay');
  const kind = r.pick(kinds);
  return kind === 'craters' ? planCraters(r) : planRiver(r, ground, liquid);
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

/** How far (x, z) lies outside the ground `overlay` changes: positive outside it, zero or less inside (Infinity for none). */
export function overlayReach(overlay, x, z) {
  if (!overlay) return Infinity;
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

/** The height function of `base` (`(x, z) => height`) with `overlay` laid over it. */
export function overlaid(overlay, base) {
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
