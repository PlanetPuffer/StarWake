// The Switchblade's wings (docs/superpowers/specs/2026-12-23-switchblade-design.md, §1): boost folds them back, the brake
// swings them open, and between the two the throttle has it. `t` is how far open they stand (0 folded, 1 open), and all a
// stance changes follows it, so nothing jumps. Pure; the world flies, fires and is hit by it. What each stance multiplies
// is the ship's own (progress.js SHIPS.switchblade's trait, its perks and its Hinges).

/**
 * `open`: at this throttle or under they open; `fold`: at this or over they fold, once at `upTo` of the speed that throttle
 * asks for with them open, under its own power, the brake let go for `settle` seconds, so tapping it never flutters them.
 */
export const RULE = Object.freeze({ open: 0.6, fold: 0.95, upTo: 0.97, settle: 0.3 });

/** The wings on the numbers `stats` (progress.js shipStats `wings`), folded as in a jump: a sector in space starts at half throttle, so they open as it arrives; over a planet it comes in faster, and they stay folded. */
export const createWings = (stats) => ({ stats, open: false, t: 0, still: RULE.settle });

/** What the wings `w` make of `key` ('speed', 'damage', 'taken', 'size' or 'brake') where they stand; 1 for a ship with none. */
export const wingsMul = (w, key) => (w ? w.stats.folded[key] + (w.stats.open[key] - w.stats.folded[key]) * w.t : 1);

/** Whether they are to stand open, from whether they are now. `held` ('open' or 'folded') is the ship's own say, over the pilot's hand: a bay's, a siege lock's; `cruise` the speed its throttle asks for with them open. */
function wantsOpen(w, { held, boosting, braking, throttle, speed, cruise }) {
  if (held) return held === 'open';
  if (boosting) return false;
  if (braking || throttle <= RULE.open) return true;
  const upToSpeed = speed >= RULE.upTo * cruise && speed <= cruise + 0.5; // faster is a boost's or a launch's way, not its own
  return w.open && !(throttle >= RULE.fold && upToSpeed && w.still >= RULE.settle);
}

/** One step, the ship flown as `fly` says (see wantsOpen): 'open' or 'fold' as they start that way, 'lock' as they come home either way, else null. */
export function stepWings(w, fly, dt) {
  w.still = fly.braking ? 0 : w.still + dt;
  const was = w.open, stood = w.t;
  w.open = wantsOpen(w, fly);
  w.t = w.open ? Math.min(1, w.t + dt / w.stats.toOpen) : Math.max(0, w.t - dt / w.stats.toFold);
  if (w.open !== was) return w.open ? 'open' : 'fold';
  return w.t !== stood && (w.t === 0 || w.t === 1) ? 'lock' : null;
}
