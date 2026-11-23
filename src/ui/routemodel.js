// The route screen's words and its one rule, apart from the page: what each card says, and that no card can be
// chosen until the cards have faded in (so a click or key held over from the gate picks nothing).
import { ENVIRONMENT_NAMES } from '../gen/scene.js';
import { BOSS_NAMES } from './hud.js';

/** Seconds from the warp until the cards have faded in and can be chosen. */
export const ROUTE_DELAY = 1.5;

/** A card's lines, one per thing it tells: its environment, its planet (a planet sector only) and its boss. */
export function cardLines(card) {
  return [
    { kind: 'environment', text: ENVIRONMENT_NAMES[card.environment].toUpperCase() },
    ...(card.planet ? [{ kind: 'planet', text: `PLANET · ${card.biome.toUpperCase()}` }] : []),
    { kind: 'boss', text: `BOSS · ${BOSS_NAMES[card.boss]}` },
  ];
}

/**
 * The choice between `cards`: `tick(dt)` with the time on the screen, `ready` once ROUTE_DELAY has passed, and
 * `choose(i)` the card picked, or null before then, for no such card, or once a card has been chosen.
 */
export function createRouteState(cards) {
  let shown = 0;
  let chosen = false;
  return {
    tick(dt) { shown += dt; },
    get ready() { return shown >= ROUTE_DELAY; },
    choose(i) {
      if (chosen || shown < ROUTE_DELAY || !cards[i]) return null;
      chosen = true;
      return cards[i];
    },
  };
}
