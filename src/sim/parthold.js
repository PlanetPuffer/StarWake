// How a ship's part lasts: it hardens under heavy fire as a boss's hull does (staying.js), by its size, with no marks to seal at; and so does the rogues' cruiser's
// own hull. One table, read wherever one is given its hull (the world's `partHull`, roguecruiser.js): a role that is not in SIZES never hardens.
// It hardens under YOUR fire alone: what anyone else lands passes whole and heats nothing (world.js `hurt`), so a fight goes as it would without you. Pure.
import { createStaying } from './staying.js';

/**
 * By size, `[knee, free, keeps]`: the shares of a part's whole hull a second, and the seconds of its free share it keeps (1 if none is given), of staying.js. A size is chosen by the shots a part
 * is to stand, not by its looks: of a part of its kind a fully upgraded ship's rail gun needs 5 or 6 (`small`, and `big` for one of little hull), 7 to 10 (`big`, and `small` for one of much)
 * or some 20 (`core`). The fleets' ships, the divers and the sky fortresses have four of their own: `light` for a part of little hull (5 shots), `fitting` for a stouter one (5 or 6), `section` (7)
 * and `heart` (21). These hardly have a knee: they let through their free share and little more. It is set near what a half-upgraded ship's gun does to the part, so a strong gun's blows are caught
 * and a weak one's stream is hardly slowed, and it keeps half a second's worth or more, over a rail gun's time between slugs, so that gun wastes no more than one that hits often. A `section` keeps
 * two seconds' worth: what is hit in passes takes a pass's fire nearly whole. `hull` is the rogues' cruiser's own: it lets little through at once, and keeps three seconds' worth, so a weak gun that
 * hits now and then loses nothing to it and a strong one's blows do. `ship` is a destroyer's whole hull, whose guns and engines come off as that is lost: set as those four are.
 */
export const PART_HOLDS = { // (open, for a tool's `--unheld`)
  small: Object.freeze([0.1, 0.14]), big: Object.freeze([0.07, 0.1]), core: Object.freeze([0.055, 0.055]), hull: Object.freeze([0.0006, 0.0115, 3]), ship: Object.freeze([0.02, 0.12, 0.6]),
  light: Object.freeze([0.01, 0.4, 0.5]), fitting: Object.freeze([0.01, 0.4, 0.7]), section: Object.freeze([0.01, 0.175, 2]), heart: Object.freeze([0.005, 0.11, 0.6]),
};
/** The size of each part that hardens, by role: a cruiser's, the Crescent's and a capital's, a destroyer's hull, a great walker's, the prison barge's, the rogues' cruiser's, a diving warship's and a sky fortress's; and an enemy ground defence's. */
export const SIZES = Object.freeze({
  lampgun: 'light', pdturret: 'light', recoilram: 'fitting', keellens: 'fitting', breech: 'heart',
  hornpeak: 'light', linewinch: 'section', sterngate: 'light', sterndrive: 'light',
  terracegun: 'light', root: 'light', emitter: 'fitting', bay: 'section', engine: 'section', coolant: 'fitting', firenode: 'fitting',
  destroyerhegemony: 'ship', destroyercompact: 'ship',
  walkergun: 'small', walkerknee: 'big', walkercore: 'core',
  // an enemy's ground defences, whole (world.js spawnGround), under your fire alone: 5 or 6 shots of a fully upgraded ship's (a spitter 4), and hardly longer for a new ship (tests/tools/grounddefence.mjs)
  flak: 'fitting', spitter: 'light', hive: 'section', eggsac: 'section', airfield: 'fitting', fieldgun: 'fitting', battery: 'fitting', beamtower: 'fitting', mortar: 'fitting', popup: 'fitting',
  flakbattery: 'fitting', rocketcarrier: 'fitting', repairrig: 'fitting', smokegun: 'fitting', pointdef: 'fitting', radar: 'fitting',
  rocketdrum: 'small', catchbeam: 'big', scrapbank: 'big',
  sheathgun: 'small', sheathpeak: 'small', sheathfin: 'big', sheathpoint: 'big', sheathengine: 'big', sheath: 'hull',
  divergun: 'fitting', divercore: 'heart',
  fortfan: 'fitting', fortgun: 'fitting', fortcore: 'heart',
});
/** The share of a hit that is hardened (staying.js `weight`): none up to sector `none`, all from sector `whole`, evenly between. */
export const FADES = Object.freeze({ none: 3, whole: 6 });

/** What keeps up a part of `role` with a full hull of `hull` in sector `sector` (a staying.js record, `part` set: whoever steps the ship steps it), or null. */
export function partHold(role, hull, sector) {
  const size = SIZES[role], weight = Math.min(1, (sector - FADES.none) / (FADES.whole - FADES.none));
  if (!size || weight <= 0) return null;
  const [knee, free, keeps] = PART_HOLDS[size];
  return Object.assign(createStaying(hull, knee, [], free, keeps), { weight, part: true });
}

/** A part's whole hull is `k` times what it was, what is left of it and what keeps it up in step. */
export function toughenPart(dmg, k) {
  dmg.hull *= k;
  dmg.hullMax *= k;
  if (!dmg.staying) return;
  dmg.staying.full *= k;
  dmg.staying.spare *= k;
}
