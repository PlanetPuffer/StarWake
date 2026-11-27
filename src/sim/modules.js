// Shield variants and the module runtime (timers and key presses). Pure; the
// world applies the effects.
import { ITEMS, statsFor } from './arsenal.js';

/**
 * The shield `{ id, level }`'s numbers on the ship. The catalogue holds the spec's table; the tuning panel's
 * `playerShield` and `shieldRegen` are the standard shield's level-1 capacity and regen rate, and every shield
 * scales from them, so at default tuning the standard shield is the ship's original one and the four keep the
 * table's proportions. `novaRadius` and `novaDamage` are 0 except for the nova, and `returnShare` (the share of an
 * enemy bolt's damage it turns back) 0 except for the refractor.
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
    returnShare: st.returnShare ?? 0,
  };
}

/**
 * Module `id`'s numbers at `level` on `ship` (see progress.js shipStats): its run (and repair's hull with it) times
 * the ship's module run, its cooldown times the ship's module cooldown; the cloak's run longer by the ship's cloak
 * time first, and its cooldown times the ship's cloak cooldown too; repair's hull times the ship's repair, and the
 * drone's damage and fire rate times the ship's drone numbers.
 */
export function moduleStats(id, level, ship) {
  const st = { ...statsFor(id, level) }, { run, cooldown, repair, drone } = ship.modules;
  if (id === 'cloak') {
    st.duration += ship.cloak.time;
    st.cooldown *= ship.cloak.cooldown;
  }
  if (st.duration > 0) st.duration *= run;
  if (id === 'repair') st.amount *= run * repair;
  if (id === 'drone') {
    st.damage *= drone.damage;
    st.fireRate *= drone.rate;
  }
  st.cooldown *= cooldown;
  return st;
}

/** A Relay: `ended`'s run is over, so every other module in `modules` has `seconds` off its cooldown (none below 0). */
export function relayCooldowns(modules, ended, seconds) {
  for (const m of modules) if (m !== ended) m.cooldown = Math.max(0, m.cooldown - seconds);
}

/**
 * A module in loadout slot `slot` (0 is the module 1 key, Q by default; see input/bindings.js MODULE_ACTIONS), ready; `stats` are
 * the item's at `level` unless given (a ship's: see moduleStats). `active` and `cooldown` are seconds left of the
 * effect and of the wait after it. `wasHeld` is the key last step; it starts true, so a key already down when the
 * module is armed must be let go before it counts.
 */
export function createModule(id, level, slot = 0, stats = statsFor(id, level)) {
  return { id, level, slot, stats, active: 0, cooldown: 0, wasHeld: true };
}

/**
 * One step of a module with its key `held`. A press starts a ready module ('start'); the effect runs its
 * duration, then the cooldown starts ('end'). A module with no duration (the flares) cools down from the press and
 * has no end. A press while it runs or cools down does nothing. A press on a ready one that `canStart` says no to
 * starts nothing and spends nothing ('refused': a side ability with nothing to act on, see abilities.js).
 */
export function stepModule(m, held, dt, canStart = true) {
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
  if (!canStart) return 'refused';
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
