// The base's shapes, piece by piece: white terraces carved into the rock, cut with lit openings, ledges and bridges; the
// tower, a split spire that parts round its heart; the strip, a cutting that runs out into the air; the wall; and all that is
// bought. Each piece is drawn from the part of the base's state it shows, and from nothing else, so what is unchanged is kept
// (see render/base.js).
import { createRng } from '../../core/rng.js';
import { FILL, HALLS, LEVEL, LOTS, OUTPOSTS, SECTIONS, SPOTS, STRIP, STRIP_DECK, WALL, brink, edgeX, grownBy, sideOf, spotHigh, topAt, wallAt } from '../../gen/baseplan.js';
import { BUILDINGS, HIGH, TOWN, emptyLot } from './buildings.js';
import { lift, spout } from './cliff.js';
import { GARAGE, GARAGE_GATE, HALL, garageAt, hallEnd, liftAt } from '../../gen/garageplan.js';
import { GARAGE_HIGH, garage, garageLift } from './garage.js';
import { berthsIn } from './parked.js';
import { farGuns, outpost } from './outpost.js';
import { cranes, port } from './port.js';
import { L, P, cliffs, corners, createSite, gateDoor, hang, hash, heart, mast, mix3, rubble, scaffold, spot, terraceTop, wall, within } from './parts.js';
import { SECTION, TAU, upright } from './soup.js';
import { FRONTS, LEVELS, among, taxiways } from './taxiways.js';
import { offPlates } from './traffic.js';
import { offRoads } from '../../sim/garageways.js';

const FACING = 0.62, RAIL = 3.4; // the launch rails lie this far either side of the strip's middle

const levelOf = (thing) => thing?.level ?? 0;
/** What is owned past which nothing more grows: the last of FILL at its full size. */
const OWNED_MOST = Math.max(...FILL.map(({ from }) => from)) + 6;
/** What of `state` (see render/base.js) each piece shows: the pieces' names, each with the part its shapes come from. */
export function piecesOf(state) {
  const { lots, walls, spots, tower } = state;
  const owned = Math.min(OWNED_MOST, grownBy(state)); // past OWNED_MOST the town is as full as it gets
  const homes = levelOf(Object.values(lots).find((l) => l.id === 'homes'));
  const stands = (zone) => SPOTS.filter((s) => s.zone === zone).map(({ id }) => spots[id] ?? null);
  const berths = berthsIn(state).map(({ berth, level, broken, mending }) => ({ berth, level, broken: Boolean(broken), mending: Boolean(mending) }));
  // A bridge from the town reaches the wall where its section is whole and at level II or more.
  // With a Garage its lift and the doors of the gate its vehicles go out by are pieces of their own, for they move.
  const has = lots[GARAGE.id] ?? null, by = walls[GARAGE_GATE.section], leaf = has && by && !by.broken ? { level: by.level } : null;
  const reach = SECTIONS.map(({ id }) => levelOf(walls[id]) > 1 && !walls[id].broken);
  return {
    land: has ? { roads: true } : {},
    cliff: {},
    port: state.port ?? null, cranes: state.port ?? null,
    tower: { hurt: Boolean(tower.hurt), armour: levelOf(tower), mending: Boolean(tower.mending) },
    town: { homes, reach },
    yard: { lots: LOTS.map(({ id }) => lots[id] ?? null), inside: stands('inside') },
    fill: { owned },
    garage: has && { level: has.level, bay: has.bay ?? 1, broken: Boolean(has.broken), mending: Boolean(has.mending) },
    ...(has && !has.broken && { garagelift: { level: has.level } }), ...(leaf && { gateleft: leaf, gateright: leaf }),
    outside: { outside: stands('outside'), strip: stands('strip'), berths },
    ...Object.fromEntries(SECTIONS.map(({ id }) => [`wall${id}`, { level: levelOf(walls[id]), broken: Boolean(walls[id]?.broken), mending: Boolean(walls[id]?.mending), on: spots[`w${id}`] ?? null, ...(has && id === GARAGE_GATE.section && { drives: true }) }])),
    ...Object.fromEntries(OUTPOSTS.map(({ id }) => [`post${id}`, state.posts?.[id] ?? null])),
  };
}

const DRAW = {
  land(c, { roads }, free) { cliffs(c, createRng(12), (x, z, w) => free(x, z, w) && offPlates(x, z, w) && !(roads && offRoads(x, z) < 11 + w * 1.5)); // (a Garage's vehicles have their roads clear)
    slot(c); taxiways(c); },
  cliff(c) { lift(c); spout(c); },
  port(c, has) { if (has) port(c, has); },
  cranes(c, has) { if (has) cranes(c, has); }, // (where nothing moves: else they swing, see life.js)
  tower(c, { hurt, armour: level, mending }) {
    spire(c);
    if (level > 1) armour(c, level);
    if (hurt) hurtTower(c);
    else if (mending) within(c, [0, LEVEL + 57, 0], FACING, () => scaffold(c, [36, 30, 28]));
  },
  town(c, { homes, reach }) { town(c, homes, (deg) => reach[SECTIONS.findIndex((_, k) => inSection(k, deg))]); },
  fill(c, { owned }) {
    FILL.forEach(({ x, z, yaw, what, from }, i) => { if (owned >= from) within(c, [x, LEVEL + 0.2, z], yaw, () => TOWN[what](c, i, Math.min(1, 0.6 + (owned - from) / 14))); });
   
  },
  yard(c, { lots, inside }) {
    LOTS.forEach((lot, i) => building(c, lot, lots[i], i));
    SPOTS.filter((s) => s.zone === 'inside').forEach((s, i) => stand(c, s, inside[i], i));
   
  },
  garage(c, has) { if (has) garageLot(c, has); },
  garagelift(c, { level }) { within(c, [GARAGE.x, LEVEL + 0.3, GARAGE.z], GARAGE.yaw, () => garageLift(c, level)); },
  gateleft(c, { level }) { gateDoor(c, GARAGE_GATE.side, -1, level); }, gateright(c, { level }) { gateDoor(c, GARAGE_GATE.side, 1, level); },
  outside(c, { outside, strip, berths }) {
    for (const [zone, on] of Object.entries({ outside, strip })) SPOTS.filter((s) => s.zone === zone).forEach((s, i) => stand(c, s, on[i], i + 8));
    berths.forEach((b) => atBerth(c, b));
  },
};
/** What is drawn of piece `name` from far off alone, onto soup `s` after all the rest: an outpost's guns. */
export const drawFar = (name, part, s) => { if (part && isPost(name)) farGuns(s, OUTPOSTS.find(({ id }) => name === `post${id}`), part); };
/** Whether piece `name` is an outpost, off on a hill of its own. */
export const isPost = (name) => name.startsWith('post');
/** Piece `name` drawn from `part` of the state (piecesOf): a site (createSite). `free(x, z, w)`: whether the plateau is bare there. */
export function drawPiece(name, part, free) {
  const c = createSite();
  if (DRAW[name]) DRAW[name](c, part, free);
  else if (isPost(name)) { if (part) outpost(c, OUTPOSTS.find(({ id }) => name === `post${id}`), part); }
  else {
    const section = SECTIONS[Number(name.slice(4)) - 1];
    wall(c, section, part.level, part.on && !part.on.broken ? part.on.id : null, part.broken, part.drives);
    if (part.mending) wallWorks(c, section);
  }
  return c;
}

/** Wall section `s` in scaffolding: a stretch of it on each of its sides, a crane by each. */
function wallWorks(c, { sides }) {
  for (const i of sides) {
    const [[ax, az], [bx, bz]] = sideOf(i), x = (ax + bx) / 2, z = (az + bz) / 2;
    within(c, [x, topAt(x, z) - 1, z], Math.atan2(az - bz, bx - ax), () => scaffold(c, [Math.min(40, Math.hypot(bx - ax, bz - az) * 0.5), 15, 26]));
  }
}
/** Lot `i` with `thing` on it ({ id, level, broken, mending }), or empty. */
function building(c, { x, z, yaw }, thing, i) {
  const from = c.s.mark(), lit = c.glow.mark(), leaves = c.vines.mark();
  within(c, [x, LEVEL + 0.3, z], yaw, () => (thing ? BUILDINGS[thing.id](c, thing.level) : emptyLot(c)));
  if (!thing?.broken) return;
  const h = HIGH[thing.id][thing.level - 1], none = () => -1e6;
  c.s.wreck(from, (p, q) => LEVEL + 4 + h * Math.max(0, 0.34 + 0.9 * Math.sin(p * 0.21 + i) * Math.cos(q * 0.17) + 0.2 * Math.sin(p * 0.9 + q))); c.glow.wreck(lit, none); c.vines.wreck(leaves, none);
  for (const [k, R] of [[0, 15], [1, 10], [2, 11]]) rubble(c, [x + (k ? 13 * Math.cos(k * 2.6 + i) : 0), LEVEL + 3, z + (k ? 13 * Math.sin(k * 2.6 + i) : 0)], R, 5 + 4 * hash(k, i), k + i * 5);
  c.burns.push([x, LEVEL + 5, z, 40]);
  if (thing.mending) within(c, [x, LEVEL + 3, z], yaw, () => scaffold(c, [40, Math.min(26, h * 0.8), 33]));
  else { c.smoke.push([x, LEVEL + 8, z, 1.7]); c.fires.push([x + 5, LEVEL + 6, z + 4, 5]); }
}
/** The Garage on its own lot by the west gate; broken, a torn shell of itself with its lift down. */
function garageLot(c, { level, bay, broken, mending }) {
  const { x, z, yaw } = GARAGE, from = c.s.mark(), lit = c.glow.mark(), leaves = c.vines.mark(), mid = (hallEnd(level) - 22) / 2, h = GARAGE_HIGH[level - 1], lift = liftAt(level);
  within(c, [x, LEVEL + 0.3, z], yaw, () => garage(c, level, bay));
  if (!broken) return;
  const none = () => -1e6, at = (a, b) => garageAt([a, b]);
  // Its back wall, its two ends and its watch tower stand yet, torn off at uneven heights; what those walls held up between them is down: a floor kept there would hang on nothing.
  const x1 = hallEnd(level), torn = (p, q) => 0.5 + 0.34 * Math.sin(p * 0.31 + 1.3) * Math.cos(q * 0.27 + 0.4) + 0.12 * Math.sin(p * 0.9 + q * 0.7);
  c.s.wreck(from, (p, q) => {
    const dx = p - x, dz = q - z, a = dx * Math.cos(yaw) - dz * Math.sin(yaw), b = dx * Math.sin(yaw) + dz * Math.cos(yaw), t = torn(p, q);
    if (Math.hypot(a - HALL.x - 2.5, b - HALL.back + 3) < 9) return LEVEL + 6 + h * 0.6 * t; // the tower
    if (b < HALL.back + 2.4 && a > HALL.x - 3 && a < x1 + 3) return LEVEL + 4 + h * 0.72 * t;
    if (b < HALL.front - 1 && (Math.abs(a - HALL.x + 1.5) < 2.6 || Math.abs(a - x1 - 1.5) < 2.6)) return LEVEL + 4 + h * 0.6 * t;
    return LEVEL + 3 + (a > lift.x + 16 ? 5 : a > x1 + 5 ? 15 : 11.5) * t; // the piers, the ramp and the gantry's legs; the crane's hook is down
  }); c.glow.wreck(lit, none); c.vines.wreck(leaves, none);
  for (const [k, [a, b, R]] of [[mid, 6, 12], [mid - 13, -4, 9], [mid + 14, 2, 10], [lift.x, lift.z, 8]].entries()) { const [p, q] = at(a, b); rubble(c, [p, LEVEL + 2.6, q], R, 4.5 + 3 * hash(k, 5), k + 50); }
  const [p, q] = at(mid, -4), [u, v] = at(lift.x - 8, 0);
  c.burns.push([p, LEVEL + 5, q, 40], [u, LEVEL + 4, v, 24]);
  if (mending) within(c, [p, LEVEL + 2.5, q], yaw, () => scaffold(c, [44, Math.min(23, h * 0.8), 30]));
  else { const [k, m] = at(mid + 9, 3); c.smoke.push([p, LEVEL + 9, q, 1.7], [u, LEVEL + 5, v, 0.8]); c.fires.push([k, LEVEL + 6, m, 6]); }
}
/** Before a ship at home as many lamps as its level; where a broken one stands, soot and a thin smoke; what the yard is on, in scaffolding. */
function atBerth(c, { berth: { at: [x, y, z], yaw }, level, broken, mending }) {
  within(c, [x, y - 1.2, z], yaw, () => {
    for (let k = 0; k < level && !broken; k++) c.glow.box([0.7, 0.24, 0.7], [(k - (level - 1) / 2) * 1.5, 0.05, 5.2], L.gold);
    if (mending) scaffold(c, [11, 6, 10]);
  });
  if (!broken) return;
  c.burns.push([x, y - 1, z, 7]);
  if (!mending) c.smoke.push([x, y, Math.max(z, HALLS.mouth + 2), 0.32]); // (from a hall it comes out at the mouth)
}
/** Marked spot `at` with `thing` on it ({ id, level, broken }), or empty. */
function stand(c, at, thing, i) {
  const { x, z, r } = at, y = spotHigh(at) - 0.6;
  spot(c, [x, y + 0.6, z], r, thing ? (thing.broken ? 'taken' : thing.id) : null, Math.atan2(x, z));
  if (thing?.broken) { rubble(c, [x, y + 1, z], 6, 3.4, i + 40); c.burns.push([x, y, z, 24]); }
  if (thing?.mending) within(c, [x, y + 0.6, z], Math.atan2(x, z), () => scaffold(c, [r * 1.7, 10, r * 1.7]));
}
/** Whether section `n` of the wall is the one at `deg` degrees round. */
const inSection = (n, deg) => { const at = (k) => { const [x, z] = WALL[SECTIONS[k % 8].sides[0]]; return (Math.atan2(z, x) / Math.PI) * 180; }, to = (v) => ((v % 360) + 360) % 360; return to(at(n) - deg) < to(at(n) - at(n + 1)); };

/** A face of rock from `a` to `b`, y0 to y1, cut with openings: lit rooms set back in it, some with a ledge. */
function cutFace(c, a, b, y0, y1, salt, { floors = 1, bay = 7.4, deep = 2.8, batter = 1.6 } = {}) {
  const { s } = c, long = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / long, uz = (b[1] - a[1]) / long, sign = uz * a[0] - ux * a[1] > 0 ? 1 : -1, ox = uz * sign, oz = -ux * sign, H = y1 - y0;
  /** t along, v up, o out of the face. */
  const p = (t, v, o = 0) => { const lean = batter * (1 - v / H); return [a[0] + ux * t + ox * (o + lean), y0 + v, a[1] + uz * t + oz * (o + lean)]; };
  const n = Math.max(1, Math.floor((long - 5) / bay)), pad = (long - n * bay) / 2, fh = (H - 2.6) / floors;
  const wallAt = (t0, t1, v0, v1) => s.quad(p(t0, v0), p(t1, v0), p(t1, v1), p(t0, v1), P.rock);
  wallAt(0, pad, 0, H); wallAt(long - pad, long, 0, H); wallAt(pad, long - pad, floors * fh + 0.6, H); wallAt(pad, long - pad, 0, 0.6);
  for (let q = 0; q < floors; q++) for (let k = 0; k < n; k++) {
    const t0 = pad + k * bay, v0 = 0.6 + q * fh, open = hash(k + q * 7, salt) > 0.14;
    if (!open) { // a plate let into the rock over its works
      wallAt(t0, t0 + bay, v0, v0 + fh); const e = [[t0 + 1, v0 + 0.8], [t0 + bay - 1, v0 + 0.8], [t0 + bay - 1, v0 + fh * 0.8], [t0 + 1, v0 + fh * 0.8]]; s.quad(...e.map((h) => p(...h, 0.5)), P.white); for (let j = 0; j < 4; j++) s.quad(p(...e[j]), p(...e[(j + 1) % 4]), p(...e[(j + 1) % 4], 0.5), p(...e[j], 0.5), P.rose);
      s.quad(p(t0 + 2, v0 + 1.6, 0.6), p(t0 + bay - 2, v0 + 1.6, 0.6), p(t0 + bay - 2, v0 + 2.6, 0.6), p(t0 + 2, v0 + 2.6, 0.6), P.dark); continue;
    }
    const w = bay * (0.34 + 0.09 * hash(k, salt + q)), m = t0 + bay / 2, lo = v0 + 0.9, hi = v0 + fh * 0.76, c1 = Math.min(1.5, w * 0.36);
    const hole = [[m - w + 0.7, lo], [m + w - 0.7, lo], [m + w, lo + c1 * 0.8], [m + w - c1 * 1.5, hi], [m - w + c1 * 1.5, hi], [m - w, lo + c1 * 0.8]], rect = [[t0, v0], [t0 + bay, v0], [t0 + bay, hi - c1], [t0 + bay, v0 + fh], [t0, v0 + fh], [t0, hi - c1]];
    for (let j = 0; j < 6; j++) { const i = (j + 1) % 6; s.quad(p(...rect[j]), p(...rect[i]), p(...hole[i]), p(...hole[j]), P.rock); s.quad(p(...hole[j]), p(...hole[i]), p(...hole[i], -deep), p(...hole[j], -deep), j === 0 ? P.stone : P.shell); }
    // Its frame, a thin plated lip, and the room behind its glass.
    for (let j = 1; j < 6; j++) { const i = (j + 1) % 6, big = ([t, v]) => [m + (t - m) * 1.12, lo + (v - lo) * 1.08]; s.quad(p(...hole[j], 0.35), p(...hole[i], 0.35), p(...big(hole[i]), 0.35), p(...big(hole[j]), 0.35), P.edge); s.quad(p(...big(hole[j]), 0.35), p(...big(hole[i]), 0.35), p(...big(hole[i]), -0.1), p(...big(hole[j]), -0.1), P.edge); }
    s.fan(hole.map((h) => p(...h, -deep)), hash(k, salt + 3 + q) > 0.28 ? (hash(k, salt + 8) > 0.5 ? P.room : P.cool) : P.black);
    if (hash(k, salt + 5 + q) > 0.5) { // a ledge with its green
      const l = [p(m - w * 1.4, lo - 0.9, 0), p(m + w * 1.4, lo - 0.9, 0), p(m + w * 1.4, lo - 0.9, 2.6), p(m - w * 1.4, lo - 0.9, 2.6)], u = l.map(([x, y, z]) => [x, y + 1.5, z]);
      for (let j = 1; j < 4; j++) s.quad(l[j], l[(j + 1) % 4], u[(j + 1) % 4], u[j], j === 2 && hash(k, salt + 6) > 0.6 ? P.rose : P.edge); s.fan(l, P.shell); s.fan(u.map(([x, y, z]) => [x, y - 0.2, z]), P.green); hang(c, u[3], u[2], 4.5, 0.4);
    }
  }
}
/** A crag standing out at a corner: broken spurs of different height leaning on each other. */
function prow(c, [x, z], y0, h, R, salt) {
  for (let k = 0; k < 3; k++) {
    const a = hash(salt, k) * TAU, d = k ? R * 0.62 : 0, H = (h + 4) * (k ? 0.45 + 0.4 * hash(salt, k + 6) : 1), w = R * (k ? 0.72 : 1);
    c.s.lathe([x + Math.cos(a) * d, y0 - 4, z + Math.sin(a) * d], [[w * 1.3, 0], [w * 1.06, H * 0.36], [w * 0.8, H * 0.42], [w * 0.66, H * 0.8], [w * 0.3, H], [0.01, H * 0.93]], P.rock, { seg: 5, turn: hash(salt, k + 9) * 6, sx: 0.7 + 0.6 * hash(salt, k + 1), sz: 0.7 + 0.6 * hash(salt, k + 2) });
  }
}
/** Raw rock between two corners, broken in facets: a step of the town nobody has cut yet. */
function rockFace(c, a, b, y0, y1, salt) {
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7)), col = (i) => {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, d = Math.hypot(x, z), end = i === 0 || i === n;
    return [[y0, 6 + 5 * hash(i, salt)], [y0 + (y1 - y0) * 0.45, 3 + 3.6 * hash(i, salt + 1)], [y0 + (y1 - y0) * 0.5, 1 + 2.4 * hash(i, salt + 1)], [y1, 0]].map(([y, o]) => { const k = 1 + (end ? 1.6 : o) / d; return [x * k, y, z * k]; });
  };
  for (let i = 0; i < n; i++) { const [p, q] = [col(i), col(i + 1)]; for (let j = 0; j < 3; j++) c.s.quad(p[j], p[j + 1], q[j + 1], q[j], j === 1 ? P.moss : P.rock); }
}
/** The rock under the tower in four steps; the Homes' level says how many of them are cut and lived in, from the top down. `reach(deg)`: whether the wall there takes a bridge. */
function town(c, level, reach) {
  const { s } = c, r = createRng(31), LIFT = [[(a) => 121 + 9 * Math.cos(a * 2 + 1), 0, 15, 13, 2], [(a) => 95 + 6 * Math.cos(a * 3), 15, 31, 11, 2], [68, 31, 45, 9, 2], [43, 45, 57, 8, 1]], rings = [], cut = 3 - level; // the first step that is cut
  LIFT.forEach(([R, y0, y1, n, floors], step) => {
    const pts = corners(r, R, n, 0.055), y = LEVEL + y1, lived = step >= cut;
    rings.push(y);
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % n];
      if (lived) cutFace(c, a, b, LEVEL + y0 - 0.6, y + 0.9, i * 3 + step * 40, { floors, bay: step === 3 ? 7.4 : 9.6 }); else rockFace(c, a, b, LEVEL + y0 - 0.6, y + 0.9, i * 3 + step * 40);
      if (!lived || hash(i, step + 11) > 0.2) prow(c, a, LEVEL + y0, y1 - y0 + 1 + 5 * hash(i, step), 5.6 + 3 * hash(i, step + 1), i + step * 17); else c.s.lathe([a[0], LEVEL + y0 - 3, a[1]], [[5, 0], [4, (y1 - y0) + 4], [4.6, y1 - y0 + 4.6], [4.6, y1 - y0 + 6], [0.01, y1 - y0 + 6]], [P.rock, P.edge, P.rose, P.floor], { seg: 8 });
      if (hash(i, step + 4) > 0.25) hang(c, [a[0], y + 0.9, a[1]], [b[0], y + 0.9, b[1]], 9, 0.6);
    });
    terraceTop(c, pts, y);
  });
  // Little houses and glazed garden vaults on the lived ledges, set back into the next rise; the odd house one step further down.
  for (let step = Math.max(0, cut - 1); step < 3; step++) for (let k = 0; k < 7 - step; k++) { if (step < cut && k % 3) continue; const a = ((k + hash(k, step) * 0.6) / (7 - step)) * TAU, R = [107, 81, 56][step]; within(c, [Math.cos(a) * R, rings[step], Math.sin(a) * R], Math.PI / 2 - a, () => (k % 2 || step < cut ? TOWN.house(c) : TOWN.vault(c))); }
  // Bridges from ledge to ledge and out to the wall's walk.
  const over = (a0, R0, y0, a1, R1, y1) => bridge(c, [Math.cos(a0) * R0, LEVEL + y0, Math.sin(a0) * R0], [Math.cos(a1) * R1, LEVEL + y1, Math.sin(a1) * R1]);
  if (level > 2) for (const [from, to] of [[43, 43.5], [97, 97], [172, 174]]) if (reach(to)) { const q = (to / 180) * Math.PI; over((from / 180) * Math.PI, 114, 15.6, q, wallAt(q) - 3, 14.6); }
  if (level > 1) { over(0.72, 64, 45.6, 1.0, 104, 16.4); over(1.9, 64, 45.6, 1.62, 112, 16.4); }
  over(1.35, 40, 57.6, 1.3, 78, 32);
}
/** A slim span between two points, arched a little, with a rail each side and a leg if it is long. */
function bridge(c, a, b, w = 2.6) {
  const { s } = c, long = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / long, nz = (b[0] - a[0]) / long, n = Math.max(6, Math.round(long / 7)), at = (t) => { const p = mix3(a, b, t); return { x: p[0], y: p[1] + long * 0.05 * 4 * t * (1 - t), z: p[2], nx, nz }; };
  s.sweep(at, [[w, -0.6], [w + 0.5, 1.3], [w, 1.3], [w - 0.2, 0], [-w + 0.2, 0], [-w, 1.3], [-w - 0.5, 1.3], [-w, -0.6], [-w * 0.4, -2.2], [w * 0.4, -2.2], [w, -0.6]], [P.white, P.edge, P.edge, P.floor, P.edge, P.edge, P.white, P.shell, P.shell, P.shell], { steps: n });
  if (long > 60) for (const t of [0.33, 0.67]) { const p = at(t); s.box([4, p.y - LEVEL + 1, 4], [p.x, LEVEL - 3, p.z], P.white, { cut: 1, top: [0.5, 0.5] }); s.box([5, 1.2, 5], [p.x, p.y - 3.6, p.z], P.rose, { cut: 1 }); }
}

/** The tower: a crag at the top of the town, two plated blades rising from it, parted round the heart and joined again under a crown of antennas. */
function spire(c) {
  const { s, glow } = c, Y = LEVEL + 57;
  for (const [R, h, y, x, z, salt] of [[25, 19, 0, 0, 0, 1], [13, 17, 0, 15, 9, 2], [12, 25, 0, -13, 8, 3], [13, 22, 0, -9, -14, 4], [11, 27, 0, 12, -10, 5]]) prow(c, [x, z], Y + y, h, R, salt);
  within(c, [0, Y, 0], FACING, () => s.turned(upright, () => glow.turned(upright, () => {
    for (const k of [-1, 1]) {
      const keys = [[4, 10, 14, k * 8], [26, 7.4, 10.6, k * 6.6], [30, 7, 10, k * 6.4], [31, 6, 8.6, k * 6.4], [36, 5.8, 8.4, k * 6.4], [37, 6.7, 9.4, k * 6.5], [54, 5.4, 8, k * 7.6], [68, 4.3, 7, k * 12.6], [80, 3.6, 6.4, k * 16.4], [90, 3.6, 6.2, k * 16.4], [102, 4, 6, k * 12], [113, 4.8, 5.8, k * 5.6], [128, 4, 5, k * 3.7], [146, 2.2, 3, k * 2]];
      const on = s.hull(keys, (z, j) => (z > 31 && z < 36 ? P.dark : (z > 54 && z < 113 && (k > 0 ? j === 2 || j === 3 : j === 0 || j === 5)) ? P.roseplate : z > 37 && z < 54 && (j === 1 || j === 4) ? P.windows : z > 113 && z < 128 && (j === 1 || j === 4) ? P.windows : j === 1 || j === 4 ? P.white : P.shell), { ends: [null, P.edge] });
      s.plate(on, [8, 25], [1.15, 1.85], P.white, 0.8); s.plate(on, [8, 25], [4.15, 4.85], P.white, 0.8); s.plate(on, [66, 100], k > 0 ? [5.2, 5.9] : [2.1, 2.8], P.white, 0.8); s.plate(on, [40, 52], k > 0 ? [5.3, 5.9] : [2.1, 2.7], P.patch, 0.7); s.plate(on, [114, 142], k > 0 ? [0.1, 0.8] : [2.2, 2.9], P.white, 0.7);
      for (let q = 0; q < 6; q++) s.rod(on(30.6, q + 0.5, 1.4), on(36.4, q + 0.5, 1.4), 0.5, P.steel, 0.5, 5);
      // The claw that holds the heart's rings, and a wing of plates outside it.
      for (const z of [74, 95]) s.rod([k * 14.5, 0, z], [k * 10.4, 0, z + (z < 85 ? 5 : -5)], 1.5, P.steel, 0.9);
      const wing = [[k * 18, 78], [k * 24.5, 86], [k * 23.5, 104], [k * 13.5, 134], [k * 14, 106], [k * 19, 94]]; for (const e of [-1.2, 1.2]) s.fan(wing.map(([x, z]) => [x, e, z]), P.white); wing.forEach(([x, z], i) => { const [u, v] = wing[(i + 1) % 6]; s.quad([x, -1.2, z], [x, 1.2, z], [u, 1.2, v], [u, -1.2, v], P.rose); }); glow.box([0.8, 0.8, 0.8], [k * 13.5, 0, 134.4], L.rose);
      const foot = [[k * 14, 6], [k * 26, 2], [k * 20, 24], [k * 12.6, 38]]; for (const e of [-1.5, 1.5]) s.fan(foot.map(([x, z]) => [x, e, z]), P.shell); foot.forEach(([x, z], i) => { const [u, v] = foot[(i + 1) % 4]; s.quad([x, -1.5, z], [x, 1.5, z], [u, 1.5, v], [u, -1.5, v], P.edge); });
    }
    // Where the blades meet over the heart: the command deck, and the crown.
    s.hull([[112, 9, 7], [115, 14, 10.4], [117, 14, 10.4], [122, 14, 10.4], [124, 12, 9], [128, 7, 6]], (z) => (z < 115 ? P.shell : z < 117 ? P.rose : z < 122 ? P.windows : P.white), { ends: [P.dark, P.floor] });
    s.hull([[142, 3.6, 3.6], [144, 6, 6], [146, 6, 6], [147, 4, 4]], (z) => (z < 144 ? P.shell : z < 146 ? P.rose : P.edge), { section: SECTION.round, ends: [P.dark, P.edge] });
    for (let q = 0; q < 9; q++) { const a = (q / 9) * TAU, h = q % 3 === 0 ? 30 : 17 + 5 * hash(q), x = Math.cos(a) * 5, y = Math.sin(a) * 5, X = Math.cos(a) * (6 + h * 0.2), Y2 = Math.sin(a) * (6 + h * 0.2); s.rod([x, y, 145], [X, Y2, 146 + h], 0.5, P.edge, 0.12, 5); glow.box([0.7, 0.7, 0.7], [X, Y2, 146 + h], L.rose); }
    s.rod([0, 0, 145], [0, 0, 190], 0.9, P.metal, 0.15); glow.box([1, 1, 1], [0, 0, 190], L.rose); for (const z of [158, 166]) s.hull([[z, 9 - (z - 158) * 0.3, 9 - (z - 158) * 0.3], [z + 0.6, 9 - (z - 158) * 0.3, 9 - (z - 158) * 0.3]], P.metal, { section: SECTION.round });
  })));
  heart(c, [0, Y + 85, 0], 9.8, FACING);
}

/**
 * The tower's armour at level II or III, standing off its blades on struts, and never over the heart: at II plates round their feet and a swept
 * shield outside each, dark against the white, edged in the base's pink; at III a second, taller tier over those, a collar under the deck, and
 * four ribs from the rock up to it.
 */
function armour(c, level) {
  const { s, glow } = c, Y = LEVEL + 57;
  within(c, [0, Y, 0], FACING, () => s.turned(upright, () => glow.turned(upright, () => {
    for (const k of [-1, 1]) {
      const wrap = (a, b) => (k > 0 ? [a, b] : [4 + a, 4 + b]), off = s.hull([[2, 13, 17, k * 8.5], [27, 10, 13.6, k * 7], [38, 9.4, 12.6, k * 6.8], [56, 8.4, 11.4, k * 8]], () => null); // where the plates lie: round the blade, clear of it
      const tier = (z, span, p = P.armour) => { s.plate(off, z, wrap(...span), p, 1.5); s.plate(off, [z[1] - 1.8, z[1] + 0.4], wrap(span[0] + 0.05, span[1] - 0.05), P.rose, 2.1); };
      tier([3, 15], [-0.42, 0.92]); tier([3, 15], [1.08, 1.92]); tier([3, 15], [2.08, 3.42]);
      tier([16.5, 28], [-0.3, 0.92]); tier([16.5, 28], [1.08, 1.92]); tier([16.5, 28], [2.08, 3.3]);
      tier([39, 53], [0.05, 0.92]); tier([39, 53], [2.08, 2.95]);
      // The shield: a slab bent round the blade's outer side, drawn up to a point past the heart.
      shield(c, k, [[56, 7, 13.5], [68, 9.5, 19], [82, 10, 23], [98, 8.6, 22], [116, 4.6, 15.5], [130, 0.8, 11.5]], 2.2);
      for (const z of [70, 92]) for (const y of [-5, 5]) s.rod([k * 15, y * 0.6, z], [k * 20.5, y, z + 1.5], 0.9, P.steel, 0.7, 5);
      if (level < 3) continue;
      tier([39, 53], [1.08, 1.92]);
      shield(c, k, [[34, 5.4, 15.4], [48, 8.6, 19.6], [62, 9.4, 22.6], [76, 6.4, 25.4], [90, 0.8, 27]], 2.4, 1); // the outer tier, its point standing out over the first
      for (const e of [-1, 1]) {
        s.sweep((t) => { const a = Math.atan2(e * 0.62, k * 0.9), r = 31 - 19.5 * t ** 0.62, h = 2 + 112 * t ** 1.35; return { x: Math.cos(a) * r, y: Math.sin(a) * r, z: h, nx: -Math.sin(a), nz: 0, wide: 1.5 - 0.7 * t }; }, [[1.6, 0], [0.5, 2.6], [-0.5, 2.6], [-1.6, 0], [1.6, 0]], [P.armour, P.rose, P.armour, P.armour], { steps: 14 });
        glow.box([0.9, 0.9, 0.9], [k * 13, e * 7.6, 112], L.gold);
      }
      glow.box([1.1, 1.1, 1.1], [k * 26.6, 0, 91], L.gold);
    }
    if (level < 3) return;
    const deck = s.hull([[108, 11.5, 9], [116, 16.4, 12.6], [118, 16.4, 12.6]], () => null);
    for (let j = 0; j < 8; j++) { s.plate(deck, [108.5, 117], [j + 0.07, j + 0.93], P.armour, 1.2); s.plate(deck, [115.8, 117.6], [j + 0.1, j + 0.9], P.rose, 1.7); }
  })));
}
/** A slab of armour on the outer side of blade `k`, through `keys` ([height, half its width, how far out its middle stands]), `thick`; bent back at its edges, its rim in pink. */
function shield(c, k, keys, thick, tier = 0) {
  const { s } = c, N = 6, bend = 0.34;
  const at = ([z, w, out], i, o) => { const u = (i / N) * 2 - 1; return [k * (out - bend * w * u * u + o), u * w, z]; };
  const face = (o) => keys.map((key) => Array.from({ length: N + 1 }, (_, i) => at(key, i, o))), outer = face(thick), inner = face(0);
  for (let a = 0; a < keys.length - 1; a++) for (let i = 0; i < N; i++) {
    const rim = i === 0 || i === N - 1 || a === keys.length - 2, mid = !tier && a === 2 && (i === 2 || i === 3);
    s.quad(outer[a][i], outer[a][i + 1], outer[a + 1][i + 1], outer[a + 1][i], rim ? P.rose : mid ? P.white : P.armour);
    s.quad(inner[a][i], inner[a][i + 1], inner[a + 1][i + 1], inner[a + 1][i], P.dark);
  }
  for (const i of [0, N]) for (let a = 0; a < keys.length - 1; a++) s.quad(inner[a][i], outer[a][i], outer[a + 1][i], inner[a + 1][i], P.edge);
  for (const a of [0, keys.length - 1]) for (let i = 0; i < N; i++) s.quad(inner[a][i], outer[a][i], outer[a][i + 1], inner[a][i + 1], P.edge);
}

/** The tower after a fight: soot, wounds in its blades, and the builders' scaffolding round its foot and up its hurt side. */
function hurtTower(c) {
  const Y = LEVEL + 57;
  for (const [x, y, z, R] of [[8, 46, 12, 22], [-10, 74, 6, 20], [10, 108, 8, 24], [0, 128, 6, 14]]) c.burns.push([x, Y + y, z, R]);
  within(c, [0, Y + 14, 0], FACING, () => { scaffold(c, [34, 46, 25], { crane: false }); within(c, [16, 46, 0], 0, () => scaffold(c, [19, 44, 17], { crane: false })); });
  c.smoke.push([8, Y + 106, 6, 0.9]);
}

/** The strip: a cutting in the rock, plated and railed, its far wall full of lit halls, its floor run out over the drop. */
function slot(c) {
  const { s, glow } = c, { z: Z, from, past, half: H } = STRIP, edge = edgeX(Z), end = edge + past, top = STRIP_DECK;
  // The far wall, taller than the ground behind it, in faces that step in and out; halls for ships in it.
  let x = from - 40, i = 0;
  while (x < edge - 8) { const front = FRONTS.find(([a]) => a >= x); if (front?.[0] === x) { [, x] = front; i++; continue; } const w = Math.min(edge - 8 - x, 26 + 16 * hash(i, 5), front ? front[0] - x : Infinity), z0 = Z - H - 8 - 5 * hash(i, 6), h = LEVEL + 4 + 6 * hash(i, 7);
    c.s.turned(([a, b, d]) => [a, b, d - 1000], () => c.vines.turned(([a, b, d]) => [a, b, d - 1000], () => cutFace(c, [x, z0 + 1000], [x + w, z0 + 1000], top - 1, h, i + 70, { floors: 1, bay: Math.min(13, w - 6), deep: 5, batter: 1 })));
    s.quad([x, h, z0], [x + w, h, z0], [x + w, h, z0 - 9], [x, h, z0 - 9], P.rock); s.quad([x, h, z0 - 9], [x + w, h, z0 - 9], [x + w, LEVEL - 3, z0 - 22], [x, LEVEL - 3, z0 - 22], P.rock);
    for (const q of [x, x + w]) s.quad([q, top - 1, z0 + 1], [q, h, z0], [q, h, z0 - 9], [q, top - 1, z0 - 20], P.rock);
    hang(c, [x, h, z0], [x + w, h, z0], 6, 0.5); if (i % 2 && !among(FRONTS, x, 7)) prow(c, [x, z0 - 2], top, h - top + 3, 5, i + 30); x += w; i++; }
  // The near side: low broken rock, so the floor is seen.
  const rim = (q) => { let v = Z; while (v < Z + 44 && Math.hypot(q, v) < brink(Math.atan2(v, q)) - 3) v += 1; return v; }; // as far as the rock goes, at q along
  for (let q = from - 36, k = 0; q < edge - 6; q += 11 + 7 * hash(k, 8), k++) { const z = Z + H + 9 + 2 * hash(k, 9); if (z + 10 < rim(q) && !among(LEVELS.south, q, 10)) prow(c, [q, z + 4], top - 3, 6 + 4.5 * hash(k, 3), 8 + 3 * hash(k, 4), k + 60); }
  const cuts = (start, end_, step, ranges) => [...new Set([...Array.from({ length: Math.ceil((end_ - start) / step) }, (_, k) => start + k * step), end_, ...ranges.flat()])].sort((a, b) => a - b).flatMap((q, k, all) => (k ? [[all[k - 1], q]] : [])); // [from, to] of each length of it, none across a range's end
  for (const [q, to] of cuts(from - 46, edge, 8, LEVELS.south)) {
    const w = to - q, [a, b] = [rim(q), rim(q + w)], near = Z + H + 7, high = (v, k) => (v > near ? topAt(k, v) + 0.3 : top - 1);
    if (!among(LEVELS.south, q + w / 2)) s.quad([q, top - 1, Math.min(near, a)], [q + w, top - 1, Math.min(near, b)], [q + w, high(b, q + w), b], [q, high(a, q), a], P.rock);
    s.quad([q, top - 0.6, Z], [q + w, top - 0.6, Z], [q + w, top - 0.6, Math.min(b, near + 2)], [q, top - 0.6, Math.min(a, near + 2)], P.stone);
  }
  // Its floor: plates between two kerbs; past the brink a tongue on its own keel.
  s.quad([from - 46, top - 0.6, Z - H - 15], [edge, top - 0.6, Z - H - 15], [edge, top - 0.6, Z], [from - 46, top - 0.6, Z], P.stone);
  const keel = (q) => 3 + 17 * Math.max(0, 1 - Math.abs(q - edge - 4) / (past * 0.95)), wide = (q) => (q > end - 34 ? H - 2.4 * ((q - end + 34) / 34) : H);
  for (const [q, to] of cuts(from, end, 12, [...LEVELS.north, ...LEVELS.south])) { const w = to - q, [n, m] = [LEVELS.north, LEVELS.south].map((r) => (among(r, q + w / 2) ? 0 : 1)), row = (v) => { const k = wide(v); return [[k + 4, -1.4], [k + 4, m], [k + 1, 1.2 * m], [k, 0], [-k, 0], [-k - 1, 1.2 * n], [-k - 4, n], [-k - 4, -1.4], [-k * 0.3, -keel(v)], [k * 0.3, -keel(v)], [k + 4, -1.4]].map(([u, y]) => [v, top + y, Z + u]); }, [a, b] = [row(q), row(q + w)], skins = [P.white, m ? P.edge : P.deck, P.rose, P.deck, P.rose, n ? P.edge : P.deck, P.white, P.white, P.shell, P.white]; for (let j = 0; j < 10; j++) s.quad(a[j], a[j + 1], b[j + 1], b[j], skins[j]); if (q + w >= end) s.fan(b.slice(0, 10), P.rose); }
  for (const k of [-1, 1]) { s.quad(...[[from + 34, -0.9], [end, -0.9], [end, 0.9], [from + 34, 0.9]].map(([a, b]) => [a, top + 0.1, Z + k * RAIL + b]), P.black); for (const e of [-0.7, 0.7]) s.box([end - from - 34, 0.3, 0.4], [(end + from + 34) / 2, top, Z + k * RAIL + e], P.metal); glow.box([end - from - 60, 0.4, 0.54], [(end + from + 60) / 2, top + 0.14, Z + k * RAIL], L.rail); for (let q = from + 40; q < end - 6; q += 9) glow.box([1.6, 0.3, 0.4], [q, top + (among(k < 0 ? LEVELS.north : LEVELS.south, q) ? 0 : 1.2), Z + k * (wide(q) + 0.8)], L.lamp); }
  for (let k = 0; k < 4; k++) for (const e of [-1, 1]) { const q = from + 66 + k * 9, w = 2.6; s.quad([q, top + 0.12, Z], [q + w, top + 0.12, Z], [q + w - 5, top + 0.12, Z + e * 2.6], [q - 5, top + 0.12, Z + e * 2.6], P.rose); }
  s.lathe([from + 36, top + 0.14, Z], [[7.6, 0], [8.4, 0]], P.edge, { seg: 40 }); s.lathe([from + 36, top + 0.14, Z], [[5.6, 0], [6.9, 0]], (j, k) => (k % 10 < 7 ? P.rose : null), { seg: 40 });
  // The mouth: a pair of plated horns where the rock ends; bridges over the cutting; blast wall behind you.
  for (const k of [-1, 1]) {
    const h = k < 0 ? 7.5 : 4, z = Z + k * (H + 9.5);
    s.turned(([a, b, d]) => [d, b, a], () => {
      const on = s.hull([[edge - 34, 2.6, h, z, top + h - 3], [edge - 12, 3, h, z - k * 0.4, top + h - 3], [edge + 2, 2.2, h * 0.72, z - k * 1.2, top + h - 3], [edge + 3.2, 2.1, h * 0.68, z - k * 1.3, top + h - 3], [edge + 18, 0.6, 0.7, z - k * 2.6, top + h * 1.4 - 3]], (q, j) => (q > edge + 2 && q < edge + 3.2 ? P.rose : j === 2 || j === 0 || j === 5 ? P.edge : P.white), { section: SECTION.belt, ends: [P.shell, P.edge] });
      for (const q of [edge - 28, edge - 20, edge - 12, edge - 4]) s.plate(on, [q, q + 5], k < 0 ? [1.1, 1.9] : [6.1, 6.9], P.shell, 0.6);
      s.plate(on, [edge - 30, edge], k > 0 ? [0.1, 0.9] : [7.1, 7.9], P.windows, 0.3);
    });
    glow.box([1, 1.2, 1.2], [edge + 18.4, top + h * 1.4 - 3.6, z - k * 2.6], L.rose);
  }
  bridge(c, [-60, LEVEL + 5, Z - H - 10], [-66, LEVEL + 1, Z + H + 16], 2.4); bridge(c, [96, LEVEL + 6, Z - H - 10], [92, LEVEL + 0.5, Z + H + 16], 2.4);
  for (const k of [-0.5, 0.5]) s.turned(([a, b, d]) => [from + 8 + a, top + b, Z + k * 12 + d], () => { s.quad([5, 0.4, -5.4], [5, 0.4, 5.4], [-3, 11.5, 5.4], [-3, 11.5, -5.4], P.steel); s.quad([4, 0.4, -5.4], [4, 0.4, 5.4], [-4.4, 11.5, 5.4], [-4.4, 11.5, -5.4], P.shell); s.quad([-3, 11.5, -5.4], [-3, 11.5, 5.4], [-4.4, 11.5, 5.4], [-4.4, 11.5, -5.4], P.rose); });
  mast(c, [from + 70, LEVEL + 7, Z - H - 14], 16);
}
