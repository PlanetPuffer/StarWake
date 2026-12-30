// The end of the rogues' space as a run brings it, for tests and tools (not a test file itself): the prison barge warned of, either over their shore, you
// climbing away from it, or in a space sector with none under it, you `at` a place in it.
import { SHORE } from '../src/gen/terrain.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { ROGUE_BOSS } from '../src/sim/roguecard.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { SOLO } from '../src/sim/sectormix.js';
import { ROGUE_HELD } from '../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';
import { shipGap } from '../src/sim/boss.js';

/** A sim of sector `sector`'s last fight there, its layout from `seed`; `alone`: no shore under it; `usual`: over an ordinary planet instead, for a usual `boss`; `more`: createSim options over those. */
export function rogueEnd({ seed = 1, sector = 5, side = 'compact', alone = false, boss = ROGUE_BOSS, usual = false, at = null, ...more } = {}) {
  const run = { ...createRun(seed, [], 'wayfarer', side, {}, 0), sector, sectorSeed: seed * 77 + 5, mix: SOLO, ...(usual ? {} : { territory: ROGUE_HELD, rogue: true }), planet: !alone, biome: usual ? 'desert' : alone ? null : SHORE, spaceWaves: alone ? null : 2, boss, twist: null, leg: alone ? 'space' : 'orbit' };
  const sim = createSim({ ...sectorOptions(run), tuning: { ...TUNING_DEFAULTS }, ...more });
  if (alone) {
    sim.step(DT, controls(sim));
    sim.phase = 'boss';
    sim.phaseTimer = 0.1;
    if (at) sim.player.flight.position.set(...at);
  }
  return sim;
}
export const armedAs = (level) => mergeLoadout({ primary: { id: 'pulse', level }, secondaries: [{ id: 'seeker', level }], shield: { id: 'standard', level }, modules: [] });

/** How far the hull of `boss` is from the nearest great piece or the hauler (below 0: into it), or `most` if farther. */
export function clearOfWrecks(sim, boss, most = 200) {
  const hauler = sim.gangs?.bulk;
  let least = hauler?.alive ? Math.min(most, shipGap(boss, hauler.flight.position, 1, hauler.radius + most) - hauler.radius) : most;
  for (const p of sim.greatPieces) {
    if (p.pos.distanceTo(boss.flight.position) > p.reach + boss.radius + most) continue;
    for (const s of p.spheres) least = Math.min(least, shipGap(boss, s.pos, 1, s.radius + least) - s.radius);
  }
  return least;
}
