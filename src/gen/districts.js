// A city's districts: where its required targets stand, planned from the seed on the ground as it is (before the
// pads level it), so the sim and the view always agree. Each district is a one-way shield dome over its centre, with
// its target and a few optional guards under it, and the generator that powers it on a plaza just outside, where the
// player can always reach it. A city in a run has districts in place of sites.
import { createRng } from '../core/rng.js';
import { CITY_FROM } from './scene.js';
import { GUARD_FROM } from './sites.js';

export const DOME_RADIUS = [150, 250]; // a dome's radius over its district's centre
export const MAX_DISTRICTS = 5;
const ARENA = 1700;      // every dome stands inside this each way…
const START_GAP = 300;   // …this clear of the start past its radius…
const DOME_GAP = 100;    // …and this clear of every other dome
const GENERATOR = [50, 90]; // a generator stands this far out past its dome…
const GENERATOR_ARENA = 1800; // …inside this each way, and this clear of every other dome:
const GENERATOR_GAP = 40;
const GUARD_RING = [60, 100]; // a dome's guards stand this far from its centre…
const GUARD_SPACING = 40;     // …this far from each other and from the target
const GENERATOR_GUARD = 35;   // a generator's guard stands this far from it, away from its dome
const TARGET_PAD = { radius: 110, rim: 40 };  // the ground levelled round a district's centre…
const GENERATOR_PAD = { radius: 35, rim: 25 }; // …and its generator's plaza
const TRIES = 400;
const TARGETS = ['flak', 'battery', 'beamtower'];

/** How many districts a city has at `sector`: 3 from CITY_FROM, one more every 3 sectors, up to 5. */
export const districtCount = (sector) => Math.min(MAX_DISTRICTS, 3 + Math.floor(Math.max(0, sector - CITY_FROM) / 3));

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const unlocked = (sector) => Object.keys(GUARD_FROM).filter((role) => sector >= GUARD_FROM[role]);

/**
 * The districts of a city (`terrain`, unlevelled) for `seed` at `sector`, `start` the player's start ({ x, z }):
 * `[{ x, z, dome, pad, target: { role, x, z }, guards: [{ role, x, z }], generator: { x, z, pad, guard } }]`, each pad
 * `{ x, z, radius, rim, level }` for createTerrain and a generator's guard `{ role, x, z }` or null. Fewer when the
 * arena has no room for more.
 */
export function planDistricts(terrain, seed, { sector, start }) {
  const r = createRng(seed).fork('districts');
  const out = [];
  const roles = unlocked(sector);
  const pad = (x, z, size) => ({ x, z, ...size, level: terrain.heightAt(x, z) });
  for (let n = districtCount(sector), t = 0; out.length < n && t < TRIES * n; t++) {
    const dome = r.range(...DOME_RADIUS), x = r.range(-(ARENA - dome), ARENA - dome), z = r.range(-(ARENA - dome), ARENA - dome);
    const a = r.range(0, Math.PI * 2), d = dome + r.range(...GENERATOR);
    const gx = x + Math.cos(a) * d, gz = z + Math.sin(a) * d;
    const here = { x, z };
    if (flat(here, start) < dome + START_GAP || Math.max(Math.abs(gx), Math.abs(gz)) > GENERATOR_ARENA) continue;
    if (out.some((o) => flat(here, o) < dome + o.dome + DOME_GAP || flat({ x: gx, z: gz }, o) <= o.dome + GENERATOR_GAP
      || flat(o.generator, here) <= dome + GENERATOR_GAP)) continue;
    const target = { role: r.pick(TARGETS.filter((role) => roles.includes(role))), x, z };
    const guards = [];
    for (let k = 0, want = Math.min(roles.length, r.int(0, 2)); k < 20 && guards.length < want; k++) {
      const ga = r.range(0, Math.PI * 2), gd = r.range(...GUARD_RING), g = { role: r.pick(roles), x: x + Math.cos(ga) * gd, z: z + Math.sin(ga) * gd };
      if ([target, ...guards].every((o) => flat(g, o) >= GUARD_SPACING)) guards.push(g);
    }
    const guard = roles.length ? { role: r.pick(roles), x: gx + Math.cos(a) * GENERATOR_GUARD, z: gz + Math.sin(a) * GENERATOR_GUARD } : null;
    out.push({ x, z, dome, pad: pad(x, z, TARGET_PAD), target, guards, generator: { x: gx, z: gz, pad: pad(gx, gz, GENERATOR_PAD), guard } });
  }
  return out;
}
