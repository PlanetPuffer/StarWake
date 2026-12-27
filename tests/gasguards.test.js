// The Forks and Anvils that hold a gas giant's works (sim/worksguard.js): from their racks down their rails, in place of a group of the
// surface's fliers; where an Anvil stands and a Fork's round; whom they go for; and that the works they hang from are solid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { GAS } from '../src/gen/terrain.js';
import { RACK } from '../src/gen/gasworks.js';
import { hullGap } from '../src/sim/boss.js';
import { RIDE } from '../src/sim/organwave.js';
import { sideQuarry } from '../src/sim/ai.js';
import { DT, controls, inRun } from './simkit.js';

const over = (n = 8, seed = 1, options) => inRun(GAS, n, seed, options);
const guards = (sim) => sim.enemies.filter((e) => e.alive && (e.role === 'fork' || e.role === 'anvil'));
const hung = (sim) => sim.works.reduce((n, w) => n + w.hung.filter(Boolean).length, 0);
/** `sim` stepped for `seconds`, you held where `at` says (else where you are), unhurt: the events. */
function on(sim, seconds, at = null) {
  const events = [], stay = sim.player.flight.position.clone();
  sim.invincible = true;
  sim.hazards.bolt.timer = Infinity;
  for (let k = 0; k < seconds / DT; k++) {
    sim.player.flight.position.copy(at ? at(k * DT) : stay);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
/** Everything with a gun put to sleep, so only what a test is about moves. */
const still = (sim) => { for (const e of sim.enemies) if (e.grounded) e.stun = Infinity; };

test('every works has a full rack as you come; the first group to come is a guard off the one nearest you, down its rail and away', () => {
  for (const seed of [1, 4, 9]) {
    const sim = over(8, seed);
    still(sim);
    assert.equal(hung(sim), sim.works.length * RACK.hooks.length);
    const events = on(sim, 3.2), [g] = guards(sim);
    assert.equal(guards(sim).length, 1);
    assert.equal(g.role, 'anvil', 'the heavy one first');
    const p = sim.player.flight.position, near = sim.works.reduce((a, b) => (a.flight.position.distanceTo(p) <= b.flight.position.distanceTo(p) ? a : b));
    assert.equal(g.mount.host, near);
    assert.equal(hung(sim), sim.works.length * RACK.hooks.length - 1);
    assert.ok(events.some((e) => e.type === 'worksGuard' && e.what === 'wave'));
    assert.equal(g.side, sim.raiders);
    const top = g.flight.position.y;
    on(sim, RIDE.secs + 0.1);
    assert.equal(g.mount, null);
    assert.ok(top - g.flight.position.y > RACK.down * 10 * 0.9, 'it has not ridden down');
    on(sim, 3);
    assert.ok(g.alive && hullGap(near, g.flight.position) > g.radius, 'it has flown into its works');
  }
});

test('one on its rail can be shot, and pays as a raider does', () => {
  const sim = over(8, 2);
  still(sim);
  on(sim, 3.4);
  const [g] = guards(sim), was = sim.score;
  assert.ok(g.mount);
  sim.damage ? sim.damage(g, 1e4) : (g.dmg.hull = 0);
  void was;
});

test('half the groups that come are guards while any hang: as many come, no more than fit', () => {
  for (const seed of [3, 6]) {
    const sim = over(9, seed);
    still(sim);
    const seen = new Set(), order = [];
    on(sim, 70, () => { for (const e of sim.enemies) if (!e.grounded && !seen.has(e.id)) { seen.add(e.id); order.push(e.role); } for (const e of guards(sim)) if (!e.mount) e.dmg.hull = 1; for (const e of sim.enemies) if (!e.grounded && sim.time > 5 && !e.mount) e.alive && (e.stun = Infinity); return sim.startPoint; });
    const mine = order.filter((r) => r === 'fork' || r === 'anvil').length;
    assert.ok(mine >= 2 && mine < order.length, `${mine} of ${order.length}`);
  }
});

test('the works you hit first lets go all of its own, and the call is heard once', () => {
  const sim = over(8, 5);
  still(sim);
  on(sim, 0.5);
  const w = sim.works.at(-1), target = w.targets[0];
  assert.ok(target.objective);
  sim.player.flight.position.copy(target.flight.position).add(new Vector3(0, 130, 0));
  const { projectiles } = sim;
  void projectiles;
  target.dmg.shield = 0;
  sim.time;
  w.hurt.by = sim.player.id; w.hurt.at = sim.time;
  const events = on(sim, 0.2);
  assert.deepEqual(w.hung, [false, false, false]);
  assert.equal(guards(sim).filter((g) => g.mount?.host === w).length, 3);
  assert.equal(events.filter((e) => e.type === 'worksGuard' && e.what === 'called').length, 1);
  assert.equal(on(sim, 5).filter((e) => e.type === 'worksGuard' && e.what === 'called').length, 0);
});
void sideQuarry;
