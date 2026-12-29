// The Starwake's wake behind the title (titlescene.js): the course it has flown, one long curve out of the distance, in from
// the left under the words, round past the ship and into it from behind. Numbers only, so that a test can hold it off the words.
import * as THREE from 'three';

export const POINTS = 220;   // kept along it
export const TIP = 7.4;      // how far to each side of its course the two bands lie, as in flight (sim/trail.js TRAIL.tip)
const BACK = 2.4;            // the last stretch comes in straight from behind, this many of the ship's radii long

/** Where it goes, in shares of the window (`low`: under the words; `words`: where they end across), and how far off, in the ship's own distance. */
const course = (w, h, low, words) => [[-0.05 * w, 0.72 * h, 8], [0.13 * w, low - 0.05 * h, 6], [0.42 * w, low, 4.5], [words + 0.06 * w, low - 0.03 * h, 3], [0.95 * w, 0.78 * h, 2]];

/**
 * The two bands of the wake in a window `width` by `height`, its words ending `words.right` across and `words.bottom` down:
 * POINTS rows of six, the left band's place and the right's, from the far end to the ship. `eye`: the tangent of half the
 * view's height; `ship`: `{ position, quaternion, radius }`, `way` the way it flies.
 */
export function wakeBands({ width: w, height: h, words, eye, ship, way }) {
  const at = ([x, y, far]) => { const d = far * -ship.position.z; return new THREE.Vector3((2 * x / w - 1) * eye * (w / h) * d, (1 - 2 * y / h) * eye * d, -d); };
  const tail = new THREE.Vector3(0, -0.1, 6).applyQuaternion(ship.quaternion).add(ship.position);
  const low = Math.min(h - 14, words.bottom + (h - words.bottom) * 0.65);
  const curve = new THREE.CatmullRomCurve3([...course(w, h, low, words.right).map(at), tail.clone().addScaledVector(way, -BACK * ship.radius), tail], false, 'centripetal');
  const on = curve.getSpacedPoints(POINTS - 1), bands = new Float64Array(POINTS * 6);
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(ship.quaternion), along = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = POINTS - 1; i >= 0; i--) { // from the ship outward, its wings' line carried along without a twist
    along.subVectors(on[Math.min(POINTS - 1, i + 1)], on[Math.max(0, i - 1)]).normalize();
    side.addScaledVector(along, -side.dot(along)).normalize();
    p.copy(on[i]).addScaledVector(side, -TIP).toArray(bands, i * 6);
    p.copy(on[i]).addScaledVector(side, TIP).toArray(bands, i * 6 + 3);
  }
  return bands;
}
