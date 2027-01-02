// The lava country: where a landing on a lava planet comes down, and its ground. Four kinds of region (regions.js), each laid out by
// seed: the caldera, a lake of lava walled in by cliffs, its one way out a river (the great place); rivers of lava between plains of
// crust; cliffs and stairs of basalt; a field of small cones and vents. All share one plain, its pools, and a few of each other's
// things, so each reads as the same planet. What is under LEVEL is under lava. The start, the arena's middle, stands on open plain in all.
import { createNoise3D, fbm3 } from '../../core/noise.js';
import { smooth } from '../terrain.js';
import { createHeights } from './heights.js';
import { planRegion } from './regions.js';

const LEVEL = 12;              // the lava's, over all the country
const BED = -22;               // the ground under it
const TAU = Math.PI * 2;
const CALM = [230, 520];       // the plain is open and dry this near the start, and as its region has it past the second
const mix = (a, b, t) => a + (b - a) * t;

/** The plain every region stands on: low swells of old crust, and pools where it has sunk. `calm`: 1 by the start, 0 away from it. */
const plainOf = (n, pools) => (x, z, calm) => {
  const h = 40 + 13 * n(x, 1, z, 620, 2) + 5 * n(x, 9, z, 130, 2), sunk = n(x, 21, z, 330, 2);
  return mix(h, BED, smooth(-pools, -pools - 0.12, sunk) * (1 - calm));
};

/** `count` spots in the arena for things up to `wide` across, each clear of the start by `clear` past its own edge and of the spots in `taken`. */
function scatter(r, count, [small, wide], clear, taken = []) {
  const out = [];
  for (let tries = 0; out.length < count && tries < count * 30; tries++) {
    const x = r.range(-1850, 1850), z = r.range(-1850, 1850), size = mix(small, wide, r.next() ** 1.6);
    if (Math.hypot(x, z) < size + clear || [...taken, ...out].some((o) => Math.hypot(x - o.x, z - o.z) < (size + o.size) * 1.05)) continue;
    out.push({ x, z, size });
  }
  return out;
}

/** A small cone: where, how wide and high, how wide its mouth, and the way its side has broken out (`open`: radians, or null). */
const coneOf = (r) => ({ x, z, size }) => ({ x, z, size, high: size * r.range(0.5, 0.78), mouth: r.range(0.24, 0.34), open: r.next() < 0.4 ? r.range(0, TAU) : null });

/** The cones over ground `h`: cinder sides, a mouth with lava in it, and on some a side broken down to where that ran out. */
function withCones(cones, n, h, x, z) {
  for (const c of cones) {
    const dx = x - c.x, dz = z - c.z, far = c.size * 1.25;
    if (Math.abs(dx) > far || Math.abs(dz) > far) continue;
    const t = Math.hypot(dx, dz) / (c.size * (1 + 0.14 * n(x, 31, z, c.size, 1)));
    if (t >= 1) continue;
    const up = (1 - t) / (1 - c.mouth), side = h + c.high * up ** 1.25;
    let high = side;
    if (t < c.mouth) high = mix(BED, h + c.high, smooth(c.mouth * 0.42, c.mouth, t));
    if (c.open !== null) {
      const along = (dx * Math.sin(c.open) - dz * Math.cos(c.open)) / c.size, off = Math.abs(dx * Math.cos(c.open) + dz * Math.sin(c.open)) / c.size;
      if (along > 0) high = mix(Math.min(high, mix(BED, h, smooth(0.62, 0.95, t))), high, smooth(0.13, 0.3, off));
    }
    h = high;
  }
  return h;
}

/** A bundle of basalt columns standing by itself: where, how wide, how high, its shoulder's share of the height. */
const stackOf = (r) => ({ x, z, size }) => ({ x, z, size, high: size * r.range(1.7, 3), shoulder: r.range(0.35, 0.7), lean: r.range(0, TAU) });

function withStacks(stacks, n, h, x, z) {
  for (const s of stacks) {
    const dx = x - s.x, dz = z - s.z;
    if (Math.abs(dx) > s.size * 1.3 || Math.abs(dz) > s.size * 1.3) continue;
    const t = Math.hypot(dx, dz) / (s.size * (1 + 0.2 * n(x, 41, z, s.size * 0.8, 1)));
    if (t >= 1) continue;
    const inner = Math.hypot(dx - Math.cos(s.lean) * s.size * 0.2, dz - Math.sin(s.lean) * s.size * 0.2) / s.size;
    h += s.high * (s.shoulder * smooth(1, 0.84, t) + (1 - s.shoulder) * smooth(0.62, 0.48, inner));
  }
  return h;
}

/**
 * A line of lava across the country the way `turn` (radians), `off` to its side of the middle: how far (x, z) is from its middle line, how
 * wide it is there, and how much of a roof of crust it has (0 to 1): a bridge every `roofed` along it, wide enough for a road.
 */
function streamOf(n, { turn, off, sway, half, slot, parts = 0, roofed = 700 }) {
  const c = Math.cos(turn), s = Math.sin(turn);
  return (x, z) => {
    const u = x * c + z * s, v = z * c - x * s - off - sway * n(u, 50 + slot, 0, 620, 2);
    const split = parts * Math.max(0, n(u, 70 + slot, 0, 900, 1) - 0.1); // it parts round an island here and there
    return { off: Math.abs(Math.abs(v) - split), half: half * (1 + 0.45 * n(u, 60 + slot, 0, 300, 1)) * (split > 0 ? 0.75 : 1), roof: smooth(78, 52, Math.abs(u - Math.round(u / roofed) * roofed + 60 * n(v, 75 + slot, 0, 400, 1))) };
  };
}

const LAND = {
  /** The great place: `lake` (its middle and size), `shelf` (the dry ring inside the wall), `wall` (lowest, highest), `breach` (the way its river leaves), `falls` (notches in the crest), `isles`. */
  caldera(r, n) {
    const size = r.range(290, 440), shelf = r.range(60, 130), wall = [r.range(120, 190), r.range(230, 350)], slope = r.range(380, 480), cliff = 85;
    const from = r.range(0, TAU), away = size + shelf + cliff + slope + r.range(150, 300);
    const lake = { x: Math.sin(from) * away, z: -Math.cos(from) * away, size };
    // The river leaves toward you or away from you, never over the start.
    const side = r.next() < 0.5 ? 1 : -1, breach = from + Math.PI + side * (r.next() < 0.5 ? r.range(0.5, 0.85) : r.range(0.85, Math.PI));
    const wide = r.range(46, 84), gate = r.range(95, 170), sway = r.range(60, 120), highest = r.range(0, TAU);
    const falls = Array.from({ length: r.int(2, 5) }, () => ({ turn: breach + Math.PI + r.range(-1.9, 1.9), wide: r.range(22, 62), cut: r.range(0.16, 0.34) }));
    const isles = Array.from({ length: r.int(0, 3) }, () => { const a = r.range(0, TAU), d = size * r.range(0.15, 0.62); return { x: lake.x + Math.sin(a) * d, z: lake.z - Math.cos(a) * d, size: r.range(38, 80), high: r.range(40, 95) }; });
    const cones = scatter(r, r.int(3, 6), [70, 150], 260, [{ ...lake, size: size + shelf + cliff + slope * 0.7 }]).map(coneOf(r)), plain = plainOf(n, 0.42);
    const bx = Math.sin(breach), bz = -Math.cos(breach);
    return {
      great: { lake, shelf, wall, breach, falls, isles }, cones,
      height(x, z, calm) {
        const dx = x - lake.x, dz = z - lake.z, d = Math.hypot(dx, dz), ux = d ? dx / d : 0, uz = d ? dz / d : 0;
        const edge = size * (1 + 0.3 * n(ux, 3, uz, 1.1, 1) + 0.1 * n(ux, 5, uz, 0.33, 1)), past = d - edge; // how far out of the lake
        let h = withCones(cones, n, plain(x, z, calm), x, z);
        if (past < shelf + cliff + slope) {
          const ring = shelf * (0.65 + 0.9 * n(ux, 7, uz, 0.6, 1) ** 2 * 4 * 0.5), up = past - ring, ragged = n(x, 11, z, 90, 2);
          let top = mix(wall[0], wall[1], 0.5 + 0.5 * Math.cos(Math.atan2(ux, -uz) - highest)) + 34 * ragged;
          for (const f of falls) { const a = Math.atan2(Math.sin(Math.atan2(ux, -uz) - f.turn), Math.cos(Math.atan2(ux, -uz) - f.turn)); top *= 1 - f.cut * smooth(f.wide, f.wide * 0.5, Math.abs(a) * d); }
          const inside = 30 + 8 * ragged + (top - 30) * (0.56 * smooth(0, 26, up + 12 * ragged) + 0.44 * smooth(50, cliff, up + 14 * ragged)); // two cliffs, a ledge between them
          const out = mix(h, top, (1 - smooth(cliff, cliff + slope, up)) ** 1.35);
          h = up < cliff ? mix(BED, inside, smooth(-18, 8, past)) : out;
          for (const i of isles) { const e = Math.hypot(x - i.x, z - i.z) / i.size; if (e < 1 && past < 0) h = Math.max(h, BED + (i.high - BED) * (0.5 * smooth(1, 0.8, e) + 0.5 * smooth(0.55, 0.38, e))); }
        }
        // The breach and the river from it.
        const along = dx * bx + dz * bz;
        if (along > 0) {
          const off = Math.abs(dx * bz - dz * bx - sway * n(along, 13, 0, 520, 2) * smooth(size, size + 500, along)), half = wide * (1 + 0.35 * n(along, 15, 0, 260, 1));
          const open = gate + 0.16 * Math.max(0, along - size - shelf);
          if (past < shelf + cliff + slope) h = mix(Math.min(h, 34), h, smooth(open * 0.8, open + 90, off));
          h = mix(BED, h, Math.max(calm, smooth(half, half + 26, off)));
        }
        return h;
      },
    };
  },

  /** Two to four rivers of lava side by side, parting round islands, and the crust between them broken into plates, heaped here and there into ridges. */
  rivers(r, n) {
    const turn = r.range(0, TAU), count = r.int(2, 4), first = r.range(400, 520) * (r.next() < 0.5 ? 1 : -1), apart = r.range(700, 860);
    const ways = [first, first + Math.sign(first) * apart, -Math.sign(first) * apart, first + Math.sign(first) * 2 * apart]; // (the nearest keeps to one bed, off the start)
    const streams = ways.slice(0, count).map((off, slot) => streamOf(n, { turn, off, sway: slot ? 130 : 70, half: r.range(44, 92), slot, parts: slot ? r.range(150, 330) : 0, roofed: r.range(520, 760) }));
    const plate = r.range(130, 210), heaped = r.range(35, 65), cones = scatter(r, r.int(0, 3), [80, 160], 300).map(coneOf(r)), plain = plainOf(n, 0.5), put = createPlates(n, plate);
    return {
      cones,
      height(x, z, calm) {
        const { high, crack } = put(x, z), ridge = 1 - Math.abs(n(x, 23, z, 520, 2));
        let h = plain(x, z, calm) + (high * 8 - crack * 5) * (1 - 0.6 * calm) + heaped * smooth(0.68, 1, ridge) * (1 - calm);
        h = withCones(cones, n, h, x, z);
        for (const stream of streams) {
          const { off, half, roof } = stream(x, z);
          if (off < half + 70) h = mix(BED, h + 11 * smooth(half + 70, half + 26, off), Math.max(calm, 0.9 * roof, smooth(half, half + 24, off))); // its banks are heaped with what it has thrown up
        }
        return h;
      },
    };
  },

  /** A stair of basalt, each tread level and wide, going up the way `turn`; a gorge with lava in it cut through; bundles of columns standing by themselves. */
  basalt(r, n) {
    const turn = r.range(0, TAU), c = Math.cos(turn), s = Math.sin(turn), steps = r.int(5, 8), rise = r.range(30, 44), long = r.range(2000, 2900), mid = r.range(-500, 250), rough = r.range(0.55, 1);
    const gorge = streamOf(n, { turn: turn + r.range(-0.5, 0.5), off: r.range(400, 760) * (r.next() < 0.5 ? 1 : -1), sway: 120, half: r.range(36, 62), slot: 5 });
    const stacks = scatter(r, r.int(6, 12), [38, 92], 300).map(stackOf(r)), cones = scatter(r, r.int(0, 2), [80, 130], 320, stacks).map(coneOf(r)), plain = plainOf(n, 0.55);
    return {
      stacks, cones,
      height(x, z, calm) {
        const u = x * c + z * s, at = Math.max(0, steps * ((u - mid) / long + 0.5) + rough * 1.5 * n(x, 17, z, 560, 2) + 0.1 * n(x, 19, z, 60, 1) * (1 - calm)), tread = Math.min(steps, Math.floor(at));
        const up = tread + (tread < steps ? smooth(0.91, 1, at - tread) : 0);
        let h = mix(plain(x, z, calm), 40 + 3 * n(x, 9, z, 130, 1), Math.min(1, up)) + rise * up;
        const { off, half, roof } = gorge(x, z);
        if (off < half + 150) h = mix(BED, mix(Math.min(h, 30), h, smooth(half + 34, half + 34 + Math.min(110, 20 + h * 0.3), off)), Math.max(calm, roof, smooth(half, half + 20, off)));
        return withStacks(stacks, n, withCones(cones, n, h, x, z), x, z);
      },
    };
  },

  /** Cones and vents by the dozen, most along cracks in the ground, with lava in their mouths. */
  vents(r, n) {
    const turn = r.range(0, TAU), c = Math.cos(turn), s = Math.sin(turn), lines = Array.from({ length: r.int(2, 3) }, (_, i) => (i - 1) * 850 + r.range(150, 420));
    const spots = scatter(r, r.int(20, 32), [70, 230], 240).map((p) => { // drawn in toward the nearest crack
      const v = p.z * c - p.x * s, near = lines.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)), to = (near - v) * 0.6;
      return { ...p, x: p.x - s * to, z: p.z + c * to };
    });
    const cones = [];
    for (const p of spots) if (Math.hypot(p.x, p.z) > p.size + 240 && cones.every((o) => Math.hypot(p.x - o.x, p.z - o.z) > (p.size + o.size) * 0.8)) cones.push(coneOf(r)(p));
    const cracks = lines.map((off, i) => streamOf(n, { turn, off, sway: 60, half: 15, slot: 7 + i })), plain = plainOf(n, 0.5);
    return {
      cones,
      height(x, z, calm) {
        let h = plain(x, z, calm);
        for (const crack of cracks) { const { off, half, roof } = crack(x, z); if (off < 60) h = mix(BED, h + 9 * smooth(60, 30, off), Math.max(calm, roof, smooth(half * 0.6, half + 14, off), smooth(0, 0.22, n(x, 27, z, 420, 1)))); }
        return withCones(cones, n, h, x, z);
      },
    };
  },
};

/** The crust's plates, some `wide` across: `(x, z) => { high (each its own, -1 to 1), crack (1 in the joint between two) }`. */
function createPlates(n, wide) {
  const out = { high: 0, crack: 0 }, spot = (i, j) => [(i + 0.5 + 0.9 * n(i, 81, j, 1.7, 1)) * wide, (j + 0.5 + 0.9 * n(i, 83, j, 1.7, 1)) * wide];
  const kept = new Map(), at = (i, j) => { const k = i * 4096 + j; let p = kept.get(k); if (!p) kept.set(k, p = [...spot(i, j), n(i, 85, j, 1.3, 1)]); return p; };
  return (x, z) => {
    const i = Math.floor(x / wide), j = Math.floor(z / wide);
    let near = Infinity, next = Infinity, high = 0;
    for (let q = j - 1; q <= j + 1; q++) for (let p = i - 1; p <= i + 1; p++) {
      const s = at(p, q), d = Math.hypot(x - s[0], z - s[1]);
      if (d < near) { next = near; near = d; high = s[2]; } else if (d < next) next = d;
    }
    out.high = high; out.crack = smooth(40, 8, next - near);
    if (next - near < 40) out.high = high * smooth(0, 40, next - near); // (level where two meet, so neither's edge is a break)
    return out;
  };
}

/**
 * The lava country `seed` lands on: `{ place, region (regions.js planRegion's), great (the caldera's own layout, or null), cones, stacks,
 * liquid, land(x, z) (the height, off the sheet), sheet (heights.js) }`; `truth(x, z)`: the function the sheet is worked out from.
 */
export function planLava(seed) {
  const region = planRegion(seed, 'lava'), { r } = region, noise = createNoise3D(r.fork('noise'));
  const n = (x, y, z, scale, octaves) => fbm3(noise, x / scale, y * 7.31, z / scale, { octaves });
  const { height, great = null, cones = [], stacks = [] } = LAND[region.kind](r.fork(region.kind), n);
  const truth = (x, z) => height(x, z, 1 - smooth(...CALM, Math.hypot(x, z)));
  const sheet = createHeights(truth);
  return { place: 'lava', region, great, cones, stacks, liquid: { kind: 'lava', level: LEVEL }, land: sheet.at, sheet, truth };
}
