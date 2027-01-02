// The lava country: where a landing on a lava planet comes down, and its ground. Four kinds of region (regions.js), each laid out by
// seed: the caldera, a lake of lava walled in by cliffs, its one way out a river (the great place); rivers of lava between plains of
// crust, each running down to a sea of it; great stairs of basalt columns; a field of cones along cracks in the ground. All share one
// plain, its lava and its columns, and a few of each other's things, so each reads as the same planet. What is under LEVEL is under lava. The start, the arena's middle, stands on open plain in all.
import { createNoise3D, fbm3, smooth } from '../../core/noise.js';
import { planFoundry, planLeft, planIsles } from './foundry.js';
import { createHeights } from './heights.js';
import { planRegion } from './regions.js';

const LEVEL = 12;              // the lava's, over all the country
const BED = -22;               // the ground under it
const TAU = Math.PI * 2;
const CALM = [230, 520];       // the plain is open and dry this near the start, and as its region has it past the second
const HEX = 19;                // a basalt column's side (a bundle's, truly: the ground's points stand 10 apart)
const BANK = 150;              // what of the ground beside a river is of its making, at most
const mix = (a, b, t) => a + (b - a) * t;

/** An angle brought within half a turn of 0. */
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The basalt column (x, z) is in, of six sides: `{ x, z (its middle), by (its own height among its neighbours, -1 to 1) }`, the same
 * object each time. Ground worked out at the middle and raised by `by` stands in columns, and its edges run along their sides.
 */
const column = { x: 0, z: 0, by: 0 };
function columnAt(x, z) {
  const b = (2 / 3 * z) / HEX, a = (Math.sqrt(3) / 3 * x - z / 3) / HEX, c = -a - b;
  let q = Math.round(a), r = Math.round(b);
  const s = Math.round(c), dq = Math.abs(q - a), dr = Math.abs(r - b), ds = Math.abs(s - c);
  if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
  const mixed = Math.imul(Math.imul(q, 374761393) + Math.imul(r, 668265263) ^ 0x5bf03635, 1274126177);
  column.x = HEX * Math.sqrt(3) * (q + r / 2); column.z = HEX * 1.5 * r; column.by = ((mixed ^ mixed >>> 15) >>> 0) / 2 ** 31 - 1;
  return column;
}

/** The plain every region stands on: low swells of old crust in broad overlapping flows, its lowest still above the lava, and a few lakes where it has sunk (`lakes`: how deep a hollow must be to hold one). `calm`: 1 by the start, 0 away from it. */
const plainOf = (n, lakes) => (x, z, calm) => {
  const swell = n(x, 1, z, 1100, 2), flows = 5 + 3 * swell, flow = Math.floor(flows);
  const h = 56 + 12 * swell + 7 * (flow - 5 + smooth(0.86, 1, flows - flow)), sunk = n(x, 21, z, 1200, 1) + 0.1 * n(x, 23, z, 190, 1);
  return mix(h, BED, smooth(-lakes, -lakes - 0.07, sunk) * (1 - calm));
};

/** `count` spots in the arena for things up to `wide` across, each clear of the start by `clear` past its own edge and of the spots in `taken`. */
function scatter(r, count, [small, wide], clear, taken = []) {
  const out = [];
  for (let tries = 0; out.length < count && tries < count * 30; tries++) {
    const x = r.range(-1750, 1750), z = r.range(-1750, 1750), size = mix(small, wide, r.next() ** 1.2);
    if (Math.hypot(x, z) < size + clear || [...taken, ...out].some((o) => Math.hypot(x - o.x, z - o.z) < (size + o.size) * 1.1)) continue;
    out.push({ x, z, size });
  }
  return out;
}

/** A cone: where, how wide (its foot's radius) and high, how wide its mouth, and the way its side has broken out (`open`: radians, or null).. One broken toward the start, near enough for its lava to reach it, breaks the other way. */
const coneOf = (r) => ({ x, z, size }) => awayFromStart({ x, z, size, high: size * r.range(0.62, 0.86), mouth: r.range(0.17, 0.25), open: r.next() < 0.45 ? r.range(0, TAU) : null });
const awayFromStart = (cone) => {
  const { x, z, size, open } = cone;
  if (open !== null && Math.hypot(x, z) < 2.3 * size + CALM[0] && Math.sin(open) * x - Math.cos(open) * z < 0) cone.open = open + Math.PI;
  return cone;
};

/** The cones over ground `h`: cinder sides, steepest at the top, a mouth with lava in it, and on some a side broken down, the lava out through it and across the plain. */
function withCones(cones, n, h, x, z) {
  for (const c of cones) {
    const dx = x - c.x, dz = z - c.z, far = c.size * (c.open === null ? 1.1 : 2.1);
    if (Math.abs(dx) > far || Math.abs(dz) > far) continue;
    const d = Math.hypot(dx, dz), t = d / (c.size * (1 + 0.08 * n(x, 31, z, c.size, 1)));
    if (c.open !== null) {
      const sin = Math.sin(c.open), cos = Math.cos(c.open), along = (dx * sin - dz * cos) / c.size, wander = 0.16 * n(along * 300, 33, c.x, 260, 1) * Math.max(0, along - 0.5);
      const off = Math.abs((dx * cos + dz * sin) / c.size - wander), wide = 0.1 * smooth(2.05, 1.2, along);
      if (along > 0 && along < 2.05 && off < 0.42) {
        const side = t < 1 ? h + c.high * ((1 - t) / (1 - c.mouth)) ** 1.5 : h;
        if (t >= c.mouth || off < wide) { h = mix(BED, mix(h + 8, side, smooth(wide + 0.06, 0.4, off)), smooth(wide, wide + 0.05, off)); continue; }
      }
    }
    if (t >= 1) continue;
    h = t < c.mouth ? mix(BED, h + c.high, smooth(c.mouth * 0.5, c.mouth, t)) : h + c.high * ((1 - t) / (1 - c.mouth)) ** 1.5;
  }
  return h;
}

/** How a column's top stands for its draw `by`: most near one height, a quarter of them broken off well short. -1 to 0.6. */
const broken = (by) => (by < -0.5 ? 2 * by + 1 : 0.4 * by + 0.2);

/** A wall of basalt columns standing by itself, like a rank of organ pipes: where, how long (`size`, its middle to its end), how high (its tall end) and the way it runs, its columns shorter toward that end (`lean`). */
const stackOf = (r) => ({ x, z, size }) => ({ x, z, size, high: size * r.range(1.7, 2.7), lean: r.range(0, TAU) });

function withStacks(stacks, h, x, z) {
  for (const s of stacks) {
    if (Math.abs(x - s.x) > s.size + HEX || Math.abs(z - s.z) > s.size + HEX) continue;
    const c = columnAt(x, z), cos = Math.cos(s.lean), sin = Math.sin(s.lean), along = ((c.x - s.x) * cos + (c.z - s.z) * sin) / s.size, across = Math.abs((c.z - s.z) * cos - (c.x - s.x) * sin);
    const thick = Math.max(HEX * 1.3, s.size * 0.42), at = Math.max(Math.abs(along) / 0.84, across / thick);
    // Sheer from its crown to the plain; past its foot only stumps of what has fallen, here and there.
    if (at < 1) h += s.high * (0.8 - 0.28 * along - (along > 0.45 ? 0.25 : 0) + 0.26 * broken(c.by));
    else if (at < 1.5 && Math.abs(along) < 1 && c.by > 0.1) h += s.high * 0.2 * c.by;
  }
  return h;
}

/**
 * A river of lava across the country the way `turn` (radians), `off` to its side of the middle, swaying by `sway`: how far (x, z) is from
 * its middle line, how wide it is there, and how much of a roof of crust it has (0 to 1): a bridge every `roofed` along it, wide enough
 * for a road. `joins`: `{ at, lean }` for one that runs into the river of this same `turn`, `off` and `sway` at `at` along it, coming in from `lean` to its side for each 1 along.
 */
function streamOf(n, { turn, off, sway, half, slot, roofed = 900, joins = null }) {
  const c = Math.cos(turn), s = Math.sin(turn), none = { off: Infinity, half, roof: 0 }, slant = joins ? Math.hypot(1, joins.lean) : 1;
  return (x, z) => {
    const u = x * c + z * s, back = joins ? joins.at - u : 0, side = z * c - x * s - off - (joins ? joins.lean * back : 0);
    if (back < 0 || Math.abs(side) > sway + 90 + (half * 1.4 + BANK) * slant) return none; // (most of the country is nowhere near it)
    const from = side - sway * n(u, 50, 0, 1000, 2);
    const v = joins ? (from - 90 * n(u, 50 + slot, 0, 420, 1) * smooth(0, 300, back)) / slant : from;
    return { off: Math.abs(v), half: half * (1 + 0.35 * n(u, 60 + slot, 0, 300, 1)), roof: smooth(76, 54, Math.abs(u - (Math.round(u / roofed - 0.37) + 0.37) * roofed)) };
  };
}

const LAND = {
  /**
   * The great place, a bowl of basalt with a lake of lava in it: `lake` (its middle and size), `shelf` (the dry ring round it), `wall`
   * (lowest, on your side, and highest, across the lake from you), `breach` (the way its river leaves), `falls` (notches in the crest), `isles`.
   */
  caldera(r, n) {
    const size = r.range(330, 480), shelf = r.range(50, 110), wall = [r.range(95, 150), r.range(260, 380)], cliff = 130, flank = r.range(420, 520);
    const from = r.range(0, TAU), away = size + shelf + cliff + flank + r.range(60, 180);
    const lake = { x: Math.sin(from) * away, z: -Math.cos(from) * away, size };
    // The river leaves toward you or away from you, never over the start.
    const side = r.next() < 0.5 ? 1 : -1, breach = from + Math.PI + side * (r.next() < 0.6 ? r.range(0.5, 0.95) : r.range(0.95, Math.PI));
    const wide = r.range(52, 88), gate = r.range(120, 190), sway = r.range(90, 180), highest = from + r.range(-0.6, 0.6);
    const falls = Array.from({ length: r.int(2, 5) }, () => ({ turn: from + r.range(-1.6, 1.6), wide: r.range(30, 62), cut: r.range(0.16, 0.34) }));
    const isles = []; // (planLava's, once the foundry stands)
    const cones = scatter(r, r.int(3, 6), [90, 190], 260, [{ ...lake, size: size + shelf + cliff + flank * 0.7 }]).map(coneOf(r)), plain = plainOf(n, 0.66);
    const bx = Math.sin(breach), bz = -Math.cos(breach), reach = size * 1.16 + shelf + cliff + flank + 20;
    /** How far (x, z) is out of the lake: its shore is a round one, a little drawn in and out. */
    const shore = (x, z) => { const dx = x - lake.x, dz = z - lake.z, d = Math.hypot(dx, dz) || 1; return d - size * (1 + 0.15 * n(dx / d, 3, dz / d, 1.3, 1)); };
    /** The crest's height on the side (x, z) is. */
    const crest = (x, z) => {
      const way = Math.atan2(x - lake.x, lake.z - z), d = Math.hypot(x - lake.x, z - lake.z);
      let top = mix(wall[0], wall[1], 0.5 + 0.5 * Math.cos(way - highest)) * (1 + 0.1 * n(x, 11, z, 260, 1));
      for (const f of falls) top *= 1 - f.cut * smooth(f.wide, f.wide * 0.6, Math.abs(turned(way - f.turn)) * d);
      return top;
    };
    return {
      great: { lake, shelf, wall, breach, falls, isles }, cones, views: [lake],
      height(x, z, calm) {
        const dx = x - lake.x, dz = z - lake.z, d = Math.hypot(dx, dz);
        let h = withCones(cones, n, plain(x, z, calm), x, z);
        if (d < reach) {
          const past = shore(x, z), up = past - shelf;
          if (up > cliff) { // the mountain's side: a long slope, hollow toward its foot, cut by gullies
            const t = Math.min(1, (up - cliff) / flank), a = Math.atan2(dx, -dz);
            h += Math.max(0, crest(x, z) - h) * (1 - t) ** 1.7 * (1 - 0.34 * smooth(0, 0.3, t) * Math.abs(n(a * 9, 17, 0, 1, 1)));
          } else if (up > -30) { // the wall: three stairs of columns
            const c = columnAt(x, z), { by } = c, at = shore(c.x, c.z) - shelf, top = crest(c.x, c.z);
            h = at < 0 ? 30 : 30 + (top - 30) * (at < 30 ? 0.42 : at < 62 ? 0.74 : 1) + by * 15;
          } else h = mix(BED, 30, smooth(-16, 6, past));
          for (const i of isles) { if (Math.abs(x - i.x) < 120 && Math.abs(z - i.z) < 120) { const c = columnAt(x, z), e = Math.hypot(c.x - i.x, c.z - i.z) / i.size; if (e < 1) h = Math.max(h, 24 + (i.high - 24) * (1 - 0.8 * e) + c.by * 9); } }
        }
        // The breach, its sides columns too, and the river from it.
        const along = dx * bx + dz * bz;
        if (along > 0) {
          const bend = sway * n(along, 13, 0, 700, 2) * smooth(size, size + 600, along), half = wide * (1 + 0.3 * n(along, 15, 0, 300, 1));
          if (d < reach) {
            const c = columnAt(x, z), from = Math.abs((c.x - lake.x) * bz - (c.z - lake.z) * bx - bend) - gate - 0.2 * Math.max(0, along - size - shelf);
            h = mix(Math.min(h, 32), h, from < 0 ? 0 : from < 34 ? 0.5 : 1);
          }
          h = mix(BED, h, Math.max(calm, smooth(half, half + 24, Math.abs(dx * bz - dz * bx - bend))));
        }
        return h;
      },
    };
  },

  /** A great river of lava that winds by you down to a sea of it, two or three others running into it, and between them a plain of wide plates of crust. */
  rivers(r, n) {
    const turn = r.range(0, TAU), c = Math.cos(turn), s = Math.sin(turn), side = r.next() < 0.5 ? 1 : -1, coast = r.range(1050, 1500);
    const trunk = { turn, off: side * r.range(430, 560), sway: r.range(150, 230) }, half = r.range(72, 104);
    const streams = [streamOf(n, { ...trunk, half, slot: 0, roofed: r.range(950, 1200) })];
    const at = (u) => { const v = trunk.off + trunk.sway * n(u, 50, 0, 1000, 2); return { x: u * c - v * s, z: u * s + v * c }; }; // on the great river, u along it
    const views = [at(coast)];
    for (let i = r.int(2, 3), u = coast - r.range(450, 650), to = side; i > 0; i--, u -= r.range(500, 750), to = side * (i % 2 ? 1 : -0.55)) {
      streams.push(streamOf(n, { ...trunk, half: r.range(34, 54), slot: i, roofed: r.range(700, 850), joins: { at: u, lean: to * r.range(0.6, 1.1) } }));
      views.push(at(u - 150)); // where it runs in
    }
    const plate = r.range(230, 340), cones = scatter(r, r.int(1, 3), [110, 210], 300).map(coneOf(r)), plain = plainOf(n, 0.72), put = createPlates(n, plate);
    return {
      cones, views,
      height(x, z, calm) {
        const { high, crack } = put(x, z), u = x * c + z * s;
        let h = withCones(cones, n, plain(x, z, calm) + high * 9 - crack * 9 * (1 - calm), x, z);
        for (const stream of streams) {
          const { off, half: wide, roof } = stream(x, z);
          if (off < wide + 110) h = mix(BED, h + 16 * smooth(wide + 110, wide + 24, off), Math.max(calm, 0.9 * roof, smooth(wide, wide + 22, off))); // its banks are heaped with what it has thrown up
        }
        const out = u - coast - 190 * n(x, 25, z, 620, 2); // the sea, its shore a low cliff
        return out > -24 ? mix(h, BED, smooth(-24, 0, out) * (1 - calm)) : h;
      },
    };
  },

  /** A giant's stair of basalt columns going up the way `turn`, each tread level and wide; a gorge with lava in it cut through; walls of columns standing by themselves. */
  basalt(r, n) {
    const turn = r.range(0, TAU), c = Math.cos(turn), s = Math.sin(turn), steps = r.int(3, 5), rise = r.range(72, 104), wide = r.range(430, 620), first = r.range(330, 480), bow = r.range(0.5, 0.9);
    const gorge = streamOf(n, { turn: turn + r.range(-0.4, 0.4), off: r.range(430, 700) * (r.next() < 0.5 ? 1 : -1), sway: 180, half: r.range(44, 70), slot: 5, roofed: 1000 });
    const stacks = scatter(r, r.int(7, 12), [60, 130], 260).map(stackOf(r)), cones = scatter(r, r.int(0, 2), [100, 170], 320, stacks).map(coneOf(r)), plain = plainOf(n, 0.66);
    /** How many treads up (x, z) is, and how far on to the next: the fronts bow in and out like a coast's. */
    const on = (x, z) => (x * c + z * s - first) / wide + 1 + bow * n(x, 17, z, 1100, 1) + 0.05 * n(x, 19, z, 200, 1);
    return {
      stacks, cones, views: [{ x: c * (first + wide), z: s * (first + wide) }],
      height(x, z, calm) {
        const k = columnAt(x, z), at = Math.max(0, Math.min(steps + 0.5, on(k.x, k.z))), tread = Math.floor(at), part = at - tread;
        // A front is two stairs; the columns by it stand uneven, those further on are worn level.
        const up = at === 0 ? 0 : tread + (tread < steps && part > 0.9 ? 0.5 : 0), rough = at === 0 ? 0 : Math.max(smooth(0.84, 0.91, part) * (tread < steps ? 1 : 0), tread ? smooth(0.08, 0.02, part) : 0);
        let h = mix(plain(x, z, calm), 46 + 4 * n(x, 9, z, 260, 1), Math.min(1, up)) + (1 - calm) * (rise * up + 30 * rough * broken(k.by));
        const { off, half, roof } = gorge(x, z);
        if (off < half + 130) {
          const wall = Math.min(1, (h - 30) / 120), cut = off < half + 30 ? 0 : off < half + 30 + 50 * wall ? 0.5 : 1;
          h = mix(BED, mix(Math.min(h, 32), h, cut), Math.max(calm, roof, smooth(half, half + 20, off)));
        }
        return withStacks(stacks, withCones(cones, n, h, x, z), x, z);
      },
    };
  },

  /** Cones great and small, most along the cracks in the ground they rose from, with lava in their mouths and in the cracks. */
  vents(r, n) {
    const turn = r.range(0, TAU), c = Math.cos(turn), s = Math.sin(turn), lines = Array.from({ length: r.int(2, 3) }, (_, i) => (i - 1) * 900 + r.range(300, 480));
    // three stand before you as you come in: a great one that has broken out on your side, its lava run down to the plain, a second beside it and a third behind
    const side = r.next() < 0.5 ? -1 : 1, before = (turned, far, size) => ({ x: Math.sin(turned) * far, z: -Math.cos(turned) * far, size }), cones = [before(-0.16 * side, 930, r.range(290, 330)), before(0.5 * side, 860, r.range(170, 220)), before(0.3 * side, 1480, r.range(250, 300))].map(coneOf(r)), first = cones[0];
    Object.assign(first, { high: first.size * 0.8, open: Math.atan2(-first.x, first.z) + 0.45 * side }); cones[1].open = null;
    for (const p of scatter(r, r.int(24, 34), [120, 340], 200)) { // drawn in to the nearest crack
      const v = p.z * c - p.x * s, near = lines.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)), to = (near - v) * 0.85, x = p.x - s * to, z = p.z + c * to;
      if (Math.hypot(x, z) > p.size + 200 && cones.every((o) => Math.hypot(x - o.x, z - o.z) > (p.size + o.size) * 0.8)) cones.push(coneOf(r)({ x, z, size: p.size }));
    }
    const cracks = lines.map((off, i) => streamOf(n, { turn, off, sway: 60, half: 17, slot: 7 + i })), plain = plainOf(n, 0.66);
    return {
      cones, views: [{ x: (first.x + cones[1].x) / 2, z: (first.z + cones[1].z) / 2 }],
      height(x, z, calm) {
        let h = plain(x, z, calm);
        for (const crack of cracks) { const { off, half, roof } = crack(x, z); if (off < 75) h = mix(BED, h + 15 * smooth(75, 32, off), Math.max(calm, roof, smooth(half * 0.6, half + 14, off), smooth(0.1, 0.3, n(x, 27, z, 700, 1)))); }
        return withCones(cones, n, h, x, z);
      },
    };
  },
};

/** The crust's plates, some `wide` across: `(x, z) => { high (each its own, -1 to 1), crack (1 in the joint between two) }`. */
function createPlates(n, wide) {
  const out = { high: 0, crack: 0 }, spots = new Map();
  const spot = (i, j) => { const k = i * 4096 + j; let p = spots.get(k); if (!p) spots.set(k, p = [(i + 0.5 + 0.9 * n(i, 81, j, 1.7, 1)) * wide, (j + 0.5 + 0.9 * n(i, 83, j, 1.7, 1)) * wide, n(i, 85, j, 1.3, 1)]); return p; };
  const near = new Float64Array(27); // the plates whose middles may be nearest in the square last asked of: points come row by row
  let atI = NaN, atJ = NaN;
  return (x, z) => {
    const i = Math.floor(x / wide), j = Math.floor(z / wide);
    if (i !== atI || j !== atJ) {
      for (let k = 0; k < 9; k++) near.set(spot(i - 1 + k % 3, j - 1 + Math.floor(k / 3)), k * 3);
      atI = i; atJ = j;
    }
    let first = Infinity, next = Infinity, high = 0;
    for (let k = 0; k < 27; k += 3) {
      const dx = x - near[k], dz = z - near[k + 1], d = dx * dx + dz * dz;
      if (d < first) { next = first; first = d; high = near[k + 2]; } else if (d < next) next = d;
    }
    const apart = Math.sqrt(next) - Math.sqrt(first);
    out.high = high * smooth(0, 40, apart); // (level where two meet, so neither's edge is a break)
    out.crack = smooth(40, 8, apart);
    return out;
  };
}

/** Its ground's colours (low, high, steep), for the planet seen from space and for what is painted to lie on the ground or rise from it: ash-grey basalt, as render/places/lavapaint.js draws it. */
export const LAVA_GROUND = Object.freeze([0x8a848c, 0xb0a8ac, 0x4a4650]);
/** The mean height of each region's ground, its stairs and crests with it: what its ceiling and its clouds are measured from. */
const MEAN = Object.freeze({ caldera: 55, basalt: 122, rivers: 32, vents: 55 });

/**
 * The lava country `seed` lands on: `{ place, region (regions.js planRegion's), great (the caldera's own layout, or null), views (the spots it is worth looking at for, the best first), cones, stacks,
 * works (the foundry, or null) and left (what else is built: foundry.js), liquid, land(x, z) (the height, off the sheet), sheet (heights.js) }`; `truth(x, z)`: the function the sheet is worked out from.
 */
export function planLava(seed) {
  const region = planRegion(seed, 'lava'), { r } = region, noise = createNoise3D(r.fork('noise'));
  const n = (x, y, z, scale, octaves) => fbm3(noise, x / scale, y * 7.31, z / scale, { octaves });
  const { height, views, great = null, cones = [], stacks = [] } = LAND[region.kind](r.fork(region.kind), n);
  const truth = (x, z) => height(x, z, 1 - smooth(...CALM, Math.hypot(x, z)));
  const sheet = createHeights(truth), works = great && planFoundry(r.fork('foundry'), great.lake, LEVEL, truth), left = planLeft(r.fork('left'), region.kind, LEVEL, truth);
  if (works) great.isles.push(...planIsles(r.fork('isles'), works, great.lake)); // (the ground reads them: before any of it is worked out)
  return { place: 'lava', region, mean: MEAN[region.kind], great, works, left, views, cones, stacks, liquid: { kind: 'lava', level: LEVEL }, land: sheet.at, sheet, truth };
}
