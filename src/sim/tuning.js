// Every number the tuning panel exposes. The sim reads these live each step.
import { FLIGHT_DEFAULTS } from './flight.js';

export const TUNING_DEFAULTS = Object.freeze({
  ...FLIGHT_DEFAULTS,
  fireRate: 8, boltSpeed: 420, boltDamage: 10, boltLife: 1.1,
  enemyBoltSpeed: 260, enemyBoltDamage: 6, enemySpread: 4,
  playerHull: 100, playerShield: 100,
  sandboxEnemies: 6,
  invertY: false,
});
