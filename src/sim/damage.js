// Shields soak damage first and recharge after a quiet period; hull does not recharge.

const NO_MATCHUP = Object.freeze({ shield: 1, hull: 1 });

export function createDamageable({ hull, shield = 0, regenDelay = 3, regenRate = 25 }) {
  return { hull, hullMax: hull, shield, shieldMax: shield, regenDelay, regenRate, regenTimer: 0, dead: false };
}

/**
 * Deal `amount` of raw damage to `d`: the shield takes it at `mult.shield`, and what is left once the shield is
 * gone (the raw remainder, not the shield-scaled amount) reaches the hull at `mult.hull` (see matchups.js).
 */
export function applyDamage(d, amount, mult = NO_MATCHUP) {
  if (d.dead || amount <= 0) return { shieldDamage: 0, hullDamage: 0, destroyed: false, shieldBroken: false };
  const hadShield = d.shield > 0;
  const scaled = amount * mult.shield;
  const shieldDamage = Math.min(d.shield, scaled);
  d.shield -= shieldDamage;
  const rest = scaled > shieldDamage ? amount - shieldDamage / mult.shield : 0; // none when the shield soaked it whole
  const hullDamage = Math.min(d.hull, rest * mult.hull);
  d.hull -= hullDamage;
  d.regenTimer = Math.max(d.regenTimer, d.regenDelay); // a hit restarts the wait, but never cuts short a longer hold (an EMP)
  const destroyed = d.hull <= 0;
  if (destroyed) d.dead = true;
  return { shieldDamage, hullDamage, destroyed, shieldBroken: hadShield && d.shield <= 0 };
}

export function stepDamageable(d, dt) {
  if (d.dead || d.shield >= d.shieldMax) return;
  if (d.regenTimer > 0) {
    d.regenTimer -= dt;
    return;
  }
  d.shield = Math.min(d.shieldMax, d.shield + d.regenRate * dt);
}
