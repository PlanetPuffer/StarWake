// What the parts of the navies' destroyers pay (docs/superpowers/specs/2026-12-31-destroyers-design.md section 2): a dish 60, a rack 30, a plate 20, once each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { DT, arena, controls, openSpace } from './simkit.js';

/** One held still; `shoot` hits it at `at` in its frame from `out` with `share` of its hull, and gives the points that paid and the parts that came off. */
function target(navy) {
  const sim = openSpace(arena()), home = new Vector3(0, 0, -700).add(sim.player.flight.position);
  const ship = sim.spawnEnemy(`destroyer${navy}`, home.clone(), new Quaternion(), { side: navy });
  return { sim, ship, shoot(at, out, share, owner = 'player') {
    const way = new Vector3(...out), was = sim.score, off = [], source = owner === 'player' ? sim.player.id : 9999;
    ship.dmg.shield = 0;
    sim.projectiles.spawn({ pos: new Vector3(...at).add(home).addScaledVector(way, 60), vel: way.multiplyScalar(-900), damage: ship.dmg.hullMax * share, owner, life: 0.2, radius: 0.6, source });
    for (let t = 0; t < 0.2; t += DT) {
      ship.flight.position.copy(home); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) if (e.type === 'pieceOff') off.push([e.does, e.points]);
    }
    if (ship.alive) ship.dmg.hull = ship.dmg.hullMax;
    return { paid: sim.score - was, off };
  } };
}
const DISH = [[0, 13, -7], [0, 1, 0]], RACK = [[32, -0.5, 11.75], [1, 0, 0]], PLATE = [[20, 2, 15.25], [1, 0, 0]], ENGINE = [[12.5, 0, 53], [1, 0, 0]];

test("the Compact's dish pays 60 and a rack 30, once each", () => {
  const s = target('compact');
  assert.deepEqual(s.shoot(...DISH, 0.5), { paid: 60, off: [['dish', 60]] });
  assert.deepEqual(s.shoot(...RACK, 0.5), { paid: 30, off: [['rack', 30]] });
  for (const at of [DISH, RACK]) assert.deepEqual(s.shoot(...at, 0.5), { paid: 0, off: [] });
  assert.equal(s.sim.killScore, 90, 'as a kill pays');
});
test("the Hegemony's plates pay 20 each, once; its engines nothing", () => {
  const s = target('hegemony');
  assert.deepEqual(s.shoot(...PLATE, 0.1), { paid: 20, off: [['plate', 20]] });
  assert.deepEqual(s.shoot(...PLATE, 0.1), { paid: 0, off: [] });
  assert.deepEqual(s.shoot(...ENGINE, 0.5), { paid: 0, off: [['engine', 0]] });
});
test("one shot off by your wing pays the wing's share, a quarter", () => {
  assert.equal(target('compact').shoot(...DISH, 0.5, 'wing').paid, 15);
  assert.equal(target('hegemony').shoot(...PLATE, 0.1, 'wing').paid, 5);
});
test('nothing is paid for a part lost with the ship, nor for one of your own side', () => {
  for (const [navy, at] of [['compact', DISH], ['hegemony', PLATE]]) {
    const s = target(navy);
    s.ship.dmg.hull *= 0.1; // (a plate standing takes most of any one blow)
    assert.equal(s.shoot(...at, 9).paid, 380, navy);
    assert.ok(!s.ship.alive);
  }
  const s = target('compact');
  s.ship.friendly = true;
  assert.equal(s.shoot(...DISH, 0.5).paid, 0);
});
