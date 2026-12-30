// Which planet of a route has a battle on its ground (the ground war design, §9), and what one pays. The battle itself is groundwar.js.
import { objectivePay } from './bosspay.js';
import { PLAYABLE_SIDES, SIDE_IDS } from './sides.js';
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
/**
 * How often such a planet has one, by what you do there (FRONT_PLACES). A defence is not tuned: at its design's 1 every planet of your own space with the ground would have one.
 * `hired`: for a pilot of no side, whatever they do there. No space is theirs, to have none in, so at a navy's odds half their planets would have one; at this one in three does, as a navy's.
 */
export const FRONT_ODDS = Object.freeze({ attack: 0.85, push: 0.95, defend: 0, hired: 0.6 });
/** The waves fought above it first: always a real fight, and no boss (no fleet battle is over a planet). */
export const FRONT_WAVES = 2;

/**
 * What a pilot flying for `side` does in a battle on a planet in `territory`, or null where there is none. A navy's:
 * attack in the rival's space, push in open space, defend in your own. No side's (null) is hired: to attack in a navy's
 * space, to push in open space and on the two navies' border. The Bloom's have none, nor has a planet it has a part in.
 */
export function frontRole(territory, side) {
  if (side === 'bloom' || !territory || bloomIn(territory)) return null;
  const roles = PLAYABLE_SIDES.includes(side) ? { rival: 'attack', open: 'push', yours: 'defend' } : { rival: 'attack', open: 'push', border: 'push' };
  return roles[territory.kind] ?? null;
}

const otherNavy = (navy) => SIDE_IDS.find((id) => id !== navy);

/**
 * The battle on `card`'s planet for a pilot of `side` in sector `k`, from `rng`: `{ theirs, role }`, the navy you are up
 * against and what you do; or null. No side's has `hired` too, the navy that pays: in a navy's space the other one, on a
 * border or in open space either, drawn.
 */
export function frontOn(rng, card, { k, side }) {
  if (k < FRONT_FROM || !card.planet || !FRONT_GROUNDS.includes(card.biome)) return null;
  const role = frontRole(card.territory, side);
  const navy = SIDE_IDS.includes(side);
  if (!role || !rng.chance(FRONT_ODDS[navy ? role : 'hired'])) return null;
  if (navy) return { theirs: otherNavy(side), role };
  const hired = role === 'attack' ? otherNavy(card.territory.sides[0]) : rng.pick(SIDE_IDS);
  return { theirs: otherNavy(hired), role, hired };
}

/** A battle won whole pays this many times what a boss of the middle of the sector's band does… */
const FRONT_PAY = 1.5;
/** …this share of it for winning, the rest over their force, for what you and your wing break of it (warend.js). */
export const FRONT_WIN = 0.5;
/** What a battle on the ground of sector `s` pays at the most, in whole credits. */
export const frontPay = (s) => Math.round(FRONT_PAY * objectivePay(s));
