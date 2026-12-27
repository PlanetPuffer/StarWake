// The Gate's fight (docs/superpowers/specs/2026-12-27-starwake-boss-design.md), the story's last boss. Its body, its stages, its gaps
// and its mending are gatebody.js; how it flies, gateflight.js; what its fire is shaped like, gateshapes.js. Its attacks are not built:
// each stage's are to be chosen here (`gate`), once it is not `changing`, and to take its flight by `ai.fly.hold`. It imports nothing
// of ai.js, which hands it what it flies by.
import { Vector3 } from 'three';
import { createGateBody } from './gatebody.js';
import { lasts } from './gateshapes.js';
import { createGateFlight, steerGate } from './gateflight.js';

const _avoid = new Vector3();

/** Its mind as it arrives. `fire`: its great fires that burn now (gateshapes.js), for the attacks to light (`lightFire`). */
export const createGate = () => ({ turn: new Vector3(), ...createGateBody(), fly: createGateFlight(), fire: [] });

/** Its fire `kind` lit from where it is, `t` seconds on: it goes its own way from there. */
export function lightFire({ ai, flight }, kind, t = 0) {
  ai.fire.push({ kind, t, at: flight.position.clone(), turn: flight.quaternion.clone() });
}
/** Its fires `dt` on, those burnt out gone. */
function burn(ai, dt) {
  for (const f of ai.fire) f.t += dt;
  if (ai.fire.some((f) => f.t >= lasts(f.kind))) ai.fire = ai.fire.filter((f) => f.t < lasts(f.kind));
}

/** Its controls this step: none, as it flies by `ai.fly` (see flyGate); its way past whoever it goes for, clear of what is in it. */
export function gate(ship, sim, dt, helm) {
  const { ai } = ship;
  burn(ai, dt);
  if (ship.id === sim.boss?.id) steerGate(ship, helm.target(sim), ai.at, sim.plan.arena, helm.avoidance(ship, sim, _avoid), helm.draws(ship, sim), dt);
  return helm.HOLD;
}
