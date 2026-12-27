// The wreck drones, the Starwake's second relic (the story design, "The relics"): with it fitted the crew at a wreck
// leaves its work as you come near, hurt and left alone, flies to your ship and mends its hull. What they do is here,
// `sim.wreckCrews`; the drones are only drawn (render/drones.js), so nothing can aim at one or hit it. It draws nothing
// from any stream. Without the relic there is none of it.
import { createMending } from './mending.js';

/** They come when you are this near a wreck's nearest part, and stay with you till you are this far from it… */
export const CALL = 150, HOLD = 260;
/** …are this many seconds on the way, there or back… */
export const FLY = 2;
/** …and one crew mends this share of your hull a sector. */
export const MOST = 0.15;

/** How far `at` is from wreck `w`, one of the world's derelictHulks. */
function away(w, at) {
  let near = Infinity;
  for (const s of w.spheres) near = Math.min(near, s.pos.distanceTo(at) - s.radius);
  return near;
}

/**
 * The crews of `sim`'s wrecks: `at`, the place in `sim.derelictHulks` of the wreck whose crew is with you or on its way,
 * or null; `out[w]`, how far each is from its wreck to you, 0 to 1; `given[w]`, the share of your hull it has mended. `before`: what those crews gave
 * in the sector's legs already flown (`gave()` then), by their wreck's seed: a leg has a sim of its own. The first time in a run that one is at your hull it
 * says so (`emit` a `crewMend`). Stepped with the world; one crew comes at a time.
 */
export function createWreckCrews(sim, { emit, before = {} }) {
  const wrecks = sim.derelictHulks, out = wrecks.map(() => 0), given = wrecks.map((w) => before[w.seed] ?? 0), hull = createMending(sim.player);
  const fresh = (w) => given[w] < MOST - 1e-9;
  const crews = {
    at: null, out, given,
    gave: () => ({ ...before, ...Object.fromEntries(wrecks.map((w, i) => [w.seed, given[i]])) }),
    step(dt) {
      const { player } = sim, { dmg } = player, you = player.flight.position;
      const calm = hull.calm(dt) && player.alive && !player.landing && dmg.hull < dmg.hullMax;
      if (crews.at !== null && !(calm && fresh(crews.at) && away(wrecks[crews.at], you) <= HOLD)) crews.at = null;
      if (crews.at === null && calm) {
        let near = CALL;
        for (let w = 0; w < wrecks.length; w++) {
          const far = fresh(w) ? away(wrecks[w], you) : Infinity;
          if (far > near) continue;
          crews.at = w;
          near = far;
        }
      }
      for (let w = 0; w < out.length; w++) out[w] = Math.min(1, Math.max(0, out[w] + (w === crews.at ? dt : -dt) / FLY));
      if (crews.at === null || out[crews.at] < 1) return;
      given[crews.at] += hull.mend(dt, (MOST - given[crews.at]) * dmg.hullMax) / dmg.hullMax;
      if (sim.said.includes('crew')) return;
      sim.said.push('crew');
      emit({ type: 'crewMend' });
    },
  };
  return crews;
}
