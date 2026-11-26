// A fleet battle's larger arena must run as smoothly as a normal sector (see the fleet battles design, Performance).
// This holds the sim's step: the larger arena's searches and edges cost no more. The step barely depends on how many
// rocks there are (it finds them through a spatial grid), so what holds the field's own cost, its draw calls and
// instances, is the thinned field's counts (see arena.test.js) and the frame rate measured in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { busySim, stepRatio } from './stepkit.js';

const MARGIN = 1.2; // a large sector's step may cost at most this many times a normal one's

test(`a busy sector at the battle arena's size steps within ${MARGIN}× of the same sector at the normal size`, () => {
  for (const environment of ['belt', 'ringed']) {
    const normal = busySim({ environment }), large = busySim({ environment, arena: BATTLE_ARENA_RADIUS });
    assert.equal(large.plan.arena, BATTLE_ARENA_RADIUS);
    const { ratio, base, over } = stepRatio(normal, large);
    const busy = (sim) => sim.enemies.filter((e) => e.alive).length;
    assert.ok(busy(normal) >= 4 && busy(large) >= 4, `${environment}: not busy (${busy(normal)}, ${busy(large)} enemies)`);
    console.log(`${environment}: normal ${base.toFixed(3)} ms/step, large ${over.toFixed(3)} ms/step, ratio ${ratio.toFixed(2)}`);
    assert.ok(ratio <= MARGIN, `${environment}: the large sector steps ${ratio.toFixed(2)}× the normal one's`);
  }
});
