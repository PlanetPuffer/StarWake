// Runs to draw the map with: the game's own route cards, dealt from a seed and one picked at each warp, no fight flown.
import { createRng, hashSeed } from '../../../src/core/rng.js';
import { createRun, routeCards } from '../../../src/sim/run.js';
import { choose, homesOn } from './map.js';
import { HOMES, land, markOf } from './place.js';

/** Run `seed` for `side` with the line at `line`, `sectors` flown on a map `w` by `h`: what draw() takes, its last warp's cards on it, and `states`, every warp before. */
export function fly({ seed, side = 'compact', line = 0, sectors = 6, w = 960, h = 540, campaign = 7, front = 'Lorrick Verge', perks }) {
  const near = side === 'hegemony' ? 'hegemony' : 'compact', v = { side, near, far: near === 'compact' ? 'hegemony' : 'compact', line, seed: campaign, front };
  const L = land(w, h, line, side), homes = homesOn(w, L.k, side), rng = createRng(hashSeed(seed, 'picks')), states = [];
  let run = createRun(seed, [], 'wayfarer', side, {}, side === 'bloom' ? null : line), trail = [side === 'bloom' ? HOMES.bloom : side ? HOMES.near : [0.5, 0]];
  const to = (cards, i) => { const got = choose(cards, L, { ...v, seed: hashSeed(campaign, seed), trail, homes }); const c = got[i]; trail = [...trail, markOf(c, L)]; return got; };
  to([{ ...run, environment: 'belt' }], 0);
  for (;;) {
    const cards = routeCards(run, { routeExtra: perks ?? 0 }), state = { ...v, seed: campaign, runSeed: seed, trail, cards, sector: run.sector };
    states.push(state);
    if (run.sector >= sectors) return { ...state, states };
    const i = rng.int(0, cards.length - 1), card = cards[i];
    to(cards, i);
    run = { ...run, ...card, sector: run.sector + 1, route: [...run.route, card.index], lastPlanet: run.planet ? run.sector : run.lastPlanet, lastBattle: card.battleOffered ? run.sector + 1 : run.lastBattle, capitalRaids: run.capitalRaids + (card.capital && card.capital !== 'hiveark' ? 1 : 0) };
  }
}
