// The nebula as a place, laid out by seed: great bodies of gas over a sea of cloud in one of six stands (a canyon, a giant, an arch, a lake
// in a ring of spires, a stair, a fallen one), a lane of open space through them marked by buoys, and in about one sector of three an old lighthouse beside it; in the others its beam is seen from afar. Plain numbers, for the sim and for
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
const GAS_OPEN = 300, GAS_START = 620; // how far gas stands off the lane's middle line, on past the edge too, and off the start
const SEA_OPEN = 220; // how far the sea stays under the lane
const VIEW = [1.15, 0.7], GREAT = 0.16, SKY = 0.12; // half the view as you come in (the tangents), and the least of it that is gas, and open sky over the sea
const ODDS = 1 / 3, TRIES = 80, TAU = Math.PI * 2;
const DEEP = 400; // how far under the sea a foot is
/** The gas's colours: the sea and the pillars' feet, their bodies, and the edges the great light catches; `against`: the light along the edge of an enemy far off, before gas as warm as an enemy's paint; `held`: how hard the gas behind a fight is kept from shining. */
export const COLOURS = Object.freeze([
  { name: 'teal and violet', sea: 0x1b8f9c, body: 0x7a4bb0, edge: 0xe8b09a, held: 1.6 },
  { name: 'blue and rose', sea: 0x2a5cb8, body: 0xb04a78, edge: 0xffc48a, held: 1.6, against: 0x66ccff },
  { name: 'green and amber', sea: 0x1f8a68, body: 0xa8663a, edge: 0xffe0a0, held: 3.2, against: 0x66ccff },
].map(Object.freeze));
const signOf = (r) => (r.chance(0.5) ? 1 : -1);
const mix = (a, b, t) => a + (b - a) * t;
const between = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How high the sea of cloud lies at (x, z). It opens round the planet you land on, where that would be under it. */
export const seaAt = ({ level, way, slope, open }, x, z) => (open && Math.hypot(x - open.x, z - open.z) < open.radius ? -Infinity : level + slope * (x * Math.sin(way) - z * Math.cos(way)));
/** How far `p` is from the gas of a pillar: a round body along its `spine`, `[x, y, z, half width]` each; under 0 inside it. */
export function offGas([x, y, z], { spine }) {
  let least = Infinity;
  for (let i = 1; i < spine.length; i++) {
    const a = spine[i - 1], b = spine[i], u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v + (z - a[2]) * w) / (u * u + v * v + w * w)));
    least = Math.min(least, Math.hypot(x - a[0] - u * t, y - a[1] - v * t, z - a[2] - w * t) - mix(a[3], b[3], t));
  }
  return least;
}
/** The view as you come in, facing -z, as shares of it: `{ gas, sky }`, the sky what neither gas nor the sea covers. */
export function viewOf({ pillars, sea }) {
  const wide = 24, high = 14, balls = pillars.flatMap(({ spine }) => spine.slice(1).flatMap((b, i) => [0.5, 1].map((t) => b.map((v, k) => mix(spine[i][k], v, t))))).filter((b) => b[2] < 0);
  let gas = 0, sky = 0;
  for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
    const x = ((i + 0.5) / wide * 2 - 1) * VIEW[0], y = (1 - (j + 0.5) / high * 2) * VIEW[1], long = Math.hypot(x, y, 1);
    const hit = balls.some((b) => { const on = (b[0] * x + b[1] * y - b[2]) / long; return on > 0 && Math.hypot(...b.slice(0, 3)) ** 2 - on * on < b[3] ** 2; });
    if (hit) gas++; else if (y * 6000 > seaAt(sea, x * 6000, -6000)) sky++;
  }
  return { gas: gas / (wide * high), sky: sky / (wide * high) };
}
/** How far `p` is from the lane's middle line. */
export const offLane = (p, { points }) => Math.min(...points.slice(1).map((b, i) => offLine(p, points[i], b)));

/** The lane, from where you come in to the arena's edge: its `points`, with its heading at each (`ways`, radians from -z toward +x). */
function laneOf(arena, first, bend, rise) {
  const n = 8, step = arena / n, points = [[0, 0, 0]], ways = [first];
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

/** A pillar on the sea at `[x, z]`, its top at `high`, half as wide as `wide` at its waist; `lean` how far its top stands off its foot; `head`: how wide its top is by its waist. */
function upright(r, sea, [x, z], high, wide, { lean = [0, 0], curl = 2, head = 1.25, n = 9 } = {}) {
  const low = seaAt(sea, x, z) - DEEP, turn = r.range(0, TAU), sway = wide * r.range(0.1, 0.35);
  return { spine: Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, by = t ** curl, s = Math.sin(t * Math.PI * 1.6) * sway;
    const w = wide * mix(mix(1.5, 1, between(0, 0.45, t)), head, between(0.5, 0.85, t)) * (i % n ? r.range(0.92, 1.08) : 1);
    return [x + lean[0] * by + Math.sin(turn) * s, mix(low, high - wide * head, t), z + lean[1] * by - Math.cos(turn) * s, w];
  }) };
}
/** An arch from the sea to the sea, its feet at `a` and `b` (`[x, z]`), its crown's middle at `crown`. */
function archOf(r, sea, a, b, crown, wide) {
  const n = 16, low = Math.min(seaAt(sea, ...a), seaAt(sea, ...b)) - DEEP, off = r.range(-0.12, 0.12);
  return { spine: Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, s = Math.sin(t * Math.PI), on = (1 - Math.cos(t * Math.PI)) / 2 + off * s * s;
    return [mix(a[0], b[0], on), mix(low, crown, s ** 0.8), mix(a[1], b[1], on), wide * mix(1.5, 0.85, s) * r.range(0.9, 1.1)];
  }) };
}

/**
 * The six ways the gas stands, each one great thing you would name it by. `lane(r)`: its first heading, its bend (+ to the right) and its rise;
 * `sea`: how high it lies and how it tilts; `great`: how many of its pillars, the first ones, it is not itself without; `gas(r, at, sea)`: its pillars, `at(along, side)` a place by the lane. All may come mirrored.
 */
const STANDS = Object.freeze({
  // Walls on both sides, deep over a far sea, that lean in until they meet overhead.
  canyon: { lane: (r) => [r.range(-0.25, 0), r.range(0.2, 0.55), r.range(-0.05, 0.08)], sea: { level: [-1500, -1150], slope: [0, 0.08] }, gas: (r, at, sea) => {
    const n = r.int(4, 5);
    return [-1, 1].flatMap((side) => Array.from({ length: n }, (_, i) => {
      const along = 350 + i * 800 + side * 130 + r.range(-90, 90), off = 1420 + r.range(-60, 90), foot = at(along, side * off), over = at(along, side * (off - 1150 * [0.1, 0.4, 0.95, n > 4 ? 0.95 : 0.1, 0.1][i] * r.range(0.85, 1.05)));
      return upright(r, sea, foot, i === n - 1 ? r.range(700, 1000) : r.range(1500, 1850), r.range(360, 440), { curl: 3.2, lean: [over[0] - foot[0], over[1] - foot[1]], head: 1.1 });
    }));
  } },
  // One as wide as the view, and the lane goes round it.
  giant: { great: 1, lane: (r) => [r.range(0.5, 0.7), r.range(-0.55, -0.2), r.range(-0.04, 0.12)], sea: { level: [-1000, -560], slope: [0.03, 0.12] }, gas: (r, at, sea) => {
    const wide = r.range(980, 1180), far = r.range(2300, 2600), a = r.range(-0.42, -0.3), on = (d, b) => [Math.sin(b) * d, -Math.cos(b) * d];
    return [upright(r, sea, on(far, a), r.range(1500, 1900), wide, { head: r.range(0.85, 1.15), n: 12 }), upright(r, sea, on(r.range(4300, 5200), r.range(0.4, 0.62)), r.range(500, 900), r.range(260, 340)), upright(r, sea, on(r.range(1500, 2200), r.range(2.6, 3.6)), r.range(600, 1100), r.range(300, 420))];
  } },
  // Two that lean together over the lane; now and then a second pair behind them.
  arch: { great: 1, lane: (r) => [r.range(-0.22, 0.16), r.range(-0.2, 0.35), r.range(-0.03, 0.08)], sea: { level: [-900, -620], slope: [0.02, 0.1] }, gas: (r, at, sea) => {
    const along = r.range(1900, 2300), half = r.range(1050, 1250), skew = r.range(-260, 260), two = r.chance(0.35);
    return [archOf(r, sea, at(along - skew, -half), at(along + skew, half), r.range(900, 1120), r.range(290, 360)),
      ...(two ? [archOf(r, sea, at(along + 1900, -half * 1.1), at(along + 2100, half * 0.9), r.range(1000, 1300), r.range(280, 330))] : [upright(r, sea, at(along + 2300, r.range(500, 750)), r.range(700, 1000), 300)]),
      upright(r, sea, at(r.range(2600, 3400), -r.range(2300, 2900)), r.range(500, 800), 330), upright(r, sea, at(-r.range(1500, 1900), r.range(-500, 500)), r.range(700, 1100), 400)];
  } },
  // A ring of slim spires round a still, clear lake of cloud, close under you.
  lake: { lane: (r) => [r.range(-0.75, 0.75), r.range(-0.8, 0.8), r.range(0, 0.06)], sea: { level: [-470, -380], slope: [0, 0.02] }, gas: (r, at, sea) => {
    const n = r.int(10, 12), { x, z, radius } = sea.lake, out = at(2500, 0), turn = Math.atan2(out[0] - x, z - out[1]) + Math.PI / n; // the lane leaves between two
    return Array.from({ length: n }, (_, i) => {
      const a = turn + ((i + r.range(-0.16, 0.16)) / n) * TAU, d = radius + 420 + r.range(-70, 120);
      return upright(r, sea, [x + Math.sin(a) * d, z - Math.cos(a) * d], r.range(750, 1350), r.range(210, 270), { head: r.range(0.4, 0.7), lean: [Math.sin(a) * 200, -Math.cos(a) * 200] });
    });
  } },
  // Steps across the whole view, from one that hardly leaves the sea to one over your head.
  stair: { lane: (r) => [r.range(-0.55, -0.3), r.range(-0.45, 0.15), r.range(0.02, 0.14)], sea: { level: [-1100, -760], slope: [0.06, 0.2] }, gas: (r, at, sea) => {
    const n = r.int(6, 8);
    return [...Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1), a = mix(-0.7, 0.66, t) + r.range(-0.03, 0.03), d = mix(4300, 2500, t) + r.range(-80, 80);
      return upright(r, sea, [Math.sin(a) * d, -Math.cos(a) * d], mix(-250, 1650, t ** 1.2), mix(330, 410, t), { head: 1.05 });
    }), upright(r, sea, [r.range(-900, 900), r.range(1700, 2300)], r.range(500, 900), 380)];
  } },
  // One that fell across the lane's way and lies in the sea, its stump behind it; it broke in two, and the lane runs through the break.
  fallen: { great: 2, lane: (r) => [r.range(-0.25, 0.25), r.range(-0.3, 0.3), r.range(0, 0.08)], sea: { level: [-780, -600], slope: [0, 0.06] }, gas: (r, at, sea) => {
    const wide = r.range(620, 760), far = r.range(2300, 2600), askew = r.range(0.3, 0.5), gap = GAS_OPEN + wide * 0.85, n = 8;
    const piece = (from, to, size) => ({ spine: Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, side = mix(from, to, t), [x, z] = at(far - side * askew, side), w = wide * size(t) * r.range(0.95, 1.05);
      return [x, seaAt(sea, x, z) + w * 0.5, z, w];
    }) });
    const root = -gap - r.range(1100, 1400), stump = at(far - root * askew + 500, root - wide * 1.5);
    return [piece(-gap, root, (t) => mix(0.72, 0.85, t)), piece(gap + 60, gap + r.range(1700, 2100), (t) => mix(0.72, 1.3, between(0.3, 0.8, t))),
      upright(r, sea, stump, r.range(350, 650), wide * 0.75, { head: 0.8 }),
      upright(r, sea, [r.range(-500, 300), -r.range(5200, 6200)], r.range(1100, 1600), 420), upright(r, sea, [r.range(900, 1700), r.range(1100, 1700)], r.range(700, 1100), 380)];
  } },
});

/** Whether a pillar stands in the planet you land on, or hides it from where you come in. */
function hides(pillar, planet) {
  if (!planet) return false;
  const far = Math.hypot(...planet.pos), steps = 40;
  if (offGas(planet.pos, pillar) < planet.radius) return true;
  for (let k = 0; (k / steps) * far < far - planet.radius; k++) if (offGas(planet.pos.map((v) => (v * k) / steps), pillar) < (planet.radius * k * 0.3) / steps) return true;
  return false;
}

/** Whether the ball `s` is within `room` of a body, or on the straight way to the planet you land on. */
const nearBody = ({ pos, radius }, room, { planet, bodies }) => Boolean(planet && offLine(pos, [0, 0, 0], planet.pos) < radius + WAY_OPEN) || bodies.some((b) => Math.hypot(...pos.map((v, k) => v - b.pos[k])) < b.radius + radius + room);

/** What is wrong with a layout, in words; empty if nothing is. `bodies`: `{ pos, radius }`, planets with their air and the star with its heat. */
export function nebulaFaults({ stand, lane, pillars, sea, lighthouse, buoys, arena, planet, bodies }) {
  const out = [], way = [...lane.points, beside(lane, arena * 1.5, 0), beside(lane, arena * 2, 0)];
  for (const [i, p] of pillars.entries()) {
    if (offGas(lane.points[0], p) < GAS_START || way.some((q) => offGas(q, p) < GAS_OPEN)) out.push(`pillar ${i} in the lane`);
    if (lighthouse?.parts.some((q) => offGas(q.pos, p) < q.reach)) out.push(`the lighthouse in pillar ${i}`);
    if (hides(p, planet)) out.push(`pillar ${i} at the planet`);
  }
  if (lane.points.some((q) => q[1] - seaAt(sea, q[0], q[2]) < SEA_OPEN)) out.push('the sea in the lane');
  if (lighthouse && Math.abs(Math.atan2(lighthouse.at[0], -lighthouse.at[2])) > 0.75) out.push('the lighthouse out of view');
  for (const s of [...(lighthouse?.parts.flatMap((p) => p.spheres) ?? []), ...buoys]) {
    if (offLane(s.pos, lane) - s.radius < LANE_HALF) out.push('a solid in the lane');
    if (Math.hypot(...s.pos) + s.radius > arena - 100) out.push('a solid at the edge');
    if (nearBody(s, buoys.includes(s) ? 20 : BODY_OPEN, { planet, bodies })) out.push('a solid by a body, or on the way to the planet');
  }
  if (lighthouse?.parts.some((p) => Math.hypot(...p.pos) - p.reach < START_OPEN)) out.push('the lighthouse by the start');
  if (pillars.length < (STANDS[stand].great ? 3 : 5)) out.push('too few pillars');
  if (buoys.length < 8) out.push('too few buoys');
  if (!out.length) { const { gas, sky } = viewOf({ pillars, sea }); if (gas < GREAT) out.push('nothing great ahead'); if (sky < SKY) out.push('no open sky'); }
  return out;
}

/** One layout from `r`; see planNebula. */
function layout(r, lit, stand, { arena, planet, bodies }) {
  const { lane: lie, sea: [level, slope], gas } = { ...STANDS[stand], sea: [STANDS[stand].sea.level, STANDS[stand].sea.slope] }, hand = signOf(r), [first, bend, rise] = lie(r);
  const sea = { level: r.range(...level), way: r.range(0, TAU), slope: r.range(...slope), open: null, lake: null };
  if (stand === 'lake') { const a = r.range(-0.5, 0.5), d = r.range(700, 950); sea.lake = { x: Math.sin(a) * d, z: -Math.cos(a) * d, radius: r.range(1450, 1650) }; }
  // Laid out with its great side on the left, and mirrored as a whole for the other hand.
  const turned = { ...sea, way: sea.way * hand, lake: sea.lake && { ...sea.lake, x: sea.lake.x * hand } }, plain = laneOf(arena, first, bend, rise), lane = laneOf(arena, first * hand, bend * hand, rise);
  const pillars = gas(r, (along, side) => { const [x, , z] = beside(plain, along, side); return [x, z]; }, sea).map(({ spine }) => ({ spine: spine.map(([x, ...rest]) => [x * hand, ...rest]) }))
    .filter((p, i) => i < (STANDS[stand].great ?? 0) || !hides(p, planet)); // one of a row may make way for the planet, its great one not
  if (planet && planet.pos[1] - planet.radius < seaAt(turned, planet.pos[0], planet.pos[2]) + 150) turned.open = { x: planet.pos[0], z: planet.pos[2], radius: planet.radius + 260 };
  const buoys = Array.from({ length: 7 }, (_, i) => [-1, 1].map((side) => {
    const [x, y, z] = beside(lane, 330 + i * ((arena - 560) / 6), side * (150 + i * 5));
    return { pos: [x, y - 110 + i * 8, z], radius: 7, side };
  })).flat().filter((b) => !nearBody(b, 20, { planet, bodies })); // the rows break off at a planet
  // Lightning, in one or two pillars ahead, down the side you see.
  const ahead = pillars.filter(({ spine }) => spine[0][2] < -600).slice(0, 4), struck = new Set([r.pick(ahead), ...(r.chance(0.4) ? [r.pick(ahead)] : [])]);
  const bolts = [...struck].map((p) => {
    const [from, to] = [0.9, 0.9 - r.range(0.2, 0.35)].map((t) => { const [x, y, z, w] = p.spine[Math.round(t * (p.spine.length - 1))], near = 1 - (w * 0.8) / Math.hypot(x, z); return [x * near, y, z * near]; });
    return { pillar: pillars.indexOf(p), from, to };
  });
  const beam = { way: r.range(0, TAU), up: r.range(0.05, 0.4) }, along = r.range(620, 1020), side = r.range(330, 450) * signOf(r), low = r.range(-240, 40), size = r.range(0.85, 1.25);
  const far = { toward: lane.ways[4] + r.range(-0.75, 0.75), away: r.range(5200, 8200), up: r.range(150, 900), beam };
  const [x, y, z] = beside(lane, along, side);
  return { arena, stand, lane, pillars, sea: turned, buoys, bolts, lighthouse: lit ? lighthouseOf([x, y + low, z], size, beam) : null, far: lit ? null : far, planet, bodies };
}

/**
 * The nebula of `plan` (planSector's): `{ colours, stand (one of the six), lane, pillars (each a `spine`, see offGas), sea (see seaAt; `lake`, its still part), buoys, bolts, lighthouse (or null), far (null with
 * one: where the lighthouse is that only its beam is seen of), solids }`. A faulty layout is drawn again.
 */
export function planNebula({ seed, arena, planets, star, descent }) {
  const r = createRng(seed).fork('places:nebula'), lit = r.next() < ODDS, colours = r.pick(COLOURS), stands = Object.keys(STANDS), first = r.int(0, stands.length - 1);
  const air = (p) => ({ pos: p.pos, radius: p.radius * ATMOSPHERE_SHELL }), bodies = [...planets.map(air), { pos: star.pos, radius: star.radius * 1.6 }];
  const about = { arena, bodies, planet: descent === null ? null : air(planets[descent]) };
  for (let i = 0; i < TRIES * stands.length; i++) { // the next of the stands where the planet leaves no room for one
    const place = layout(r.fork(`layout ${i}`), lit, stands[(first + Math.floor(i / TRIES)) % stands.length], about);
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
