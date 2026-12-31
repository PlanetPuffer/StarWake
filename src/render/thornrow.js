// The row of thorns the rogues' cruiser is about to throw (sim/roguecruiserguns.js ROW), shown before it is: in the Bloom's green, the ways its
// thorns will take grow out of the barrel and spread as they do, a light run along each, and once the row lies still it stands bright where it
// will come. Drawn into a pool of lines (lines.js).
import * as THREE from 'three';
import { ROW } from '../sim/roguecruiserguns.js';

const PIECES = 7;                 // each way bends, so it is laid in so many
export const ROW_LINES = ROW.count * (PIECES + 1); // the most one row takes
const WAY = 0.07, POINT = 0.16, LONG = 4; // half as wide as a way and as a thorn's place on it is; and how long that is
const NEAR = 60;                  // nearer your eye than this they thin away: the row comes at you
const ACID = new THREE.Color(0xc4ff5e), PALE = new THREE.Color(0xf0ffd0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _long = new THREE.Vector3(), _c = new THREE.Color();

/** Where thorn `k` of `row`, thrown from `from`, is `u` of the way there, into `out`: they leave spread wide, and close again to where they come. */
export function thornAt(row, from, k, u, out) {
  const w = (k / (ROW.count - 1) - 0.5) * ROW.wide;
  return out.copy(from).addScaledVector(_long.copy(row.at).sub(from), u).addScaledVector(row.across, w * (ROW.spread * u - (ROW.spread - 1) * u * u));
}

/** The warning of `row`, thrown from `from`, into `lines`. */
export function rowLines(lines, row, from) {
  if (!(row.fill > 0)) return;
  const u = row.fill, held = u >= 1, back = LONG / Math.max(1, from.distanceTo(row.at));
  for (let k = 0; k < ROW.count; k++) {
    _a.copy(from);
    for (let i = 1; i <= PIECES; i++, _a.copy(_b)) lines.add(_a, thornAt(row, from, k, (u * i) / PIECES, _b), _c.copy(ACID).multiplyScalar((held ? 0.5 : 0.3) * (0.3 + (0.7 * i) / PIECES)), WAY, NEAR);
    lines.add(thornAt(row, from, k, Math.max(0, u - back), _b), thornAt(row, from, k, u, _a), _c.copy(held ? PALE : ACID).multiplyScalar(held ? 1.9 : 1.2), POINT * (held ? 1 : 0.7), NEAR, 0.1);
  }
}
