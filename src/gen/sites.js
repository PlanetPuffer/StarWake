// Sites: the built places on a surface where its required targets stand, planned from the seed on the ground as it
// is (before the pads level it), so the sim and the view always agree. Each site is a pad of levelled ground with
// its targets side by side across an open approach, and round them, in a ring past their reach, the pieces: the
// structures that pay points when shot down (fuel tanks, spore pods, masts, silos) and the cover that soaks shots
// (walls, bunkers, bone spires), and from sector 4 a few optional flak guns.
import { createRng } from '../core/rng.js';

export const PAD_RADIUS = 100; // a site's pad is level out to here…
export const PAD_RIM = 45;     // …and blends back to the ground over this past it
const FIELD = 1400;            // sites stand within this of the centre, this far from the start…
const START_CLEAR = 500;
// …and SPREAD from each other, on dry ground whose height varies at most RELIEF under the pad: the gentlest and most
// spread first, the next tier only where the ground has too few spots for the last (an ocean's hilly islands), and
// last, SHALLOWS, a pad built out from a shore over the shallows, raised to DRY over the liquid…
const TIERS = [
  { relief: 35, spread: 450 }, { relief: 60, spread: 450 }, { relief: 90, spread: 450 }, { relief: 90, spread: 250 },
  { relief: 60, spread: 250, shallows: true },
];
const DRY = 3;                 // …with the pad at least this over any liquid
const GRID = 50;               // candidate sites are drawn from a grid this fine, each moved within its cell
const PER_SITE = 3;            // a site holds at most this many targets…
const TARGET_GAP = 25;         // …which stand this far apart, side by side across its approach
const RING_IN = 65;            // a piece stands with its edge between this far from the centre…
const RING_OUT = 88;           // …and this, inside the walls (their spheres reach 4.5 in from their ring),
const WALL_RING = 95;          // which stand on this ring…
const WALL_GAP = 6;            // …this far apart along it
const APPROACH_HALF = (35 * Math.PI) / 180; // nothing stands within this of the approach, seen from the centre
const APPROACH_PROBE = 150;    // the approach is the way the ground is lowest this far out
const FLAK_RADIUS = 8;         // an optional flak gun's footprint
const SPACING = 4;             // pieces keep at least this between their footprints
const TRIES = 40;              // tries to stand each piece before going without it

/**
 * The kinds of structure: hp (Infinity for cover, which soaks shots), points, footprint radius (a wall's half
 * length), height, and a blast ({ radius, damage }) for the kinds that go up when shot down.
 */
export const STRUCTURES = Object.freeze({
  tank: { hp: 30, points: 50, radius: 5, height: 8, blast: { radius: 30, damage: 50 } },
  pod: { hp: 30, points: 50, radius: 4, height: 7, blast: { radius: 25, damage: 40 } },
  mast: { hp: 90, points: 100, radius: 1.5, height: 45, blast: null },
  silo: { hp: 300, points: 250, radius: 10, height: 30, blast: null },
  wall: { hp: Infinity, points: 0, radius: 15, height: 9, blast: null },
  bunker: { hp: Infinity, points: 0, radius: 9, height: 6, blast: null },
  spire: { hp: Infinity, points: 0, radius: 4, height: 40, blast: null },
});

/** What stands in each kind of site, besides its targets: [kind, count] and rows of tanks or clusters of pods. */
const LAYOUTS = {
  outpost: { walls: true, pieces: [['bunker', 2], ['mast', 2], ['silo', 1]], rows: [['tank', 3]] },
  camp: { walls: false, pieces: [['silo', 2], ['mast', 3], ['bunker', 1]], rows: [['tank', 4]] },
  nest: { walls: false, pieces: [['spire', 6]], rows: [['pod', 3], ['pod', 2]] },
};
const ROW_GAP = 12; // a row's tanks (or a cluster's pods) stand this far apart, close enough for one to set off the next

const angleOff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/**
 * The sites of a surface: `terrain` unlevelled, `roles` the required targets (dealt round 2 sites for up to 4,
 * else 3), `sector` the sector number (for the optional flak), `start` the player's start ({ x, z }). Each site is
 * `{ kind, x, z, pad, approach, targets: [{ role, x, z }], pieces: [{ kind, x, z, yaw }], flak: [{ x, z }] }`, the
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
    const site = { kind, x: spot.x, z: spot.z, pad: { x: spot.x, z: spot.z, radius: PAD_RADIUS, rim: PAD_RIM, level: spot.level }, approach, targets: [], pieces: [], flak: [] };
    const across = approach + Math.PI / 2;
    dealt[i].forEach((role, k) => {
      const off = (k - (dealt[i].length - 1) / 2) * TARGET_GAP;
      site.targets.push({ role, x: spot.x + Math.cos(across) * off, z: spot.z + Math.sin(across) * off });
    });
    layOut(site, r, sector);
    return site;
  });
}

/** What kind a site is, by its targets: a nest round a hive, a mining camp round generators on rock, sand or lava. */
function siteKind(roles, biome) {
  if (roles.includes('hive')) return 'nest';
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
  const open = cells.filter(([x, z]) => Math.hypot(x, z) <= FIELD && Math.hypot(x - start.x, z - start.z) >= START_CLEAR);
  const under = new Map(); // each cell's ground, sampled once for every tier
  const spots = [], liquid = terrain.plan.liquid;
  for (const { relief, spread, shallows = false } of TIERS) {
    for (const cell of open) {
      if (spots.length >= count) return spots;
      const [x, z] = cell;
      if (spots.some((s) => Math.hypot(x - s.x, z - s.z) < spread)) continue;
      if (!under.has(cell)) under.set(cell, groundUnder(terrain, x, z));
      const level = padLevel(under.get(cell), liquid, relief, shallows);
      if (level === null) continue;
      spots.push({ x, z, level });
    }
  }
  return spots;
}

/** The raw ground under a pad at (x, z), sampled on its centre and two rings: { lo, hi, mean, wet }. */
function groundUnder(terrain, x, z) {
  const liquid = terrain.plan.liquid; // wet where it lies over the ground, as terrain.liquidAt has it
  let lo = Infinity, hi = -Infinity, sum = 0, n = 0, wet = false;
  for (const ring of [0, 0.5, 1]) {
    for (let k = 0; k < (ring ? 16 : 1); k++) {
      const px = x + Math.cos((k / 16) * Math.PI * 2) * PAD_RADIUS * ring, pz = z + Math.sin((k / 16) * Math.PI * 2) * PAD_RADIUS * ring;
      const h = terrain.heightAt(px, pz);
      if (liquid && liquid.level > h) wet = true;
      lo = Math.min(lo, h); hi = Math.max(hi, h); sum += h; n++;
    }
  }
  return { lo, hi, mean: sum / n, wet };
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

/** Stand `site`'s walls, pieces and optional flak, out of its approach and clear of each other. */
function layOut(site, r, sector) {
  const layout = LAYOUTS[site.kind], placed = [];
  const fits = (x, z, radius) => {
    const d = Math.hypot(x - site.x, z - site.z);
    if (d - radius < RING_IN || d + radius > RING_OUT) return false;
    if (angleOff(Math.atan2(z - site.z, x - site.x), site.approach) - Math.asin(Math.min(1, radius / d)) < APPROACH_HALF) return false;
    return placed.every((p) => Math.hypot(x - p.x, z - p.z) >= radius + p.radius + SPACING);
  };
  const stand = (kind, x, z, yaw, radius) => {
    placed.push({ x, z, radius });
    if (kind === 'flak') site.flak.push({ x, z });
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
  const flak = sector < 4 ? 0 : sector < 9 ? 1 : 2;
  for (const [kind, n] of [...layout.pieces, ['flak', flak]]) {
    const radius = kind === 'flak' ? FLAK_RADIUS : STRUCTURES[kind].radius;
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
}

/**
 * The spheres a structure (`{ kind, x, z, yaw }`, standing at height `y`) is solid with, as [{ pos: [x, y, z],
 * radius }]: a column of them up a mast, silo or spire, a line along a wall, a cluster for a bunker, one for a tank
 * or pod.
 */
export function structureSpheres({ kind, x, z, yaw }, y) {
  const k = STRUCTURES[kind], c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (along, up, side, radius) => ({ pos: [x + c * along - s * side, y + up, z + s * along + c * side], radius });
  const column = (radius, top, taper = 1) => {
    const out = [];
    for (let h = radius; h < top + radius; h += radius * 1.2) out.push(at(0, Math.min(h, top - radius * taper * 0.5), 0, radius * (1 - (1 - taper) * Math.min(1, h / top))));
    return out;
  };
  switch (kind) {
    case 'tank': case 'pod': return [at(0, k.height / 2, 0, Math.max(k.radius, k.height / 2))];
    case 'mast': return column(2.5, k.height);
    case 'silo': return column(k.radius, k.height - k.radius * 0.2);
    case 'spire': return column(k.radius, k.height, 0.5);
    case 'wall': return Array.from({ length: 7 }, (_, i) => at(-k.radius + 4 + i * ((k.radius * 2 - 8) / 6), 4.5, 0, 4.5));
    case 'bunker': return [-5, 0, 5].map((along) => at(along, 2.5, 0, 5));
    default: throw new Error(`unknown structure '${kind}'`);
  }
}
