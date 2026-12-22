// The bay's clock (the landing design's §4, the owner's decisions of 2026-12-08 and 2026-12-21): BAY_TIME of sim time aboard per
// landing, then the bay clears you out through the ordinary launch; bayModel names what is left.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeLoadout } from '../src/sim/loadout.js';
import { BAY_TIME, LAUNCH_GUARD, bayModel } from '../src/sim/landing.js';
import { EVENT_TYPES } from '../src/sim/world.js';
import { startingProgress } from '../src/sim/progress.js';
import { CORE_HP, CORE_WINDOW } from '../src/sim/capitalfight.js';
import { DT, controls, run } from './simkit.js';
import { battleSector, fly } from './battlekit.js';
import { aboard, approach, flyIn, quiet, typed, withCarrier } from './landingkit.js';

const progress = startingProgress(1);
const left = (sim) => bayModel({}, sim, progress).timeLeft;

test('the clock is a minute, and bayClear is a registered event', () => {
  assert.equal(BAY_TIME, 60);
  assert.ok(EVENT_TYPES.includes('bayClear'));
});

test('bayModel names the time left aboard: all of it on the deck, less as sim time passes', () => {
  const { sim } = aboard();
  assert.ok(BAY_TIME - left(sim) < 1, `just aboard: ${left(sim)}`);
  run(sim, 10, () => controls(sim));
  assert.ok(Math.abs(left(sim) - (BAY_TIME - 10)) < 1.2, `ten seconds on: ${left(sim)}`);
});

test('it counts sim time only: each step spends exactly its own time, and none passes between steps (as while paused)', () => {
  const { sim } = aboard();
  const before = left(sim);
  assert.equal(left(sim), before, 'reading it spends nothing');
  sim.step(DT, controls(sim));
  assert.ok(Math.abs(before - left(sim) - DT) < 1e-9);
});

test('at BAY_TIME the bay launches you, not forced, through the ordinary launch, and says it cleared you', () => {
  const { sim } = aboard();
  sim.drainEvents();
  const early = run(sim, BAY_TIME - 1, () => controls(sim));
  assert.equal(sim.player.landing?.phase, 'aboard', 'still aboard a second short');
  assert.equal(typed(early, 'launch').length, 0);
  const events = run(sim, 1.2, () => controls(sim));
  assert.equal(sim.player.landing, null, 'out of the bay');
  assert.equal(typed(events, "bayClear").length, 1);
  assert.deepEqual(typed(events, 'launch').map((e) => e.forced), [false]);
  assert.equal(sim.player.guard > 0 && sim.player.guard <= LAUNCH_GUARD, true, "the launch's guard");
});

test('a refit made aboard is kept when the clock launches you', () => {
  const { sim } = aboard();
  const loadout = mergeLoadout({ secondarySlots: 2, secondaries: [{ id: 'seeker', level: 1 }, { id: 'swarm', level: 1 }] });
  assert.equal(sim.refit(loadout, []), true);
  run(sim, BAY_TIME + 0.5, () => controls(sim));
  assert.equal(sim.player.landing, null);
  assert.equal(sim.loadout, loadout);
  assert.deepEqual(sim.player.secondaries.map((s) => s.id), ['seeker', 'swarm']);
});

test('the next landing has a whole clock of its own', () => {
  const { sim, cap } = aboard();
  run(sim, BAY_TIME + 0.5, () => controls(sim));
  approach(sim, cap, 20);
  flyIn(sim);
  assert.equal(sim.player.landing?.phase, 'aboard');
  assert.ok(left(sim) > BAY_TIME - 1, `${left(sim)}`);
});

test('a launch of your own before the time ends says nothing of the clock', () => {
  const { sim } = aboard();
  sim.drainEvents();
  assert.equal(sim.launch(), true);
  assert.equal(typed(run(sim, BAY_TIME + 1, () => controls(sim)), 'bayClear').length, 0);
});

test('the fleet battle\'s opening keeps its own clock: no bay clock runs in it, and it launches at OPENING_BAY as ever', () => {
  const sim = battleSector({ side: 'compact', rival: 'hegemony', mortal: true });
  let clear = 0, launchedAt = null;
  fly(sim, 20, (e) => {
    if (e.type === 'bayClear') clear++;
    if (e.type === 'launch' && launchedAt === null) launchedAt = sim.time;
    return false;
  });
  assert.equal(clear, 0);
  assert.ok(launchedAt !== null && launchedAt < 20, 'the opening launched you');
  assert.equal(sim.opening, null);
});

test('the glide does not count: the clock is whole until you are on the deck', () => {
  const sim = quiet();
  const cap = withCarrier(sim);
  approach(sim, cap, 20);
  run(sim, 1.5, () => controls(sim));
  assert.equal(sim.player.landing?.phase, 'glide');
  assert.equal(left(sim), BAY_TIME);
  assert.equal(sim.player.landing.aboardT, 0);
});

test('your capital falling on the step the clock runs out throws you out as the fall does, with no bay clearing', () => {
  const { sim, cap } = aboard();
  run(sim, BAY_TIME - 1.5, () => controls(sim));
  cap.core = { hp: CORE_HP, left: CORE_WINDOW, foe: -1 };
  const events = run(sim, 2, () => controls(sim));
  assert.deepEqual(typed(events, 'launch').map((e) => e.forced), [true]);
  assert.equal(typed(events, 'bayClear').length, 0);
});
