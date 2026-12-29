// The city surface's step-time budget (see docs/superpowers/specs/2026-12-07-city-look-design.md): a city's
// buildings are the sim's largest set of solid spheres, so a step over one is held against the busiest boss fight.
// Main before the city look's PR 1 measured 1.5 to 2 times that fight (up to 2.7 on a loaded machine; its guards and
// fliers, not its spheres).
import test from 'node:test';
import { BUSIEST_BOSS, benchHeld, citySurface, held, yardstick } from './benchkit.js';

const CITY_TIMES = 2.5;

test(`a city surface steps within ${CITY_TIMES} times the ${BUSIEST_BOSS}'s fight`, () => {
  benchHeld([yardstick, () => citySurface({ seed: 8 }), () => citySurface({ seed: 3 })], ({ ms: [base, ...cities] }) => {
    cities.forEach((city, i) => held(`city surface ${i + 1}`, city / base, CITY_TIMES, `${city.toFixed(3)} ms against ${base.toFixed(3)}`));
  });
});
