// What tells you of a warden (sim/warden.js) once it is up: the ground its lift engines blow out from under it in a ring, of
// whatever lies there, thicker the lower it hangs; and the lamps on its turret, which flare from half a second before each
// burst until the burst is fired. While it waits it raises nothing.
import * as THREE from 'three';
import { DECK } from '../gen/shipkit/warden.js';
import { flareLamps, shadesOf } from './grazerwake.js';

const WASH = { from: 46, every: 0.045, puffs: 2, out: [10, 26], rim: 0.75, lift: 5, size: 0.8, thick: 0.35 }; // below this height, so often, so many puffs, blown out this fast at the highest and the lowest, from this far out in its radii
const LAMP_AT = [0, DECK.at[1] + 0.9, DECK.at[2] - 1.4], DRAWN = 10; // on the brow of its turret house, in the units it is drawn in (its radius is DRAWN of them)
const UP = new THREE.Vector3(0, 1, 0), _at = new THREE.Vector3(), _tint = new THREE.Color();

/** `entry`'s warden this frame, `dt` on, over `terrain` (null: none). */
export function wardenSigns({ ship, mesh, own }, dt, terrain, effects) {
  const { ai } = ship, k = ship.radius / DRAWN;
  if (ai.charge > 0) {
    _at.set(LAMP_AT[0], LAMP_AT[1], LAMP_AT[2] - DECK.at[2]).applyAxisAngle(UP, ship.pivots[0].yaw);
    flareLamps(own, _at.setZ(_at.z + DECK.at[2]).multiplyScalar(k).applyQuaternion(mesh.quaternion).add(mesh.position), ai.charge, dt, effects);
  }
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
