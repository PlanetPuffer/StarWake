// The capital ships' performance budget (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §4 and
// tests/benchkit.js): today's busiest boss sector's step time, headless, is the baseline; a sector with a capital ship
// in it steps within CAPITAL_MARGIN of it, and a capital added on top of that busiest fight stays within STACKED_MARGIN.
// `npm run bench` prints every boss sector's time and these.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchInTurn, bossFight, capitalSector } from './benchkit.js';

const CAPITAL_MARGIN = 0.15; // a capital sector: at most 15% over the busiest boss sector
const STACKED_MARGIN = 0.4;  // the busiest fight with a capital in it too (no sector stacks them): at most 40% over

test(`a sector with the Meridian carrier in it steps within ${CAPITAL_MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight, today's busiest`, () => {
  const [base, sector] = benchInTurn([bossFight(BUSIEST_BOSS), capitalSector()]);
  assert.ok(sector <= base * (1 + CAPITAL_MARGIN), `${sector.toFixed(3)} ms a step against ${base.toFixed(3)}`);
});

test(`the carrier added to the ${BUSIEST_BOSS}'s fight costs it under ${STACKED_MARGIN * 100}%`, () => {
  const [alone, stacked] = benchInTurn([bossFight(BUSIEST_BOSS), bossFight(BUSIEST_BOSS, { capital: true })]);
  assert.ok(stacked <= alone * (1 + STACKED_MARGIN), `${stacked.toFixed(3)} ms a step against ${alone.toFixed(3)}`);
});
