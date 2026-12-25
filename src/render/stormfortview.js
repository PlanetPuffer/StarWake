// How a Storm Fort's fittings stand (docs/superpowers/specs/2026-12-25-storm-fort-design.md), for warshipview.js: what its
// coils, furnace and rim glow, and whether a dart lies in each spear gun, from the sim's (sim/stormfortfight.js).
import { BOLT } from '../sim/stormfortfight.js';

const REST = 0.16; // its lamps glow so much at rest

/** How far coil `part` of `host` is charged, 0 to 1: up as it lays its gas, full as its bolt goes, and down again. */
function charge(host, part) {
  let most = 0;
  for (const b of host.ai.bolts) if (b.part === part) most = Math.max(most, b.t < 0 ? 1 + b.t / (BOLT.grow + BOLT.hold) : 1 - b.t / BOLT.fades);
  return most;
}

/** The Storm Fort `host`'s `fittings` (warship.js, by name) this frame, and those of its parts, `rows` (warshipview.js). */
export function poseStormfort(fittings, rows, host) {
  for (const { part, state } of rows) {
    if (part.role === 'stormcoil') state.heat = part.alive ? REST + (1 - REST) * charge(host, part) : 0;
    else if (part.role === 'speargun') state.spent = part.ai.reload > 0 ? 1 : 0;
  }
  fittings.furnace.heat = fittings.rim.heat = REST;
}
