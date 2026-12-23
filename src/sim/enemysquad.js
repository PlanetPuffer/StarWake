// The enemy's named squadron in a fleet battle (docs/superpowers/specs/2026-12-21-fleet-war-design.md §7): as many
// pilots of the rival cast as you bring, who arrive together and go for your capital's open parts. This is
// its numbers and pure rules: who flies, which of them strike, and what a striker goes for. The world flies them,
// sends the hurt home and brings them back (see world.js stepRivals).
import { castOf } from './campaign.js';
import { DUEL, duelTier } from './duel.js';
import { partFor, stillOn, turnOn } from './fleetjobs.js';
import { TIERS, TIER_XP, makePilot, rivalKit } from './pilots.js';
import { leaderOf } from './squad.js';

/** They arrive this long after the battle opens (s). */
export const SQUADRON_AT = 60;
/** As many as you bring, but this many at least and at most. */
export const SQUADRON_LEAST = 2;
export const SQUADRON_MOST = 4;
/** This share of them, rounded up, are strikers, the last of them first: 1, all of them (see the spec's "Built"). */
export const STRIKER_SHARE = 1;
/** A striker's fire does this many times as much to your capital's parts. */
export const STRIKER_FIRE = 12;
/** They fly this many tiers above your mates' average. */
export const TIER_UP = 0;
/** One gone home hurt is back out after this long (s). */
export const HOME_TIME = 20;
/** They jump in this far off their capital toward yours. */
export const ARRIVE_OUT = 500;

const tierAt = (tier, up) => TIERS[Math.max(0, Math.min(TIERS.length - 1, TIERS.indexOf(tier) + up))];

/** An elite in a place the cast cannot fill, the `n`th: they fly for this battle and are on no roster. */
function elite(rng, side, tier, n) {
  const p = makePilot(rng.int(0, 0xffffffff), side, { id: `elite ${side} ${n}`, xp: TIER_XP[tier] ?? 0, taken: [], roster: [] });
  return { ...castOf(p), given: 'Elite', family: 'pilot', callsign: n > 1 ? `ELITE ${n}` : 'ELITE', reserve: true };
}

/**
 * Who meets your named `mates` in a battle in sector `sector`, from `rng`, the leader first: a sworn rival of the fit
 * `cast` (campaign.js castFor), else your nemesis, else the best (squad.js leaderOf), the rest of the cast drawn evenly,
 * and an elite in each place it cannot fill. They fly at your mates' average tier (TIER_UP above it), their kit that
 * tier's, and from DUEL.leaderUp their leader one more. `rival` is their side.
 */
export function enemySquadron(rng, { cast, mates, sector, side }) {
  const count = Math.max(SQUADRON_LEAST, Math.min(SQUADRON_MOST, mates.length)), tier = tierAt(duelTier(mates), TIER_UP);
  const pool = [...cast], drawn = [];
  if (pool.length > 0) drawn.push(...pool.splice(pool.indexOf(leaderOf(pool)), 1));
  while (drawn.length < count && pool.length > 0) drawn.push(...pool.splice(rng.int(0, pool.length - 1), 1));
  for (let n = 1; drawn.length < count; n++) drawn.push(elite(rng, side, tier, n));
  return drawn.map((p, i) => {
    const t = i === 0 && sector >= DUEL.leaderUp ? tierAt(tier, 1) : tier;
    return { ...p, tier: t, kit: rivalKit(p.seed, t) };
  });
}

/** Whether the `i`th of a squadron of `n` is a striker. */
export const strikes = (i, n) => i >= n - Math.ceil(n * STRIKER_SHARE);

/** A striker's goal: `part` (what it holds), and the turning on whoever hits it, as a fleet ship's (see fleetjobs.js). */
export const createStrike = () => ({ part: null, on: null, until: -Infinity, deaf: -Infinity, seen: -Infinity });

/**
 * What striker `e` goes for at `now`: a part of capital `cap`'s it can hurt (`open`), held while it can, what opens a
 * section first; hit by `hit` from near (the last ship to hurt it, or null), it turns on them a while, as a fleet ship
 * does. Null with no part to go for: it flies as any rival.
 */
export function strikeQuarry(e, cap, hit, now, open) {
  const s = e.strike;
  const on = stillOn(e, s, now);
  if (on) return on;
  if (!(s.part?.alive && open(s.part))) s.part = partFor('break', cap, e.flight.position, open);
  return turnOn(e, s, s.part ? hit : null, now) ?? s.part;
}
