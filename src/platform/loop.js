// Fixed-timestep game loop (browser side: it drives requestAnimationFrame), and the pace anything drawn on the
// display's refreshes keeps (createPacer).
// The sim always steps at FIXED_DT; rendering runs on the refreshes the frame rate calls for, with an interpolation
// factor.

const MAX_ELAPSED = 0.25;
export const FIXED_DT = 1 / 60;

/** Frames a second the game draws, as near as the display divides, unless the player asks for the display's own rate. */
export const FRAME_RATE = 60;
/** And on a screen that waits for the player: the dock's ship turning, the warp behind the route's cards. */
export const IDLE_RATE = 30;
const FLOOR = 0.82; // the least share of the rate asked for that a frame may take a refresh more for: 100 Hz is drawn at 50, 90 at 90

/** A saved frame rate setting as the game reads it: 'display' (every refresh) or '60', the default. */
export const frameRateOf = (saved) => (saved === 'display' ? 'display' : '60');

/** How many fixed steps to run for `elapsed` seconds. Long stalls are capped and the backlog dropped. */
export function advanceAccumulator(acc, elapsed, fixedDt = 1 / 60, maxSteps = 5) {
  let next = acc + Math.min(Math.max(elapsed, 0), MAX_ELAPSED);
  let steps = Math.floor(next / fixedDt + 1e-9);
  if (steps > maxSteps) {
    steps = maxSteps;
    next -= steps * fixedDt;
    next -= Math.floor(next / fixedDt + 1e-9) * fixedDt;
  } else {
    next -= steps * fixedDt;
  }
  return { steps, acc: Math.max(0, next) };
}

/**
 * How many refreshes of a display of `hz` a frame takes to be drawn at `target` a second (Infinity: at every one): a
 * whole number, so frames are evenly spaced, the one that lands nearest the target and not under FLOOR of it.
 */
export function refreshesPerFrame(hz, target) {
  let n = Math.max(1, Math.round(hz / target));
  while (n > 1 && hz / n < target * FLOOR) n--;
  return n;
}

const INTERVALS = 24; // the last refreshes the display's rate is read from: a fifth of a second at 120 Hz
const LONGEST = 100;  // ms: anything longer is a stall, not a refresh
const EARLY = 0.4;    // how much of a refresh early a frame may come. Under a half: a 120 Hz display read as 60, its frames all late, then skips the odd quick one's

/**
 * Which refreshes to draw on. `due(now, target)`, asked at every animation frame with its timestamp, says whether to
 * draw one at `target` frames a second (see refreshesPerFrame); `reset()` when frames stop, so the next is drawn.
 *
 * The display's rate is measured, as no browser tells it: the lower quarter of the last intervals, which a few slow
 * frames do not move (they only lengthen some) nor one early timestamp shorten. A frame is due by the time since the
 * last, less EARLY of a refresh, not by counting: one that comes late is drawn at once, whether the machine
 * is slow, the display's rate varies or the window has just moved to another.
 */
export function createPacer() {
  const intervals = new Float64Array(INTERVALS), sorted = new Float64Array(INTERVALS); // kept: this runs at every refresh
  let count = 0, seen = 0, drawn = 0; // 0: none yet
  return {
    due(now, target) {
      const interval = now - seen;
      if (seen && interval > 0 && interval < LONGEST) intervals[count++ % INTERVALS] = interval;
      seen = now;
      if (drawn && target !== Infinity && count >= INTERVALS) {
        sorted.set(intervals);
        const refresh = sorted.sort()[INTERVALS >> 2];
        if (now - drawn < (refreshesPerFrame(1000 / refresh, target) - EARLY) * refresh) return false;
      }
      drawn = now;
      return true;
    },
    reset() { seen = drawn = 0; },
  };
}

/**
 * The loop: `begin(now)` a frame, `step(dt)` the sim and `frame(dt, alpha, interval)` draw, `interval` the seconds since the last frame, not
 * capped as `dt` is. `rate()` is the frames a second wanted now. Paused, it asks for no animation frames at all.
 */
export function createLoop({ begin = () => {}, step, frame, rate }) {
  const pacer = createPacer();
  let acc = 0;
  let last = 0;
  let paused = false;
  let running = false;
  let asked = 0; // the animation frame to come

  function tick(now) {
    asked = requestAnimationFrame(tick);
    if (!pacer.due(now, rate())) return;
    const elapsed = last ? (now - last) / 1000 : 0;
    last = now;
    begin(now);
    const r = advanceAccumulator(acc, elapsed, FIXED_DT);
    acc = r.acc;
    for (let i = 0; i < r.steps; i++) step(FIXED_DT);
    frame(Math.min(elapsed, MAX_ELAPSED), acc / FIXED_DT, elapsed); // the last: the uncapped interval, for the frame probe
  }

  /** Ask for animation frames, or stop, as the loop now stands. */
  function settle() {
    cancelAnimationFrame(asked);
    if (running && !paused) asked = requestAnimationFrame(tick);
  }

  return {
    /** Starts ticking; later calls do nothing. */
    start() {
      if (running) return;
      running = true;
      settle();
    },
    get paused() { return paused; },
    setPaused(p) {
      paused = p;
      last = 0;
      pacer.reset();
      settle();
    },
  };
}
