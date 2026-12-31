// The attacks on Cairn that tools/simtrace.mjs flies hold what they are there to compare.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spotted } from '../src/sim/spotted.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import * as progress from '../src/sim/progress.js';
import { TRACED, nextFilling, tracedAttack } from './baseattackkit.js';
import * as basekit from './basefightkit.js';
import * as pilots from './basepilots.js';
import { DT } from './simkit.js';

// Asked of a navy's three fights together, not of each: whether a gun turns to what the pilot hit, or a wall falls, in any one of them is chance,
// and a gun changed by a little turned it, so that every such change picked new numbers for the fixture. The three together had
// all four at every start of the pilot's tried, ten from 50 to 140 s.
for (const by of ['compact', 'hegemony']) test(`the three attacks of the ${by} have between them a squad ashore, a hit of yours that guns followed, a wall down, and a ship of the base up`, () => {
  const attacks = TRACED.attacks.filter((a) => a.by === by), saw = { ashore: false, followed: false, breach: false, ship: false }, all = () => Object.values(saw).every(Boolean);
  assert.equal(attacks.length, 3);
  for (const attack of attacks) {
    const sim = tracedAttack({ ...basekit, ...pilots, ...progress, mergeLoadout }, attack, 1), { baseFight: fight } = sim;
    sim.invincible = true; // as the tool flies its first seed
    assert.ok(fight.guns.guns.length > 0, 'a base with guns');
    for (let i = 0; i < TRACED.seconds / DT && !all(); i++) {
      sim.step(DT, sim.benchPilot(sim));
      sim.drainEvents();
      saw.ashore ||= fight.landings.some((k) => k.squad?.length && !k.squad.some(fight.driven.aboard));
      saw.followed ||= fight.guns.guns.some(({ ship: { ai } }) => ai.quarry && spotted(ai.quarry, sim.time));
      saw.ship ||= fight.ships.ships.length > 0;
      saw.breach ||= fight.broken.some((at) => at.startsWith('wall'));
    }
  }
  assert.deepEqual(saw, { ashore: true, followed: true, breach: true, ship: true });
});

test('the attacks at their fullest are the next seeds that fill, whichever those are', () => {
  const fill = (seed) => (seed === 1 || seed === 3 ? null : `sim ${seed}`);
  assert.deepEqual(nextFilling(fill), { seed: 2, sim: 'sim 2' });
  assert.deepEqual(nextFilling(fill, 2), { seed: 4, sim: 'sim 4' });
  assert.throws(() => nextFilling(() => null, 4), /seeds 5 to 24/);
});
