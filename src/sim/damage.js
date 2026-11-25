// Shields soak damage first and recharge after a quiet period; hull does not recharge. A hull `floor` (a share of
// the hull, 0 by default) is as low as damage ever takes it: a floored ship takes every hit and never dies of one. A
// `hitCap` (a share of the hull, 1 by default) is the most one hit takes off it; an infinite hit (a crash) is no hit.

const NO_MATCHUP = Object.freeze({ shield: 1, hull: 1 });

export function createDamageable({ hull, shield = 0, regenDelay = 3, regenRate = 25, floor = 0, hitCap = 1 }) {
  return { hull, hullMax: hull, shield, shieldMax: shield, regenDelay, regenRate, regenTimer: 0, floor, hitCap, dead: false };
}

/**
 * `amount` off `d`'s hull, never past its floor; returns what came off. At none left (only with no floor), `d` is dead.
 */
export function loseHull(d, amount) {
  const lost = Math.min(Math.max(0, d.hull - d.floor * d.hullMax), amount);
  d.hull -= lost;
  if (d.hull <= 0) d.dead = true;
  return lost;
}

/**
 * Deal `amount` of raw damage to `d`: the shield takes it at `mult.shield`, and what is left once the shield is
 * gone (the raw remainder, not the shield-scaled amount) reaches the hull at `mult.hull` (see matchups.js), up to
 * `d`'s hit cap.
 */
export function applyDamage(d, amount, mult = NO_MATCHUP) {
  if (d.dead || amount <= 0) return { shieldDamage: 0, hullDamage: 0, destroyed: false, shieldBroken: false };
  const hadShield = d.shield > 0;
  const scaled = amount * mult.shield;
  const shieldDamage = Math.min(d.shield, scaled);
  d.shield -= shieldDamage;
  const rest = scaled > shieldDamage ? amount - shieldDamage / mult.shield : 0; // none when the shield soaked it whole
  const hit = rest * mult.hull;
  const hullDamage = loseHull(d, hit === Infinity ? hit : Math.min(hit, d.hitCap * d.hullMax));
  d.regenTimer = Math.max(d.regenTimer, d.regenDelay); // a hit restarts the wait, but never cuts short a longer hold (an EMP)
  return { shieldDamage, hullDamage, destroyed: d.dead, shieldBroken: hadShield && d.shield <= 0 };
}

export function stepDamageable(d, dt) {
  if (d.dead || d.shield >= d.shieldMax) return;
  if (d.regenTimer > 0) {
    d.regenTimer -= dt;
    return;
  }
  d.shield = Math.min(d.shieldMax, d.shield + d.regenRate * dt);
}
