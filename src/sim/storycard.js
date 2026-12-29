// The story's sectors on the route map: which card gives a chapter its sector, and when. Apart from beacon.js,
// wound.js, standoff.js, lastwatch.js and voyageend.js, which plan and fly them: the run draws its cards with this, and their attackers are planned with the run's waves.
import { createRng, hashSeed } from '../core/rng.js';
import { environmentOf } from '../gen/scene.js';
import { OBJECTIVES, isObjective } from './objectives.js';
import { isSquadron } from './sectormix.js';
import { fillTerritory } from './territory.js';
import { CHAPTERS_OUT, chapterDue, endLeft } from './voyage.js';

/** The last duel's sector alone (starwakefight.js), and the whole last boss's: the Gate is fought there first, and the duel begins in what is left of it. Debug keys fly both; the story's own is ENDING_MIX (voyageend.js). */
export const STARWAKE_MIX = Object.freeze({ kind: 'starwake', wing: 0 }), LAST_BOSS_MIX = Object.freeze({ ...STARWAKE_MIX, gate: true });
/** The seed, of a belt, whose sky the last boss is fought under: a white star and a violet cloud, by whose light the Gate's bone and purple are what they were drawn as. */
export const STARWAKE_SEED = 47;

/** Each chapter's sector, the first at index 0: the card's mix (no wing comes with it, whoever you fly for, but so many of your squadron as its `squad`), the sector it is dealt from, the stream its card is picked on, whether it is a `boss`'s, and the `sky` it has whatever its seed. */
const CARDS = Object.freeze([
  { mix: Object.freeze({ kind: 'beacon', wing: 0 }), from: 3, stream: 'beacon card' },
  { mix: Object.freeze({ kind: 'wound', wing: 0 }), from: 4, stream: 'wound card' },
  { mix: Object.freeze({ kind: 'standoff', wing: 0 }), from: 5, stream: 'standoff card', squad: OBJECTIVES.standoff.wing },
  { mix: Object.freeze({ kind: 'lastwatch', wing: 0 }), from: 6, stream: 'last watch card' },
  { mix: Object.freeze({ ...LAST_BOSS_MIX, story: true }), from: 6, stream: 'last sector card', squad: OBJECTIVES.starwake.wing, boss: true, sky: STARWAKE_SEED },
]);
export const [BEACON_MIX, WOUND_MIX, STANDOFF_MIX, WATCH_MIX, ENDING_MIX] = CARDS.map((c) => c.mix);
/** The last sector's card comes from this sector on. */
export const ENDS_FROM = CARDS.at(-1).from;
/** What card the story's takes the place of, the least missed first: an objective's (so no draw is all objectives), a plain sector's, a squadron's, a planet's, and last a great battle's. */
const leastMissed = (c) => (c.capital || c.battle ? 4 : c.planet ? 3 : isObjective(c.mix) ? 0 : isSquadron(c.mix) ? 2 : 1);

/**
 * Sector `k`'s route `cards` for `run`, one of them the story's while a chapter waits for its sector (`voyage`: the story as
 * the sector just flown left it, `out` chapters in the game, `mates` of the squadron fit to fly, `owed` whether the run is owed a boss, when the story's own boss waits): on every second draw from that chapter's first, never the only card. The story over, its last sector comes on every fourth, for a side whose ending you have not had (endLeft), its mix `again` where the ship is yours. Its space is
 * nobody's. Which card is picked on a stream of its own, so nothing else drawn shifts.
 */
export function offerStory(cards, { run, k, voyage, mates = 0, owed = false, out = CHAPTERS_OUT }) {
  const due = chapterDue(voyage, out), again = due === null && out === CARDS.length && endLeft(voyage, run.side), card = again ? CARDS.at(-1) : CARDS[(due ?? 0) - 1];
  if (!card || k < card.from || (k - card.from) % (again ? 4 : 2) !== 0 || cards.length < 2 || (card.boss && owed)) return cards;
  const least = Math.min(...cards.map(leastMissed));
  const taken = createRng(hashSeed(run.seed, card.stream, k, run.route.join('.'))).pick(cards.filter((c) => leastMissed(c) === least));
  const wing = Math.min(card.squad ?? 0, mates), mix = again && voyage.ship ? Object.freeze({ ...card.mix, again }) : card.mix;
  return cards.map((c) => (c !== taken ? c : {
    ...c, mix: wing ? Object.freeze({ ...mix, wing }) : mix, territory: fillTerritory('open', run.side), planet: false, biome: null, spaceWaves: null, boss: null, twist: null, capital: null, battle: null, ...(card.sky && { environment: environmentOf(card.sky) }),
  }));
}
