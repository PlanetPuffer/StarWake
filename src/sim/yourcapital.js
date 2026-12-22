// Your side's capital in squadron sectors (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §3 and
// "Built: PR 4"): when a route card holds it, the numbers of its cover (its point-defence turrets firing for you near
// its hull), and how its allies come and go. The world flies it (see world.js); the run draws the cards (see run.js).
// Pure: every draw is from the stream it is handed.
import { CAPITALS } from './capitalraid.js';
import { isSquadron } from './sectormix.js';

/**
 * A squadron card holds your side's capital with these odds, by its role: a defence of your own space more often than
 * an attack into the rival's (it holds your line; an attack goes out ahead of it). With the line in the middle about
 * 45% of squadron sectors.
 */
export const YOUR_CAPITAL_ODDS = Object.freeze({ defence: 0.6, attack: 0.3 });

/**
 * Whether a route card of `mix` (see sectormix.js) for a pilot of `side` holds your side's capital, and whose: its
 * design (see capitalraid.js CAPITALS), or null. Only a squadron's, never a planet's (a planet sector's legs are
 * separate sims, and its space leg is one wave), only for a side with a capital, with YOUR_CAPITAL_ODDS of its role,
 * from `rng`, always one draw, so one card's never shifts another's.
 */
export function yourCapital(rng, { side, mix, planet }) {
  const roll = rng.next();
  if (!isSquadron(mix) || planet || !CAPITALS[side]) return null;
  return roll < YOUR_CAPITAL_ODDS[mix.role] ? CAPITALS[side] : null;
}

/** Your capital lies broadside this far ahead of you as the sector opens, already there: it holds the line you jump to. */
export const YOURS_AHEAD = 450;

/**
 * Its cover: each point-defence mount (and a Bastion's terrace mount), and a gun in each bay's mouth facing out of it,
 * fires a bolt of your side's kind every COVER_EVERY at the nearest enemy within COVER_REACH of it, inside COVER_CONE
 * of the way it faces, with no hull in the way, led, of COVER_DAMAGE grown as the wing's guns are (see wing.js
 * wingGrowth). With none to fire at, a gun looks again after COVER_IDLE. It reaches only the space near its hull: a
 * fight a few hundred off it is yours. The bay guns keep the bays' mouths clear: a Bastion's mounts all face up or
 * down and its terraces shade its bays, so none of them sees a ship waiting off a bay (see the camping test).
 */
export const COVER_REACH = 250;
export const COVER_EVERY = 0.9;
export const COVER_DAMAGE = 6;
export const COVER_CONE = (80 * Math.PI) / 180;
export const COVER_IDLE = 0.25;

/** A General's extra squad (ranks.js `extraSquads`): this many allies held aboard, each launched in place of one lost. */
export const SQUAD = 2;

/** `mix` with your capital `design` in it (null: `mix` as it is). */
export const withCapital = (mix, design) => (design ? { ...mix, capital: design } : mix);

/** The design of your side's capital in a sector of `mix` (null: none, a sim with no run), or null. */
export const capitalOf = (mix) => (isSquadron(mix) ? mix.capital ?? null : null);
