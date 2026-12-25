// A city's districts: where its required targets stand, planned from the seed on the ground as it is (before the
// pads level it), so the sim and the view always agree. Each district is a one-way shield dome over its centre, with
// its target up on a stand (a roof, a raised plaza or a tower top, so it is fought from a normal height) and a few
// optional guards round it under the dome, and the generator that powers it on a plaza just outside, where the player
// can always reach it. From NETWORK_FROM a city may make one district a shield network (the ground sites design, §2):
// one or two relays on rooftops just outside its dome power it with its generator. A city in a run has districts in
// place of sites.
import { createRng } from '../core/rng.js';
import { CITY_FROM } from './scene.js';
import { GUARD_FROM, standIn } from './sites.js';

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
export const NETWORK_FROM = 7; // from this sector a city may make one district a shield network…
const NETWORK_ODDS = 0.5;      // …this often,
const RELAYS = [1, 2];         // …with this many relays besides its generator…
export const MAX_CITY_RELAYS = RELAYS[1];
const RELAY_OUT = [60, 140];   // …each on a roof this far out past its dome,
const RELAY_TURN = 1.1;        // this far round it from its generator and from each other (radians),
const RELAY_GAP = 80;          // this far from every generator, RELAY_APART from each other,
const RELAY_APART = 120;
const RELAY_LINE = 20;         // and its line, from its roof's edge to its dome, this clear of every other dome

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

/**
 * A rooftop relay's roof at (x, z), from `s`: a slab block of the city's shapes 32–48 high, `top` over its foot, as a
 * roof stand (see planStand).
 */
function roofStand(s, x, z) {
  const depth = s.range(30, 36), size = s.range(22, 28), height = s.range(32, 48);
  return { kind: 'roof', shape: 'block', x, z, size, depth, height, top: height, yaw: s.range(0, Math.PI), reach: size };
}

/** Where a line from `stand`'s centre toward (tx, tz) leaves its top: the edge of its block (half `size` along its yaw, half `depth` across). */
function roofEdge(stand, tx, tz) {
  const a = Math.atan2(tz - stand.z, tx - stand.x), c = Math.cos(a - stand.yaw), s = Math.sin(a - stand.yaw);
  const d = Math.min(Math.abs(c) > 1e-9 ? stand.size / Math.abs(c) : Infinity, Math.abs(s) > 1e-9 ? stand.depth / 2 / Math.abs(s) : Infinity);
  return { x: stand.x + Math.cos(a) * d, z: stand.z + Math.sin(a) * d };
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
 * `count` (districtCount's, unless a convoy takes one district's place: see gen/convoys.js) is how many it plans; the
 * first of them stand where they would among more.
 */
export function planDistricts(terrain, seed, { sector, start, count = districtCount(sector) }) {
  const r = createRng(seed).fork('districts'), s = createRng(seed).fork('district stands');
  const out = [];
  const roles = unlocked(sector);
  const pad = (x, z, size) => ({ x, z, ...size, level: terrain.heightAt(x, z) });
  for (let n = count, t = 0; out.length < n && t < TRIES * n; t++) {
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
    out.push({ x, z, dome, pad: pad(x, z, TARGET_PAD), stand, target, guards, generator: { x: gx, z: gz, pad: pad(gx, gz, GENERATOR_PAD), guard }, relays: [] });
  }
  out.forEach((d, i) => standIn([...d.guards, ...(d.generator.guard ? [d.generator.guard] : [])], sector, 'city', createRng(seed).fork(`stand-ins ${i}`)));
  placeRelays(out, createRng(seed).fork('district relays'), sector, pad);
  return out;
}

/**
 * From NETWORK_FROM, NETWORK_ODDS of the time, one of `districts` a shield network: RELAYS relays, each `{ x, z, stand,
 * edge, pad }` on a roof (see roofStand) RELAY_OUT past its dome, `edge` where its line leaves the roof toward the dome.
 * Drawn from `n`, their own stream, so the districts stand where they would without them.
 */
function placeRelays(districts, n, sector, pad) {
  if (sector < NETWORK_FROM || !districts.length || !n.chance(NETWORK_ODDS)) return;
  const d = districts[n.int(0, districts.length - 1)], want = n.int(...RELAYS), from = Math.atan2(d.generator.z - d.z, d.generator.x - d.x);
  const turns = [from];
  for (let t = 0; t < 80 && d.relays.length < want; t++) {
    const a = from + n.range(RELAY_TURN, Math.PI * 2 - RELAY_TURN), out = d.dome + n.range(...RELAY_OUT);
    const x = d.x + Math.cos(a) * out, z = d.z + Math.sin(a) * out, here = { x, z };
    if (Math.max(Math.abs(x), Math.abs(z)) > GENERATOR_ARENA) continue;
    if (turns.some((o) => Math.abs(Math.atan2(Math.sin(a - o), Math.cos(a - o))) < RELAY_TURN)) continue;
    if (districts.some((o) => flat(here, o) <= o.dome + GENERATOR_GAP || flat(here, o.generator) < RELAY_GAP)) continue;
    if (d.relays.some((o) => flat(here, o) < RELAY_APART)) continue;
    const stand = roofStand(n, x, z), edge = roofEdge(stand, d.x, d.z);
    const crosses = districts.some((o) => o !== d && Array.from({ length: 21 }, (_, i) => ({ x: edge.x + ((d.x - edge.x) * i) / 20, z: edge.z + ((d.z - edge.z) * i) / 20 }))
      .some((p) => flat(p, d) >= d.dome && flat(p, o) <= o.dome + RELAY_LINE));
    if (crosses) continue;
    turns.push(a);
    d.relays.push({ x, z, stand, edge, pad: pad(x, z, GENERATOR_PAD) });
  }
}

const DOME_CLEAR = 10;         // a city's buildings keep this far out of a dome…
const PLAZA = 60;              // …and this far from a generator (which, with the dome's clearing, keeps them off its line too)…
const ROOF_CLEAR = 12;         // …and this past a rooftop relay's roof, and LINE_CLEAR from its line along the street
const LINE_CLEAR = 10;
/**
 * What a city's district keeps clear of its buildings (and its landmark): its dome, its generator's plaza, and each
 * rooftop relay's roof (the relay's stand stands there instead) and its line, from the roof's edge to the dome.
 */
export const districtClear = (d) => [
  { x: d.x, z: d.z, r: d.dome + DOME_CLEAR }, { x: d.generator.x, z: d.generator.z, r: PLAZA },
  ...d.relays.flatMap((relay) => {
    const to = { x: d.x + (relay.edge.x - d.x) * (d.dome / Math.hypot(relay.edge.x - d.x, relay.edge.z - d.z)), z: d.z + (relay.edge.z - d.z) * (d.dome / Math.hypot(relay.edge.x - d.x, relay.edge.z - d.z)) };
    const n = Math.max(1, Math.ceil(Math.hypot(to.x - relay.edge.x, to.z - relay.edge.z) / LINE_CLEAR));
    return [{ x: relay.x, z: relay.z, r: relay.stand.reach + ROOF_CLEAR },
      ...Array.from({ length: n + 1 }, (_, i) => ({ x: relay.edge.x + ((to.x - relay.edge.x) * i) / n, z: relay.edge.z + ((to.z - relay.edge.z) * i) / n, r: LINE_CLEAR }))];
  }),
];
