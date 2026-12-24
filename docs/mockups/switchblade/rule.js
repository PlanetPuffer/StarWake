// The Switchblade's rule as its design has it (docs/superpowers/specs/2026-12-23-switchblade-design.md), for the
// pictures: the throttle it opens under and the one it folds over
// (once up to `upto` of its own top speed), the seconds a swing takes, and what each
// stance multiplies.
export const RULE = {
  ship: { speed: 1.05, turn: 1.05, boost: 1.1 },
  open: 0.6, fold: 0.95, upto: 0.92, toOpen: 0.45, toFold: 0.35,
  folded: { speed: 1.12 }, opened: { speed: 0.95 },
};
/** What the wings multiply the ship's speed by, `t` of the way open. */
export const speedOf = (t) => RULE.folded.speed + (RULE.opened.speed - RULE.folded.speed) * t;
/** Whether its wings stand open, from whether they did: a boost folds them, the brake opens them, else the throttle has it. */
export function standsOpen(open, { boosting, braking, throttle, speed, top, most }) {
  if (boosting) return false;
  if (braking || throttle <= RULE.open) return true;
  return open && !(throttle >= RULE.fold && speed >= RULE.upto * top && speed <= most + 0.5);
}
