// The attacks on Cairn that tools/simtrace.mjs flies hold what they are there to compare.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spotted } from '../src/sim/baseguns.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import * as progress from '../src/sim/progress.js';
import { TRACED, tracedAttack } from './baseattackkit.js';
import * as basekit from './basefightkit.js';
import * as pilots from './basepilots.js';
import { DT } from './simkit.js';

test('each of the six has a squad ashore, a hit of yours that guns followed, a wall down, and a ship of the base up', () => {
  assert.equal(TRACED.attacks.length, 6);
  for (const attack of TRACED.attacks) {
    const sim = tracedAttack({ ...basekit, ...pilots, ...progress, mergeLoadout }, attack, 1), { baseFight: fight } = sim, saw = { ashore: false, followed: false, breach: false, ship: false };
    sim.invincible = true; // as the tool flies its first seed
    assert.ok(fight.guns.guns.length > 0, 'a base with guns');
    for (let i = 0; i < TRACED.seconds / DT && !Object.values(saw).every(Boolean); i++) {
      sim.step(DT, sim.benchPilot(sim));
      sim.drainEvents();
      saw.ashore ||= fight.landings.some((k) => k.squad?.length && !k.squad.some(fight.driven.aboard));
      saw.followed ||= fight.guns.guns.some(({ ship: { ai } }) => ai.quarry && spotted(ai.quarry, sim.time));
      saw.ship ||= fight.ships.ships.length > 0;
      saw.breach ||= fight.broken.some((at) => at.startsWith('wall'));
    }
    assert.deepEqual(saw, { ashore: true, followed: true, breach: true, ship: true }, `${attack.by} ${attack.sector}`);
  }
});
