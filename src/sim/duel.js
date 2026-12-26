// The squadron duel (docs/superpowers/specs/2026-12-21-squadron-duel-design.md, §4): a sector of its own where your
// squadron meets one of theirs, decided by nerve (squad.js, by DUEL_NERVE below). This is its numbers and pure rules:
// when a card may be one, who flies and how many, the opening half wave and who has won. The world flies it
// (world.js), the run books it (run.js).
import { castOf } from './campaign.js';
import { TIERS, TIER_XP, makePilot, rivalKit } from './pilots.js';
import { flownTier, mateOf } from './squadron.js';
import { SQUAD, leaderOf } from './squad.js';
import { SIDE_IDS } from './sides.js';

export const DUEL = Object.freeze({
  tough: Object.freeze({ rookie: 2.2, regular: 2.55, veteran: 2.4 }), // a rival's hull and shield in a duel, by their tier, times what they are anywhere else…
  fire: 0.72,     // …and their fire on your side does this share of its usual harm: a duel lasts, and costs you about the lives a short one did
  chance: 1 / 2,  // a squadron card is a duel's…
  from: 4,        // …from this sector…
  apart: 2,       // …unless one of this many sectors flown last was one
  formUp: 20,     // seconds to form up once the half wave is down
  range: 600,     // their squadron arrives this far ahead of you
  breakOff: 1500, // the hole you may leave by opens this far astern
  limit: 270,     // seconds after they arrive, the weaker nerve breaks…
  tie: 0.1,       // …and shares this close draw
  most: 5,        // the most ships of theirs
  leaderUp: 10,   // from this sector their leader flies a tier up
  out: 2,         // the most of a side's pilots a duel puts out: any shot down after them count as pulled out
  answer: 12,     // hit a mate's attacker and for this long…
  answerPull: 0.125, // …they pull out only under this share of their hull
});

/**
 * How a side of a duel holds (squad.js's nerve, both sides alike): it is fought till one is nearly beaten. A hurt pilot
 * falls back `rest` seconds behind the others, getting their shield back, comes in again, and leaves for good only once
 * their hull is down to `again` of what it was. One shot down costs 1 of the side's nerve and one who leaves `pulled`;
 * the side breaks with nobody left, and at its `last` nerve: a side of five once four are shot down. No one loss breaks it.
 */
export const DUEL_NERVE = Object.freeze({
  onYou: SQUAD.onYou, pullAt: 0.25, rest: 6, emptied: true, again: 0.75, loss: 1, leaderLoss: 1, pulled: 0.75, back: 0,
  last: (size) => (size >= 5 ? 1 : 0),
  breaks: (nerve, size) => nerve <= DUEL_NERVE.last(size),
});

/** Their side's rules when it flies as rookies (duelTier): only one at a time dares come for you, the others going for your mates. */
export const DUEL_NERVE_GREEN = Object.freeze({ ...DUEL_NERVE, onYou: 1 });

/** Whether a squadron card for sector `sector` may be a duel: `mates` your fit ones, `lastDuel` the last sector that was one (0: none). */
export const duelDue = ({ sector, lastDuel, mates }) => sector >= DUEL.from && mates.length > 0 && !(lastDuel > 0 && lastDuel >= sector - DUEL.apart);

/** The tier their squadron flies at: your named `mates`' average, rounded down. */
export const duelTier = (mates) => TIERS[Math.floor(mates.reduce((n, m) => n + TIERS.indexOf(m.tier), 0) / Math.max(1, mates.length))];

/** How many of theirs meet your wing of `places` at `tier`: veterans as many, others one more, at most DUEL.most. */
export const theirShips = (places, tier) => Math.min(DUEL.most, tier === 'veteran' ? places : places + 1);

/** Half of wave `groups` (rounded up), in their order, with no rogue raid or Reaver in it: the plan passed is unchanged. */
export function halfWave(groups) {
  const own = groups.filter((g) => !g.raid && g.role !== 'reaver');
  let left = Math.ceil(own.reduce((n, g) => n + g.count, 0) / 2);
  const out = [];
  for (const g of own) {
    if (left <= 0) break;
    out.push({ ...g, count: Math.min(g.count, left) });
    left -= g.count;
  }
  return out;
}

/** An unnamed pilot of `side` at `tier`, the `n`th of this duel: they fly for it and are on no roster. */
function reserve(rng, side, tier, n) {
  const p = makePilot(rng.int(0, 0xffffffff), side, { id: `reserve ${side} ${n}`, xp: TIER_XP[tier] ?? 0, taken: [], roster: [] });
  return { ...p, given: 'Reserve', family: 'pilot', callsign: n > 1 ? `RESERVE ${n}` : 'RESERVE' };
}

/**
 * Who flies a duel in sector `sector`, from `rng` (the duel's stream): `{ mates, theirs }`, each its leader first.
 * `mates` (squadron.js mates): your fit `squadron` in your `places`, the rest filled with reserves at their tier (your
 * `rank` opens their guns as a mate's). `theirs` (campaign.js cast): `theirs` of the fit rival `cast`, drawn evenly, at
 * duelTier of your named mates (their kit that tier's), reserves where too few are fit; the one with a score to settle
 * leads, else the best, and from DUEL.leaderUp flies a tier up.
 */
export function duelists(rng, { squadron, cast, places, theirs, sector, side, rank }) {
  const named = squadron.slice(0, places), tier = duelTier(named), rival = SIDE_IDS.find((s) => s !== side);
  const mates = [...named];
  for (let n = 1; mates.length < places; n++) mates.push({ ...mateOf(reserve(rng, side, tier, n), side, { mates: tier, rank }, []), reserve: true });
  const best = leaderOf(mates);
  mates.splice(mates.indexOf(best), 1);
  mates.unshift(best);

  const pool = [...cast], drawn = [];
  while (drawn.length < theirs && pool.length > 0) drawn.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
  for (let n = 1; drawn.length < theirs; n++) drawn.push({ ...castOf(reserve(rng, rival, tier, n)), reserve: true });
  const known = drawn.filter((p) => !p.reserve);
  const leader = leaderOf(known.length > 0 ? known : drawn);
  const flown = [leader, ...drawn.filter((p) => p !== leader)].map((p, i) => {
    const t = i === 0 && sector >= DUEL.leaderUp ? flownTier(tier, TIERS[Math.min(TIERS.length - 1, TIERS.indexOf(tier) + 1)]) : tier;
    return { ...p, tier: t, kit: rivalKit(p.seed, t) };
  });
  return { mates, theirs: flown };
}

/** Who has the duel, `t` seconds after they arrived, between `ours` and `theirs` (squad.js sides): 'won', 'lost', 'drawn' or null (not yet). */
export function judge(ours, theirs, t) {
  if (ours.broken || theirs.broken) return ours.broken && theirs.broken ? 'drawn' : theirs.broken ? 'won' : 'lost';
  if (t < DUEL.limit) return null;
  const lead = ours.nerve / ours.size - theirs.nerve / theirs.size;
  return Math.abs(lead) <= DUEL.tie + 1e-9 ? 'drawn' : lead > 0 ? 'won' : 'lost';
}
