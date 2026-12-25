// What a Carrier's picture does that its parts do not (warshipview.js): its hull flak's barrels turn as the sim's
// guns do (they are no parts of the sim's).
import * as THREE from 'three';
import { flakTurn } from '../gen/warships/carrier.js';
import { barrel } from '../sim/pivots.js';

const _way = new THREE.Vector3(), _q = new THREE.Quaternion();

/** Stand `fittings` as `host`'s own gun mounts do this frame. */
export function poseCarrier(fittings, rows, host) {
  _q.copy(host.flight.quaternion).invert();
  for (let k = 0; k < host.pivots.length; k++) fittings[`flak-${k + 1}`].turn = flakTurn(k, barrel(host, k, _way).applyQuaternion(_q));
}
