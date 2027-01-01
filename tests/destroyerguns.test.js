// What a step of a navy's destroyer's small guns and its drones makes (src/sim/smallguns.js, deckdrones.js), in the very world they fire in, and how often it looks about it: a fleet battle has five.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { madeBy } from './madekit.js';
import { createSmallGuns, stepSmallGuns } from '../src/sim/smallguns.js';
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

/** A ship with small guns at the middle, and how often in `seconds` they asked who is about (`foes`) and fired. */
function gunned(foes, seconds = 2) {
  const at = (x, y, z) => ({ position: new Vector3(x, y, z), velocity: new Vector3(), quaternion: new Quaternion() });
  const ship = { flight: at(0, 0, 0), small: createSmallGuns() }, said = { asked: 0, shots: 0 };
  const list = foes.map(({ place, ...more }) => ({ flight: at(...place), ...more }));
  for (let t = 0; t < seconds; t += DT) stepSmallGuns(ship, () => { said.asked++; return list; }, DT, () => { said.shots++; });
  return said;
}
test('a gun with nobody to fire at looks ten times a second, not each step, and one killed is nobody', () => {
  const near = [[0, 60, -60], [0, -60, -60], [60, 0, 0], [-60, 0, 0]].map((place) => ({ place, alive: true }));
  assert.ok(gunned(near).shots > 4, 'it fires at those alive');
  const { asked, shots } = gunned(near.map((o) => ({ ...o, alive: false })));
  assert.equal(shots, 0);
  assert.ok(asked > 15 && asked <= 4 * 2 * 10 + 4, `${asked} looks of its four guns in 2 s`);
});

test('a destroyer under way looks for rock far about it four times a second, not each step', () => {
  for (const navy of ['hegemony', 'compact']) {
    const sim = openSpace(arena()), me = sim.player, ship = sim.spawnEnemy(`destroyer${navy}`, me.flight.position.clone().add(new Vector3(0, 0, -900)), undefined, 1, { side: navy });
    const { query } = sim.obstacleGrid, { position } = ship.flight;
    let far = 0;
    sim.obstacleGrid.query = (pos, radius, out) => { if (pos === position && radius > 400) far++; return query(pos, radius, out); };
    for (let t = 0; t < 2; t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); }
    assert.ok(far > 4 && far <= 9, `${navy}: ${far} looks in 2 s`);
  }
});
