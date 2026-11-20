// Fixed-timestep game loop (browser side: it drives requestAnimationFrame).
// The sim always steps at FIXED_DT; rendering runs every animation frame with
// an interpolation factor.

const MAX_ELAPSED = 0.25;
const FIXED_DT = 1 / 60;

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

export function createLoop({ step, frame }) {
  let acc = 0;
  let last = 0;
  let paused = false;
  let running = false;

  function tick(now) {
    requestAnimationFrame(tick);
    const elapsed = last ? (now - last) / 1000 : 0;
    last = now;
    if (paused) return;
    const r = advanceAccumulator(acc, elapsed, FIXED_DT);
    acc = r.acc;
    for (let i = 0; i < r.steps; i++) step(FIXED_DT);
    frame(Math.min(elapsed, MAX_ELAPSED), acc / FIXED_DT, elapsed); // the last: the uncapped interval, for the frame probe
  }

  return {
    /** Starts ticking; later calls do nothing. */
    start() {
      if (running) return;
      running = true;
      last = 0;
      requestAnimationFrame(tick);
    },
    setPaused(p) {
      paused = p;
      last = 0;
    },
  };
}
