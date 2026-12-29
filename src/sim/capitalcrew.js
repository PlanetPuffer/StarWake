// The small craft of an improved capital, all by themselves (docs/superpowers/specs/2026-12-23-capital-tab-design.md, "A third
// improvement for each part"): the flares it throws (capitalflares.js), the drones that mend it (menddrones.js) and its
// salvage tug (salvagetug.js). What of theirs is out is listed in `cap.crew`; none of it is solid.
import { createFlares } from './capitalflares.js';
import { arriving } from './hyperspace.js';
import { createDrones } from './menddrones.js';
import { createTug } from './salvagetug.js';

/**
 * `cap`'s, by `has` (`{ flares, drones, tug }`: capitalstate.js capitalPerks). `world`: `{ sim, emit, newId(), home }` (`home`: see createTug). `step(dt)`
 * each step, after the capitals'; `fell(ship, wreck)` for each ship destroyed, whose wreck nothing else has.
 */
export function createCrew(cap, has, world) {
  const flares = has.flares ? createFlares(cap, world) : null, drones = has.drones && cap.parts ? createDrones(cap, world) : null, tug = has.tug ? createTug(cap, world) : null;
  let fallen = false;
  return {
    step(dt) {
      if (arriving(cap)) return;
      if (!cap.alive || cap.core || (cap.crippled && !cap.battle)) { // it falls (a raid's, dead in space), and all of them with it
        if (!fallen) tug?.lost();
        fallen = true;
        cap.crew.length = 0;
        tug?.step(dt); // its wrecks fade
        return;
      }
      flares?.step(dt);
      drones?.step(dt);
      tug?.step(dt);
      for (let i = cap.crew.length - 1; i >= 0; i--) if (!cap.crew[i].alive) cap.crew.splice(i, 1);
    },
    fell(ship, wreck) { if (!fallen) tug?.fell(ship, wreck); },
  };
}
