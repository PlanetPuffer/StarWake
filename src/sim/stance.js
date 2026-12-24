// The Switchblade's wings (SCRATCH, for docs/superpowers/specs/2026-12-23-switchblade-design.md; not the build): folded
// back as it goes fast, open as it slows, by its speed alone. `t` is how far open they stand, 0 folded to 1 open, and
// everything a stance changes follows `t`, so nothing jumps. Pure.

/** The numbers under trial. `fold`, `open`: shares of the ship's own top speed it folds above and opens below. */
export const STANCE = {
  fold: 0.92, open: 0.75, toFold: 0.35, toOpen: 0.45,
  folded: { speed: 1.12, turn: 1, damage: 0.8, taken: 1, size: 0.75 },
  opened: { speed: 0.95, turn: 1, damage: 1.2, taken: 0.85, size: 1.2 },
};
export const createStance = () => ({ open: true, t: 1, swings: 0 });
const mix = (key, t) => STANCE.folded[key] + (STANCE.opened[key] - STANCE.folded[key]) * t;
/** What the wings multiply `key` by where they stand. */
export const stanceMul = (s, key) => (s ? mix(key, s.t) : 1);

/** One step at `speed`, `top` the ship's own top speed before its wings touch it. */
export function stepStance(s, speed, top, dt) {
  const was = s.open;
  if (s.open ? speed > STANCE.fold * top : speed < STANCE.open * top) s.open = !s.open;
  s.t = s.open ? Math.min(1, s.t + dt / STANCE.toOpen) : Math.max(0, s.t - dt / STANCE.toFold);
  if (s.open !== was) s.swings++;
}
