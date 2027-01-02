// The ground of your base for the attackers' vehicles (vehicles.js): a lane beside each of the ways laid by hand
// (gen/baseplan.js WAYS), measured once, so that none is ever off the open ground, which section of its wall closes each,
// and what of yours there is to shoot at.
import { FILL, LOTS, SPOTS, TOWN_FOOT, WAYS, WAYS_BY_GARAGE, gateAt, offWall, onTop } from '../gen/baseplan.js';
import { GARAGE_GATE, offGarage } from '../gen/garageplan.js';
import { LEAP } from '../gen/shipkit/stalkerleap.js';
import { hypot2 } from './hypot.js';
import { HELD, JOINS, PASSED, leftOf } from './vehicles.js';
import { SMALLER } from './smallforce.js';
import { WALL } from './walls.js';

/**
 * What squads make for, a third each, and what each turns to when there is none of it left or in reach. A tank at the end of its way, by the tower, does as the first. `car`: one of your Garage's vehicles that is out: what of your base's guns
 * is in reach goes first, so that yours do not stand there in the guns' place; but a tank or a stalker turns on one that has hit it before all else (vehicles.js pick). `garage`: the Garage, which lies apart from the town, by the wall.
 */
export const JOBS = Object.freeze([['tower', 'gun', 'car', 'building', 'garage'], ['gun', 'car', 'building', 'garage', 'tower'], ['building', 'garage', 'gun', 'car', 'tower']]);
const SHELLS = Object.freeze(['building', 'gun', 'car', 'garage', 'tower']); // a siege gun's, whatever its squad's: the Garage, the first it would reach and mostly under a dome, only with nothing else to shell
const HUNTS = Object.freeze(['gun', 'car', 'tower', 'building', 'garage']); // a stalker's: the guns, whatever the wall was to keep off them, then the tower

// ---------- the lanes, laid out once ----------

/** Units off the way's middle, by whose place in its landing it is (smallforce.js landingOf): the tanks four abreast where there is room, a fifth after them; and the others, one behind the other. `pack`: what the Bloom's packs, which are as large as ever, keep to (packs.js). */
const LANES = { tank: [-5, 5, 0, -15, 15, 0], pack: [-8, 8], siegegun: -26, flaktank: 28, stalker: 0 }, LEE = 5.5; // (`LEE`: so far to either side of straight behind a shield vehicle the two in its lee drive)
/** So many places short of where the first of two siege guns or flak tanks of a landing stops the second does. */
const AFTER = 3;
const outer = (sign) => LANES.tank[sign < 0 ? 3 : 4];
const SHIELD = { aside: 33, half: 7 }; // a shield vehicle's: so far to whichever side has the most room, broader than the rest: where it stops every tank that drives in has room beside it
/** …and it stops where none of your defences that stand so near (units) could fire round its wall at who is `behind` it: out before the ones outside your wall, not between them. */
const BARE = { near: 110, behind: 30 };
const KEEP_OUT = 50, CLEAR_OF = 22; // those two go no nearer the wall than this along their way, and stop where their lane is this far off the middle
const PACK_ENDS = 10.5, RAM = 10.5 * SMALLER, SWINGS = 29, STANDS = 60; // units: how far off the tower's foot a pack's lane ends, a tank's ram ahead of its middle, how far off the wall a siege gun has room to turn round, and how far off it a flak tank, which has no business there, stays
/** How far off the wall's line (units, its middle) the first tank of a squad stops and shoots at the section that closes its way, and how much further the second: anywhere in between, by which squad it is, so that they never stand in a row. */
const HALTS = { first: [86, 106], more: [8, 32] };
const STEP = 6, HALF = 7, SLIM = 6, LEGS_OUT = [9.6, 9.1, 8.7, 8.2, 7.7].map((w) => w * SMALLER), NARROW = 5, WALL_NEAR = 24, LEAN = 0.6; // units between a lane's points, a vehicle's half width with room to spare, and a stalker's across its feet; its most off the middle by the wall; how fast a lane may leave the middle
/** …which is so many units. */
export const AFTER_LONG = AFTER * STEP;
/** How far from its middle a lot is taken, and how much further off it a lane keeps, which would else cut its corners. */
const LOT = 27, CORNER = 2.5;
const NONE = [], TAKEN = [...SPOTS.map(({ x, z, r }) => [x, z, r]), ...LOTS.map(({ x, z }) => [x, z, LOT]), ...FILL.map(({ x, z }) => [x, z, 15])];
/** Those of them that one of half width ROOMY or less may meet in each square of CELL units, SQUARES a side: asked some hundred times a step. */
const CELL = 32, ROOMY = 12, EDGE = CELL * Math.ceil(Math.max(...TAKEN.map(([x, z, r]) => Math.max(Math.abs(x), Math.abs(z)) + r + ROOMY)) / CELL), SQUARES = (2 * EDGE) / CELL;
const NEAR = Array.from({ length: SQUARES * SQUARES }, (_, k) => {
  const x = ((k % SQUARES) + 0.5) * CELL - EDGE, z = (Math.floor(k / SQUARES) + 0.5) * CELL - EDGE;
  return TAKEN.filter((t) => Math.max(Math.abs(x - t[0]), Math.abs(z - t[1])) <= CELL / 2 + t[2] + ROOMY);
});
/** What may be in the way of one of half width `half` at (x, z). */
function nearTo(x, z, half) {
  if (half > ROOMY) return TAKEN;
  const i = Math.floor((x + EDGE) / CELL), j = Math.floor((z + EDGE) / CELL);
  return i < 0 || j < 0 || i >= SQUARES || j >= SQUARES ? NONE : NEAR[j * SQUARES + i];
}
/** Whether a vehicle may stand at (x, z), the wall aside; `garage`: with that on its lot. */
export function openAt(x, z, half = HALF, garage = false) {
  if (garage && !(offGarage(x, z) > half)) return false;
  const out = hypot2(x, z);
  if (!(out > TOWN_FOOT - 4)) return false;
  const near = nearTo(x, z, half);
  for (let i = 0; i < near.length; i++) {
    const t = near[i], dx = x - t[0], dz = z - t[1], off = t[2] + half;
    if (dx <= off && dx >= -off && dz <= off && dz >= -off && !(hypot2(dx, dz) > off)) return false;
  }
  return onTop(x, z, 20, out); // (that last: its noise costs the most)
}
/** …and whether a lane may run there, `corner` further off a lot. */
const laneAt = (x, z, half, garage, corner = CORNER) => openAt(x, z, half, garage) && LOTS.every((l) => hypot2(x - l.x, z - l.z) > LOT + corner + half);

/** Way `way` measured: its middle every STEP (`x, z`, the way across it `nx, nz`), and where it meets the wall's line (`breach`, a point's place). */
function middleOf(way) {
  const out = [];
  let breach = 0;
  way.points.forEach(([ax, az], i) => {
    if (i === way.breach) breach = out.length;
    if (i === way.points.length - 1) return void out.push({ x: ax, z: az, nx: out.at(-1).nx, nz: out.at(-1).nz });
    const [bx, bz] = way.points[i + 1], long = hypot2(bx - ax, bz - az), n = Math.max(1, Math.round(long / STEP));
    for (let k = 0; k < n; k++) out.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, nx: -(bz - az) / long, nz: (bx - ax) / long });
  });
  // The way across it turns over a few points where the way itself turns at one, or a lane beside it would jump there.
  const across = out.map((_, i) => { let u = 0, v = 0; for (let k = Math.max(0, i - 4); k <= Math.min(out.length - 1, i + 4); k++) { u += out[k].nx; v += out[k].nz; } const l = hypot2(u, v); return [u / l, v / l]; });
  return { out: out.map(({ x, z }, i) => ({ x, z, nx: across[i][0], nz: across[i][1] })), breach };
}

/**
 * The lane of `way` that runs `aside` its middle where there is room: `{ points: [{ x, z }], breach, left: [what is still to drive from each], rank, hold }`,
 * `rank` the same along the way's middle, by which two on lanes beside each other, one of them the shorter, are told which is ahead;
 * `hold` the place on it where one that stays outside the wall stops, clear of the lanes beside it, as `clearOf` says. `half`: how broad who drives it is, to either side; `shield`: that is a shield vehicle, or one that comes in its lee.
 * `off`: how far off the wall that is at the least; `passed`: the room a tank on its way in wants to go by it there; `last(breach)`: the last place on it that may be that one. Up to the place `from` it runs only as far aside as a tank's.
 */
function laneOf(way, aside, { shield = false, half = shield ? SHIELD.half : SLIM, corner = CORNER, ends = RAM, clearOf = CLEAR_OF, from = 0, off = SWINGS, passed = null, last = (breach) => breach - Math.ceil(KEEP_OUT / STEP) } = {}) {
  const { out, breach } = middleOf(way), sign = Math.sign(aside);
  const room = out.map(({ x, z, nx, nz }, i) => {
    const most = offWall(x, z) < WALL_NEAR ? NARROW : i < from ? outer(1) : Math.abs(aside);
    let a = 0;
    while (a < most && laneAt(x + nx * sign * (a + 1), z + nz * sign * (a + 1), half, way.garage, corner) && (most === NARROW || offWall(x + nx * sign * (a + 1), z + nz * sign * (a + 1)) > 11 + half)) a++;
    return a;
  });
  for (let i = 1; i < room.length; i++) room[i] = Math.min(room[i], room[i - 1] + STEP * LEAN);
  for (let i = room.length - 2; i >= 0; i--) room[i] = Math.min(room[i], room[i + 1] + STEP * LEAN);
  const points = out.map(({ x, z, nx, nz }, i) => ({ x: x + nx * sign * room[i], z: z + nz * sign * room[i] }));
  stopShort(points, ends);
  const nearest = last(breach), side = outer(sign), by = shield || passed ? laneOf(way, side).points : null, turns = (i) => offWall(points[i].x, points[i].z) > off;
  const back = (fits) => { for (let i = nearest; i > JOINS; i--) if (fits(i)) return i; return null; };
  return { way, points, breach, side: sign, room, hold: back((i) => room[i] >= clearOf && turns(i) && (!by || goesBy(by, points[i], passed ?? HELD)) && (!shield || shut(points[i], points[breach]))) ?? back(turns) ?? nearest, left: leftOf(points), rank: leftOf(out.slice(0, points.length)) };
}
/** The lane of `way` a shield vehicle drives: on the side where it stops nearest the wall with room beside it, and of two alike the one it is less pressed to the middle of on the way there. */
function shieldLane(way) {
  const both = [1, -1].map((s) => laneOf(way, s * SHIELD.aside, { shield: true, clearOf: SHIELD.aside - 1 })), stops = ({ room, hold }) => room[hold] >= SHIELD.aside - 1, least = ({ room, hold }) => Math.min(...room.slice(JOINS, hold + 1));
  const [a, b] = both;
  return stops(a) !== stops(b) ? (stops(a) ? a : b) : least(a) >= least(b) ? a : b;
}
/** The lane of `way` a stalker walks: its middle, or as near it as its legs have room, over a few points, and straight on at the wall. */
function straightOf(way) {
  const { out, breach } = middleOf(way), by = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
  const aside = (x, z, nx, nz) => { for (const half of LEGS_OUT) { const a = by.find((k) => laneAt(x + nx * k, z + nz * k, half, way.garage)); if (a !== undefined) return a; } return 0; };
  const off = out.map(({ x, z, nx, nz }, i) => (Math.abs(i - breach) <= Math.ceil(LEAP.from / STEP) + 1 ? 0 : aside(x, z, nx, nz)));
  const ease = (from, step) => { for (let i = from; i >= 0 && i < off.length; i += step) { const was = off[i - step] ?? 0, least = Math.abs(was) - STEP * LEAN / 2; if (least > Math.abs(off[i])) off[i] = Math.sign(was) * least; } };
  ease(1, 1); ease(off.length - 2, -1);
  const points = out.map(({ x, z, nx, nz }, i) => ({ x: x + nx * off[i], z: z + nz * off[i] }));
  stopShort(points);
  return { way, points, breach, hold: points.length, left: leftOf(points), rank: leftOf(out.slice(0, points.length)) };
}
/** Ends a lane `ends` short of the tower's foot: where a tank's ram comes to it, not its middle. */
function stopShort(points, ends = RAM) {
  const end = TOWN_FOOT + ends, out = ({ x, z }) => hypot2(x, z);
  while (out(points.at(-2)) < end) points.pop();
  const [a, b] = points.slice(-2);
  let t = 1;
  while (out({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }) < end && t > 0) t -= 0.05;
  points[points.length - 1] = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}
/** Whether a wall of light at `at`, held toward `to`, stands between whoever is behind it and each spot for a defence near by. */
function shut(at, to) {
  const long = hypot2(to.x - at.x, to.z - at.z), x = (to.x - at.x) / long, z = (to.z - at.z) / long, back = WALL.ahead * SMALLER + BARE.behind;
  return SPOTS.every((s) => { const dx = s.x - at.x, dz = s.z - at.z; return hypot2(dx, dz) > BARE.near || Math.abs(dx * z - dz * x) * back < (WALL.wide * SMALLER / 2) * (dx * x + dz * z + BARE.behind); });
}
/** Whether one who drives lane `points` goes by whoever stands at `at`, who wants so much room (`clear`), and never waits behind them (vehicles.js `held`). */
const goesBy = (points, at, clear) => points.every((p, i) => {
  const q = points[i + 1];
  if (!q) return true;
  const x = q.x - p.x, z = q.z - p.z, long = hypot2(x, z), dx = at.x - p.x, dz = at.z - p.z, on = (dx * x + dz * z) / long; // (from here to `q` it comes nearer by `long`)
  return long < 1e-6 || on < -clear.behind * SMALLER || on - long > clear.ahead * SMALLER || Math.abs(dx * z - dz * x) / long > clear.beside * SMALLER;
});
const lanes = new Map();
/** The lane a `kind` drives of way number `w` of `ways`, `i` of its squad; `follows`: one that comes behind a shield vehicle, on that one's own. */
export function laneFor(w, kind, i, follows = false, ways = WAYS) {
  const way = ways[w];
  const second = i === 4 || i === 6, aside = follows ? `behind ${i}` : kind === 'tank' ? LANES.tank[i] : kind === 'pack' ? `pack ${i}` : `${kind}${second ? ' after' : ''}`, key = `${way.garage ? 'by the garage ' : ''}${w} ${aside}`;
  if (!lanes.has(key)) lanes.set(key, kind === 'stalker' ? straightOf(way) : kind === 'shield' ? shieldLane(way) : follows ? laneOf(way, laneFor(w, 'shield', 0, false, ways).side * (SHIELD.aside + (i === 1 ? -LEE : LEE)), { shield: true, from: JOINS }) : kind === 'tank' ? laneOf(way, aside) : kind === 'pack' ? laneOf(way, LANES.pack[i], { half: HALF, corner: 0, ends: PACK_ENDS }) : laneOf(way, LANES[kind], { passed: PASSED, off: kind === 'flaktank' ? STANDS : SWINGS, ...(second && { last: () => laneFor(w, kind, 2, false, ways).hold - AFTER }) }));
  return lanes.get(key);
}
const GOLDEN = 0.618, within = ([a, b], k) => a + (b - a) * (k % 1);
/** How far short of the wall along `lane` the `i`th of squad `n` stops before a section that stands: where it first comes as near the wall, any of it, as HALTS says. */
export function halt({ points, breach, left }, i, n) {
  const off = within(HALTS.first, n * GOLDEN) + (i ? within(HALTS.more, (n + i) * GOLDEN) : 0), far = ({ x, z }) => offWall(x, z);
  const k = points.findIndex((p, j) => j > 0 && far(p) < off), [a, b] = [far(points[k - 1]), far(points[k])];
  return left[k - 1] - (left[k - 1] - left[k]) * Math.min(1, Math.max(0, (a - off) / (a - b))) - left[breach];
}

// ---------- in the fight ----------

const BY_GATE = new Set(WAYS_BY_GARAGE.filter(({ section, points, breach }) => section === GARAGE_GATE.section && Math.hypot(points[breach][0] - gateAt(GARAGE_GATE.side)[0], points[breach][1] - gateAt(GARAGE_GATE.side)[1]) < 12).map(({ points, breach }) => points[breach])); // the ways that go in by the Garage's gate
const SPIRE = 45; // units: how wide of the tower's spire a stalker comes down, which is no part of the ground as it is flown over (basestands.js createTops)
/** Your base as createVehicles' `ground`, `garage` whether it has one, broken or not: its `guns` (createBaseGuns'), and what stands in `sim.standing` as the fight begins. `gapes()`: whether the Garage's gate stands open to them. */
export function baseGround(sim, guns, garage = false, gapes = () => false) {
  const ways = garage ? WAYS_BY_GARAGE : WAYS;
  return {
    ways, lane: (w, kind, i, follows) => laneFor(w, kind, i, follows, ways), atGoal: JOBS[0], halt,
    marks: [...guns.guns.map(({ at, ship }) => ({ e: ship, kind: 'gun', at })), ...sim.standing.map((s) => ({ e: s, kind: s.stand.id === 'garage' ? 'garage' : s.stand.kind }))],
    closes: (way) => (way.section === GARAGE_GATE.section && BY_GATE.has(way.points[way.breach]) && gapes() ? null : sim.standing.find((s) => s.stand.at === `wall${way.section}`) ?? null),
    route: sim.terrain.wayTo, tall: (x, z) => Math.hypot(x, z) < SPIRE,
    jobOf: (kind, n) => (kind === 'siegegun' ? SHELLS : kind === 'stalker' ? HUNTS : JOBS[n % 3]),
    reached(ship) { ship.atTower ??= sim.time; },
  };
}
