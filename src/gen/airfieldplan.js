// The airfield (the planet fights design, §2): where one stands on a surface, in place of a generator among its targets, what
// of it is solid, and how a fighter goes from a shed or the apron to the strip, down it, up its ramp and off over the ground.
// Pure: the sim flies them (sim/airfield.js), the kit draws it to the same measures (gen/shipkit/airfield.js).
// In its own frame, in the world's units: x across it, y from the ground it stands on, -z the way they take off.
import { Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { onWay } from './baseberths.js';
import { CONVOY_VEHICLES, convoySiteSteps } from './convoys.js';
import { SURFACE } from './terrain.js';

/** From this sector, on this share of the planets of these biomes; ten fighters at the first, one more a sector, up to `most`. */
export const AIRFIELDS_FROM = 4, AIRFIELD_ODDS = 0.5, AIRFIELD_BIOMES = Object.freeze(['rocky', 'desert', 'ice']);
export const RESERVE = Object.freeze({ least: 10, most: 20 });
/** How many fighters an airfield at `sector` begins with. */
export const reserveAt = (sector) => Math.min(RESERVE.most, Math.max(RESERVE.least, RESERVE.least + Math.floor(sector) - AIRFIELDS_FROM));

/** The flat place it wants: this long and wide, its ground varying at most `relief` (the levelest first). */
export const PLACE = Object.freeze({ long: 170, wide: 64, relief: Object.freeze([9, 16, 24]) });
/** The strip: its middle at x, half as wide as `half`, its deck this high, from `back` to the foot of its ramp and on to the ramp's lip, `rise` higher. */
export const DECK = 5;
export const RUNWAY = Object.freeze({ x: 21, half: 11, back: 85, foot: -52, lip: -85, rise: 8 });
/** The three sheds, their mouths to the strip: how far back each is, and what each measures; the apron before them. */
export const SHEDS = Object.freeze([-16, 20, 56]);
export const SHED = Object.freeze({ mouth: -6, back: -32, half: 14, high: 15 });
/** Where fighters stand on the apron, between the mouths. */
export const STANDS = Object.freeze([2, 38]);
export const APRON = 2;
export const TOWER = Object.freeze({ x: -15, z: 79, r: 5, high: 38 });
export const TANKS = Object.freeze([[-26, -43], [-13, -43]]);
/**
 * Its anti-air guns, each on a mount built on to the deck: what it is, where, and from which sector it stands. All along the strip's far side, so that
 * the sheds shade whoever comes in low behind them.
 */
export const GUNS = Object.freeze([
  { role: 'flakbattery', x: 42.5, z: 73, from: 4 }, { role: 'popup', x: 42.5, z: -40, from: 4 },
  { role: 'popup', x: 42.5, z: 35, from: 9 }, { role: 'flakbattery', x: 42.5, z: -3, from: 12 },
].map(Object.freeze));
export const GUN_MOUNT = 9.5; // half as wide as it is
/** The guns of an airfield at `sector` (one before they begin, the encounters show's, as at the first). */
export const gunsAt = (sector) => GUNS.filter((g) => Math.max(sector, AIRFIELDS_FROM) >= g.from);

/** Where in its frame the middle of it is, for what aims at it: just inside the middle shed. */
export const MIDDLE = Object.freeze([-9, 10, 20]);

/** What of it is solid while it stands, and once it is down, as boxes [x, y, z, half x, half y, half z] in its frame. */
const { x: RX, half: RH, back, foot, lip, rise } = RUNWAY;
const FLOOR = [
  [1, DECK / 2 - 2, (back + foot) / 2, 32, DECK / 2 + 2, (back - foot) / 2],
  ...[0, 1, 2].map((i) => { const z = foot + ((lip - foot) * (i + 0.5)) / 3, y = DECK + (rise * (i + 0.5)) / 3; return [RX, y / 2 - 1, z, RH, y / 2 + 1, (foot - lip) / 6]; }),
];
export const STANDING = Object.freeze([
  ...FLOOR,
  ...SHEDS.map((z) => [(SHED.mouth + SHED.back) / 2, DECK + SHED.high / 2, z, (SHED.mouth - SHED.back) / 2, SHED.high / 2, SHED.half]),
  [TOWER.x, DECK + 14, TOWER.z, 3.4, 14, 3.4], [TOWER.x, DECK + 29, TOWER.z, 6, 3.4, 6],
  ...TANKS.map(([x, z]) => [x, DECK + 4, z, 5, 4.5, 5]),
].map(Object.freeze));
/** What of its guns' mounts is solid, standing or not. */
export const mountsAt = (sector) => gunsAt(sector).map(({ x, z }) => [x, DECK / 2 - 2, z, GUN_MOUNT, DECK / 2 + 2, GUN_MOUNT]);
export const RUINED = Object.freeze([
  ...FLOOR,
  ...SHEDS.map((z) => [(SHED.mouth + SHED.back) / 2 - 4, DECK + 3, z, 8, 3, SHED.half - 2]),
  [TOWER.x, DECK + 6, TOWER.z, 3.4, 6, 3.4],
].map(Object.freeze));

/** Its place on the ground: `(x, y, z)` of its own frame in the world, `at` `{ x, z, level, yaw }`. */
export function spotAt({ x: ox, z: oz, level, yaw }, x, y, z, out = new Vector3()) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return out.set(ox + x * c + z * s, level + y, oz - x * s + z * c);
}

// ---- Where it stands ----

const FIELD = 1330, GRID = 55, START_CLEAR = 480, SITE_GAP = 60, TURNS = 16;
const PADS = Object.freeze([-70, -35, 0, 35, 70]), PAD = Object.freeze({ radius: 44, rim: 34 });
const GUN_PADS = Object.freeze([70, 18, -34]), GUN_PADS_X = 20; // …and the ground levelled under its guns' mounts
/** The way off the ramp: so far they hug the ground, `over` it, looked at every `step`; what it may climb or drop in one; how wide it is kept clear. */
export const LANE = Object.freeze({ long: 240, step: 40, over: 13, slope: 11, wide: 14, clear: 38 });
const AFTER = Object.freeze([60, 120, 180]), AFTER_RISE = 34; // past its end nothing stands much higher for so far, where they fly by themselves

/** The highest ground across the lane so far past the lip, a little before and after it too. */
function highest(terrain, at, far) {
  let top = -Infinity;
  for (const d of [-18, 0, 18]) for (const x of [-LANE.wide, 0, LANE.wide]) { const p = spotAt(at, RX + x, 0, lip - far - d, _p); top = Math.max(top, terrain.surfaceAt(p.x, p.z)); }
  return top;
}
const _p = new Vector3();
/** How high they fly over the lane, every `step` from the lip on; null where the ground there would have them climb too hard or stands in the way after. */
function laneOver(terrain, at) {
  const high = [at.level + DECK + rise + 2];
  for (let far = LANE.step; far <= LANE.long; far += LANE.step) {
    const y = Math.max(highest(terrain, at, far) + LANE.over, high.at(-1) - LANE.slope);
    if (y > high.at(-1) + LANE.slope) return null;
    high.push(y);
  }
  return AFTER.every((far) => highest(terrain, at, LANE.long + far) < high.at(-1) + AFTER_RISE) ? high : null;
}

/** The ground's mean under it at (x, z) turned `yaw`, or null where it is wet or varies more than `relief`. */
function levelOf(terrain, x, z, yaw, relief) {
  const at = { x, z, level: 0, yaw }, liquid = terrain.plan.liquid?.level ?? -Infinity;
  let lo = Infinity, hi = -Infinity, sum = 0, n = 0;
  for (let u = -3; u <= 3; u++) for (let v = -1; v <= 1; v++) {
    const p = spotAt(at, (v * PLACE.wide) / 2, 0, (u * PLACE.long) / 6, _p), h = terrain.heightAt(p.x, p.z);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
    if (hi - lo > relief || lo < liquid + 3) return null;
    sum += h;
    n++;
  }
  return sum / n;
}

/**
 * The airfield's place on `terrain` (as yet unlevelled), clear of `sites`, of the circles `clear` and of the `start`: a site as
 * gen/sites.js makes them (kind 'airfield', its one target of that role), with `at` `{ x, z, level, yaw }` and `lane`, how high
 * they fly off it; or null where none fits. The levelest ground first.
 */
export function planAirfield(terrain, seed, { sites, clear = [], start }) {
  const r = createRng(seed).fork('airfield place'), taken = [...sites.flatMap((s) => s.clear), ...clear], cells = [];
  for (let x = -FIELD; x <= FIELD; x += GRID) for (let z = -FIELD; z <= FIELD; z += GRID) cells.push({ x: x + r.range(-0.5, 0.5) * GRID, z: z + r.range(-0.5, 0.5) * GRID, key: r.next(), turn: r.int(0, TURNS - 1) });
  cells.sort((a, b) => a.key - b.key);
  const free = (p, room) => taken.every((c) => Math.hypot(p.x - c.x, p.z - c.z) >= c.r + room);
  const near = cells.filter((c) => Math.hypot(c.x, c.z) <= FIELD && Math.hypot(c.x - start.x, c.z - start.z) >= START_CLEAR && free(c, PLACE.wide / 2 + PAD.rim + SITE_GAP));
  for (const relief of PLACE.relief) {
    for (const c of near) for (let k = 0; k < TURNS; k++) {
      const yaw = (((c.turn + k) % TURNS) * 2 * Math.PI) / TURNS, level = levelOf(terrain, c.x, c.z, yaw, relief);
      if (level === null) { if (k > 2) break; continue; } // (ground too broken whichever way it lies: most of it)
      const at = { x: c.x, z: c.z, level, yaw }, spot = (z, x = 0) => { const p = spotAt(at, x, 0, z); return { x: p.x, z: p.z }; };
      const pads = PADS.map((z) => ({ ...spot(z), radius: PAD.radius, rim: PAD.rim, level }));
      if (!pads.every((p) => free(p, PAD.radius + PAD.rim + SITE_GAP) && Math.hypot(p.x - start.x, p.z - start.z) > START_CLEAR)) continue;
      pads.push(...GUN_PADS.map((z) => ({ ...spot(z, GUN_PADS_X), radius: PAD.radius, rim: PAD.rim, level }))); // (within SITE_GAP of the others: nothing stands there)
      const way = Array.from({ length: LANE.long / LANE.step }, (_, i) => ({ ...spot(lip - LANE.step * (i + 1), RX), r: LANE.clear }));
      const end = spot(lip - LANE.long - AFTER.at(-1), RX);
      if (Math.max(Math.abs(end.x), Math.abs(end.z)) > SURFACE.half - 90 || !way.every((p) => free(p, LANE.clear))) continue;
      const lane = laneOver(terrain, at);
      if (!lane) continue;
      return {
        kind: 'airfield', nest: false, x: c.x, z: c.z, approach: 0, pads, clear: [...pads.map((p) => ({ x: p.x, z: p.z, r: p.radius + p.rim })), ...way],
        targets: [{ role: 'airfield', ...spot(MIDDLE[2], MIDDLE[0]), approach: -yaw, level }], pieces: [], guards: [], links: [], dome: null, at, lane,
      };
    }
  }
  return null;
}

/** What a planet may leave its fixed targets once an airfield and a convoy have taken theirs: fewer, and it has no airfield. */
const FIXED = 2;
/**
 * The sites and the convoy of a surface with an airfield (`siting`: see gen/sites.js planSites), the airfield last among them in place of one of the
 * generators, made in steps as `siteSteps` there; or null where it has none: not at this sector, on this ground or by the draw (`asked`: one wherever it fits), or no place for it.
 */
export function* fieldSiteSteps(terrain, seed, { roles, sector, start }, asked = false) {
  const i = roles.lastIndexOf('generator');
  if (i < 0 || sector < AIRFIELDS_FROM || !AIRFIELD_BIOMES.includes(terrain.plan.biome) || !(asked || createRng(seed).fork('airfield').chance(AIRFIELD_ODDS))) return null;
  const rest = roles.filter((_, k) => k !== i), { sites, convoy } = yield* convoySiteSteps(terrain, seed, { roles: rest, sector, start });
  const fixed = rest.length - (convoy ? CONVOY_VEHICLES : 0);
  if (convoy && fixed < FIXED || sites.reduce((n, s) => n + s.targets.length, 0) < fixed) return null;
  yield;
  const field = planAirfield(terrain, seed, { sites, clear: convoy?.clear, start });
  return field && { sites: [...sites, field], convoy };
}

// ---- How they leave it ----

export const OVER_DECK = 2.4;
const ROLLS = 14, JOINS = 24, LIP = 78, AWAY = 92; // a rolling ship's middle over the deck; how fast it comes out, joins the strip, leaves the ramp, and is let go
export const AHEAD_BY = 17; // two on their way are never nearer than this

/** The way of a fighter from shed `i`, or (from 3 on) stand `i - 3`, to where it flies by itself: keys for baseberths.js onWay. */
export function wayOff({ at, lane }, i) {
  const y = DECK + OVER_DECK, shed = i < SHEDS.length, z = shed ? SHEDS[i] : STANDS[i - SHEDS.length], out = -Math.sin(at.yaw), on = -Math.cos(at.yaw);
  const nose = at.yaw + Math.PI, side = at.yaw + Math.PI / 2; // (a heading of 0 looks along +z)
  const joins = Math.min(z - 18, z * 0.6 - 24), keys = [];
  const add = (p, v, yaw, takes) => {
    const last = keys.at(-1), q = spotAt(at, ...p), w = spotAt({ x: 0, z: 0, level: 0, yaw: at.yaw }, ...v);
    keys.push({ t: last ? last.t + (takes ?? (2 * q.distanceTo(last.p)) / (w.length() + last.v.length())) : 0, p: q, v: w, yaw });
  };
  add([shed ? SHED.back + 14 : APRON, y, z], [0, 0, 0], side);
  if (shed) add([SHED.mouth + 6, y, z], [ROLLS, 0, 0], side);
  else add([APRON + 4, y, z], [ROLLS * 0.6, 0, 0], side);
  add([RX, y, joins], [0, 0, -JOINS], nose);
  const climb = rise / (foot - lip), pace = (from) => Math.sqrt(JOINS ** 2 + ((LIP ** 2 - JOINS ** 2) * (joins - from)) / (joins - lip));
  add([RX, y, foot], [0, 0, -pace(foot)], nose);
  add([RX, y + rise, lip], [0, LIP * climb * 0.8, -LIP], nose);
  const n = lane.length - 1;
  for (let k = 1; k <= n; k++) {
    const speed = LIP + ((AWAY - LIP) * k) / n, slope = (lane[Math.min(n, k + 1)] - lane[k - 1]) / (LANE.step * (k < n ? 2 : 1));
    const p = spotAt(at, RX, 0, lip - LANE.step * k), last = keys.at(-1), d = Math.hypot(LANE.step, lane[k] - lane[k - 1]);
    keys.push({ t: last.t + d / speed, p: p.setY(lane[k]), v: new Vector3(out * speed, slope * speed, on * speed), yaw: nose });
  }
  return keys;
}

const _a = new Vector3(), _b = new Vector3(), _v = new Vector3(), LEAST = 0.6, table = new Map();
const LEVEL_LANE = Object.freeze({ at: Object.freeze({ x: 0, z: 0, level: 0, yaw: 0 }), lane: Object.freeze(Array(LANE.long / LANE.step + 1).fill(DECK + rise + 2)) });
/** Seconds after one set out from place `first` (see wayOff) that another may from `then`, so that they are never nearer than AHEAD_BY: told once, over level ground. */
export function waits(first, then) {
  const key = `${first} ${then}`;
  if (table.has(key)) return table.get(key);
  const a = wayOff(LEVEL_LANE, first), b = wayOff(LEVEL_LANE, then);
  let least = LEAST;
  for (let gap = Math.ceil(a.at(-1).t); gap >= LEAST && least === LEAST; gap -= 0.2) { // (the first gap from the longest down at which they would meet)
    for (let t = gap; t < a.at(-1).t; t += 0.1) {
      onWay(a, t, _a, _v);
      onWay(b, t - gap, _b, _v);
      if (_a.distanceTo(_b) >= AHEAD_BY) continue;
      least = gap + 0.2;
      break;
    }
  }
  table.set(key, least);
  return least;
}
