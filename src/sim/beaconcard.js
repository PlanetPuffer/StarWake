// The story's first beacon on the route map: which card gives it its sector, and when. Apart from beacon.js, which plans
// and flies that sector: the run draws its cards with this, and the sector's attackers are planned with the run's waves.
import { createRng, hashSeed } from '../core/rng.js';
import { OBJECTIVE_FROM, isObjective } from './objectives.js';
import { isSquadron } from './sectormix.js';
import { fillTerritory } from './territory.js';
import { chapterDue } from './voyage.js';

/** A card's mix that is this sector's: no wing comes with it, whoever you fly for. */
export const BEACON_MIX = Object.freeze({ kind: 'beacon', wing: 0 });
/** What card the beacon's takes the place of, the least missed first: an objective's (so no draw is all objectives), a plain sector's, a squadron's, a planet's, and last a great battle's. */
const leastMissed = (c) => (c.capital || c.battle ? 4 : c.planet ? 3 : isObjective(c.mix) ? 0 : isSquadron(c.mix) ? 2 : 1);

/**
 * Sector `k`'s route `cards` for `run`, one of them this sector's while the chapter waits for it (`voyage`: the story as
 * the sector just flown left it): on every second draw from OBJECTIVE_FROM, never the only card. Its space is nobody's.
 * Which card is picked on a stream of its own, so nothing else drawn shifts.
 */
export function offerBeacon(cards, { run, k, voyage }) {
  if (chapterDue(voyage) !== 1 || k < OBJECTIVE_FROM || (k - OBJECTIVE_FROM) % 2 !== 0 || cards.length < 2) return cards;
  const least = Math.min(...cards.map(leastMissed));
  const taken = createRng(hashSeed(run.seed, 'beacon card', k, run.route.join('.'))).pick(cards.filter((c) => leastMissed(c) === least));
  return cards.map((c) => (c !== taken ? c : {
    ...c, mix: BEACON_MIX, territory: fillTerritory('open', run.side), planet: false, biome: null, spaceWaves: null, boss: null, twist: null, capital: null, battle: null,
  }));
}
