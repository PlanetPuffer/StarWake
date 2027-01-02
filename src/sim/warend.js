// How a battle ends on the ground (the ground war design, §3; the last of theirs in the air are lastfliers.js): what each thing of theirs is worth of their whole force, who broke it,
// and whether it is won, lost or run dry. It pays nothing and moves nobody: groundwar.js asks it once a step, and the
// world pays by its sums.
import { SQUAD } from './warforces.js';
import { PLACES_OF } from './vehicles.js';

/** What breaking one is worth, a light vehicle one, a heavy one as the places it takes; a command crawler and a dropship without what rides in it. */
export const WORTH = Object.freeze({ gun: 1, bunker: 2, crawler: 4, dropship: 1 });
export const worthOf = (kind) => WORTH[kind] ?? PLACES_OF[kind] ?? 1;
/** An army's whole worth: `squads` of vehicles, `ships` (dropships), `stands` (what its posts are worth) and `others`. */
export const forceOf = ({ squads, ships = 0, stands, others = 0 }) => squads * SQUAD + ships * WORTH.dropship + stands + others;
/** With both armies spent it is over once nothing of theirs has been broken for so long (s), and yours if you hold more places than they do and you and your wing broke this share of their force. The same where neither has a squad to come and, `still` s long, nothing of either was broken and no place fell: the last of them cannot get at one another, over wrecks and trenches. */
export const DRY = Object.freeze({ after: 60, share: 0.2, still: 120 });

/**
 * The reckoning of a battle between `yours` and `theirs`: `squads` they have in all, `ships` of theirs that come loaded, `stands` and `others` the worth of their guns and bunkers, and of a crawler and its guard.
 */
export function createReckoning({ yours, theirs, ...parts }) {
  const force = forceOf(parts), broken = { you: 0, wing: 0, army: 0 };
  let last = 0, stirred = 0, over = null, dry = false;
  return {
    /** The worth of all they have. */
    force, broken,
    /** The share of it that you and your wing have broken, what a bombing run you earned broke with it. */
    get share() { return (broken.you + broken.wing) / force; },
    /** 'won' or 'lost' once it is over, else null. */
    get over() { return over; },
    /** Whether it ended with both armies spent, not by a place or by theirs. */
    get dry() { return dry; },
    /** Something on the ground of either side was broken at `time`, or a place fell. */
    stirs(time) { stirred = time; },
    /** Something of theirs worth `worth` was broken at `time`, by 'player', 'wing' or anyone else. */
    fell(worth, by, time) {
      if (over) return;
      broken[by === 'player' ? 'you' : by === 'wing' ? 'wing' : 'army'] += worth;
      last = time;
    },
    /** Whether it is over at `time`: `held(side)` places of a side, `spent(side)` whether it has no squad to come and no vehicle left, `guarded` whether any gun or bunker of theirs stands, `home` who holds your first place, `lasts` whether neither has a squad to come. */
    settle(time, { held, spent, guarded, home, lasts = false }) {
      if (over) return over;
      if (!lasts) stirred = time;
      const both = spent(yours) && spent(theirs);
      if (!both) last = time; // (the minute runs from when both are)
      if (home === theirs) over = 'lost';
      else if (held(theirs) === 0 || (spent(theirs) && !guarded)) over = 'won';
      else if (time - last > DRY.after || time - stirred > DRY.still) {
        dry = true;
        over = held(yours) > held(theirs) && broken.you + broken.wing >= DRY.share * force ? 'won' : 'lost';
      }
      return over;
    },
  };
}
