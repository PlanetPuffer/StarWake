// A city's districts: where its required targets stand, planned from the seed on the ground as it is (before the
// pads level it), so the sim and the view always agree. Each district is a one-way shield dome over its centre, with
// its target up on a stand (a roof, a raised plaza or a tower top, so it is fought from a normal height) and a few
// optional guards round it under the dome, and the generator that powers it on a plaza just outside, where the player
// can always reach it. A city in a run has districts in place of sites.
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
const GUARD_CLEAR = 15;       // a dome's guards stand this far past its stand's reach, and up to…
const GUARD_RING = 40;        // …this much further out…
const GUARD_SPACING = 40;     // …this far from each other and from the target
const GENERATOR_GUARD = 42;   // a generator's guard stands this far from it, away from its dome (clear of a grown generator)
const TARGET_PAD = { radius: 110, rim: 40 };  // the ground levelled round a district's centre…
const GENERATOR_PAD = { radius: 35, rim: 25 }; // …and its generator's plaza
const TRIES = 400;
const TARGETS = ['flak', 'battery', 'beamtower'];
/** The stands a district's target stands on, with their odds (see planStand). */
const STANDS = [['roof', 0.4], ['plaza', 0.25], ['tower', 0.35]];
const TOWER_SEAT = 2.5; // a target on a tower stands this far down into its domed roof, so its base's rim meets it

/**
 * A district's stand at (x, z), from `s`: a building of the city's shapes (see gen/city.js), solid as one, with its
 * target on its top (`top` over its foot: its flat roof, or TOWER_SEAT into a tower's domed one), and `reach`, how far
 * it reaches from its centre. A roof is a slab block
 * 40–60 high; a raised plaza a wide low one 28–38 high; a tower top two tiers 70–95 high, its top tier wide enough to
 * stand a grown target on. Each block stands at least half its depth high, so its spheres meet its roof.
 */
function planStand(s, x, z) {
  let roll = s.next(), kind = STANDS[STANDS.length - 1][0];
  for (const [name, odds] of STANDS) { if (roll < odds) { kind = name; break; } roll -= odds; }
  if (kind === 'tower') {
    const tiers = [[s.range(30, 34), s.range(40, 55)], [s.range(22, 26), s.range(30, 40)]];
    const height = tiers[0][1] + tiers[1][1];
    return { kind, shape: 'tower', x, z, size: tiers[0][0], height, top: height - TOWER_SEAT, tiers, yaw: 0, reach: tiers[0][0] };
  }
  const plaza = kind === 'plaza', depth = plaza ? s.range(48, 56) : s.range(40, 46), size = plaza ? s.range(46, 54) : s.range(38, 48);
  const height = plaza ? depth / 2 + s.range(4, 10) : s.range(40, 60);
  return { kind, shape: 'block', x, z, size, depth, height, top: height, yaw: s.range(0, Math.PI), reach: size };
}

/** How many districts a city has at `sector`: 3 from CITY_FROM, one more every 3 sectors, up to 5. */
export const districtCount = (sector) => Math.min(MAX_DISTRICTS, 3 + Math.floor(Math.max(0, sector - CITY_FROM) / 3));

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const unlocked = (sector) => Object.keys(GUARD_FROM).filter((role) => sector >= GUARD_FROM[role]);

/**
 * The districts of a city (`terrain`, unlevelled) for `seed` at `sector`, `start` the player's start ({ x, z }):
 * `[{ x, z, dome, pad, stand, target: { role, x, z }, guards: [{ role, x, z }], generator: { x, z, pad, guard } }]`, each
 * pad `{ x, z, radius, rim, level }` for createTerrain, `stand` the target's (see planStand; the sim stands it on the
 * levelled ground, the target on its top) and a generator's guard `{ role, x, z }` or null. Fewer when the arena has no
 * room for more. The stands are drawn from their own stream, so the districts stand where they would without them.
 */
export function planDistricts(terrain, seed, { sector, start }) {
  const r = createRng(seed).fork('districts'), s = createRng(seed).fork('district stands');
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
    const stand = planStand(s, x, z);
    const guards = [];
    for (let k = 0, want = Math.min(roles.length, r.int(0, 2)); k < 20 && guards.length < want; k++) {
      const ga = r.range(0, Math.PI * 2), gd = stand.reach + GUARD_CLEAR + r.range(0, GUARD_RING), g = { role: r.pick(roles), x: x + Math.cos(ga) * gd, z: z + Math.sin(ga) * gd };
      if ([target, ...guards].every((o) => flat(g, o) >= GUARD_SPACING)) guards.push(g);
    }
    const guard = roles.length ? { role: r.pick(roles), x: gx + Math.cos(a) * GENERATOR_GUARD, z: gz + Math.sin(a) * GENERATOR_GUARD } : null;
    out.push({ x, z, dome, pad: pad(x, z, TARGET_PAD), stand, target, guards, generator: { x: gx, z: gz, pad: pad(gx, gz, GENERATOR_PAD), guard } });
  }
  return out;
}
