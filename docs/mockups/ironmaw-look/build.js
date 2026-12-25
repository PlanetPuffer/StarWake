// A version as a geometry with its bow `open` (0 shut to 1): every moving part is drawn where its own `pose` puts it, so
// the shade in its corners is right open as well as shut. In the game the same poses drive the parts.
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { restState } from '../../../src/gen/shipkit/motion.js';
import { VERSIONS } from './designs.js';

export function drawn(name, open, { shade = true, arm = [0, 0], only = null, ...with_ } = {}) {
  const k = createKit(), state = { ...restState(open), arm }, q = new THREE.Quaternion(), v = new THREE.Vector3();
  k.move = (at, pose, draw) => {
    const { turn = [0, 0, 0], slide = [0, 0, 0] } = pose(state), axis = new THREE.Vector3(...turn), angle = axis.length();
    q.setFromAxisAngle(axis.divideScalar(angle || 1), angle);
    const own = q.clone();
    k.turned((p) => v.set(p[0] - at[0] + slide[0], p[1] - at[1] + slide[1], p[2] - at[2] + slide[2]).applyQuaternion(own).add({ x: at[0], y: at[1], z: at[2] }).toArray(), () => draw(-1));
  };
  if (only) only(k); else VERSIONS[name](k, with_);
  return { geo: k.finish({ shade }), engines: k.engines.map((e) => [...e.slice(0, 5), -1]), triangles: k.size() };
}
