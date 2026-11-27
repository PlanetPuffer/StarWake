// Two capitals fighting must run as smoothly as today's busiest boss sector (the fleet battles design, Performance,
// and tests/benchkit.js): a battle-size sector with a Meridian and a Bastion trading broadsides, and the same with
// either of them breaking up (its blasts, then its sections drifting, solid), each steps within EXCHANGE_MARGIN of the
// busiest boss sector, and what the two capitals add to their sector (the same sector timed without them) stays under
// ADDED_SHARE of it. `npm run bench` prints these.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchInTurn, bossFight, capitalExchange } from './benchkit.js';

const EXCHANGE_MARGIN = 0.15; // as the capital sector's budget (capitalperf.test.js)
const ADDED_SHARE = 0.5;      // the capitals' own cost: under half the busiest boss sector's whole step

test(`a Meridian and a Bastion trading broadsides, and either breaking up, step within ${EXCHANGE_MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight, the capitals' share under ${ADDED_SHARE * 100}% of it`, () => {
  const meridian = capitalExchange({ breakUp: true }), bastion = capitalExchange({ breakUp: true, near: 'hegemony' });
  const [base, exchange, breakM, breakB, without] = benchInTurn([bossFight(BUSIEST_BOSS), capitalExchange(), meridian, bastion, capitalExchange({ capitals: false })]);
  for (const sim of [meridian, bastion]) assert.ok(sim.capitalWrecks.length > 0, 'the timing ran through its sections');
  const ms = (x) => `${x.toFixed(3)} ms a step`;
  for (const [name, t] of [['the exchange', exchange], ['the Meridian breaking up', breakM], ['the Bastion breaking up', breakB]]) {
    assert.ok(t <= base * (1 + EXCHANGE_MARGIN), `${name}: ${ms(t)} against ${ms(base)}`);
    assert.ok(t - without <= base * ADDED_SHARE, `${name}: the capitals add ${ms(t - without)} (${ms(without)} without them) against ${ms(base)}`);
  }
});
