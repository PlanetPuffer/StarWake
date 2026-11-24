// Allies, part 4: the distress call. In a space sector from sector 2, one time in 4, a wave after the first brings
// an allied freighter under raid; kept alive until it jumps it pays half a bounty, banked as a bounty is, and a
// consumable straight into your carry. Planned from the sector seed's own stream, so a sector with none is today's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';

// ---- With no distress call planned, a sector is exactly as before: traces pinned on main before the freighter ----

/**
 * Sector `number` of `seed` flown to its boss: the player invincible at a third of the throttle, each wave skipped 6 s
 * after it starts. A digest of where it ends: the phase, the live enemies and the sum of their coordinates, the
 * shots and spawns on the way, and the sim's next draw.
 */
function trace(seed, number, environment, twist) {
  const sim = createSim({ seed, environment, sector: { number, boss: 'carrier', twist, hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  let waveAt = null;
  const types = {};
  for (let i = 0; i < 60 * 70; i++) {
    sim.step(DT, controls(sim, { throttle: 0.3 }));
    for (const ev of sim.drainEvents()) types[ev.type] = (types[ev.type] ?? 0) + 1;
    if (sim.phase === 'wave') {
      waveAt ??= sim.time;
      if (sim.time - waveAt > 6) {
        sim.skipWave();
        waveAt = null;
      }
    } else waveAt = null;
  }
  const live = sim.enemies.filter((e) => e.alive);
  const sum = live.reduce((n, e) => n + e.flight.position.x + e.flight.position.y + e.flight.position.z, 0);
  return { phase: sim.phase, ships: live.length, sum: Math.round(sum * 100) / 100, shots: types.shot ?? 0, spawns: types.spawn, next: sim.rng.next() };
}

const PINNED = [
  [21, 3, 'wrecks', null, { phase: 'boss', ships: 13, sum: -788.47, shots: 129, spawns: 33, next: 0.2089570288080722 }],
  [22, 3, 'wrecks', null, { phase: 'boss', ships: 13, sum: 1226.98, shots: 94, spawns: 34, next: 0.03930058726109564 }],
  [23, 3, 'wrecks', null, { phase: 'boss', ships: 14, sum: -3683.61, shots: 127, spawns: 37, next: 0.9514928762800992 }],
  [24, 4, 'belt', 'ion', { phase: 'boss', ships: 13, sum: 2346.37, shots: 109, spawns: 37, next: 0.7982613774947822 }],
  [25, 4, 'belt', 'ion', { phase: 'boss', ships: 14, sum: 3725.55, shots: 90, spawns: 44, next: 0.49883821117691696 }],
  [26, 5, 'nebula', 'ambush', { phase: 'boss', ships: 13, sum: 2729.13, shots: 80, spawns: 50, next: 0.8604862461797893 }],
  [27, 5, 'nebula', 'ambush', { phase: 'boss', ships: 14, sum: -18.2, shots: 111, spawns: 57, next: 0.05106153944507241 }],
];

test('a sector with no distress call flies exactly as before', () => {
  for (const [seed, number, environment, twist, pinned] of PINNED) {
    assert.deepEqual(trace(seed, number, environment, twist), pinned, `seed ${seed}`);
  }
});
