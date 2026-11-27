// The sim's step-time benchmark (not a test file itself; see bench/step.mjs and tests/capitalperf.test.js): a boss
// sector as a run meets it, its waves skipped to its boss stage and its boss fought by a pilot, its time a step
// measured headless. The capital ships' performance budget (see
// docs/superpowers/specs/2026-11-26-capital-ships-design.md §4) is held against the busiest of these.
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { broadside } from '../src/sim/capital.js';
import { BROADSIDE_DAMAGE, CAPITAL_HULL, CORE_HP } from '../src/sim/capitalfight.js';
import { forwardOf } from '../src/sim/flight.js';
import { hullPoint } from '../src/sim/boss.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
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
 * broadside across the fight (see warpBroadside), arrived. `arena` is the sector's arena radius (see planSector).
 */
export function bossFight(boss, { seed = 7, capital = false, arena } = {}) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: BENCH_SECTOR, boss, hull: null, score: 0, slot: 0, arena } });
  sim.invincible = true;
  for (let i = 0; i < 6000 && !(sim.boss && sim.boss.arrival === 0); i++) {
    if (sim.phase !== 'boss' || !sim.boss) sim.skipWave();
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  if (!sim.boss) throw new Error(`no ${boss} came`);
  if (capital) warpBroadside(sim);
  for (let i = 0; i < 3 / DT; i++) { // settle in: the capital arrives, the boss opens its fight
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}

/** A Meridian carrier warped in broadside 250 ahead of the player (50 clear of its rings), so the fight goes on round and along its hull. */
const warpBroadside = (sim) => {
  const { position, quaternion } = broadside(sim.player.flight, 250);
  sim.warpCapital(position, quaternion);
};

/**
 * A sector with a capital ship in it, as PR 1 can stage one (no raid sector yet): belt sector BENCH_SECTOR of `seed`,
 * its waves coming as the director sends them, a Meridian carrier broadside 250 ahead of the player (unless `capital`
 * is false: the same sector without it), the player fighting the waves round and along its hull.
 */
export function capitalSector({ seed = 7, capital = true } = {}) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  if (capital) warpBroadside(sim);
  for (let i = 0; i < 12 / DT; i++) { // the first waves come in
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}

/**
 * A capital raid (see docs/superpowers/specs/2026-11-26-capital-ships-design.md "Built: PR 2"): belt sector
 * BENCH_SECTOR of `seed` in the Compact's space, its Meridian carrier with every part, its turrets firing and its bays
 * launching, taken `seconds` in so its fighters fill the field, the player fighting them round its hull.
 */
export function capitalRaid({ seed = 7, seconds = 25 } = {}) {
  const sim = createSim({
    seed, environment: 'belt',
    sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0, capital: 'meridian', territory: { kind: 'rival', sides: ['compact'], wing: 0 } },
  });
  sim.invincible = true;
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}

/**
 * Two capitals fighting in a fleet battle's sector, as PR 2 of the fleet battles design can stage them (no fleets
 * yet): belt sector BENCH_SECTOR of `seed` at the battle arena's size, its waves coming, a Compact carrier broadside
 * 250 ahead of the player (50 clear of its rings) and a Hegemony carrier flank to flank with it 1,100 beyond, both
 * with hull bars, trading broadsides, the player fighting the waves round and along the nearer's hull. With `breakUp`, the nearer's bar is
 * down to one broadside, and once its core is exposed the player's shot finishes it: the sector is then timed through
 * its blasts and its sections drifting. With `capitals` false: the same sector without them.
 */
export function capitalExchange({ seed = 7, breakUp = false, capitals = true } = {}) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS } });
  sim.invincible = true;
  let near = null;
  if (capitals) {
    const { position, quaternion } = broadside(sim.player.flight, 250);
    const beyond = forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(1100).add(position);
    near = sim.warpCapital(position, quaternion, 'meridian', { side: 'compact', hull: breakUp ? BROADSIDE_DAMAGE / CAPITAL_HULL : 1 });
    sim.warpCapital(beyond, quaternion, 'meridian', { side: 'hegemony', hull: 1 });
  }
  for (let i = 0; i < 12 / DT; i++) { // the first waves come in, the capitals arrive and open fire
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  if (breakUp) {
    if (!near.core) throw new Error('its core was not exposed');
    const vel = new Vector3(-900, 0, 0).applyQuaternion(near.flight.quaternion);
    sim.projectiles.spawn({ pos: hullPoint(near, new Vector3(110, 0, 0), new Vector3()), vel, damage: CORE_HP, owner: 'player', life: 1, radius: 0.6 });
    for (let i = 0; i < 0.2 / DT; i++) {
      sim.step(DT, pilot(sim));
      sim.drainEvents();
    }
    if (near.finishedBy !== 'player') throw new Error('its core was not finished');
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
