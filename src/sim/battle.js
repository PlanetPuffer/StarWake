// A fleet battle (see docs/superpowers/specs/2026-11-26-fleet-battles-design.md §3, §4 and "Built: PR 3"): two
// capitals of hostile sides, each with its hull bar, its parts and its fleet, trade broadsides (capitalfight.js) in a
// tug of war: each defence a capital loses raises the damage the other's guns do to it, its engines down lower its own,
// its bays down launch fewer of its fighters and bombers. Bombers of both sides fly bombing runs at the other's parts,
// which only they and you can break. The numbers, the fleets' complement and fitting, the guns' scale and a bomber's
// pick; the world flies it (see world.js openBattle). Pure: it draws nothing.
import { BATTERY, BAY, CAPITALS, EMITTER, ENGINE, NODE, silenced } from './capitalraid.js';
import { GUN_FLOOR } from './capitalfight.js';
import { FACING_AWAY, facing } from './targeting.js';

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

/**
 * A fleet's complement, the same for both sides (so neither is favoured): these groups in turn, each `{ role, count }`,
 * FLEET_ROUNDS times over. Thirty ships, a fifth of them bombers, each round led by one so a bomber is among the first
 * out while the escort takes a third of SIDE_CAP.
 */
export const FLEET_ROUND = Object.freeze([
  Object.freeze({ role: 'frigate', count: 1 }), Object.freeze({ role: 'dart', count: 3 }), Object.freeze({ role: 'gunboat', count: 1 }),
  Object.freeze({ role: 'strafer', count: 2 }), Object.freeze({ role: 'dart', count: 3 }),
]);
export const FLEET_ROUNDS = 3;
/** A squad, the group a General's capital launches more of (see the rank perks' `extraSquads`). */
export const SQUAD = Object.freeze({ role: 'dart', count: 3 });

/** The thin escort of larger ships that jumps in beside each capital as the battle opens. */
export const BATTLE_ESCORT = Object.freeze([Object.freeze({ role: 'gunboat', count: 1 }), Object.freeze({ role: 'frigate', count: 1 })]);
/** An escort ship jumps in this far off its capital's flank toward the foe, and this far apart along it. */
export const BATTLE_ESCORT_OUT = 400;
export const BATTLE_ESCORT_SPREAD = 160;

/**
 * The most of a fleet's ships out at once, its escort among them (the performance budget, see
 * tests/fleetperf.test.js). The two capitals and their 106 parts cost most of a battle's step whatever the cap: ten
 * each stepped at about 1.7 times the busiest boss sector's, six at 1.2 to 1.7, four at 1.15 to 1.3. Six keeps a
 * fleet's bombers out beside its escort; the budget itself is the owner's call (see the spec's Built: PR 3).
 */
export const SIDE_CAP = 6;

/**
 * The tug of war. A capital's guns do `1 + DEFENCE_GAIN × d` times their base to it, where `d` is the share of its
 * defences (every part that is neither a bay nor an engine: its turrets and its side's special, by their hull) that
 * are down…
 */
export const DEFENCE_GAIN = 0.9;
/** …and `1 − ENGINE_LOSS × e` times, where `e` is the share of its own engines down; never below GUN_FLOOR. */
export const ENGINE_LOSS = 0.5;

/** The beaten fleet's ships scatter and warp out one after another, this many seconds apart (see the world's endBattle). */
export const SCATTER_GAP = 0.25;

/**
 * A battle capital's part waits this many seconds after a hit before its shield comes back (3 elsewhere). Bombers'
 * fire is sparse: at 3 the Meridian's shielded ring emitters, which guard its turrets, healed between hits and the
 * Hegemony's bombers broke almost nothing (the Meridian won by about a tenth of a bar, either way round); at 5 the
 * Meridian against the Bastion holds the even bands both ways round, leaning about 0.035 of a bar the Meridian's way
 * (see tests/battlemodel.test.js). It slows the shield back on every battle part, so your fire breaks them faster too.
 */
export const PART_REGEN_DELAY = 5;

/** What a squad tier (see the rank perks' `squadTier`) makes of a fleet ship's hull and shield. */
export const TIER_HULL = Object.freeze({ rookie: 1, regular: 1.15 });
/** A squad's elite leader (see the rank perks' `squadLeader`): its first ship's hull and shield are this many times. */
export const LEADER_HULL = 1.5;

/** Whether part `p` (of a capital's) is one of its defences: its turrets and its side's special, not a bay or an engine. */
export const isDefence = (p) => p.role !== BAY && p.role !== ENGINE;

/** The share of capital `cap`'s defences down, by their hull (0 with none): a silenced gun counts as down. */
export function defencesDown(cap) {
  let all = 0, down = 0;
  for (const p of cap.parts) {
    if (!isDefence(p)) continue;
    all += p.dmg.hullMax;
    if (!p.alive || silenced(p)) down += p.dmg.hullMax;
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
 * The groups a capital carries into a battle, in the order its bays launch them: FLEET_ROUND FLEET_ROUNDS times, and
 * `extra` more squads (SQUAD) after the first round.
 */
export function fleetGroups(extra = 0) {
  const round = FLEET_ROUND.map((g) => ({ ...g }));
  const groups = [];
  for (let r = 0; r < FLEET_ROUNDS; r++) {
    groups.push(...round.map((g) => ({ ...g })));
    if (r === 0) for (let k = 0; k < extra; k++) groups.push({ ...SQUAD });
  }
  return groups;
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

/**
 * What a bomber goes for first among a capital's parts (see bombTarget): its ring emitters, batteries and fire control,
 * which open and silence a section; then its other defences, which raise what the foe's guns do to it; then its bays,
 * which launch its fleet; its engines last, since each one down slows the battle for both.
 */
const bombOrder = (p) => (p.role === EMITTER || p.role === BATTERY || p.role === NODE ? 0 : isDefence(p) ? 1 : p.role === BAY ? 2 : 3);

/**
 * A bomber's mark among capital `cap`'s parts from `from`: of the standing ones it can hurt (`open`, the world's: not
 * shielded), the nearest of the kind it goes for first (see bombOrder), one facing it before one facing away (its own
 * hull between: see targeting.js facing), or null with none.
 */
export function bombTarget(cap, from, open) {
  let best = null, bestOrder = Infinity, bestD = Infinity;
  for (const p of cap.parts) {
    if (!p.alive || p.hidden || !open(p)) continue;
    const k = bombOrder(p);
    if (k > bestOrder) continue;
    const d = p.flight.position.distanceToSquared(from) * (facing(p, from) ? 1 : FACING_AWAY ** 2);
    if (k < bestOrder || d < bestD) [best, bestOrder, bestD] = [p, k, d];
  }
  return best;
}
