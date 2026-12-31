// Rogue space on the route (the rogue sector design, §1): from where it is dealt, how often, and in the place of what. The place itself is
// gen/roguespace.js, the shore under it gen/shore.js; run.js offerRogues deals it.
import { isObjective } from './objectives.js';
import { SOLO } from './sectormix.js';
import { bloomHeld } from './territory.js';

/** The first sector it is dealt at. */
export const ROGUE_FROM = 5;
/** How often a route that may hold one is drawn to. */
export const ROGUE_ODDS = 1 / 4;
/** The waves fought in its space before the way down: its three layers are the space, the shore and the boss. */
export const ROGUE_WAVES = 2;

/** Its boss, always, and met nowhere else: the prison barge (bargefight.js). */
export const ROGUE_BOSS = 'barge';

/** Whether `card` is one it may take the place of: a sector flown alone with nothing in it but what is drawn for any. */
export const givesWay = (card) => card.mix.kind === SOLO.kind && !card.capital && !card.battle && !card.front;

/** Whether `card` is a way on for whoever passes rogue space by: an ordinary sector, flown alone or with a squadron, and no Bloom incursion. */
export const wayPast = (card) => !card.capital && !card.battle && !card.front && !isObjective(card.mix) && !card.mix.duel && !bloomHeld(card.territory);
