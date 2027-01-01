// How the Hegemony's destroyer flies (the destroyers' design, §2; its figures: destroyer.js): its nose on its mark, slowly in to where it holds, and there it
// stops and turns with them. It never backs off, rams or flees. Its attacks come here. Nothing here imports ai.js, which hands it its `helm`.
import { Vector3 } from 'three';

const _to = new Vector3(), _friends = [];
const AHEAD = Math.cos(Math.PI / 3); // one that cannot turn goes on only while its mark is this far ahead of it

/** Its controls for this step, its `mark` a flight, holding off it as `hold` says ([nearest, farthest]). */
export function flyDestroyer(ship, sim, helm, mark, hold) {
  const f = ship.flight, params = ship.pieces?.flight ?? helm.ROLE_STATS[ship.role].flight;
  const far = _to.copy(mark.position).sub(f.position).length(), middle = (hold[0] + hold[1]) / 2;
  _to.divideScalar(far || 1);
  _friends.length = 0;
  for (const e of sim.enemies) if (e !== ship && e.alive && e.plates) _friends.push((e.bulk ??= { pos: e.flight.position, velocity: e.flight.velocity, radius: e.radius }));
  const lost = params.yawRate === 0 && facing(f, _to) < AHEAD;
  const c = helm.steer(ship, sim, _to, 2, _friends);
  const pace = lost ? 0 : params.maxSpeed * Math.max(0, Math.min(1, (far - middle) / (hold[1] - middle)));
  return { ...c, throttle: helm.throttleFor(f, params, pace), boost: false, fire: false };
}
const _nose = new Vector3();
/** How squarely `f`'s nose is on the way `to` (1: dead on). */
const facing = (f, to) => _nose.set(0, 0, -1).applyQuaternion(f.quaternion).dot(to);
