// The end of a story sector's fight: what the rogues came for is out of their reach, and those left jump away one by one,
// unpaid for, so that the moment is not spent hunting them (beacon.js, wound.js).

/** Seconds between one going and the next. */
export const FLEE_GAP = 0.35;

/** Whoever came for what `sim`'s sector guards, sent off by `flee(ship)`: a step of it at a time. */
export function createScatter(sim, flee) {
  let gap = 0;
  return (dt) => {
    gap -= dt;
    if (gap > 0) return;
    const next = sim.enemies.find((e) => e.alive && e.attacker);
    if (next) flee(next);
    gap = FLEE_GAP;
  };
}
