// A sector as plain data. The seed picks one of five environments (a sixth, the rogues' space, is only ever asked for); the
// environment's recipe decides the rock field, any wreck hulks, the planets and
// star around it, the sky, and a nebula's fog and clouds.
import { createRng } from '../core/rng.js';
import { planField, FIELD_RADIUS } from './field.js';
import { planHulks, hulkSpheres } from './hulks.js';
import { planRogueSpace } from './roguespace.js';
import { planSatellites } from './satellites.js';
import { len, dot, dist, add, scale, normalize, unitVector, basis } from './geom.js';
import { BIOMES, GAS, SHORE, WILDS, groundPalettes } from './terrain.js';

export { FIELD_RADIUS, CLEAR_RADIUS, ROCK_EXTENT, MIN_R } from './field.js';

/** In Tab+N order. */
export const ENVIRONMENTS = ['belt', 'ringed', 'corona', 'nebula', 'wrecks'];
/** The rogues' space (see roguespace.js): dealt by no seed, so it is none of ENVIRONMENTS. */
export const ROGUE_SPACE = 'rogue';
export const ENVIRONMENT_NAMES = {
  belt: 'Asteroid belt', ringed: 'Ringed giant', corona: 'Star corona', nebula: 'Nebula', wrecks: 'Wreck field', [ROGUE_SPACE]: 'Rogue space',
};
const WEIGHTS = { belt: 0.3, ringed: 0.175, corona: 0.175, nebula: 0.175, wrecks: 0.175 };

/** The environment after `env` in Tab+N order, wrapping round. */
export const nextEnvironment = (env) => ENVIRONMENTS[(ENVIRONMENTS.indexOf(env) + 1) % ENVIRONMENTS.length];

export const ROCK_MATERIALS = ['rock', 'ice', 'metal', 'carbon'];
/** Per environment: how many rocks to try for, the largest, the field shapes and materials it picks from (repeats weight a pick). */
export const RECIPES = {
  belt: { count: [200, 300], maxRadius: 45, shapes: ['disc', 'clusters'], materials: ['rock', 'metal', 'ice'] },
  ringed: { count: [260, 340], maxRadius: 28, shapes: ['slab'], materials: ['ice', 'ice', 'ice', 'rock'] },
  corona: { count: [50, 90], maxRadius: 45, shapes: ['sparse'], materials: ['carbon', 'metal'] },
  nebula: { count: [120, 180], maxRadius: 45, shapes: ['clusters'], materials: ['rock', 'ice', 'carbon'] },
  wrecks: { count: [90, 140], maxRadius: 14, shapes: ['debris'], materials: ['metal', 'carbon'] },
};
const MOON_CHANCE = { belt: 0.4, ringed: 0.4 };
const CLOUDS = 24; // drifting cloud banks in a nebula

/** A star's heat reaches this many star radii from its centre. */
export const STAR_HEAT_RANGE = 1.6;
/** Planet rings span these multiples of the planet's radius. */
export const RING_INNER = 1.35;
export const RING_OUTER = 2.3;
/**
 * A sector's arena: past its radius from its centre enemies and wingmen are turned back, and you can go no farther
 * (softedge.js). A sector's own is its plan's `arena`; this is every sector's but a fleet battle's, which is BATTLE_ARENA_RADIUS.
 */
export const ARENA_RADIUS = 1600;
export const BATTLE_ARENA_RADIUS = 2600;
/** A planet's atmosphere reaches this many of its radii from its centre; diving into it descends to the surface. */
export const ATMOSPHERE_SHELL = 1.15;
/** How far from planet `p`'s centre its atmosphere starts. */
export const shellOf = (p) => p.shell ?? p.radius * ATMOSPHERE_SHELL;
const DESCENT_EDGE = 200; // a descent planet's atmosphere starts at least this far inside the arena
const TRIES = 20;
/** The sector a planet sector's descent planet may first be a city from, and how often it is one. */
export const CITY_FROM = 5;
const CITY_ODDS = 1 / 6;
/** The sector a planet of the wild kinds may first be a gas giant from, and how often one is. */
export const GAS_FROM = 5;
const GAS_ODDS = 1 / 8;
/** The sector a planet of the wild kinds may first be a forest from, and how often one that is no gas giant is. */
export const FOREST_FROM = 3;
const FOREST_ODDS = 1 / 8;

/**
 * The biome after `biome` in BIOMES at run sector `sector` (debug `L` on a surface): round them in turn, past the city
 * before CITY_FROM, where no sector plans one (a city there has no district target unlocked to stand).
 */
export function nextBiome(biome, sector) {
  const biomes = BIOMES.filter((b) => b !== 'city' || sector >= CITY_FROM);
  return biomes[(biomes.indexOf(biome) + 1) % biomes.length];
}

// A gas giant's palettes; a planet with a surface wears one of its biome's ground palettes (see groundPalettes).
const GAS_COLORS = [[0xd9a066, 0xa8623a, 0xf2d6a2], [0x6fa3c9, 0x2f5c8a, 0xbfe0f0], [0xb58fd1, 0x5e3f8a, 0xe7d3f2], [0xc97f6a, 0x7a3b33, 0xf0c2a8]];
export const STAR_COLORS = [0xfff1d6, 0xffd27a, 0xffa552, 0xff7a4a, 0xcfe0ff];
export const NEBULA_COLORS = [
  [0x3a1c71, 0xd76d77], [0x0f3b5f, 0x2fb7a8], [0x5b1a3a, 0xff8a3d], [0x1b2a6b, 0x9a5cff], [0x123a2e, 0x7fd36b],
  [0x2b0f3a, 0x46c3d6], [0x3d2a10, 0xe0b060], [0x0b1f3d, 0xd65a9c],
];

function checkEnvironment(env) {
  if (env !== ROGUE_SPACE && !ENVIRONMENTS.includes(env)) throw new Error(`unknown environment '${env}'`);
}

/** The environment `seed` picks for its own sector. */
export function environmentOf(seed) {
  let x = createRng(seed).fork('environment').next();
  for (const env of ENVIRONMENTS) {
    x -= WEIGHTS[env];
    if (x < 0) return env;
  }
  return ENVIRONMENTS[ENVIRONMENTS.length - 1];
}

// Each seed misses a given environment with odds of at most 0.825, so this many misses in a row never happen.
const SEED_SEARCH = 1000;

/** The first seed from `start` on whose own sector is `environment`, so a sector reached by Tab+N comes back from its seed alone. */
export function seedFor(environment, start) {
  checkEnvironment(environment);
  for (let i = 0; i < SEED_SEARCH; i++) {
    const seed = (start + i) >>> 0;
    if (environmentOf(seed) === environment) return seed;
  }
  throw new Error(`no ${environment} seed within ${SEED_SEARCH} of ${start}`);
}

/** Straight up, leaning `lo`–`hi` toward a random horizontal direction. */
function leaningUp(r, lo, hi) {
  const a = r.range(0, Math.PI * 2), k = r.range(lo, hi);
  return normalize([Math.cos(a) * k, 1, Math.sin(a) * k]);
}

/** A direction for a big body, kept nearer the field's plane so bodies frame the view, and away from `avoid` if it can be. */
function bodyDirection(r, avoid = null) {
  let dir;
  for (let i = 0; i < TRIES; i++) {
    dir = unitVector(r);
    dir[1] *= 0.5;
    dir = normalize(dir);
    if (!avoid || dot(dir, avoid) <= 0.5) break;
  }
  return dir;
}

/** How far out a body reaches: a ringed planet's rings, else its surface. */
const reach = (body) => body.radius * (body.rings ? RING_OUTER : 1);

/** The smallest gap between `body` and any of `others`, rings included (negative when they overlap). */
const clearance = (body, others) => Math.min(Infinity, ...others.map((o) => dist(o.pos, body.pos) - reach(o) - reach(body)));

/**
 * A planet of `type`: a gas giant in one of its palettes, a world with a surface in its biome's palette `ground`.
 * `moon` marks the small ones beside a planet (see moon).
 */
function planet(r, type, rings, axis) {
  const radius = type === 'gas' ? r.range(500, 650) : r.range(380, 520);
  if (type === 'gas') return { type, radius, pos: null, colors: r.pick(GAS_COLORS).slice(), ground: null, rings, axis, moon: false };
  const palettes = groundPalettes(type), ground = r.int(0, palettes.length - 1);
  return { type, radius, pos: null, colors: palettes[ground].slice(), ground, rings, axis, moon: false };
}

/** A planet of any type just beyond the field (`field` in radius), away from `avoid` if it can be. */
function scenicPlanet(r, field, avoid = null) {
  const type = r.pick(['rocky', 'ice', 'gas', ...WILDS.slice(2)]);
  const p = planet(r, type, r.chance(type === 'gas' ? 0.7 : 0.15), leaningUp(r, 0.2, 0.6));
  p.pos = scale(bodyDirection(r, avoid), field + p.radius + r.range(100, 500));
  return p;
}

/**
 * A ringed gas giant whose rings are parallel to the debris disc (normal `n`), far enough out that they never reach
 * over the field. It sits 8–16° above or below the disc's plane: from inside a ring plane the rings are edge-on and
 * vanish, so the slant is what lets the player see them.
 */
function ringedGiant(r, n, field) {
  const p = planet(r, 'gas', true, n);
  const [u, w] = basis(n);
  const a = r.range(0, Math.PI * 2);
  const dir = add(scale(u, Math.cos(a)), scale(w, Math.sin(a)));
  const across = field + p.radius * RING_OUTER + r.range(80, 300);
  const slant = (r.range(8, 16) * Math.PI) / 180;
  p.pos = add(scale(dir, across), scale(n, across * Math.tan(slant) * (r.chance(0.5) ? 1 : -1)));
  return p;
}

/** A small moon beside `host`, outside its rings and the field (`field` in radius); null if none fits. */
function moon(r, host, field) {
  const m = planet(r, r.pick(['rocky', 'ice']), false, leaningUp(r, 0.2, 0.6));
  m.radius = r.range(70, 150);
  m.moon = true;
  for (let i = 0; i < TRIES; i++) {
    const d = host.radius * (host.rings ? RING_OUTER + 0.3 : 1.5) + m.radius + r.range(60, 260);
    const pos = add(host.pos, scale(unitVector(r), d));
    if (len(pos) > field + m.radius + 40) {
      m.pos = pos;
      return m;
    }
  }
  return null;
}

/** A scenery star beyond the planets and the field (`field` in radius): the clearest of up to TRIES placements. */
function scenicStar(r, planets, field) {
  const radius = r.range(260, 420), color = r.pick(STAR_COLORS);
  const avoid = planets.length ? normalize(planets[0].pos) : null;
  let best = null, bestGap = -Infinity;
  for (let i = 0; i < TRIES; i++) {
    const star = { radius, pos: scale(bodyDirection(r, avoid), field + radius + r.range(400, 900)), color };
    const gap = clearance(star, planets);
    if (gap > bestGap) { best = star; bestGap = gap; }
    if (gap > 0) break;
  }
  return best;
}

/**
 * A big star whose heat edge reaches 550–750 from the spawn in a field FIELD_RADIUS in radius (as much further out in a
 * larger `field`): inside the field, clear of the spawn point.
 */
function coronaStar(r, field) {
  const radius = r.range(500, 700);
  const edge = r.range(Math.max((550 * field) / FIELD_RADIUS, field + radius + 20 - STAR_HEAT_RANGE * radius), (750 * field) / FIELD_RADIUS);
  return { radius, pos: scale(bodyDirection(r), edge + STAR_HEAT_RANGE * radius), color: r.pick(STAR_COLORS) };
}

function planBodies(r, environment, field) {
  const planets = [];
  let normal = null, star;
  if (environment === 'corona') {
    star = coronaStar(r, field);
    if (r.chance(0.5)) {
      const p = scenicPlanet(r, field, normalize(star.pos));
      if (clearance(p, [star]) > 0) planets.push(p);
    }
    return { planets, star, normal };
  }
  if (environment === 'ringed') {
    normal = leaningUp(r, 0.15, 0.7);
    planets.push(ringedGiant(r, normal, field));
  } else if (environment !== 'nebula') {
    planets.push(scenicPlanet(r, field));
  }
  if (planets.length && r.chance(MOON_CHANCE[environment] ?? 0)) {
    const m = moon(r, planets[0], field);
    if (m) planets.push(m);
  }
  star = scenicStar(r, planets, field);
  return { planets, star, normal };
}

/** A hex colour `t` of the way from `a` to `b`, scaled by `k` (at most 1). */
function mixHex(a, b, t, k) {
  const channel = (shift) => Math.round((((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) * k);
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

/** Soft cloud banks scattered through and just past the field (`field` in radius). */
function planClouds(r, field) {
  return Array.from({ length: CLOUDS }, () => {
    const pos = scale(unitVector(r), field * 1.1 * Math.cbrt(r.next()));
    pos[1] *= 0.5;
    return { pos, radius: r.range(140, 320), tint: r.next(), opacity: r.range(0.1, 0.22), spin: r.range(-0.02, 0.02) };
  });
}

/** How far planet `p` stays clear of the star's heat, and with its rings of the star and the other `planets` (theirs included). */
function bodyGap(p, planets, star) {
  let gap = Math.min(dist(p.pos, star.pos) - p.radius - star.radius * STAR_HEAT_RANGE, clearance(p, [star]));
  for (const o of planets) if (o !== p) gap = Math.min(gap, clearance(p, [o]));
  return gap;
}

/**
 * A planet (not a moon: its sky is too thin to hide the way down) with a surface whose atmosphere starts DESCENT_EDGE
 * inside the `arena` (its radius), clear of the other bodies.
 */
const descendable = (p, planets, star, arena) => !p.moon && WILDS.includes(p.type) && len(p.pos) - p.radius * ATMOSPHERE_SHELL <= arena - DESCENT_EDGE
  && bodyGap(p, planets, star) > 0;

/**
 * The planet a planet sector descends to: the first of `planets` that is descendable, else a new one from `r`,
 * away from the star, the clearest of up to TRIES placements, added to `planets`. Its index.
 */
function descentPlanet(r, planets, star, field, arena) {
  const found = planets.findIndex((p) => descendable(p, planets, star, arena));
  if (found >= 0) return found;
  let best = null, bestGap = -Infinity;
  for (let i = 0; i < TRIES; i++) {
    const p = planet(r, r.pick(WILDS), r.chance(0.15), leaningUp(r, 0.2, 0.6));
    p.pos = scale(bodyDirection(r, normalize(star.pos)), field + p.radius + r.range(100, 400));
    const gap = bodyGap(p, planets, star);
    if (gap > bestGap) { best = p; bestGap = gap; }
    if (gap > 0) break;
  }
  planets.push(best);
  return planets.length - 1;
}

/**
 * The sector for `seed`; `environment` (one of ENVIRONMENTS) overrides the seed's pick. With `descent` (a planet
 * sector), `descent` is the index of the planet it descends to (see descentPlanet), drawn apart from the rest so the
 * sector is otherwise the same; without, null. With `alien` (a sector the Bloom holds or borders: see sim/territory.js
 * bloomIn) the descent planet is the alien world, the Bloom's; else from sector CITY_FROM (`sector`, the run's sector
 * number; 0 outside a run) it is a city one time in six; after that, from sector GAS_FROM, one of the wild kinds is a
 * gas giant one time in eight; and last, from FOREST_FROM, one still wild is a forest one time in eight. Each is drawn from
 * a fork of its own, so nothing else changes.
 * Its derelict satellites (see satellites.js) come from a fork of their own too, twice as many with `salvage`.
 *
 * `arena` is the sector's arena radius (ARENA_RADIUS, or BATTLE_ARENA_RADIUS for a fleet battle). The field's radius,
 * `field`, grows with it, and the rocks, hulks, derelicts, clouds and bodies are placed over and beyond that field as
 * they are over a default one; their counts do not grow, so a larger sector's field is thinner and costs what a
 * default one does. The draws are the same, so a default sector is unchanged.
 */
export function planSector(seed, environment = null, options = {}) {
  if (environment === ROGUE_SPACE) return rogueSector(seed, options);
  return dealtSector(seed, environment, options);
}

function dealtSector(seed, environment, { descent = false, sector = 0, salvage = false, arena = ARENA_RADIUS, alien = false }) {
  if (environment !== null) checkEnvironment(environment);
  const root = createRng(seed);
  const env = environment ?? environmentOf(seed);
  const field = (FIELD_RADIUS * arena) / ARENA_RADIUS;
  const { planets, star, normal } = planBodies(root.fork('bodies'), env, field);
  const descentIndex = descent ? descentPlanet(root.fork('descent'), planets, star, field, arena) : null;
  /** The descent planet turned to `type` in one of its palettes, when `fork`'s first draw falls under `odds`. */
  const turn = (type, fork, odds) => {
    const r = root.fork(fork);
    if (!r.chance(odds)) return false;
    const palettes = groundPalettes(type), ground = r.int(0, palettes.length - 1);
    planets[descentIndex] = { ...planets[descentIndex], type, colors: palettes[ground].slice(), ground };
    return true;
  };
  if (descent && alien) turn('alien', 'alien', 1);
  else if (descent && sector >= CITY_FROM) turn('city', 'city', CITY_ODDS);
  if (descent && sector >= GAS_FROM && WILDS.includes(planets[descentIndex].type)) turn(GAS, 'gas giant', GAS_ODDS);
  if (descent && sector >= FOREST_FROM && WILDS.includes(planets[descentIndex].type)) turn('forest', 'forest', FOREST_ODDS); // the last draw of all, so every other planet stays as it was
  const wr = root.fork('wrecks');
  const wrecks = env === 'wrecks' ? planHulks(wr, wr.int(3, 6), field) : [];

  const fr = root.fork('field');
  const recipe = RECIPES[env];
  const count = fr.int(recipe.count[0], recipe.count[1]);
  const shape = fr.pick(recipe.shapes);
  const material = fr.pick(recipe.materials);
  const asteroids = planField(fr, { count, maxRadius: recipe.maxRadius, shape, normal, hulks: hulkSpheres(wrecks), field });

  const nr = root.fork('nebula');
  const nebula = { colors: nr.pick(NEBULA_COLORS).slice(), density: env === 'nebula' ? nr.range(0.75, 1) : nr.range(0.4, 0.9) };

  // A nebula's gas: fog in a darkened mix of its sky colours, and cloud banks in those colours.
  const gr = root.fork('fog');
  const fog = env === 'nebula' ? { color: mixHex(nebula.colors[0], nebula.colors[1], 0.35, 0.45), density: gr.range(0.0026, 0.0034) } : null;
  const clouds = env === 'nebula' ? planClouds(gr, field) : [];

  const satellites = planSatellites(root.fork('satellites'), env, {
    rocks: asteroids, hulks: hulkSpheres(wrecks), normal, clouds, star, heat: star.radius * STAR_HEAT_RANGE, salvage, field,
  });

  return { seed, environment: env, arena, shape, material, asteroids, wrecks, planets, star, nebula, fog, clouds, satellites, descent: descentIndex };
}

/** Its sun, far off on the side the mockup's light comes from: it lights the wrecks and warms nobody. */
const ROGUE_SUN = { radius: 300, pos: [5200, 3400, 2600], color: 0xfff1d6 };

/**
 * The world under it, the Breaking Shore's: `wide` the sine of half its width as its sky shows it from the middle (render/roguesky.js, which
 * paints it: `painted`, nothing draws the body), `under` how far below that its ground lies, and its atmosphere `into` below: in reach from
 * anywhere in the arena, and none of the litter in it.
 */
export const ROGUE_WORLD = Object.freeze({ way: Object.freeze(normalize([-0.156, -0.934, -0.322])), wide: 0.925, under: 2400, into: 1350 });
function rogueWorld() {
  const { way, wide, under, into } = ROGUE_WORLD, far = under / (1 - wide), [colors] = groundPalettes(SHORE);
  return { type: SHORE, radius: far * wide, shell: far - into, pos: scale(way, far), colors: colors.slice(), ground: 0, rings: false, axis: [0, 1, 0], moon: false, painted: true };
}

/**
 * The rogues' space of `seed`: no rock and no derelict, but `litter` (see roguespace.js), whose loose pieces are its
 * `asteroids`, each with what it is as `litter` (`{ kind, turn, size, half, tint }`). The world under it is a planet of it where the sector goes down to one (`descent`).
 */
function rogueSector(seed, { arena = ARENA_RADIUS, descent = false }) {
  const root = createRng(seed), litter = planRogueSpace(root.fork('rogue space'), arena);
  const asteroids = litter.ships.flatMap((ship) => ship.scrap.map(({ pos, radius, ...thing }) => ({ pos, radius, axis: [0, 1, 0], spin: 0, variant: null, litter: { ...thing, tint: ship.tint } })));
  return {
    seed, environment: ROGUE_SPACE, arena, shape: 'litter', material: 'metal', asteroids, wrecks: [], litter, planets: descent ? [rogueWorld()] : [], star: { ...ROGUE_SUN, pos: ROGUE_SUN.pos.slice() },
    nebula: { colors: [0x14265c, 0x4a63b8], density: 0.6 }, fog: null, clouds: [], satellites: [], descent: descent ? 0 : null,
  };
}

/** A sector's `plan` with only the rocks, derelicts and hulks `kept({ pos, radius })` keeps: a hulk goes whole. */
export const thinned = (plan, kept) => ({
  ...plan,
  asteroids: plan.asteroids.filter(kept),
  satellites: plan.satellites.filter(kept),
  wrecks: plan.wrecks.filter((w) => hulkSpheres([w]).every(kept)),
});
