// Fixed-timestep game loop. The sim always steps at fixedDt; rendering runs
// every animation frame with an interpolation factor.

const MAX_ELAPSED = 0.25;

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

export function createLoop({ step, frame }, fixedDt = 1 / 60) {
  let acc = 0;
  let last = 0;
  let paused = false;
  let running = false;

  function tick(now) {
    if (!running) return;
    requestAnimationFrame(tick);
    const elapsed = last ? (now - last) / 1000 : 0;
    last = now;
    if (paused) return;
    const r = advanceAccumulator(acc, elapsed, fixedDt);
    acc = r.acc;
    for (let i = 0; i < r.steps; i++) step(fixedDt);
    frame(Math.min(elapsed, MAX_ELAPSED), acc / fixedDt);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = 0;
      requestAnimationFrame(tick);
    },
    stop() { running = false; },
    setPaused(p) {
      paused = p;
      last = 0;
    },
    get paused() { return paused; },
  };
}
