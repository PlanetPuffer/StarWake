// Every number the tuning panel exposes. The sim reads these live each step.
import { FLIGHT_DEFAULTS } from './flight.js';

export const TUNING_DEFAULTS = Object.freeze({
  ...FLIGHT_DEFAULTS,
  fireRate: 8, boltSpeed: 420, boltDamage: 10, boltLife: 1.1,
  enemyBoltSpeed: 260, enemyBoltDamage: 6, enemySpread: 4,
  playerHull: 100, playerShield: 100,
  shieldRegen: 25, // the standard shield's level-1 regen rate; every shield scales from it (see modules.js)
  sandboxEnemies: 6,
  mouseSensitivity: 0.1, aimAssist: 2.5,
  cursorSteerRate: 1.8, // rad/s with the cursor at full deflection, when the mouse can't be locked
  invertY: false,
});

/** Keys where zero is a real setting. Every other number must stay positive (a zero fire rate or hull breaks the game). */
export const TUNING_ZERO_OK = Object.freeze(new Set(['minSpeed', 'boostRefillDelay', 'boostMinStart', 'boostFov', 'enemySpread', 'sandboxEnemies', 'aimAssist']));

/** Saved settings laid over the defaults. Unknown keys, wrong types and unusable numbers fall back to the default. */
export function mergeTuning(saved) {
  const out = { ...TUNING_DEFAULTS };
  if (!saved || typeof saved !== 'object') return out;
  for (const key of Object.keys(TUNING_DEFAULTS)) {
    const v = saved[key];
    if (typeof v !== typeof TUNING_DEFAULTS[key]) continue;
    if (typeof v === 'number' && (!Number.isFinite(v) || v < 0 || (v === 0 && !TUNING_ZERO_OK.has(key)))) continue;
    out[key] = v;
  }
  return out;
}
