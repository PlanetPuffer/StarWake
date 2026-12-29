// Which planet has a great walker (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1), and the beat it
// walks: a winding line over real ground gentle enough for the shape, clear of all that stands there, found by standing its gait on it.
// Drawn from streams of its own, once all else on the planet is placed, so nothing else of any planet changes.
import { createRng } from '../core/rng.js';
import { hypot2, hypot3 } from '../sim/hypot.js';
import { SURFACE } from './terrain.js';
import { createGait, placeGait } from './walkergait.js';
import { OWN_WALKER, WALKERS } from './walkerplan.js';

export const WALKER_FROM = 5;    // the first sector (its place on the curve) with one…
export const WALKER_ODDS = 0.5;  // …on this share of the surfaces that have no convoy
const GROUNDS = new Set(['forest']); // everywhere else they come at the head of an army alone (sim/warwalker.js)
/** The shapes the lot is drawn from on `biome`, in the order they are tried in. No gantry on ice: pale on snow it looks like a film's walker. Its share there goes to the others evenly. */
export const drawnOn = (biome) => (biome === 'ice' ? ICY : DRAWN);
const DRAWN = Object.freeze(['siege', 'gantry', 'keep']), ICY = Object.freeze(DRAWN.filter((id) => id !== 'gantry'));
const OWN = 0.5;                  // a side's own walker comes in this share of its meetings, the others in the rest evenly

export const BEAT = Object.freeze({ least: 500, most: 900, near: 600, far: 1200, targets: 450 }); // its length; how far it is from where you arrive; from every required target
export const STEP = 30;                   // it is stood this often along a beat
const LEAST = BEAT.least / STEP + 1, MOST = BEAT.most / STEP + 1;
const TRIES = 200;                 // middles tried
const TURNS = [0, 0.05, -0.05, 0.11, -0.11]; // how much it may turn from one place to the next, the straightest that will do
const EDGE = 300;                  // it keeps this far in from the arena's edge
const APART = 125;                 // its middle keeps this far off all that stands on the ground, its feet's reach
const LONG = 0.96;                 // and no leg is straighter than this, standing
const SIDE = 80;                   // the ground's slope is felt this far off its middle
const SWEEP = 12, LIFT = 0.22;     // stood anywhere on it, its gun turns full round over the ground lifted no more than this
const DEG = Math.PI / 180;

/** Whether `seed`'s surface at `sector` of a biome has a walker, if its ground has a beat for one. */
export function hasWalker(seed, sector, biome) {
  return sector >= WALKER_FROM && GROUNDS.has(biome) && createRng(seed).fork('walker').chance(WALKER_ODDS);
}

/** The shapes to look for a beat for in turn on `seed`'s surface of `biome`, `side`'s: the one its lot falls to, then the rest. */
export function shapesFor(seed, side, biome) {
  const drawn = drawnOn(biome), all = Object.keys(WALKERS), share = (id) => (id === OWN_WALKER[side] ? OWN : (1 - OWN) / (all.length - 1));
  const lost = all.filter((id) => !drawn.includes(id)).reduce((sum, id) => sum + share(id), 0) / drawn.length;
  let lot = createRng(seed).fork('walker shape').next(), first = drawn.at(-1);
  for (const id of drawn) if ((lot -= share(id) + lost) < 0) { first = id; break; }
  return [first, ...drawn.filter((id) => id !== first)];
}

/** Where on `beat` it is `along` it, into `out`: { x, z }. */
export function alongBeat({ places }, along, out) {
  const k = Math.max(0, Math.min(places.length - 1.001, along / STEP)), i = Math.floor(k), t = k - i, a = places[i], b = places[i + 1];
  out.x = a.x + (b.x - a.x) * t;
  out.z = a.z + (b.z - a.z) * t;
  return out;
}

/**
 * The beat of a walker for `seed` on `terrain`: the first of `shapes` (ids of WALKERS) the ground has one for: `{ id, places,
 * length }`, `places` ({ x, z, yaw }) STEP apart, each looking at the next (see alongBeat); null with none. `start` ({ x, z }) is where you arrive, `targets` ([{ x, z }]) the
 * required ones, `clear` ([{ x, z, r }]) all it keeps off.
 */
export function planBeat(terrain, seed, shapes, { start, targets, clear }) {
  for (const id of shapes) {
    const beat = beatFor(terrain, createRng(seed).fork(`walker beat ${id}`), id, { start, targets, clear });
    if (beat) return { id, ...beat };
  }
  return null;
}

/**
 * The way of a walker that marches with an army (sim/warwalker.js) along `road` ([{ x, z }], STEP apart, from where it comes to where it may go), as far as it can walk it, `least` places at least: the first of `shapes` that can, `{ id, places, length }` as planBeat's, or null.
 */
export function planMarch(terrain, shapes, road, least) {
  for (const id of shapes) {
    const stands = footing(terrain, id, middleOf(WALKERS[id])), places = [];
    for (let i = 0; i + 1 < road.length; i++) {
      const { x, z } = road[i], yaw = Math.atan2(x - road[i + 1].x, z - road[i + 1].z);
      if (!stands(x, z, yaw)) break;
      places.push({ x, z, yaw });
    }
    if (places.length >= least) return { id, places, length: (places.length - 1) * STEP };
  }
  return null;
}

/** The middle of the feet of `plan`, `[x, z]` on its body. */
const middleOf = ({ legs: { feet } }) => [0, 1].map((k) => feet.reduce((sum, foot) => sum + foot[k], 0) / feet.length);

/**
 * `(x, z, yaw) =>` whether walker `id` can stand and turn there on `terrain`, looking `yaw`. The slope under it is told from the middle of its feet, `[midX, midZ]`: left at 0, as a beat has it (beatFor),
 * the siege gun's ground seems the steeper the higher it lies, for its feet are not even round its body (docs/backlog.md: mending it there moves beats on forests).
 */
function footing(terrain, id, [midX, midZ] = [0, 0]) {
  const plan = WALKERS[id], g = createGait(plan), steep = Math.tan(plan.slope * DEG);
  const barrel = plan.barrel ? -(plan.guns[0].at[2] + plan.guns[0].mouths[0][2]) : 0;
  /** Whether the ground there holds its feet, looking `yaw`. */
  const holds = (x, z, yaw) => {
    placeGait(g, terrain.surfaceAt, x, z, yaw);
    let xx = 0, zz = 0, gx = 0, gz = 0;
    const L = plan.legs, n = g.legs.length;
    g.legs.forEach((leg, i) => { const fx = L.feet[i][0] - midX, fz = L.feet[i][1] - midZ; xx += fx * fx; zz += fz * fz; gx += leg.foot[1] * fx; gz += leg.foot[1] * fz; });
    gx /= xx; gz /= zz;
    if (hypot2(gx, gz) > steep || g.lifted > plan.rides) return false;
    for (let i = 0; i < n; i++) {
      const { foot, hip, ankle } = g.legs[i];
      if (terrain.liquidAt(foot[0], foot[2]) || hypot3(ankle[0] - hip[0], ankle[1] - hip[1], ankle[2] - hip[2]) > LONG * (L.thigh + L.shin)) return false;
    }
    return true;
  };
  return (x, z, yaw) => {
    // By the ground's slope first, which is cheap: two of its four sides may lie over a crack.
    const y = terrain.heightAt(x, z);
    let off = 0;
    for (let k = 0; k < 4; k++) if (Math.abs(terrain.heightAt(x + (k % 2 ? 0 : k - 1) * SIDE, z + (k % 2 ? k - 2 : 0) * SIDE) - y) > steep * SIDE) off++;
    if (off > 2) return false;
    for (let k = 0; k < (plan.ways ?? 1); k++) if (!holds(x, z, k === 0 ? yaw : yaw + (k * Math.PI) / plan.ways)) return false;
    for (let k = 0; barrel && k < SWEEP; k++) { // whichever way it turns there, room for its gun
      const a = (k / SWEEP) * 2 * Math.PI;
      if (terrain.heightAt(x + Math.sin(a) * barrel, z + Math.cos(a) * barrel) > g.pos[1] - 16 + barrel * Math.tan(LIFT)) return false;
    }
    return true;
  };
}

function beatFor(terrain, r, id, { start, targets, clear }) {
  const footed = footing(terrain, id);
  const inside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < SURFACE.half - EDGE && hypot2(x - start.x, z - start.z) >= BEAT.near
    && targets.every((t) => hypot2(x - t.x, z - t.z) >= BEAT.targets) && clear.every((c) => hypot2(x - c.x, z - c.z) >= c.r + APART);
  /** Whether it can stand and turn at (x, z), looking `yaw`, clear of all it keeps off. */
  const stands = (x, z, yaw) => inside(x, z) && footed(x, z, yaw);
  /** The place STEP on from `at` (`way` 1 ahead, -1 back), or null where it can go no farther. */
  const next = (at, way) => {
    for (const turn of TURNS) {
      const yaw = at.yaw + turn, x = at.x - way * Math.sin(yaw) * STEP, z = at.z - way * Math.cos(yaw) * STEP;
      if (stands(x, z, yaw)) return { x, z, yaw };
    }
    return null;
  };
  let best = null;
  for (let i = 0; i < TRIES; i++) {
    const a = r.range(0, Math.PI * 2), d = r.range(BEAT.near, BEAT.far), yaw = r.range(0, Math.PI * 2), mid = { x: start.x + Math.cos(a) * d, z: start.z + Math.sin(a) * d, yaw };
    if (!stands(mid.x, mid.z, yaw)) continue;
    const places = [mid];
    for (let on = mid, back = mid; (on || back) && places.length < MOST;) { // as far each way as it can
      if (on && (on = next(on, 1))) places.push(on);
      if (back && places.length < MOST && (back = next(back, -1))) places.unshift(back);
    }
    if (places.length < LEAST || (best && places.length <= best.length)) continue;
    best = places;
    if (best.length === MOST) break;
  }
  return best && { places: best, length: (best.length - 1) * STEP };
}
