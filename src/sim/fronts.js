// Which planet of a route has a battle on its ground (the ground war design, §9), and what one pays. The battle itself is groundwar.js.
import { objectivePay } from './bosspay.js';
import { SIDE_IDS } from './sides.js';
import { bloomIn } from './territory.js';

/** Who holds the five places as it begins, by what you do there: yours, nobody's, theirs. */
export const FRONT_PLACES = Object.freeze({ attack: [1, 0, 4], push: [2, 1, 2], defend: [4, 0, 1] });
/** What a battle there is for you, in a word or two: on the map and its card. */
export const FRONT_WORDS = Object.freeze({ attack: 'attack', push: 'both attack', defend: 'defend' });
/** …and what there is to do, as the goal line says it. */
export const frontGoal = (role) => (role === 'defend' ? 'HOLD YOUR POSTS' : 'TAKE THEIR POSTS');

/** The first sector with one. */
export const FRONT_FROM = 3;
/** The ground a battle is built for. */
export const FRONT_GROUNDS = Object.freeze(['desert', 'forest', 'lava', 'ice', 'rocky']);
/** How often such a planet has one, by what you do there (FRONT_PLACES). A defence is not tuned: at its design's 1 every planet of your own space with the ground would have one. */
export const FRONT_ODDS = Object.freeze({ attack: 2 / 3, push: 1 / 3, defend: 0 });
/** The waves fought above it first: always a real fight, and no boss (no fleet battle is over a planet). */
export const FRONT_WAVES = 2;

/** What a pilot of a navy, `side`, does in a battle on a planet in `territory`, or null where there is none: attack in the rival's space, push in open space, defend in your own. */
export function frontRole(territory, side) {
  if (!SIDE_IDS.includes(side) || !territory || bloomIn(territory)) return null;
  return { rival: 'attack', open: 'push', yours: 'defend' }[territory.kind] ?? null;
}

/** The battle on `card`'s planet for a pilot of `side` in sector `k`, by one number of `rng`: `{ theirs, role }`, the navy you are up against and what you do; or null. */
export function frontOn(rng, card, { k, side }) {
  if (k < FRONT_FROM || !card.planet || !FRONT_GROUNDS.includes(card.biome)) return null;
  const role = frontRole(card.territory, side);
  return role && rng.chance(FRONT_ODDS[role]) ? { theirs: SIDE_IDS.find((id) => id !== side), role } : null;
}

/** A battle won whole pays this many times what a boss of the middle of the sector's band does… */
const FRONT_PAY = 1.5;
/** …this share of it for winning, the rest over their force, for what you and your wing break of it (warend.js). */
export const FRONT_WIN = 0.5;
/** What a battle on the ground of sector `s` pays at the most, in whole credits. */
export const frontPay = (s) => Math.round(FRONT_PAY * objectivePay(s));
