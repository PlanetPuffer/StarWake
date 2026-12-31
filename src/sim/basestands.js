// What stands at your base in a fight beside its guns: the tower on its terraces, the buildings, the wall and the houses the
// town grows by. Each is a hull of plain solids that follow what is drawn (render/base/build.js; tests/basestands.test.js
// holds them to it): ships are pushed out of it, shots stop on it and pilots steer round it, as they do at a capital's
// (the world's solidHulls), and an enemy's shot hurts it. What breaks is solid no more: that is the gap they come in by.
// The houses are never a target and never break (the home-planet design's §2).
import { Quaternion, Vector3 } from 'three';
import { postKey } from './base.js';
import { CROWN } from './baseground.js';
import { GARAGE, GARAGE_GATE, HALL, LANDING, RAMP, hallEnd, liftAt, rampAt } from '../gen/garageplan.js';
import { DECK, LEAN, PORT_YAW, onPier, padAt, padWide, portAt, portPlan, rim, standAt } from '../gen/baseport.js';
import { BASTION, FILL, GATE_WAY, LEVEL, LOTS, OUTPOSTS, POST_FLOOR, POST_GUNS, POST_PADS, POST_WALL, SECTIONS, WALL, bridgeOver, grownBy, onPost, sideOf, wallHigh } from '../gen/baseplan.js';

/** The hull of the tower, a building and a section of wall, by level, before the sector's growth. */
export const STAND_HULL = Object.freeze({ tower: [3000, 4000, 5000], building: [400, 600, 900], wall: [600, 1000, 1600], port: [400, 500, 600, 750, 900] });

const UP = new Vector3(0, 1, 0), ROUND = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2); // a cylinder's own axis is z: this stands it up
const FOOT = -8; // how far under the plateau's level each reaches, so that none hangs over a dip
/** The town's terraces: how far out each reaches and how high its houses stand over the plateau. */
const TERRACES = [[138, 17], [112, 31], [86, 39], [76, 47], [47, 58]];
/** The spire on them, that splits round its heart: how far out, from and to what height. */
const SPIRE = [[33, 58, 72], [25, 72, 84], [18, 84, 132], [23, 132, 170], [16, 170, 194], [10, 194, 238]];
/** How far over the tower's foot its spire begins and ends. */
export const SPIRE_SPAN = Object.freeze([SPIRE[0][1], SPIRE.at(-1)[2]]);
/** Each building's body at levels I, II and III: boxes, `[half across, half along its front, height, and its middle's way off the lot's across and along]`. */
const BODIES = Object.freeze({
  gunnery: [[[24, 19, 12]], [[24, 19, 17]], [[24, 19, 18]]],
  radar: [[[20, 19, 6], [10, 9, 29, 0, -3]], [[20, 19, 6], [12, 11, 37]], [[19, 17, 18], [18, 12, 47]]],
  homes: [[[21, 17, 7], [17, 11, 17, 1, 1]], [[21, 18, 7], [18, 16, 24, 0, 1], [14, 9, 30, -3, -3]], [[23, 18, 24], [18, 13, 41, 0, -4]]],
  power: [[[19, 17, 12], [10, 10, 29]], [[19, 17, 11], [16, 15, 36]], [[18, 18, 47]]],
  hangar: [[[26, 21, 7], [19, 12, 23, 4, -6]], [[27, 21, 7], [25, 12, 19, 0, -6]], [[28, 22, 9], [24, 17, 27, -2, -7]]],
  workshop: [[[23, 20, 6], [14, 17, 17, 0, -1]], [[23, 20, 6], [19, 17, 18, 0, -2]], [[23, 19, 24]]],
  beacon: [[[18, 18, 6], [10, 10, 17, 0, -1], [4, 4, 35]], [[18, 18, 6], [10, 10, 17, 0, -1], [5, 5, 47]], [[18, 18, 6], [9, 9, 23, 0, -1], [6, 6, 60]]],
  medical: [[[24, 19, 11]], [[23, 18, 12], [11, 8, 17, -9, -3]], [[24, 19, 12], [13, 8, 17, -7, -3]]],
  builders: [[[23, 19, 12], [10, 9, 33, 2, -2]], [[23, 19, 16], [12, 11, 42, 3, -2]], [[24, 19, 18], [16, 12, 60, 2, 0]]],
});
/** The Garage's, as BODIES: its hall and roof, its watch tower, its ramp in steps and the landing at its head from level II, and the lift with the foot of its gantry on either side. */
const GARAGE_BODIES = [1, 2, 3].map((level) => {
  const x1 = hallEnd(level), lift = liftAt(level), long = RAMP.foot - RAMP.top, high = [22, 38, 38][level - 1], steps = level > 1 ? [0, 1, 2, 3] : [];
  return [
    [(x1 - HALL.x) / 2 + HALL.side + 1, (HALL.front - HALL.back) / 2 + 1, high, (x1 + HALL.x) / 2, (HALL.front + HALL.back) / 2], [6, 6, [26, 42, 46][level - 1], HALL.x + 2.5, HALL.back - 3],
    ...steps.map((k) => { const z = RAMP.foot - (long * (k + 0.5)) / 4; return [RAMP.half + 1, long / 8, rampAt(z - long / 8) + 1.5, RAMP.x, z]; }), ...(level > 1 ? [[LANDING.r * 0.86, LANDING.r * 0.86, 20, LANDING.x, LANDING.z]] : []),
    [11.4, 11.4, 6, lift.x, lift.z], ...[-1, 1].map((e) => [2.6, 3, 17, lift.x + e * (lift.r + 1.2), lift.z - 7]), [9, 2.6, 24, lift.x, lift.z - 5.4],
  ];
});
/** What the town grows by, as BODIES. */
const GROWN = Object.freeze({ houses: [16, 13, 13], greenhouse: [12, 14, 6], market: [16, 10, 7], garden: [15, 15, 4] });
const WALL_HALF = 10, WALL_BANK = 12, WALL_THIN = 8, WALL_TOP = 18, HEAD = 17; // the wall's half width up to its bank and over it, by the heights of its drawing; a bastion's radius

const mix = (a, b, t) => a + (b - a) * t;
/** A box standing on the plateau, `h` high, about its hull's own middle (mx, mz). */
const box = (x, z, hx, hz, h, yaw, mx, mz) => ({ type: 'box', center: [x - mx, (h + FOOT) / 2, z - mz], half: [hx, (h - FOOT) / 2, hz], turn: new Quaternion().setFromAxisAngle(UP, yaw) });
const drum = (x, z, r, from, to, mx, mz) => ({ type: 'cylinder', center: [x - mx, (from + to) / 2, z - mz], radius: r, half: (to - from) / 2, turn: ROUND });
/** The boxes of `bodies` on a stand at (x, z) turned `yaw`, one with a sixth number turned by that too. */
const bodyOf = (bodies, { x, z, yaw }) => bodies.map(([hx, hz, h, cx = 0, cz = 0, turn = 0]) => {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return box(x + cx * c + cz * s, z - cx * s + cz * c, hx, hz, h, yaw + turn, x, z);
});

/** What spans a gate that stands open: the bridge over the way through, from 15 up (render/base/parts.js). */
function overGate(x, z, level, yaw, mx, mz) {
  const top = wallHigh(level, 22.8) + bridgeOver(level), low = wallHigh(level, 15) + bridgeOver(level);
  return { type: 'box', center: [x - mx, (top + low) / 2, z - mz], half: [GATE_WAY + 1, (top - low) / 2, 6.5], turn: new Quaternion().setFromAxisAngle(UP, yaw) };
}

/** The solids of wall section `s` at `level`, about (mx, mz): its sides, and the head at the corner each starts from; and the raised bridge of the gate your vehicles go out by (`drives`), which stands `open` or shut. */
function wallSolids(s, level, mx, mz, drives, open = false) {
  return s.sides.flatMap((i) => {
    const [[ax, az], [bx, bz]] = sideOf(i), long = Math.hypot(bx - ax, bz - az) / 2, yaw = Math.atan2(az - bz, bx - ax), x = (ax + bx) / 2, z = (az + bz) / 2;
    const sides = open && i === GARAGE_GATE.side ? [-1, 1].map((k) => { const half = (long - GATE_WAY) / 2, by = k * (GATE_WAY + half); return [x + Math.cos(yaw) * by, z - Math.sin(yaw) * by, half]; }) : [[x, z, long]];
    return [
      ...sides.flatMap(([cx, cz, half]) => [box(cx, cz, half, WALL_HALF, wallHigh(level, WALL_BANK), yaw, mx, mz), box(cx, cz, half, WALL_THIN, wallHigh(level, WALL_TOP), yaw, mx, mz)]),
      ...(open && i === GARAGE_GATE.side ? [overGate(x, z, level, yaw, mx, mz)] : []),
      drum(ax, az, HEAD, FOOT, wallHigh(level, BASTION), mx, mz),
      ...(drives && !open && i === GARAGE_GATE.side && bridgeOver(level) ? [box(x, z, GATE_WAY + 1, 6.5, wallHigh(level, 22.8) + bridgeOver(level), yaw, mx, mz)] : []),
    ];
  });
}

/** The port's solids as `plan` (gen/baseport.js) has it, about its own point `mid`: rock and roof round each bay's hollow, halls, tower and piers. Its rails, cranes and struts are flown through. */
function portSolids(plan, mid) {
  const { Z, x0, x1, bays, halls, stacks, tower, piers } = plan, [mx, , mz] = portAt(mid), out = [], quay = Z - 27;
  const turned = (a, b, c, half, yaw = 0) => { const [x, y, z] = portAt([a, b, c]); out.push({ type: 'box', center: [x - mx, y - LEVEL, z - mz], half, turn: new Quaternion().setFromAxisAngle(UP, PORT_YAW + yaw) }); };
  const block = (a, b, y0, y1, z0, z1) => turned((a + b) / 2, (y0 + y1) / 2, (z0 + z1) / 2, [(b - a) / 2, (y1 - y0) / 2, (z1 - z0) / 2]);
  const round = ([a, b, c], r, from, to) => { const [x, y, z] = portAt([a, b, c]); out.push(drum(x, z, r, y - LEVEL + from, y - LEVEL + to, mx, mz)); };
  for (const b of bays) {
    const great = b.kind === 'bulker', post = great ? 5 : 3.2, top = b.y1 - (great ? 8 : 4.5), floor = b.y0 + 2.4, low = b.Z + (b.y1 - floor) * LEAN, back = b.Z - b.deep, edge = (b.Z + low) / 2 + 1.4;
    block(b.x0, b.x1, b.y0, b.y1, back - 16, back);
    block(b.x0, b.x1, top - (top - floor) * 0.12, b.y1 + (b.low ? 0 : 2.4), b.low ? back : rim((b.x0 + b.x1) / 2) - 8, b.Z + 1.4);
    block(b.x0, b.x0 + post, b.y0, b.y1, back, edge); block(b.x1 - post, b.x1, b.y0, b.y1, back, edge);
    block(b.x0 + post, b.x1 - post, floor - 5 - b.lip * 0.2, floor, back, low + b.lip * 0.86);
    block(b.x0, b.x1, b.y0 - 28, b.y0, back, low - 14);
    const half = (b.x1 - b.x0) / 2 - post, from = (b.x0 + b.x1) / 2 - half * 0.6;
    if (b.freight) block(from - 2, from + Math.floor(half / 5) * 5.2 - 3, floor, floor + 5, low - b.deep + 1.5, low - b.deep + 16.5); // the freight at its back
  }
  for (const [x, e] of [[x0, -1], [x1, 1]]) { const back = rim(x + e * 20) - 2; block(Math.min(x, x + e * 9), Math.max(x, x + e * 9), -58, -2, back, mix(Z, back, 0.4)); }
  for (const [x, w, h, l] of halls) block(x - w / 2, x + w / 2, DECK, DECK + h * 0.94, quay - l / 2, quay + l / 2);
  for (const [x, n, high] of stacks) block(x - 2, x + n * 5.2 - 3, DECK, DECK + 3.3 * Math.ceil(high), quay - 2, quay + 12);
  if (tower) { const [x, up, h, R] = tower, at = [x, DECK + up, Z - 25]; round(at, R * 1.3, -2, h * 0.74); round(at, R * 1.8, h * 0.74, h * 0.94); turned(at[0], at[1] + h * 0.55, at[2], [R * 2.3, h * 0.55, 1.4]); }
  for (const p of piers) {
    const n = Math.round((p.reach > 60 ? 9 : 5) * p.to), step = p.to / n;
    for (let i = 0; i < n; i++) {
      const [a, b] = [onPier(p, i * step), onPier(p, (i + 1) * step)], t = (i + 0.5) * step, [x, y, z] = onPier(p, t), deep = 4 + p.half * 2.1 * (1 - t) ** 0.8;
      turned(x, y + 0.6 - deep * 0.35, z, [p.half * (1 - 0.25 * t) + 2.2, deep * 0.35 + 0.6, Math.hypot(b[0] - a[0], b[2] - a[2]) / 2 + 1], Math.atan2(b[0] - a[0], b[2] - a[2]));
    }
    for (const [t, kind] of p.pads) if (t < p.to) { const r = padWide(kind); round(padAt(p, t, kind), r + 0.6, -r * 0.24 - 0.4, 0.4); }
    for (const t of p.cranes) if (t < p.to) round(standAt(p, t), 7, -2.2, 0.4);
    if (p.to === 1) { round(onPier(p, 1), p.half * 1.3, -7, 1.5); round(onPier(p, 1), p.half * 0.6, 1.5, 17); }
  }
  return out;
}
/** The port as it stands: `{ level, broken }`. Broken it is solid yet, and nothing hurts it: no more of it can break. */
function portStand({ level, broken }) {
  const plan = portPlan(level, Boolean(broken)), mid = [0, 0, plan.Z - 14], [x, , z] = portAt(mid);
  return { at: 'port', kind: 'port', id: 'port', level, x, z, hull: broken ? 0 : STAND_HULL.port[level - 1], solids: portSolids(plan, mid) };
}

/** What of an outpost at level I is solid, as BODIES, by its strip's way (render/base/outpost.js): the ground it is on with its strip, its houses, the one by itself, its lookout, its freight and its plane; burnt, what is left of those. */
const POST = [[62, 42, 0.4, 0, 1], [18, 15, 11, -26, -9], [6, 5, 7, 5, -7], [4.6, 4.6, 14, 27, -20], [8, 6, 5, 5, 9], [7, 6, 3.4, 33, 11]], POST_BURNT = [POST[0], [16, 13, 5, -26, -9], [6, 5, 4, 5, -7], [4.6, 4.6, 5, 27, -20]];
/** What each level past the first adds, whole and burnt: its greenhouse and shed; its watch tower and two houses; its dish and the wall behind it, side by side. The stands of its guns and its pads are as POST_GUNS and POST_PADS have them. */
const POST_ADDS = [[], [], [[8.5, 10, 6, -2, -28], [8, 7, 8, -53, -4]], [[4.6, 4, 30, 13, -21], [4.8, 3.8, 6.4, -31, -34], [4.8, 3.8, 6.4, 40, -29]], [[6, 6, 20, -6, -48], ...POST_WALL.at.slice(1).map(([p, q], i) => {
  const [a, b] = POST_WALL.at[i];
  return [Math.hypot(p - a, q - b) / 2 + 2, 2.3, POST_WALL.high, (a + p) / 2, (b + q) / 2, Math.atan2(b - q, p - a)];
})]];
const lowered = (bodies) => bodies.map(([a, b, h, ...on]) => [a, b, Math.min(5, h), ...on]);
/** All that is solid of an outpost at `level`, its top one burnt if `broken`. */
const postBodies = (level, broken) => [
  ...(broken && level === 1 ? POST_BURNT : POST),
  ...POST_ADDS.slice(2, level + 1).flatMap((add, i) => (broken && i + 2 === level ? lowered(add) : add)),
  ...POST_GUNS.filter(({ from }) => from <= level).map(({ at, wide, up, from }) => [wide, wide, broken && from === level ? Math.min(up, 6) : up, ...at]),
  ...POST_PADS.filter(({ from }) => from <= level).map(({ at }) => [11, 11, 0.6, ...at]),
];
/** Outpost `o` of `base`'s, as it stands or `broken`: on its hill, at a height of its own (`y`). Nothing hurts it but the shells of those who go for it (baseposts.js). */
function postStand(o, { level, broken }) {
  const [x, z] = onPost(o, 0, 0), stand = { x, z, yaw: o.yaw };
  return { at: postKey(o.id), kind: 'post', id: 'post', level, x, z, y: o.top + POST_FLOOR, hull: 0, solids: bodyOf(postBodies(level, broken), stand) };
}

/**
 * Everything whole that stands at `base` (as the save has it, sim/base.js), the tower first and the houses last:
 * the port and the outposts too with their top level broken: `{ at (its key in the save; null for the houses), open (the solids of the section with the Garage's gate as that stands open; no other has them), kind ('tower', 'building', 'wall', 'port', 'post' or 'houses'), id, level (of a building and a section of wall too), x, z, yaw (a building's), y (of an outpost alone), hull (0: nothing hurts it), solids }`,
 * its solids about (x, y, z), y LEVEL where it has none.
 */
export function standsOf(base) {
  const out = [{ at: 'tower', kind: 'tower', id: 'tower', x: 0, z: 0, hull: STAND_HULL.tower[base.tower.broken ? 0 : (base.tower.level ?? 1) - 1], solids: [...TERRACES.map(([r, h]) => drum(0, 0, r, FOOT, h, 0, 0)), ...SPIRE.map(([r, a, b]) => drum(0, 0, r, a, b, 0, 0))] }];
  for (const lot of LOTS) {
    const b = base.lots[lot.id];
    if (b && !b.broken) out.push({ at: lot.id, kind: 'building', id: b.id, level: b.level, x: lot.x, z: lot.z, yaw: lot.yaw, hull: STAND_HULL.building[b.level - 1], solids: bodyOf(BODIES[b.id][b.level - 1], lot) });
  }
  const garage = base.lots[GARAGE.id];
  if (garage && !garage.broken) out.push({ at: GARAGE.id, kind: 'building', id: 'garage', level: garage.level, x: GARAGE.x, z: GARAGE.z, yaw: GARAGE.yaw, hull: STAND_HULL.building[garage.level - 1], solids: bodyOf(GARAGE_BODIES[garage.level - 1], GARAGE) });
  for (const s of SECTIONS) {
    const w = base.walls[s.id];
    if (!w || w.broken) continue;
    const [x, z] = WALL[s.gun];
    out.push({ at: `wall${s.id}`, kind: 'wall', id: 'wall', level: w.level, x, z, hull: STAND_HULL.wall[w.level - 1], solids: wallSolids(s, w.level, x, z, Boolean(garage) && s.id === GARAGE_GATE.section), ...(garage && s.id === GARAGE_GATE.section && { open: wallSolids(s, w.level, x, z, true, true) }) });
  }
  if (base.port) out.push(portStand(base.port));
  for (const o of OUTPOSTS) if (base.posts?.[o.id]) out.push(postStand(o, base.posts[o.id]));
  const grown = grownBy(base), houses = FILL.filter(({ from }) => grown >= from);
  out.push({ at: null, kind: 'houses', id: 'houses', x: 0, z: 0, hull: 0, solids: houses.flatMap((f) => bodyOf([GROWN[f.what]], f).map((s) => ({ ...s, center: [s.center[0] + f.x, s.center[1], s.center[2] + f.z] }))) });
  return out;
}

// ---------- how high they stand ----------

const HALF = 622.5, CELL = 7.5, N = (2 * HALF) / CELL + 1, PAD = CELL * 0.75, EPS = CELL * 1.5; // a grid over the town and the port on its cliff: half its side, its cell, and how much wider than drawn each thing stands on it
const POST_WIDE = 100, POST_HIGH = [16, 20, 38, 38]; // an outpost is no part of the grid: a disc so wide, so much higher than its floor by its level

/**
 * The ground of a fight as whoever flies over it must see it: `terrain`'s, or the top of what stands there, whichever is
 * higher, but for the spire, which is gone round and not over. `lay(stands)` marks what still stands.
 */
export function createTops(terrain) {
  const top = new Float32Array(N * N);
  const _p = new Vector3(), _turn = new Quaternion();
  function mark(stand, s) {
    const high = LEVEL + s.center[1] + (s.type === 'box' ? s.half[1] : s.half), cx = stand.x + s.center[0], cz = stand.z + s.center[2];
    const reach = PAD + (s.type === 'box' ? Math.hypot(s.half[0], s.half[2]) : s.radius);
    if (s.type === 'box') _turn.copy(s.turn).invert();
    const from = (c) => Math.max(0, Math.ceil((c - reach + HALF) / CELL)), to = (c) => Math.min(N - 1, Math.floor((c + reach + HALF) / CELL));
    for (let j = from(cz); j <= to(cz); j++) for (let i = from(cx); i <= to(cx); i++) {
      _p.set(i * CELL - HALF - cx, 0, j * CELL - HALF - cz);
      if (s.type === 'box') _p.applyQuaternion(_turn);
      if (s.type === 'box' ? Math.abs(_p.x) > s.half[0] + PAD || Math.abs(_p.z) > s.half[2] + PAD : Math.hypot(_p.x, _p.z) > s.radius + PAD) continue;
      if (high > top[j * N + i]) top[j * N + i] = high;
    }
  }
  let posts = [], highest = terrain.highest;
  const crowns = new Float32Array(CROWN.across * CROWN.across); // how high the ground or what stands on it comes, by the squares of baseground.js's
  const square = (c) => Math.floor((c + CROWN.half) / CROWN.wide), bare = () => (terrain.crowns ? crowns.set(terrain.crowns) : crowns.fill(terrain.highest));
  bare();
  const surfaceAt = (x, z) => {
    const i = Math.round((x + HALF) / CELL), j = Math.round((z + HALF) / CELL), g = terrain.surfaceAt(x, z);
    if (i >= 0 && j >= 0 && i < N && j < N) return Math.max(g, top[j * N + i]);
    for (let k = 0; k < posts.length; k++) {
      const dx = x - posts[k].x, dz = z - posts[k].z; // (no Math.hypot: asked for all along every flier's way, it cost a twentieth of the fight's step)
      if (dx * dx + dz * dz < POST_WIDE * POST_WIDE) return Math.max(g, posts[k].y + POST_HIGH[posts[k].level - 1]);
    }
    return g;
  };
  return {
    surfaceAt,
    get highest() { return highest; },
    /** What nothing from (x0, z0) to (x1, z1) is higher than: the highest of the squares it lies in; all there is, where it leaves the grid. */
    highestIn(x0, z0, x1, z1) {
      const i0 = square(x0), i1 = square(x1), j0 = square(z0), j1 = square(z1);
      if (!(i0 >= 0 && j0 >= 0 && i1 < CROWN.across && j1 < CROWN.across)) return highest;
      let most = -Infinity;
      for (let j = j0; j <= j1; j++) for (let k = j * CROWN.across + i0; k <= j * CROWN.across + i1; k++) if (crowns[k] > most) most = crowns[k];
      return most;
    },
    normalAt: (x, z, out) => out.set(surfaceAt(x - EPS, z) - surfaceAt(x + EPS, z), 2 * EPS, surfaceAt(x, z - EPS) - surfaceAt(x, z + EPS)).normalize(),
    lay(stands) {
      top.fill(0);
      posts = stands.filter(({ kind }) => kind === 'post');
      for (const stand of stands) if (stand.kind !== 'post') for (const s of stand.solids) if (!(stand.kind === 'tower' && s.center[1] - s.half > 0)) mark(stand, s);
      highest = Math.max(terrain.highest, ...posts.map(({ y, level }) => y + POST_HIGH[level - 1]));
      bare();
      for (let n = 0; n < top.length; n++) {
        const y = top[n];
        if (y === 0) continue;
        if (y > highest) highest = y;
        const x = (n % N) * CELL - HALF, z = Math.floor(n / N) * CELL - HALF; // (it is told of half a cell round it: see surfaceAt)
        for (let j = square(z - CELL / 2); j <= square(z + CELL / 2); j++) for (let i = square(x - CELL / 2); i <= square(x + CELL / 2); i++) crowns[j * CROWN.across + i] = Math.max(crowns[j * CROWN.across + i], y);
      }
    },
  };
}

/**
 * What stands at `base`, made: `world` is `{ sim, thing(stand, hull) (a ship-like of your side's with that hull and those
 * solids; no hull of its own where it is 0), growth (`hull`: what the sector makes of theirs) }`. `sim.standing` holds what can be
 * hurt and still stands, the tower first; `solid` all of it that ships and shots meet, the houses too. `step()` lets go of
 * what has broken and returns the stands that broke since the last, their keys put onto `broken`; the port or an outpost, its top level broken, stands on and can be hurt no more. `posts`: the outposts among `solid`.
 */
export function createBaseStands({ sim, thing, growth }, { base, broken }) {
  const all = standsOf(base).filter((s) => s.solids.length > 0), tops = createTops(sim.terrain), solid = all.map((s) => thing(s, s.hull * growth.hull)), NOTHING = [], posts = solid.filter((s) => s.stand.kind === 'post'), stood = (s) => s.alive;
  sim.standing.push(...solid.filter((s) => s.stand.hull > 0));
  sim.terrain.air = tops;
  const gated = solid.find((s) => s.stand.open), hulls = gated && [gated.hull, thing({ ...gated.stand, solids: gated.stand.open }, 0).hull];
  tops.lay(all);
  return {
    solid, tower: solid[0], posts,
    /** The Garage's gate stands `open`, or is shut: whether what flies or is fired goes through it. */
    gate(open) { if (gated) gated.hull = hulls[open ? 1 : 0]; },
    step() {
      if (sim.standing.every(stood) && posts.every(stood)) return NOTHING;
      const down = [...sim.standing, ...posts].filter((s) => !s.alive).map((s) => s.stand);
      for (const list of [sim.standing, solid, posts]) for (let i = list.length - 1; i >= 0; i--) if (!list[i].alive) list.splice(i, 1);
      for (const { at, kind, level } of down) {
        if (kind === 'port') solid.push(thing(portStand({ level, broken: true }), 0));
        if (kind !== 'post') continue;
        posts.push(thing(postStand(OUTPOSTS.find(({ id }) => postKey(id) === at), { level, broken: true }), 0));
        solid.push(posts.at(-1));
      }
      tops.lay(solid.map((s) => s.stand));
      broken.push(...down.map((s) => s.at));
      return down;
    },
  };
}
