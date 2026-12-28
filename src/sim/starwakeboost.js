// The Starwake's boost in the last duel (the boss design, "Its boost"): the drive and the store are your own (flight.js
// stepBoost); here is when it presses it. It boosts for a reason and never else, keeps a third of its store for getting
// away, and once spent flies without till half is back, its engines dim: that is your chance.

/** Its store fills at this share of the pace yours would: some 30 seconds from empty. */
export const REFILL = 0.15;
/** The share kept for getting away; and once spent, how much must be back before it boosts again. */
export const KEEPS = 1 / 3, BACK = 0.5;
/** A boost begun lasts this long at the least, and a reason gone holds it no longer (s); it begins one, but to get away, no sooner than this after the last (s). */
const LEAST = 0.35, REST = 5;

/** The reasons, the most pressing first. `away`: it may use what it keeps. */
export const REASONS = Object.freeze({
  danger: Object.freeze({ away: true }), // out of a mortar's ring, off a mine or a lance's line
  tail: Object.freeze({ away: true }), // you sit on its tail and hit
  chase: Object.freeze({ away: false }), // you run, or hang far off
  round: Object.freeze({ away: false }), // behind you after a pass
  front: Object.freeze({ away: false }), // to its place before you: its change of guns, and in time the dash
});

export const createDrive = () => ({ on: false, why: null, t: 0, rest: 0, spent: false });

/**
 * Its drive `s` a step on: `why` (a key of REASONS, or null) and its `share` of the store left. Returns whether the boost is
 * pressed. Out of its store, it is `spent` until BACK of it is there again, whatever comes.
 */
export function stepDrive(s, why, share, dt) {
  const away = why !== null && REASONS[why].away;
  s.t += dt;
  s.rest = Math.max(0, s.rest - dt);
  if (s.spent && share >= BACK) s.spent = false;
  if (s.on) {
    const out = share <= 0.02, floor = !away && share <= KEEPS;
    if (out) s.spent = true;
    if (out || floor || (why === null && s.t >= LEAST)) {
      s.on = false;
      s.rest = REST;
      s.t = 0;
    } else if (why !== null) s.why = why;
  } else if (why !== null && !s.spent && (away ? share > 0.15 : share > KEEPS + 0.1 && s.rest === 0)) {
    s.on = true;
    s.why = why;
    s.t = 0;
  }
  return s.on;
}
