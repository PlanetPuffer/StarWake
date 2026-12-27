// What tells you of a warden (sim/warden.js) once it is up: the ground its lift engines blow out from under it in a ring, of
// whatever lies there, thicker the lower it hangs; and a lamp on either tip of its plough, small, so that the plough is seen
// between them, which flare from half a second before each burst until the burst is fired. While it waits it raises nothing.
import * as THREE from 'three';
import { flareLamp, lampsDue, shadesOf } from './grazerwake.js';

const WASH = { from: 46, every: 0.045, puffs: 2, out: [10, 26], rim: 0.75, lift: 5, size: 0.8, thick: 0.35 }; // below this height, so often, so many puffs, blown out this fast at the highest and the lowest, from this far out in its radii
const TIPS = [[7.4, 1.9, -4.6], [-7.4, 1.9, -4.6]], LAMP = [1.4, 2.6], DRAWN = 10; // the plough's upper corners, in the units it is drawn in (its radius is DRAWN of them), and how big its lamps flare
const _at = new THREE.Vector3(), _tint = new THREE.Color();

/** `entry`'s warden this frame, `dt` on, over `terrain` (null: none). */
export function wardenSigns({ ship, mesh, own }, dt, terrain, effects) {
  const { ai } = ship;
  if (ai.charge > 0 && lampsDue(own, dt)) for (const at of TIPS) flareLamp(_at.fromArray(at).multiplyScalar(ship.radius / DRAWN).applyQuaternion(mesh.quaternion).add(mesh.position), ai.charge, effects, LAMP);
  if (!terrain || !ai.up || (own.puff = (own.puff ?? 0) - dt) > 0) return;
  const p = ship.flight.position, gap = p.y - ship.radius * 0.4 - terrain.surfaceAt(p.x, p.z), near = 1 - gap / WASH.from;
  if (near <= 0) return;
  own.puff = WASH.every;
  for (let i = 0; i < WASH.puffs; i++) {
    const a = Math.random() * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), out = WASH.out[0] + (WASH.out[1] - WASH.out[0]) * near, r = ship.radius * WASH.rim;
    _at.set(p.x + x * r, 0, p.z + z * r);
    const [light, dark] = shadesOf(terrain, own, _at.x, _at.z);
    _at.y = terrain.surfaceAt(_at.x, _at.z) + 0.5;
    effects.plume(_at, x * out, z * out, WASH.lift, ship.radius * WASH.size, _tint.copy(light).lerp(dark, Math.random()), WASH.thick * Math.min(1, near * 2));
  }
}
