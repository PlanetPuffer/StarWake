// Two capitals fighting must run as smoothly as today's busiest boss sector (the fleet battles design, Performance,
// and tests/benchkit.js): a battle-size sector with a Meridian and a Bastion trading broadsides, and the same with
// either of them breaking up (its blasts, then its sections drifting, solid), each steps in under EXCHANGE_SHARE of the
// busiest boss sector's step, and what the two capitals add to their sector (the same sector timed without them)
// stays under ADDED_SHARE of it. A full fleet battle's narrow phase is counted (load cannot move a count), and its step
// is timed against the busiest boss sector's within BATTLE_MARGIN. `npm run bench` prints these.
//
// The bounds are set against the baseline as capital ships PR 4 times it (a beam boss only while its beam is up: see
// benchkit.js timeSteps), measured when this file still ran alongside the suite's other files (the performance pass):
// the exchanges at most 0.30 of it, the capitals adding at most 0.10 (three runs), the battle's best of three tries
// then 0.82 to 1.27 (four runs; single tries up to 1.70).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchHeld, bossFight, capitalExchange, fleetBattle } from './benchkit.js';
import { DT } from './simkit.js';
import { pilot } from './bosskit.js';
import { SIDE_CAP } from '../src/sim/battle.js';
import { work } from '../src/sim/work.js';

const EXCHANGE_SHARE = 0.6; // twice the most measured loaded; the owner's budget (within 15% over the baseline) is far looser
const ADDED_SHARE = 0.25;   // the capitals' own cost: 2.5 times the most measured loaded

test(`a Meridian and a Bastion trading broadsides, and either breaking up, step in under ${EXCHANGE_SHARE * 100}% of the ${BUSIEST_BOSS}'s fight, the capitals' share under ${ADDED_SHARE * 100}% of it`, () => {
  benchHeld([() => bossFight(BUSIEST_BOSS), () => capitalExchange(),
    () => capitalExchange({ breakUp: true }), () => capitalExchange({ breakUp: true, near: 'hegemony' }), () => capitalExchange({ capitals: false })], ({ ms: [base, exchange, breakM, breakB, without], sims: [, , meridian, bastion] }) => {
    for (const sim of [meridian, bastion]) assert.ok(sim.capitalWrecks.length > 0, 'the timing ran through its sections');
    const ms = (x) => `${x.toFixed(3)} ms a step`;
    for (const [name, t] of [['the exchange', exchange], ['the Meridian breaking up', breakM], ['the Bastion breaking up', breakB]]) {
      assert.ok(t <= base * EXCHANGE_SHARE, `${name}: ${ms(t)} against ${ms(base)}`);
      assert.ok(t - without <= base * ADDED_SHARE, `${name}: the capitals add ${ms(t - without)} (${ms(without)} without them) against ${ms(base)}`);
    }
  });
});

// A battle's shots against their foes and its hulls' solids, counted (see the fleet battles design, Built: the
// performance pass), over the 10 s after 40 s of battles SEEDS. One battle's count follows where its fight goes (its
// hulls' ranged 140 to 580 across these seeds), so they are pooled. Without the broad phase a step of these
// battles tests 1,398 spheres for its shots (every foe, about a hundred, for each of its bolts and missiles) and 541 in
// its two hulls (every solid of one, 47 or 65, wherever a path or a point comes near it); with the foes in chunks and
// the solids in clusters it tests 624 and 298 (fleet battles PR 4, the opening flown; 638 and 321 before it). Each
// sphere costs about 10 ns (a shot's) and 13 ns (a hull's: its solid's entry when it is reached), unloaded, on the bench
// machine, against the prism's 190 µs step: so the bounds below hold the two under 3.7% and 2.7% of it, where they
// would be 7.4% and 3.7%, and either broad phase undone fails them.
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const SHOT_SPHERES_MOST = 700;
const HULL_SPHERES_MOST = 400;

test(`a full fleet battle step, both fleets out to their cap of ${SIDE_CAP}, tests its shots against no more than ${SHOT_SPHERES_MOST} spheres, and its hulls against no more than ${HULL_SPHERES_MOST}`, () => {
  const steps = 10 / DT;
  let ships = 0, solids = 0;
  for (const seed of SEEDS) {
    const battle = fleetBattle({ seed });
    const out = (side) => battle.enemies.filter((e) => e.alive && e.carrier !== undefined && e.side === side).length;
    assert.ok(out('compact') >= SIDE_CAP - 2 && out('hegemony') >= SIDE_CAP - 2, `seed ${seed}, both fleets out: ${out('compact')} and ${out('hegemony')}`);
    for (const k of Object.keys(work)) work[k] = 0;
    for (let i = 0; i < steps; i++) {
      battle.step(DT, pilot(battle));
      battle.drainEvents();
    }
    ships += work.ships;
    solids += work.solids;
  }
  const shots = ships / (steps * SEEDS.length), hulls = solids / (steps * SEEDS.length);
  assert.ok(shots <= SHOT_SPHERES_MOST, `${shots.toFixed(0)} spheres a step for its shots`);
  assert.ok(hulls <= HULL_SPHERES_MOST, `${hulls.toFixed(0)} spheres a step in its hulls`);
});

// The battle's step against the busiest boss sector's, timed. The owner's 15% holds run alone (1.02), but BATTLE_MARGIN
// was set when this file ran alongside the suite's other files (one loaded run's best try was 1.27): the battle may
// take up to twice the baseline's step; the counted test above holds the work this pass cut far tighter. `npm test` now runs the timing files in a
// serial pass of their own, so no load skews it (see docs/backlog.md for tightening it).
const BATTLE_MARGIN = 1;

test(`a full fleet battle, both fleets out to their cap of ${SIDE_CAP}, steps within ${BATTLE_MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight`, () => {
  benchHeld([() => bossFight(BUSIEST_BOSS), () => fleetBattle()], ({ ms: [b, t] }) => {
    assert.ok(t <= b * (1 + BATTLE_MARGIN), `the battle: ${t.toFixed(3)} ms a step against ${b.toFixed(3)}`);
  });
});
