// Kits: what an elite or a bounty's ace carries from the player's own roster (arsenal.js), so it fights as you do, and
// what an elite wingman carries on your side. Pure planning data and numbers; the world arms a ship with its kit and
// runs each item through the player's own weapon code.
import { MAX_LEVEL, MIN_LEVEL, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS, atLevel, commonIds, statsFor } from './arsenal.js';
import { primaryShot } from './guns.js';

/**
 * Each kit role's roster primary (a bolt-firing role's guns become one of these; the rest have none, their act being
 * their weapon) and the secondaries it may carry.
 */
export const KITS = Object.freeze({
  dart: Object.freeze({ primary: ['pulse'], secondaries: ['mines', 'flak'] }),
  strafer: Object.freeze({ primary: ['pulse', 'scatter'], secondaries: ['seeker', 'emp', 'flak'] }),
  gunboat: Object.freeze({ primary: ['rail', 'pulse'], secondaries: ['swarm', 'seeker', 'flak'] }),
  sniper: Object.freeze({ primary: [], secondaries: ['lance', 'mines'] }),
  frigate: Object.freeze({ primary: [], secondaries: ['seeker', 'swarm'] }),
  minelayer: Object.freeze({ primary: [], secondaries: ['flak', 'emp'] }),
  rammer: Object.freeze({ primary: [], secondaries: ['mines', 'emp'] }),
  shielder: Object.freeze({ primary: [], secondaries: ['emp'] }),
});

const ELITE_LEVEL = 1; // an elite's items are at this level…
const ACE_LEVEL = 3;   // …and an ace's at this

export const KIT_DPS = 1.25; // a kit primary deals this many times its role's own guns' damage per second
/**
 * A kit secondary's damage, as a share of the item's at its level (before the difficulty's, or for a wingman the
 * wing's growth). Only an elite wingman carries the penetrator.
 */
export const KIT_SCALE = Object.freeze({ seeker: 0.8, penetrator: 0.8, swarm: 0.75, lance: 0.125, flak: 0.5, mines: 0.4 });
/**
 * A kit secondary's recharge where it is not the item's, at levels 1 and 5 (between, linearly): the lance keeps the
 * one from before the player's was reworked (docs/superpowers/specs/2026-11-25-lance-rework-design.md), so a sniper,
 * an ace and a wingman fire theirs as often as they did. (Its damage stays too, by KIT_SCALE.)
 */
export const KIT_RECHARGE = Object.freeze({ lance: Object.freeze([10, 6]) });
const KIT_SLOW = 1.5; // an enemy's lock and paint take this many times the player's

/** The modules a kit may carry (overdrive only with a roster primary to drive); the cloak and the drone stay the player's. */
export const KIT_MODULES = Object.freeze(['flares', 'repair', 'overdrive']);
/** The shields an ace carries one of, as the player carries a shield beside its module. */
export const ACE_SHIELDS = Object.freeze(['bulwark', 'nova']);
/**
 * The ally pool an elite wingman's kit is drawn from, in place of a role's row: any of your primaries, secondaries and
 * shields, and any module but the cloak (a cloaked ally just leaves the fight) and the drone (a drone of a drone);
 * never side gear (arsenal.js `side`), which is yours alone.
 */
export const ALLY_KIT = Object.freeze({
  primary: commonIds(PRIMARY_IDS), secondaries: commonIds(SECONDARY_IDS), shields: commonIds(SHIELD_IDS),
  modules: Object.freeze(commonIds(MODULE_IDS).filter((id) => id !== 'cloak' && id !== 'drone')),
});

/**
 * The kit `role` carries, drawn from `rng` in this order: `{ primary, secondaries: [id], module, shield, level }`,
 * or null for a role with no row (a creature, a boss, a part or a ground target). One of each at most: a primary (a
 * gun role's), a secondary and a module (KIT_MODULES). An elite's are at ELITE_LEVEL, with no shield; an `ace`'s at
 * ACE_LEVEL, its secondary from its row widened with the strafer's and the gunboat's, and it carries one of
 * ACE_SHIELDS. A `wingman`'s is all four from ALLY_KIT, at one level drawn evenly from 1 to 5.
 */
export function planKit(rng, role, ace = false) {
  if (role === 'wingman') {
    return {
      primary: rng.pick(ALLY_KIT.primary), secondaries: [rng.pick(ALLY_KIT.secondaries)], module: rng.pick(ALLY_KIT.modules),
      shield: rng.pick(ALLY_KIT.shields), level: rng.int(MIN_LEVEL, MAX_LEVEL),
    };
  }
  if (!Object.hasOwn(KITS, role)) return null;
  const row = KITS[role];
  const primary = row.primary.length ? rng.pick(row.primary) : null;
  const secondary = rng.pick(ace ? aceSecondaries(role) : row.secondaries);
  const module = rng.pick(primary ? KIT_MODULES : KIT_MODULES.filter((id) => id !== 'overdrive'));
  const shield = ace ? rng.pick(ACE_SHIELDS) : null;
  return { primary, secondaries: [secondary], module, shield, level: ace ? ACE_LEVEL : ELITE_LEVEL };
}

/**
 * `kit` (planKit's) as an armed loadout, for the hardware on an elite wingman's ship (see hardwareParts): its primary,
 * its secondary and its module (a rookie squadron mate's kit has none) each in a slot of their own, and its shield,
 * all at the kit's level.
 */
export function kitLoadout(kit) {
  const item = (id) => ({ id, level: kit.level });
  const modules = kit.module ? [item(kit.module)] : [];
  return {
    primary: item(kit.primary), secondarySlots: kit.secondaries.length, secondaries: kit.secondaries.map(item),
    shield: item(kit.shield), moduleSlots: modules.length, modules,
  };
}

/** The secondaries an ace of kit role `role` may carry: its own row's, widened with the strafer's and the gunboat's. */
export const aceSecondaries = (role) => [...new Set([...KITS[role].secondaries, ...KITS.strafer.secondaries, ...KITS.gunboat.secondaries])];

/**
 * A kit primary's shot this step: the roster gun's (primaryShot), each projectile dealing KIT_DPS times `roleDps` (the
 * role's own bolt damage per second, the difficulty's in it) shared out over the gun's rate and pellets. `rateMul`
 * (an ace's overdrive) fires it that much faster, each shot hitting as hard.
 */
export function kitShot(primary, tuning, roleDps, rateMul = 1) {
  const shot = primaryShot(primary, tuning, { rateMul });
  shot.damage = (KIT_DPS * roleDps * shot.period * rateMul) / shot.pellets;
  return shot;
}

/**
 * A kit secondary's numbers: the item's at `level`, its damage (where it deals any) scaled by KIT_SCALE and
 * `damageMul` (the difficulty's, or the wing's growth), its recharge KIT_RECHARGE's where it has one, one charge (two
 * for an `ace`), its lock or paint KIT_SLOW times slower, and no overcharge: a kit's lance fires its minimum shot.
 */
export function kitSecondaryStats(id, level, ace, damageMul) {
  const st = statsFor(id, level);
  if (Object.hasOwn(KIT_SCALE, id)) st.damage *= KIT_SCALE[id] * damageMul;
  if (Object.hasOwn(KIT_RECHARGE, id)) st.recharge = atLevel(...KIT_RECHARGE[id], level);
  if (st.overchargeTime !== undefined) st.overchargeTime = 0;
  st.charges = ace ? 2 : 1;
  if (st.lockTime !== undefined) st.lockTime *= KIT_SLOW;
  if (st.paintInterval !== undefined) st.paintInterval *= KIT_SLOW;
  return st;
}
