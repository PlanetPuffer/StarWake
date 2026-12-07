// Sites: the built places on a surface where its required targets stand, planned from the seed on the ground as it
// is (before the pads level it), so the sim and the view always agree. Each site is a pad of levelled ground with
// its targets side by side across an open approach, and round them, in a ring past their reach, the pieces: the
// structures that pay points when shot down (fuel tanks, spore pods, masts, silos) and the cover that soaks shots
// (walls, bunkers, bone spires), and the optional guards: flak guns from sector 4, the other ground defenses from
// theirs (GUARD_FROM).
import { createRng } from '../core/rng.js';
import { CHAIN_COVER, chainSteps } from './geom.js';

export const PAD_RADIUS = 100; // a site's pad is level out to here…
export const PAD_RIM = 45;     // …and blends back to the ground over this past it
const FIELD = 1400;            // sites stand within this of the centre, each centre this far from the start (every
const SITE_START_CLEAR = 540;  // target at least 488, this less TARGET_REACH: it held when the targets spread wider)…
// …and SPREAD from each other, on dry ground whose height varies at most RELIEF under the pad: the gentlest and most
// spread first, the next tier only where the ground has too few spots for the last (an ocean's hilly islands), and
// last, SHALLOWS, a pad built out from a shore over the shallows, raised to DRY over the liquid…
const TIERS = [
  { relief: 35, spread: 450 }, { relief: 60, spread: 450 }, { relief: 90, spread: 450 }, { relief: 90, spread: 250 },
  { relief: 75, spread: 250, shallows: true },
];
const DRY = 3;                 // …with the pad at least this over any liquid
const GRID = 50;               // candidate sites are drawn from a grid this fine, each moved within its cell
/**
 * A surface's required targets stand this many times their role's size (see sim/world.js spawnGround), so they read
 * at a distance and from attack height: on open ground, and most of all in a city, where they stand among buildings.
 * Its optional guards, pieces and cover stand as they are.
 */
export const TARGET_GROW = Object.freeze({ ground: 1.6, city: 2 });
const PER_SITE = 3;            // a site holds at most this many targets…
export const TARGET_GAP = 52;  // …which stand this far apart, side by side across its approach (two grown hives clear),
const TARGET_REACH = ((PER_SITE - 1) / 2) * TARGET_GAP; // the outermost this far from the site's centre,
const TARGET_OPEN = 40;        // and nothing else stands within this of any of them
const RING_IN = 65;            // a piece stands with its edge between this far from the centre…
const RING_OUT = 88;           // …and this, inside the walls (their spheres reach 4.5 in from their ring),
const WALL_RING = 95;          // which stand on this ring…
const WALL_GAP = 6;            // …this far apart along it
const APPROACH_HALF = (35 * Math.PI) / 180; // nothing stands within this of the approach, seen from the centre
const APPROACH_PROBE = 150;    // the approach is the way the ground is lowest this far out
const GUARD_RADIUS = 10;       // an optional guard's footprint
const MAX_GUARDS = 3;          // a site stands at most this many guards

/** The sector each ground defense first stands guard at sites from. */
export const GUARD_FROM = Object.freeze({ battery: 3, flak: 4, radar: 4, mortar: 5, beamtower: 6, pointdef: 7 });
/**
 * The creatures that stand on a biome's ground in a role's place, as targets and as guards, with that role's numbers
 * and behaviour: on an alien world a rooted spitter where a flak gun would stand, a hatching sac where a hive would.
 */
export const GROUND_CREATURES = Object.freeze({ alien: Object.freeze({ flak: 'spitter', hive: 'eggsac' }) });
/** The role that stands on `biome`'s ground for `role`: its creature there (see GROUND_CREATURES), else itself. */
export const groundRole = (biome, role) => GROUND_CREATURES[biome]?.[role] ?? role;
/** Whether `biome`'s ground is alive: its defences are creatures, so its sites are nests and it has creatures whatever its field. */
export const livingGround = (biome) => Object.hasOwn(GROUND_CREATURES, biome);
const SPACING = 4;             // pieces keep at least this between their footprints
const TRIES = 40;              // tries to stand each piece before going without it
const COARSE = [2, 16];        // a candidate's ground is sampled on this many rings of this many points…
const FINE = [8, 48];          // …and, if those pass, on these: about 13 apart at the pad's edge

/**
 * The kinds of structure: hp (Infinity for cover, which soaks shots), points, footprint radius (a wall's half
 * length), height, and a blast ({ radius, damage }) for the kinds that go up when shot down.
 */
// `class`: what a breakable structure is to the player's weapons (see sim/matchups.js).
export const STRUCTURES = Object.freeze({
  tank: { class: 'structure', hp: 30, points: 50, radius: 5, height: 8, blast: { radius: 30, damage: 50, damageKind: 'explosive' } },
  pod: { class: 'creature', hp: 30, points: 50, radius: 4, height: 7, blast: { radius: 25, damage: 40, damageKind: 'explosive' } },
  mast: { class: 'structure', hp: 90, points: 100, radius: 1.5, height: 45, blast: null },
  silo: { class: 'structure', big: true, hp: 300, points: 250, radius: 10, height: 30, blast: null },
  wall: { hp: Infinity, points: 0, radius: 15, height: 9, blast: null },
  bunker: { hp: Infinity, points: 0, radius: 9, height: 6, blast: null },
  spire: { hp: Infinity, points: 0, radius: 4, height: 40, blast: null },
});

/** What stands in each kind of site, besides its targets: [kind, count] and rows of tanks or clusters of pods. */
export const LAYOUTS = {
  outpost: { walls: true, pieces: [['bunker', 2], ['mast', 2], ['silo', 1]], rows: [['tank', 3]] },
  camp: { walls: false, pieces: [['silo', 2], ['mast', 3], ['bunker', 1]], rows: [['tank', 4]] },
  nest: { walls: false, pieces: [['spire', 6]], rows: [['pod', 3], ['pod', 2]] },
};
export const ROW_GAP = 12; // a row's tanks (or a cluster's pods) stand this far apart, close enough for one to set off the next

const angleOff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/**
 * The sites of a surface: `terrain` unlevelled, `roles` the required targets (dealt round 2 sites for up to 4,
 * else 3), `sector` the sector number (for the optional guards, see GUARD_FROM), `start` the player's start ({ x, z }). Each site is
 * `{ kind, x, z, pad, approach, targets: [{ role, x, z }], pieces: [{ kind, x, z, yaw }], guards: [{ role, x, z }] }`, the
 * pad `{ x, z, radius, rim, level }` for createTerrain. Fewer sites when the ground has no room for more, and then
 * only the roles they have room for (PER_SITE each).
 */
export function planSites(terrain, seed, { roles, sector, start }) {
  const r = createRng(seed).fork('sites');
  const count = roles.length <= 4 ? 2 : 3;
  const spots = findSpots(terrain, r, count, start);
  const dealt = spots.map(() => []);
  roles.forEach((role, i) => {
    const site = dealt[i % spots.length];
    if (site && site.length < PER_SITE) site.push(role);
  });
  const biome = terrain.plan.biome;
  return spots.map((spot, i) => {
    const kind = siteKind(dealt[i], biome);
    const approach = lowestWay(terrain, spot.x, spot.z);
    const site = { kind, x: spot.x, z: spot.z, pad: { x: spot.x, z: spot.z, radius: PAD_RADIUS, rim: PAD_RIM, level: spot.level }, approach, targets: [], pieces: [], guards: [] };
    const across = approach + Math.PI / 2;
    dealt[i].forEach((role, k) => {
      const off = (k - (dealt[i].length - 1) / 2) * TARGET_GAP;
      site.targets.push({ role: groundRole(biome, role), x: spot.x + Math.cos(across) * off, z: spot.z + Math.sin(across) * off });
    });
    layOut(site, r, sector, createRng(seed).fork(`guards ${i}`), biome);
    return site;
  });
}

/**
 * What kind a site is, by its targets and its ground: a nest round a hive, and every site of an alien world (its ground
 * grows nests, not outposts); a mining camp round generators on rock, sand or lava.
 */
function siteKind(roles, biome) {
  if (livingGround(biome) || roles.includes('hive')) return 'nest';
  if (['rocky', 'desert', 'lava'].includes(biome) && roles.every((role) => role === 'generator')) return 'camp';
  return 'outpost';
}

/** Up to `count` spots [{ x, z, level }] a pad can level: dry, gentle under the pad, apart and clear of the start. */
function findSpots(terrain, r, count, start) {
  const cells = [];
  for (let x = -FIELD; x <= FIELD; x += GRID) for (let z = -FIELD; z <= FIELD; z += GRID) cells.push([x + r.range(-0.5, 0.5) * GRID, z + r.range(-0.5, 0.5) * GRID]);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const clear = SITE_START_CLEAR;
  const open = cells.filter(([x, z]) => Math.hypot(x, z) <= FIELD && Math.hypot(x - start.x, z - start.z) >= clear);
  // Each cell's ground, sampled once for every tier: coarsely, and finely where the coarse samples pass. The coarse
  // ones are among the fine, so a cell they turn down the fine would too.
  const coarse = new Map(), fine = new Map();
  const sample = (cache, cell, rings, around) => {
    if (!cache.has(cell)) cache.set(cell, groundUnder(terrain, cell[0], cell[1], rings, around));
    return cache.get(cell);
  };
  const spots = [], liquid = terrain.plan.liquid;
  for (const { relief, spread, shallows = false } of TIERS) {
    for (const cell of open) {
      if (spots.length >= count) return spots;
      const [x, z] = cell;
      if (spots.some((s) => Math.hypot(x - s.x, z - s.z) < spread)) continue;
      if (padLevel(sample(coarse, cell, COARSE[0], COARSE[1]), liquid, relief, shallows) === null) continue;
      const level = padLevel(sample(fine, cell, FINE[0], FINE[1]), liquid, relief, shallows);
      if (level === null) continue;
      spots.push({ x, z, level });
    }
  }
  return spots;
}

/**
 * The raw ground under a pad at (x, z), sampled at its centre and on `rings` rings out to its edge, `around`
 * points each: { lo, hi, mean, wet }, the mean weighted by the area each sample stands for.
 */
function groundUnder(terrain, x, z, rings, around) {
  const liquid = terrain.plan.liquid; // wet where it lies over the ground, as terrain.liquidAt has it
  let lo = Infinity, hi = -Infinity, sum = 0, weight = 0, wet = false;
  const add = (px, pz, w) => {
    const h = terrain.heightAt(px, pz);
    if (liquid && liquid.level > h) wet = true;
    lo = Math.min(lo, h); hi = Math.max(hi, h); sum += h * w; weight += w;
  };
  add(x, z, 1 / (8 * around)); // the centre's disc, an eighth of the first ring's share
  for (let i = 1; i <= rings; i++) {
    const r = (PAD_RADIUS * i) / rings;
    for (let k = 0; k < around; k++) add(x + Math.cos((k / around) * Math.PI * 2) * r, z + Math.sin((k / around) * Math.PI * 2) * r, i / rings / around);
  }
  return { lo, hi, mean: sum / weight, wet };
}

/**
 * The level a pad would take on `ground` (see groundUnder), or null if it cannot: the mean of that ground, which
 * must be dry, vary at most `relief` and stand DRY over any liquid; or, `shallows`, over ground partly under the
 * liquid (but DRY over it somewhere), at least DRY over the liquid.
 */
function padLevel({ lo, hi, mean, wet }, liquid, relief, shallows) {
  if (hi - lo > relief) return null;
  if (!liquid) return mean;
  if (shallows) return hi >= liquid.level + DRY ? Math.max(mean, liquid.level + DRY) : null;
  return !wet && mean >= liquid.level + DRY ? mean : null;
}

/** The way out from (x, z) where the surface is lowest APPROACH_PROBE out: the site's open, low approach. */
function lowestWay(terrain, x, z) {
  let best = 0, low = Infinity;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, h = terrain.surfaceAt(x + Math.cos(a) * APPROACH_PROBE, z + Math.sin(a) * APPROACH_PROBE);
    if (h < low) { low = h; best = a; }
  }
  return best;
}

/**
 * Stand `site`'s walls, pieces and optional guards, out of its approach and clear of each other: its flak by the
 * sector, then up to one other unlocked defense (two from sector 6), drawn from `g` so the rest stand as without them.
 */
function layOut(site, r, sector, g, biome) {
  const layout = LAYOUTS[site.kind], placed = [];
  const fits = (x, z, radius) => {
    const d = Math.hypot(x - site.x, z - site.z);
    if (d - radius < RING_IN || d + radius > RING_OUT) return false;
    if (angleOff(Math.atan2(z - site.z, x - site.x), site.approach) - Math.asin(Math.min(1, radius / d)) < APPROACH_HALF) return false;
    if (!site.targets.every((t) => Math.hypot(x - t.x, z - t.z) >= radius + TARGET_OPEN)) return false;
    return placed.every((p) => Math.hypot(x - p.x, z - p.z) >= radius + p.radius + SPACING);
  };
  const stand = (kind, x, z, yaw, radius) => {
    placed.push({ x, z, radius });
    if (Object.hasOwn(GUARD_FROM, kind)) site.guards.push({ role: groundRole(biome, kind), x, z });
    else site.pieces.push({ kind, x, z, yaw });
  };
  if (layout.walls) {
    const step = (STRUCTURES.wall.radius * 2 + WALL_GAP) / WALL_RING, skip = r.int(1, 3); // a breach or two besides the approach
    const breaks = new Set(Array.from({ length: skip }, () => r.int(0, Math.floor((Math.PI * 2) / step))));
    for (let k = 0, a = site.approach + Math.PI; k < Math.floor((Math.PI * 2) / step); k++, a += step) {
      if (breaks.has(k) || angleOff(a, site.approach) - STRUCTURES.wall.radius / WALL_RING < APPROACH_HALF) continue;
      site.pieces.push({ kind: 'wall', x: site.x + Math.cos(a) * WALL_RING, z: site.z + Math.sin(a) * WALL_RING, yaw: a + Math.PI / 2 });
    }
  }
  for (const [kind, n] of layout.rows) {
    const radius = STRUCTURES[kind].radius;
    for (let t = 0; t < TRIES; t++) {
      const a = r.range(0, Math.PI * 2), d = r.range(RING_IN + radius, RING_OUT - radius), along = a + Math.PI / 2;
      const cx = site.x + Math.cos(a) * d, cz = site.z + Math.sin(a) * d;
      const row = Array.from({ length: n }, (_, k) => {
        const off = (k - (n - 1) / 2) * ROW_GAP;
        return [cx + Math.cos(along) * off, cz + Math.sin(along) * off];
      });
      if (!row.every(([x, z]) => fits(x, z, radius))) continue;
      for (const [x, z] of row) stand(kind, x, z, along, radius);
      break;
    }
  }
  const flak = sector < GUARD_FROM.flak ? 0 : sector < 9 ? 1 : 2;
  for (const [kind, n] of [...layout.pieces, ['flak', flak]]) {
    const radius = kind === 'flak' ? GUARD_RADIUS : STRUCTURES[kind].radius;
    for (let i = 0; i < n; i++) {
      for (let t = 0; t < TRIES; t++) {
        const a = r.range(0, Math.PI * 2), d = r.range(RING_IN + radius, RING_OUT - radius);
        const x = site.x + Math.cos(a) * d, z = site.z + Math.sin(a) * d;
        if (!fits(x, z, radius)) continue;
        stand(kind, x, z, r.range(0, Math.PI * 2), radius);
        break;
      }
    }
  }
  const open = Object.keys(GUARD_FROM).filter((role) => role !== 'flak' && GUARD_FROM[role] <= sector);
  const extra = Math.min(open.length, MAX_GUARDS - flak, sector < 6 ? 1 : 2);
  for (let i = 0; i < extra; i++) {
    const role = open.splice(g.int(0, open.length - 1), 1)[0];
    for (let t = 0; t < TRIES; t++) {
      const a = g.range(0, Math.PI * 2), d = g.range(RING_IN + GUARD_RADIUS, RING_OUT - GUARD_RADIUS);
      const x = site.x + Math.cos(a) * d, z = site.z + Math.sin(a) * d;
      if (!fits(x, z, GUARD_RADIUS)) continue;
      stand(role, x, z, 0, GUARD_RADIUS);
      break;
    }
  }
}

/** `count` values from `from` to `to`, evenly spaced (just `from` for one). */
const spaced = (from, to, count) => Array.from({ length: count }, (_, i) => (count === 1 ? from : from + ((to - from) * i) / (count - 1)));

/**
 * The spheres a structure (`{ kind, x, z, yaw }`, standing at height `y`) is solid with, as [{ pos: [x, y, z],
 * radius }], fitted to the shape render/sites.js draws for it (its length along its yaw): a column of them up a
 * tank, silo, mast or spire, two rows along a wall or a bunker, one for a pod.
 */
export function structureSpheres({ kind, x, z, yaw }, y) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (along, up, side, radius) => ({ pos: [x + c * along - s * side, y + up, z + s * along + c * side], radius });
  // Up a column drawn `radius(h)` round from its foot to `top`, leaning `lean(h)` along.
  const column = (radius, top, lean = () => 0) => chainSteps(top, radius).map((h) => at(lean(h), h, 0, radius(h) * CHAIN_COVER));
  // Rows along its length, each [up, side, radius, count, half length].
  const rows = (layers) => layers.flatMap(([up, side, radius, count, half]) => spaced(-half, half, count).map((along) => at(along, up, side, radius)));
  switch (kind) {
    case 'tank': return column(() => 4.8, 6);
    case 'pod': return [at(0, 3.5, 0, 4)];
    case 'mast': return spaced(1.2, 44.8, 20).map((h) => at(0, h, 0, 1.6)); // round a pole under 1 thick, its arms and beacon
    case 'silo': return column(() => 10, 24);
    case 'spire': return column((h) => 4 - (2.8 * h) / 40, 40, (h) => 1.5 * (h / 40) ** 2);
    case 'wall': return rows([[2.5, 0, 3.5, 10, 13], [7, 0, 3, 11, 13]]);
    case 'bunker': return rows([[1.5, -1.8, 3.4, 4, 6], [1.5, 1.8, 3.4, 4, 6], [4, 0, 2.4, 4, 5]]);
    default: throw new Error(`unknown structure '${kind}'`);
  }
}
