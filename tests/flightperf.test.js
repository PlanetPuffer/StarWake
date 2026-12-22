// A rival flight must run as smoothly as today's busiest boss sector (the rival flights design, §6; the squadron duel
// design, Performance, and tests/benchkit.js): a flight of five over a squadron sector's wave, four wingmen beside you,
// steps within FLIGHT_SHARE of the busiest boss sector's step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { BUSIEST_BOSS, benchHeld, bossFight } from './benchkit.js';
import { flightOf } from './flightkit.js';
import { squadronSim } from './handskit.js';
import { pilot } from './bosskit.js';
import { DT } from './simkit.js';

const FLIGHT_SHARE = 0.8; // the squadron duel design's limit

/**
 * A sector 12 squadron attack, its first waves in, then five veteran rivals ahead of you (`sim.flightShips`); none of
 * them or you can fall.
 */
function flightOfFive() {
  const sim = squadronSim({ number: 12, wing: 4, level: 5, seed: 7 });
  sim.invincible = true;
  const run = (seconds) => {
    for (let i = 0; i < seconds / DT; i++) {
      sim.step(DT, pilot(sim));
      sim.drainEvents();
    }
  };
  run(10);
  const f = sim.player.flight;
  const ships = sim.spawnFlight(flightOf('compact', 5, 7, 'veteran'), f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), 600));
  for (const e of ships) e.dmg.hull = e.dmg.hullMax = 1e9;
  run(2);
  return Object.assign(sim, { flightShips: ships });
}

test(`a flight of five over a squadron wave with four wingmen steps within ${FLIGHT_SHARE * 100}% of the ${BUSIEST_BOSS}'s fight`, (t) => {
  const { ms: [base, flight] } = benchHeld([() => bossFight(BUSIEST_BOSS), flightOfFive], ({ ms: [base, flight], sims: [, sim] }) => {
    assert.ok(sim.flightShips.every((e) => e.alive), 'the flight flew through the timing');
    assert.ok(flight <= base * FLIGHT_SHARE, `${flight.toFixed(3)} ms a step against ${base.toFixed(3)}`);
  });
  t.diagnostic(`${flight.toFixed(3)} ms a step against ${base.toFixed(3)}`);
});
