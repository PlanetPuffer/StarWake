// Kits: what an elite or a bounty's ace carries from the player's own roster (arsenal.js), so it fights as you do.
// Pure planning data and numbers; the world arms a ship with its kit and runs each item through the player's own weapon
// code.
import { statsFor } from './arsenal.js';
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
/** A kit secondary's damage, as a share of the item's at its level (before the difficulty's). */
export const ENEMY_SCALE = Object.freeze({ seeker: 0.8, swarm: 0.75, lance: 0.375, flak: 0.5, mines: 0.4 });
const KIT_SLOW = 1.5; // an enemy's lock and paint take this many times the player's

/** The modules a kit may carry (overdrive only with a roster primary to drive); the cloak and the drone stay the player's. */
export const KIT_MODULES = Object.freeze(['flares', 'repair', 'overdrive']);
/** The shields an ace carries one of, as the player carries a shield beside its module. */
export const ACE_SHIELDS = Object.freeze(['bulwark', 'nova']);

/**
 * The kit `role` carries, drawn from `rng` in this order: `{ primary, secondaries: [id], module, shield, level }`,
 * or null for a role with no row (a creature, a boss, a part or a ground target). One of each at most: a primary (a
 * gun role's), a secondary and a module (KIT_MODULES). An elite's are at ELITE_LEVEL, with no shield; an `ace`'s at
 * ACE_LEVEL, its secondary from its row widened with the strafer's and the gunboat's, and it carries one of
 * ACE_SHIELDS.
 */
export function planKit(rng, role, ace = false) {
  if (!Object.hasOwn(KITS, role)) return null;
  const row = KITS[role];
  const primary = row.primary.length ? rng.pick(row.primary) : null;
  const secondary = rng.pick(ace ? aceSecondaries(role) : row.secondaries);
  const module = rng.pick(primary ? KIT_MODULES : KIT_MODULES.filter((id) => id !== 'overdrive'));
  const shield = ace ? rng.pick(ACE_SHIELDS) : null;
  return { primary, secondaries: [secondary], module, shield, level: ace ? ACE_LEVEL : ELITE_LEVEL };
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
 * A kit secondary's numbers: the item's at `level`, its damage (where it deals any) scaled by ENEMY_SCALE and
 * `damageMul` (the difficulty's), one charge (two for an `ace`), and its lock or paint KIT_SLOW times slower.
 */
export function kitSecondaryStats(id, level, ace, damageMul) {
  const st = statsFor(id, level);
  if (Object.hasOwn(ENEMY_SCALE, id)) st.damage *= ENEMY_SCALE[id] * damageMul;
  st.charges = ace ? 2 : 1;
  if (st.lockTime !== undefined) st.lockTime *= KIT_SLOW;
  if (st.paintInterval !== undefined) st.paintInterval *= KIT_SLOW;
  return st;
}
