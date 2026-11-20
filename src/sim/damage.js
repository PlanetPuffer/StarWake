// Shields soak damage first and recharge after a quiet period; hull does not recharge.

export function createDamageable({ hull, shield = 0, regenDelay = 3, regenRate = 25 }) {
  return { hull, hullMax: hull, shield, shieldMax: shield, regenDelay, regenRate, regenTimer: 0, dead: false };
}

export function applyDamage(d, amount) {
  if (d.dead || amount <= 0) return { shieldDamage: 0, hullDamage: 0, destroyed: false, shieldBroken: false };
  const hadShield = d.shield > 0;
  const shieldDamage = Math.min(d.shield, amount);
  d.shield -= shieldDamage;
  const hullDamage = Math.min(d.hull, amount - shieldDamage);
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
