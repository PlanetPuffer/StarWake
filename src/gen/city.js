// The city's ground: its buildings, from the seed so the sim and the view always agree. Avenues run along every
// multiple of CITY_BLOCK in x and in z, and the blocks between them belong to neighbourhoods planned once from the
// seed (see planCity): a tall glass downtown round the start, residential mid-rise, a low industrial zone or two and a
// spaceport, each with its own uses. An elevated rail runs along some avenues from terminal to terminal (see
// planRails), and nothing else is built on an avenue. Buildings are solid and never break: each is a few spheres the
// sim puts in its obstacle grid, as a formation's pieces are (see formations.js spheresOf), and the view draws each
// inside its spheres. See docs/superpowers/specs/2026-12-07-city-look-design.md.
import { createRng } from '../core/rng.js';
import { NECK, feetOf, reachOf, spheresOf } from './formations.js';

export const CITY_BLOCK = 160; // a block's side, avenue to avenue…
export const AVENUE = 40;      // …and an avenue's width, centred on the block's edge
const LOT = CITY_BLOCK / 2 - AVENUE / 2; // a lot reaches this far from its block's centre each way
export const CHUNK_BLOCKS = 2; // a prop chunk (props.js PROP_CHUNK) is this many blocks a side
export const HEART = 900;      // blocks this far out (on the larger axis) are built up in full…
export const OUTSKIRTS = 2000; // …thinning to none by here, industrial ones at half that rate, the spaceport's never
const TALLEST = 1300;   // towers are tallest at downtown's centre, lowest this far from it
const LIFT = 1.25;      // downtown's towers stand this much taller than the plain lift…
const CORE = [200, 750]; // …and more still in the middle of downtown, full inside the first and gone by the second,
const CORE_LIFT = 0.5;   // where the blocks are all towers
export const TALL_CAP = 340; // …and none over this
const RELIEF = 25;      // a building is not raised where the ground under it varies more than this…
const SINK = 1;         // …and its base sits this far under the lowest ground under it
const RING = 16;        // points on each ring round a foot checked for the ground under it
const PAD_RELIEF = 7;   // a landing pad lies only on ground this level…
const PAD_PROUD = 1.5;  // …its centre this far over the highest of it
const QUADRANT = LOT / 2; // a lot's quarters are this far from its centre, as far across
const QUADS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

// ---- The neighbourhoods ----

const DOWNTOWN = { from: 250, radius: [650, 800] };              // its centre within `from` of the start
const CENTRES = { count: [5, 7], ring: [750, 1900], apart: 450, edge: 1800 }; // the other neighbourhoods' centres
const FAR = 1000;   // the spaceport and the industrial centres stand at least this far from downtown's
const BORDER = 1.15; // a block this near to being as near a second centre draws between the two
const SPACEPORT_BLOCKS = [8, 9];
const PIPES = 0.3;  // the share of tank farms with a pipe run (thin chains are dear in spheres)

/** Each neighbourhood's uses of a block: [name, odds]. A spaceport's block nearest its centre holds the control tower. */
export const USES = Object.freeze({
  downtown: [['glass towers', 0.22], ['needle spire', 0.1], ['twin towers', 0.1], ['stepped tower', 0.1], ['blade', 0.1], ['gate', 0.08], ['stilts', 0.08], ['civic', 0.1], ['plaza', 0.12]],
  residential: [['mid-rise', 0.42], ['towers', 0.14], ['stepped tower', 0.06], ['blade', 0.08], ['gate', 0.05], ['civic', 0.11], ['plaza', 0.14]],
  industrial: [['sheds', 0.32], ['tank farm', 0.26], ['stacks', 0.22], ['yard', 0.2]],
  spaceport: [['pad', 0.55], ['hangars', 0.3], ['fuel tanks', 0.15]],
});

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const blockCentre = (bx, bz) => ({ x: (bx + 0.5) * CITY_BLOCK, z: (bz + 0.5) * CITY_BLOCK });
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const pick = (r, odds) => {
  let roll = r.next();
  for (const [name, p] of odds) { if (roll < p) return name; roll -= p; }
  return odds[odds.length - 1][0];
};

/**
 * The city's plan for `seed`, from its own stream: `{ downtown: { x, z, radius }, centres: [{ x, z, kind }],
 * spaceport: { blocks: ['bx bz', …], control: 'bx bz' } }`. Plain data the sim and the view share.
 */
export function planCity(seed) {
  const r = createRng(seed).fork('city plan');
  const at = (from, d) => { const a = r.range(0, Math.PI * 2); return { x: from.x + Math.cos(a) * d, z: from.z + Math.sin(a) * d }; };
  const downtown = { ...at({ x: 0, z: 0 }, r.range(0, DOWNTOWN.from)), radius: r.range(...DOWNTOWN.radius) };
  const want = r.int(...CENTRES.count), industrial = r.int(1, 2);
  let centres = [];
  // Drawn again until there are enough, with room FAR out for the spaceport and the industrial ones.
  while (centres.length < want || centres.filter((c) => flat(c, downtown) >= FAR).length < industrial + 1) {
    centres = [];
    for (let t = 0; t < 200 && centres.length < want; t++) {
      const c = at(downtown, r.range(...CENTRES.ring));
      if (Math.max(Math.abs(c.x), Math.abs(c.z)) <= CENTRES.edge && centres.every((o) => flat(o, c) >= CENTRES.apart)) centres.push(c);
    }
  }
  const kinds = ['spaceport', ...Array(industrial).fill('industrial'), ...Array(want - industrial - 1).fill('residential')];
  for (const c of centres) c.kind = kinds.splice(r.int(0, kinds.length - 1), 1)[0];
  for (const c of centres) { // too near downtown: it swaps kinds with the farthest residential centre
    if (c.kind === 'residential' || flat(c, downtown) >= FAR) continue;
    const far = centres.filter((o) => o.kind === 'residential').sort((a, b) => flat(b, downtown) - flat(a, downtown))[0];
    far.kind = c.kind;
    c.kind = 'residential';
  }
  const port = centres.find((c) => c.kind === 'spaceport'), near = [];
  const bx = Math.floor(port.x / CITY_BLOCK), bz = Math.floor(port.z / CITY_BLOCK);
  for (let i = bx - 3; i <= bx + 3; i++) {
    for (let j = bz - 3; j <= bz + 3; j++) {
      if (flat(blockCentre(i, j), downtown) > downtown.radius) near.push([flat(blockCentre(i, j), port), `${i} ${j}`]);
    }
  }
  const blocks = near.sort((a, b) => a[0] - b[0]).slice(0, r.int(...SPACEPORT_BLOCKS)).map(([, key]) => key);
  return { downtown, centres, spaceport: { blocks, control: blocks[0] } };
}

/**
 * The neighbourhood of block (bx, bz): downtown inside its radius, the spaceport's own blocks, else that of the
 * nearest centre but the spaceport's, one BORDER as near a second drawn between the two from `r`.
 */
export function hoodAt(plan, bx, bz, r) {
  const here = blockCentre(bx, bz);
  if (flat(here, plan.downtown) <= plan.downtown.radius) return 'downtown';
  if (plan.spaceport.blocks.includes(`${bx} ${bz}`)) return 'spaceport';
  const [a, b] = plan.centres.filter((c) => c.kind !== 'spaceport').sort((p, q) => flat(p, here) - flat(q, here));
  return b && flat(b, here) <= flat(a, here) * BORDER && r.chance(0.5) ? b.kind : a.kind;
}

// ---- What a block proposes ----

const building = (kind, shape, x, z, size, height, more = {}) => ({ kind, shape, x, z, size, height, yaw: 0, ...more });
/** A tower of `tiers` ([[radius, height]…]) at (x, z). */
const tower = (x, z, tiers, kind = 'tower') => building(kind, 'tower', x, z, Math.max(...tiers.map(([r]) => r)), tiers.reduce((h, [, th]) => h + th, 0), { tiers });
const slabBlock = (x, z, size, depth, height, yaw, kind = 'slab block') => building(kind, 'block', x, z, size, height, { depth, yaw });
const vault = (x, z, size, depth, yaw, kind) => building(kind, 'vault', x, z, size, (NECK * depth) / 2, { depth, yaw });
const tank = (r, x, z, radius, squat = 1.4) => tower(x, z, [[radius, radius * r.range(1, squat)]], 'tank');

/** A bar `r` round from `a` to `b` ([x, y, z]): a skybridge, a pipe run or a viaduct's deck. */
function bridge(kind, a, b, r, more = {}) {
  const reach = Math.hypot(b[0] - a[0], b[2] - a[2]) / 2 + r, low = Math.min(a[1], b[1]) - NECK * r;
  return { kind, shape: 'bridge', x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, y: low, size: reach, height: Math.abs(b[1] - a[1]) + 2 * NECK * r, yaw: 0, a, b, r, ...more };
}

/**
 * Tiers for a tower `r0` round and `tall` high: up to 4, each 0.6–0.85 as wide as the one under it and 0.45–0.8 as
 * tall, and none shorter than it is wide (its spheres would rise past its top): a tower too short for its tiers has
 * fewer, down to one as wide as it is tall at most.
 */
function tiers(r, r0, tall) {
  const want = r.int(2, 4), shares = [1], radii = [r0];
  for (let k = 1; k < want; k++) {
    shares.push(shares[k - 1] * r.range(0.45, 0.8));
    radii.push(radii[k - 1] * r.range(0.6, 0.85));
  }
  for (let n = want; n > 1; n--) {
    const sum = shares.slice(0, n).reduce((a, b) => a + b, 0);
    const out = radii.slice(0, n).map((radius, k) => [radius, (tall * shares[k]) / sum]);
    if (out.every(([radius, th]) => th >= radius)) return out;
  }
  return [[Math.min(r0, tall), tall]];
}

/** A tower's radius `up` over its foot. */
function radiusAt(tierList, up) {
  let h = 0;
  for (const [r, th] of tierList) { h += th; if (up <= h) return r; }
  return tierList[tierList.length - 1][0];
}

/** A stepped ziggurat tower's steps, each 0.65–0.85 as long and as deep as the one under it, at least half its depth high. */
function ziggurat(r, x, z, size, depth, tall) {
  const steps = [], n = r.int(3, 5), yaw = r.chance(0.5) ? 0 : Math.PI / 2;
  let s = size, d = depth;
  for (let k = 0; k < n; k++) {
    steps.push({ size: s, depth: d, height: Math.max(d / 2, (tall / n) * r.range(0.8, 1.2)) });
    s *= r.range(0.65, 0.85);
    d = Math.min(d * r.range(0.65, 0.85), 2 * s);
  }
  const height = steps.reduce((h, step) => h + step.height, 0);
  return building('stepped tower', 'stepped', x, z, size, height, { depth, yaw, steps });
}

/** Towers in a lot's quarters, each kept three times in four. */
const quarterTowers = (r, c, radius, tall) => QUADS.filter(() => r.chance(0.75)).map(([sx, sz]) => {
  const r0 = r.range(...radius), slack = QUADRANT - r0;
  return tower(c.x + sx * QUADRANT + r.range(-slack, slack), c.z + sz * QUADRANT + r.range(-slack, slack), tiers(r, r0, tall()));
});

/** Two towers a skybridge or two apart, across the lot along x or z: one group, standing or falling together. */
function twins(r, c, tall) {
  const along = r.chance(0.5) ? [1, 0] : [0, 1], off = r.range(30, 36), r0 = r.range(16, 22);
  const first = tiers(r, r0, tall), k = r.range(0.9, 1);
  const second = first.every(([radius, th]) => th * k >= radius) ? first.map(([radius, th]) => [radius, th * k]) : first;
  const ends = [-1, 1].map((side) => ({ x: c.x + side * off * along[0], z: c.z + side * off * along[1] }));
  const towers = [tower(ends[0].x, ends[0].z, first, 'twin tower'), tower(ends[1].x, ends[1].z, second, 'twin tower')];
  const at = r.range(0.5, 0.6), shares = r.chance(0.4) ? [at, at + 0.15] : [at + 0.08], girth = r.range(5, 7);
  return {
    stand: towers,
    over: ([p, q]) => shares.map((share) => {
      const y = Math.min(p.y, q.y) + Math.min(p.height, q.height) * share;
      const rp = radiusAt(p.tiers, y - p.y), rq = radiusAt(q.tiers, y - q.y), round = Math.min(girth, rp - 1, rq - 1);
      // Its ends sunk half way into each tower.
      return bridge('skybridge', [p.x + along[0] * rp * 0.5, y, p.z + along[1] * rp * 0.5], [q.x - along[0] * rq * 0.5, y, q.z - along[1] * rq * 0.5], round);
    }),
  };
}

const RAKE = 0.6; // a blade's roof rises this much at most for each unit along it

/** A slab under a raked roof, its width along x or z. */
function blade(r, c, tall) {
  const size = r.range(34, 52), depth = r.range(30, 38), yaw = (r.int(0, 3) * Math.PI) / 2;
  // Raked gently enough that its spheres lie close under the roof.
  const rise = Math.min(tall * r.range(0.18, 0.3), RAKE * (2 * size - depth));
  return building('blade', 'wedge', c.x, c.z, size, tall, { depth, yaw, low: tall - rise });
}

/** Two legs and the deck they carry high over the lot: the way under it is flown through. */
function gate(r, c, tall) {
  const yaw = r.chance(0.5) ? 0 : Math.PI / 2, depth = r.range(24, 28), off = 38, size = 16, deck = r.range(26, 30);
  const legs = [-1, 1].map((side) => slabBlock(c.x + side * off * Math.cos(yaw), c.z + side * off * Math.sin(yaw), size, depth, tall, yaw, 'gate leg'));
  return {
    stand: legs,
    over: (placed) => [{ ...building('gate deck', 'beam', c.x, c.z, off + size + 2, deck, { depth: deck, yaw, carried: true }), y: Math.min(...placed.map((p) => p.y + p.height)) - deck / 3 }],
  };
}

/** A tower standing on a deck, the deck on four legs over its block. */
function stilts(r, c, tall) {
  const yaw = r.chance(0.5) ? 0 : Math.PI / 2, up = r.range(36, 56), size = 46, depth = 40, r0 = r.range(15, 19);
  const at = (u, v) => [c.x + u * Math.cos(yaw) - v * Math.sin(yaw), c.z + u * Math.sin(yaw) + v * Math.cos(yaw)];
  const legs = [[-32, -11], [32, -11], [32, 11], [-32, 11]].map(([u, v]) => tower(...at(u, v), [[6, up + 4]], 'stilt'));
  return {
    stand: legs,
    over: (placed) => {
      const foot = Math.min(...placed.map((p) => p.y)) + up;
      return [{ ...building('stilt deck', 'beam', c.x, c.z, size, depth, { depth, yaw, carried: true }), y: foot }, { ...tower(c.x, c.z, tiers(r, r0, tall), 'stilt tower'), y: foot + depth, carried: true }];
    },
  };
}

/** A tank farm's 2–5 tanks in the lot's quarters and middle, a pipe run between two of them. */
function tankFarm(r, c, want) {
  const slots = [...QUADS, [0, 0]];
  const tanks = Array.from({ length: want }, () => {
    const [sx, sz] = slots.splice(r.int(0, slots.length - 1), 1)[0];
    return tank(r, c.x + sx * QUADRANT, c.z + sz * QUADRANT, r.range(13, 18));
  });
  const girth = r.range(3.5, 4), up = r.range(10, 20);
  if (!r.chance(PIPES)) return { stand: tanks };
  return {
    stand: tanks,
    over: ([p, q]) => {
      // Into both tanks under their tops, `up` over the higher foot; none where the ground steps too far for that.
      const floor = Math.max(p.y, q.y), y = Math.min(floor + up, p.y + p.height - girth, q.y + q.height - girth);
      if (y < floor + girth) return [];
      const d = flat(p, q), ux = (q.x - p.x) / d, uz = (q.z - p.z) / d;
      return [bridge('pipe run', [p.x + ux * p.size * 0.6, y, p.z + uz * p.size * 0.6], [q.x - ux * q.size * 0.6, y, q.z - uz * q.size * 0.6], girth, { ground: floor })];
    },
  };
}

/** A shed along the lot's one side and 1–3 smokestacks along its other. */
function stacks(r, c) {
  const turn = r.chance(0.5), side = r.chance(0.5) ? 1 : -1;
  const at = (u, v) => (turn ? [c.x + v * side, c.z + u] : [c.x + u, c.z + v * side]);
  const shed = slabBlock(...at(r.range(-10, 10), -QUADRANT), r.range(34, 46), r.range(28, 34), r.range(18, 30), turn ? Math.PI / 2 : 0, 'shed');
  const spots = [-QUADRANT, 0, QUADRANT];
  const out = [shed];
  for (let n = r.int(1, r.chance(0.5) ? 2 : 3); n > 0; n--) {
    const u = spots.splice(r.int(0, spots.length - 1), 1)[0], r0 = r.range(5.5, 7), tall = r.range(60, 120);
    const tierList = r.chance(0.5) ? [[r0, tall]] : [[r0, tall * 0.65], [Math.max(5, r0 * 0.8), tall * 0.35]];
    out.push(tower(...at(u, QUADRANT), tierList, 'smokestack'));
  }
  return out;
}

/** A landing pad filling its lot, a ship parked on it six times in ten. */
function pad(r, c) {
  const reach = r.range(35, 45), yaw = r.range(0, Math.PI * 2);
  const dome = building('landing pad', 'dome', c.x, c.z, reach, 4, { flat: true });
  if (!r.chance(0.6)) return { stand: [dome] };
  const long = r.range(24, 40), girth = r.range(4, 6);
  return {
    stand: [dome],
    over: ([p]) => {
      const y = p.y + p.height + 1 + girth, dx = (Math.cos(yaw) * long) / 2 - Math.cos(yaw) * girth, dz = (Math.sin(yaw) * long) / 2 - Math.sin(yaw) * girth;
      const a = [p.x - dx, y, p.z - dz], b = [p.x + dx, y, p.z + dz];
      return [{ kind: 'parked ship', shape: 'hull', x: p.x, z: p.z, y: y - NECK * girth, size: long / 2, height: 2 * NECK * girth, yaw, a, b, r: girth }];
    },
  };
}

/** The control tower: a shaft under a wider cab. */
function controlTower(r, c) {
  const shaft = r.range(7, 9), cab = r.range(13, 15);
  return tower(c.x, c.z, [[shaft, r.range(55, 75)], [cab, cab + r.range(2, 6)]], 'control tower');
}

/**
 * What block (bx, bz) of neighbourhood `hood` proposes, before the ground and the clearings have their say: groups
 * `{ stand, over }`, `stand` the pieces on the ground and `over(placed)` those they carry, standing or falling together.
 */
function propose(r, plan, bx, bz, hood) {
  const c = blockCentre(bx, bz);
  const out = flat(c, plan.downtown), lift = 0.25 + 0.75 * (1 - smooth(0, TALLEST, out)), core = 1 - smooth(...CORE, out);
  const one = (p) => ({ stand: [p] }), each = (list) => list.map(one);
  let use = plan.spaceport.control === `${bx} ${bz}` && hood === 'spaceport' ? 'control tower' : pick(r, USES[hood]);
  if (hood === 'downtown' && core > 0.5 && (use === 'plaza' || use === 'civic')) use = 'glass towers';
  const high = (lo, hi) => Math.min(TALL_CAP, r.range(lo, hi) * lift * LIFT * (1 + CORE_LIFT * core));
  const spot = (radius) => { const slack = LOT - radius; return [c.x + r.range(-slack, slack), c.z + r.range(-slack, slack)]; };
  switch (use) {
    case 'glass towers': {
      if (r.chance(0.45)) { // one great tower filling the lot
        const r0 = r.range(30, 45);
        return [one(tower(...spot(r0), tiers(r, r0, high(100, 260))))];
      }
      return each(quarterTowers(r, c, [14, 26], () => high(60, 220)));
    }
    case 'needle spire': {
      const r0 = r.range(20, 32), length = r.range(40, 90), base = tiers(r, r0, Math.min(TALL_CAP - length, high(90, 200)));
      const [x, z] = spot(r0), top = base[base.length - 1][0];
      const under = base.reduce((h, [, th]) => h + th, 0);
      return [one(building('needle spire', 'spire', x, z, r0, under + length, { tiers: base, needle: { length, radius: top * 0.6, tip: 2 } }))];
    }
    case 'twin towers': return [twins(r, c, high(100, 220))];
    case 'blade': return [one(blade(r, c, hood === 'downtown' ? high(110, 200) : r.range(60, 120)))];
    case 'gate': return [gate(r, c, hood === 'downtown' ? high(90, 180) : r.range(65, 100))];
    case 'stilts': return [stilts(r, c, high(60, 130))];
    case 'stepped tower': {
      const size = r.range(36, 54), depth = r.range(54, 70);
      const tall = hood === 'downtown' ? high(120, 210) : r.range(70, 125);
      return [one(ziggurat(r, c.x, c.z, size, depth, tall))];
    }
    case 'civic': {
      const size = r.range(28, 45), dome = building('civic dome', 'dome', c.x, c.z, size, 0.55 * size);
      const corners = [[-1, -1], [1, 1]].filter(() => r.chance(0.6)).map(([sx, sz]) => {
        const r0 = r.range(10, 14), at = LOT - r0;
        return tower(c.x + sx * at, c.z + sz * at, tiers(r, r0, r.range(40, 80)));
      });
      return each([dome, ...corners]);
    }
    case 'mid-rise': {
      if (r.chance(0.3)) { // four round a courtyard
        const depth = r.range(27, 30), edge = LOT - depth / 2, size = LOT - depth - 2, tall = r.range(30, 55);
        return each([[0, -1], [1, 0], [0, 1], [-1, 0]].map(([sx, sz]) => slabBlock(c.x + sx * edge, c.z + sz * edge, size, depth, tall + r.range(0, 15), sx ? Math.PI / 2 : 0)));
      }
      const quads = QUADS.slice();
      return each(Array.from({ length: r.int(2, 3) }, () => {
        const [sx, sz] = quads.splice(r.int(0, quads.length - 1), 1)[0];
        return slabBlock(c.x + sx * QUADRANT, c.z + sz * QUADRANT, r.range(28, 29.5), r.range(27, 30), r.range(30, 62), r.chance(0.5) ? 0 : Math.PI / 2);
      }));
    }
    case 'towers': return each(quarterTowers(r, c, [12, 20], () => r.range(60, 140)));
    case 'sheds': {
      const yaw = r.chance(0.5) ? 0 : Math.PI / 2, two = r.chance(0.5);
      return each((two ? [-1, 1] : [0]).map((side) => {
        const depth = r.range(28, 34), off = side * (LOT - depth / 2 - r.range(0, 6));
        return slabBlock(c.x - Math.sin(yaw) * off, c.z + Math.cos(yaw) * off, r.range(36, 50), depth, r.range(17, 35), yaw, 'shed');
      }));
    }
    case 'tank farm': return [tankFarm(r, c, r.int(3, 5))];
    case 'stacks': return [{ stand: stacks(r, c) }];
    case 'yard': {
      const corners = QUADS.slice();
      return each(Array.from({ length: r.int(1, 2) }, () => {
        const [sx, sz] = corners.splice(r.int(0, corners.length - 1), 1)[0];
        return tank(r, c.x + sx * QUADRANT, c.z + sz * QUADRANT, r.range(13, 18), 1.2);
      }));
    }
    case 'control tower': return [one(controlTower(r, c))];
    case 'pad': return [pad(r, c)];
    case 'hangars': {
      const yaw = r.chance(0.5) ? 0 : Math.PI / 2, two = r.chance(0.5);
      return each((two ? [-1, 1] : [0]).map((side) => {
        const depth = r.range(40, 50), off = side * QUADRANT;
        return vault(c.x - Math.sin(yaw) * off, c.z + Math.cos(yaw) * off, r.range(25, 45), depth, yaw, 'hangar');
      }));
    }
    case 'fuel tanks': return each(QUADS.filter(() => r.chance(0.7)).map(([sx, sz]) => tank(r, c.x + sx * QUADRANT, c.z + sz * QUADRANT, r.range(10, 18))));
    default: return []; // a plaza
  }
}

/** The share of block (bx, bz)'s groups that are built, by how far out it is. */
function density(hood, bx, bz) {
  if (hood === 'spaceport') return 1;
  const c = blockCentre(bx, bz), far = hood === 'industrial' ? 2 * OUTSKIRTS - HEART : OUTSKIRTS;
  return 1 - smooth(HEART, far, Math.max(Math.abs(c.x), Math.abs(c.z)));
}

// ---- The low buildings between ----

// Where one may stand, from the block's middle: its corners and the middles of its sides, `turn` along which it lies.
const SPOTS = [[-34, -42, 0], [34, -42, 0], [42, 34, 1], [-34, 42, 0], [42, -6, 1], [-42, 6, 1], [0, 42, 0], [-42, -28, 1], [0, -42, 0], [0, 0, 0]];
const LOW_MOST = { downtown: 4, residential: 5, industrial: 5, spaceport: 0 };
const APART = 5; // the way left between a low building and what stands by it

/** How far a building's footprint reaches to each side of it: [x, z]. */
function extent(p) {
  if (p.depth === undefined) return [reachOf(p), reachOf(p)];
  const c = Math.abs(Math.cos(p.yaw)), s = Math.abs(Math.sin(p.yaw)), half = p.depth / 2;
  return [c * p.size + s * half, s * p.size + c * half];
}

/** The low buildings round what `stand`s on block (bx, bz), where there is room: flat halls, in a works tanks too.
 * A block with nothing on it stays open. Each is as tall as half its depth, so a sphere a row holds it. */
function lowRound(r, bx, bz, hood, stand) {
  if (!stand.length || !LOW_MOST[hood]) return [];
  const c = blockCentre(bx, bz), taken = [...stand], out = [];
  for (const [u, v, turn] of SPOTS) {
    if (out.length >= LOW_MOST[hood] || !r.chance(0.85)) continue;
    const depth = r.range(22, 33), size = r.range(18, 25), x = c.x + u, z = c.z + v;
    const low = hood === 'industrial' && r.chance(0.5) ? tank(r, x, z, depth / 2, 1.1)
      : slabBlock(x, z, size, depth, depth / 2, turn ? Math.PI / 2 : 0, 'low block');
    const [ex, ez] = extent(low);
    if (Math.abs(u) + ex > LOT || Math.abs(v) + ez > LOT) continue;
    if (taken.some((o) => { const [ox, oz] = extent(o); return Math.abs(o.x - x) < ex + ox + APART && Math.abs(o.z - z) < ez + oz + APART; })) continue;
    taken.push(low);
    out.push(low);
  }
  return out;
}

/** The lowest and highest ground under a building's feet: their centres and two rings round each. */
function relief(terrain, p) {
  let low = Infinity, high = -Infinity;
  for (const [x, z, radius] of feetOf(p)) {
    for (const ring of [0, 0.5, 1]) {
      for (let k = 0; k < (ring ? RING : 1); k++) {
        const a = (k / RING) * Math.PI * 2, h = terrain.heightAt(x + Math.cos(a) * radius * ring, z + Math.sin(a) * radius * ring);
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
    }
  }
  return [low, high];
}

// ---- The elevated rail ----

export const DECK = Object.freeze({ round: 6, height: 40 }); // the deck's bar, and its top over the highest ground under it
/** The deck's drawn top over its axis: its eight-sided tube's flat face (see render/buildings.js). */
const DECK_TOP = NECK * DECK.round * Math.cos(Math.PI / 8);
const PIER = { round: [4.8, 5], every: 55, step: 5 }; // a pier at the first node this far on, the nodes this close
export const STATION = Object.freeze({ half: 30, depth: 34, vault: 32, door: 20, inside: 14 });
const RAIL_EDGE = 1760;    // a rail runs along its avenues inside this each way…
const RAIL_GAP = 30;       // …its middle this far out of every clearing
const TERMINAL_OUT = 1500; // a terminal stands at least this far out (on the larger axis)
const RUNS = [3, 6];       // a line's straight runs
const MIN_RAIL = 1920;     // no line is shorter: a train on it needs the run (see convoys.js CITY_RUN)
const MAX_RAIL = 6400;     // a city's lines run this far between their crossings in all (their spheres are dear)
const TURN_COST = 200;     // a turn costs as much as this much more avenue
const FILLET = 16;         // a rail turns its corners on an arc this far back along each avenue
const START_CLEAR = 150;   // and keeps this far (and RAIL_GAP) off the start
const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/**
 * The cheapest way along the avenues from crossing `from` to `to` (Dijkstra over crossing and heading, a turn costing
 * TURN_COST), each step one block along an avenue `step(i, j, di, dj)` lets it take: the crossings in order, or null.
 */
function avenuePath(from, to, step, N) {
  const W = 2 * N + 1, key = (i, j, w) => ((i + N) * W + (j + N)) * 5 + w; // heading 4: none yet (the start)
  const cost = new Map([[key(from.i, from.j, 4), 0]]), came = new Map(), done = new Set(), frontier = [[0, key(from.i, from.j, 4)]];
  for (;;) {
    if (!frontier.length) return null;
    let m = 0;
    for (let n = 1; n < frontier.length; n++) if (frontier[n][0] < frontier[m][0]) m = n;
    const [c, k] = frontier[m];
    frontier[m] = frontier[frontier.length - 1];
    frontier.pop();
    if (done.has(k)) continue;
    done.add(k);
    const w = k % 5, cell = (k - w) / 5, i = Math.floor(cell / W) - N, j = (cell % W) - N;
    if (i === to.i && j === to.j) {
      const out = [];
      for (let q = k; q !== undefined; q = came.get(q)) {
        const qc = (q - (q % 5)) / 5;
        out.unshift({ i: Math.floor(qc / W) - N, j: (qc % W) - N });
      }
      return out;
    }
    WAYS.forEach(([di, dj], nw) => {
      if (w !== 4 && (nw + 2) % 4 === w) return; // never back the way it came
      if (!step(i, j, di, dj)) return;
      const nk = key(i + di, j + dj, nw), nc = c + CITY_BLOCK + (w !== 4 && nw !== w ? TURN_COST : 0);
      if (nc < (cost.get(nk) ?? Infinity)) { cost.set(nk, nc); came.set(nk, k); frontier.push([nc, nk]); }
    });
  }
}

/** A line with each corner turned on a curve `back` along each side of it. */
function roundCorners(pts, back) {
  const out = [pts[0]];
  const unit = (a, b) => { const d = flat(a, b) || 1; return { x: (b.x - a.x) / d, z: (b.z - a.z) / d }; };
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], v = pts[i], b = pts[i + 1], u1 = unit(v, a), u2 = unit(v, b);
    if (Math.abs(u1.x * u2.z - u1.z * u2.x) < 1e-6) continue; // straight on
    const p = { x: v.x + u1.x * back, z: v.z + u1.z * back }, q = { x: v.x + u2.x * back, z: v.z + u2.z * back };
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, s = 1 - t; // a quadratic curve from p to q, pulled toward the corner
      out.push({ x: s * s * p.x + 2 * s * t * v.x + t * t * q.x, z: s * s * p.z + 2 * s * t * v.z + t * t * q.z, curve: true });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * The deck's nodes along `line` (a rounded path between two terminals' doors): its ends, each curve's points and the
 * piers, a pier at the first point PIER.every on from the last.
 */
function deckNodes(line) {
  const nodes = [{ ...line[0] }];
  let since = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(flat(a, b) / PIER.step));
    for (let k = 1; k <= n; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
      since += flat(a, b) / n;
      const last = i === line.length - 1 && k === n, pier = since >= PIER.every && !last;
      if (pier) since = 0;
      if (pier || last || (k === n && b.curve)) nodes.push({ ...p, pier });
    }
  }
  return nodes;
}

/**
 * One line's deck and pieces from its crossings: `{ path, deck, pieces }`, `path` its way from inside its first
 * terminal to inside its last, `deck` its nodes with each one's top `y`, `pieces` its piers, deck bars and stations.
 */
function buildLine(terrain, r, crossings) {
  const at = crossings.map(({ i, j }) => ({ x: i * CITY_BLOCK, z: j * CITY_BLOCK }));
  const beyond = (p, from, d) => { const l = flat(p, from); return { x: p.x + ((p.x - from.x) / l) * d, z: p.z + ((p.z - from.z) / l) * d }; };
  const ends = [{ p: at[0], from: at[1] }, { p: at[at.length - 1], from: at[at.length - 2] }];
  const [first, last] = ends.map(({ p, from }) => ({ door: beyond(p, from, STATION.door), inside: beyond(p, from, STATION.door + STATION.inside), from }));
  const line = roundCorners([first.door, ...at, last.door], FILLET);
  const deck = deckNodes([first.inside, ...line, last.inside]);
  const highest = (a, b) => Math.max(...Array.from({ length: 5 }, (_, k) => terrain.heightAt(a.x + ((b.x - a.x) * k) / 4, a.z + ((b.z - a.z) * k) / 4)));
  const spans = deck.slice(1).map((b, i) => highest(deck[i], b));
  deck.forEach((n, i) => { n.y = Math.max(spans[i - 1] ?? -Infinity, spans[i] ?? -Infinity) + DECK.height; });
  const axis = (n) => [n.x, n.y - DECK_TOP, n.z];
  const pieces = deck.slice(1).map((b, i) => bridge('viaduct deck', axis(deck[i]), axis(b), DECK.round, { deck: true }));
  for (const n of deck) {
    if (!n.pier) continue;
    const round = r.range(...PIER.round), y = relief(terrain, { shape: 'tower', x: n.x, z: n.z, size: round })[0] - SINK;
    pieces.push({ ...tower(n.x, n.z, [[round, n.y - DECK_TOP - y]], 'pier'), y });
  }
  // A station at each end: a block up to the deck's height, a vault on it, its door facing the line.
  for (const [k, { door, from }] of [first, last].entries()) {
    const end = deck[k ? deck.length - 1 : 0], yaw = Math.atan2(door.z - from.z, door.x - from.x);
    const x = door.x + Math.cos(yaw) * STATION.half, z = door.z + Math.sin(yaw) * STATION.half;
    const base = slabBlock(x, z, STATION.half, STATION.depth, 0, yaw, 'station'), y = relief(terrain, base)[0] - SINK;
    pieces.push({ ...base, y, height: end.y - y });
    pieces.push({ ...vault(x, z, STATION.half, STATION.vault, yaw, 'station roof'), y: end.y, door: true });
  }
  return { path: [first.inside, first.door, ...line.slice(1, -1), last.door, last.inside], deck, pieces };
}

/**
 * The city's elevated rail for `seed` on `terrain`, out of `clearings` ([{ x, z, r }]) and the start: 1–2 lines along
 * the avenues' middles from a terminal near the arena's edge to another, or to the spaceport. `{ lines, pieces, clear }`:
 * each line's `path` and `deck` (see buildLine), every line's `pieces` as buildings with their spheres, and `clear`, the
 * circles what is planned after it (the landmark) keeps out of.
 */
export function planRails(terrain, seed, clearings) {
  const r = createRng(seed).fork('city rails'), port = planCity(seed).centres.find((c) => c.kind === 'spaceport');
  const out = [...clearings, { x: 0, z: 0, r: START_CLEAR }];
  const N = Math.floor(RAIL_EDGE / CITY_BLOCK), OUT = Math.ceil(TERMINAL_OUT / CITY_BLOCK);
  const free = (x, z) => Math.max(Math.abs(x), Math.abs(z)) <= RAIL_EDGE + STATION.door + 2 * STATION.half
    && out.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + RAIL_GAP);
  const nodeOpen = (i, j) => Math.abs(i) <= N && Math.abs(j) <= N && free(i * CITY_BLOCK, j * CITY_BLOCK);
  // Crossings and the avenue blocks between them by number: the search asks of them many thousands of times.
  const W = 2 * N + 1, cell = (i, j) => (i + N) * W + (j + N);
  const edges = new Int8Array(W * W * 4), used = new Set(); // an edge: 0 not yet asked, 1 open, -1 shut
  const clearBlock = (i, j, di, dj) => {
    if (!nodeOpen(i, j) || !nodeOpen(i + di, j + dj)) return false;
    for (let n = 1; n < 16; n++) if (!free((i + (di * n) / 16) * CITY_BLOCK, (j + (dj * n) / 16) * CITY_BLOCK)) return false;
    return true;
  };
  const edgeOpen = (i, j, di, dj) => {
    if (Math.abs(i) > N || Math.abs(j) > N) return false;
    const k = cell(i, j) * 4 + (di ? 1 - di : 2 - dj); // its four ways: 0, 2, 1, 3
    if (!edges[k]) edges[k] = clearBlock(i, j, di, dj) ? 1 : -1;
    return edges[k] > 0 && !used.has(cell(i + di, j + dj));
  };
  /** The least rail a line from `a` through `b` to `c` can lay. */
  const least = (a, b, c) => (Math.abs(a.i - b.i) + Math.abs(a.j - b.j) + Math.abs(b.i - c.i) + Math.abs(b.j - c.j)) * CITY_BLOCK;
  /** A terminal on the arena's side `side` (0–3), and the way its line comes into it. */
  const edgeTerminal = (side) => {
    const far = r.int(OUT, N) * (side < 2 ? 1 : -1), along = r.int(-N + 1, N - 1);
    return side % 2 ? { i: along, j: far } : { i: far, j: along };
  };
  const portTerminal = () => ({ i: Math.round(port.x / CITY_BLOCK) + r.int(-1, 1), j: Math.round(port.z / CITY_BLOCK) + r.int(-1, 1) });
  /** Whether a station may stand on the avenue carrying on past crossing `b` from `a`. */
  const stationFits = (b, a) => {
    const di = Math.sign(b.i - a.i), dj = Math.sign(b.j - a.j);
    return [0, 20, 40, 60, 80].every((d) => free(b.i * CITY_BLOCK + di * d, b.j * CITY_BLOCK + dj * d));
  };
  const lines = [];
  let laid = 0;
  for (let want = r.int(1, 2), t = 0; lines.length < want && t < 300; t++) {
    const side = r.int(0, 3), from = edgeTerminal(side);
    const to = !lines.length && r.chance(0.5) ? portTerminal() : edgeTerminal((side + r.int(1, 3)) % 4);
    const via = { i: r.int(-N + 2, N - 2), j: r.int(-N + 2, N - 2) };
    if ([from, via, to].some((n) => !nodeOpen(n.i, n.j) || used.has(cell(n.i, n.j)))) continue;
    if (laid + least(from, via, to) > MAX_RAIL) continue; // no search for a line that could not be laid
    const head = avenuePath(from, via, edgeOpen, N);
    if (!head) continue;
    const back = new Set(head.map((n) => cell(n.i, n.j)));
    const tail = avenuePath(via, to, (i, j, di, dj) => edgeOpen(i, j, di, dj) && !back.has(cell(i + di, j + dj)), N);
    if (!tail) continue;
    const nodes = [...head, ...tail.slice(1)];
    const turns = nodes.slice(2).filter((n, k) => n.i - nodes[k + 1].i !== nodes[k + 1].i - nodes[k].i || n.j - nodes[k + 1].j !== nodes[k + 1].j - nodes[k].j).length;
    if (turns + 1 < RUNS[0] || turns + 1 > RUNS[1]) continue;
    if (!stationFits(nodes[0], nodes[1]) || !stationFits(nodes[nodes.length - 1], nodes[nodes.length - 2])) continue;
    const long = (nodes.length - 1) * CITY_BLOCK;
    if (long < MIN_RAIL || laid + long > MAX_RAIL) continue;
    laid += long;
    for (const n of nodes) used.add(cell(n.i, n.j));
    lines.push(buildLine(terrain, r, nodes));
  }
  const pieces = lines.flatMap((l) => l.pieces).map((p) => {
    const placed = { ...p, big: true, hood: 'rail' };
    placed.spheres = spheresOf(placed);
    return placed;
  });
  const clear = [
    ...lines.flatMap((l) => l.deck.flatMap((b, i) => {
      if (!i) return [];
      const a = l.deck[i - 1], n = Math.ceil(flat(a, b) / 20) || 1;
      return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n, r: 14 }));
    })),
    ...pieces.filter((p) => p.kind === 'station').map((p) => ({ x: p.x, z: p.z, r: p.size + 8 })),
  ];
  return { lines, pieces, clear };
}

// ---- The city ----

/**
 * The city of `terrain` for `seed`, its buildings kept out of `clearings` ([{ x, z, r }]), with `rails` (see planRails):
 * `plan` its neighbourhoods, `chunk(i, j)` the buildings of chunk (i, j) (its 2 × 2 blocks and the rail's pieces
 * there), the same every time; `big(i, j)` the same, every building being solid.
 */
export function createCity(terrain, seed, clearings, rails = planRails(terrain, seed, clearings)) {
  const plan = planCity(seed), chunks = new Map();
  const cleared = (p) => clearings.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r + reachOf(p));
  const chunkOf = (p) => `${Math.floor(p.x / (CHUNK_BLOCKS * CITY_BLOCK))},${Math.floor(p.z / (CHUNK_BLOCKS * CITY_BLOCK))}`;
  const rail = Map.groupBy(rails.pieces, chunkOf);

  /** A group's piece on the ground where it can stand, or null. */
  function place(p) {
    if (cleared(p)) return null;
    const [low, high] = relief(terrain, p);
    if (high - low > (p.flat ? PAD_RELIEF : RELIEF)) return null;
    const y = low - SINK;
    if (!p.flat) return { ...p, y };
    // A pad: a shallow cap of a great sphere, `size` round where it meets the ground, its middle proud of it.
    const height = high - y + PAD_PROUD;
    return { ...p, y, height, round: (p.size ** 2 + height ** 2) / (2 * height) };
  }

  /** Block (bx, bz)'s buildings, each standing with its spheres. */
  function block(bx, bz) {
    const r = createRng(seed).fork(`block ${bx} ${bz}`), hood = hoodAt(plan, bx, bz, r), share = density(hood, bx, bz), out = [];
    const build = (p) => {
      const built = { ...p, big: true, hood };
      built.spheres = spheresOf(built);
      out.push(built);
    };
    const stood = []; // what stands of what was proposed here: a low building keeps clear of it
    for (const { stand, over } of propose(r, plan, bx, bz, hood)) {
      if (!r.chance(share)) continue;
      const placed = stand.map(place);
      if (placed.some((p) => !p)) continue;
      const carried = over?.(placed) ?? [];
      if (carried.some(cleared)) continue; // a deck reaches further than its legs
      stood.push(...stand);
      for (const p of [...placed, ...carried]) build(p);
    }
    // A gate's deck and a stilts' deck are over the ground between their legs: nothing is built under either.
    if (!out.some((p) => p.shape === 'beam')) for (const p of lowRound(r, bx, bz, hood, stood)) { const placed = place(p); if (placed) build(placed); }
    return out;
  }

  const chunk = (i, j) => {
    const key = `${i},${j}`;
    if (!chunks.has(key)) {
      const out = [];
      for (let a = 0; a < CHUNK_BLOCKS; a++) for (let b = 0; b < CHUNK_BLOCKS; b++) out.push(...block(i * CHUNK_BLOCKS + a, j * CHUNK_BLOCKS + b));
      chunks.set(key, [...out, ...(rail.get(key) ?? [])]);
    }
    return chunks.get(key);
  };
  return { plan, chunk, big: chunk };
}
