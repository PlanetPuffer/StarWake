// Shared set-ups for the fleet battle's tests (see battlesim.test.js, battlemodel.test.js and fleetperf.test.js).
import { createSim } from '../src/sim/world.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { RANKS } from '../src/sim/ranks.js';
import { capitalPerks } from '../src/sim/capitalstate.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { OPENING_BAY } from '../src/sim/battle.js';
import { DT, controls } from './simkit.js';

/** Your ship flying for `side` at rank `rank` (its standing at that rank's threshold, so its perks are the rank's). */
export function flying(side, rank = 0) {
  const progress = startingProgress(1);
  const points = rank > 0 ? RANKS[rank - 1].at : 0;
  return shipStats({ ...progress, side, standing: points > 0 ? { ...progress.standing, [side]: { points } } : progress.standing });
}

/**
 * A fleet battle sector `number` of `seed`, in the battle arena, you flying for `side` (at `rank`) against `rival`:
 * as a run would build it (see run.js sectorOptions), your `squadron` (handskit.js matesAt) with you and `hires` (the same)
 * to hire, invincible unless `mortal`; `repairs`, the battle's own terms for them (see battlerepairs.js REPAIR_TERMS);
 * `broken`, the parts of your capital that are, and `levels`, those improved (see capitalstate.js), `own`, the upgrades only it has; `foes`, what is known of the rival's (capitalstate.js foesOf); `destroyers: false`, the navies leave theirs at home; `loadout`, what you fly with.
 */
export function battleSector({ seed = 3, number = 8, side = 'compact', rival = 'hegemony', rank = 0, mortal = false, squadron = [], hires = [], repairs, broken = [], levels = {}, own = [], foes = null, destroyers, loadout = mergeLoadout({}) } = {}) {
  const sim = createSim({
    seed, environment: 'belt', loadout, ship: flying(side, rank),
    sector: { number, boss: 'carrier', hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS, battle: { rival, repairs, destroyers }, territory: { kind: 'rival', sides: [rival], wing: 0 }, squadron, hires, yours: capitalPerks({ broken, levels, own }), foes },
  });
  sim.invincible = !mortal;
  return sim;
}

/** Your capital and the rival's in `sim`'s battle. */
export const capitalsOf = (sim) => {
  const ours = sim.capitals.find((c) => c.side === sim.ship.side), theirs = sim.capitals.find((c) => c.side !== sim.ship.side);
  return { ours, theirs };
};

/**
 * Step `seconds` holding your heading (or by `make`), handing `each` every event; stops early after the step in which
 * `each` returned true (every event of that step still handed on).
 */
export function fly(sim, seconds, each = () => false, make = () => controls(sim)) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, make());
    let done = false;
    for (const e of sim.drainEvents()) if (each(e) === true) done = true;
    if (done) return true;
  }
  return false;
}

/** `sim`'s battle flown past its opening (see world.js stepOpening): both capitals arrived, you launched from your bay. */
export function launched(sim) {
  fly(sim, CAPITAL_ARRIVAL + OPENING_BAY + 0.1);
  return sim;
}

/** The fleet ships of capital `cap` flying now. */
export const fleetOf = (sim, cap) => sim.enemies.filter((e) => e.alive && e.carrier === cap.id);
