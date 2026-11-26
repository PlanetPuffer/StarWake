// Times the sim's step (not a test file itself): a busy sector built and stepped headless, and two sims' step times
// set against each other. The runs go in pairs, one of each back to back, so both of a pair see the same load when
// the suite runs its files in parallel; the ratio is the median pair's, so a burst that slows one run moves it little
// (as timekit.js does for terrains).
import { Vector3 } from 'three';
import { createSim, MAX_ENEMIES } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';

const BUSY_ROLES = ['strafer', 'gunboat', 'sniper', 'frigate', 'shielder', 'rammer', 'minelayer', 'strafer'];
const WARM = 120; // steps run before any is timed, so the spawns, the JIT and the first wave are behind

/**
 * A busy sector of a run (`seed`, sector `number`, built at `arena`): an invincible player flying through it with
 * MAX_ENEMIES enemies round them, its waves running on as they would.
 */
export function busySim({ seed = 4, environment = 'belt', number = 6, arena } = {}) {
  const sim = createSim({ seed, environment, sector: { number, boss: 'dreadnought', twist: null, arena } });
  sim.invincible = true;
  for (let i = 0; i < MAX_ENEMIES; i++) {
    const a = (i / MAX_ENEMIES) * Math.PI * 2;
    sim.spawnEnemy(BUSY_ROLES[i % BUSY_ROLES.length], new Vector3(Math.cos(a) * 220, (i % 3 - 1) * 40, -150 + Math.sin(a) * 220));
  }
  for (let i = 0; i < WARM; i++) stepOnce(sim, i);
  return sim;
}

let step = 0;
function stepOnce(sim, i) {
  sim.step(DT, controls(sim, { throttle: 0.6, fire: i % 90 < 30 }));
  sim.drainEvents();
}

/** The milliseconds `sim` takes a step, over `steps` of them. */
export function stepTime(sim, steps = 240) {
  const t0 = performance.now();
  for (let i = 0; i < steps; i++) stepOnce(sim, step++);
  return (performance.now() - t0) / steps;
}

/** `over`'s step time over `base`'s, the median of `pairs` runs back to back; and each one's median ms a step. */
export function stepRatio(base, over, { pairs = 7, steps = 240 } = {}) {
  const runs = [];
  for (let k = 0; k < pairs; k++) {
    const b = stepTime(base, steps), o = stepTime(over, steps);
    runs.push({ b, o, ratio: o / b });
  }
  const mid = (key) => runs.map((r) => r[key]).sort((p, q) => p - q)[pairs >> 1];
  return { ratio: mid('ratio'), base: mid('b'), over: mid('o') };
}
