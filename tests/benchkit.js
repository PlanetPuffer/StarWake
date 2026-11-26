// The sim's step-time benchmark (not a test file itself; see bench/step.mjs and tests/capitalperf.test.js): a boss
// sector as a run meets it, its waves skipped to its boss stage and its boss fought by a pilot, its time a step
// measured headless. The capital ships' performance budget (see
// docs/superpowers/specs/2026-11-26-capital-ships-design.md §4) is held against the busiest of these.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { DT } from './simkit.js';
import { pilot } from './bosskit.js';

/** The sector its boss is fought in: late enough for every boss and a full mix of adds. */
export const BENCH_SECTOR = 12;
/** The bosses today's sectors can end in. */
export const BENCH_BOSSES = Object.freeze(['carrier', 'dreadnought', 'leviathan', 'ringfort', 'ovarch', 'ironmaw', 'maelstrom', 'prism']);
/**
 * Today's busiest boss sector by its step time (bench/step.mjs, measured as the capital ships' PR 1 was built: the
 * prism's, about 0.17 ms a step, ahead of the Ironmaw's 0.11 to 0.15). The budget is held against it.
 */
export const BUSIEST_BOSS = 'prism';

/**
 * A belt sector `BENCH_SECTOR` of `seed` ending in `boss`, taken to its boss's fight: its waves skipped, its boss
 * arrived, the player invincible (so the fight runs its whole length). With `capital`, a Meridian carrier lies
 * broadside across the fight, 150 ahead of the player, arrived, so the fight goes on round and along its hull.
 */
export function bossFight(boss, { seed = 7, capital = false } = {}) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: BENCH_SECTOR, boss, hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  for (let i = 0; i < 6000 && !(sim.boss && sim.boss.arrival === 0); i++) {
    if (sim.phase !== 'boss' || !sim.boss) sim.skipWave();
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  if (!sim.boss) throw new Error(`no ${boss} came`);
  if (capital) {
    const f = sim.player.flight;
    const at = forwardOf(f.quaternion, new Vector3()).multiplyScalar(150).add(f.position);
    const nose = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(at, rightOf(f.quaternion, new Vector3()).add(at), upOf(f.quaternion, new Vector3())));
    sim.warpCapital(at, nose);
  }
  for (let i = 0; i < 3 / DT; i++) { // settle in: the capital arrives, the boss opens its fight
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}

/**
 * A sector with a capital ship in it, as PR 1 can stage one (no raid sector yet): belt sector BENCH_SECTOR of `seed`,
 * its waves coming as the director sends them, a Meridian carrier arrived broadside 150 ahead of the player, who
 * fights the waves round and along its hull.
 */
export function capitalSector({ seed = 7 } = {}) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  const f = sim.player.flight;
  const at = forwardOf(f.quaternion, new Vector3()).multiplyScalar(150).add(f.position);
  sim.warpCapital(at, new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(at, rightOf(f.quaternion, new Vector3()).add(at), upOf(f.quaternion, new Vector3()))));
  for (let i = 0; i < 12 / DT; i++) { // the first waves come in
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}

/** Milliseconds `steps` steps of `sim` take, fought by the pilot. */
export function timeSteps(sim, steps) {
  const t0 = performance.now();
  for (let i = 0; i < steps; i++) {
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return performance.now() - t0;
}

export const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Each sim's median milliseconds a step, over `chunks` chunks of `steps` steps taken in turn (so a slow patch of the
 * machine falls on all of them alike).
 */
export function benchInTurn(sims, chunks = 20, steps = 30) {
  const times = sims.map(() => []);
  for (let c = 0; c < chunks; c++) sims.forEach((sim, i) => times[i].push(timeSteps(sim, steps) / steps));
  return times.map(median);
}
