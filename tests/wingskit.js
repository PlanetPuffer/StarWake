// Scripted hands on a Switchblade's wings (not a test file itself): ways to fly them, laid over a shooting hand
// (handskit.js shooter). See tests/tools/switchblade.mjs, which measures them.
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { targetable } from '../src/sim/ai.js';
import { RULE } from '../src/sim/swing.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DT } from './simkit.js';

const NEAR = 350, CONE = (35 * Math.PI) / 180; // a ship this near and this near the nose is under its guns
const RUN = 2.5, AGAIN = 10;                   // `dive` runs this long, and not again for this long after

/** `pilot` flying its wings as `way` says: 'plain' never thinks of them, 'ease' taps the brake to about half its top speed with a ship under its guns, 'brake' holds it, 'dive' does and runs folded once its shield is gone, 'camp' sits slow and open, 'blade' never lets them open. */
export function winged(pilot, way) {
  if (!['ease', 'brake', 'dive', 'camp', 'blade'].includes(way)) return pilot;
  const to = new Vector3(), nose = new Vector3();
  let run = 0, spent = 0;
  return (sim) => {
    const c = pilot(sim), p = sim.player, f = p.flight, speed = f.velocity.length(), top = TUNING_DEFAULTS.maxSpeed * sim.ship.speed;
    if (way === 'camp') return { ...c, boost: false, throttle: f.throttle > 0.5 ? -1 : f.throttle < 0.45 ? 1 : 0 };
    if (way === 'blade') return { ...c, throttle: 1, boost: c.boost || (p.wings.open && speed < RULE.upTo * top) };
    const foe = p.target && targetable(p.target) && !p.target.friendly ? p.target : null;
    const d = foe ? to.copy(foe.flight.position).sub(f.position).length() : Infinity;
    spent = Math.max(0, spent - DT);
    if (way === 'dive') {
      if (run <= 0 && spent <= 0 && p.dmg.shield <= 0 && f.boost > 45) [run, spent] = [RUN, AGAIN];
      if (run > 0) {
        run -= DT;
        const away = foe && d < 200 ? to.negate().normalize().addScaledVector(forwardOf(f.quaternion, nose), 1.2).normalize().clone() : c.aimDir;
        return { ...c, throttle: 1, boost: true, brake: false, fire: false, aimDir: away };
      }
    }
    if (!foe || d >= NEAR || forwardOf(f.quaternion, nose).angleTo(to) >= CONE) return c;
    return { ...c, boost: false, brake: way !== 'ease' || speed > 0.5 * top };
  };
}
