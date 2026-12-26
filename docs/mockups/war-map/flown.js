// Runs to draw the map with: the game's own route cards, dealt from a seed and one picked at each warp, no fight flown.
import { createRng, hashSeed } from '../../../src/core/rng.js';
import { createRun, routeCards } from '../../../src/sim/run.js';
import { homesOn, land, lineOn } from '../../../src/ui/mapplaces.js';
import { choose } from './map.js';
import { markOf } from './place.js';

/** Run `seed` for `side` with the line at `line` from that side, `sectors` flown on a map `w` by `h`: what draw() takes, its last warp's cards (and `more`) on it, and `states`, every warp before, each with its choices as placed (`got`) and how long that took (`ms`). */
export function fly({ seed, side = 'compact', line = 0, sectors = 6, w = 960, h = 540, campaign = 7, front = 'Lorrick Verge', perks, more = [] }) {
  const near = side === 'hegemony' ? 'hegemony' : 'compact', v = { side, near, far: near === 'compact' ? 'hegemony' : 'compact', line: lineOn(line, near), seed: campaign, front };
  const L = land(w, h, v.line, side), homes = homesOn(L, side), from = homes[side], rng = createRng(hashSeed(seed, 'picks')), states = [];
  let run = createRun(seed, [], 'wayfarer', side, {}, side === 'bloom' ? null : line), trail = [from ? [from.x / w, from.y / h] : [0.5, 0]];
  const to = (cards, i) => { const at = performance.now(), got = choose(cards, L, { ...v, seed: hashSeed(campaign, seed), trail }), ms = performance.now() - at; if (states.length) Object.assign(states.at(-1), { got, ms }); const c = got[i]; trail = [...trail, markOf(c, L)]; return got; };
  to([{ ...run, environment: 'belt' }], 0);
  for (;;) {
    const cards = [...routeCards(run, { routeExtra: perks ?? 0 }), ...more], state = { ...v, seed: campaign, runSeed: seed, trail, cards, sector: run.sector };
    states.push(state);
    if (run.sector >= sectors) return { ...state, states };
    const i = rng.int(0, cards.length - 1 - more.length), card = cards[i];
    to(cards, i);
    run = { ...run, ...card, sector: run.sector + 1, route: [...run.route, card.index], lastPlanet: run.planet ? run.sector : run.lastPlanet, lastBattle: card.battleOffered ? run.sector + 1 : run.lastBattle, capitalRaids: run.capitalRaids + (card.capital && card.capital !== 'hiveark' ? 1 : 0) };
  }
}
