// Two armies on the ground (src/sim/groundwar.js) must step no dearer than a full fleet battle may (tests/fleetperf.test.js):
// within MARGIN of the busiest boss sector's fight, twelve vehicles a side, their posts' guns and bunkers, all of it firing, and the air over them full.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchHeld, yardstick } from './benchkit.js';
import { fullWar } from './groundwarkit.js';

const MARGIN = 1; // the fleet battle's own

test(`two whole armies step within ${MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight`, () => {
  benchHeld([yardstick, ...[1, 2, 3, 4].map((seed) => () => fullWar(seed))], ({ ms: [b, ...all] }) => {
    console.log(`${all.map((t) => (t / b).toFixed(2)).join(' ')} times ${b.toFixed(3)} ms a step`);
    assert.ok(Math.max(...all) <= b * (1 + MARGIN), `${all.map((t) => (t / b).toFixed(2)).join(' ')} times ${b.toFixed(3)} ms a step`);
  });
});
