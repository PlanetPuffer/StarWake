// Which ocean has a diving warship (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The diving warship"), and the
// closed loop it sails: an oval over water deep enough to hide it. Drawn from streams of its own, once all else on the planet is
// placed, so nothing else of any planet changes.
import { createRng } from '../core/rng.js';
import { hypot2 } from '../sim/hypot.js';
import { DIVER } from './diverplan.js';
import { SURFACE } from './terrain.js';
import { BEAT, WALKER_FROM } from './walkerpath.js';

export const DIVER_ODDS = 0.65; // the share of the oceans that would have one; a third have no loop for it, so rather under one in two does

/** Its loop: half as long and as wide as this, nowhere bent tighter than `bend` round, over a floor at least `deep` under the water, `off` any island. */
export const LOOP = Object.freeze({ long: Object.freeze([130, 340]), wide: Object.freeze([130, 240]), bend: 110, deep: DIVER.sink + DIVER.keel + 6, off: 100 });
const PLACES = 40;      // the loop is felt at so many places…
const ROUND = 8;        // …each so many ways round
const TRIES = 3000;     // ovals tried
const EDGE = 200;       // it keeps this far in from the arena's edge
const HULL = [-DIVER.long / 2, -DIVER.long / 4, DIVER.long / 4, DIVER.long / 2], BEAM = DIVER.beam / 2 + 3; // where its hull is felt, along it and across
const APART = DIVER.radius + 20; // and its middle this far off all that stands in the sea

/** Whether `seed`'s surface at `sector` of a biome has a warship, if its sea has a loop for one: from the walkers' first sector, on DIVER_ODDS of the oceans. */
export const hasDiver = (seed, sector, biome) => sector >= WALKER_FROM && biome === 'ocean' && createRng(seed).fork('diver').chance(DIVER_ODDS);

/** Where `loop` has it at `a` round it (radians), into `out`: { x, z, yaw, pace }, looking the way it sails, `pace` how far it sails a radian there. */
export function onLoop(loop, a, out) {
  const c = Math.cos(loop.turn), s = Math.sin(loop.turn), u = Math.cos(a) * loop.long, v = Math.sin(a) * loop.wide;
  const du = -Math.sin(a) * loop.long, dv = Math.cos(a) * loop.wide, dx = (du * c - dv * s) * loop.way, dz = (du * s + dv * c) * loop.way;
  out.x = loop.x + u * c - v * s;
  out.z = loop.z + u * s + v * c;
  out.pace = hypot2(dx, dz);
  out.yaw = Math.atan2(-dx, -dz);
  return out;
}

/**
 * The loop of a warship for `seed` on `terrain`: `{ x, z, long, wide, turn, way, from, places }`, `from` where on it (radians) it begins and `places` ([{ x, z }])
 * felt along it; null with none. `start` ({ x, z }) is where you arrive, the loop's nearest place `BEAT.near` to `BEAT.far` from it; `targets`
 * ([{ x, z }]) the required ones, `clear` ([{ x, z, r }]) all it keeps off.
 */
export function planLoop(terrain, seed, { start, targets, clear }) {
  if (!terrain.plan.liquid) return null;
  const r = createRng(seed).fork('diver loop'), water = terrain.plan.liquid.level, at = {};
  const deep = (x, z) => terrain.heightAt(x, z) <= water - LOOP.deep;
  /** Whether it can sail over (x, z), looking `yaw`: water under all of it, and no land round it. */
  const sails = ({ x, z, yaw }) => {
    if (Math.max(Math.abs(x), Math.abs(z)) > SURFACE.half - EDGE || !deep(x, z)) return false;
    if (targets.some((t) => hypot2(x - t.x, z - t.z) < BEAT.targets) || clear.some((c) => hypot2(x - c.x, z - c.z) < c.r + APART)) return false;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const d of HULL) for (const w of [-BEAM, BEAM]) if (!deep(x + s * d + c * w, z + c * d - s * w)) return false;
    for (let k = 0; k < ROUND; k++) {
      const a = (k / ROUND) * 2 * Math.PI;
      for (const d of [LOOP.off / 2, LOOP.off]) if (terrain.heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) > water) return false;
    }
    return true;
  };
  for (let i = 0; i < TRIES; i++) {
    const a = r.range(0, Math.PI * 2), d = r.range(BEAT.near, BEAT.far + LOOP.long[0]), wide = r.range(...LOOP.wide), long = Math.max(wide, Math.min(r.range(...LOOP.long), wide * wide / LOOP.bend));
    const loop = { x: start.x + Math.cos(a) * d, z: start.z + Math.sin(a) * d, long, wide, turn: r.range(0, Math.PI), way: r.chance(0.5) ? 1 : -1, from: r.range(0, Math.PI * 2) };
    const places = [];
    let near = Infinity;
    for (let k = 0; k < PLACES; k++) {
      const { x, z } = onLoop(loop, (((k * 7) % PLACES) / PLACES) * 2 * Math.PI, at); // (one far from the last: what stops it is found sooner)
      near = Math.min(near, hypot2(x - start.x, z - start.z));
      if (near < BEAT.near || !sails(at)) break;
      places.push({ x, z });
    }
    if (places.length === PLACES && near <= BEAT.far) return { ...loop, places };
  }
  return null;
}
