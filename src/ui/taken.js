// What of your display Communion has taken up, words and names of its own (sim/starwakecommunion.js; the boss design,
// "Communion"): HULL, SHIELD and BOOST are said otherwise, its name is your own ship's, and friends stand all about you on
// the radar. Places, colours and figures stay as they are. Each comes by itself; some go back with each hit, the rest in
// the light. With "Strange sights: less" (settings) it takes nothing.
import { FRIENDS } from '../sim/starwakecommunion.js';

/** The words, each there from `at` (s since the sky began to open) till hit `till`. */
export const TAKES = Object.freeze({
  hull: Object.freeze({ word: 'WARM', at: 11, till: 3 }),
  shield: Object.freeze({ word: 'HELD', at: 12.1, till: 1 }),
  boost: Object.freeze({ word: 'KEPT', at: 13.2, till: 2 }),
  name: Object.freeze({ at: 14.2, till: 2 }),
});
/** What the place is called, top left, while its name is yours. */
export const TAKEN_PLACE = 'HOME';
/** `most` friends about you, one after another `from` … `to`, as far off as this (the first of them nearest); so many are left after each hit, and as many of the FRIENDS are named. */
const ABOUT = Object.freeze({ most: 26, from: 11, to: 15, near: 130, far: 760, left: Object.freeze([1, 0.6, 0.25, 0]), back: 0.5 });

/** What nothing is taken of, to be filled by `takenNow`: `hull`, `shield`, `boost` the word in its place or null, `name` whether its name is yours, `friends` how many stand about you, `named` how many of FRIENDS are read out beside the radar. */
export const createTaken = () => ({ hull: null, shield: null, boost: null, name: false, friends: 0, named: 0 });

/** `out` as it is now in Communion `c` (null: no duel), with `less` of it shown nothing. */
export function takenNow(c, less, out) {
  const on = Boolean(c) && !less && (c.mode === 'turn' || c.mode === 'many' || (c.mode === 'light' && c.t < ABOUT.back)), struck = on ? c.hits - (c.v - c.lastHit < ABOUT.back ? 1 : 0) : 0; // (half a second after the hit)
  const holds = ({ at, till }) => on && c.v >= at && struck < till;
  for (const k of ['hull', 'shield', 'boost']) out[k] = holds(TAKES[k]) ? TAKES[k].word : null;
  out.name = holds(TAKES.name);
  const share = on ? Math.min(1, Math.max(0, (c.v - ABOUT.from) / (ABOUT.to - ABOUT.from))) * ABOUT.left[struck] : 0;
  out.friends = Math.round(share * ABOUT.most);
  out.named = Math.round(share * FRIENDS.length);
  return out;
}

/** Where friend `i` is from you, `v` s in: all about you, each on its own slow way, into `out`. */
export function friendAt(i, v, out) {
  const a = i * 2.39996 + 0.35 * Math.sin(0.21 * v + i * 1.7), off = (ABOUT.near + (ABOUT.far - ABOUT.near) * Math.sqrt((i * 0.61803) % 1)) * (1 + 0.05 * Math.sin(1.047 * v)); // …and they breathe as all here does, once in 6 s
  return out.set(Math.cos(a) * off, 0.16 * off * Math.sin(i * 4.1), Math.sin(a) * off);
}
