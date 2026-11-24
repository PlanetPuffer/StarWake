// Kits: what an elite or a bounty's ace carries from the player's own roster (arsenal.js), so it fights as you do.
// Pure planning data; the world arms a ship with its kit and runs each item through the player's own weapon code.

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

/**
 * The kit `role` carries, drawn from `rng`: `{ primary, secondaries, level }`, or null for a role with no row (a
 * creature, a boss, a part or a ground target). An elite carries one secondary at ELITE_LEVEL; an `ace` two different
 * ones at ACE_LEVEL, from its row widened with the strafer's and the gunboat's.
 */
export function planKit(rng, role, ace = false) {
  if (!Object.hasOwn(KITS, role)) return null;
  const row = KITS[role];
  const primary = row.primary.length ? rng.pick(row.primary) : null;
  if (!ace) return { primary, secondaries: [rng.pick(row.secondaries)], level: ELITE_LEVEL };
  const pool = [...new Set([...row.secondaries, ...KITS.strafer.secondaries, ...KITS.gunboat.secondaries])];
  const first = rng.pick(pool);
  const second = rng.pick(pool.filter((id) => id !== first));
  return { primary, secondaries: [first, second], level: ACE_LEVEL };
}
