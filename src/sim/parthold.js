// How a ship's part lasts: it hardens under heavy fire as a boss's hull does (staying.js), by its size, with no marks to seal at; and so does the rogues' cruiser's
// own hull. One table, read wherever one is given its hull (the world's `partHull`, roguecruiser.js): a role that is not in SIZES never hardens. Pure.
import { createStaying } from './staying.js';

/**
 * By size, `[knee, free, keeps]`: the shares of a part's whole hull a second, and the seconds of its free share it keeps (1 if none is given), of staying.js. A size is chosen by the shots a part
 * is to stand, not by its looks: of a part of its kind a fully upgraded ship's rail gun needs 5 to 7 (`small`, and `light` for one of little hull), 7 to 10 (`big`, and `small` for one of much)
 * or some 20 (`core`). `hull` is the rogues' cruiser's own: it lets little through at once, and keeps three seconds' worth, so a weak gun that hits now and then loses nothing to it and a strong
 * one's blows do. `ship` is a destroyer's whole hull, whose guns and engines come off as that is lost: an average pilot's gun hardly heats it, so it lasts them no longer than it should.
 */
export const PART_HOLDS = { // (open, for a tool's `--unheld`)
  light: Object.freeze([0.055, 0.14]), small: Object.freeze([0.1, 0.14]), big: Object.freeze([0.07, 0.1]), core: Object.freeze([0.055, 0.055]), hull: Object.freeze([0.0006, 0.0115, 3]), ship: Object.freeze([0.07, 0.07]),
};
/** The size of each part that the fleets fight over: a cruiser's, the Crescent's and a capital's, and a destroyer's hull. These harden under your fire alone: what anyone else lands passes whole and heats nothing, so a battle goes as it would without you. */
const SHARED = Object.freeze({
  lampgun: 'light', pdturret: 'light', recoilram: 'small', keellens: 'small', breech: 'core',
  hornpeak: 'light', linewinch: 'big', sterngate: 'big', sterndrive: 'big',
  terracegun: 'light', root: 'light', emitter: 'small', bay: 'big', engine: 'big', coolant: 'small', firenode: 'small',
  destroyerhegemony: 'ship', destroyercompact: 'ship',
});
/** The size of each part that hardens, by role: those, and a great walker's, the prison barge's, the rogues' cruiser's, a diving warship's and a sky fortress's. */
export const SIZES = Object.freeze({
  ...SHARED,
  walkergun: 'small', walkerknee: 'big', walkercore: 'core',
  rocketdrum: 'small', catchbeam: 'big', scrapbank: 'big',
  sheathgun: 'small', sheathpeak: 'small', sheathfin: 'big', sheathpoint: 'big', sheathengine: 'big', sheath: 'hull',
  divergun: 'small', divercore: 'core',
  fortfan: 'small', fortgun: 'small', fortcore: 'core',
});
/** The share of a hit that is hardened (staying.js `weight`): none up to sector `none`, all from sector `whole`, evenly between. */
export const FADES = Object.freeze({ none: 3, whole: 6 });

/** What keeps up a part of `role` with a full hull of `hull` in sector `sector` (a staying.js record, `part` set: whoever steps the ship steps it; `yours`, if it stands against your fire alone), or null. */
export function partHold(role, hull, sector) {
  const size = SIZES[role], weight = Math.min(1, (sector - FADES.none) / (FADES.whole - FADES.none));
  if (!size || weight <= 0) return null;
  const [knee, free, keeps] = PART_HOLDS[size];
  return Object.assign(createStaying(hull, knee, [], free, keeps), { weight, part: true, yours: role in SHARED });
}

/** A part's whole hull is `k` times what it was, what is left of it and what keeps it up in step. */
export function toughenPart(dmg, k) {
  dmg.hull *= k;
  dmg.hullMax *= k;
  if (!dmg.staying) return;
  dmg.staying.full *= k;
  dmg.staying.spare *= k;
}
