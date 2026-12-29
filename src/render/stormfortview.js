// How a Storm Fort's fittings stand (docs/superpowers/specs/2026-12-25-storm-fort-design.md), for warshipview.js: what its
// coils, furnace and rim glow, whether a dart lies in each spear gun and a rod in each cradle, from the sim's (sim/stormfortfight.js).
import { rodGone } from '../sim/stormwall.js';
import { CRADLES } from '../gen/warships/stormfort.js';
import { BOLT, PULSE, PULSE_LASTS, SURGE } from '../sim/stormfortfight.js';

const REST = 0.16; // its lamps glow so much at rest

/** How far coil `part` of `host` is charged, 0 to 1: up as it lays its gas, full as its bolt goes, and down again. */
function charge(host, part) {
  let most = 0;
  for (const b of host.ai.bolts) if (b.part === part && b.of === BOLT) most = Math.max(most, b.t < 0 ? 1 + b.t / (BOLT.grow + b.hold) : 1 - b.t / BOLT.fades);
  for (const s of host.ai.thunder?.strikes ?? []) if (s.part === part || s.great) most = Math.max(most, s.t < 0 ? 1 + s.t / s.tell : 1 - s.t / s.fades);
  return most;
}

/** The Storm Fort `host`'s `fittings` (warship.js, by name) this frame, and those of its parts, `rows` (warshipview.js). */
export function poseStormfort(fittings, rows, host) {
  const rest = host.ai.spent > 0 ? 0 : REST; // spent, it is dark
  for (const { part, state } of rows) {
    if (part.role === 'stormcoil') state.heat = part.alive ? rest + (1 - rest) * charge(host, part) : 0;
    else if (part.role === 'speargun') state.spent = part.ai.reload > 0 ? 1 : 0;
  }
  CRADLES.forEach(({ third }, i) => {
    const wall = host.ai.walls.find((w) => w.cradles.includes(i));
    fittings[`cradle-${i + 1}`].spent = wall ? Number(rodGone(wall, wall.cradles.indexOf(i))) : Number(host.ai.cradles[third] > 0);
  });
  const { surge, pulse } = host.ai, swell = !pulse ? 0 : pulse.t < 0 ? 1 + pulse.t / PULSE.tell : Math.max(0, 1 - pulse.t / PULSE_LASTS), run = !surge ? 0 : surge.t < 0 ? 1 + surge.t / SURGE.spin : Math.max(0, 1 - surge.t);
  fittings.rim.heat = host.ai.thunder ? 0 : REST + (1 - REST) * run;
  fittings.furnace.heat = rest + (1 - rest) * Math.max(run, swell);
}
