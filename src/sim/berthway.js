// The way to a berth of a satellite's, yours (satellite.js) or a navy's (rivalsat.js).
import { Vector3 } from 'three';

const _way = new Vector3(), _to = new Vector3();
/** Where to fly from `at` for `to`: there, or past the side of what stands at `middle`, `clear` round it, where that is in the way. Read at once: a scratch vector. */
export function past(middle, clear, at, to) {
  const way = _way.copy(to).sub(at), far = way.length(), along = _to.copy(middle).sub(at).dot(way.divideScalar(far || 1));
  if (along <= 0 || along >= far) return to;
  const side = way.multiplyScalar(along).add(at).sub(middle), gap = side.length();
  if (gap >= clear) return to;
  if (gap < 1) side.set(0, 1, 0); else side.divideScalar(gap);
  return side.multiplyScalar(clear * 1.25).add(middle);
}
