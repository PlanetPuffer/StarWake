// The Bastion's Bolt-on armour (docs/superpowers/specs/2026-12-23-capital-tab-design.md, "Bolt-on armour"): great plates its crews
// clamp on your ship while you are aboard, which take what gets through your shield before your hull does. A plate is
// shot off by what has landed on it; there are no new ones until you are aboard again. Where each stands is here, for
// the sim to say which is hit and for its drawing (gen/shipkit/boltplates.js) to stand it there.
import { Vector3 } from 'three';
import { ROLE_RADIUS } from '../gen/shipplan.js';

/** Where the right-hand plates of each ship stand, nose to tail: [out, aft] in its drawing's units, its wings and arms as they are drawn (a Switchblade's out, a Mattock's in). Each has a twin on the left. */
export const PLATES = Object.freeze({
  wayfarer: [[0, -2.05], [0.98, 0.02], [2.12, 1.42]],
  interceptor: [[0, -1.86], [0.62, 0.72], [1.86, -0.12]],
  nightjar: [[0, -1.06], [0.52, 0.12], [1.74, 0.66]],
  gunship: [[0, -2.05], [1.52, -0.72], [1.92, 0.92]],
  tendership: [[0, -1.2], [1.5, 0.02], [1.52, 1.42]],
  mattock: [[1.36, -2.82], [1.42, -0.8], [1.42, 0.62]],
  shepherd: [[1.2, -1.72], [1.84, 0.35]],
  switchblade: [[0, -2.96], [2.86, -0.72]],
  ironclad: [[0, -3.12], [1.02, -0.98], [1.36, 1.72]],
  grafter: [[0, -2.25], [0.95, -0.5], [1.5, 1.2]],
  starwake: [[0, -5.2], [2.55, -0.5], [4.5, 1.7]],
});
/** What a whole set takes before it is gone, as a share of your hull: a plate of six takes a sixth of it, then is shot off. Less than a great blow, whose rest goes through… */
const SET_TAKES = 0.48;
/** …and on no hull less than this for a plate, a little over an ordinary bolt at its worst (a kinetic one on a navy's hull, from sector 6 on): a stray one takes no plate. */
const PLATE_LEAST = 10;

/** Where a raider's stand (a leader's of your old Bastion's, oldship.js), as shares of its radius, the right-hand ones: it takes the same share of its hull, on however light a one. */
export const RAIDER_PLATES = Object.freeze([[0.3, -0.3], [0.34, 0.32]]);

const ON_MIDDLE = 0.4; // a plate drawn from the middle line out has its own middle this far out
const _local = new Vector3();

/** A whole set for ship `id`: how much of each plate is left (1 to 0, shot off), the right one of each pair first. */
export const wholeSet = (id) => PLATES[id].flatMap(() => [1, 1]);
/** …and for a raider. */
export const raiderSet = () => RAIDER_PLATES.flatMap(() => [1, 1]);
/** `left`, a set as a run has it, if it is one of ship `id`'s, else null. */
export const setFor = (id, left) => (Array.isArray(left) && left.length === PLATES[id]?.length * 2 ? [...left] : null);

/** Where plate `i` of ship `id` (null: a raider), `radius` in size, stands in its own frame: `[x, z]`. */
export function placeOf(id, radius, i) {
  if (id === null) return [RAIDER_PLATES[i >> 1][0] * (i % 2 ? -1 : 1) * radius, RAIDER_PLATES[i >> 1][1] * radius];
  const [x, z] = PLATES[id][i >> 1], [least, most] = ROLE_RADIUS[id], unit = (2 * radius) / (least + most);
  return [(x || ON_MIDDLE) * (i % 2 ? -1 : 1) * unit, z * unit];
}

/** How much of each plate on `ship` is left: yours, or a raider's of your old ship (oldship.js). */
export const platesOn = (ship) => ship.fits?.plates ?? ship.plates;

/** The standing plate of `ship`'s nearest where a blow lands: at `at`, or from the way `from`, both in the world. */
function nearest(ship, id, at, from) {
  if (at) _local.copy(at).sub(ship.flight.position);
  else _local.copy(from).setLength(ship.radius);
  _local.applyQuaternion(ship.flight.quaternion.clone().invert());
  let best = -1, least = Infinity;
  platesOn(ship).forEach((left, i) => {
    if (left <= 0) return;
    const [x, z] = placeOf(id, ship.radius, i), d = (x - _local.x) ** 2 + (z - _local.z) ** 2;
    if (d < least) [best, least] = [i, d];
  });
  return best;
}

/** What one plate of a ship `id` (null: a raider) takes before it is shot off, its hull `hullMax`. */
export const plateTakes = (id, hullMax) => id === null ? (SET_TAKES / (2 * RAIDER_PLATES.length)) * hullMax : Math.max(PLATE_LEAST, (SET_TAKES / (2 * PLATES[id].length)) * hullMax);

/**
 * A blow of `amount` on the hull of `ship`, a ship `id` with `plates`, landing `at` a point or come `from` a way: what of
 * it goes through (`through`), and the plate it shot off (`off`), or -1. The nearest plate still on takes what it has left
 * to take.
 */
export function onPlates(ship, id, amount, at, from) {
  const i = nearest(ship, id, at, from);
  if (i < 0) return { through: amount, off: -1 };
  const whole = plateTakes(id, ship.dmg.hullMax), takes = Math.min(amount, platesOn(ship)[i] * whole), left = platesOn(ship)[i] - takes / whole;
  platesOn(ship)[i] = left > 1e-6 ? left : 0;
  return { through: amount - takes, off: platesOn(ship)[i] > 0 ? -1 : i };
}
