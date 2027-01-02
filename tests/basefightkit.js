// A fight over your base for the tests (see src/sim/basefight.js).
import { GARAGE } from '../src/gen/garageplan.js';
import { createRun, crossLeg, sectorOptions } from '../src/sim/run.js';
import { SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { ZONES, allowed, newBase } from '../src/sim/base.js';
import { LOTS, SPOTS } from '../src/gen/baseplan.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { createSim } from '../src/sim/world.js';
import { BULWARK, STERN } from '../src/sim/bulwark.js';

/** The four kinds of pilot, by side, and the navy that comes for each one's base here. */
export const PILOTS = Object.freeze([['compact', 'hegemony'], ['hegemony', 'compact'], ['bloom', 'compact'], [null, 'hegemony']]);

/** A base with whole walls at `wall` and `guns` (`{ spot: id or [id, level] }`) beside the two it starts with. */
export function baseWith(guns = {}, { wall = 1, free = true } = {}) {
  const base = newBase();
  if (!free) base.spots = {};
  for (let i = 1; i <= 8; i++) if (wall) base.walls[i] = { level: wall };
  for (const [at, g] of Object.entries(guns)) {
    const [id, level] = [g].flat();
    base.spots[at] = { id, level: level ?? 1 };
  }
  return base;
}

/** What a Garage at III is filled with to measure it: six light, one heavy and four, three heavy; a tank and a flak tank, for what one of level I holds; and nothing, for what the building does by itself. */
export const GARAGE_LOADS = Object.freeze({ light: ['tank', 'flaktank', 'rack', 'siegegun', 'tank', 'rack'], mixed: ['shield', 'tank', 'flaktank', 'rack', 'siegegun'], heavy: ['shield', 'arcgun', 'greatrockets'], pair: ['tank', 'flaktank'], empty: [] });
/** `base` with a Garage and its bay at `level`, and the vehicles of GARAGE_LOADS[load] at `cars`, whole and ready. */
export const withLoad = (base, load, level = 3, cars = level) => ({ ...base, lots: { ...base.lots, [GARAGE.id]: { id: 'garage', level, bay: level } }, vehicles: GARAGE_LOADS[load].map((id) => ({ id, make: 'compact', level: cars })) });
/** `base` with an outpost at `level` on each of `sides`. */
export const withPosts = (base, sides = ['west', 'north', 'east', 'south'], level = 1) => ({ ...base, posts: Object.fromEntries(sides.map((side) => [side, { level }])) });

/** The attack of `size` by `by` on `base` met by a pilot of `side`, invincible, at `sector`. `posts`: the outposts it goes for, in turn (baseattack.js drawPosts). `quiet`: nothing comes: the test brings it. `kind`: 'ground', 'space', or 'both': on the ground, or with `above` over it, their cruiser over it. `destroyers: false`: their destroyer stays away. `land`: whose space the base is in (the run's territory: 'open', or 'rival', the attacker's own). */
export function baseSim({ above = false, ...o } = {}) {
  const leg = above || o.kind === 'space' ? 'space' : 'surface', { by, base, size, posts, quiet, kind, destroyers } = withDefaults(o);
  return simOf(runOf(o, leg), o, { by, base, size, posts, quiet, kind, destroyers });
}
const withDefaults = (o) => ({ seed: 1, sector: 8, side: 'compact', by: 'hegemony', base: BASE_STATES.fight, size: 'assault', posts: null, kind: 'ground', land: 'open', invincible: true, quiet: false, destroyers: true, ship: {}, loadout: null, ...Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) });
function runOf(o, leg) {
  const { seed, sector, side, by, base, size, kind, posts, land } = withDefaults(o);
  return { ...createRun(seed, [], Object.keys(SHIPS)[0], side), sector, planet: true, leg, twist: null, boss: null, territory: { kind: land, sides: [by] }, mix: { kind: 'solo' }, fight: { by, size, kind, posts }, base };
}
function simOf(run, o, fight) {
  const { seed, side, invincible, ship, loadout } = withDefaults(o), options = sectorOptions(run);
  const sim = createSim({ ...options, surface: run.leg === 'space' ? null : { biome: 'base' }, sector: { ...options.sector, fight: { ...options.sector.fight, ...fight } }, ...(loadout && { loadout }), ship: { ...shipStats({ ...startingProgress(seed), side }), ...ship } });
  sim.invincible = invincible;
  return sim;
}

// ---------- the bases the fight is measured with ----------

/** A base of `lots` (`{ building: level }`), walls all round at `wall`, the tower at `tower`, and `guns` as baseWith's, any at `level`, beside the free two. */
function built({ lots = {}, wall = 1, tower = null, level = 1, guns, ships = [] }) {
  const base = baseWith(Object.fromEntries(Object.entries(guns).map(([at, g]) => [at, [g].flat().length > 1 ? g : [g, level]])), { wall });
  Object.keys(lots).forEach((id, i) => { base.lots[LOTS[i].id] = { id, level: lots[id] }; });
  if (tower) base.tower = { level: tower };
  base.ships = ships.map((ship, look) => ({ ship, level, look }));
  return base;
}

/**
 * What the home-planet design's §4 table names: `start`, the two free guns alone; `walled`, those behind a whole wall at I, which guns on the wall need; `small`, Homes I with the free guns and four more, what a
 * pilot has by sector 5; `tenth`, §2's after a tenth run, two ships with it; `third`, all that Homes II allow, some of it improved, behind a
 * wall at II, and four ships; `full`, everything: twenty-six defences of all twelve kinds, sixteen ships, the wall, the tower and the buildings at III.
 */
export const BASES = Object.freeze({
  start: newBase(),
  walled: baseWith(),
  small: built({ lots: { homes: 1 }, guns: { w3: 'fieldgun', w5: 'fieldgun', o6: 'popup', i4: 'mortar' } }),
  tenth: built({ lots: { homes: 2, radar: 1, workshop: 1, power: 1, builders: 1 }, guns: { w3: 'fieldgun', w5: 'fieldgun', w8: 'fieldgun', o4: 'popup', w7: 'pointdef', i4: 'mortar', i7: 'battery', i1: 'generator' }, ships: ['wayfarer', 'interceptor'] }),
  third: built({
    lots: { homes: 2, radar: 2, workshop: 2, power: 1, builders: 1, hangar: 1 }, wall: 2, ships: ['wayfarer', 'interceptor', 'gunship', 'nightjar'],
    guns: { w2: ['fieldgun', 2], w4: ['fieldgun', 2], w6: 'fieldgun', w8: ['fieldgun', 2], w3: 'beamtower', w7: 'beamtower', w5: 'pointdef', o4: 'popup', o3: 'rocketcarrier', o6: 'popup', i1: 'generator', i3: 'mortar', i4: 'battery', i6: 'repairrig', i7: 'flakbattery', s2: 'smokegun' },
  }),
  full: built({
    lots: { homes: 3, hangar: 3, power: 3, workshop: 3, radar: 3, builders: 3, gunnery: 3, beacon: 3, medical: 3 }, wall: 3, tower: 3, level: 3,
    ships: Array.from({ length: 16 }, (_, i) => ['interceptor', 'gunship', 'wayfarer', 'mattock', 'nightjar', 'tendership'][i % 6]),
    guns: {
      s1: 'flak', s2: 'pointdef', s3: 'flak', s4: 'smokegun', i1: 'generator', i2: 'generator', i3: 'flakbattery', i4: 'mortar', i5: 'generator', i6: 'repairrig', i7: 'battery', i8: 'battery',
      w1: 'fieldgun', w2: 'beamtower', w3: 'beamtower', w4: 'beamtower', w5: 'beamtower', w6: 'beamtower', w7: 'beamtower', w8: 'fieldgun', o1: 'fieldgun', o2: 'rocketcarrier', o3: 'popup', o4: 'fieldgun', o5: 'rocketcarrier', o6: 'repairrig',
    },
  }),
});
/** Everything bought: BASES.full, and the Garage full too. (In space its vehicles have no part.) */
export const EVERYTHING = withLoad(BASES.full, 'light');
/** Everything built but its ships. */
export const BARE = { ...BASES.full, ships: [] };
/**
 * `base` with gun `id` at III on every spot, as many as may stand there: field guns where it may not, on the wall or past a limit of its own. One gun is not to be the
 * answer to everything (tests/basebandsships.test.js).
 */
export function allOf(id, base = BASES.full) {
  let left = LIMITED.includes(id) ? allowed(base, id) : Infinity;
  return { ...base, spots: Object.fromEntries(SPOTS.map((s) => [s.id, { id: ZONES[s.zone].includes(id) && left-- > 0 ? id : 'fieldgun', level: 3 }])) };
}
const LIMITED = Object.freeze(['beamtower', 'generator', 'repairrig']);
/** The base a pilot who has come as far as `sector` usually has. */
export const usualAt = (sector) => BASES[sector < 7 ? 'small' : sector < 11 ? 'tenth' : 'third'];

/** `base` with `n` more of defence `id` at `level`, each on the next free spot it may stand on, round the town in turn: on the wall only where the section stands, as in the shop. */
export function withMore(base, id, n, level = 1) {
  const free = SPOTS.filter((s) => ZONES[s.zone].includes(id) && !base.spots[s.id] && (s.zone !== 'wall' || base.walls[s.id.slice(1)])), spots = { ...base.spots };
  if (free.length < n) throw new Error(`no room for ${n} of ${id}`);
  for (let i = 0; i < n; i++) spots[free[Math.floor((i * free.length) / n)].id] = { id, level };
  return { ...base, spots };
}

/** The attack of `sim`, one fought in both places (src/sim/baseboth.js), gone on with in the other, as the run takes it there (run.js crossLeg), `o` as baseSim's; `also(record)` may change its record first. */
export function crossed(sim, o, also = () => {}) {
  const leg = sim.baseFight.inSpace ? 'surface' : 'space', run = crossLeg({ ...runOf(o, leg), fight: null }, sim, leg); // (only the record says what is fought, as by the debug key)
  also(run.both);
  return simOf(run, o, { quiet: withDefaults(o).quiet });
}

/** The fight a save opens whose run holds the record `both`, on the ground or `above`. */
export function savedBoth(both, { above = false } = {}) {
  const leg = above ? 'space' : 'surface', { seed, sector, by, size, base } = both, o = { seed, sector, by, size, base, kind: 'both' };
  return simOf({ ...runOf(o, leg), fight: null, leg, both }, o, { quiet: false });
}

/** How far (x, z) is from the body of bulwark `b` (packs.js), standing or lost: 0 in it. */
export function offBulwark({ ship: { flight: { position: p } }, yaw }, x, z) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), dx = x - p.x, dz = z - p.z, on = dx * fx + dz * fz, by = Math.abs(dz * fx - dx * fz);
  return Math.hypot(on - Math.max(-STERN, Math.min(BULWARK.nose, on)), Math.max(0, by - BULWARK.half));
}
