// The Gate's fight (docs/superpowers/specs/2026-12-27-starwake-boss-design.md), the story's last boss. Its body, its stages, its gaps
// and its mending are gatebody.js; how it flies, gateflight.js; its attacks, gateattacks.js, and what their fire is shaped like,
// gateshapes.js. It imports nothing of ai.js, which hands it what it flies by.
import { Vector3 } from 'three';
import { createAttacks, dropAttacks, think } from './gateattacks.js';
import { changing, createGateBody } from './gatebody.js';
import { lasts } from './gateshapes.js';
import { createGateFlight, steerGate } from './gateflight.js';
import { stepWheels } from './gatebroken.js';
import { stepLash } from './gateunfolded.js';

const _avoid = new Vector3();

/** Its mind as it arrives. `fire`: its great fires that burn now (gateshapes.js), lit by its attacks. */
export const createGate = () => ({ turn: new Vector3(), ...createGateBody(), fly: createGateFlight(), fire: [], ...createAttacks() });

/** Whether fire `f` has burnt out. */
const out = (f) => f.t >= (f.ends ?? lasts(f.kind));
/** Its fires `dt` on, those burnt out gone. */
function burn(ai, dt) {
  for (const f of ai.fire) f.t += dt;
  if (ai.fire.some(out)) ai.fire = ai.fire.filter((f) => !out(f));
}

/** Its controls this step: none, as it flies by `ai.fly` (see flyGate); its attacks, and its way past whoever it goes for, clear of what is in it. */
export function gate(ship, sim, dt, helm) {
  const { ai } = ship;
  burn(ai, dt);
  ai.draws ??= helm.draws(ship, sim);
  if (ship.id === sim.boss?.id) {
    if (changing(ai)) { dropAttacks(ship, sim); stepLash(ship, dt); stepWheels(ship, null, dt); } else think(ship, sim, dt, helm);
    steerGate(ship, helm.target(sim), ai.at, sim.plan.arena, helm.avoidance(ship, sim, _avoid), helm.draws(ship, sim), dt);
  }
  return helm.HOLD;
}
