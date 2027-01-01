// How the Hegemony's destroyer flies while it attacks (the destroyers' design, §5; its attacks: hegemonyattacks.js): while its railgun warns it stops and lays
// its nose where the slug will go; a charge dropped, it holds straight on. Else as both navies' do: destroyerflight.js. Nothing is made a step.
import { Vector3 } from 'three';
import { flyDestroyer } from './destroyerflight.js';
import { leadOf } from './hegemonyattacks.js';

const PAST = 3;        // how many times over it steers for what its nose lacks of the railgun's lead
const _way = new Vector3(), _nose = new Vector3(), _lacks = new Vector3();

/** Its controls for this step, its `mark` a flight, holding off it as `hold` says ([nearest, farthest]). */
export function flyHegemony(ship, sim, helm, mark, hold) {
  const f = ship.flight, params = ship.pieces?.flight ?? helm.ROLE_STATS[ship.role].flight, c = (ship.helm ??= { boost: false, fire: false });
  const lane = ship.attacks?.lane;
  if (lane?.phase === 'follow' || lane?.phase === 'hold') {
    if (lane.phase === 'hold') _way.copy(lane.dir);
    else { // steered past the lead by what its nose still lacks: the helm eases off as it comes on to a way, and would end the follow short of it
      leadOf(lane, mark, _way).sub(f.position).normalize();
      _nose.set(0, 0, -1).applyQuaternion(f.quaternion);
      _way.addScaledVector(_lacks.copy(_way).sub(_nose), PAST).normalize();
    }
    helm.steerToward(f, _way, c);
    c.throttle = helm.throttleFor(f, params, 0);
    return c;
  }
  const rolling = ship.attacks?.charge.phase;
  if (rolling === 'roll' || rolling === 'hush') { // straight on, away from it
    helm.steerToward(f, _way.set(0, 0, -1).applyQuaternion(f.quaternion), c);
    c.throttle = helm.throttleFor(f, params, f.velocity.length());
    return c;
  }
  return flyDestroyer(ship, sim, helm, mark, hold);
}
