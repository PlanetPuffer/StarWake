// A squadron sector's wave with four wingmen beside you, by itself, steps within WAVE_SHARE of the busiest boss
// sector's step (see tests/benchkit.js and the squadron duel design, Performance): it is most of what a rival flight's
// fight costs, and it grew dearer unseen once (a wing that does less leaves more of the wave flying).
//
// Both fights are stepped once on spare copies before they are timed: a step the JIT has not compiled yet costs two or
// three times its own, and by how much turns on the machine's load more than on the code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchInTurn, bossFight } from './benchkit.js';
import { squadronSim } from './handskit.js';
import { pilot } from './bosskit.js';
import { DT } from './simkit.js';

const WAVE_SHARE = 0.75;

/** A sector 12 squadron attack with four wingmen, its first waves in; you cannot fall. */
function squadronWave() {
  const sim = squadronSim({ number: 12, wing: 4, level: 5, seed: 7 });
  sim.invincible = true;
  for (let i = 0; i < 12 / DT; i++) {
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}

test(`a squadron sector's wave with four wingmen steps within ${WAVE_SHARE * 100}% of the ${BUSIEST_BOSS}'s fight`, (t) => {
  const fights = () => [bossFight(BUSIEST_BOSS), squadronWave()];
  benchInTurn(fights());
  const sims = fights();
  const [base, wave] = benchInTurn(sims);
  t.diagnostic(`${wave.toFixed(3)} ms a step against ${base.toFixed(3)}`);
  assert.equal(sims[1].wing.length, 4, 'the wing flew through the timing');
  assert.ok(wave <= base * WAVE_SHARE, `${wave.toFixed(3)} ms a step against ${base.toFixed(3)}`);
});
