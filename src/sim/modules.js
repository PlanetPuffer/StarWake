// Shield variants and the module runtime (timers and key presses). Pure; the
// world applies the effects.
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

/**
 * A module in loadout slot `slot` (0 is key Q, 1 is key E: see input.js MODULE_KEYS), ready. `active` and `cooldown` are seconds left of
 * the effect and of the wait after it. `wasHeld` is the key last step; it starts true, so a key already down
 * when the module is armed must be let go before it counts.
 */
export function createModule(id, level, slot = 0) {
  return { id, level, slot, stats: statsFor(id, level), active: 0, cooldown: 0, wasHeld: true };
}

/**
 * One step of a module with its key `held`. A press starts a ready module ('start'); the effect runs its
 * duration, then the cooldown starts ('end'). A module with no duration (the flares) cools down from the press and
 * has no end. A press while it runs or cools down does nothing.
 */
export function stepModule(m, held, dt) {
  const pressed = held && !m.wasHeld;
  m.wasHeld = held;
  if (m.active > 0) {
    m.active -= dt;
    if (m.active > 0) return null;
    m.active = 0;
    m.cooldown = m.stats.cooldown;
    return 'end';
  }
  if (m.cooldown > 0) {
    m.cooldown = Math.max(0, m.cooldown - dt);
    return null;
  }
  if (!pressed) return null;
  if (m.stats.duration > 0) m.active = m.stats.duration;
  else m.cooldown = m.stats.cooldown;
  return 'start';
}

/** End a running module now (the cloak broke, the ship died); its cooldown starts. True if it was running. */
export function endModule(m) {
  if (m.active <= 0) return false;
  m.active = 0;
  m.cooldown = m.stats.cooldown;
  return true;
}
