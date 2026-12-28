// A battle on the ground (src/sim/groundwar.js) for the tests and the tools: `warSim`, one a pilot has just flown down to.
import { createSim } from '../src/sim/world.js';
import { controls } from './simkit.js';
import { shipStats } from '../src/sim/progress.js';

/** The battle of `seed` at `sector`, `side` against the other navy, `role` as groundwar.js ROLES has them. */
export const warSim = ({ seed = 5, sector = 5, side = 'compact', role = 'push', biome = 'desert' } = {}) => createSim({
  seed, ship: shipStats({ ship: 'wayfarer', shipSeed: 0, fleet: {}, mastery: {}, side, standing: {} }), surface: { biome },
  sector: { number: sector, curve: sector, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0, front: { theirs: side === 'compact' ? 'hegemony' : 'compact', role } },
});

/** One with both armies whole and at it: twelve vehicles a side, each foremost tank with something to fire at. */
export function fullWar(seed, { DT = 1 / 60, seconds = 40 } = {}) {
  const sim = warSim({ seed, sector: 8 });
  sim.invincible = true;
  const { armies } = sim.groundFight;
  for (let i = 0; i < seconds / DT || armies.some((a) => a.driven.list.length < 12); i++) {
    if (i > 200 / DT) return null;
    for (const a of armies) for (const { ship } of a.driven.list) ship.dmg.hull = ship.dmg.hullMax;
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  return sim;
}
