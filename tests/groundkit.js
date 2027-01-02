// A surface leg for the tests of a Bloom pilot's own ground (see src/sim/landingforce.js).
import { Vector3 } from 'three';
import { DT, controls } from './simkit.js';
import { SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';

export const HOME = Object.freeze({ kind: 'yours', sides: ['compact'] });

/** A sector-`sector` surface leg of `side`'s in `territory`, its pilot invincible; `boss` null for one that ends there. */
export function groundSim({ seed = 1, sector = 6, side = 'bloom', territory = HOME, boss = 'carrier', brood = null, ship = {}, invincible = true } = {}) {
  const run = {
    ...createRun(seed, [], Object.keys(SHIPS)[0], side), sector, planet: true, leg: 'surface', spaceWaves: 1, twist: null, boss, territory,
    mix: territory.kind === 'yours' ? { kind: 'squadron', role: 'defence', wing: 0 } : { kind: 'solo' },
  };
  const options = sectorOptions(run);
  const sim = createSim({ ...options, sector: { ...options.sector, brood }, ship: { ...shipStats({ ...startingProgress(seed), side }), ...ship } });
  sim.invincible = invincible;
  return sim;
}

/** Down `ship` with one overwhelming shot: yours, or the attackers' at what is on your side. Returns the events. */
export function kill(sim, ship) {
  const events = [];
  ship.dmg.staying = null; // (one blow is to do it: nothing of its hardening, see parthold.js)
  const shot = ship.friendly ? { owner: 'enemy', side: 'compact', source: -1 } : { owner: 'player' };
  sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 4, 0)), vel: new Vector3(0, -420, 0), damage: 1e7, life: 1, radius: 0.6, ...shot });
  for (let i = 0; i < 30 && ship.alive; i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
