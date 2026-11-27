// The capital ships' performance budget (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §4 and
// tests/benchkit.js): today's busiest boss sector's step time, headless, is the baseline. A sector with a capital ship
// in it steps within CAPITAL_MARGIN of it, and what the capital itself adds to that sector (the same sector timed
// without it) stays under ADDED_SHARE of it; a capital added on top of that busiest fight stays within STACKED_MARGIN.
// A capital raid (its 53 parts, 36 of them turrets firing, and its fighters launching; see capitalraid.js) steps
// within CAPITAL_MARGIN of that baseline too. `npm run bench` prints every boss sector's time and these.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchInTurn, bossFight, capitalRaid, capitalSector } from './benchkit.js';

const CAPITAL_MARGIN = 0.15; // a capital sector: at most 15% over the busiest boss sector
const ADDED_SHARE = 0.5;     // the capital's own cost in it: under half the busiest boss sector's whole step (it adds 2 to 30%)
const STACKED_MARGIN = 0.4;  // the busiest fight with a capital in it too (no sector stacks them): at most 40% over

test(`a sector with the Meridian carrier steps within ${CAPITAL_MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight, the carrier's own share under ${ADDED_SHARE * 100}% of it`, () => {
  const [base, sector, without] = benchInTurn([bossFight(BUSIEST_BOSS), capitalSector(), capitalSector({ capital: false })]);
  const ms = (x) => `${x.toFixed(3)} ms a step`;
  assert.ok(sector <= base * (1 + CAPITAL_MARGIN), `${ms(sector)} against ${ms(base)}`);
  assert.ok(sector - without <= base * ADDED_SHARE, `the carrier adds ${ms(sector - without)} (${ms(without)} without it) against ${ms(base)}`);
});

test(`a capital raid, the Meridian with every part and its fighters out, steps within ${CAPITAL_MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight`, () => {
  const [base, raid] = benchInTurn([bossFight(BUSIEST_BOSS), capitalRaid()]);
  assert.ok(raid <= base * (1 + CAPITAL_MARGIN), `${raid.toFixed(3)} ms a step against ${base.toFixed(3)}`);
});

test(`the carrier added to the ${BUSIEST_BOSS}'s fight costs it under ${STACKED_MARGIN * 100}%`, () => {
  const [alone, stacked] = benchInTurn([bossFight(BUSIEST_BOSS), bossFight(BUSIEST_BOSS, { capital: true })]);
  assert.ok(stacked <= alone * (1 + STACKED_MARGIN), `${stacked.toFixed(3)} ms a step against ${alone.toFixed(3)}`);
});
