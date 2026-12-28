// Formations: a surface's big scenery in designed groups. Each is an anchor (the big piece), satellites (lower pieces
// leaning in, or broken) and rubble at its foot, in one of its planet type's groups. Every piece's proportions are
// drawn on their own, so no two match. A piece is plain data the sim and the view share: its shape's fields and the
// spheres the sim meets, fitted to what the view draws (src/render/props.js). Where formations stand, and the rules
// a piece must meet to stand there, are props.js's.

/** Each planet type's groups (a desert's great arch comes only by its own slots: see props.js). */
export const FORMATIONS = Object.freeze({
  rocky: ['spire cluster', 'slab stack'],
  ice: ['blade crown', 'pressure ridge'],
  desert: ['hoodoo group', 'leaning slabs'],
  lava: ['basalt cluster', 'cinder cones'],
  ocean: ['sea-stack line', 'coastal rocks'],
  forest: ['slab stack'], // rock through the trees, here and there
  alien: ['stalk grove', 'polyp bed'], // towering growths in place of rock spires
});

export const FORMATION_REACH = 120; // every piece's base is within this of its anchor's…
export const FORMATION_GAP = 480;   // …and anchors at least this far apart (see props.js)

/** The shapes that are a city's buildings (see gen/city.js), drawn by render/buildings.js, not as scenery. */
export const BUILDING_SHAPES = new Set(['tower', 'spire', 'bridge', 'stepped', 'block', 'wedge', 'beam', 'vault', 'dome', 'hull']);

const SPACING = 1.2;      // spheres in a chain are at most this many times their radius apart
/** The narrowest a chain of spheres is between two of them, as a share of their radius: what a wall may fill. */
export const NECK = Math.sqrt(1 - (SPACING / 2) ** 2);
export const ARCH_LEG = 0.15; // a great arch's legs are this share of its span in radius (0.3 of it across)
export const CONE_TOP = 0.22; // a cinder cone's flat top is this share of its base's radius (its crater)
export const ROUGH = 0.2;     // a piece is drawn rough, in or out by up to this share of its radius (src/render/props.js)
export const BREAK = 0.7;     // a broken column's top slants down across it by this share of its top's radius
const COAST = [20, 40, 60]; // rings round a point searched for the other side of the shore
const SUIT_RING = 60;     // groundSuit samples the ground on a ring this far out…
const SUIT_POINTS = 16;
const RIDGE = 30;         // …a point this far over the ring's mean is a ridge top…
const FOOT = 40;          // …and level ground with ground this far over it on the ring is a slope's foot
const FOOT_LEVEL = 0.9;   // a slope's foot is level: its normal's y at least this
const EPS = 2;

/** The ground's normal y at (x, z), under any liquid. */
export function normalUp(terrain, x, z) {
  const dx = terrain.heightAt(x + EPS, z) - terrain.heightAt(x - EPS, z), dz = terrain.heightAt(x, z + EPS) - terrain.heightAt(x, z - EPS);
  return (2 * EPS) / Math.hypot(dx, 2 * EPS, dz);
}

/**
 * How well dry ground at (x, z) suits a formation, in [0, 1]: a ridge top (higher than the ground round it), or the
 * level foot of a slope (with ground rising beside it). Liquid suits nothing.
 */
export function groundSuit(terrain, x, z) {
  if (terrain.liquidAt(x, z)) return 0;
  const h0 = terrain.heightAt(x, z);
  let sum = 0, max = -Infinity;
  for (let k = 0; k < SUIT_POINTS; k++) {
    const a = (k / SUIT_POINTS) * Math.PI * 2, h = terrain.heightAt(x + Math.cos(a) * SUIT_RING, z + Math.sin(a) * SUIT_RING);
    sum += h;
    max = Math.max(max, h);
  }
  const ridge = (h0 - sum / SUIT_POINTS) / RIDGE;
  const foot = normalUp(terrain, x, z) >= FOOT_LEVEL ? (max - h0) / FOOT : 0;
  return Math.min(1, Math.max(0, ridge, foot));
}

/** Whether some point on the COAST rings round (x, z) is wet (`wet` true) or dry (false). */
function coastNear(terrain, x, z, wet) {
  for (const d of COAST) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      if (!!terrain.liquidAt(x + Math.cos(a) * d, z + Math.sin(a) * d) === wet) return true;
    }
  }
  return false;
}

/**
 * How well (x, z) suits `group`, in [0, 1]: a sea-stack line wants shallows in sight of the shore, coastal rocks dry
 * ground in sight of the water, a great arch level open ground, and the rest `ground()`, groundSuit there (so a
 * caller scoring several groups at one spot can score its ground once).
 */
export function groupSuit(terrain, group, x, z, wetDepth, ground) {
  const depth = (terrain.plan.liquid?.level ?? -Infinity) - terrain.heightAt(x, z);
  switch (group) {
    case 'sea-stack line': return depth >= wetDepth && depth <= 14 && coastNear(terrain, x, z, false) ? 1 : 0;
    case 'coastal rocks': return depth <= 0 && coastNear(terrain, x, z, true) ? 1 : 0;
    case 'great arch': return depth <= 0 && normalUp(terrain, x, z) >= FOOT_LEVEL ? 1 : 0;
    default: return ground();
  }
}

// ---- Spheres: what the sim meets, fitted to each shape as drawn ----

/**
 * A chain of spheres up a tilted axis from (x, y, z): centres `height` up, `tilt` × height across, tapering to `taper` ×
 * radius. A shape `h` tall ends its chain at h less its top radius, so the top sphere meets the drawn top.
 */
function chain(x, y, z, radius, height, taper = 1, tilt = [0, 0]) {
  const spheres = [];
  const length = height * Math.hypot(1, tilt[0], tilt[1]);
  let u = 0;
  for (;;) {
    const r = radius * (1 - (1 - taper) * u);
    spheres.push({ pos: [x + tilt[0] * height * u, y + height * u, z + tilt[1] * height * u], radius: r });
    if (u === 1 || height === 0) break;
    u = Math.min(1, u + (r * SPACING) / length);
  }
  return spheres;
}

/** A chain of spheres `radius` round along the straight line from `a` to `b` ([x, y, z]), its ends at the line's. */
function span(a, b, radius) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.max(1, Math.ceil(Math.hypot(...d) / (radius * SPACING)));
  return Array.from({ length: n + 1 }, (_, k) => ({ pos: [a[0] + (d[0] * k) / n, a[1] + (d[1] * k) / n, a[2] + (d[2] * k) / n], radius }));
}

/**
 * The ground circles a piece stands on: [[x, z, r]], one, one under each leg of an arch, or one under each of a slab's
 * rows; none for a piece that stands on other pieces (a city's bridge or parked ship).
 */
export function feetOf(p) {
  if (p.shape === 'bridge' || p.shape === 'hull') return [];
  if (p.shape === 'stepped') return feetOf({ ...p, shape: 'block' }); // its bottom step, whose size and depth it carries
  if (['slab', 'block', 'wedge', 'beam', 'vault'].includes(p.shape)) return slabRows(p).map((o) => [p.x + Math.cos(p.yaw) * o, p.z + Math.sin(p.yaw) * o, p.depth / 2]);
  if (p.shape !== 'arch') return [[p.x, p.z, p.size]];
  const dx = Math.cos(p.yaw) * p.size, dz = Math.sin(p.yaw) * p.size, r = 2 * p.size * ARCH_LEG;
  return [[p.x - dx, p.z - dz, r], [p.x + dx, p.z + dz, r]];
}

/** A wedge's roof `u` along its width: from `low` up to its height, level over its rounded ends. */
export function roofAt(p, u) {
  const half = p.size - p.depth / 2, t = half > 0 ? Math.min(1, Math.max(0, (u + half) / (2 * half))) : 1;
  return p.low + (p.height - p.low) * t;
}

/** The offsets along a slab's width of its rows of spheres, each as thick as the slab, overlapping. */
function slabRows(p) {
  const r = p.depth / 2, half = p.size - r, n = Math.max(1, Math.ceil((2 * half) / (r * SPACING)) + 1);
  return Array.from({ length: n }, (_, k) => (n === 1 ? 0 : -half + (2 * half * k) / (n - 1)));
}

/** How far from its centre a piece reaches over the ground. */
export const reachOf = (p) => (p.shape === 'arch' ? p.size * (1 + 2 * ARCH_LEG) : p.size);

/** A placed piece's spheres (its `y` set), fitted to the shape the view draws. */
export function spheresOf(p) {
  const { x, y, z } = p;
  switch (p.shape) {
    case 'column': { // a broken one's top sphere meets the middle of its break, where the slant crosses its axis
      const top = p.size * p.taper;
      return chain(x, y, z, p.size, p.height - top - (p.broken ? (BREAK * top) / 2 : 0), p.taper, p.tilt);
    }
    case 'block': // a city's slab block stands as a slab of stone does
    case 'slab': { // a row of chains across its width, as thick as the slab
      const dx = Math.cos(p.yaw), dz = Math.sin(p.yaw);
      return slabRows(p).flatMap((o) => chain(x + dx * o, y, z + dz * o, p.depth / 2, p.height - p.depth / 2, 1, p.tilt));
    }
    case 'wedge': { // a slab block under a raked roof: each row's top sphere just under the slope over it (see roofAt)
      const dx = Math.cos(p.yaw), dz = Math.sin(p.yaw), r = p.depth / 2, rows = slabRows(p);
      const slope = (p.height - p.low) / (2 * (p.size - r)), sunk = r * Math.hypot(1, slope);
      // The first row stands under the low end's level roof; the others lie against the slope.
      return rows.flatMap((o, k) => chain(x + dx * o, y, z + dz * o, r, k === 0 ? p.low - r : roofAt(p, o) - sunk));
    }
    case 'beam': { // a slab block's row on its side, held up off the ground: one sphere a row, halfway up it
      const dx = Math.cos(p.yaw), dz = Math.sin(p.yaw), r = p.depth / 2;
      return slabRows(p).map((o) => ({ pos: [x + dx * o, y + r, z + dz * o], radius: r }));
    }
    case 'tower': // a city's tower steps back in tiers as a hoodoo does
    case 'stack': { // each tier a chain of its own radius, its top sphere meeting the tier's top (a thin cap's one sphere hangs under it)
      const out = [];
      let h = 0;
      for (const [r, th] of p.tiers) {
        out.push(...chain(x, y + Math.max(0, h + Math.min(0, th - r)), z, r, Math.max(0, th - r))); // the foot stays at the ground
        h += th;
      }
      return out;
    }
    // A cap of one sphere, the rest under the ground: as round as it reaches, or (a landing pad) far rounder.
    case 'dome': return [{ pos: [x, y + p.height - (p.round ?? p.size), z], radius: p.round ?? p.size }];
    case 'spire': { // a tower's tiers, then a needle tapering to its tip
      const under = spheresOf({ ...p, shape: 'tower' }), { length, radius, tip } = p.needle, from = y + p.height - length;
      return [...under, ...chain(x, from, z, radius, length - tip, tip / radius)];
    }
    case 'bridge': case 'hull': return span(p.a, p.b, p.r);
    case 'stepped': { // each step a block on the one under it
      let at = y;
      return p.steps.flatMap(({ size, depth, height }) => {
        const out = spheresOf({ shape: 'block', x, y: at, z, size, depth, height, yaw: p.yaw });
        at += height;
        return out;
      });
    }
    case 'vault': { // one sphere a row, centred on its floor
      const dx = Math.cos(p.yaw), dz = Math.sin(p.yaw);
      return slabRows(p).map((o) => ({ pos: [x + dx * o, y, z + dz * o], radius: p.depth / 2 }));
    }
    case 'cone': { // rings of spheres round the frustum's slope, the top ring meeting its flat top
      const rho = Math.max(6, p.height / 4), out = [], top = p.height - rho, steps = Math.max(1, Math.ceil(top / (rho * SPACING)));
      for (let k = 0; k <= steps; k++) {
        const h = (top * k) / steps, R = p.size * (1 - ((1 - CONE_TOP) * h) / p.height);
        if (R <= rho * 1.5) { out.push({ pos: [x, y + (k === steps ? p.height - R : h), z], radius: R }); continue; } // the top one meets the top
        const ring = R - rho, n = Math.ceil((2 * Math.PI * ring) / (rho * SPACING));
        for (let m = 0; m < n; m++) {
          const a = (m / n) * Math.PI * 2;
          out.push({ pos: [x + Math.cos(a) * ring, y + h, z + Math.sin(a) * ring], radius: rho });
        }
      }
      return out;
    }
    case 'arch': { // two legs joined by a half circle peaking at its height
      const span = 2 * p.size, r = span * ARCH_LEG, legTop = p.height - p.size;
      const dx = Math.cos(p.yaw), dz = Math.sin(p.yaw);
      const out = [...chain(x - dx * p.size, y, z - dz * p.size, r, legTop), ...chain(x + dx * p.size, y, z + dz * p.size, r, legTop)];
      const steps = Math.max(2, Math.ceil((Math.PI * p.size) / (r * SPACING)));
      for (let k = 1; k < steps; k++) {
        const a = Math.PI * (k / steps);
        out.push({ pos: [x - dx * p.size * Math.cos(a), y + legTop + p.size * Math.sin(a), z - dz * p.size * Math.cos(a)], radius: r });
      }
      return out;
    }
    default: throw new Error(`no spheres for a ${p.shape}`);
  }
}

// ---- The groups ----

const toward = (from, to, t) => {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 1;
  return [(dx / d) * t, (dz / d) * t];
};
const randomTilt = (rng, lo, hi) => {
  const a = rng.range(0, Math.PI * 2), t = rng.range(lo, hi);
  return [Math.cos(a) * t, Math.sin(a) * t];
};

const column = (kind, x, z, size, height, { taper = 0.6, tilt = [0, 0], sides = 7, broken = false, wet = false, minUp = 0.6 } = {}) =>
  ({ kind, shape: 'column', x, z, size, height, yaw: 0, taper, tilt, sides, broken, wet, minUp });
const slab = (kind, x, z, size, depth, height, yaw, tilt) => ({ kind, shape: 'slab', x, z, size, depth, height, yaw, tilt, wet: false, minUp: 0.75 });

/** A hoodoo: `n` tiers from radius `r0` narrowing upward, `height` in all, under a cap stone wider than the tier below. */
function stack(rng, kind, x, z, r0, n, height) {
  const weights = Array.from({ length: n }, () => rng.range(0.7, 1.3));
  const capShare = rng.range(0.1, 0.15), sum = weights.reduce((s, w) => s + w, 0);
  const tiers = [];
  let r = r0;
  for (const w of weights) {
    tiers.push([r, (w / sum) * height * (1 - capShare)]);
    r *= rng.range(0.75, 0.9);
  }
  tiers.push([tiers.at(-1)[0] * 1.3, height * capShare]);
  return { kind, shape: 'stack', x, z, size: r0, height, yaw: rng.range(0, Math.PI * 2), tiers, wet: false, minUp: 0.8 };
}

/** A point `d` out from `at` at angle `a`. */
const out = (at, a, d) => ({ x: at.x + Math.cos(a) * d, z: at.z + Math.sin(a) * d });

/**
 * `n` satellites round `anchor`, each made by `make(spot, k)` at 1.6–3.2 anchor radii out (within FORMATION_REACH),
 * one to each of `n` slots spread round it; up to three tries a slot, and a slot no try fills stays empty. Fewer than
 * `lo` placed drops the formation (null).
 */
function ring(rng, anchor, n, lo, place, make) {
  const placed = [];
  const a0 = rng.range(0, Math.PI * 2);
  for (let k = 0; k < n; k++) {
    for (let t = 0; t < 3; t++) {
      const a = a0 + (k * Math.PI * 2) / n + rng.range(-0.4, 0.4);
      const spot = out(anchor, a, Math.min(FORMATION_REACH - 10, anchor.size * rng.range(1.6, 3.2) + 6));
      const p = place(make(spot, placed.length));
      if (p) { placed.push(p); break; }
    }
  }
  return placed.length >= lo ? placed : null;
}

/** A satellite's height: in [lo, hi] and under its anchor's, never under 30. */
const under = (rng, anchor, lo, hi) => Math.max(30, Math.min(rng.range(lo, hi), anchor.height - rng.range(2, 6)));

/**
 * The pieces of a `group` formation anchored at `at` ({ x, z }), drawn from `rng`: the anchor first, then its
 * satellites, each passed through `ground.place(piece)` (the piece with its `y` and spheres, or null where it cannot
 * stand). Empty when the anchor cannot stand or too few satellites can. `ground` also gives `terrain` and
 * `wetDepth` (the least water a wet piece stands in).
 */
export function buildFormation(group, at, rng, ground) {
  const { place } = ground;
  const anchorOf = (p) => place({ ...p, role: 'anchor' });
  const sat = (p) => (p ? place({ ...p, role: 'satellite' }) : null);
  const done = (anchor, sats) => (anchor && sats ? [anchor, ...sats] : []);
  switch (group) {
    case 'spire cluster': {
      const a = anchorOf(column('spire', at.x, at.z, rng.range(9, 14), rng.range(90, 140), { taper: 0.45, tilt: randomTilt(rng, 0, 0.06) }));
      if (!a) return [];
      return done(a, ring(rng, a, rng.int(2, 5), 2, sat, (s) =>
        column('broken spire', s.x, s.z, rng.range(4, 8), under(rng, a, 30, 65), { tilt: toward(s, a, rng.range(0.05, 0.15)), broken: true })));
    }
    case 'slab stack': case 'leaning slabs': {
      const kind = group === 'slab stack' ? 'slab' : 'sandstone slab';
      const size = rng.range(14, 20), [n, hi] = group === 'slab stack' ? [rng.int(2, 4), 4] : [rng.int(2, 3), 3];
      const a = anchorOf(slab(kind, at.x, at.z, size, size * 2 * rng.range(0.45, 0.6), rng.range(group === 'slab stack' ? 40 : 45, 70),
        rng.range(0, Math.PI), randomTilt(rng, group === 'slab stack' ? 0.1 : 0.15, group === 'slab stack' ? 0.25 : 0.3)));
      if (!a) return [];
      return done(a, ring(rng, a, Math.min(n, hi), 2, sat, (s) => {
        const w = rng.range(8, 13);
        return slab(kind, s.x, s.z, w, w * 2 * rng.range(0.45, 0.6), under(rng, a, 30, 45), rng.range(0, Math.PI), toward(s, a, rng.range(0.15, 0.3)));
      }));
    }
    case 'blade crown': {
      const a = anchorOf(column('blade', at.x, at.z, rng.range(6, 9), rng.range(80, 130), { taper: 0.25, tilt: randomTilt(rng, 0, 0.04) }));
      if (!a) return [];
      return done(a, ring(rng, a, rng.int(3, 5), 3, sat, (s) =>
        column('blade', s.x, s.z, rng.range(3.5, 6), under(rng, a, 35, 70), { taper: 0.2, tilt: toward(a, s, rng.range(0.15, 0.3)), broken: true })));
    }
    case 'pressure ridge': {
      const n = rng.int(3, 5), yaw = rng.range(0, Math.PI), dx = Math.cos(yaw), dz = Math.sin(yaw);
      const side = [-dz, dx]; // across the row
      const size = rng.range(12, 16);
      const a = anchorOf(slab('ice slab', at.x, at.z, size, size * 2 * rng.range(0.4, 0.55), rng.range(42, 50), yaw,
        [side[0] * rng.range(0.15, 0.3), side[1] * rng.range(0.15, 0.3)]));
      if (!a) return [];
      const sats = [];
      for (let k = 1; sats.length < n - 1 && k <= n + 1; k++) {
        const sign = k % 2 ? 1 : -1, step = Math.ceil(k / 2), w = rng.range(10, 14);
        const o = sign * step * (size + w) * 0.95, t = rng.range(0.15, 0.3) * (k % 2 ? -1 : 1);
        if (Math.abs(o) > FORMATION_REACH - 10) continue;
        const p = sat(slab('ice slab', at.x + dx * o, at.z + dz * o, w, w * 2 * rng.range(0.4, 0.55), under(rng, a, 30, 46), yaw + rng.range(-0.2, 0.2),
          [side[0] * t, side[1] * t]));
        if (p) sats.push(p);
      }
      return done(a, sats.length >= 2 ? sats : null);
    }
    case 'hoodoo group': {
      const a = anchorOf(stack(rng, 'hoodoo', at.x, at.z, rng.range(8, 12), rng.int(3, 5), rng.range(45, 80)));
      if (!a) return [];
      return done(a, ring(rng, a, rng.int(2, 4), 2, sat, (s) => stack(rng, 'hoodoo', s.x, s.z, rng.range(5, 8), rng.int(2, 4), under(rng, a, 30, 45))));
    }
    case 'great arch': {
      const span = rng.range(50, 80);
      const a = anchorOf({ kind: 'great arch', shape: 'arch', x: at.x, z: at.z, size: span / 2, height: rng.range(55, 95), yaw: rng.range(0, Math.PI), wet: false, minUp: 0.85 });
      if (!a) return [];
      const sats = [];
      const n = rng.int(0, 2);
      for (let k = 0, tries = 0; sats.length < n && tries < 6; tries++, k++) {
        const along = (k % 2 ? 1 : -1) * (a.size * (1 + 2 * ARCH_LEG) + rng.range(15, 30));
        const s = { x: at.x + Math.cos(a.yaw) * along, z: at.z + Math.sin(a.yaw) * along };
        const p = sat(stack(rng, 'hoodoo', s.x, s.z, rng.range(5, 7), rng.int(2, 3), under(rng, a, 30, 40)));
        if (p) sats.push(p);
      }
      return done(a, sats);
    }
    case 'basalt cluster': {
      const r0 = rng.range(5, 7), top = rng.range(60, 110);
      const a = anchorOf(column('basalt', at.x, at.z, r0, top, { taper: 1, sides: 6 }));
      if (!a) return [];
      const n = rng.int(6, 12) - 1, gap = 13, spots = [];
      for (let k = 0; k < 6; k++) spots.push([1, out(at, (k * Math.PI) / 3, gap)]);
      for (let k = 0; k < 12; k++) {
        const corner = Math.floor(k / 2), mid = k % 2; // the second ring of a hex grid: corners and edge midpoints
        const c = out(at, (corner * Math.PI) / 3, 2 * gap);
        spots.push([2, mid ? out(c, (corner * Math.PI) / 3 + (2 * Math.PI) / 3, gap) : c]);
      }
      const drop1 = rng.range(8, 15), drop2 = drop1 + rng.range(8, 15);
      const sats = [];
      for (const [ringN, s] of spots) {
        if (sats.length >= n) break;
        const h = Math.max(30, Math.min(top - (ringN === 1 ? drop1 : drop2) + rng.range(-4, 4), top - 2));
        const p = sat(column('basalt', s.x, s.z, rng.range(5, 7), h, { taper: 1, sides: 6 }));
        if (p) sats.push(p);
      }
      return done(a, sats.length >= 5 ? sats : null);
    }
    case 'cinder cones': {
      const a = anchorOf({ kind: 'cinder cone', shape: 'cone', x: at.x, z: at.z, size: rng.range(28, 40), height: rng.range(32, 48), yaw: rng.range(0, Math.PI * 2), wet: false, minUp: 0.75 });
      if (!a) return [];
      const sats = [];
      const n = rng.int(1, 3), a0 = rng.range(0, Math.PI * 2);
      for (let k = 0; k < n; k++) { // a slot each, up to three tries a slot
        for (let t = 0; t < 3; t++) {
          const r = rng.range(14, 22), s = out(at, a0 + (k * Math.PI * 2) / n + rng.range(-0.4, 0.4), Math.min(FORMATION_REACH - 10, a.size + r + rng.range(5, 20)));
          const p = sat({ kind: 'cinder cone', shape: 'cone', x: s.x, z: s.z, size: r, height: under(rng, a, 30, 36), yaw: rng.range(0, Math.PI * 2), wet: false, minUp: 0.75 });
          if (p) { sats.push(p); break; }
        }
      }
      return done(a, sats.length >= 1 ? sats : null);
    }
    case 'sea-stack line': {
      const n = rng.int(3, 6);
      const a = anchorOf(column('sea stack', at.x, at.z, rng.range(10, 16), rng.range(60, 100), { wet: true, tilt: randomTilt(rng, 0, 0.05) }));
      if (!a) return [];
      const t = ground.terrain, gx = t.heightAt(at.x + 10, at.z) - t.heightAt(at.x - 10, at.z), gz = t.heightAt(at.x, at.z + 10) - t.heightAt(at.x, at.z - 10);
      const g = Math.hypot(gx, gz) || 1, dx = -gz / g, dz = gx / g; // along the shore: across the depth's gradient
      const sats = [], reach = [0, 0]; // how far along the line each side has come, a stack or a spot none could take at a time
      for (let k = 1; sats.length < n - 1 && k <= 6; k++) {
        const side = k % 2, o = (side ? 1 : -1) * (reach[side] += rng.range(35, 40));
        if (Math.abs(o) > FORMATION_REACH) continue;
        const p = sat(column('sea stack', at.x + dx * o, at.z + dz * o, rng.range(10, 16), under(rng, a, 40, 90), { wet: true, tilt: randomTilt(rng, 0, 0.08) }));
        if (p) sats.push(p);
      }
      return done(a, sats.length >= 2 ? sats : null);
    }
    case 'coastal rocks': {
      const a = anchorOf(column('headland', at.x, at.z, rng.range(12, 18), rng.range(35, 60), { taper: 0.7, tilt: randomTilt(rng, 0, 0.05) }));
      if (!a) return [];
      return done(a, ring(rng, a, rng.int(2, 4), 2, sat, (s) =>
        column('rock stack', s.x, s.z, rng.range(7, 11), under(rng, a, 30, 40), { taper: 0.7, tilt: toward(s, a, rng.range(0.03, 0.1)) })));
    }
    case 'stalk grove': { // one towering stalk, swaying off true, and lower stalks leaning out from it as they grew
      const a = anchorOf(column('stalk', at.x, at.z, rng.range(8, 12), rng.range(120, 180), { taper: 0.3, sides: 9, tilt: randomTilt(rng, 0.03, 0.1), minUp: 0.7 }));
      if (!a) return [];
      return done(a, ring(rng, a, rng.int(3, 5), 2, sat, (s) =>
        column('stalk', s.x, s.z, rng.range(4, 7), under(rng, a, 45, 95), { taper: 0.3, sides: 9, tilt: toward(a, s, rng.range(0.1, 0.22)), minUp: 0.7 })));
    }
    case 'polyp bed': { // a tall open-mouthed polyp, and lower ones crowding round its foot
      const polyp = (x, z, size, height) => ({ kind: 'polyp', shape: 'cone', x, z, size, height, yaw: rng.range(0, Math.PI * 2), wet: false, minUp: 0.75 });
      const a = anchorOf(polyp(at.x, at.z, rng.range(16, 22), rng.range(60, 85)));
      if (!a) return [];
      return done(a, ring(rng, a, rng.int(2, 4), 2, sat, (s) => polyp(s.x, s.z, rng.range(9, 13), under(rng, a, 30, 50))));
    }
    default: throw new Error(`no formation ${group}`);
  }
}
