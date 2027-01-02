// The nebula as a place, laid out by seed: pillars of gas over a sea of cloud, a lane of open space between them marked by buoys, and in
// about one sector of three an old lighthouse beside it; in the others its beam is seen from afar. Plain numbers, for the sim and for
// whoever draws it. Only the lighthouse, its ring and the buoys are solid (`solids`, balls): gas is not, and hides nobody. You come in at
// the middle, facing -z. Its draws are a stream of their own, so the rest of a seed stays as it is.
import { createRng } from '../../core/rng.js';
import { ATMOSPHERE_SHELL, thinned } from '../scene.js';
import { offLine } from '../roguespace.js';

/** Nothing solid stands this near the lane's middle line… */
export const LANE_HALF = 125;
/** …nor the lighthouse this near where you come in, where a station may stand too; nor its parts this near a planet's air or a star. */
export const START_OPEN = 420;
const BODY_OPEN = 260, WAY_OPEN = 60; // …and nothing this near the straight way to the planet you land on
const GAS_OPEN = 300, GAS_START = 620; // how far gas stands off the lane's middle line, and off the start, at the lane's height
const ODDS = 1 / 3, TRIES = 400, TAU = Math.PI * 2;
const FOOT = -1500; // the pillars' feet, under the sea
/** The gas's colours: the sea and the pillars' feet, their bodies, and the edges the great light catches. */
export const COLOURS = Object.freeze([
  { name: 'teal and violet', sea: 0x1b8f9c, body: 0x7a4bb0, edge: 0xe8b09a },
  { name: 'blue and rose', sea: 0x2a5cb8, body: 0xb04a78, edge: 0xffc48a },
  { name: 'green and amber', sea: 0x1f8a68, body: 0xa8663a, edge: 0xffe0a0 },
].map(Object.freeze));
/** How the pillars stand about the lane, each `[how far along it, how far to its side (+ right), how big]`; the gaps are for the seed to shift. */
const STANDS = Object.freeze({
  canyon: [[1250, -950, 1], [1550, 980, 0.95], [2700, -900, 0.9], [3000, 1000, 1], [4300, -700, 0.7], [4500, 800, 0.75], [-1500, 900, 1]],
  gate: [[1750, -860, 1.25], [1850, 880, 1.25], [4300, 250, 0.7], [3300, -2300, 0.8], [3400, 2400, 0.8], [-1700, -700, 0.9]],
  wall: [[950, 1150, 1], [1750, 1000, 1.15], [2600, 1050, 1], [3500, 900, 0.9], [4500, 500, 0.8], [3600, -2500, 0.7], [-900, 1500, 1]],
  ring: [[900, -1700, 0.9], [1900, -1800, 1], [3100, -1150, 1], [3700, 250, 1.1], [3000, 1500, 0.95], [1800, 1900, 1], [800, 1750, 0.85], [-1700, 0, 0.9]],
});
const signOf = (r) => (r.chance(0.5) ? 1 : -1);
const mix = (a, b, t) => a + (b - a) * t;
const between = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How high the sea of cloud lies at (x, z). It opens round the planet you land on, where that would be under it. */
export const seaAt = ({ level, way, slope, open }, x, z) => (open && Math.hypot(x - open.x, z - open.z) < open.radius ? -Infinity : level + slope * (x * Math.sin(way) - z * Math.cos(way)));
/** The pillar's middle and half width at height `y`: `{ x, z, wide }`; no width over its top. */
export function pillarAt({ foot, top, high, wide: [low, waist, head] }, y) {
  const t = Math.max(0, Math.min(1, (y - FOOT) / (high - FOOT))), dome = Math.max(0, (y - high + head * 1.1) / (head * 1.1));
  return { x: mix(foot[0], top[0], t), z: mix(foot[1], top[1], t), wide: mix(mix(low, waist, between(0, 0.5, t)), head, between(0.55, 0.88, t)) * Math.sqrt(Math.max(0, 1 - dome * dome)) };
}
/** How far `p` is from the lane's middle line. */
export const offLane = (p, { points }) => Math.min(...points.slice(1).map((b, i) => offLine(p, points[i], b)));

/** The lane, from where you come in to the arena's edge: its `points`, with its heading at each (`ways`, radians from -z toward +x). */
function laneOf(r, arena) {
  const first = r.range(-0.3, 0.3), bend = r.range(0.15, 0.55) * signOf(r), rise = r.range(-0.08, 0.12), n = 8, step = arena / n, points = [[0, 0, 0]], ways = [first];
  for (let i = 1; i <= n; i++) {
    const a = first + (bend * i) / n, [x, y, z] = points[i - 1];
    points.push([x + Math.sin(a) * step, y + rise * step, z - Math.cos(a) * step]); ways.push(a);
  }
  return { points, ways };
}

/** The place `along` the lane (past its end, straight on; behind, straight back) and `side` of it: `[x, y, z]`. */
function beside({ points, ways }, along, side) {
  const step = Math.hypot(points[1][0], points[1][2]), i = Math.max(0, Math.min(points.length - 2, Math.floor(along / step))), a = ways[i + 1], [x, y, z] = points[i], on = along - i * step;
  return [x + Math.sin(a) * on + Math.cos(a) * side, y + ((points[1][1] - points[0][1]) * Math.max(0, Math.min(along, step * (points.length - 1)) - i * step)) / step, z - Math.cos(a) * on + Math.sin(a) * side];
}

/** The lighthouse with its ring's middle at `at`, `size` times the draft's: `{ at, size, lamp, foot, beam, parts }`, a part `{ pos, reach, spheres }`. */
function lighthouseOf(at, size, beam) {
  const ball = (x, y, z, radius) => ({ pos: [at[0] + x * size, at[1] + y * size, at[2] + z * size], radius: radius * size });
  const tower = (from, to) => Array.from({ length: Math.floor((to - from) / 26) + 1 }, (_, i) => ball(0, from + i * 26, 0, 27));
  const round = (n, radius, wide, turn = 0) => Array.from({ length: n }, (_, k) => ball(Math.cos((k / n) * TAU + turn) * radius, 0, Math.sin((k / n) * TAU + turn) * radius, wide));
  const part = (y, spheres) => { const { pos } = ball(0, y, 0, 0); return { pos, spheres, reach: Math.max(...spheres.map((s) => Math.hypot(...s.pos.map((v, k) => v - pos[k])) + s.radius)) }; };
  const arms = [50, 72, 94, 146, 168].flatMap((far) => round(4, far, 10, 0.47)); // the trusses that hold the ring, and its docks
  return { at, size, lamp: ball(0, 370, 0, 0).pos, foot: ball(0, -260, 0, 0).pos, beam, parts: [part(275, tower(150, 400)), part(0, [...tower(-130, 130), ...round(32, 118, 13), ...arms]), part(-200, tower(-250, -140))] };
}

/** What is wrong with a layout, in words; empty if nothing is. `bodies`: `{ pos, radius }`, planets with their air and the star with its heat. */
export function nebulaFaults({ lane, pillars, lighthouse, buoys, arena, planet, bodies }) {
  const out = [];
  for (const [i, p] of pillars.entries()) {
    for (const q of [...lane.points, beside(lane, arena * 1.5, 0), beside(lane, arena * 2, 0)]) {
      const c = pillarAt(p, q[1]);
      if (Math.hypot(c.x - q[0], c.z - q[2]) - c.wide < (q === lane.points[0] ? GAS_START : GAS_OPEN)) { out.push(`pillar ${i} in the lane`); break; }
    }
    if (planet) { // it must be seen from where you come in
      const far = Math.hypot(planet.pos[0], planet.pos[2]), c = pillarAt(p, 0), d = Math.hypot(c.x, c.z), up = (planet.pos[1] / far) * d, here = pillarAt(p, up);
      const turn = Math.abs(Math.atan2(here.x * planet.pos[2] - here.z * planet.pos[0], here.x * planet.pos[0] + here.z * planet.pos[2]));
      if (d < far && here.wide > 0 && turn < Math.atan2(here.wide, d) + 0.3 * Math.atan2(planet.radius, far)) out.push(`pillar ${i} before the planet`);
    }
    for (const o of pillars.slice(0, i)) if (Math.hypot(p.foot[0] - o.foot[0], p.foot[1] - o.foot[1]) < (p.wide[1] + o.wide[1]) * 1.15) out.push(`pillar ${i} in another`);
  }
  for (const s of [...(lighthouse?.parts.flatMap((p) => p.spheres) ?? []), ...buoys]) {
    if (offLane(s.pos, lane) - s.radius < LANE_HALF) out.push('a solid in the lane');
    if (Math.hypot(...s.pos) + s.radius > arena - 100) out.push('a solid at the edge');
    if (planet && offLine(s.pos, [0, 0, 0], planet.pos) < s.radius + WAY_OPEN) out.push('a solid on the way to the planet');
    if (bodies.some((b) => Math.hypot(...s.pos.map((v, k) => v - b.pos[k])) < b.radius + s.radius + (buoys.includes(s) ? 20 : BODY_OPEN))) out.push('a solid by a body');
  }
  if (lighthouse?.parts.some((p) => Math.hypot(...p.pos) - p.reach < START_OPEN)) out.push('the lighthouse by the start');
  return out;
}

/** One layout from `r`; see planNebula. */
function layout(r, lit, stand, { arena, planet, bodies }) {
  const lane = laneOf(r, arena), hand = signOf(r), wind = r.range(0, TAU), lean = r.range(60, 420), tall = r.range(0.8, 1.2);
  const pillars = STANDS[stand].map(([along, side, size]) => {
    const [x, , z] = beside(lane, along + r.range(-220, 220), hand * side + r.range(-130, 130)), k = size * r.range(0.85, 1.12), a = wind + r.range(-0.5, 0.5), by = lean * r.range(0.6, 1.3);
    return { foot: [x, z], top: [x + Math.sin(a) * by, z - Math.cos(a) * by], high: 1450 * tall * size * r.range(0.72, 1.2), wide: [600 * k, r.range(300, 400) * k, r.range(380, 510) * k] };
  });
  const sea = { level: r.range(-880, -640), way: r.range(0, TAU), slope: r.range(0.03, 0.13), open: null };
  if (planet && planet.pos[1] - planet.radius < seaAt(sea, planet.pos[0], planet.pos[2]) + 150) sea.open = { x: planet.pos[0], z: planet.pos[2], radius: planet.radius + 260 };
  const buoys = Array.from({ length: 7 }, (_, i) => [-1, 1].map((side) => {
    const [x, y, z] = beside(lane, 330 + i * ((arena - 560) / 6), side * (150 + i * 5));
    return { pos: [x, y - 110 + i * 8, z], radius: 7, side };
  })).flat();
  // Lightning, in one or two pillars ahead, down the side you see.
  const ahead = pillars.filter((p) => p.foot[1] < -600).slice(0, 4), struck = new Set([r.pick(ahead), ...(r.chance(0.4) ? [r.pick(ahead)] : [])]);
  const bolts = [...struck].map((p) => {
    const ends = [p.high - p.wide[2] * 0.7, p.high * r.range(0.15, 0.4)].map((y) => { const c = pillarAt(p, y), d = Math.hypot(c.x, c.z), near = 1 - (c.wide * 0.8) / d; return [c.x * near, y, c.z * near]; });
    return { pillar: pillars.indexOf(p), from: ends[0], to: ends[1] };
  });
  const beam = { way: r.range(0, TAU), up: r.range(0.05, 0.4) }, along = r.range(620, 1020), side = r.range(330, 450) * signOf(r), low = r.range(-240, 40), size = r.range(0.85, 1.25);
  const far = { toward: lane.ways[4] + r.range(-0.75, 0.75), away: r.range(5200, 8200), up: r.range(150, 900), beam };
  const [x, y, z] = beside(lane, along, side);
  return { arena, stand, lane, pillars, sea, buoys, bolts, lighthouse: lit ? lighthouseOf([x, y + low, z], size, beam) : null, far: lit ? null : far, planet, bodies };
}

/**
 * The nebula of `plan` (planSector's): `{ colours, stand (how its pillars are set), lane, pillars, sea, buoys, bolts, lighthouse (or null), far (null with
 * one: where the lighthouse is that only its beam is seen of), solids }`. A faulty layout is drawn again.
 */
export function planNebula({ seed, arena, planets, star, descent }) {
  const r = createRng(seed).fork('places:nebula'), lit = r.next() < ODDS, colours = r.pick(COLOURS), stand = r.pick(Object.keys(STANDS));
  const air = (p) => ({ pos: p.pos, radius: p.radius * ATMOSPHERE_SHELL }), bodies = [...planets.map(air), { pos: star.pos, radius: star.radius * 1.6 }];
  const about = { arena, bodies, planet: descent === null ? null : air(planets[descent]) };
  for (let i = 0; i < TRIES; i++) {
    const place = layout(r.fork(`layout ${i}`), lit, stand, about);
    if (nebulaFaults(place).length) continue;
    return { ...place, colours, draws: i + 1, solids: [...(place.lighthouse?.parts.flatMap((p) => p.spheres) ?? []), ...place.buoys] };
  }
  throw new Error(`no nebula for seed ${seed}`);
}

/** `plan` with its nebula as `place`: its rocks and derelicts out of the lane and off what is solid. Its fog and cloud banks stay, for the picture to take the place of. */
export function asNebula(plan) {
  const place = planNebula(plan);
  const kept = ({ pos, radius }) => offLane(pos, place.lane) - radius >= LANE_HALF && place.solids.every((s) => Math.hypot(...pos.map((v, k) => v - s.pos[k])) > radius + s.radius + 40);
  return { ...thinned(plan, kept), place };
}
