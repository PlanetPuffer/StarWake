// The route screen's words and its one rule, apart from the page: what each card says, and that no card can be
// chosen until the cards have faded in (so a click or key held over from the gate picks nothing).
import { ENVIRONMENT_NAMES } from '../gen/scene.js';
import { BOSS_NAMES } from './hud.js';
import { TWISTS, bountyFor } from '../sim/twists.js';

/** Seconds from the warp until the cards have faded in and can be chosen. */
export const ROUTE_DELAY = 1.5;

/** What a card's twist pays, as its reward line says it, or null for no reward line. */
function rewardText(twist, sector) {
  if (twist === 'bounty') return `REWARD · ${bountyFor(sector)} CREDIT BOUNTY`;
  const { reward } = TWISTS[twist];
  return reward > 0 ? `REWARD · +${Math.round(reward * 100)}% CREDITS` : null;
}

/**
 * A card's lines for sector `sector`, one per thing it tells: its environment, its planet (a planet sector only), its
 * boss, and its twist and what the twist pays (a twisted card only; a salvage field pays nothing more).
 */
export function cardLines(card, sector) {
  const reward = card.twist ? rewardText(card.twist, sector) : null;
  return [
    { kind: 'environment', text: ENVIRONMENT_NAMES[card.environment].toUpperCase() },
    ...(card.planet ? [{ kind: 'planet', text: `PLANET · ${card.biome.toUpperCase()}` }] : []),
    { kind: 'boss', text: `BOSS · ${BOSS_NAMES[card.boss]}` },
    ...(card.twist ? [{ kind: 'twist', text: TWISTS[card.twist].name }] : []),
    ...(reward ? [{ kind: 'reward', text: reward }] : []),
  ];
}

/**
 * The choice between `cards`: `tick(dt)` with the time on the screen, and `choose(i)` the card picked, or null before
 * ROUTE_DELAY has passed, for no such card, or once a card has been chosen.
 */
export function createRouteState(cards) {
  let shown = 0;
  let chosen = false;
  return {
    tick(dt) { shown += dt; },
    choose(i) {
      if (chosen || shown < ROUTE_DELAY || !cards[i]) return null;
      chosen = true;
      return cards[i];
    },
  };
}
