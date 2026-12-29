// The old burns of an enemy's capital: where it was broken in an earlier battle of this war and went home (sim:
// capitalstate.js meetShip). Its crews have made it fight again, so this is the look alone: soot and torn plate where its
// parts broke (breach.js BREACH, in the hull's, the windows' and the bays' own shaders) and its lights out there. No draw
// is added, and a ship with none passes them by.
import { partOf } from '../sim/capitalstate.js';
import { SCAR, SCARS } from './breach.js';

/** The burns to each broken part, on each flank. */
const EACH = 3;
/** How big a part's burns are. */
const SIZE = Object.freeze({ bays: 1.7, defences: 1.5, engines: 2.3, decks: 1.9 });
/** Where its decks burnt, along its back, and its engines, round their quarters: neither has working parts on the side seen. */
const PLACES = Object.freeze({
  meridian: { decks: [[46, 111, 40], [62, 137, 230], [40, 88, -150]], engines: [[147, 0, 340], [150, 45, 300], [100, 90, 330]] },
  bastion: { decks: [[60, 90, 130], [41, 150, 262], [60, 80, -200]], engines: [[191, -20, 345], [180, 15, 300], [90, 85, 330]] },
});
/** `n` of `list`, spread over it. */
const spread = (list, n) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]));

/** The burns of a ship of `plan` with `broken` parts scarred, `[x, y, z, size]` on its starboard flank, each with its like to port. */
export function scarsOf(plan, broken) {
  return broken.flatMap((id) => {
    const own = plan.partMounts.filter((m) => m.pos[0] > 0 && partOf({ role: m.kind }) === id);
    const at = PLACES[plan.design]?.[id] ?? spread(own, EACH).map((m) => (m.kind === 'bay' ? [m.pos[0] + 28, m.pos[1] + 24, m.pos[2]] : m.pos));
    return at.map((p) => [...p, SIZE[id]]);
  });
}

/** Burn `scars` (see scarsOf) into a ship drawn with `uniforms` (capitallife.js lifeUniforms). */
export function layScars(uniforms, scars) {
  uniforms.uScars.value = Math.min(SCARS, scars.length);
  scars.slice(0, SCARS).forEach((s, i) => uniforms.uScar.value[i].set(...s));
}

/** Whether `(x, y, z)` lies in one of `scars`, where nothing is lit. */
export const inScar = (scars, x, y, z) => scars.some(([sx, sy, sz, size]) => Math.hypot(Math.abs(x) - sx, y - sy, z - sz) < 0.6 * SCAR * size);
