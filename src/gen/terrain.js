// A planet's surface: a heightfield of layered noise shaped by the biome, the liquid over its lows (an ocean's
// water, a lava plain's lava), and its sky. Heights are defined everywhere, not only inside the arena, so the
// camera past the edge still has ground under it.
import { createRng } from '../core/rng.js';
import { createNoise3D, fbm3 } from '../core/noise.js';
import { SHAPING, overlaid, planOverlay } from './overlays.js';
import { planShore } from './shore.js';

/** Every ground there is to build on. The debug key that cycles planets goes round them all. */
export const BIOMES = ['rocky', 'ice', 'desert', 'lava', 'ocean', 'city', 'alien', 'forest'];
/**
 * The wild biomes: every one but the city, whose ground is built on (see city.js), and the alien world, the Bloom's
 * (see the creature expansion's §6), and the forest. Those three are only ever a descent planet, each drawn from a fork of its
 * own (gen/scene.js planSector): a forest is a wild planet turned to one, so what is said of the wild kinds there holds for it.
 */
export const WILDS = BIOMES.filter((b) => b !== 'city' && b !== 'alien' && b !== 'forest');

/**
 * The gas giant (see sim/gasgiant.js and render/gasgiant/): not one of BIOMES, which are grounds to build on. It has no ground: the
 * level of its sea of cloud is what the rest of the game takes for one, flat, though your ship and your shots go through it.
 */
export const GAS = 'gas';

/** The Breaking Shore, the rogues' planet (see shore.js and render/shore/): none of BIOMES either, met only under the rogues' space (gen/scene.js ROGUE_SPACE). Its land is laid out by seed. */
export const SHORE = 'shore';

/** The arena: a square `half` from the centre each way, a ceiling this far above the mean ground, the fog's range. */
export const SURFACE = Object.freeze({ half: 2000, ceiling: 900, fog: [450, 1600] });

// Per biome: the ground's mean height (the ceiling's base), its colours (low, high, steep) to pick from, its skies
// ([zenith, horizon]), and its liquid ({ kind, level } or null); and for a biome with overlays (see overlays.js), the
// least and most its noise (SHAPES below) can reach: fbm3 stays in [-1, 1], so each is its formula's at the extremes.
const BIOME = {
  rocky: {
    mean: 120, low: -100, high: 370,
    ground: [[0x6b5a48, 0xa89478, 0x4a4038], [0x7a5238, 0xc49a6c, 0x553424], [0x5f6656, 0x9a9e88, 0x3c4038]],
    skies: [[0x3d6fb0, 0xa9c3d9], [0x4a6a9a, 0xc4c8c8], [0x35609e, 0xb0c8d8]],
    liquid: null,
  },
  ice: {
    mean: 30, low: -85, high: 75,
    ground: [[0xc8dcea, 0xf2f8fc, 0x6f8fae], [0xd6e4e8, 0xffffff, 0x7a98a0], [0xc0cff0, 0xeef2ff, 0x6070a8]],
    skies: [[0x5d86b8, 0xd6e6f0], [0x6a7fa8, 0xe2e8f0]],
    liquid: null,
  },
  desert: {
    mean: 30, low: 10, high: 213,
    ground: [[0xc8995a, 0xe8c890, 0x8a5a34], [0xd2a070, 0xf0d0a0, 0x9a5a3a], [0xb88a60, 0xe0c098, 0x7a5040]],
    skies: [[0x4f7fb8, 0xe6d2b0], [0x6a80a8, 0xf0dcc0], [0x5878a8, 0xe8c8a0]],
    liquid: null,
  },
  lava: {
    mean: 30, low: -45, high: 90,
    ground: [[0x2e2420, 0x5a463c, 0x161010], [0x262224, 0x4a4248, 0x121014]],
    skies: [[0x2a1410, 0x8a3a1c], [0x24100c, 0x9a4a24]],
    liquid: { kind: 'lava', level: 12 },
  },
  ocean: {
    mean: 0,
    ground: [[0xd8c89a, 0x5e7a3a, 0x6a6a60], [0xe0d0a8, 0x4e6e40, 0x707068]],
    skies: [[0x2f6fc0, 0xb8d8f0], [0x3a78c0, 0xc8e0f0]],
    liquid: { kind: 'water', level: 0 },
  },
  city: {
    mean: 30,
    ground: [[0x8a8a86, 0xa8a49a, 0x5a5a58], [0x7e8288, 0x9ea4aa, 0x50545a]],
    skies: [[0x4a6a90, 0xc0c4c4], [0x5a6680, 0xd0c8b8]],
    liquid: null,
  },
  // Living ground: violet flesh on the lows, deep green growth on the swells, the steep faces a darker bruise.
  alien: {
    mean: 64, low: 8, high: 177,
    ground: [[0x4a2a5e, 0x2e5a3a, 0x281a34], [0x3a2450, 0x355e2c, 0x1e1428], [0x52305a, 0x24503e, 0x2a1830]],
    // Dusk skies of the Bloom's own colours: violet over violet, deep green over green, deep green over violet.
    skies: [[0x221a46, 0x7e5a9a], [0x183622, 0x4e8a6c], [0x183428, 0x7e5c9c]],
    liquid: null,
  },
  // Lower peaks than a rocky world's, of grey rock broken into ledges, their valley floors wide and level, its sun never high: where its
  // wood grows is gen/woods.js's.
  forest: {
    mean: 65, low: 34, high: 259, sun: [18, 32],
    ground: [[0x55692f, 0x78804a, 0x56574f], [0x5f7034, 0x8a8856, 0x5a584e], [0x4b6638, 0x6e7c50, 0x4e5250]],
    skies: [[0x3a70b8, 0xc4d6de], [0x4a78ae, 0xd8d6c6], [0x3f74a8, 0xcadcd8]],
    liquid: null,
  },
  // The Breaking Shore (SHORE): sand, what grows inland, rock; its sky and its light are render/shore/'s.
  shore: {
    mean: 0,
    ground: [[0xb8a596, 0x5c7a4c, 0x7d7f8c]],
    skies: [[0x4458c8, 0xe0a8b4]],
    liquid: { kind: 'water', level: 0 },
  },
  // A gas giant (GAS): no ground at all but the sea of cloud, whose level its mean is. Tones: umber, the belts between, cream.
  gas: {
    mean: 0,
    ground: [[0x86604c, 0xc79a70, 0xf2e2c6]],
    skies: [[0x5b4a58, 0xd8b48a]],
    liquid: null,
  },
};

/** Always just after sunrise on the Breaking Shore: the way to its sun, low over the sea. */
export const SHORE_SUN = Object.freeze([0.8219, 0.2706, -0.5012]);

const DEG = Math.PI / 180;
const EPS = 2; // the normal's finite difference
/** Smoothstep: 0 below `a`, 1 above `b`, easing between. */
export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const LEDGE = 34; // how far apart a forest world's ledges are, up its hills

/** The ground palettes ([low, high, steep]) `biome` picks from; a planet of that type wears one of them too. */
export const groundPalettes = (biome) => BIOME[biome].ground;

/**
 * The surface for `seed` and `biome`: its sky, ground colours (palette `ground` of the biome's, matching the planet
 * seen from space, or the seed's pick), liquid, sun and overlay (see overlays.js; null for none). A river brings
 * its water to a biome with no liquid of its own.
 */
export function planSurface(seed, biome, ground = null) {
  const kind = BIOME[biome];
  if (!kind) throw new Error(`unknown biome '${biome}'`);
  const r = createRng(seed).fork('surface');
  const [zenith, horizon] = r.pick(kind.skies);
  const picked = r.pick(kind.ground); // drawn either way, so the sun and wind are the same for every palette
  const colors = (ground === null ? picked : kind.ground[ground]).slice();
  const plan = {
    seed, biome, sky: { zenith, horizon }, ground: colors,
    liquid: kind.liquid ? { ...kind.liquid } : null,
    sunElevation: r.range(...(kind.sun ?? [25, 60])) * DEG, sunAzimuth: r.range(0, 360) * DEG, wind: r.range(0, 360) * DEG,
    overlay: null,
  };
  if (biome === SHORE) {
    const shore = planShore(seed), [x, y, z] = SHORE_SUN;
    return Object.assign(plan, { shore, land: shore.land, sunElevation: Math.asin(y), sunAzimuth: Math.atan2(x, z) });
  }
  let own = null; // the biome's own ground, built only if the overlay asks its height
  const heightAt = (x, z) => (own ??= createTerrain(plan)).heightAt(x, z);
  plan.overlay = planOverlay(seed, biome, { ground: { low: kind.low, high: kind.high }, liquid: kind.liquid, heightAt });
  if (plan.overlay?.kind === 'river' && !kind.liquid) plan.liquid = { kind: 'water', level: plan.overlay.level };
  return plan;
}

/** `plan` (planSurface's) without an overlay that reshapes the ground, and what liquid that brought: a battlefield is laid on the land as it is. */
export function withoutShaping(plan) {
  if (!SHAPING.includes(plan.overlay?.kind)) return plan;
  return { ...plan, overlay: null, liquid: BIOME[plan.biome].liquid && { ...BIOME[plan.biome].liquid } };
}

/** What the ground of each biome never comes higher than: its shape in createTerrain with every noise in it at its most, which is 1. */
const MOST = Object.freeze({ rocky: 370, ice: 75, desert: 213, lava: 90, ocean: 210, city: 54, forest: 259, gas: BIOME.gas.mean, alien: 177 });

const PAD_CELL = 128; // the side of a cell of the pads' grid (see padGrid)
const NO_PADS = Object.freeze([]);

/**
 * `(x, z) => the pads that may reach (x, z)`, for one pad or more: the pads filed by the cells of a grid (PAD_CELL
 * square, over the box their reaches span) that each one's reach (radius and rim) meets, each cell's in the pads' own
 * order, as they level in turn. A pad left out of a cell cannot reach a point in it, so a sample tests only the few
 * near it and levels to what testing them all gives.
 */
function padGrid(pads) {
  const reach = (p) => p.radius + p.rim;
  const x0 = Math.min(...pads.map((p) => p.x - reach(p))), z0 = Math.min(...pads.map((p) => p.z - reach(p)));
  const cell = (v, v0) => Math.floor((v - v0) / PAD_CELL);
  const cols = Math.max(...pads.map((p) => cell(p.x + reach(p), x0))) + 1, rows = Math.max(...pads.map((p) => cell(p.z + reach(p), z0))) + 1;
  const cells = Array.from({ length: cols * rows }, () => []);
  for (const p of pads) {
    for (let j = cell(p.z - reach(p), z0); j <= cell(p.z + reach(p), z0); j++) {
      for (let i = cell(p.x - reach(p), x0); i <= cell(p.x + reach(p), x0); i++) cells[j * cols + i].push(p);
    }
  }
  return (x, z) => {
    const i = cell(x, x0), j = cell(z, z0);
    return i >= 0 && j >= 0 && i < cols && j < rows ? cells[j * cols + i] : NO_PADS; // NaN, no point, is in no cell
  };
}

/**
 * The heightfield for a plan (see planSurface): heights, the surface over them, normals, the liquid, the ceiling.
 * The height is the biome's noise, the plan's overlay laid over it (or a plan's own `land(x, z)`: your base's, see
 * gen/baseplan.js, and the Breaking Shore's, see shore.js), then the pads: each of `pads` ({ x, z, radius,
 * rim, level }, kept as `pads`) levels the ground: flat at `level` out to `radius`, blending back to the ground over
 * the `rim` past it. `field`: a battlefield laid over all of that (see battlefield.js), or null.
 */
export function createTerrain(plan, pads = [], field = null) {
  const r = createRng(plan.seed).fork('terrain');
  const n1 = createNoise3D(r.fork('a')), n2 = createNoise3D(r.fork('b'));
  /** Gradient noise's fractal sum (core/noise.js `fbm3`, over the ground); where it can only come to less than `least`, `least`, as soon as that is sure. */
  function f(noise, x, z, scale, octaves, least = -Infinity) {
    const u = x / scale, v = z / scale, most = 2 - 2 ** (1 - octaves), sure = least * most - 1e-9;
    let sum = 0, amp = 1, freq = 1, norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += amp * noise(u * freq, 0.37 * freq, v * freq);
      norm += amp;
      if (sum + most - norm < sure) return least; // (no octave to come is more than its share)
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  }
  const windX = Math.cos(plan.wind), windZ = Math.sin(plan.wind);

  const SHAPES = {
    rocky(x, z) {
      const base = f(n1, x, z, 900, 4);
      const ridge = 1 - Math.abs(f(n2, x, z, 420, 5));
      let h = 40 + 330 * ridge * ridge * smooth(-0.25, 0.45, base);
      const canyon = Math.abs(f(n2, x + 5000, z, 700, 3));
      if (canyon < 0.06) h -= 140 * (1 - canyon / 0.06) ** 2;
      return h;
    },
    ice(x, z) {
      let h = 30 + 45 * f(n1, x, z, 600, 4);
      const crevasse = Math.abs(f(n2, x, z, 260, 3));
      if (crevasse < 0.03) h -= 70 * (1 - crevasse / 0.03);
      return h;
    },
    desert(x, z) {
      const u = (x * windX + z * windZ) / 55 + 4 * f(n1, x, z, 500, 3);
      let h = 10 + 28 * (1 - Math.abs(Math.sin(u))) * (0.6 + 0.4 * f(n1, x + 3000, z, 800, 2));
      const mesa = f(n2, x, z, 700, 4, 0.3); // (most of it is flat, and a fight asks for a height hundreds of times a step)
      h += 150 * smooth(0.3, 0.36, mesa) + 25 * smooth(0.5, 0.55, mesa); // a plateau with a step on top
      return h;
    },
    lava(x, z) {
      return 22 + 55 * f(n1, x, z, 650, 5) + 25 * (1 - Math.abs(f(n2, x, z, 300, 3))) - 12;
    },
    ocean(x, z) {
      const island = f(n1, x, z, 800, 5);
      return -60 + 230 * island + 40 * smooth(0.25, 0.5, island) * f(n2, x, z, 150, 3);
    },
    city(x, z) { // broad plains of gentle relief, built on
      return 30 + 18 * f(n1, x, z, 900, 3) + 6 * f(n2, x, z, 250, 2);
    },
    forest(x, z) {
      const floor = 44 + 10 * f(n2, x + 5000, z, 210, 1), high = smooth(-0.02, 0.6, f(n1, x, z, 900, 3));
      if (high === 0) return floor; // (half of it is: a height is asked for some 100,000 times as a planet loads)
      const ridge = 1 - Math.abs(f(n2, x, z, 420, 4)), hill = 205 * ridge * ridge * high;
      if (hill < 14) return floor + hill;
      // Its hills are broken: cut by gullies down their sides, and standing in ledges, of no one height all round.
      const broken = smooth(14, 60, hill), cut = hill * (1 - 0.3 * broken * smooth(0.34, 0, Math.abs(f(n1, x + 3000, z, 120, 1))));
      const at = cut / LEDGE + 0.9 * f(n2, x, z + 7000, 260, 1), step = Math.floor(at), stood = step + smooth(0.42, 0.92, at - step);
      return floor + cut + 0.8 * broken * Math.min(0, stood - at) * LEDGE;
    },
    gas: () => BIOME.gas.mean, // the level of its cloud, whatever its billows show
    alien(x, z) { // living ground: broad swells, folded on the high ground into soft ridges like grown tissue
      const swell = smooth(-0.4, 0.6, f(n1, x, z, 700, 4));
      const fold = 1 - Math.abs(f(n2, x, z, 260, 4));
      return 20 + 70 * swell + 75 * fold * fold * fold * swell + 12 * f(n2, x + 4000, z, 90, 2);
    },
  };

  const shape = plan.land ?? (plan.overlay ? overlaid(plan.overlay, SHAPES[plan.biome]) : SHAPES[plan.biome]);
  const padsAt = pads.length === 0 ? null : padGrid(pads);
  const padded = !padsAt ? shape : (x, z) => {
    let h = shape(x, z);
    for (const p of padsAt(x, z)) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.radius + p.rim) h = p.level + (h - p.level) * smooth(p.radius, p.radius + p.rim, d);
    }
    return h;
  };
  const laid = field?.over(padded, Math.max(plan.highest ?? (plan.land || SHAPING.includes(plan.overlay?.kind) ? Infinity : MOST[plan.biome]), ...pads.map((p) => p.level))), heightAt = laid ? laid.heightAt : padded;
  const { liquid } = plan;
  const liquidAt = (x, z) => (liquid && liquid.level > heightAt(x, z) ? liquid : null);
  const mean = plan.mean ?? BIOME[plan.biome].mean;
  return {
    plan,
    pads,
    field,
    heightAt,
    liquidAt,
    /** The ground's height, or the liquid's where it lies over the ground. */
    surfaceAt: (x, z) => {
      const h = heightAt(x, z);
      return liquid && liquid.level > h ? liquid.level : h;
    },
    /** The surface's outward normal at (x, z): the ground's slope, or straight up over liquid. */
    normalAt(x, z, out) {
      if (liquidAt(x, z)) return out.set(0, 1, 0);
      const dx = heightAt(x + EPS, z) - heightAt(x - EPS, z), dz = heightAt(x, z + EPS) - heightAt(x, z - EPS);
      return out.set(-dx, 2 * EPS, -dz).normalize();
    },
    mean,
    /** What nothing of the surface is higher than, where the plan says. */
    highest: plan.highest ?? Infinity,
    /** …and nothing of it from (x0, z0) to (x1, z1): the same all over, but for a battlefield's strip (battlefield.js `over`) and a base's fight (sim/basestands.js), which know it square by square. */
    highestIn: laid ? (x0, z0, x1, z1) => Math.max(laid.highestIn(x0, z0, x1, z1), liquid ? liquid.level : -Infinity) : () => plan.highest ?? Infinity,
    /** The level of a gas giant's sea of cloud, which your ship and your shots go through (see sim/gasgiant.js), or null. */
    cloud: plan.biome === GAS ? mean : null,
    ceiling: mean + SURFACE.ceiling,
  };
}
