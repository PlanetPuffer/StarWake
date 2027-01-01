// Wrecks wake (the creature expansion, §1): where the Bloom is, a ship that dies leaves a wreck the Bloom can claim.
// Growth creeps over it (a `husk`, a creature of the Bloom's standing where the ship died, or riding the largest hulk
// of a big ship's wreck) for WAKE_TIME, and the wreck rises as a fusion of the ship it was, at WAKE_HULL of its fused
// toughness, unless the growth is shot away first. Capped at WAKE_CAP claims a sector, so a fight always ends. The
// world does the claiming, the creeping and the rising (see world.js noteClaim, beginClaim and stepClaims); this is their rules.
import { ROLE_STATS } from './ai.js';
import { SIDE_IDS, ownSide } from './sides.js';
import { SIDE_ROLES } from '../gen/sidekits.js';
import { BOSS_PHASES } from './boss.js';
import { bloomIn } from './territory.js';

/** How long the growth creeps over a wreck before it rises (s): long enough to turn and shoot it. */
export const WAKE_TIME = 6;
/** A woken ship rises at this share of the toughness its role has fused (see fusion.js fusionStats). */
export const WAKE_HULL = 0.5;
/** The most wrecks the Bloom claims a sector (each claim counts, whether it rises or is shot away). */
export const WAKE_CAP = 3;
/** A woken ship pays this share of its points when killed, so it cannot be farmed; it drops and pays nothing else. */
export const WAKE_SCORE = 0.25;
/** The growth (the husk) is this share of the toughness the ship would rise with: a few shots take it. */
export const HUSK_SHARE = 0.25;
/** A husk on a small ship's wreck stands this many times the ship's radius: a knot of growth where it died. */
export const HUSK_SIZE = 1.2;
/**
 * A husk on a hulk is this share bigger than the hulk's sphere: past the tips of its chunk (which reach 1 / HULK_FILL
 * of it, see wreck.js), so the growth shows over the wreck and a shot meets it before the hulk.
 */
export const HUSK_OVER = 1.5;

/** The sides a woken ship can have been built by: the playable two and the rogues. */
const HOSTS = new Set([...SIDE_IDS, 'rogue']);

/**
 * Whether a wreck may begin to wake in a sector held by `territory` while the director is at `phase`: only where the
 * Bloom is (its own space or a border with it, see territory.js bloomIn: a sector that merely has the field's
 * creatures does not count), and only while a wave is fought (`wave`; `free`, a sandbox with no sector, is one
 * endless wave). So nothing begins to wake in the arrival, a breather, the boss stage (after the sector's last wave is
 * down), a descent, on a surface, or in a sector with no waves (a capital raid, a fleet battle, an escort).
 */
export const wakesIn = (territory, phase) => bloomIn(territory) && (phase === 'wave' || phase === 'free');

/**
 * What a destroyed `ship` would wake as: `{ role, host }`, a fusion of `role` its `host` side built, or null when it
 * cannot wake. A ship that woke once never wakes again (`woken`); a fusion that never woke can, once. Never the
 * player, the freighter, a creature, a boss or its parts, a capital or its parts, a fenced ship, a ground target or a ship the Bloom can't have (`untaken`: see ai.js rideable). An
 * enemy wakes as its own role (a shared raider role or a side-unique one); a wingman as its called role (a side
 * fighter's), else, flying a player ship, as a strafer (as a fused wingman pays), and so does a named rival. Its host is the side that built it:
 * a fusion's host, a taken ship's side before the rider (see the world's take), else its side.
 */
export function wakeAs(ship) {
  if (ship.woken || ship.freighter || ship.mount || ship.capital || ship.fenced || ship.grounded || ship.role === 'player') return null;
  const host = ship.fusion ?? ship.taken?.from ?? ship.side;
  if (!HOSTS.has(host)) return null;
  if (ship.wing || ship.role === 'rival') return { role: ship.built?.role ?? 'strafer', host };
  const stats = ROLE_STATS[ship.role];
  if (!stats || stats.creature || stats.untaken || ship.role in BOSS_PHASES) return null;
  return SIDE_ROLES.has(ship.role) || ownSide(ship.role) !== null ? { role: ship.role, host } : null;
}
