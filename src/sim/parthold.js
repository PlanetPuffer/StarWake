// How a ship's part lasts: it hardens under heavy fire as a boss's hull does (staying.js), by its size, with no marks to seal at; and so does the rogues' cruiser's
// own hull. One table, read wherever one is given its hull (the world's `partHull`, roguecruiser.js): a role that is not in SIZES never hardens. Pure.
import { createStaying } from './staying.js';

/** By size, `[knee, free]`: the shares of a part's whole hull a second of staying.js (`hull`: the rogues' cruiser's own). */
export const PART_HOLDS = Object.freeze({ small: Object.freeze([0.1, 0.14]), big: Object.freeze([0.07, 0.1]), core: Object.freeze([0.055, 0.055]), hull: Object.freeze([0.0055, 0.0165]) });
/** The size of each part that hardens, by role: a great walker's, the prison barge's and the rogues' cruiser's. */
export const SIZES = Object.freeze({
  walkergun: 'small', walkerknee: 'big', walkercore: 'core',
  rocketdrum: 'small', catchbeam: 'big', scrapbank: 'big',
  sheathgun: 'small', sheathpeak: 'small', sheathfin: 'big', sheathpoint: 'big', sheathengine: 'big', sheath: 'hull',
});
/** The share of a hit that is hardened (staying.js `weight`): none up to sector `none`, all from sector `whole`, evenly between. */
export const FADES = Object.freeze({ none: 3, whole: 6 });

/** What keeps up a part of `role` with a full hull of `hull` in sector `sector` (a staying.js record, `part` set: whoever steps the ship steps it), or null. */
export function partHold(role, hull, sector) {
  const size = SIZES[role], weight = Math.min(1, (sector - FADES.none) / (FADES.whole - FADES.none));
  if (!size || weight <= 0) return null;
  const [knee, free] = PART_HOLDS[size];
  return Object.assign(createStaying(hull, knee, [], free), { weight, part: true });
}
