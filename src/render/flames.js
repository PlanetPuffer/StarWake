// The engine flames' rule (see docs/superpowers/specs/2026-12-21-brake-and-flames-design.md §4): a flame's length
// follows the ship's real speed and whether it is gaining or losing it, its width the engine's nozzle and the ship's
// radius. Pure: every flame drawn takes its numbers from here (ships.js and capital.js draw them).

/**
 * Lengths, in the engine's drawn size: `least` at the ship's least speed, `top` at its top speed without boost, `boost`
 * at its boost speed. Gaining at its ordinary rate it is `effort` longer; losing at that rate, drawn in to `least`.
 * The drawn size is `radius` of the ship's radius, or `nozzle` times the engine's width if that is more; bigger ships
 * burn longer, by (radius / `reference`) to the power `grow`. It eases to its length with a time constant of `ease` s.
 */
export const FLAME = Object.freeze({ least: 0.3, top: 2.1, boost: 5.6, effort: 1 / 3, radius: 0.38, nozzle: 1.7, reference: 2.7, grow: 0.2, ease: 0.15 });
/** The dock preview's gentle cruise flame. */
export const PREVIEW_FLAME = 1;
/** A flame's width, in the drawn size. */
export const FLAME_WIDTH = 0.65;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/** How far `v` is from `from` (0) to `to` (1), flat past either; nothing where `to` is no further than `from`. */
const share = (v, from, to) => (to > from ? clamp((v - from) / (to - from), 0, 1) : 0);

/**
 * How long a flame is at `speed`, changing by `change` u/s², on a ship flying by the numbers `p` (see FLIGHT_DEFAULTS):
 * none at all on one that cannot move.
 */
export function flameLength(speed, change, p) {
  if (!(p.maxSpeed > 0)) return 0;
  const toTop = p.maxSpeed > p.minSpeed ? share(speed, p.minSpeed, p.maxSpeed) : Number(speed >= p.maxSpeed);
  const steady = FLAME.least + (FLAME.top - FLAME.least) * toTop + (FLAME.boost - FLAME.top) * share(speed, p.maxSpeed, p.boostSpeed);
  const effort = p.accel > 0 ? clamp(change / p.accel, -1, 1) : 0;
  return effort >= 0 ? steady * (1 + FLAME.effort * effort) : steady + (FLAME.least - steady) * -effort;
}

/** An engine's drawn size on a ship of `radius`, its nozzle `nozzle` wide. */
export const flameBase = (radius, nozzle) => Math.max(FLAME.radius * radius, FLAME.nozzle * nozzle);

/** How much longer a ship of `radius` burns. */
export const flameStretch = (radius) => (radius / FLAME.reference) ** FLAME.grow;

/** A flame at `level` eased toward `target` over `dt` s. */
export const easeFlame = (level, target, dt) => target + (level - target) * Math.exp(-dt / FLAME.ease);

/** The heat of an engine's glow at flame `length`: 0.35 at the least, 1 at the top speed, 1.8 at the boost speed. */
export const glowHeat = (length) => 0.35 + 0.65 * share(length, FLAME.least, FLAME.top) + 0.8 * share(length, FLAME.top, FLAME.boost);
