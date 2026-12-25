// One landmark on every surface: a great, unbreakable place seen across the map and fought round, its kind one of the
// biome's. Planned on the levelled ground from the seed, as plain data the sim and the view share: what it is made
// of (round bars and balls, for a wreck a space hulk, or the shapes of gen/relics.js), the spheres it is solid with, and
// the legs it rests on.
import { createRng } from '../core/rng.js';
import { CITY_BLOCK } from './city.js';
import { CHAIN_COVER, add, chainSteps, dist, normalize, scale } from './geom.js';
import { HULK_SPACING, hulkSpheres } from './hulks.js';
import { RELICS } from './relics.js';
import { ON_STREETS } from './relicscity.js';
import { SURFACE } from './terrain.js';

/**
 * Each biome's landmarks, a surface drawing one of them evenly. A dead walker (`walker`) never stands on a planet with a
 * live one: whatever plans a live one looks at `sim.landmark.kind` first.
 */
export const LANDMARKS = Object.freeze({
  rocky: ['wreck', 'dish', 'digger'], ice: ['ribcage', 'icebound', 'drill'], desert: ['obelisks', 'ring', 'walker'], lava: ['rig', 'foundry', 'dam'], ocean: ['platform', 'warship', 'needles'], city: ['arcology', 'bowl', 'split'], alien: ['swallowed', 'shell', 'stalk'],
});
const WET = new Set(['rig', 'platform', 'warship', 'needles', 'foundry', 'dam']); // these stand in the liquid, the rest on dry ground
const RING = [800, 1500];  // it stands this far from the start…
const START_GAP = 500;     // …every sphere this clear of the start…
export const SITE_GAP = 55;  // …and this past every circle a site keeps clear (see gen/sites.js), room to fly between…
const EDGE = SURFACE.half - 100; // …and inside the arena
const TALL = { walker: [40, 90], warship: [90, 130], dish: [100, 230], icebound: [90, 160], bowl: [130, 170] }, TALLEST = [150, 300]; // its top over the ground (or liquid) at its centre: some kinds', and the rest's
const SHOAL = 18;          // the depth of water a broken warship lies best in
const CANDIDATES = 48;     // spots compared, the best that fits taken…
const MAX_TRIES = 1000;    // …or if none does, more tried until one fits
const SINK = 6;            // a leg reaches this far under the floor
const LEVEL_POINTS = 12;   // the ground a spot is judged on: its centre and two rings of this many
const HELIPAD = 20;        // a platform's helipad's radius…
const PAD_LIFT = 5.1;      // …its centre this far over the deck: a 1.2-thick disc lying on the 4.5-round brace under it

/**
 * The spheres a bar (`{ a, b, r0, r1 }`, radius r0 at a to r1 at b) is solid with: a chain along it (see chainSteps),
 * or one sphere round a bar no longer than it is thick.
 */
export function barSpheres({ a, b, r0, r1 }) {
  const length = dist(a, b), at = (t) => add(a, scale(add(b, scale(a, -1)), t / length));
  const r = (t) => r0 + ((r1 - r0) * t) / length;
  if (length <= Math.max(r0, r1)) return [{ pos: at(length / 2), radius: Math.hypot(length / 2, Math.max(r0, r1)) }];
  return chainSteps(length, r).map((t) => ({ pos: at(t), radius: r(t) * CHAIN_COVER }));
}

/**
 * The landmark of a surface (`terrain`, levelled round its `sites`) for `seed`, `start` its start ({ x, z }):
 * { kind, x, z, height, reach, bars, orbs, pads, wreck, spheres, legs }. It is built of `bars` ({ a, b, r0, r1, trim })
 * and `orbs` ({ c, r, trim }), or is a `wreck` (a hulk, { seed, pieces }, as planHulks makes); `pads` ({ c, r, trim },
 * a platform's helipad) are flat discs drawn on it but not solid, too thin for spheres to fit; one drawn with the ship
 * kit has `relic` ({ pieces, stacks, flow }, see gen/relics.js; else null) in place of bars; `spheres` are what it
 * is solid with ([{ pos, radius }]), reaching `reach` out from its centre (x, z); its top stands `height` over the
 * ground there; `legs` ([{ x, z }]) are where it rests on the floor. Of the spots tried in the ring round the start,
 * clear of the sites and of each of `clear` ([{ x, z, r }]: a city's domes and plazas), it takes the most level (one in
 * the liquid: the most over it, or the nearest to its depth). A kind that fits nowhere in MAX_TRIES gives way to the
 * biome's next; null when none does, and the surface has no landmark. `kinds`: these, in this order, and not the seed's.
 */
export function planLandmark(terrain, seed, { start, sites, clear = [], kinds = kindsFor(terrain.plan.biome, seed) }) {
  for (const kind of kinds) {
    const landmark = place(kind, terrain, seed, { start, sites, clear });
    if (landmark) return landmark;
  }
  return null;
}

/** `biome`'s landmarks in the order `seed` tries them: its own draw first. The draw is its own stream, so where a kind stands is the same whatever others there are. */
function kindsFor(biome, seed) {
  const all = LANDMARKS[biome], first = createRng(seed).fork('landmark kind').int(0, all.length - 1);
  return [...all.slice(first), ...all.slice(0, first)];
}

function place(kind, terrain, seed, { start, sites, clear }) {
  const wet = WET.has(kind), r = createRng(seed).fork('landmark');
  const spot = () => {
    const angle = r.range(0, Math.PI * 2), d = r.range(RING[0], RING[1]), yaw = r.range(0, Math.PI * 2), build = r.int(0, 0x7fffffff);
    const x = start.x + Math.cos(angle) * d, z = start.z + Math.sin(angle) * d;
    if (ON_STREETS[kind]) return onStreets(kind, terrain, start, { x, z, yaw, build });
    return (terrain.liquidAt(x, z) !== null) === wet ? assemble(kind, terrain, x, z, yaw, createRng(build)) : null;
  };
  const standsAt = (built) => { const landmark = built.finish(); return fits(landmark, start, sites, clear) ? landmark : null; };
  // The best spots first, by their ground alone: laying out the solids is most of the work, so only those that come up are laid.
  const tried = Array.from({ length: CANDIDATES }, spot).filter(Boolean);
  for (const built of tried) built.score ??= judge(terrain, { kind, x: built.x, z: built.z, reach: built.about ?? built.finish().reach }, wet);
  for (const built of tried.sort((a, b) => a.score - b.score)) {
    const landmark = standsAt(built);
    if (landmark) return landmark;
  }
  for (let i = CANDIDATES; i < MAX_TRIES; i++) {
    const built = spot(), landmark = built && standsAt(built);
    if (landmark) return landmark;
  }
  return null;
}

/** As `assemble`, for one that keeps to a city's streets: moved to the crossing or the middle of the block nearest `x`, `z`, square to them; null where that is out of the ring. */
function onStreets(kind, terrain, start, { x, z, yaw, build }) {
  const half = ON_STREETS[kind] === 'block' ? CITY_BLOCK / 2 : 0, near = (v) => Math.round((v - half) / CITY_BLOCK) * CITY_BLOCK + half, [px, pz] = [near(x), near(z)], d = Math.hypot(px - start.x, pz - start.z);
  return d < RING[0] || d > RING[1] ? null : assemble(kind, terrain, px, pz, (Math.round((yaw / Math.PI) * 2) * Math.PI) / 2, createRng(build));
}

/**
 * The landmark of `kind` built at (x, z) facing `yaw`, or null where it cannot stand: `{ x, z, score, about, finish }`, `finish()`
 * the whole of it with its solids (see planLandmark), `score` and `about` a relic's own (see gen/relics.js) or undefined.
 */
function assemble(kind, terrain, x, z, yaw, r) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  // Its frame: u along its yaw, v across, y the world's height.
  const P = (u, y, v) => [x + c * u - s * v, y, z + s * u + c * v];
  const frame = {
    P,
    face: (turn) => turn.map((_, i) => turn[0].map((_, j) => [c * turn[0][j] - s * turn[2][j], turn[1][j], s * turn[0][j] + c * turn[2][j]][i])), // a turn in its frame, in the world
    floor: (u, v) => { const [px, , pz] = P(u, 0, v); return terrain.heightAt(px, pz); },
    ground: terrain.surfaceAt(x, z),
    terrainAt: (px, pz) => terrain.heightAt(px, pz), // the floor under a world point
    across: [-s, c], // the horizontal way across its yaw, [x, z]
    leg: (u, v) => { const [px, , pz] = P(u, 0, v); return { x: px, z: pz }; },
    // Whether a piece lying from a to b, `radius` round, rests on the ground all along: never more than its radius of
    // air under it (else it bridges a hollow, a canyon or a trough, as if it floated).
    rests: (a, b, radius) => steps(0, 1, 16).every((t) => {
      const p = add(a, scale(add(b, scale(a, -1)), t));
      return p[1] - radius - terrain.heightAt(p[0], p[2]) <= radius;
    }),
  };
  const built = (BUILD[kind] ?? RELICS[kind])(r, frame);
  if (!built) return null;
  const { bars = [], orbs = [], pads = [], wreck = null, legs, pieces, stacks = [], flow = null, lay, score, about } = built;
  let whole = null;
  const finish = () => {
    if (whole) return whole;
    const { rods = [], balls = [] } = lay?.() ?? {};
    const spheres = [...bars.flatMap(barSpheres), ...rods.flatMap(barSpheres), ...balls, ...orbs.map((o) => ({ pos: o.c, radius: o.r })), ...(wreck ? hulkSpheres([wreck]) : [])];
    const top = Math.max(...spheres.map((q) => q.pos[1] + q.radius));
    const reach = Math.max(...spheres.map((q) => Math.hypot(q.pos[0] - x, q.pos[2] - z) + q.radius));
    whole = { kind, x, z, height: top - frame.ground, reach, bars, orbs, pads, wreck, relic: pieces ? { pieces, stacks, flow } : null, spheres, legs };
    return whole;
  };
  return { x, z, score, about, finish };
}

/** Whether `landmark` is tall enough, inside the arena and clear of the start, every site and every circle of `clear`. */
function fits(landmark, start, sites, clear) {
  const [low, high] = TALL[landmark.kind] ?? TALLEST;
  if (landmark.height < low || landmark.height > high) return false;
  const near = clear.filter((c) => Math.hypot(landmark.x - c.x, landmark.z - c.z) < c.r + landmark.reach); // a rail has hundreds
  return landmark.spheres.every(({ pos: [px, , pz], radius }) => Math.max(Math.abs(px), Math.abs(pz)) + radius <= EDGE
    && Math.hypot(px - start.x, pz - start.z) - radius >= START_GAP
    && sites.every((site) => site.clear.every((c) => Math.hypot(px - c.x, pz - c.z) - radius >= c.r + SITE_GAP))
    && near.every((c) => Math.hypot(px - c.x, pz - c.z) - radius >= c.r));
}

/** A spot's score, lower better: how much the ground varies under it, or for a `wet` kind, how much of it is dry (a warship: how far its water is from SHOAL deep). */
function judge(terrain, { kind, x, z, reach }, wet) {
  let lo = Infinity, hi = -Infinity, dry = 0, off = 0, n = 0;
  for (const ring of [0, 0.5, 0.9]) {
    for (let k = 0; k < (ring ? LEVEL_POINTS : 1); k++) {
      const a = (k / LEVEL_POINTS) * Math.PI * 2, px = x + Math.cos(a) * reach * ring, pz = z + Math.sin(a) * reach * ring;
      const h = terrain.heightAt(px, pz);
      lo = Math.min(lo, h); hi = Math.max(hi, h); n++;
      if (terrain.liquidAt(px, pz) === null) dry++;
      if (kind === 'warship') off += Math.abs(terrain.surfaceAt(px, pz) - h - SHOAL);
    }
  }
  return kind === 'warship' ? off / n : wet ? dry / n : hi - lo;
}

/** A bar from a to b, radius r0 to r1 (r0 throughout without one); `trim` paints it in the kind's second colour. */
const bar = (a, b, r0, r1 = r0, trim = 0) => ({ a, b, r0, r1, trim });
/** Bars through `points` in turn. */
const path = (points, r0, r1 = r0, trim = 0) => points.slice(1).map((p, i) => bar(points[i], p, r0 + ((r1 - r0) * i) / (points.length - 1), r0 + ((r1 - r0) * (i + 1)) / (points.length - 1), trim));
/** `count` + 1 values from `from` to `to`. */
const steps = (from, to, count) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

const BUILD = {
  /**
   * A city's arcology: a tall tower in three stepped tiers, its foot sunk under the lowest ground round it, a ring
   * round its middle tier on four spokes, and an antenna crown of four masts leaning in to a spire.
   */
  arcology(r, { P, floor, ground, leg }) {
    const radii = [r.range(40, 48), r.range(30, 36), r.range(20, 25)], tall = [r.range(70, 90), r.range(55, 70), r.range(40, 55)];
    let low = floor(0, 0);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; low = Math.min(low, floor(Math.cos(a) * radii[0], Math.sin(a) * radii[0])); }
    const bars = [];
    let y = ground;
    radii.forEach((radius, k) => {
      bars.push(bar(P(0, k === 0 ? low - SINK : y, 0), P(0, y + tall[k], 0), radius, radius, k % 2));
      y += tall[k];
    });
    const mid = ground + tall[0] + tall[1] / 2, ring = radii[1] + 28;
    const around = steps(0, Math.PI * 2, 12).map((a) => P(Math.cos(a) * ring, mid, Math.sin(a) * ring));
    bars.push(...path(around, 4, 4, 1));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 12;
      bars.push(bar(P(Math.cos(a) * radii[1] * 0.8, mid, Math.sin(a) * radii[1] * 0.8), P(Math.cos(a) * ring, mid, Math.sin(a) * ring), 3, 3, 1));
    }
    const apex = P(0, y + r.range(30, 40), 0), tip = add(apex, [0, r.range(20, 30), 0]);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      bars.push(bar(P(Math.cos(a) * radii[2] * 0.7, y, Math.sin(a) * radii[2] * 0.7), apex, 2.2, 1.6, 1));
    }
    bars.push(bar(apex, tip, 1.6, 1.2, 1));
    return { bars, orbs: [{ c: tip, r: 3, trim: 1 }], legs: [leg(0, 0)] };
  },

  /**
   * A crashed capital ship: one hulk piece rising from its bow, buried in the ground, and sometimes its stern,
   * broken off, lying beside it.
   */
  wreck(r, { P, floor, ground, leg, rests }) {
    const radius = r.range(38, 52), n = r.int(8, 10), step = HULK_SPACING * radius, length = (n - 1) * step;
    const rise = r.range(180, 250); // its top over the ground at its centre
    // Its bow, buried a third of its radius, lands where its pitch puts it and sets how steep it must rise.
    const bowAt = (pitch) => { const u = (-length * Math.cos(pitch)) / 2; return { u, first: P(u, floor(u, 0) - 0.3 * radius, 0) }; };
    let pitch = 0.5;
    for (let k = 0; k < 4; k++) pitch = Math.asin(Math.min(0.8, Math.max(0.2, (ground + rise - radius - bowAt(pitch).first[1]) / length)));
    const { u: u0, first } = bowAt(pitch);
    const axis = normalize(add(P(Math.cos(pitch), Math.sin(pitch), 0), scale(P(0, 0, 0), -1)));
    const bow = { radius, axis, centers: Array.from({ length: n }, (_, i) => add(first, scale(axis, i * step))) };
    const legs = [leg(u0, 0)], pieces = [bow];
    if (r.chance(0.5)) {
      // The stern, lying beside the bow with both ends buried a quarter of its radius, its spheres at most a hulk's
      // spacing apart from end to end, and swung out from the bow (swung in, it would cut into it).
      const side = r.chance(0.5) ? 1 : -1, turn = r.range(0, 0.6), span = r.int(3, 5) * step;
      const v0 = side * 2.4 * radius, u1 = u0 + Math.cos(turn) * span, v1 = v0 + Math.sin(turn) * side * span;
      const start = P(u0, floor(u0, v0) - 0.25 * radius, v0), end = P(u1, floor(u1, v1) - 0.25 * radius, v1);
      const m = Math.ceil(dist(start, end) / step) + 1, gap = dist(start, end) / (m - 1), dir = normalize(add(end, scale(start, -1)));
      const centers = Array.from({ length: m }, (_, i) => add(start, scale(dir, i * gap)));
      if (rests(start, end, radius)) {
        pieces.push({ radius, axis: dir, centers });
        for (const [cx, , cz] of [centers[0], centers[m - 1]]) legs.push({ x: cx, z: cz });
      }
    }
    return { wreck: { seed: r.int(0, 0x7fffffff), pieces }, legs };
  },

  /**
   * A crashed capital ship the living ground is swallowing (an alien world's): the wreck as any crashed one, a mound
   * of flesh closing over its buried bow, and tendrils of growth arching over its hull from the ground either side.
   */
  swallowed(r, frame) {
    const { wreck, legs } = BUILD.wreck(r, frame);
    const [bow] = wreck.pieces, { radius, centers } = bow;
    const [bx, by, bz] = centers[0], mound = radius * r.range(1.25, 1.5);
    const orbs = [{ c: [bx, frame.terrainAt(bx, bz) - mound * 0.55, bz], r: mound, trim: 0 }];
    const side = frame.across, bars = [];
    const count = r.int(4, 6);
    for (let k = 0; k < count; k++) {
      // Over a centre along the hull still clear of the ground, out to either side past its hull, and down into the ground.
      const c = centers[Math.min(centers.length - 1, 1 + Math.floor(((k + r.next()) / count) * (centers.length - 1)))];
      const out = radius * r.range(1.15, 1.35), thick = r.range(3, 5);
      const arc = steps(0, Math.PI, 8).map((a) => {
        const x = c[0] + side[0] * Math.cos(a) * out, z = c[2] + side[1] * Math.cos(a) * out;
        return [x, Math.max(c[1] + Math.sin(a) * out, frame.terrainAt(x, z)), z];
      });
      for (const end of [arc[0], arc[arc.length - 1]]) {
        end[1] = frame.terrainAt(end[0], end[2]) - SINK;
        legs.push({ x: end[0], z: end[2] });
      }
      bars.push(...path(arc, thick, thick * 0.7, 1));
    }
    return { wreck, bars, orbs, legs };
  },

  /** A giant creature's ribcage: a spine arched along the ground, paired ribs curving down from it, its skull. */
  ribcage(r, { P, floor, ground, leg }) {
    const length = r.range(260, 340), tall = r.range(170, 225), n = r.int(7, 9);
    // The spine's height over the ground at the centre along its length: highest over the chest, low at the tail.
    const hump = (u) => { const t = u / length; return t < -0.1 ? 1 - 0.4 * ((t + 0.1) / 0.4) ** 2 : 1 - 0.65 * ((t + 0.1) / 0.6) ** 1.5; };
    const spineAt = (u) => P(u, ground + tall * hump(u), 0);
    const us = steps(-length / 2, length / 2, 10), spine = us.map(spineAt);
    if (us.some((u) => spineAt(u)[1] < floor(u, 0) + 25)) return null; // the ground rises into it
    const tail = length / 2 + 45, skullR = r.range(26, 34), skullU = -length / 2 - skullR * 0.8;
    const skull = P(skullU, floor(skullU, 0) + 0.6 * skullR, 0);
    const bars = [...path(spine, 8, 7), bar(spine[spine.length - 1], P(tail, floor(tail, 0) - SINK, 0), 7, 5), bar(skull, spine[0], 7)];
    const legs = [leg(tail, 0), leg(skullU, 0)];
    for (const k of steps(0, 1, n - 1)) {
      const u = -length / 2 + length * (0.1 + 0.72 * k), top = spineAt(u), width = 0.55 * (top[1] - ground) + 30, lean = 0.12 * width;
      for (const side of [-1, 1]) {
        const footY = floor(u + lean, side * width) - SINK;
        const arc = steps(0, Math.PI / 2, 6).map((a) => P(u + lean * Math.sin(a), footY + (top[1] - footY) * Math.cos(a), side * width * Math.sin(a)));
        bars.push(...path(arc, 5, 4, 1));
        legs.push(leg(u + lean, side * width));
      }
    }
    return { bars, orbs: [{ c: skull, r: skullR, trim: 0 }], legs };
  },

  /** A ring of ancient obelisks, some leaning and some fallen, round a broken arch on two pillars. */
  obelisks(r, { P, floor, ground, leg, rests }) {
    const span = r.range(55, 75), pillar = r.range(130, 165), archY = ground + pillar;
    const bars = [], legs = [];
    for (const u of [-span, span]) { bars.push(bar(P(u, floor(u, 0) - SINK, 0), P(u, archY, 0), 11, 9)); legs.push(leg(u, 0)); }
    const broken = r.range(0.3, 0.42) * Math.PI, stub = r.range(0.1, 0.18) * Math.PI;
    const arc = (from, to, count) => steps(from, to, count).map((a) => P(span * Math.cos(a), archY + span * Math.sin(a), 0));
    bars.push(...path(arc(Math.PI, broken, 7), 8), ...path(arc(0, stub, 2), 8));
    // A fallen piece of the arch on the ground by its broken side.
    const fu = span + 25, fv = r.range(20, 35) * (r.chance(0.5) ? 1 : -1), fa = r.range(0, Math.PI), fl = r.range(40, 60);
    const fu2 = fu + Math.cos(fa) * fl, fv2 = fv + Math.sin(fa) * fl;
    const piece = [P(fu, floor(fu, fv) + 2, fv), P(fu2, floor(fu2, fv2) + 2, fv2)];
    if (rests(...piece, 8)) { bars.push(bar(...piece, 8)); legs.push(leg(fu, fv), leg(fu2, fv2)); }
    const count = r.int(6, 9), ring = r.range(150, 185);
    for (let i = 0; i < count; i++) {
      const a = ((i + r.range(-0.2, 0.2)) / count) * Math.PI * 2, u = Math.cos(a) * ring, v = Math.sin(a) * ring;
      const tall = r.range(60, 110), base = P(u, floor(u, v) - SINK, v);
      legs.push(leg(u, v));
      const u2 = u - Math.sin(a) * tall, v2 = v + Math.cos(a) * tall, fallen = [P(u, floor(u, v) + 2, v), P(u2, floor(u2, v2) - 1, v2)];
      if (r.chance(0.2) && rests(...fallen, 7)) { // fallen along the ring, where it lies on the ground (else it stands)
        bars.push(bar(...fallen, 7, 2.5));
        continue;
      }
      const tilt = r.range(0, 0.2), dir = r.range(0, Math.PI * 2);
      const tu = u + Math.cos(dir) * Math.sin(tilt) * tall, tv = v + Math.sin(dir) * Math.sin(tilt) * tall;
      bars.push(bar(base, P(tu, base[1] + Math.cos(tilt) * tall, tv), 7, 2.5));
    }
    return { bars, legs };
  },

  /** A derelict mining rig over the lava: a deck frame on four legs, a derrick over it, its drill pipe and a boom. */
  rig(r, { P, floor, ground, leg }) {
    const half = r.range(40, 55), deck = ground + r.range(45, 65), tall = r.range(150, 190), apex = P(0, deck + tall, 0);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * half, b * half]);
    const bars = [], legs = [];
    for (const [u, v] of corners) { bars.push(bar(P(u, floor(u, v) - SINK, v), P(u, deck, v), 6)); legs.push(leg(u, v)); }
    bars.push(...path([...corners, corners[0]].map(([u, v]) => P(u, deck, v)), 4.5));
    bars.push(bar(P(-half, deck, 0), P(half, deck, 0), 4), bar(P(0, deck, -half), P(0, deck, half), 4));
    const feet = corners.map(([u, v]) => P(0.55 * u, deck, 0.55 * v));
    for (const foot of feet) bars.push(bar(foot, apex, 4.5, 3, 1));
    for (const t of [0.3, 0.6]) {
      const ring = feet.map((f) => add(f, scale(add(apex, scale(f, -1)), t)));
      bars.push(...path([...ring, ring[0]], 2.5, 2.5, 1));
    }
    bars.push(bar(apex, P(0, floor(0, 0) - SINK, 0), 2.5)); // the drill pipe, down through the deck into the lava
    legs.push(leg(0, 0));
    bars.push(bar(P(half, deck, -half), P(half + 70, deck + 55, -half - 20), 2.5, 2.5, 1)); // the crane's boom
    return { bars, orbs: [{ c: apex, r: 5, trim: 1 }], legs };
  },

  /**
   * A ruined platform out in the sea: a deck frame on six stilts, one corner sunk into the water on a broken stilt,
   * a control tower with a dome and a mast, and a helipad.
   */
  platform(r, { P, floor, ground, leg }) {
    const half = r.range(55, 70), deck = ground + r.range(35, 50), sunk = r.int(0, 3);
    // Round its edge: the corners, with a stilt halfway along two sides.
    const edge = [[-1, -1], [0, -1], [1, -1], [1, 1], [0, 1], [-1, 1]].map(([a, b]) => [a * half, b * half]);
    const corner = [0, 2, 3, 5][sunk], bars = [], legs = [];
    const top = edge.map(([u, v], i) => P(u, i === corner ? ground - 4 : deck, v));
    for (const [i, [u, v]] of edge.entries()) {
      bars.push(bar(P(u, floor(u, v) - SINK, v), i === corner ? P(u, ground + 8, v) : top[i], 8));
      legs.push(leg(u, v));
    }
    bars.push(...path([...top, top[0]], 5.5), bar(top[1], top[4], 4.5));
    const far = [3, 5, 0, 2][sunk]; // the corner across from the sunk one
    bars.push(bar(top[corner === 0 || corner === 3 ? 2 : 0], top[corner === 0 || corner === 3 ? 5 : 3], 4.5));
    const [fu, fv] = edge[far], tower = r.range(100, 140), dome = r.range(14, 18);
    const foot = P(fu * 0.35, deck, fv * 0.35), crown = P(fu * 0.35, deck + tower, fv * 0.35), dc = P(fu * 0.35, deck + tower + dome * 0.6, fv * 0.35);
    bars.push(bar(foot, crown, 13, 11), bar(add(dc, [0, dome * 0.7, 0]), add(dc, [0, dome + 35, 0]), 1.8, 1.8, 1));
    // The helipad, on the level diagonal (the corners neither sunk nor under the tower), resting on its brace.
    const [pu, pv] = edge[[2, 0, 5, 3][sunk]];
    const pads = [{ c: P(pu * 0.45, deck + PAD_LIFT, pv * 0.45), r: HELIPAD, trim: 1 }];
    return { bars, orbs: [{ c: dc, r: dome, trim: 1 }], pads, legs };
  },
};
