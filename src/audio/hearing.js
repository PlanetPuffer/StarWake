// Where a sound comes from: how near, and on which side of the camera.
import { Vector3 } from 'three';
import { rightOf } from '../sim/flight.js';

const RANGE = 650; // units at which a distant shot or explosion fades out
const BESIDE = 40; // units: well inside this a sound is in the middle, so it does not leap across as it passes you

/**
 * `heard(pos, { least, level, of, what })`: the place a sound at `pos` plays from (audio.js), `near` falling with distance but
 * never under `least`, `level` its own loudness beside others of its kind, `of` the id of who makes it, for one that ends with them (audio.js `cut`),
 * `what` makes it where the sound differs by that (fight.js `explosion`). One object, filled in afresh by each call.
 */
export function createHearing(camera) {
  const to = new Vector3(), right = new Vector3();
  const place = { near: 0, side: 0, level: 1, theirs: true, of: null, what: null };
  return (pos, { least = 0, level = 1, of = null, what = null } = {}) => {
    const far = to.subVectors(pos, camera.position).length();
    place.near = Math.max(least, Math.max(0, 1 - far / RANGE) ** 2);
    place.side = to.dot(rightOf(camera.quaternion, right)) / (far + BESIDE);
    place.level = level;
    place.of = of;
    place.what = what;
    return place;
  };
}
