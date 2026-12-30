// The prison barge's lines of fire (docs/superpowers/specs/2026-12-29-prison-barge-design.md): what a line from one of her swivels'
// mouths, or of her scrap guns, meets of herself. Her holding beam's warning, the beam itself and her drums ask it, every
// step (her scrap's ways are fixed in her frame, and tested once: bargeline.test.js), so that nothing she fires leaves from anywhere but its own mouth, or passes through any of her.
import { Quaternion, Vector3 } from 'three';
import { DRUMS, UNIT } from '../gen/warships/bargelayout.js';
import { shipHit } from './boss.js';
import { gunPoint, pivotPoint } from './pivots.js';

/** A drum is held clear of by this far about its trunnions, whichever way it looks and whether it stands or not: well over its own size, and not tied to it, as it settles how often her beam finds a way out. */
const DRUM_CLEAR = 15 * UNIT;
const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3(), _q = new Quaternion();
const PIVOTS = DRUMS.map(({ pivot }) => new Vector3(...pivot).multiplyScalar(UNIT));

/** Whether the line from `a` to `b`, in `barge`'s own frame and the world's units, comes within `r` of `p`. */
function near(a, b, p, r) {
  _c.copy(b).sub(a);
  const t = Math.min(1, Math.max(0, _d.copy(p).sub(a).dot(_c) / Math.max(1e-9, _c.lengthSq())));
  return _c.multiplyScalar(t).add(a).distanceToSquared(p) < r * r;
}

/** Whether a line `pad` thick (half) from `from` to `to`, in the world, is clear of the whole of `barge`: her solids, and her drums but `own`, the number of the one it leaves. */
export function clearLine(barge, from, to, pad, own = -1) {
  if (shipHit(barge, from, to, pad, 1) !== null) return false;
  const { position, quaternion } = barge.flight;
  _q.copy(quaternion).invert();
  _a.copy(from).sub(position).applyQuaternion(_q);
  _b.copy(to).sub(position).applyQuaternion(_q);
  return PIVOTS.every((p, i) => i === own || !near(_a, _b, p, DRUM_CLEAR + pad));
}

/** Where swivel `part`'s mouth is, into `out`, as it stands now. */
export const mouthOf = (part, out) => gunPoint(part, 0, out);
const _pivot = new Vector3(), _mouth = new Vector3(), _to = new Vector3();
/** Whether swivel `part` of `barge`, turned to look at `at`, would have a clear line `pad` thick there, from where its mouth would then be, inside how low and high it tips; none for one hard against it. */
export function bears(barge, part, at, pad, own = -1) {
  const [{ pitch }] = part.plan.pivots, [gun] = part.plan.guns, pivot = pivotPoint(part, 0, _pivot);
  _to.copy(at).sub(pivot);
  const far = _to.length(), up = _d.copy(part.mount.normal).applyQuaternion(barge.flight.quaternion);
  if (far < -2 * gun[2]) return false; // hard against it
  _to.divideScalar(far);
  const high = Math.asin(Math.max(-1, Math.min(1, _to.dot(up))));
  if (high < pitch[0] || high > pitch[1]) return false;
  const lift = up.addScaledVector(_to, -_to.dot(up)).normalize(); // its own up, as it looks there
  _mouth.copy(pivot).addScaledVector(_to, -gun[2]).addScaledVector(lift, gun[1]);
  return clearLine(barge, _mouth, at, pad, own);
}
