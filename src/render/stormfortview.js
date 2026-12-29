// How a Storm Fort's fittings stand (docs/superpowers/specs/2026-12-25-storm-fort-design.md), for warshipview.js: what its
// coils, furnace and rim glow, whether a dart lies in each spear gun and a rod in each cradle, from the sim's (sim/stormfortfight.js).
import { rodGone } from '../sim/stormwall.js';
import { CRADLES } from '../gen/warships/stormfort.js';
import { THUNDER } from '../sim/stormcloud.js';
import { BOLT, PULSE, PULSE_LASTS, SURGE } from '../sim/stormfortfight.js';

const REST = 0.16; // its lamps glow so much at rest
const FLARES = 0.4; // a cold coil lit again flares for so long (s)

/** How far coil `part` of `host` is charged, 0 to 1: up as it lays its gas, full as its bolt goes, and down again. */
function charge(host, part) {
  let most = 0;
  for (const b of host.ai.bolts) if (b.part === part && b.of === BOLT) most = Math.max(most, b.t < 0 ? 1 + b.t / (BOLT.grow + b.hold) : 1 - b.t / BOLT.fades);
  for (const s of host.ai.thunder?.strikes ?? []) if (s.part === part || s.great) most = Math.max(most, s.t < 0 ? 1 + s.t / s.tell : 1 - s.t / s.fades);
  return most;
}

/** Spent, `host`'s coils go cold together, and light again one by one: how lit its `n`th is, a flare as it comes, then as at rest. 0: cold. */
export function relit(host, n) {
  const since = THUNDER.wakes * (1 - n / 7) - host.ai.spent;
  return host.ai.spent <= 0 ? REST : since < 0 ? 0 : REST + (1 - REST) * Math.max(0, 1 - since / FLARES);
}

/** The Storm Fort `host`'s `fittings` (warship.js, by name) this frame, and those of its parts, `rows` (warshipview.js). */
export function poseStormfort(fittings, rows, host) {
  const rest = host.ai.spent > 0 ? 0 : REST; // spent, it is dark
  let nth = 0;
  for (const { part, state } of rows) {
    if (part.role === 'stormcoil') {
      const lit = relit(host, ++nth);
      state.heat = part.alive ? lit + (1 - lit) * charge(host, part) : 0;
    }
    else if (part.role === 'speargun') state.spent = part.ai.reload > 0 ? 1 : 0;
  }
  CRADLES.forEach(({ third }, i) => {
    const wall = host.ai.walls.find((w) => w.cradles.includes(i));
    fittings[`cradle-${i + 1}`].spent = wall ? Number(rodGone(wall, wall.cradles.indexOf(i))) : Number(host.ai.cradles[third] > 0);
  });
  const { surge, pulse } = host.ai, swell = !pulse ? 0 : pulse.t < 0 ? 1 + pulse.t / PULSE.tell : Math.max(0, 1 - pulse.t / PULSE_LASTS), run = !surge ? 0 : surge.t < 0 ? 1 + surge.t / SURGE.spin : Math.max(0, 1 - surge.t);
  fittings.rim.heat = rest + (1 - rest) * run;
  fittings.furnace.heat = rest + (1 - rest) * Math.max(run, swell);
}
