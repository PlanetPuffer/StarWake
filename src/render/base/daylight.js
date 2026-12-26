// The sun over the base, and its shadows going round with the hour. Their picture is drawn again whole whenever the sun has moved, which by
// day is every frame: 26 pieces, about 1 ms on the owner's MacBook alone and under half of that among a frame's other work. Tried against
// it and dropped: drawn again every 4, 1, a quarter and a tenth of a second (each jump shows), and two suns fading over into each other,
// each with a picture (nothing shows at all, but the second look-up costs every pixel of every frame twice to three times as much).
import * as THREE from 'three';
import { LEVEL } from '../../gen/baseplan.js';

/** The picture its shadows are drawn from: `half` of what it takes in, all of the top at any hour, as wide as it is long under a low sun. */
export const SHADOW = Object.freeze({ size: [5376, 3072], half: [756, 376], bias: -0.0016, radius: 1.6, near: 260, far: 1740, off: 1000 });
/** The middle of what it takes in. */
export const SHADOW_MID = Object.freeze([14, LEVEL - 20, -140]);
const MOVED = 1e-5; // rad: less, and nothing is drawn again. By night the light stands still

/** `sun` lighting the base. */
export function createDaylight(sun) {
  const mid = new THREE.Vector3(...SHADOW_MID), drawn = new THREE.Vector3();
  sun.castShadow = true;
  sun.target.position.copy(mid);
  sun.shadow.mapSize.set(...SHADOW.size);
  sun.shadow.bias = SHADOW.bias;
  sun.shadow.radius = SHADOW.radius;
  Object.assign(sun.shadow.camera, { left: -SHADOW.half[0], right: SHADOW.half[0], top: SHADOW.half[1], bottom: -SHADOW.half[1], near: SHADOW.near, far: SHADOW.far });
  return {
    /** In the light `l` (hours.js), for the frame about to be drawn; `fresh`: what casts has changed. */
    update(renderer, l, fresh = false) {
      sun.color.copy(l.key);
      sun.intensity = l.power;
      if (!fresh && (l.power === 0 || drawn.distanceToSquared(l.way) < MOVED ** 2)) return;
      drawn.copy(l.way);
      sun.position.copy(l.way).multiplyScalar(SHADOW.off).add(mid);
      renderer.shadowMap.needsUpdate = true;
    },
    rest() {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    },
  };
}
