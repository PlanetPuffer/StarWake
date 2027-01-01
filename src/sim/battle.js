// A fleet battle (see docs/superpowers/specs/2026-11-26-fleet-battles-design.md §3, §4 and "Built: PR 3"): two
// capitals of hostile sides, each with its hull bar, its parts and its fleet, trade broadsides (capitalfight.js) in a
// tug of war: each defence a capital loses raises the damage the other's guns do to it, its engines down lower its own,
// its bays down launch fewer of its fighters and bombers. Bombers of both sides fly bombing runs at the other's parts,
// which only they and you can break. The numbers, a fleet ship's fitting and the guns' scale; what the fleets are and
// what each ship goes for is fleetjobs.js; the world flies it (see world.js openBattle). Pure: it draws nothing.
import { Vector3 } from 'three';
import { BAY, CAPITALS, ENGINE, silenced, works } from './capitalraid.js';
import { GUN_FLOOR } from './capitalfight.js';
import { DESTROYERS } from './destroyer.js';

/** The capital side `side` fights a battle in: its own (CAPITALS), the Meridian standing in for a side with none yet. */
export const battleDesign = (side) => CAPITALS[side] ?? 'meridian';

/** The capitals start this far apart, centre to centre, flank to flank, and close slowly (see capitalfight.js fightHeading). */
export const BATTLE_APART = 1800;
/** Yours jumps in this far behind where the sector brings you in, broadside across it (and you aboard: see the opening). */
export const BATTLE_BESIDE = 260;
/**
 * The opening (the fleet battles design, §2): you are aboard your capital as it drops out of warp (CAPITAL_ARRIVAL,
 * seen from outside), then in the bay whose mouth faces the rival for this many seconds, then launched as landing
 * launches you. Fire, boost or a secondary skips it (see world.js stepOpening).
 */
export const OPENING_BAY = 1.5;

/** The roles that fly as bombers: those that carry missiles (the frigate) and heavy guns (the gunboat). */
export const BOMBER_ROLES = Object.freeze(['frigate', 'gunboat']);

/** The thin escort of larger ships that jumps in beside each capital as the battle opens. */
export const BATTLE_ESCORT = Object.freeze([Object.freeze({ role: 'gunboat', count: 1 }), Object.freeze({ role: 'frigate', count: 1 })]);
/** An escort ship jumps in this far off its capital's flank toward the foe, and this far apart along it. */
export const BATTLE_ESCORT_OUT = 400;
export const BATTLE_ESCORT_SPREAD = 160;

/**
 * The navies' destroyers (the destroyers' design, §3): so many seconds into the battle each of a side's jumps in at its
 * station (see stationOf), the first beside its gunboat and frigate on your side and in their place on the rival's, each later
 * one in that of DESTROYER_WEIGHT of its reserve, your side's and the rival's (see fleetjobs.js makeRoom).
 */
export const DESTROYERS_AT = Object.freeze([0, 45, 120]);
export const DESTROYER_WEIGHT = Object.freeze({ ours: 1, theirs: 14 });
/**
 * A destroyer leads out ahead of its fleet: its station is `off` its capital's middle (its turrets reach 500, and who fights a
 * destroyer does it from some 300 off; its leash is 200), `toward` of the way to the foe's, the rest over or under that way, the third `aside` along it.
 */
export const STATION = Object.freeze({ off: 850, toward: 1 / 3, aside: 300 });
const _toward = new Vector3(), _up = new Vector3();
/** The station of destroyer `i` of capital `cap` against `foe`, into `out`. */
export function stationOf(cap, foe, i, out) {
  const { position, quaternion } = cap.flight, apart = _toward.copy(foe.flight.position).sub(position).length(), on = apart * STATION.toward;
  _toward.divideScalar(apart || 1);
  _up.set(0, i % 2 ? -1 : 1, 0).applyQuaternion(quaternion);
  _up.addScaledVector(_toward, -_up.dot(_toward)).normalize();
  out.copy(position).addScaledVector(_toward, on).addScaledVector(_up, Math.sqrt(Math.max(0, STATION.off ** 2 - on * on)));
  return i < 2 ? out : out.addScaledVector(_toward.cross(_up), STATION.aside);
}
/** How many destroyers a side has in sector `s`: the rival's 2, your own (`yours`) 1, one more each from sector 9; the Bloom none. */
export const destroyersOf = (side, s, yours) => (DESTROYERS[side] ? (yours ? 1 : 2) + (s >= 9 ? 1 : 0) : 0);

/** A fleet ship's fire does this many times as much to a ship of the other fleet (the fleet war design, §3: ships must die); to you, your mates and named pilots what it does anywhere. */
export const FLEET_FIRE = 3;
/** The share of your damage a battle capital's parts take (the owner's number); a cruiser's, a raid's, and a finisher's in either, take all of it. */
export const YOUR_FIRE = 0.4;

/**
 * The tug of war. A capital's guns do `1 + DEFENCE_GAIN × d` times their base to it, where `d` is the share of its
 * defences (every part that is neither a bay nor an engine: its turrets and its side's special, by their hull) that
 * are down…
 */
export const DEFENCE_GAIN = 0.5;
/** …and `1 − ENGINE_LOSS × e` times, where `e` is the share of its own engines down; never below GUN_FLOOR. */
export const ENGINE_LOSS = 0.25;

/** The beaten fleet's ships scatter and warp out one after another, this many seconds apart (see the world's endBattle). */
export const SCATTER_GAP = 0.25;

/**
 * A battle capital's part waits this many seconds after a hit before its shield comes back (3 elsewhere). Bombers'
 * fire is sparse: at 3 the Meridian's shielded emitters, which guard its turrets, healed between hits and the
 * Hegemony's bombers broke almost nothing (the Meridian won by about a tenth of a bar, either way round); at 5 the
 * two hold the even bands both ways round (see tests/battlemodel.test.js). It slows the shield back on every battle part, so your fire breaks them faster too.
 */
export const PART_REGEN_DELAY = 5;

/** What a squad tier (see the rank perks' `squadTier`) makes of a fleet ship's hull and shield. */
export const TIER_HULL = Object.freeze({ rookie: 1, regular: 1.15 });
/** A squad's elite leader (see the rank perks' `squadLeader`): its first ship's hull and shield are this many times. */
export const LEADER_HULL = 1.5;

/** Whether part `p` (of a capital's) is one of its defences: its turrets and its side's special, not a bay or an engine. */
export const isDefence = (p) => p.role !== BAY && p.role !== ENGINE;

/** The share of capital `cap`'s defences down, by their hull (0 with none): a silenced gun counts as down, and what is under repair. */
export function defencesDown(cap) {
  let all = 0, down = 0;
  for (const p of cap.parts) {
    if (!isDefence(p)) continue;
    all += p.dmg.hullMax;
    if (!works(p) || silenced(p)) down += p.dmg.hullMax;
  }
  return all > 0 ? down / all : 0;
}

/**
 * What capital `cap`'s guns do to its foe `foe`, as times their base (its `guns.scale`): raised by the foe's defences
 * down, lowered by its own engines down (its `drive`, the share standing), never below GUN_FLOOR; a crippled capital's
 * at GUN_FLOOR. The main guns are never broken.
 */
export function gunScale(cap, foe) {
  if (cap.crippled) return GUN_FLOOR;
  return Math.max(GUN_FLOOR, (1 + DEFENCE_GAIN * defencesDown(foe)) * (1 - ENGINE_LOSS * (1 - cap.drive)));
}

/**
 * What a fleet ship of `role` flying for your side is made by the rank perks `perks` (sim.ship.perks): its hull and
 * shield's multiplier (its squad's tier; its bomber hull if it is a bomber, an elite leader's if it `leads` its group,
 * neither for an `escort`, which is no bomber and no squad). A rival's fleet takes none: rank tilts a battle only
 * through your side's ships.
 */
export function perkHull(role, perks, leads, escort = false) {
  if (!perks) return 1;
  const bomber = !escort && BOMBER_ROLES.includes(role) ? perks.bomberHull ?? 1 : 1;
  const leader = !escort && leads && perks.squadLeader === 'elite' ? LEADER_HULL : 1;
  return (TIER_HULL[perks.squadTier] ?? 1) * bomber * leader;
}
