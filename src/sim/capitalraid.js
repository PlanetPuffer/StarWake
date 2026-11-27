// An enemy capital ship's working parts and its raid sector (see docs/superpowers/specs/2026-11-26-capital-ships-design.md
// §1, §2 and "Built: PR 2"): the numbers, the crippled rule, the fighters it carries and how they come and go, and when
// a route card holds a capital. The world pins the parts on, flies the fighters and directs the sector (see world.js);
// the run draws the cards and plans the complement (see run.js). Pure: every draw is from the stream it is handed.

import { isSquadron } from './sectormix.js';

/** The capital ship each side flies, by its design (see gen/capitalplan.js); a side without one has no raid sectors yet. */
export const CAPITALS = Object.freeze({ compact: 'meridian' });

/**
 * A capital raid is a rival's space from this sector (the bands put it here, see tests/curve.test.js: from sector 7 a
 * Hegemony pilot's step into one from the Compact's space before it is a wall)…
 */
export const CAPITAL_RAID_FROM = 8;
/** …each such card one with these odds (drawn on its own stream, see raidCard)… */
export const CAPITAL_RAID_ODDS = 0.3;
/** …and a run meets at most this many. */
export const CAPITAL_RAIDS_MOST = 2;

/** Crippled with this many of its point-defence turrets down (two thirds of the Meridian's 36) and every bay. */
export const CRIPPLE_TURRETS = 24;
/** The roles of its parts. */
export const TURRET = 'pdturret', BAY = 'bay', ENGINE = 'engine', EMITTER = 'emitter';

/** Crippled, it drifts: its way slows by this share a second (from its crawl, about 60 more at most)… */
export const DRIFT_DRAG = 0.1;
/** …and it rolls over about its length this fast (radians a second), dead in space. */
export const CRIPPLED_ROLL = (0.6 * Math.PI) / 180;

/**
 * The fighters it carries: its complement is this share of what its sector's waves would be (see run.js
 * planComplement): less than half, as its turrets fight beside them and its repaired fighters come back (the bands
 * put it here, with the turrets' fire interval, see tests/curve.test.js).
 */
export const COMPLEMENT_SHARE = 0.47;
/** The first of its groups, this much of it, warp in beside it as its escort; the rest launch from its bays. */
export const ESCORT_SIZE = 3;
/** Each bay launches its next group this often while the field has room for it… */
export const LAUNCH_EVERY = 5;
/** …each ship of a group this long after the one before, out of the same mouth (as a carrier boss's bays fling them). */
export const LAUNCH_RIPPLE = 0.45;
/** A fighter of its whose hull falls to this share breaks off for a bay… */
export const RETREAT_AT = 0.4;
/** …where it is repaired and rearmed over this long, and comes back out. */
export const REPAIR_TIME = 9;
/** A docking fighter makes for this far out in front of its bay's mouth before it turns in… */
export const APPROACH = 70;
/** …once it is this near that point. */
export const LINED_UP = 25;

/** A raid's escort jumps in this far off the capital's flank toward you, and this far apart along it. */
export const ESCORT_OUT = 260;
export const ESCORT_SPREAD = 40;
/** A raid's capital warps in this far ahead of you as the sector opens, broadside, so you watch it come. */
export const RAID_AHEAD = 750;

/** Whether `cap` (one carrying parts) is crippled: CRIPPLE_TURRETS of its turrets down and all its bays. */
export function crippled(cap) {
  let down = 0, bays = 0;
  for (const p of cap.parts) {
    if (p.role === TURRET && !p.alive) down++;
    else if (p.role === BAY && p.alive) bays++;
  }
  return down >= CRIPPLE_TURRETS && bays === 0;
}

/** The share of its engines standing (1 with none planned): its speed and its turn. */
export function driveOf(cap) {
  const engines = cap.parts.filter((p) => p.role === ENGINE);
  return engines.length ? engines.filter((p) => p.alive).length / engines.length : 1;
}

/** Whether part `p` of a capital is shielded: a turret or bay in a section whose ring's emitters still stand. */
export function shielded(p) {
  const section = p.mount.section;
  if (section === null || (p.role !== TURRET && p.role !== BAY)) return false;
  return p.mount.host.parts.some((e) => e.alive && e.role === EMITTER && e.mount.shields === section);
}

/** How many of `groups`, from the first, make its escort: up to ESCORT_SIZE ships, one group at least. */
export function escortOf(groups) {
  let n = 0, ships = 0;
  while (n < groups.length && (n === 0 || ships + groups[n].count <= ESCORT_SIZE)) ships += groups[n++].count;
  return n;
}

/**
 * Whether a route card for sector `k` of `mix` (see sectormix.js) held by `territory` holds a capital raid, and whose:
 * the design of the capital of the side whose space it is (see CAPITALS), or null. Only a solo sector in a rival's
 * space from CAPITAL_RAID_FROM (never a squadron's attack there: a raid is a solo sector), never a planet sector,
 * while the run has met (and the cards beside it hold, `drawn`) fewer than CAPITAL_RAIDS_MOST (`raids` counts both)
 * and none of the cards beside it holds one, with CAPITAL_RAID_ODDS from `rng` (drawn for every card, so one card's
 * draw never shifts another's). Only a side in CAPITALS has one: today the Compact, so a pilot
 * meets one only where the Compact holds a rival's space (the Hegemony's pilots, and an unaligned one's); a side's
 * capital added there brings its raids with it.
 */
export function raidCard(rng, { k, mix, territory, planet, raids, drawn = 0 }) {
  const roll = rng.next();
  if (k < CAPITAL_RAID_FROM || planet || drawn > 0 || raids >= CAPITAL_RAIDS_MOST || isSquadron(mix) || territory.kind !== 'rival') return null;
  const design = CAPITALS[territory.sides[0]] ?? null;
  return design && roll < CAPITAL_RAID_ODDS ? design : null;
}
