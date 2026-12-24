// Kits: what an elite or a bounty's ace carries from the player's own roster (arsenal.js), so it fights as you do, and
// what an elite wingman carries on your side. Pure planning data and numbers; the world arms a ship with its kit and
// runs each item through the player's own weapon code.
import { ITEMS, MAX_LEVEL, MIN_LEVEL, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS, atLevel, commonIds, statsFor } from './arsenal.js';
import { followOn, primaryShot } from './guns.js';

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

/**
 * The new primaries (docs/superpowers/specs/2026-12-07-new-primaries-design.md: anyone's, each sold from its own rank;
 * see arsenal.js `rank`), in catalogue order. A kit may carry one once it is open to it (§6, see planKit).
 */
export const RANKED_GUNS = Object.freeze(PRIMARY_IDS.filter((id) => ITEMS[id].rank !== undefined && ITEMS[id].side === undefined));
const freezeRows = (rows) => Object.freeze(Object.fromEntries(Object.entries(rows).map(([role, ids]) => [role, Object.freeze(ids.filter((id) => RANKED_GUNS.includes(id)))])));
/**
 * The new guns each kit row that draws a primary may also draw, once open, where the gun suits the ship (§6): a dart
 * the Needle gun, a strafer the Needle gun and the Arc caster, a gunboat the Ricochet gun, an elite wingman or squadron
 * mate all three. Only the guns built are listed: each comes in with its PR.
 */
export const KIT_NEW_GUNS = freezeRows({
  dart: ['needlegun'], strafer: ['needlegun', 'arccaster'], gunboat: ['ricochet'], wingman: ['needlegun', 'arccaster', 'ricochet'],
  rival: ['needlegun', 'arccaster', 'ricochet'],
});
/** An enemy kit (an elite's, an ace's, a lead's) may draw a new gun from sector 6 + the gun's rank: sectors 1–6 plan as ever. */
export const KIT_GUN_FROM = Object.freeze(Object.fromEntries(RANKED_GUNS.map((id) => [id, 6 + ITEMS[id].rank])));
/** A named pilot's kit has no sector (pilots.js rivalKit): its tier opens the guns of this rank and below. */
const TIER_RANK = Object.freeze({ rookie: 0, regular: 3, veteran: 5 });
/** The new guns open at rank `rank` with the side you fly for: your allies' (the side issues them what it issued you). */
export const gunsAtRank = (rank) => RANKED_GUNS.filter((id) => ITEMS[id].rank <= rank);
/** The new guns open to an enemy kit in sector `s`. */
export const gunsAtSector = (s) => RANKED_GUNS.filter((id) => s >= KIT_GUN_FROM[id]);
/** The new guns open to a named pilot of `tier`: a rookie none, a regular the Needle gun and the Arc caster, a veteran all. */
export const gunsAtTier = (tier) => gunsAtRank(TIER_RANK[tier] ?? 0);

const ELITE_LEVEL = 1; // an elite's items are at this level
/**
 * A bounty ace's kit by the sector's place on the difficulty curve (the bounty ace design, §4), each row from its sector
 * `from`: the `level` of every item and how many `secondaries` it carries.
 */
export const ACE_KIT = Object.freeze([{ from: 1, level: 3, secondaries: 1 }, { from: 7, level: 4, secondaries: 1 }, { from: 10, level: 5, secondaries: 2 }].map(Object.freeze));
/** ACE_KIT's row for sector `s`. */
export const aceKitAt = (s) => ACE_KIT.findLast((k) => s >= k.from) ?? ACE_KIT[0];

export const KIT_DPS = 1.25; // a kit primary deals this many times its role's own guns' damage per second
/** A kit fires these guns at this share of their rate (its damage a second the same: see kitShot): few darts in flight. */
export const KIT_RATE = Object.freeze({ needlegun: 0.5 });
/**
 * What an enemy's kit gun lands on a weaving you and your wing over what its pulse blasters do, where that is not 1
 * (its damage a second is divided by this, so it lands no more and no less than the budget). Measured from an elite at
 * a weaving player beside two wingmen, in the sim (tests/elitewaves.test.js). The Needle gun's darts curve onto their
 * target, so the spread a shooter's aim strays by no longer makes them miss: 4.2. The Arc caster's leaps find far less
 * on your side than followOn counts (you and your wing fly too far apart to be chained): 0.67 of it. The Ricochet
 * gun's heavy slug lands more than the pulse blasters' bolts even so: 1.25.
 */
export const KIT_LANDS = Object.freeze({ needlegun: 4.2, arccaster: 0.67, ricochet: 1.25 });
/**
 * An ally's (an elite wingman's, a mate's) is divided by 1 + this × the share of an enemy's spread its aim strays by,
 * squared (see kitShot): an elite wingman, which never strays, lands what its pulse blasters do with no cut, and a mate
 * by their accuracy. Measured on an elite wingman flown at each accuracy against a pack of raiders, 120 seeds of 60 s
 * (the darts' landed fire over the pulse blasters' with no cut: ×1.17 at a stray of 0.08, ×1.29 at 0.2, ×1.74 at 0.32,
 * ×2.34 at 0.44, ×3.10 at 0.56, ×3.98 at 0.68; tests/allyelites.test.js).
 */
export const KIT_HOMING_ALLY = Object.freeze({ needlegun: 6.8 });
/**
 * An ally's is divided by this too: what its gun finds in a pack over what followOn counts for you, measured on a held
 * pack of raiders (tests/allyelites.test.js). A slug bounces from one of them to the next nearly every time, where
 * followOn counts BOUNCE_FINDS: x1.5 to x2.0 the pulse blasters' uncut, over the accuracies.
 */
export const KIT_ALLY_PACK = Object.freeze({ ricochet: 1.75 });
/**
 * And an ally's is divided by this, whatever its aim, so a wing on the gun shoots down in a squadron sector about what
 * it does on the roster three, on the same kit and fights (tests/tools/wingfire.mjs; the difficulty model's
 * ELITE_WING_FIRE and MATE_FIRE rest on that). Uncut, the arc caster's bolt is there at once and its leaps find the
 * packs a wing flies into: x1.28 the roster's average an elite wingman, x1.24 a regular mate. The cut is a weak lever
 * there (waves come only as fast as they are cleared), hence its size.
 */
export const KIT_ALLY_LANDS = Object.freeze({ arccaster: 1.5, ricochet: 1.37 });
/**
 * A kit secondary's damage, as a share of the item's at its level (before the difficulty's, or for a wingman the
 * wing's growth). Only an elite wingman carries the penetrator. The flak cannon's is lower since its retune (the new
 * primaries design, §4): a kit fires it when its enemy is dead ahead, not on its recharge, so its bigger, wider shells
 * landed 1.65 times what they did on a still player at 0.5; at 0.3 an elite's lands as before. The mines' is lower, and
 * they come half as often (KIT_RECHARGE), since they hunt (minehunt.js): at 0.4 and the item's recharge an elite dart that
 * lays them landed 2.4 times a plain one's fire, over its budget, and at 0.26 a wingman's held a defend's station for you.
 */
export const KIT_SCALE = Object.freeze({ seeker: 0.8, penetrator: 0.8, swarm: 0.75, lance: 0.125, flak: 0.3, mines: 0.2 });
/**
 * A kit secondary's recharge where it is not the item's, at levels 1 and 5 (between, linearly): the lance keeps the
 * one from before the player's was reworked (docs/superpowers/specs/2026-11-25-lance-rework-design.md), so a sniper,
 * an ace and a wingman fire theirs as often as they did. (Its damage stays too, by KIT_SCALE.) The mines' is twice the
 * player's: few of them, each worth heeding.
 */
export const KIT_RECHARGE = Object.freeze({ lance: Object.freeze([10, 6]), mines: Object.freeze([8, 5]) });
const KIT_SLOW = 1.5; // an enemy's lock and paint take this many times the player's

/** The modules a kit may carry (overdrive only with a roster primary to drive); the cloak and the drone stay the player's. */
export const KIT_MODULES = Object.freeze(['flares', 'repair', 'overdrive']);
/** The shields an ace carries one of, as the player carries a shield beside its module. */
export const ACE_SHIELDS = Object.freeze(['bulwark', 'nova']);
/**
 * The ally pool an elite wingman's kit is drawn from, in place of a role's row: any of your primaries, secondaries and
 * shields, and any module but the cloak (a cloaked ally just leaves the fight) and the drone (a drone of a drone);
 * never side gear (arsenal.js `side`), which is yours alone. Its primaries are the three roster guns: a new one comes
 * by the swap, at your rank (see planKit).
 */
export const ALLY_KIT = Object.freeze({
  primary: commonIds(PRIMARY_IDS).filter((id) => !RANKED_GUNS.includes(id)), secondaries: commonIds(SECONDARY_IDS), shields: commonIds(SHIELD_IDS),
  modules: Object.freeze(commonIds(MODULE_IDS).filter((id) => id !== 'cloak' && id !== 'drone')),
});

/**
 * The pool a rival's kit (pilots.js rivalKit) is drawn from: the ally pool less what an enemy cannot fire, the lance
 * (the enemy kit stepper has no charged shot) and the penetrator (the rival flights design, §4).
 */
export const RIVAL_KIT = Object.freeze({ ...ALLY_KIT, secondaries: Object.freeze(ALLY_KIT.secondaries.filter((id) => id !== 'lance' && id !== 'penetrator')) });

/**
 * The kit `role` carries, drawn from `rng` in this order: `{ primary, secondaries: [id], module, shield, level }`,
 * or null for a role with no row (a creature, a boss, a part or a ground target). One of each at most: a primary (a
 * gun role's), a secondary and a module (KIT_MODULES). An elite's are at ELITE_LEVEL, with no shield; an ace's (`ace`,
 * its row of ACE_KIT; null for any other) at that row's level, its secondary from its row widened with the strafer's
 * and the gunboat's, and it carries one of ACE_SHIELDS and, after every other draw, a second, different secondary
 * where its row has two. A `wingman`'s is all four from ALLY_KIT, at one level drawn evenly from 1 to 5; a `rival`'s the same from
 * RIVAL_KIT (its level its tier's: see pilots.js rivalKit). `open`: the new guns
 * open to it (the caller's: by sector, tier or your rank), of which those its row may draw (KIT_NEW_GUNS) are `k`: then,
 * after every draw above, two more, a chance of k / (n + k) (n its row's roster guns) that its primary is swapped for
 * one picked of them, so every gun of the row and its open new guns is about equally likely. With none open, nothing
 * more is drawn: the kit is the one drawn before the new guns.
 */
export function planKit(rng, role, ace = null, open = []) {
  if (role === 'wingman' || role === 'rival') {
    const pool = role === 'rival' ? RIVAL_KIT : ALLY_KIT;
    const kit = {
      primary: rng.pick(pool.primary), secondaries: [rng.pick(pool.secondaries)], module: rng.pick(pool.modules),
      shield: rng.pick(pool.shields), level: rng.int(MIN_LEVEL, MAX_LEVEL),
    };
    return swapGun(rng, kit, pool.primary.length, role, open);
  }
  if (!Object.hasOwn(KITS, role)) return null;
  const row = KITS[role];
  const primary = row.primary.length ? rng.pick(row.primary) : null;
  const secondary = rng.pick(ace ? aceSecondaries(role) : row.secondaries);
  const module = rng.pick(primary ? KIT_MODULES : KIT_MODULES.filter((id) => id !== 'overdrive'));
  const shield = ace ? rng.pick(ACE_SHIELDS) : null;
  const kit = swapGun(rng, { primary, secondaries: [secondary], module, shield, level: ace ? ace.level : ELITE_LEVEL }, row.primary.length, role, open);
  if (ace?.secondaries > 1) kit.secondaries.push(rng.pick(aceSecondaries(role).filter((id) => id !== secondary)));
  return kit;
}

/** `kit` with its roster primary (one of `n`) swapped, by planKit's last two draws, for a new gun open to `role`, if any. */
function swapGun(rng, kit, n, role, open) {
  const extra = n > 0 ? (KIT_NEW_GUNS[role] ?? []).filter((id) => open.includes(id)) : [];
  if (extra.length === 0) return kit;
  const swap = rng.chance(extra.length / (n + extra.length)), gun = rng.pick(extra);
  if (swap) kit.primary = gun;
  return kit;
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
 * A kit primary's shot this step: the roster gun's (primaryShot) at KIT_RATE of its rate, each projectile dealing
 * KIT_DPS times `roleDps` (the role's own bolt damage per second, the difficulty's in it) shared out over the gun's rate
 * and pellets and over all it reaches (followOn: an arc's leaps), over its cut: an enemy's KIT_LANDS (`stray` null), an ally's by KIT_ALLY_LANDS, KIT_ALLY_PACK and by `stray`, the share of an
 * enemy's aim spread its own strays by (0 an elite wingman's; kept to 0–1; see KIT_HOMING_ALLY). `rateMul` (an ace's
 * overdrive) fires it that much faster, each shot hitting as hard.
 */
export function kitShot(primary, tuning, roleDps, rateMul = 1, stray = null) {
  const shot = primaryShot(primary, tuning, { rateMul: rateMul * (KIT_RATE[primary.id] ?? 1) });
  const cut = stray === null ? (KIT_LANDS[primary.id] ?? 1)
    : (KIT_ALLY_LANDS[primary.id] ?? 1) * (KIT_ALLY_PACK[primary.id] ?? 1)
      * (1 + (KIT_HOMING_ALLY[primary.id] ?? 0) * Math.min(1, Math.max(0, stray)) ** 2);
  shot.damage = (KIT_DPS * roleDps * shot.period * rateMul) / shot.pellets / followOn(primary.stats) / cut;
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
