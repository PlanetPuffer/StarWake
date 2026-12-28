// Which planet has a sky fortress (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The sky fortress"), and the slow
// loop it drifts round, over everything solid. Drawn from streams of its own, once all else on the planet is placed, so
// nothing else of any planet changes.
import { createRng } from '../core/rng.js';
import { hypot2 } from '../sim/hypot.js';
import { onLoop } from './diverloop.js';
import { FORT } from './fortplan.js';
import { GAS, SURFACE } from './terrain.js';
import { BEAT, WALKER_FROM } from './walkerpath.js';

const SKIES = new Set(['city', 'lava', GAS]);
export const FORT_ODDS = 0.5; // the share of these that would have one

/** Its loop: half as long and as wide as this, nowhere bent tighter than `bend` round. It hangs so high that, its fans gone and `sunk` lower, it is `clear` over all that stands under it and `under` over the bare ground, room to come up at its core from below, and `over` its back there is room under the ceiling. */
export const LOOP = Object.freeze({ long: Object.freeze([90, 260]), wide: Object.freeze([90, 190]), bend: 90, sunk: 90, clear: 40, under: 130, over: 90 });
const LEANS = 8;        // listing, its keel comes down so much more
const PLACES = 40;      // the loop is felt at so many places…
const UNDER = Object.freeze([[0, 0], ...[[70, 6], [140, 12]].flatMap(([d, n]) => Array.from({ length: n }, (_, i) => [d * Math.cos((i * 2 * Math.PI) / n), d * Math.sin((i * 2 * Math.PI) / n)]))]); // …at these spots under it
const REACH = 145;      // all of it lies within this of its middle
const TRIES = 400;      // ovals tried
const EDGE = 250;       // it keeps this far in from the arena's edge

/** Whether `seed`'s surface at `sector` of a biome has a fortress, if there is a loop for one: from the walkers' first sector, on FORT_ODDS of them. */
export const hasFort = (seed, sector, biome) => sector >= WALKER_FROM && SKIES.has(biome) && createRng(seed).fork('fort').chance(FORT_ODDS);

/** Which navy built the one `side` flies: its own, or, a rogue's having been taken, either's. */
export const builderOf = (seed, side) => (side === 'hegemony' || side === 'compact' ? side : createRng(seed).fork('fort builder').chance(0.5) ? 'hegemony' : 'compact');

/**
 * The loop of a fortress for `seed` on `terrain`: `{ x, z, long, wide, turn, way, from, places, y }` (see diverloop.js onLoop), `y` how high its fans turn at,
 * `places` ([{ x, z }]) felt along it; null with none. `start` ({ x, z }) is where you arrive, the loop's nearest place `BEAT.near` to `BEAT.far` from
 * it; `targets` ([{ x, z }]) the required ones; `solid` ([{ x, z, r, top }]) all that stands or hangs there.
 */
export function planFortLoop(terrain, seed, { start, targets, solid }) {
  const r = createRng(seed).fork('fort loop'), at = {}, highest = terrain.ceiling - LOOP.over - FORT.top - LOOP.sunk - LOOP.clear - LEANS - FORT.keel; // what lies under it is no higher
  for (let i = 0; i < TRIES; i++) {
    const a = r.range(0, Math.PI * 2), d = r.range(BEAT.near, BEAT.far + LOOP.long[0]), wide = r.range(...LOOP.wide), long = Math.max(wide, Math.min(r.range(...LOOP.long), wide * wide / LOOP.bend));
    const loop = { x: start.x + Math.cos(a) * d, z: start.z + Math.sin(a) * d, long, wide, turn: r.range(0, Math.PI), way: r.chance(0.5) ? 1 : -1, from: r.range(0, Math.PI * 2) };
    const places = [];
    let near = Infinity;
    for (let k = 0; k < PLACES; k++) {
      const { x, z } = onLoop(loop, (((k * 7) % PLACES) / PLACES) * 2 * Math.PI, at); // (one far from the last: what stops it is found sooner)
      near = Math.min(near, hypot2(x - start.x, z - start.z));
      if (near < BEAT.near || Math.max(Math.abs(x), Math.abs(z)) > SURFACE.half - EDGE || targets.some((t) => hypot2(x - t.x, z - t.z) < BEAT.targets)) break;
      places.push({ x, z });
    }
    if (places.length < PLACES || near > BEAT.far) continue;
    const top = topUnder(terrain, places, solid, highest);
    if (top <= highest) return { ...loop, places, y: top + FORT.keel + LEANS + LOOP.clear + LOOP.sunk };
  }
  return null;
}

/** How high the highest thing under a fortress at any of `places` is, the ground counted as so much higher as it is to hang higher over it; as soon as it is over `most`, that. */
function topUnder(terrain, places, solid, most) {
  let top = -Infinity;
  for (const s of solid) {
    if (s.top <= top || !places.some((p) => hypot2(p.x - s.x, p.z - s.z) < s.r + REACH)) continue;
    if ((top = s.top) > most) return top;
  }
  for (const p of places) for (const [dx, dz] of UNDER) if ((top = Math.max(top, terrain.surfaceAt(p.x + dx, p.z + dz) + LOOP.under - LOOP.clear)) > most) return top;
  return top;
}
