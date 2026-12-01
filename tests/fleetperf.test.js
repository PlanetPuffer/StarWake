// Two capitals fighting must run as smoothly as today's busiest boss sector (the fleet battles design, Performance,
// and tests/benchkit.js): a battle-size sector with a Meridian and a Bastion trading broadsides, and the same with
// either of them breaking up (its blasts, then its sections drifting, solid), each steps within EXCHANGE_MARGIN of the
// busiest boss sector, and what the two capitals add to their sector (the same sector timed without them) stays under
// ADDED_SHARE of it. A full fleet battle's narrow phase is counted, not timed: in a loaded full run its step measured
// from 1.4 to 3.7 times the busiest boss sector's while it measures 1.02 alone (a hundred ships' state suffers the
// other files' load far more than a boss fight's handful), and load cannot move a count. `npm run bench` times it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchInTurn, bossFight, capitalExchange, fleetBattle } from './benchkit.js';
import { DT } from './simkit.js';
import { pilot } from './bosskit.js';
import { SIDE_CAP } from '../src/sim/battle.js';
import { work } from '../src/sim/work.js';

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

// A battle's shots against their foes and its hulls' solids, counted (see the fleet battles design, Built: the
// performance pass). Without them a step of this battle tests 1,263 spheres for its shots (every foe, about a hundred,
// for each of its bolts and missiles) and 186 in its two hulls (every solid of one, 47 or 65, wherever a path or a
// point comes near it); with the foes in chunks and the solids in clusters it tests 518 and 93. Each sphere costs
// about 10 ns (a shot's) and 13 ns (a hull's: its solid's entry when it is reached), unloaded, on the bench machine,
// against the prism's 190 µs step: so the bounds below hold the two under 3.7% and 0.9% of it, where they were 6.6%
// and 1.3%, and either broad phase undone fails them.
const SHOT_SPHERES_MOST = 700;
const HULL_SPHERES_MOST = 130;

test(`a full fleet battle step, both fleets out to their cap of ${SIDE_CAP}, tests its shots against no more than ${SHOT_SPHERES_MOST} spheres, and its hulls against no more than ${HULL_SPHERES_MOST}`, () => {
  const battle = fleetBattle(), steps = 10 / DT;
  const out = (side) => battle.enemies.filter((e) => e.alive && e.carrier !== undefined && e.side === side).length;
  assert.ok(out('compact') >= SIDE_CAP - 2 && out('hegemony') >= SIDE_CAP - 2, `both fleets out: ${out('compact')} and ${out('hegemony')}`);
  for (const k of Object.keys(work)) work[k] = 0;
  for (let i = 0; i < steps; i++) {
    battle.step(DT, pilot(battle));
    battle.drainEvents();
  }
  const shots = work.ships / steps, hulls = work.solids / steps;
  assert.ok(shots <= SHOT_SPHERES_MOST, `${shots.toFixed(0)} spheres a step for its shots`);
  assert.ok(hulls <= HULL_SPHERES_MOST, `${hulls.toFixed(0)} spheres a step in its hulls`);
});
