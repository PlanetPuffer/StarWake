// The Swarm must run as smoothly as today's busiest boss sector (tests/benchkit.js): its sector 12 fight, 270 drones,
// steps within that fight's step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchHeld, bossFight, held, yardstick } from './benchkit.js';

test(`270 drones step within the ${BUSIEST_BOSS}'s fight`, () => {
  benchHeld([yardstick, () => bossFight('droneswarm')], ({ ms: [base, swarm], sims: [, sim] }) => {
    assert.equal(sim.swarm.N, 270);
    assert.ok(sim.boss?.alive, 'the Swarm flew through the timing');
    held('the Swarm', swarm / base, 1, `${swarm.toFixed(3)} ms a step against ${base.toFixed(3)}`);
  });
});
