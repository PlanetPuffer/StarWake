// How the ship kit's moving parts stand, for the tests of what is drawn (not a test file itself: npm test runs tests/*.test.js).
import * as THREE from 'three';
import { restState } from '../src/gen/shipkit/motion.js';

const _turn = new THREE.Quaternion();
/** Where the shader (src/render/kitmoves.js `carry`) takes `p` on part `k`, the parts stood by `u`. */
export function carried(u, p, k) {
  for (; k >= 0; k = u.uAt.value[k].w) {
    const at = u.uAt.value[k], slide = u.uSlide.value[k];
    p.sub(at).multiply(u.uSize.value[k]);
    const wide = 1 + slide.w * Math.max(0, p.z);
    p.x *= wide;
    p.y *= wide;
    p.add(slide).applyQuaternion(_turn.copy(u.uTurn.value[k])).add(at);
  }
  return p;
}

/** A state of a ship's motion drawn by `rng`: all over (`ends` false), or each stick and dial at one end. */
export function anyState(rng, ends) {
  const way = () => (ends ? rng.pick([-1, 1]) : rng.range(-1, 1)), dial = () => (ends ? rng.pick([0, 1]) : rng.range(0, 1));
  return { ...restState(), pitch: way(), yaw: way(), roll: way(), speed: dial(), boost: dial(), brake: dial(), act: dial(), hurt: dial(), breath: 2 * dial(), tornR: 6 * dial(), tornL: 6 * dial() };
}
