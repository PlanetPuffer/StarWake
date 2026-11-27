// A fusion's flight (the creature expansion, §1): its role's behaviour (ai.js), made erratic from its own stream. Apart
// from fusion.js, which reads ai.js's role stats, so that ai.js can fly it without an import cycle.

/**
 * The erratic: a fusion's headings jitter by up to ERRATIC_TURN of a full turn input, held for ERRATIC_HOLD seconds at
 * a time, and its behaviour's clock (its timings: attack runs, rests, reloads) runs at a pace drawn as often, within
 * ERRATIC_PACE of its own. (Measured in the sim, a fusion's damage on a still pilot over its plain twin's: at 0.35 a
 * dart's 3%, a strafer's 26%, toothless; at 0.06 a dart's 82%, a buzzsaw's 80%, the rest 93% to 100%. The harness
 * counts a fusion's fire in full: see docs/backlog.md.)
 */
export const ERRATIC_TURN = 0.06;
export const ERRATIC_HOLD = Object.freeze([0.4, 1.4]);
export const ERRATIC_PACE = 0.35;

/** A fusion's erratic state, drawing from `rng` (its own stream). */
export const createErratic = (rng) => ({ rng, hold: 0, pitch: 0, yaw: 0, pace: 1 });

const clamp1 = (x) => Math.max(-1, Math.min(1, x));

/** Controls `c` jittered by erratic state `e` over `dt` (drawing afresh as each hold runs out); its pace is `e.pace`. */
export function erraticControls(e, c, dt) {
  e.hold -= dt;
  if (e.hold <= 0) {
    e.hold = e.rng.range(...ERRATIC_HOLD);
    e.pitch = e.rng.range(-ERRATIC_TURN, ERRATIC_TURN);
    e.yaw = e.rng.range(-ERRATIC_TURN, ERRATIC_TURN);
    e.pace = e.rng.range(1 - ERRATIC_PACE, 1 + ERRATIC_PACE);
  }
  return { ...c, pitch: clamp1(c.pitch + e.pitch), yaw: clamp1(c.yaw + e.yaw) };
}
