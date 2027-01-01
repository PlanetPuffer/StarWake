// What a step of a navy's destroyer's small guns and its drones makes (src/sim/smallguns.js, deckdrones.js), in the very world they fire in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { madeBy } from './madekit.js';
import { DT, arena, controls, openSpace } from './simkit.js';

test('its small guns and its drones make nothing but their bolts, with somebody in reach or nobody', () => {
  for (const navy of ['hegemony', 'compact']) for (const off of [150, 2000]) {
    const sim = openSpace(arena()), me = sim.player;
    for (const e of sim.enemies) e.alive = false;
    const ship = sim.spawnEnemy(`destroyer${navy}`, me.flight.position.clone().add(new Vector3(0, 0, -off)), undefined, 1, { side: navy }), home = ship.flight.position.clone();
    const made = madeBy(() => { ship.flight.position.copy(home); sim.step(DT, controls(sim)); sim.drainEvents(); }, 0.6, /(smallguns|deckdrones)\.js$/);
    assert.ok(made < 0.6, `${navy}, ${off} off: ${made} made a step`);
  }
});
