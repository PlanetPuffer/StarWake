// The Breaking Shore, the rogues' planet (docs/superpowers/specs/2026-12-29-rogue-sector-design.md, section 6), as plain data:
// a wide bay with the sea to +x, great ships aground in a row along it with their engines to the water, one of them lying
// along the beach, open from end to end; behind them the huts, winches, cranes and chimneys of those who cut them up. The
// ground, the solids and the drawing (render/shore/) all read this. Laid out by seed, and thrown away if it has a fault.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { createNoise3D } from '../core/noise.js';
import { HULLS, girth, middleOf, onHull, over } from './roguehull.js';
import { CRANE, pieceSpheres } from './roguesolids.js';
import { PAINTS, offLine, piece, turned } from './roguespace.js';

/** What of the bay you may fly in: its half, as every surface's (terrain.js SURFACE). */
const HALF = 2000;
/** Where the water's edge runs, about, in the middle of the bay; and how the ground falls into the sea and rises inland. */
const EDGE = -330, FALL = 0.05, RISE = 0.022;
/** What is kept open: round the place you come in over; between two hulls of the row; and either side of the way through the open one. */
export const START_OPEN = 190, HULLS_APART = 130, THROUGH = 24;
/** The row as it goes away from the open hull, to one side and the other: kinds in turn, no two alike side by side. */
const ROWS = [['half', 'whole', 'ribs', 'whole', 'half', 'ribs', 'whole', 'half'], ['whole', 'half', 'whole', 'ribs', 'half', 'whole', 'ribs', 'half'], ['whole', 'ribs', 'half', 'whole', 'half', 'whole', 'ribs', 'whole'], ['half', 'ribs', 'whole', 'half', 'whole', 'ribs', 'half', 'whole']];
/** How far along the shore the row is seen to go on, past where anyone can fly. */
const SEEN = [-3900, 3300];
const SUNK = 7; // a hull lies this deep in the sand
const TRIES = 40;
const BEFORE_YARD = 330; // an old wreck inland lies so far to a side of a yard
const YARD = Object.freeze({ radius: 100, before: 150, apart: 620, within: HALF - 420 }); // a yard's bare sand: its room, how far inland of the bow its middle is, how far from the next yard's, and how far along the bay at most
/** A yard's mounts stand so high over the hull's back, clear of what is solid of it. */
export const MOUNT = 10;
/** How waves come in along the row: so far inland of the water's edge over the hulls' backs, and so far out over the water; how high; and from how far along. */
const LANES = Object.freeze({ backs: -540, water: 290, over: 45, sea: 120, from: 1850, every: 150 });

const V = (a) => new Vector3(...a);

/** The solid parts of what stands about the shore, in the kit's units (UNIT world units each): spheres [x, y, z, radius] about its foot. What is not here is cloth, cord or a thin post, and nothing meets it. */
export const UNIT = 5;
const along = (n, at) => Array.from({ length: n }, (_, i) => at(n === 1 ? 0 : i / (n - 1)));
export const STANDING = Object.freeze({
  stack: [[0, 1.3, 1.3, 1.7], [0.2, 3.4, 1.4, 1.7], [0.5, 5.3, 1, 1.1]],
  fuselage: along(4, (t) => [-3.1 + 6.2 * t, 1.9, 1.75, 1.8]),
  tower: along(3, (t) => [0, 1.6 + 5 * t, 2, 1.8]),
  terrace: [...along(4, (t) => [-3.5 + 7 * t, 0.9, 1.4, 1.5]), [-2, 2.8, 1.1, 1.2]],
  forge: [[0, 2.3, 0.9, 1.3], [0, 2.3, 2.4, 1.9], [0, 2.3, 3.7, 2.2], [3.1, 0.8, 1.4, 1.2], [1.2, 5, 0.8, 0.6], [1.2, 6.8, 0.8, 0.6]],
  spire: along(5, (t) => [0.1, 1 + 7.8 * t, 1.3, 1.3]),
  chimney: along(10, (t) => [0, 0.8 + 14 * t, 0, 1.35 - 0.45 * t]),
  winch: [[0, 2.3, 0, 2.4], [-1.6, 2.3, 0, 1.9], [1.6, 2.3, 0, 1.9], [4.2, 1.1, 0, 1.6]],
  boat: along(3, (t) => [0, 0.6, -2.2 + 4.4 * t, 1.2]),
  cargo: [[0, 0.7, 0, 1.5], [2, 0.8, 0.2, 1.5], [1, 2.6, 0, 1.4], [0.6, 1, -1.8, 1.3], [0.6, 1, 1.8, 1.3]],
  pipes: along(4, (t) => [0, 0, -3.6 + 7.2 * t, 1.7]),
  plate: along(3, (t) => [-3 + 6 * t, 0, 0.3, 1.6]),
  girder: along(5, (t) => [-6 + 12 * t, 0.4, 0.2, 1.1]),
  tank: along(4, (t) => [0, 0, -2.8 + 5.6 * t, 1.5]),
  slipway: along(9, (t) => [0, 0.2, -12 + 24 * t, 1.4]),
});
/** What people live in; those that also fit on a ledge inside a hull. */
export const HOMES = Object.freeze(['stack', 'fuselage', 'tower', 'terrace', 'spire', 'forge']), ON_LEDGES = Object.freeze(['stack', 'fuselage', 'tower', 'terrace', 'spire']);
/** What is cut off lies in heaps, a kind to each. */
const HEAPS = ['plate', 'tank', 'cargo', 'girder', 'pipes'];
const WALLS = [0xe0e2de, 0x2f7fb0, 0xc0483a, 0xe8e6e0, 0x2f9a88, 0xa4b8c4, 0x2c5fa8, 0xcc7a86];
const BRICK = [0xa8483c, 0xd8d8d2, 0x8e9aa2], YELLOW = 0xe0b428;

/** The place `share` of the way up hull `name`'s wall at `z` along it, on side `s`: on its skin, about its keel, in world units at size 1. */
function wallAt(name, share, z, s) {
  let a = 0.25, off = 9;
  for (let t = 0.02; t < 0.5; t += 0.005) if (Math.abs(over(t) - share) < off) { off = Math.abs(over(t) - share); a = t; }
  const h = HULLS[name], [x, y, w] = onHull(h, a, z);
  return [s * x * h.unit, y * h.unit, w * h.unit];
}

/** The bay's line and the lie of its land, from `r`: `edge(z)` where the water begins, `land(x, z)` the ground's height, `level` patches laid on it later, `heaps` of slag. */
function layLand(r) {
  const noise = createNoise3D(r.fork('ground')), one = (x, z, scale, k) => noise(x / scale, k, z / scale); // about -1 to 1
  const bend = [r.range(2300, 2800), r.range(2300, 2800)], sway = r.range(0, 6.28), deep = r.range(40, 130);
  const edge = (z) => {
    const far = Math.max(0, z > 0 ? z - bend[0] : -z - bend[1]);
    return EDGE + 1500 * Math.min(1.6, far / 4200) ** 1.5 + deep * (Math.min(1, Math.abs(z) / 2400) ** 2 - 0.3) + 26 * Math.sin(z / 390 + sway);
  };
  const slag = [];
  const land = (x, z) => {
    const s = x - edge(z), inland = Math.max(0, -s - 1070);
    let h = (s > 0 ? -s * FALL : -s * RISE) + 3.2 * one(x, z, 170, 1.3) + 1 * one(x, z, 36, 5.1);
    if (inland > 0) {
      const up = Math.min(1, inland / 520), high = Math.min(1, Math.max(0, inland - 520) / 4200) ** 1.4;
      h += up * (62 * (1 + one(x, z, 290, 9.7)) + 12 * one(x, z, 85, 2.9));
      if (high > 0) h += high * (640 * (1 + one(x, z, 2300, 3.3)) + 170 * (1 + one(x, z, 800, 7.9)));
    }
    for (const [a, b, w, hot] of slag) {
      const d2 = ((x - a) ** 2 + (z - b) ** 2) / (w * w);
      if (d2 < 1) h += hot * 24 * (1 - d2) ** 1.3 * (0.8 + 0.2 * one(x, z, 20, 4.4));
    }
    return h;
  };
  return { edge, land, slag };
}

const lying = new Quaternion(), rolled = new Quaternion(), AFT = new Vector3(0, 0, 1);
/** Hull `name` with its keel's middle at (x, z), its bow turned `yaw` from inland, leaning `lean`. */
function aground(land, name, x, z, yaw, size, lean, tint) {
  const h = HULLS[name], turn = turned(Math.PI / 2 + yaw, 0, lean), foot = new Vector3(x, 0, z), half = 0.42 * h.long * h.unit * size;
  // It lies as the beach does, from its bow to its stern.
  const way = new Vector3(0, 0, 1).applyQuaternion(turn), slope = (land(x + way.x * half, z + way.z * half) - land(x - way.x * half, z - way.z * half)) / (2 * half);
  turn.premultiply(lying.setFromUnitVectors(way, AFT.copy(way).setY(Math.max(-0.03, Math.min(0.03, slope))).normalize()));
  AFT.set(0, 0, 1);
  foot.y = land(x, z) - SUNK;
  const [, my, mz] = middleOf(h), at = new Vector3(0, my, mz).multiplyScalar(h.unit * size).applyQuaternion(turn).add(foot);
  const inReach = Math.abs(at.x) < HALF + 500 && Math.abs(at.z) < HALF + 500;
  const laid = inReach ? piece(name, at, turn, size) : { name, reach: 0, pos: at.toArray(), turn: turn.toArray(), size, spheres: [] };
  return { ...laid, foot: foot.toArray(), yaw, tint };
}
/** A place on `hull`, [x, y, z] about its keel's middle in world units at size 1, in the world. */
const onto = (hull, p) => V(p).multiplyScalar(hull.size).applyQuaternion(lying.fromArray(hull.turn)).add(V(hull.foot));

/** The row: the open hull along the beach, and the others to both sides of it as far as the eye goes. */
function layRow(r, { edge, land }) {
  const paints = Object.values(PAINTS), out = [];
  let last = null;
  const tint = () => { let t; do t = r.pick(paints); while (t === last); return (last = t); };
  const lies = r.range(-1000, -420), size = 1, x = edge(lies) - 215;
  out.push(aground(land, 'nave', x, lies, -Math.PI / 2, size, 0, PAINTS.white));
  for (const [side, kinds] of [[1, r.pick(ROWS)], [-1, r.pick(ROWS)]]) {
    let z = lies + side * (HULLS.nave.long * HULLS.nave.unit * 0.5 + r.range(200, 260)), i = 0;
    last = PAINTS.white;
    while (z > SEEN[0] && z < SEEN[1]) {
      const name = kinds[i++ % kinds.length], s = r.range(0.84, 0.98), yaw = r.range(-0.1, 0.1);
      out.push(aground(land, name, edge(z) - r.range(275, 390), z, yaw, s, name === 'ribs' ? 0 : r.range(-0.05, 0.05), tint()));
      z += side * (210 * s + r.range(200, 265));
    }
  }
  return out;
}

/** Three older wrecks inland, behind the huts, none before a yard. */
function layInland(r, { edge, land }, row, yards) {
  const lies = row[0].foot[2], paints = Object.values(PAINTS);
  return [['whole', 540], ['ribs', -430], ['half', -1430]].map(([name, off]) => {
    let z = 0, tries = 0;
    do z = lies + off + r.range(-90, 90) * (1 + tries / 4); while (yards.some((y) => Math.abs(y.at[2] - z) < BEFORE_YARD) && ++tries < 20);
    return aground(land, name, edge(z) - r.range(1130, 1230), z, r.range(0.6, 1.2), r.range(0.78, 0.86), r.range(-0.04, 0.04), r.pick(paints));
  });
}

/** Where the solids of what is given stand, in cells CELL wide. */
const CELL = 25, CELLS = Math.ceil((2 * (HALF + 600)) / CELL);
function createPlot() {
  const tops = new Float32Array(CELLS * CELLS).fill(-Infinity), cell = (v) => Math.floor(v / CELL + CELLS / 2);
  const around = (x, z, radius, fn) => {
    const i0 = Math.max(0, cell(x - radius)), i1 = Math.min(CELLS - 1, cell(x + radius)), j0 = Math.max(0, cell(z - radius)), j1 = Math.min(CELLS - 1, cell(z + radius));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (fn(j * CELLS + i)) return true;
    return false;
  };
  return {
    stand(spheres) { for (const { pos: [x, y, z], radius } of spheres) around(x, z, radius, (c) => { tops[c] = Math.max(tops[c], y + radius); return false; }); },
    free: (x, z, radius) => !around(x, z, radius, (c) => tops[c] > -Infinity),
    /** How high what is solid stands at a place or in the cells round it, or -Infinity. */
    tops() {
      const wide = new Float32Array(tops.length).fill(-Infinity);
      for (let j = 1; j < CELLS - 1; j++) for (let i = 1; i < CELLS - 1; i++) for (const c of [-CELLS - 1, -CELLS, 1 - CELLS, -1, 0, 1, CELLS - 1, CELLS, CELLS + 1]) wide[j * CELLS + i] = Math.max(wide[j * CELLS + i], tops[j * CELLS + i + c]);
      return (x, z) => { const i = cell(x), j = cell(z); return i < 0 || j < 0 || i >= CELLS || j >= CELLS ? -Infinity : wide[j * CELLS + i]; };
    },
  };
}

/** What is solid of a `name` standing so. */
const solidOf = (name, at, turn, size) => (STANDING[name] ?? []).map(([a, b, c, radius]) => ({ pos: new Vector3(a, b, c).multiplyScalar(UNIT * size).applyQuaternion(turn).add(V(at)).toArray(), radius: radius * UNIT * size }));

/** Everything that stands about the hulls: `things` ([{ name, pos, turn, size, tint, spheres }]), `lines` (chains, [from, to, sag, size]) and `smokes` ([x, y, z, size]), from `r`. */
function layThings(r, { edge, land, slag }, hulls, { yards, plot }, through) {
  const things = [], lines = [], smokes = [];
  const inYard = (x, z, room) => yards.some((y) => Math.hypot(x - y.at[0], z - y.at[2]) < y.radius + room);
  const nearStart = (x, z, room) => Math.hypot(x, z) < START_OPEN + room, onSlag = (x, z, room) => slag.some((s) => Math.hypot(x - s[0], z - s[1]) < s[2] + room);
  /** One of `name` stands at (x, y, z), turned; solid as STANDING has it, or by `spheres`. */
  const stand = (name, [x, y, z], turn, size, tint, own = null) => {
    const solid = own ?? solidOf(name, [x, y, z], turn, size);
    const thing = { name, pos: [x, y, z], turn: turn.toArray(), size, tint, spheres: solid };
    things.push(thing);
    plot.stand(solid);
    return thing;
  };
  /** …inside a hull (`aboard`), unless it would stand in the way through the open one. */
  const aboard = (name, at, turn, size, tint) => {
    const spheres = solidOf(name, at, turn, size);
    if (spheres.every((s) => offLine(s.pos, ...through) - s.radius >= THROUGH + 20)) stand(name, at, turn, size, tint, spheres).aboard = true;
  };
  const facing = (yaw, pitch = 0, roll = 0) => turned(yaw, pitch, roll);
  /** On the ground at (x, z), where there is room for it on dry sand. */
  const onGround = (name, x, z, yaw, size, sunk = 1, tint = r.pick(WALLS)) => {
    const room = 7 + size * UNIT * Math.max(...STANDING[name].map(([a, , c, radius]) => Math.hypot(a, c) + radius));
    if (Math.abs(x) > HALF + 400 || Math.abs(z) > HALF + 550 || inYard(x, z, room) || onSlag(x, z, room * 0.5) || !plot.free(x, z, room) || land(x, z) < 1.5) return false;
    stand(name, [x, land(x, z) - sunk, z], facing(yaw), size, tint);
    return true;
  };
  const cloth = (x, z, k = 1) => { if (plot.free(x, z, 14) && !inYard(x, z, 24) && !onSlag(x, z, 10) && land(x, z) > 1.5) stand(r.pick(['washing', 'canopy', 'canopy']), [x, land(x, z), z], facing(r.range(0, 6.2)), k * r.range(0.9, 1.4), 0xffffff); };

  for (let i = 0; i < 26 && slag.length < 8; i++) { // slag, some of it still hot: first, for it is ground
    const z = r.range(-HALF, HALF), x = edge(z) - r.range(480, 900), w = r.range(50, 82);
    if (plot.free(x, z, w) && !inYard(x, z, w) && !slag.some((s) => Math.hypot(s[0] - x, s[1] - z) < s[2] + w)) slag.push([x, z, w, r.range(0.8, 1)]);
  }
  // Winches inland of the bows, a chain to each; cranes over what is being cut; chimneys behind; slipways between the hulls.
  const row = hulls.filter((h) => !h.inland), nave = row[0];
  for (const h of row.slice(1)) {
    if (Math.abs(h.foot[2]) > HALF + 300) continue;
    const bow = onto(h, [0, 60, -0.45 * 880 * (h.name === 'ribs' ? 0.9 : 1)]), x = bow.x - r.range(170, 210), z = bow.z + r.range(-45, 45);
    if (!onGround('winch', x, z, Math.PI / 2, 1.5, 1, 0xd8aa28)) continue;
    lines.push([bow.toArray(), [x + 6, land(x, z) + 22, z], 16, 1.5]);
  }
  const cranes = [];
  /** A crane standing at (x, z), its jib toward `yaw`, `load` on its hook. */
  const crane = (x, z, yaw, size, load, tint) => {
    if (!plot.free(x, z, 14) || inYard(x, z, 10) || onSlag(x, z, 10) || land(x, z) < 0.5) return;
    const turn = facing(yaw), foot = new Vector3(x, land(x, z) - 3, z), spheres = pieceSpheres('crane').map(([a, b, c, radius]) => ({ pos: new Vector3(a, b, c).multiplyScalar(size).applyQuaternion(turn).add(foot).toArray(), radius: radius * size }));
    const tip = V(CRANE.tip).multiplyScalar(size).applyQuaternion(turn).add(foot), hang = Math.min(110, tip.y - land(tip.x, tip.z) - 70);
    const hung = { pos: [tip.x, tip.y - hang - 26, tip.z], turn: facing(yaw, 1.5) };
    hung.spheres = load === 'engines' ? pieceSpheres(load).map(([a, b, c, radius]) => ({ pos: new Vector3(a, b, c).multiplyScalar(1.5).applyQuaternion(hung.turn).add(V(hung.pos)).toArray(), radius: radius * 1.5 })) : solidOf(load, hung.pos, hung.turn, 1.5);
    const all = [...spheres, ...hung.spheres], by = hulls.filter((h) => Math.hypot(h.pos[0] - x, h.pos[2] - z) < h.reach + 400);
    by.push(...things.filter((t) => t.name === 'crane'));
    if (all.some(({ pos, radius }) => inYard(pos[0], pos[2], radius))) return;
    if (all.some(({ pos: [a, b, c], radius }) => by.some((h) => h.spheres.some((o) => (a - o.pos[0]) ** 2 + (b - o.pos[1]) ** 2 + (c - o.pos[2]) ** 2 < (radius + o.radius + 4) ** 2)))) return;
    stand('crane', foot.toArray(), turn, size, YELLOW, spheres);
    lines.push([tip.toArray(), [tip.x, tip.y - hang, tip.z], 0, 1]);
    stand('hook', [tip.x, tip.y - hang - 12, tip.z], turn, 2.4, YELLOW, []);
    if (load) stand(load, hung.pos, hung.turn, 1.5, r.pick(WALLS), hung.spheres);
    cranes.push(tip.toArray());
  };
  const out = (h, side, z, off) => onto(h, [side * (105 + off), 0, z * 880]);
  for (const h of row.filter((o) => (o.name === 'half' || o.name === 'nave') && Math.abs(o.foot[2]) < HALF)) {
    for (const side of [1, -1]) for (const z of h === nave ? [r.range(-0.36, -0.2), r.range(0.24, 0.38)] : [r.range(-0.42, -0.2)]) {
      if (cranes.length > 8 || !r.chance(h === nave ? 0.9 : 0.85)) continue;
      const p = out(h, side, z, r.range(70, 100)), mid = onto(h, [0, 0, (z + r.range(-0.1, 0.1)) * 880]);
      crane(p.x, p.z, Math.atan2(-(mid.x - p.x), -(mid.z - p.z)) + r.range(-0.3, 0.3), r.range(1.75, 2), r.chance(0.75) ? r.pick(['plate', 'girder', 'engines']) : null);
    }
  }
  for (let i = 0; i < 16; i++) {
    const z = r.range(-HALF, HALF), x = edge(z) - r.range(790, 1010), size = r.range(1.6, 2.5);
    for (const [dx, dz] of [[0, 0], [r.range(-60, -40), r.range(50, 75)]]) if (onGround('chimney', x + dx, z + dz, r.range(0, 6), size, 4, r.pick(BRICK))) smokes.push([x + dx, land(x + dx, z + dz) + 78 * size, z + dz, size]);
  }
  for (let i = 1; i < row.length; i++) {
    const h = row[i], z = h.foot[2] + (h.foot[2] > nave.foot[2] ? 1 : -1) * r.range(195, 225) * h.size, x = edge(z) + 25;
    if (Math.abs(z) > HALF || !r.chance(0.55) || !plot.free(x, z, 40)) continue;
    stand('slipway', [x, (land(x - 75, z) + land(x + 75, z)) / 2 + 1, z], facing(Math.PI / 2 + r.range(-0.06, 0.06), Math.atan2(land(x - 75, z) - land(x + 75, z), 150)), 1.5, 0xffffff);
  }

  // On the ledges of the hulls that lie open, their backs to its walls, and along the foot of every one.
  for (const h of row) {
    if (Math.abs(h.foot[2]) > HALF + 600) continue;
    const turn = new Quaternion(...h.turn), side_ = (s, a) => turn.clone().multiply(facing(-s * Math.PI / 2 + a));
    if (h === nave || h.name === 'half') for (const [share, odds] of h === nave ? [[0.05, 0.74], [0.3, 0.9], [0.52, 0.6]] : [[0.2, 0.55], [0.44, 0.6], [0.66, 0.35]]) for (const s of [1, -1]) for (let z = -0.36; z < 0.38; z += 0.054) {
      if (!r.chance(odds) || (h === nave && s > 0 && Math.abs(z + 0.13) < 0.15)) continue;
      const [x, y, w] = wallAt(h.name, share, z + r.range(-0.008, 0.008), s), low = share < 0.1, p = onto(h, [x - s * (low ? 5 : 7), low ? 11 : y + 2, w]);
      aboard(r.pick(low ? HOMES : ON_LEDGES), p.toArray(), side_(s, r.range(-0.12, 0.12)), h.size * r.range(0.86, low ? 1.05 : 1), r.pick(WALLS));
    }
    if (h === nave) {
      for (let z = -0.33; z < 0.37; z += 0.066) if (Math.abs(z + 0.13) > 0.12) stand('bunting', onto(h, [0, r.range(138, 166), z * 880]).toArray(), turn.clone().multiply(facing(r.range(-0.25, 0.25), 0, r.range(-0.08, 0.08))), 2.4, 0xffffff);
      for (const s of [1, -1]) for (const share of [0.3, 0.52]) for (let z = -0.34; z < 0.36; z += 0.075) {
        if ((s > 0 && Math.abs(z + 0.13) < 0.15) || !r.chance(0.7)) continue;
        const [x, y, w] = wallAt('nave', share, z + 0.03, s);
        stand('washing', onto(h, [x - s * 34, y + 3, w]).toArray(), side_(s, r.range(-0.15, 0.15)), r.range(0.8, 1.1), 0xffffff);
      }
    }
    for (const s of [1, -1]) for (let z = -0.44; z < 0.12; z += 0.06) {
      if (!r.chance(h === nave ? 0.6 : 0.5)) continue;
      const p = onto(h, [s * (105 + r.range(20, 32)), 0, z * 880]), size = r.range(0.85, 1.3);
      if (!onGround(r.pick(HOMES), p.x, p.z, Math.PI / 2 + h.yaw + s * Math.PI / 2 + r.range(-0.25, 0.25), size)) continue;
      const q = onto(h, [s * (105 + r.range(74, 98)), 0, (z + 0.02) * 880]);
      if (r.chance(0.75)) cloth(q.x, q.z);
    }
  }
  // Behind them huts in huddles, and heaps of what was cut off, a kind to each.
  const huddles = Array.from({ length: 13 }, (_, i) => { const z = -1900 + 3800 * ((i + r.range(0.1, 0.9)) / 13); return [edge(z) - (i % 3 === 2 ? r.range(1000, 1090) : r.range(690, 800)), z, i % 3 === 2 ? 12 : 19]; });
  for (const [cx, cz, n] of huddles) for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r.range(-0.3, 0.3), d = 30 * Math.sqrt(i + 0.6), x = cx + Math.cos(a) * d * 1.25, z = cz + Math.sin(a) * d * 0.8;
    onGround(r.pick(HOMES), x, z, r.pick([0, 1.57, 3.14, 4.71]) + r.range(-0.3, 0.3), r.range(0.85, 1.35));
    for (const s of [1, -1]) cloth(x + s * r.range(24, 40), z + r.range(-26, 26));
  }
  // Markets on the open sand: sheets stretched side by side, with washing between.
  for (let i = 0; i < 12; i++) {
    const cz = -1800 + 3600 * ((i + r.range(0.1, 0.9)) / 12), cx = edge(cz) - r.range(130, 640), yaw = r.range(0, 3.1);
    for (let k = 0; k < 9; k++) {
      const a = 46 * ((k % 3) - 1) + r.range(-5, 5), b = 40 * (Math.floor(k / 3) - 1) + r.range(-5, 5), x = cx + Math.cos(yaw) * a + Math.sin(yaw) * b, z = cz - Math.sin(yaw) * a + Math.cos(yaw) * b;
      if (r.chance(0.8) && plot.free(x, z, 16) && !inYard(x, z, 24) && !onSlag(x, z, 10) && land(x, z) > 1.5) stand(r.pick(['canopy', 'canopy', 'canopy', 'washing']), [x, land(x, z), z], facing(yaw + r.range(-0.12, 0.12)), r.range(0.85, 1.2), 0xffffff);
    }
  }
  let heap = r.int(0, HEAPS.length - 1);
  for (let i = 1; i < row.length; i++) {
    const h = row[i], cz = h.foot[2] + (h.foot[2] > nave.foot[2] ? 1 : -1) * r.range(190, 230) * h.size, cx = edge(cz) - r.range(70, 330), kind = HEAPS[heap++ % HEAPS.length];
    if (Math.abs(cz) > HALF || !r.chance(0.8)) continue;
    for (let k = 0; k < 10; k++) {
      const a = k * 2.4, d = 17 * Math.sqrt(k), x = cx + Math.cos(a) * d * 1.3, z = cz + Math.sin(a) * d, what = k % 4 === 3 ? r.pick(['plate', 'girder']) : kind;
      if (inYard(x, z, 20) || !plot.free(x, z, k ? 1 : 30) && k === 0 || hullNear(row, x, z)) break;
      stand(what, [x, land(x, z) + r.range(1, 5), z], facing(r.range(0, 6.2), what === 'plate' ? 1.57 + r.range(-0.3, 0.3) : r.range(-0.12, 0.12), what === 'plate' ? 0 : r.range(-0.2, 0.2)), r.range(1, 1.5), r.pick(WALLS)).heap = true;
    }
  }
  // Boats drawn up on the sand and out on the water, and lamps on posts.
  for (let i = 0; i < 64; i++) {
    const z = r.range(-HALF - 300, HALF + 300), afloat = r.chance(0.62), x = edge(z) + (afloat ? r.range(90, 560) : r.range(-46, 12)), size = r.range(1, 1.9);
    if (nearStart(x, z, 4 * UNIT * size) || !plot.free(x, z, 34)) continue;
    if (afloat && land(x, z) > -3) continue;
    stand('boat', [x, afloat ? -1 : Math.max(0.4, land(x, z) + 1), z], facing(afloat ? r.range(0, 6.2) : Math.PI / 2 + r.range(-0.4, 0.4), 0, afloat ? 0 : 0.16), size, r.pick(Object.values(PAINTS)));
  }
  for (let z = -HALF; z < HALF; z += 128) for (const x of [edge(z) - r.range(380, 450), edge(z) - r.range(60, 130)]) if (plot.free(x, z, 12) && land(x, z) > 0.5 && !inYard(x, z, 0) && !onSlag(x, z, 0)) stand('lamp', [x, land(x, z), z], facing(r.range(0, 6)), 1, 0xffffff);
  return { things, lines, smokes };
}
/** Whether (x, z) lies under or hard by a hull of `row`. */
const hullNear = (row, x, z) => row.some((h) => { const p = new Vector3(x - h.foot[0], 0, z - h.foot[2]).applyQuaternion(new Quaternion(...h.turn).invert()); return Math.abs(p.x) < 125 * h.size && Math.abs(p.z) < 470 * h.size; });

/** Along whole hull `h`, where on its back a gun can stand clear of its towers: amidships, then over its reactor, by the stern, and at the bow. */
const SEATS = [-0.055, -0.25, 0.38, -0.31];
/** From the seat at `z` along whole hull `h` over her shoulder on side `s`, on her skin, and free down her side from where that is steep. */
const hangOf = (h, z, s) => {
  const skin = Array.from({ length: 13 }, (_, i) => (1.28 * i) / 12).map((a) => onto(h, onHull(HULLS.whole, s * a, z).map((v, k) => v * HULLS.whole.unit * (k === 2 ? 1 : 1.022))).toArray()), [x, y, w] = skin.at(-1);
  return [...skin, [x, y - 16, w]];
};
/**
 * Places on the back of whole hull `h` where a gun can stand on a mount, `{ pos, up, turn, hang }`: `pos` on its skin, `turn` the hull's own
 * way, `hang` how the chain lies that a gun shot off its mount hangs by: over her shoulder, on her skin, and down at the end.
 */
const backOf = (h) => SEATS.map((z, i) => ({ pos: onto(h, onHull(HULLS.whole, 0, z).map((v) => v * HULLS.whole.unit)).toArray(), up: new Vector3(0, 1, 0).applyQuaternion(new Quaternion(...h.turn)).toArray(), turn: h.turn, hang: hangOf(h, z, i % 2 ? -1 : 1) }));
/**
 * The yards: up to three whole hulls of the row, well apart, each with places for guns along its back (`seats`), the reactor that feeds
 * them on level sand kept bare inland of its bow (`at`, `radius`, `bow` where its cable goes up), and the `navy` the guns were taken from.
 */
function layYards(r, row, { land }) {
  const out = [], first = r.int(0, 1);
  for (const h of row.filter((o) => o.name === 'whole' && Math.abs(o.foot[2]) < YARD.within).sort((a, b) => Math.abs(a.foot[2]) - Math.abs(b.foot[2]))) {
    if (out.length === 3 || out.some((y) => Math.abs(y.at[2] - h.foot[2]) < YARD.apart)) continue;
    const bow = onto(h, [0, 88, -438]), x = bow.x - YARD.before, z = bow.z;
    out.push({ hull: row.indexOf(h), at: [x, land(x, z), z], radius: YARD.radius, seats: backOf(h), bow: bow.toArray(), navy: ['compact', 'hegemony'][(first + out.length) % 2] });
  }
  return out;
}
/** What the rogues built at the `yards`, among `things` and `lines`: a mount under each gun, and the cable from the reactor to the nearest of them and on to the others. */
function layMounts(yards, { things, lines }) {
  for (const { seats, at, bow } of yards) {
    for (const { pos, turn } of seats) things.push({ name: 'gunmount', pos, turn, size: 1, tint: YELLOW, spheres: [] });
    const along = [...seats].sort((a, b) => a.pos[0] - b.pos[0]).map(({ pos: [x, y, z] }) => [x, y + 5, z]);
    [[at[0], at[1] + 16, at[2]], bow, ...along].forEach((to, i, all) => { if (i) lines.push([all[i - 1], to, i === 1 ? 18 : 2, 1, 'cable']); });
  }
}
/**
 * The ways waves come in by, `{ from, way }`, `way` points one after another: along the row from its two ends, over the hulls' backs (as high as
 * what stands there, by `top(x, z)`, asks) and over the water, and from inside the open hull out at either mouth.
 */
function layComes(row, { edge, land }, top) {
  const out = [], nave = row[0], n = Math.ceil((2 * LANES.from) / LANES.every);
  for (const s of [1, -1]) {
    const from = s > 0 ? 'north' : 'south', line = (off, up) => Array.from({ length: n + 1 }, (_, i) => { const z = s * (LANES.from - (2 * LANES.from * i) / n), x = edge(z) + off; return [x, up(x, z), z]; });
    const high = (x, z) => { let most = land(x, z); for (let d = -LANES.every; d <= LANES.every; d += CELL) for (const e of [-CELL, 0, CELL]) most = Math.max(most, top(x + e, z + d)); return most + LANES.over; };
    out.push({ from, way: line(LANES.backs, high) }, { from, way: line(LANES.water, () => LANES.sea) });
    out.push({ from: 'hull', way: [0, 0.3, 0.49].map((z) => onto(nave, [0, 92, s * z * 880]).toArray()) });
  }
  return out;
}

const PROUD = 9; // a wall's spheres stand this far out of its plates
/** The outline of `hull` from above, its solids and all: points down both its sides. */
function outlineOf(hull) {
  const h = HULLS[hull.name], out = [];
  for (let i = 0; i <= 44; i++) for (const s of [1, -1]) {
    const z = h.from + ((h.to - h.from) * i) / 44, p = onto(hull, [s * ((h.wide / 2) * girth(z)[0] * h.unit + PROUD), 110, z * h.long * h.unit]);
    out.push([p.x, p.z]);
  }
  return out;
}
/** How much room there is between two hulls, about: from above, for they stand side by side. */
function gapOf(a, b) {
  if (Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]) > a.reach + b.reach + HULLS_APART) return Infinity;
  let least = Infinity;
  const other = outlineOf(b);
  for (const [x, z] of outlineOf(a)) for (const [u, w] of other) least = Math.min(least, Math.hypot(x - u, z - w));
  return least;
}
/** What is wrong with a layout: nothing, if it may be flown. */
export function shoreFaults({ hulls, yards }) {
  const out = [], row = hulls.filter((h) => !h.inland && h.spheres.length).sort((a, b) => a.foot[2] - b.foot[2]);
  for (let i = 1; i < row.length; i++) if (gapOf(row[i - 1], row[i]) < HULLS_APART) out.push(`two hulls lie too close at ${Math.round(row[i].foot[2])}`);
  for (const h of hulls) if (h.spheres.some(({ pos: [x, , z], radius }) => Math.hypot(x, z) - radius < START_OPEN)) out.push('a hull lies where you come in');
  for (const h of hulls.filter((o) => o.inland)) for (const o of row) if (h.spheres.length && gapOf(h, o) < 60) out.push('an old wreck lies in the row');
  if (yards.length < 2) out.push('fewer than two yards');
  for (const h of hulls.filter((o) => o.inland)) for (const y of yards) if (h.spheres.some(({ pos: [x, , z], radius }) => Math.hypot(x - y.at[0], z - y.at[2]) - radius < y.radius)) out.push('an old wreck lies in a yard');
  return out;
}

/**
 * The shore of `seed`: `land(x, z)` its ground's height and `edge(z)` where the water begins; `hulls`, the row (the first the open
 * one, `through` the way through it, its two ends) and the old wrecks behind (`inland`), each a piece as the space's are (roguespace.js
 * `piece`) with its `tint`; `things`, `lines`, `smokes` and `slag` what else stands there (see layThings); `yards` and `comes`, for the
 * fights (sim/yards.js, sim/shorewaves.js): where the reactors and the guns stand, and by what ways waves come.
 */
export function planShore(seed) {
  const r = createRng(seed).fork('shore');
  for (let n = 0; n < TRIES; n++) {
    const t = r.fork(`try ${n}`), ground = layLand(t), row = layRow(t.fork('row'), ground), yards = layYards(t.fork('yards'), row, ground), old = layInland(t.fork('inland'), ground, row, yards).map((h) => ({ ...h, inland: true }));
    const hulls = [...row, ...old];
    const plot = createPlot();
    for (const h of hulls) plot.stand(h.spheres);
    if (shoreFaults({ hulls, yards }).length) continue;
    const nave = row[0], through = [-0.52, 0.5].map((z) => onto(nave, [0, 92, z * 880]).toArray());
    const stood = layThings(t.fork('things'), ground, hulls, { yards, plot }, through);
    layMounts(yards, stood);
    return {
      seed, hulls, ...stood, ...ground, yards, comes: layComes(row, ground, plot.tops()), tries: n + 1, through,
    };
  }
  throw new Error(`no shore for seed ${seed}`);
}
