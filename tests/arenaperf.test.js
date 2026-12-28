// A fleet battle's larger arena must run as smoothly as a normal sector (see the fleet battles design, Performance,
// and tests/benchkit.js): today's busiest boss sector, built at the battle arena's size, steps within ARENA_MARGIN of
// the same sector at the normal size. This holds the sim's step: the larger arena's searches and edges cost no more.
// The step barely depends on how many rocks there are (it finds them through a spatial grid), so what holds the
// field's own cost, its draw calls and instances, is the thinned field's counts (see arena.test.js) and the frame
// rate measured in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { BUSIEST_BOSS, benchHeld, bossFight, held } from './benchkit.js';

const ARENA_MARGIN = 0.15; // the battle-size sector: at most 15% over the same sector at the normal size

test(`the ${BUSIEST_BOSS}'s sector at the battle arena's size steps within ${ARENA_MARGIN * 100}% of it at the normal size`, () => {
  benchHeld([() => bossFight(BUSIEST_BOSS), () => bossFight(BUSIEST_BOSS, { arena: BATTLE_ARENA_RADIUS })], ({ ms: [normal, battle], sims: [, large] }) => {
    assert.equal(large.plan.arena, BATTLE_ARENA_RADIUS);
    held('the battle arena, times the normal size', battle / normal, 1 + ARENA_MARGIN, `${battle.toFixed(3)} ms a step against ${normal.toFixed(3)}`);
  });
});
