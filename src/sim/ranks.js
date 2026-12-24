// Rank perks (see docs/superpowers/specs/2026-11-26-rank-perks-design.md): what each of a side's ten titled ranks
// brings while you fly for it. The ladder (its thresholds and titles) is sides.js's; this is the one table of what
// the ranks bring, read wherever a perk applies, so no rank is checked anywhere else.
//
// A rank's perk is one or more parts, each its line of text and its `effect`, the values it sets in a ship's perks
// (see rankPerks): later ranks' values replace earlier ones'. A part that leans on a system not built yet names it in
// `needs`; until that system's `built` is true here it brings nothing and the Shop lists it as coming. A PR that
// builds the system switches it on here and reads the part's effect where it applies: that is the whole seam.
// No part touches your own ship's damage or toughness: rank strengthens the ships around you, never yours.
import { RANK_TITLES, STANDING_RANKS } from './sides.js';

/** The systems a waiting perk leans on: whether each is built, and its name as the Shop says it ("coming with …"). */
export const SYSTEMS = Object.freeze({
  pilots: { built: true, name: 'named pilots' },            // the war: named pilots, downed, recovering and replaced (war PR 2)
  squadron: { built: true, name: 'the squadron' },          // the war: your squadron and its named pilots (war PR 3)
  fighters: { built: true, name: 'capital fighters' },      // your capital launching squads in fleet battles (see battle.js) and squadron sectors (see yourcapital.js)
  bombers: { built: true, name: 'fleet battle bombers' },   // your side's bombers on a fleet battle's bombing runs (see battle.js)
  rivals: { built: true, name: 'rival pilots' },            // the war: rival pilots, whose hails speak of your rank (voices/onair.js)
});

/**
 * Rank 1's lift to the elite odds of your allies' arrivals (see wing.js eliteOdds): one step of the wing's ladder,
 * the same lift on its cap.
 */
export const ALLY_ELITE_LIFT = 0.1;

const part = (text, effect, needs = null) => Object.freeze({ text, effect: Object.freeze(effect), needs });

/** The ladder's perks, rank 1 to 10. The numbers for waiting parts are a starting point for the PR that builds their system. */
const PERKS = [
  [part('Your wingmen are more often elites.', { allyElites: ALLY_ELITE_LIFT })],
  [part('Repair and rearm aboard your capital cost 10% less.', { aboard: 0.1 })],
  [part('A third squadron slot.', { squadSlots: 3 }, 'squadron')],
  [part("Your side's downed pilots recover one run sooner (never less than one), and rookies arrive as regulars.", { recovery: 1, rookies: 'regular' }, 'pilots')],
  [
    part('Aboard costs 20% less in all.', { aboard: 0.2 }),
    part('A ship change aboard has no flat fee.', { changeFee: false }),
  ],
  [
    part("Your side's other squads fly a tier better: your capital's fighters launch as regulars, not rookies.", { squadTier: 'regular' }, 'fighters'),
    part("Your side's dress paint and a personal marking on your ships.", { dress: true }),
  ],
  [part('An extra route choice whenever you are in your own territory.', { routeExtra: 1 })],
  [part('Your capital launches an extra squad in squadron sectors and fleet battles.', { extraSquads: 1 }, 'fighters')],
  [
    part('A fourth squadron slot.', { squadSlots: 4 }, 'squadron'),
    part("Your side's bombers in a fleet battle are tougher.", { bomberHull: 1.25 }, 'bombers'),
  ],
  [
    part('Your squadron mates arrive as veterans.', { mates: 'veteran' }, 'squadron'),
    part("Each of your side's other squads is led by an elite.", { squadLeader: 'elite' }, 'fighters'),
    part('Rivals speak of your rank when they meet you.', { known: true }, 'rivals'),
  ],
];

/** Each rank, 1 to 10: its `rank`, `title`, the standing it is reached `at` and its perk's `parts`. */
export const RANKS = Object.freeze(PERKS.map((parts, i) => Object.freeze({ rank: i + 1, title: RANK_TITLES[i + 1], at: STANDING_RANKS[i], parts: Object.freeze(parts) })));

/** The system a part waits on, by its Shop name, or null when it is live. */
export const comingWith = (p) => (p.needs && !SYSTEMS[p.needs].built ? SYSTEMS[p.needs].name : null);

/**
 * Each effect's value before any rank brings it. `mates` is the least tier a squadron mate flies at (see squadron.js
 * flownTier): before Grand Marshal, their own.
 */
const UNSET = { allyElites: 0, aboard: 0, dress: false, routeExtra: 0, squadSlots: 2, recovery: 0, rookies: 'rookie', changeFee: true, squadTier: 'rookie', extraSquads: 0, bomberHull: 1, mates: 'rookie', squadLeader: null, known: false };

const live = RANKS.flatMap((r) => r.parts.filter((p) => comingWith(p) === null));

/**
 * The perks of no rank: every live effect unset, and `rank` 0. A ship's perks carry the `rank` itself for what opens by
 * rank alone, outside this table: the new primaries your allies may carry (kits.js gunsAtRank), as the side issues
 * them what it has issued you.
 */
export const NO_PERKS = Object.freeze({ ...Object.fromEntries(live.flatMap((p) => Object.keys(p.effect)).map((k) => [k, UNSET[k]])), rank: 0 });

/** The perks rank `rank` brings (0 to 10): every live part of every rank up to it, a later rank's value replacing an earlier one's. */
export function rankPerks(rank) {
  const out = { ...NO_PERKS, rank: Math.max(0, Math.min(RANKS.length, rank)) };
  for (const r of RANKS.slice(0, rank)) for (const p of r.parts) if (comingWith(p) === null) Object.assign(out, p.effect);
  return out;
}
