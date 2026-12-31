// The Hegemony's guns on the rogues' cruiser (sim/roguecruiserguns.js GREAT, VOLLEY), as they are seen: a thin line down each lane before it is
// fired down, in their old navy's orange, out of the very barrel it will come from; and the flash as it does, inside that barrel's width.
// Drawn into a pool of lines (lines.js).
import * as THREE from 'three';
import { UNIT, boreOf } from '../gen/roguecruiserplan.js';
import { FLASH } from '../sim/lineshot.js';
import { LANES, VOLLEY } from '../sim/roguecruiserguns.js';
import { shotLine } from './lines.js';

const ORANGE = new THREE.Color(1.5, 0.6, 0.08);
const LANE = Object.freeze({ aim: ORANGE, near: 60 }), PAST = Object.freeze({ aim: ORANGE, near: 400 }); // past its mark your eye is right by it
const FLAME = Object.freeze({ long: 15, lasts: 0.14, glow: new THREE.Color(1.5, 0.52, 0.08), core: new THREE.Color(2, 1.5, 0.8), wide: 0.85, heart: 0.4 }); // `wide`, `heart`: of its barrel's bore
const _end = new THREE.Vector3(), _c = new THREE.Color();

/** Which barrel of its gun line shot `shot` is of. */
export const barrelOf = (shot) => LANES[VOLLEY.indexOf(shot.spec)]?.barrel ?? 0;

/** The flame at a barrel's mouth `from`, `since` s after its shot: a short tongue the `way` it went, of a gun whose bore is `bore` across its half. */
export function flame(lines, from, way, since, bore) {
  if (since >= FLAME.lasts) return;
  const left = Math.min(1, 1 - since / FLAME.lasts), long = FLAME.long * (0.6 + 0.4 * left);
  lines.add(from, _end.copy(from).addScaledVector(way, long), _c.copy(FLAME.glow).multiplyScalar(left), FLAME.wide * bore, 0, 0.12);
  lines.add(from, _end.copy(from).addScaledVector(way, 0.7 * long), _c.copy(FLAME.core).multiplyScalar(left), FLAME.heart * bore, 0, 0.1);
}

/** Lane `shot` of gun `gun`, from its barrel at `from` to `mark`, level with whom it is at, and on from there; once it is fired down, its flame. */
export function steelLane(lines, shot, gun, from, mark, time) {
  if (shot.phase === 'burn') { flame(lines, from, shot.dir, FLASH - shot.t, boreOf(gun) * UNIT); return; }
  shotLine(lines, shot, time, LANE, from, mark);
  shotLine(lines, shot, time, PAST, mark);
}
