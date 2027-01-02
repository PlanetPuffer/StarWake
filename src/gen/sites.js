// Sites: the built places on a surface where its required targets stand, planned from the seed on the ground as it
// is (before the pads level it), so the sim and the view always agree. Each surface draws its sites from the layouts
// its biome has (LAYOUTS; the ground sites design, §2): a fortified base, a ridge battery, a canyon run, a spread
// outpost, a shield network or island and shelf outposts, built on the ground as it is where it can be, with a small
// levelled pad under each thing that stands (a courtyard's under a base or a network). On an alien world they are
// nests in the same shapes. Round their targets stand the pieces: the structures that pay points when shot down (fuel
// tanks, spore pods, masts, silos) and the cover that soaks shots (walls, bunkers, bone spires), and the optional
// guards: flak guns from sector 4, the other ground defenses from theirs (GUARD_FROM), where the layout puts them.
import { createRng } from '../core/rng.js';
import { inOneGo } from '../core/steps.js';
import { CHAIN_COVER, chainSteps } from './geom.js';

export const PAD_RADIUS = 100; // a courtyard's pad (a base's, a network's, a camp's) is level out to here…
export const PAD_RIM = 45;     // …and blends back to the ground over this past it
const FIELD = 1450;            // everything of a site stands within this of the centre…
const START_CLEAR = 440;       // …and each of its pads' edges this far from the start
export const TARGET_CLEAR = 500; // …a target itself at least this far
const SITE_GAP = 160;          // two sites' pads (and a dome) keep this far apart
const GRID = 50;               // candidate spots are drawn from a grid this fine, each moved within its cell
// A courtyard stands on dry ground whose height varies at most `relief` under its pad: the gentlest first, the next
// tier only where the ground has too few spots; the last tiers, for a camp only (when no layout fits), nearer other
// sites and last on SHALLOWS, a pad built out from a shore over the shallows, raised to DRY over the liquid…
const COURT_TIERS = [{ relief: 35 }, { relief: 60 }, { relief: 90 }];
const CAMP_TIERS = [...COURT_TIERS, { relief: 90, gap: -40 }, { relief: 75, gap: -40, shallows: true }];
const DRY = 3;                 // …with the pad at least this over any liquid
/**
 * A surface's required targets stand this many times their role's size (see sim/world.js spawnGround), so they read
 * at a distance and from attack height: on open ground, and most of all in a city, where they stand among buildings.
 * Its pieces and cover stand as they are.
 */
export const TARGET_GROW = Object.freeze({ ground: 1.6, city: 2 });
export const GROUND_SINK = 0.4; // a ground target's base sits this far into the ground, so a slope shows no gap under it
/**
 * Its guards (flak guns, pop-up guns, flak and missile batteries, radars, mine mortars, beam towers, point defence: a
 * site's or a district's) stand this many times theirs, a little under the targets, so the targets stay the biggest
 * things on the ground: the biggest guard (a radar, a beam tower or a flak battery, 9.5) stays under the smallest
 * required target (a flak gun, a battery, a spitter or a convoy's truck or crawler, 7, grown by TARGET_GROW). They are
 * placed as before (GUARD_RADIUS, and a district's spacing): grown, they still stand clear of each other, the targets
 * and the pieces. A convoy's gun rides its vehicle as it is.
 */
export const GUARD_GROW = Object.freeze({ ground: 1.15, city: 1.45 });
const PER_SITE = 3;            // a site holds at most this many targets…
export const TARGET_GAP = 52;  // …which stand at least this far apart (two grown hives clear; side by side in a courtyard)
const TARGET_OPEN = 40;        // nothing else stands within this of a target
const RING_IN = 65;            // in a courtyard a piece stands with its edge between this far from its centre…
const RING_OUT = 88;           // …and this, inside the walls (their spheres reach 4.5 in from their outline)
const WALL_GAP = 6;            // a base's walls stand this far apart along its outline…
const WALL_DEPTH = 6.5;        // (each kept clear as three circles this round along it)…
const WALL_RING = [94, 112];   // …its corners this far from its centre, any wall within TARGET_OPEN of a target left out
export const APPROACH_HALF = (35 * Math.PI) / 180; // a courtyard's gate: nothing in its ring within this of its approach
export const APPROACH_LANE = 24; // nothing of its site stands within this of a target's approach, either side…
export const APPROACH_REACH = 130; // …out to this (a shot from here along it, SHOT_RISE over the ground, reaches it)
export const SHOT_RISE = 25;
const SHOT_AIM = 6;            // a target is judged open at this over its pad
const APPROACH_PROBE = 150;    // a courtyard's approach is the way the ground is lowest this far out
const GUARD_RADIUS = 10;       // an optional guard's footprint
const GUARD_NEAR = 64;         // past its layout's spots, a guard stands this far from a target, behind it
const GATE_OUT = PAD_RIM;      // a courtyard's guards stand this far past its pad, by its gate and round its sides
const GATE_TURNS = [0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6];
const MAX_GUARDS = 3;          // a site stands at most this many guards
const SPACING = 4;             // pieces keep at least this between their footprints
const TRIES = 40;              // tries to stand each courtyard piece before going without it
// Small pads, { radius, rim }: under a target, a guard, a piece's spot, a network's relay.
const PADS = Object.freeze({ target: { radius: 28, rim: 14 }, guard: { radius: 18, rim: 12 }, piece: { radius: 22, rim: 12 }, relay: { radius: 24, rim: 14 } });
const SMALL_RELIEF = 30;       // the ground under a small pad varies at most this…
const LEDGE_RELIEF = 70;       // …or this on a ridge's ledge or a canyon's floor, cut into it
const SIDE = 60;               // a ridge or a canyon is judged by the ground this far out either side:
const RIDGE_RISE = 15;         // a ridge stands this over both sides…
const CLIFF_DROP = 40;         // …or a cliff's edge this over one, the other no higher than CLIFF_SLACK over it;
const CLIFF_SLACK = 10;
const CANYON_RISE = 15;        // a canyon's walls rise this over its floor on both sides
const LEDGE_STEP = 56;         // a ridge's ledges stand this far apart along it…
const FLOOR_STEP = 35;         // …a canyon's floor is walked in steps of this, its targets FLOOR_APART steps apart
const FLOOR_APART = 3;
const WALK_STEPS = 6;          // each way, at most
const WALK_CLIMB = 50;         // a step rises or falls at most this
const WALK_ACROSS = [-30, -15, 0, 15, 30]; // each step moved across the feature to the best of these
const FOLLOW_TURN = 0.4;
const SPREAD_ACROSS = [300, 600]; // a spread outpost's emplacements span this…
const EMPLACEMENTS = [4, 6];      // …this many of them…
const EMPLACE_APART = 100;        // …each this far from the next
const NETWORK_DOME = 135;      // a shield network's dome over its courtyard's centre…
const NETWORK_GUARD_OUT = 30;  // (its guards stand this far past the dome's edge)…
const RELAYS = [2, 3];         // …powered by this many relays…
export const MAX_RELAYS = RELAYS[1]; // (the most a dome has, a city's network's generator and relays too)
const RELAY_OUT = [120, 230];  // …standing this far out past its edge
const ISLAND_WET = 2;          // an island or shelf has liquid at this many of 8 points ISLAND_PROBE out…
const ISLAND_PROBE = 80;
const ISLAND_REACH = 380;      // …and stands within this of the first
const SPOTS_APART = 4;         // two small pads' flat tops keep this apart
const LOOKED = 40;             // a search through the field's cells stops for its caller after this many
const CANDIDATES = 4000;       // a layout tries this many places before it gives up (more than the field has cells)
const LINE_CLEAR = 10;         // the props keep this far off a trench or a network's line

/** The sector each ground defense first stands guard at sites from. */
export const GUARD_FROM = Object.freeze({ battery: 3, flak: 4, radar: 4, mortar: 5, beamtower: 6, pointdef: 7 });
/**
 * The defences that stand in for another (docs/superpowers/specs/2026-12-25-new-ground-defences-design.md): from sector
 * `from`, at `odds` of the sites with a guard of role `for`, one such guard is this in its place. Dealt in this order, so
 * where two come up for one guard the first has it. On a biome of its `never` it stands nowhere.
 */
export const STAND_INS = Object.freeze({
  flakbattery: Object.freeze({ for: 'flak', from: 7, odds: 1 / 3 }),
  popup: Object.freeze({ for: 'flak', from: 5, odds: 1 / 3 }),
  rocketcarrier: Object.freeze({ for: 'battery', from: 6, odds: 1 / 3, never: Object.freeze(['gas']) }), // (it drives, and the works' decks have no room to)
  repairrig: Object.freeze({ for: 'radar', from: 5, odds: 1 / 2, never: Object.freeze(['ocean', 'gas']) }), // (an ocean's steep isles it could not leave)
  smokegun: Object.freeze({ for: 'mortar', from: 5, odds: 1 / 2 }),
});
/**
 * One site's (or district's) `guards` (`[{ role }]`) with the stand-ins of `sector` in their places, at most one of each
 * kind, from `r`, a stream of its own: how many guards there are, and where, does not change. None on living ground.
 */
export function standIn(guards, sector, biome, r) {
  for (const [role, s] of Object.entries(STAND_INS)) {
    const chosen = r.chance(s.odds), guard = guards.find((g) => g.role === s.for);
    if (chosen && guard && sector >= s.from && !s.never?.includes(biome) && !livingGround(biome)) guard.role = role;
  }
}
/**
 * The creatures that stand on a biome's ground in a role's place, as targets and as guards, with that role's numbers
 * and behaviour: on an alien world a rooted spitter where a flak gun would stand, a hatching sac where a hive would.
 */
export const GROUND_CREATURES = Object.freeze({ alien: Object.freeze({ flak: 'spitter', hive: 'eggsac' }) });
/** The role that stands on `biome`'s ground for `role`: its creature there (see GROUND_CREATURES), else itself. */
export const groundRole = (biome, role) => GROUND_CREATURES[biome]?.[role] ?? role;
/** Whether `biome`'s ground is alive: its defences are creatures, so its sites are nests and it has creatures whatever its field. */
export const livingGround = (biome) => Object.hasOwn(GROUND_CREATURES, biome);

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
  // Over a gas giant, floating (gen/gasfloats.js): no site's. `foot`: how far its lowest point hangs under its middle.
  waybuoy: { class: 'structure', afloat: true, hp: 40, points: 50, radius: 12, height: 80, foot: -14, blast: null },
  balloon: { class: 'structure', afloat: true, hp: 25, points: 75, radius: 23, height: 86, foot: -7, blast: null },
  gasbarge: { class: 'structure', afloat: true, hp: 90, points: 100, radius: 32, height: 40, foot: -10, blast: { radius: 55, damage: 45, damageKind: 'explosive' } },
});
export const ROW_GAP = 12; // a row's tanks (or a cluster's pods) stand this far apart, close enough for one to set off the next

/**
 * The six layouts (the ground sites design, §2): the biomes each is drawn on, its name, and its kit, what stands in it
 * besides its targets and guards: `groups` ([kind, count], a count over 1 a row) in a courtyard's ring or on the
 * layout's spots, in turn, and `walls`. An alien world's are nests (see NEST). A city's districts stand in place of
 * sites (gen/districts.js), one of them sometimes a shield network across its rooftops.
 */
export const LAYOUTS = Object.freeze({
  base: { name: 'Fortified bases', biomes: ['rocky', 'forest', 'ice', 'desert', 'lava'], walls: true, groups: [['bunker', 1], ['bunker', 1], ['tank', 3], ['mast', 1], ['mast', 1], ['silo', 1]] },
  ridge: { name: 'Ridge batteries', biomes: ['rocky', 'forest', 'ice', 'desert', 'alien'], groups: [['mast', 1], ['bunker', 1], ['tank', 2], ['mast', 1]] },
  canyon: { name: 'Canyon runs', biomes: ['rocky', 'desert', 'lava', 'alien'], groups: [['tank', 3], ['mast', 1], ['tank', 2], ['bunker', 1]] },
  spread: { name: 'Spread outposts', biomes: ['rocky', 'forest', 'ice', 'desert', 'lava', 'ocean', 'alien'], groups: [['tank', 3], ['silo', 1], ['mast', 1]] },
  network: { name: 'Shield networks', biomes: ['rocky', 'forest', 'ice', 'desert'], groups: [['tank', 3], ['mast', 1], ['bunker', 1], ['silo', 1]] },
  islands: { name: 'Island and shelf outposts', biomes: ['ocean', 'lava'], groups: [['mast', 1], ['tank', 2], ['mast', 1]] },
  // Only where none of a surface's layouts fits: an open circle, as every site was before them.
  camp: { name: 'Mining camps', biomes: [], groups: [['tank', 4], ['silo', 1], ['mast', 1], ['mast', 1], ['bunker', 1], ['silo', 1], ['mast', 1]] },
});
/** A nest's dressing: the structure that stands for each kind on living ground (or round a hive). */
export const NEST = Object.freeze({ tank: 'pod', mast: 'spire', bunker: 'spire', silo: 'spire', wall: null, spire: 'spire', pod: 'pod' });
/** The layouts `biome`'s ground draws from, in LAYOUTS' order. */
export const layoutsOf = (biome) => Object.keys(LAYOUTS).filter((k) => LAYOUTS[k].biomes.includes(biome));

/**
 * The stream a layout draws from at a spot it tries: its own, forked by the spot, so what it makes there hangs on the
 * ground there alone, never on the places it tried before (an overlay far off leaves it as it was).
 */
const spotRng = (ctx, kind, p) => ctx.r.fork(`${kind} ${Math.round(p.x)} ${Math.round(p.z)}`);
const angleOff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (p, a, d) => ({ x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d });

/**
 * The sites of a surface: `terrain` unlevelled, `roles` the required targets (dealt round 2 sites for up to 4, else 3),
 * `sector` the sector number (for the optional guards, see GUARD_FROM), `start` the player's start ({ x, z }). Each site
 * is `{ kind, nest, x, z, approach, pads, clear, targets: [{ role, x, z, approach, level }], pieces: [{ kind, x, z,
 * yaw }], guards: [{ role, x, z }], links, dome }`: `kind` its layout, `nest` whether it is dressed as a nest, `pads`
 * `[{ x, z, radius, rim, level }]` for createTerrain, `clear` the circles `[{ x, z, r }]` it keeps everything else out
 * of, `links` a spread outpost's trenches (`[[{ x, z }, { x, z }]]`, else empty) and `dome` a shield network's
 * (`{ x, z, radius, level, relays: [{ x, z, level }] }`, else null). Each target's `approach` is a way it can be shot
 * along. Fewer sites when the ground has no room for more, and then only the roles they have room for (PER_SITE each).
 */
export const planSites = (terrain, seed, siting) => inOneGo(siteSteps(terrain, seed, siting));
/** The same made in steps, as a leg of the journey is under the clouds (see main.js crossOver): it stops now and then in its search for the ground. */
export function* siteSteps(terrain, seed, { roles, sector, start }) {
  const count = roles.length <= 4 ? 2 : 3;
  // Where the first plan finds room for too few sites (its first layouts taking the ground the rest would need), the
  // next turns the layouts' order on, from a stream of its own; the first plan with every site, else the one with most.
  let frames = [], ctx = null;
  for (let turn = 0; turn < layoutsOf(terrain.plan.biome).length + 1 && frames.length < count; turn++) {
    const found = yield* frameSites(terrain, createRng(seed).fork(turn ? `sites ${turn}` : 'sites'), count, start, turn);
    if (!ctx || found.frames.length > frames.length) ({ frames, ctx } = found);
  }
  const dealt = frames.map(() => []);
  roles.forEach((role, i) => {
    const site = dealt[i % frames.length];
    if (site && site.length < PER_SITE) site.push(role);
  });
  const sites = frames.map((frame, i) => finish(ctx, frame, dealt[i], sector, createRng(seed).fork(`site ${i}`), createRng(seed).fork(`guards ${i}`)));
  sites.forEach((site, i) => standIn(site.guards, sector, terrain.plan.biome, createRng(seed).fork(`stand-ins ${i}`)));
  return sites;
}

/** Up to `count` sites' frames from `r`, the biome's layouts in an order of its own turned on `turn`. */
function* frameSites(terrain, r, count, start, turn) {
  const biome = terrain.plan.biome;
  const ctx = { terrain, r, start, biome, liquid: terrain.plan.liquid, taken: [], cells: shuffledCells(r), cache: new Map() };
  const order = shuffle(r, layoutsOf(biome));
  for (let k = 0; k < turn; k++) order.push(order.shift());
  const frames = [];
  for (let i = 0; i < count; i++) {
    const used = new Set(frames.map((f) => f.kind));
    // Never a layout twice while another fits: the unused first, in the surface's order, then the used.
    let frame = null;
    for (const kind of [...order.filter((k) => !used.has(k)), ...order.filter((k) => used.has(k)), 'camp']) {
      yield;
      if ((frame = yield* PLANNERS[kind](ctx))) break;
    }
    if (!frame) break;
    frame.circles = circlesOf(frame);
    ctx.taken.push(...frame.circles);
    frames.push(frame);
  }
  return { frames, ctx };
}

/** The grid's cells over the field, each moved within its cell, shuffled. */
function shuffledCells(r) {
  const cells = [];
  for (let x = -FIELD; x <= FIELD; x += GRID) for (let z = -FIELD; z <= FIELD; z += GRID) cells.push({ x: x + r.range(-0.5, 0.5) * GRID, z: z + r.range(-0.5, 0.5) * GRID });
  return shuffle(r, cells).filter((c) => Math.hypot(c.x, c.z) <= FIELD - 50);
}

function shuffle(r, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** The circles a frame's site keeps to itself: its pads' (with their rims) and its dome's. */
function circlesOf(frame) {
  const pads = [...frame.targets, ...frame.guardSpots, ...frame.pieceSpots, ...frame.courts, ...(frame.dome?.relays ?? [])];
  return [
    ...pads.map((p) => ({ x: p.x, z: p.z, r: p.radius + p.rim })), ...(frame.dome ? [{ x: frame.dome.x, z: frame.dome.z, r: frame.dome.radius + 10 }] : []),
    ...(frame.dome ? frame.dome.relays.flatMap((p) => along(p, edgeOf(frame.dome, p), 20, LINE_CLEAR)) : []),
  ];
}

/**
 * Whether a pad of `radius` (and `rim`) at `p` stands in the field, its edge clear of the start and, `gap` past their
 * circles, its rim clear of every site so far.
 */
function free(ctx, p, radius, rim = 0, gap = SITE_GAP) {
  if (Math.hypot(p.x, p.z) + radius > FIELD || Math.hypot(p.x - ctx.start.x, p.z - ctx.start.z) - radius < START_CLEAR) return false;
  // A camp's relaxed gap lets it near another courtyard, never onto a small pad's rim.
  return ctx.taken.every((c) => Math.hypot(p.x - c.x, p.z - c.z) >= c.r + radius + rim + (c.r >= PAD_RADIUS ? gap : Math.max(0, gap)));
}

/** Whether a target at `p` is far enough from the start: a small pad's edge, and a courtyard's, can be clear of it with a target nearer than that. */
const offStart = (ctx, p) => flat(p, ctx.start) >= TARGET_CLEAR;

/**
 * The raw ground under a pad of `radius` at (x, z), sampled at its centre and on `rings` rings out to its edge,
 * `around` points each: { lo, hi, mean, wet }, the mean weighted by the area each sample stands for.
 */
function groundUnder(terrain, x, z, radius, rings, around) {
  const liquid = terrain.plan.liquid; // wet where it lies over the ground, as terrain.liquidAt has it
  let lo = Infinity, hi = -Infinity, sum = 0, weight = 0, wet = false;
  const add = (px, pz, w) => {
    const h = terrain.heightAt(px, pz);
    if (liquid && liquid.level > h) wet = true;
    lo = Math.min(lo, h); hi = Math.max(hi, h); sum += h * w; weight += w;
  };
  add(x, z, 1 / (8 * around)); // the centre's disc, an eighth of the first ring's share
  for (let i = 1; i <= rings; i++) {
    const r = (radius * i) / rings;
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

/** A small pad (`size` one of PADS) at `p` levelled on ground varying at most `relief`, `{ x, z, radius, rim, level }`, or null. */
function smallPad(ctx, p, size, relief = SMALL_RELIEF, shallows = false) {
  const { radius, rim } = PADS[size];
  const rings = Math.max(2, Math.ceil(radius / 12)), around = Math.max(10, Math.ceil((2 * Math.PI * radius) / 13));
  const level = padLevel(groundUnder(ctx.terrain, p.x, p.z, radius, rings, around), ctx.liquid, relief, shallows);
  return level === null ? null : { x: p.x, z: p.z, radius, rim, level };
}

/**
 * A courtyard's spots: the cells (in the surface's order) whose ground a pad of PAD_RADIUS levels by `tiers`, clear of
 * the sites so far, and a null after every LOOKED it has looked at, for its caller to stop at; sampled coarsely, and finely where the coarse samples pass (both cached for every tier and layout).
 */
function* courtSpots(ctx, tiers) {
  const sample = (cell, fine) => {
    const key = `${fine ? 'f' : 'c'}${cell.x},${cell.z}`;
    if (!ctx.cache.has(key)) ctx.cache.set(key, fine ? groundUnder(ctx.terrain, cell.x, cell.z, PAD_RADIUS, 8, 48) : groundUnder(ctx.terrain, cell.x, cell.z, PAD_RADIUS, 2, 16));
    return ctx.cache.get(key);
  };
  for (const { relief, gap = SITE_GAP, shallows = false } of tiers) {
    for (const [i, cell] of ctx.cells.entries()) {
      if (i % LOOKED === LOOKED - 1) yield null;
      if (!free(ctx, cell, PAD_RADIUS, PAD_RIM, gap)) continue;
      if (padLevel(sample(cell, false), ctx.liquid, relief, shallows) === null) continue;
      const level = padLevel(sample(cell, true), ctx.liquid, relief, shallows);
      if (level !== null) yield { x: cell.x, z: cell.z, radius: PAD_RADIUS, rim: PAD_RIM, level };
    }
  }
}

/** The way out from (x, z) where the surface is lowest `probe` out. */
function lowestWay(terrain, x, z, probe = APPROACH_PROBE) {
  let best = 0, low = Infinity;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, h = terrain.surfaceAt(x + Math.cos(a) * probe, z + Math.sin(a) * probe);
    if (h < low) { low = h; best = a; }
  }
  return best;
}

/**
 * Whether a thing of `radius` at `p` stands in the approach of a target `t` (its `approach`): in the lane APPROACH_LANE
 * either side of it, out to APPROACH_REACH.
 */
export function inApproach(t, p, radius) {
  const dx = p.x - t.x, dz = p.z - t.z, c = Math.cos(t.approach), s = Math.sin(t.approach);
  const ahead = dx * c + dz * s, aside = Math.abs(-dx * s + dz * c);
  return ahead > -radius && ahead - radius < APPROACH_REACH && aside < APPROACH_LANE + radius;
}

/**
 * Whether a shot reaches target pad `t` at angle `a` from APPROACH_REACH out, SHOT_RISE over the surface there (or
 * the pad, if higher), to SHOT_AIM over the pad: the ground (the pad's level on it) under the line all the way.
 */
function shotClear(terrain, t, a) {
  const sx = t.x + Math.cos(a) * APPROACH_REACH, sz = t.z + Math.sin(a) * APPROACH_REACH;
  const y0 = Math.max(t.level, terrain.surfaceAt(sx, sz)) + SHOT_RISE, y1 = t.level + SHOT_AIM;
  const steps = terrain.plan.biome === 'forest' ? 32 : 16; // (a ledge's crest there is narrower than the older worlds' hills, whose sites stay where they are)
  for (let i = 1; i < steps; i++) {
    const k = i / steps, d = APPROACH_REACH * (1 - k), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
    const ground = d <= t.radius ? t.level : d <= t.radius + t.rim ? Math.max(t.level, terrain.surfaceAt(x, z)) : terrain.surfaceAt(x, z);
    if (ground > y0 + (y1 - y0) * k - 3) return false;
  }
  return true;
}

const WAYS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8].map((k) => (k * Math.PI) / 8);
/** The way target pad `t` is open, nearest `preferred`: a clear shot with none of `others` ([{ x, z, radius }]) in it; or null. */
function openWay(terrain, t, preferred, others) {
  for (const off of WAYS) {
    const a = preferred + off, way = { x: t.x, z: t.z, approach: a };
    if (others.some((o) => inApproach(way, o, o.radius))) continue;
    if (shotClear(terrain, t, a)) return a;
  }
  return null;
}

/**
 * Target pads at `spots` (each `{ x, z, prefer }`), each with its `approach` (open, none in another's), or null when one
 * cannot stand or be opened.
 */
function targetPads(ctx, spots, relief = SMALL_RELIEF, shallows = false) {
  const out = [];
  for (const s of spots) {
    if (!offStart(ctx, s) || !free(ctx, s, PADS.target.radius, PADS.target.rim)) return null;
    const pad = smallPad(ctx, s, 'target', relief, shallows);
    if (!pad) return null;
    out.push({ ...pad, prefer: s.prefer });
  }
  for (const t of out) {
    const a = openWay(ctx.terrain, t, t.prefer, out.filter((o) => o !== t).map((o) => ({ x: o.x, z: o.z, radius: TARGET_OPEN / 2 })));
    if (a === null) return null;
    t.approach = a;
  }
  return out;
}

/** Whether something of `radius` at `p` keeps clear of `targets`: out of reach of each and out of each one's approach. */
const clearOfTargets = (targets, p, radius) => targets.every((t) => flat(p, t) >= TARGET_OPEN + radius && !inApproach(t, p, radius));

/** Small pads of `size` at those of `spots` that stand, clear of `targets`, of each other and of `kept` (pads), in the field. */
function spotPads(ctx, spots, size, targets, kept, relief = SMALL_RELIEF, shallows = false) {
  const out = [];
  const reach = size === 'guard' ? GUARD_RADIUS : PADS[size].radius;
  for (const s of spots) {
    if (!free(ctx, s, PADS[size].radius, PADS[size].rim) || !clearOfTargets(targets, s, reach)) continue;
    if ([...kept, ...out].some((o) => flat(o, s) < o.radius + PADS[size].radius + SPOTS_APART)) continue;
    const pad = smallPad(ctx, s, size, relief, shallows);
    if (pad) out.push(pad);
  }
  return out;
}

// ---- The layouts' frames: where a site stands and the spots it offers, before its roles are dealt ----
//
// A frame is `{ kind, x, z, approach, courts, targets, guardSpots, pieceSpots, walls, links, dome }`: `courts` its
// courtyard pads, `targets` PER_SITE target pads (each with its approach), `guardSpots` and `pieceSpots` small pads in
// the order they are taken (apart, so a guard never moves a piece), `walls` a base's outline, `links` a spread outpost's
// trenches and `dome` a network's.

const frame = (kind, x, z, parts) => ({ kind, x, z, approach: null, courts: [], walls: null, links: [], dome: null, guardSpots: [], pieceSpots: [], ...parts });

/**
 * A courtyard's targets side by side across its `approach`, their middle `off` across it from its centre `c`: their
 * pads, open along the approach (the courtyard's level under them), or null.
 */
function courtTargets(ctx, c, approach, off = 0) {
  const across = approach + Math.PI / 2, out = [];
  for (let k = 0; k < PER_SITE; k++) {
    const p = at(c, across, off + (k - (PER_SITE - 1) / 2) * TARGET_GAP);
    const t = { x: p.x, z: p.z, radius: PADS.target.radius, rim: 0, level: c.level, approach };
    if (!offStart(ctx, t) || !shotClear(ctx.terrain, { ...t, radius: c.radius, rim: c.rim }, approach)) return null;
    out.push(t);
  }
  return out;
}

const PLANNERS = {
  /** A walled courtyard on gentle ground, its gate toward the low way in, its targets off to one side of it. */
  base: (ctx) => courtFrame(ctx, 'base', COURT_TIERS, true),
  /** An open circle, as every site was before the layouts: only where none of them fits. */
  camp: (ctx) => courtFrame(ctx, 'camp', CAMP_TIERS, false),
  ridge: (ctx) => ridgeFrame(ctx),
  canyon: (ctx) => canyonFrame(ctx),
  spread: (ctx) => spreadFrame(ctx),
  network: (ctx) => networkFrame(ctx),
  islands: (ctx) => islandsFrame(ctx),
};

function* courtFrame(ctx, kind, tiers, lopsided) {
  let tried = 0;
  for (const court of courtSpots(ctx, tiers)) {
    if (!court) { yield; continue; }
    if (++tried > CANDIDATES) return null;
    const approach = lowestWay(ctx.terrain, court.x, court.z);
    // Lopsided: the targets' middle off to one side of the gate's line, so the courtyard opens round them unevenly.
    const r = spotRng(ctx, kind, court);
    const off = lopsided ? (r.chance(0.5) ? 1 : -1) * r.range(6, 14) : 0;
    const targets = courtTargets(ctx, court, approach, off) ?? courtTargets(ctx, court, approach, 0);
    if (!targets) continue;
    const f = frame(kind, court.x, court.z, { approach, courts: [court], targets, guardSpots: gateSpots(ctx, court, approach, targets, []) });
    if (lopsided) f.walls = outline(r);
    return f;
  }
  return null;
}

/**
 * Guard spots outside a courtyard (`out` from its centre), by its gate and round its sides: small pads clear of its
 * targets and `kept`.
 */
function gateSpots(ctx, court, approach, targets, kept, out = PAD_RADIUS + GATE_OUT) {
  const spots = GATE_TURNS.map((a) => at(court, approach + a, out));
  return spotPads(ctx, spots, 'guard', targets, kept, LEDGE_RELIEF);
}

/** A base's outline: six corners round its centre at WALL_RING, as angles and distances. */
function outline(r) {
  return Array.from({ length: 6 }, (_, k) => ({ a: ((k + r.range(-0.3, 0.3)) / 6) * Math.PI * 2, d: r.range(...WALL_RING) }));
}

/**
 * Walk a feature from `p` along `ang` both ways, `step` at a time, each step moved across it to the best of five
 * (`better(h, best)`), while `holds(q, axis)` and the ground rises or falls at most WALK_CLIMB: the points in order.
 */
function walk(ctx, p, ang, step, holds, better) {
  const H = (q) => ctx.terrain.heightAt(q.x, q.z);
  const pts = [{ ...p, axis: ang }];
  for (const sign of [1, -1]) {
    let c = p, axis = ang;
    for (let k = 0; k < WALK_STEPS; k++) {
      const ahead = at(c, axis + (sign < 0 ? Math.PI : 0), step);
      let best = null;
      for (const s of WALK_ACROSS) {
        const q = at(ahead, axis + Math.PI / 2, s);
        if (!best || better(H(q), H(best))) best = q;
      }
      if (!holds(best, axis) || Math.abs(H(best) - H(c)) > WALK_CLIMB || Math.hypot(best.x, best.z) > FIELD - 40) break;
      const heading = Math.atan2(best.z - c.z, best.x - c.x);
      axis = sign > 0 ? heading : heading + Math.PI;
      c = { ...best, axis };
      if (sign > 0) pts.push(c); else pts.unshift(c);
    }
  }
  return pts;
}

/** The sides of (x, z) across `axis`: how far the ground there stands under it on its left (+) and right (−). */
function sides(terrain, p, axis) {
  const h = terrain.heightAt(p.x, p.z), l = at(p, axis + Math.PI / 2, SIDE), r = at(p, axis - Math.PI / 2, SIDE);
  return { plus: h - terrain.heightAt(l.x, l.z), minus: h - terrain.heightAt(r.x, r.z) };
}

/** Whether (x, z) is on a ridge or a cliff's edge running along `axis`; `k` of the rises (half, as a walk follows one). */
const onRidge = (terrain, p, axis, k = 1) => {
  const { plus, minus } = sides(terrain, p, axis);
  return Math.min(plus, minus) >= RIDGE_RISE * k || (Math.max(plus, minus) >= CLIFF_DROP * k && Math.min(plus, minus) >= -CLIFF_SLACK);
};
/** Whether (x, z) is on a canyon's floor running along `axis`; `k` of the rise. */
const inCanyon = (terrain, p, axis, k = 1) => {
  const { plus, minus } = sides(terrain, p, axis);
  return -Math.max(plus, minus) >= CANYON_RISE * k;
};
/** A feature that holds turned up to FOLLOW_TURN either way; a walk follows one that holds at half its rises. */
const turned = (test, k = 1) => (terrain, p, axis) => [0, FOLLOW_TURN, -FOLLOW_TURN].some((o) => test(terrain, p, axis + o, k));
const follows = (test) => turned(test, 0.5);
/** A quick look before a small pad's: dry at its middle and at four points round it, varying at most SMALL_RELIEF. */
function roughlyLevel(ctx, p) {
  const hs = [p, ...[0, 1, 2, 3].map((k) => at(p, (k * Math.PI) / 2, PADS.target.radius))].map((q) => ctx.terrain.heightAt(q.x, q.z));
  return Math.max(...hs) - Math.min(...hs) <= SMALL_RELIEF && (!ctx.liquid || Math.min(...hs) >= ctx.liquid.level);
}
const dryAt = (ctx, p) => !ctx.liquid || ctx.terrain.heightAt(p.x, p.z) >= ctx.liquid.level + DRY;

/** The first cell (in the surface's order) a feature holds at, in some direction: `{ x, z, axis }`, and a null after every LOOKED, as `courtSpots`. */
function* featureCells(ctx, holds) {
  for (const [i, cell] of ctx.cells.entries()) {
    if (i % LOOKED === LOOKED - 1) yield null;
    if (!dryAt(ctx, cell) || !free(ctx, cell, 60)) continue;
    for (let k = 0; k < 8; k++) {
      const axis = (k / 8) * Math.PI;
      if (holds(ctx.terrain, cell, axis)) { yield { ...cell, axis }; break; }
    }
  }
}

/**
 * Guns along a ridgeline or a cliff's edge, on ledges LEDGE_STEP apart: the targets on every other ledge in its middle,
 * open to the low side; the guards on the ledges between and past them; the pieces behind them and at its ends.
 */
function* ridgeFrame(ctx) {
  let tried = 0;
  for (const start of featureCells(ctx, onRidge)) {
    if (!start) { yield; continue; }
    if (++tried > CANDIDATES) return null;
    const ridge = follows(onRidge), chain = walk(ctx, start, start.axis, LEDGE_STEP, (q, axis) => dryAt(ctx, q) && ridge(ctx.terrain, q, axis), (h, best) => h > best);
    if (chain.length < 5) continue;
    const mid = Math.floor((chain.length - 1) / 2), lo = Math.max(0, Math.min(mid - 2, chain.length - 5));
    const picks = [lo + 0, lo + 2, lo + 4].filter((i) => i < chain.length);
    if (picks.length < PER_SITE || !picks.every((i) => turned(onRidge)(ctx.terrain, chain[i], chain[i].axis))) continue; // its targets on the ridge itself
    const lowSide = (q) => {
      const { plus, minus } = sides(ctx.terrain, q, q.axis);
      return q.axis + (plus >= minus ? Math.PI / 2 : -Math.PI / 2);
    };
    const targets = targetPads(ctx, picks.map((i) => ({ x: chain[i].x, z: chain[i].z, prefer: lowSide(chain[i]) })), LEDGE_RELIEF);
    if (!targets) continue;
    const rest = chain.filter((_, i) => !picks.includes(i));
    const guardSpots = spotPads(ctx, rest, 'guard', targets, [], LEDGE_RELIEF);
    const behind = picks.map((i) => at(chain[i], lowSide(chain[i]) + Math.PI, 62));
    const pieceSpots = spotPads(ctx, [...behind, ...rest.filter((q) => !guardSpots.some((g) => flat(g, q) < 1))], 'piece', targets, guardSpots, LEDGE_RELIEF);
    const c = chain[picks[1]];
    return frame('ridge', c.x, c.z, { targets, guardSpots, pieceSpots, axis: c.axis });
  }
  return null;
}

/**
 * Targets strung along a canyon's floor (or a dry river bed's), 4 steps apart so a pilot flying down it meets them in
 * turn, each open along it; the guards at its mouths and on its rims, the pieces on its rims.
 */
function* canyonFrame(ctx) {
  let tried = 0;
  for (const start of featureCells(ctx, inCanyon)) {
    if (!start) { yield; continue; }
    if (++tried > CANDIDATES) return null;
    const canyon = follows(inCanyon), chain = walk(ctx, start, start.axis, FLOOR_STEP, (q, axis) => dryAt(ctx, q) && canyon(ctx.terrain, q, axis), (h, best) => h < best);
    if (chain.length < 1 + 2 * FLOOR_APART) continue;
    const first = Math.floor((chain.length - 1 - 2 * FLOOR_APART) / 2), picks = [0, 1, 2].map((k) => first + k * FLOOR_APART), mid = chain[picks[1]];
    if (!picks.every((i) => turned(inCanyon)(ctx.terrain, chain[i], chain[i].axis))) continue; // its targets in the canyon itself
    const inward = (i) => Math.atan2(mid.z - chain[i].z, mid.x - chain[i].x);
    const targets = targetPads(ctx, picks.map((i, k) => ({ x: chain[i].x, z: chain[i].z, prefer: k === 1 ? chain[i].axis : inward(i) + Math.PI })), LEDGE_RELIEF);
    if (!targets) continue;
    const mouths = [chain[picks[0] - 2], chain[picks[2] + 2], chain[picks[0] - 3], chain[picks[2] + 3]].filter(Boolean);
    const rims = picks.flatMap((i) => [at(chain[i], chain[i].axis + Math.PI / 2, 75), at(chain[i], chain[i].axis - Math.PI / 2, 75)]);
    const guardSpots = spotPads(ctx, [...mouths, ...rims.filter((_, k) => k % 2 === 0)], 'guard', targets, []);
    const between = [picks[0] + 1, picks[1] + 1].map((i) => [at(chain[i], chain[i].axis + Math.PI / 2, 72), at(chain[i], chain[i].axis - Math.PI / 2, 72)]).flat();
    const pieceSpots = spotPads(ctx, [...between, ...rims.filter((_, k) => k % 2 === 1)], 'piece', targets, guardSpots);
    return frame('canyon', mid.x, mid.z, { targets, guardSpots, pieceSpots, axis: mid.axis });
  }
  return null;
}

/**
 * EMPLACEMENTS small emplacements scattered SPREAD_ACROSS wide, joined by trenches: a target on each of three, open
 * the low way out; the pieces on the rest; the guards each beside a target's emplacement.
 */
function* spreadFrame(ctx) {
  let tried = 0;
  for (const c of ctx.cells) {
    if (!dryAt(ctx, c) || !free(ctx, c, 120)) continue;
    yield;
    if (++tried > CANDIDATES) return null;
    const r = spotRng(ctx, 'spread', c);
    const want = r.int(...EMPLACEMENTS), spots = [];
    for (let t = 0; t < 30 && spots.length < want; t++) {
      const p = at(c, r.range(0, Math.PI * 2), r.range(40, SPREAD_ACROSS[1] / 2 - 20));
      if (spots.some((s) => flat(s, p) < EMPLACE_APART) || !free(ctx, p, PADS.target.radius, PADS.target.rim) || !roughlyLevel(ctx, p)) continue;
      if (smallPad(ctx, p, 'target')) spots.push(p);
    }
    if (spots.length < EMPLACEMENTS[0]) continue;
    const targets = targetPads(ctx, spots.slice(0, PER_SITE).map((p) => ({ ...p, prefer: lowestWay(ctx.terrain, p.x, p.z, 90) })));
    if (!targets) continue;
    const pieceSpots = spotPads(ctx, spots.slice(PER_SITE), 'piece', targets, []);
    const used = [...targets, ...pieceSpots].slice(0, EMPLACEMENTS[0]); // stood whatever the site is dealt (see finish)
    if (used.length < EMPLACEMENTS[0] || Math.max(...used.flatMap((a) => used.map((b) => flat(a, b)))) < SPREAD_ACROSS[0]) continue;
    const beside = targets.flatMap((t) => [-1, 1, 2].map((s) => at(t, t.approach + Math.PI + s * 0.9, 62)));
    const guardSpots = spotPads(ctx, beside, 'guard', targets, pieceSpots);
    return frame('spread', c.x, c.z, { targets, guardSpots, pieceSpots });
  }
  return null;
}

/** The shortest tree joining `nodes` (Prim's): its edges, [[a, b]]. */
function spanning(nodes) {
  if (nodes.length < 2) return [];
  const inTree = [nodes[0]], out = nodes.slice(1), edges = [];
  while (out.length) {
    let best = null;
    for (const a of inTree) for (const [j, b] of out.entries()) if (!best || flat(a, b) < best.d) best = { a, b, j, d: flat(a, b) };
    edges.push([{ x: best.a.x, z: best.a.z }, { x: best.b.x, z: best.b.z }]);
    inTree.push(best.b);
    out.splice(best.j, 1);
  }
  return edges;
}

/**
 * A courtyard under a dome, its targets side by side in its middle, the dome powered by RELAYS relays out round it on
 * pads of their own, RELAY_OUT past its edge (their lines run along the ground to it); the guards beside the relays,
 * then round the dome outside it (never under it, where your fire could not reach them); the pieces in the
 * courtyard's ring. The first courtyard spot (in the surface's order) where it all finds room.
 */
function* networkFrame(ctx) {
  let tried = 0;
  for (const court of courtSpots(ctx, COURT_TIERS.slice(0, 2))) {
    if (!court) { yield; continue; }
    if (++tried > CANDIDATES) return null;
    const f = networkAt(ctx, court);
    if (f) return f;
  }
  return null;
}

/** A shield network on `court`, or null where its targets or its relays find no room. */
function networkAt(ctx, court) {
  const approach = lowestWay(ctx.terrain, court.x, court.z);
  const targets = courtTargets(ctx, court, approach);
  if (!targets) return null;
  const r = spotRng(ctx, 'network', court);
  const n = r.int(...RELAYS), turn = r.range(0, Math.PI * 2), relays = [];
  for (let k = 0; k < n; k++) {
    for (let t = 0; t < 12; t++) {
      const p = at(court, turn + (k / n) * Math.PI * 2 + r.range(-0.5, 0.5), NETWORK_DOME + r.range(...RELAY_OUT));
      if (!free(ctx, p, PADS.relay.radius, PADS.relay.rim)) continue;
      const pad = smallPad(ctx, p, 'relay');
      if (pad && relays.every((o) => flat(o, pad) > 150)) { relays.push(pad); break; }
    }
  }
  if (relays.length < RELAYS[0]) return null;
  const outward = relays.map((p) => at(p, Math.atan2(p.z - court.z, p.x - court.x) + r.range(-0.6, 0.6), 50));
  const besideRelays = spotPads(ctx, outward, 'guard', targets, relays);
  const guardSpots = [...besideRelays, ...gateSpots(ctx, court, approach, targets, [...relays, ...besideRelays], NETWORK_DOME + NETWORK_GUARD_OUT)];
  const dome = { x: court.x, z: court.z, radius: NETWORK_DOME, level: court.level, relays };
  return frame('network', court.x, court.z, { approach, courts: [court], targets, guardSpots, dome, ring: true });
}

/**
 * Targets split across small islands (or rock shelves over lava), each with liquid round it, within ISLAND_REACH of the
 * first; the guards and the pieces on the islands past them, in turn.
 */
function* islandsFrame(ctx) {
  if (!ctx.liquid) return null;
  const wetAround = (p) => {
    let n = 0;
    for (let k = 0; k < 8; k++) {
      const q = at(p, (k / 8) * Math.PI * 2, ISLAND_PROBE);
      if (ctx.terrain.heightAt(q.x, q.z) < ctx.liquid.level) n++;
    }
    return n;
  };
  ctx.islands ??= ctx.cells.filter((c) => dryAt(ctx, c) && wetAround(c) >= ISLAND_WET); // once a surface
  let tried = 0;
  for (const c of ctx.islands) {
    if (!free(ctx, c, 60)) continue;
    yield;
    if (++tried > CANDIDATES) return null;
    const spots = [c];
    for (const o of ctx.islands) {
      if (spots.length >= PER_SITE + 5) break;
      if (flat(o, c) > ISLAND_REACH || spots.some((s) => flat(s, o) < 95)) continue;
      spots.push(o);
    }
    if (spots.length < PER_SITE) continue;
    const targets = targetPads(ctx, spots.slice(0, PER_SITE).map((p) => ({ ...p, prefer: lowestWay(ctx.terrain, p.x, p.z, 90) })), SMALL_RELIEF, true);
    if (!targets) continue;
    const extra = spots.slice(PER_SITE);
    const guardSpots = spotPads(ctx, extra.filter((_, k) => k % 2 === 0), 'guard', targets, [], SMALL_RELIEF, true);
    const pieceSpots = spotPads(ctx, extra.filter((_, k) => k % 2 === 1), 'piece', targets, guardSpots, SMALL_RELIEF, true);
    return frame('islands', c.x, c.z, { targets, guardSpots, pieceSpots });
  }
  return null;
}

// ---- A frame dealt its roles: the site ----

/**
 * The site of `frame` holding `roles`, dressed as a nest on living ground or round a hive: its targets on the first of
 * its target pads, its pieces (from `r`) and its optional guards (flak by the sector, then up to one other unlocked
 * defense, two from sector 6, drawn from `g` so the rest stand as without them), and only the pads something stands on.
 */
function finish(ctx, f, roles, sector, r, g) {
  const { biome } = ctx;
  const nest = livingGround(biome) || roles.includes('hive');
  const targets = f.targets.slice(0, roles.length);
  // A target's spot left empty (the site dealt fewer) holds pieces instead, first: a spread outpost's emplacement stays one.
  const pieceSpots = court0(f) ? f.pieceSpots : [...f.targets.slice(roles.length), ...f.pieceSpots];
  const site = {
    kind: f.kind, nest, x: f.x, z: f.z, approach: f.approach, pads: [...f.courts], clear: [],
    targets: targets.map((t, k) => ({ role: groundRole(biome, roles[k]), x: t.x, z: t.z, approach: t.approach, level: t.level })),
    pieces: [], guards: [], links: [], dome: f.dome,
  };
  if (f.dome) site.pads.push(...f.dome.relays.map(padOf));
  const placed = [];
  const fits = (x, z, radius) => clearOfTargets(site.targets, { x, z }, radius) && placed.every((p) => Math.hypot(x - p.x, z - p.z) >= radius + p.radius + SPACING);
  const court = f.courts[0] ?? null;
  const inRing = (x, z, radius) => {
    const d = Math.hypot(x - court.x, z - court.z);
    return d - radius >= RING_IN && d + radius <= RING_OUT && angleOff(Math.atan2(z - court.z, x - court.x), site.approach) - Math.asin(Math.min(1, radius / d)) >= APPROACH_HALF;
  };
  const dressed = (kind) => (nest ? NEST[kind] : kind);
  if (f.walls && !nest) placed.push(...standWalls(site, court, f.walls));
  const used = new Set();
  const spotFor = (spots, kind, n) => spots.find((s) => !used.has(s) && (n - 1) * ROW_GAP / 2 + STRUCTURES[kind].radius <= s.radius);
  for (const [base, n] of LAYOUTS[f.kind].groups) {
    const kind = dressed(base);
    if (!kind) continue;
    const radius = STRUCTURES[kind].radius;
    if (court) {
      // In a courtyard's ring, at random, clear of the gate.
      for (let t = 0; t < TRIES; t++) {
        const a = r.range(0, Math.PI * 2), d = r.range(RING_IN + radius, RING_OUT - radius), along = a + Math.PI / 2;
        const cx = court.x + Math.cos(a) * d, cz = court.z + Math.sin(a) * d;
        const row = Array.from({ length: n }, (_, k) => [cx + Math.cos(along) * (k - (n - 1) / 2) * ROW_GAP, cz + Math.sin(along) * (k - (n - 1) / 2) * ROW_GAP]);
        if (!row.every(([x, z]) => inRing(x, z, radius) && fits(x, z, radius))) continue;
        for (const [x, z] of row) { placed.push({ x, z, radius }); site.pieces.push({ kind, x, z, yaw: n > 1 ? along : r.range(0, Math.PI * 2) }); }
        break;
      }
      continue;
    }
    // On a spot of its own, its pad under it.
    const spot = spotFor(pieceSpots, kind, n);
    if (!spot) continue;
    used.add(spot);
    const along = r.range(0, Math.PI * 2);
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * ROW_GAP, x = spot.x + Math.cos(along) * off, z = spot.z + Math.sin(along) * off;
      placed.push({ x, z, radius });
      site.pieces.push({ kind, x, z, yaw: n > 1 ? along : r.range(0, Math.PI * 2) });
    }
    site.pads.push(padOf(spot));
  }
  // A base's bunkers flank its gate, inside it.
  if (f.kind === 'base' && !nest) {
    for (const side of [1, -1]) {
      const a = site.approach + side * (APPROACH_HALF + 0.3), x = court.x + Math.cos(a) * 72, z = court.z + Math.sin(a) * 72;
      if (fits(x, z, STRUCTURES.bunker.radius)) { placed.push({ x, z, radius: STRUCTURES.bunker.radius }); site.pieces.push({ kind: 'bunker', x, z, yaw: a + Math.PI / 2 }); }
    }
  }
  // The guards: on the layout's guard spots, or in a courtyard's ring; flak first, then the extras.
  // Past the layout's own guard spots, more round the targets it stands (none in a courtyard, whose ring has room).
  // On an island's shore they may stand out over the shallows, as its targets may.
  const near = court ? [] : site.targets.flatMap((t) => [0, 1, -1, 2, -2].map((k) => at(t, t.approach + Math.PI + k * 0.7, GUARD_NEAR)));
  const guardSpots = [...f.guardSpots, ...spotPads({ ...ctx, taken: ctx.taken.filter((c) => !f.circles.includes(c)) }, near, 'guard', site.targets, [...f.guardSpots, ...pieceSpots, ...targets], LEDGE_RELIEF, f.kind === 'islands')];
  const guardAt = (role, draw) => {
    const spot = guardSpots.find((s) => !used.has(s) && fits(s.x, s.z, GUARD_RADIUS));
    if (spot) {
      used.add(spot);
      placed.push({ x: spot.x, z: spot.z, radius: GUARD_RADIUS });
      site.guards.push({ role: groundRole(biome, role), x: spot.x, z: spot.z });
      site.pads.push(padOf(spot));
      return;
    }
    if (!court || site.dome) return; // (a network's ring is under its dome, out of your fire's reach)
    for (let t = 0; t < TRIES; t++) {
      const a = draw.range(0, Math.PI * 2), d = draw.range(RING_IN + GUARD_RADIUS, RING_OUT - GUARD_RADIUS);
      const x = court.x + Math.cos(a) * d, z = court.z + Math.sin(a) * d;
      if (!inRing(x, z, GUARD_RADIUS) || !fits(x, z, GUARD_RADIUS)) continue;
      placed.push({ x, z, radius: GUARD_RADIUS });
      site.guards.push({ role: groundRole(biome, role), x, z });
      return;
    }
  };
  const flak = sector < GUARD_FROM.flak ? 0 : sector < 9 ? 1 : 2;
  for (let i = 0; i < flak; i++) guardAt('flak', r);
  const open = Object.keys(GUARD_FROM).filter((role) => role !== 'flak' && GUARD_FROM[role] <= sector);
  const extra = Math.min(open.length, MAX_GUARDS - flak, sector < 6 ? 1 : 2);
  for (let i = 0; i < extra; i++) guardAt(open.splice(g.int(0, open.length - 1), 1)[0], g);
  // The targets' pads last, so they level over every rim near them; a spread outpost's emplacements linked.
  if (!court) site.pads.push(...targets.map(padOf));
  if (f.kind === 'spread') site.links = spanning([...targets, ...pieceSpots.filter((p) => used.has(p))]);
  site.clear = [
    ...site.pads.map((p) => ({ x: p.x, z: p.z, r: p.radius + p.rim })),
    ...(site.dome ? [{ x: site.dome.x, z: site.dome.z, r: site.dome.radius + 10 }] : []),
    ...site.links.flatMap(([a, b]) => along(a, b, 20, LINE_CLEAR)),
    ...(site.dome ? site.dome.relays.flatMap((p) => along(p, edgeOf(site.dome, p), 20, LINE_CLEAR)) : []),
  ];
  return site;
}

const padOf = ({ x, z, radius, rim, level }) => ({ x, z, radius, rim, level });
const court0 = (f) => f.courts.length > 0;
/** Where the line from `p` meets `dome`'s edge on the ground. */
const edgeOf = (dome, p) => at(dome, Math.atan2(p.z - dome.z, p.x - dome.x), dome.radius);
/** Circles of `r` every `step` along the ground from `a` to `b`: what keeps the props off a trench or a line. */
function along(a, b, step, r) {
  const n = Math.max(1, Math.ceil(flat(a, b) / step));
  return Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n, r }));
}

/**
 * A base's walls along its outline (`corners`, round `court`), WALL_GAP apart, a gate left where its approach crosses
 * it and none within TARGET_OPEN of a target: the circles they stand in, for the pieces to keep out of.
 */
function standWalls(site, court, corners) {
  const length = STRUCTURES.wall.radius * 2, circles = [];
  for (let k = 0; k < corners.length; k++) {
    const a = at(court, corners[k].a, corners[k].d), b = at(court, corners[(k + 1) % corners.length].a, corners[(k + 1) % corners.length].d);
    const span = flat(a, b), yaw = Math.atan2(b.z - a.z, b.x - a.x), n = Math.floor((span + WALL_GAP) / (length + WALL_GAP));
    const lead = (span - (n * length + (n - 1) * WALL_GAP)) / 2;
    for (let i = 0; i < n; i++) {
      const d = lead + length / 2 + i * (length + WALL_GAP), x = a.x + Math.cos(yaw) * d, z = a.z + Math.sin(yaw) * d;
      const ends = [-1, 1].map((s) => ({ x: x + Math.cos(yaw) * STRUCTURES.wall.radius * s, z: z + Math.sin(yaw) * STRUCTURES.wall.radius * s }));
      if (ends.some((e) => angleOff(Math.atan2(e.z - court.z, e.x - court.x), site.approach) < APPROACH_HALF)) continue; // the gate
      const along = [-10, 0, 10].map((o) => ({ x: x + Math.cos(yaw) * o, z: z + Math.sin(yaw) * o, radius: WALL_DEPTH }));
      if (!along.every((c) => site.targets.every((t) => flat(c, t) >= TARGET_OPEN + c.radius))) continue;
      site.pieces.push({ kind: 'wall', x, z, yaw });
      circles.push(...along);
    }
  }
  return circles;
}

/** `count` values from `from` to `to`, evenly spaced (just `from` for one). */
const spaced = (from, to, count) => Array.from({ length: count }, (_, i) => (count === 1 ? from : from + ((to - from) * i) / (count - 1)));

/** A bone spire's: up its spine, down the spurs that hang on its outer side, round its claws and out to its ribs. */
function spireSpheres(at) {
  const lean = (h) => 1.5 * (h / 40) ** 2, wide = (h) => 4 - (2.8 * h) / 40;
  return [
    ...spaced(2, 38.5, 17).map((h) => at(lean(h) + 0.12, h, 0, wide(h) * 0.86 + 0.4)),
    at(-4.2, 1.2, 0.4, 2), // the lowest spur
    ...spaced(0.5, 30, 9).slice(1).map((h) => at(lean(h) - wide(h) * 0.9 - 0.39, h, 0, wide(h) * 0.55 - 0.1)),
    ...[0, 1, 2, 3, 4].map((i) => { const a = ((i + 0.5) / 5) * Math.PI * 2; return at(Math.sin(a) * 3.66, 1.2, -Math.cos(a) * 3.66, 1.5); }),
    ...[6, 15, 24].flatMap((h) => [1, -1].map((side) => at(lean(h) + 0.3, h, side * wide(h) * 0.92, 1.55))),
  ];
}

/**
 * The spheres a structure (`{ kind, x, z, yaw }`, standing at height `y`) is solid with, as [{ pos: [x, y, z],
 * radius }], fitted to the shape render/sites.js draws for it (its length along its yaw): a column of them up a
 * tank, silo or mast, two rows along a wall or a bunker, two for a pod, and a spire's by its parts (spireSpheres).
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
    case 'pod': return [at(0.25, 3.3, 0, 4), at(0, 5.5, 0, 1.75)]; // its split shell, and the sac standing out of it
    case 'mast': return spaced(1.2, 44.8, 20).map((h) => at(0, h, 0, 1.6)); // round a pole under 1 thick, its arms and beacon
    case 'silo': return column(() => 10, 24);
    case 'spire': return spireSpheres(at);
    case 'wall': return rows([[2.5, 0, 3.5, 10, 13], [7, 0, 3, 11, 13]]);
    case 'bunker': return rows([[1.5, -1.8, 3.4, 4, 6], [1.5, 1.8, 3.4, 4, 6], [4, 0, 2.4, 4, 5]]);
    default: throw new Error(`unknown structure '${kind}'`);
  }
}
