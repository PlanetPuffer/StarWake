// Shield variants and the module runtime. Pure; the world applies the effects.
import { ITEMS, statsFor } from './arsenal.js';

/**
 * The shield `{ id, level }`'s numbers on the ship. The catalogue holds the spec's table; the tuning panel's
 * `playerShield` and `shieldRegen` are the standard shield's level-1 capacity and regen rate, and every shield
 * scales from them, so at default tuning the standard shield is the ship's original one and the four keep the
 * table's proportions. `novaRadius` and `novaDamage` are 0 except for the nova.
 */
export function shieldFor(shield, tuning) {
  const st = statsFor(shield.id, shield.level);
  const base = ITEMS.standard.l1;
  return {
    capacity: st.capacity * (tuning.playerShield / base.capacity),
    regenDelay: st.regenDelay,
    regenRate: (st.regenRate * tuning.shieldRegen) / base.regenRate,
    novaRadius: st.novaRadius ?? 0,
    novaDamage: st.novaDamage ?? 0,
  };
}
