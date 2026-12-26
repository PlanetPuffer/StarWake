// A fight over your base for the tests (see src/sim/basefight.js).
import { createRun, sectorOptions } from '../src/sim/run.js';
import { SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { newBase } from '../src/sim/base.js';
import { createSim } from '../src/sim/world.js';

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
/** What a base usual for a tenth run has, and more. */
export const USUAL = Object.freeze({ i1: 'generator', i3: 'mortar', i5: 'battery', i7: 'flakbattery', i6: 'repairrig', i2: 'smokegun', w2: 'fieldgun', w4: 'fieldgun', w7: 'fieldgun', w5: 'beamtower', w3: 'pointdef', w8: 'flak', o1: 'popup', o3: 'rocketcarrier', o5: 'fieldgun', s2: 'flak' });

/** The attack of `by` on `base` met by a pilot of `side`, invincible, at `sector`. `quiet`: nothing comes: the test brings it. */
export function baseSim({ seed = 1, sector = 8, side = 'compact', by = 'hegemony', base = baseWith(USUAL), invincible = true, quiet = false, ship = {} } = {}) {
  const run = { ...createRun(seed, [], Object.keys(SHIPS)[0], side), sector, planet: true, leg: 'surface', twist: null, boss: null, territory: { kind: 'open', sides: [by] }, mix: { kind: 'solo' } };
  const options = sectorOptions(run);
  const sim = createSim({ ...options, surface: { biome: 'base' }, sector: { ...options.sector, fight: { by, base, quiet } }, ship: { ...shipStats({ ...startingProgress(seed), side }), ...ship } });
  sim.invincible = invincible;
  return sim;
}
