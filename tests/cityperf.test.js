// The city surface's step-time budget (see docs/superpowers/specs/2026-12-07-city-look-design.md): a city's
// buildings are the sim's largest set of solid spheres, so a step over one is held against the busiest boss fight.
// Main before the city look's PR 1 measured 1.5 to 2 times that fight (up to 2.7 on a loaded machine; its guards and
// fliers, not its spheres).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchHeld, bossFight, citySurface } from './benchkit.js';

const CITY_TIMES = 2.5;

test(`a city surface steps within ${CITY_TIMES} times the ${BUSIEST_BOSS}'s fight`, () => {
  benchHeld([() => bossFight(BUSIEST_BOSS), () => citySurface({ seed: 8 }), () => citySurface({ seed: 3 })], ({ ms: [base, ...cities] }) => {
    for (const city of cities) assert.ok(city <= base * CITY_TIMES, `${city.toFixed(3)} ms against ${base.toFixed(3)} (${(city / base).toFixed(2)} times)`);
  });
});
