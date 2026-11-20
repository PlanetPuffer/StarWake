// The raider roster in the sim: enemy ordnance that hunts the player, and the five raiders (sniper, minelayer,
// missile frigate, shield drone, gunboat).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';

const DT = 1 / 60;
const loadout = (...ids) => mergeLoadout({ secondarySlots: ids.length, secondaries: [0, 1, 2].map((i) => (ids[i] ? { id: ids[i], level: 1 } : null)) });

/** A quiet sim with rocks moved far away; the player can be hurt (and has a deep hull, so it survives the test). */
function arena(ids = [], seed = 5) {
  const sim = createSim({ seed, loadout: loadout(...ids) });
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1000;
  sim.player.dmg.shield = sim.player.dmg.shieldMax = 0;
  return sim;
}

function controls(sim, extra = {}) {
  const p = sim.player.flight;
  return { aimDir: forwardOf(p.quaternion, new Vector3()), aimUp: upOf(p.quaternion, new Vector3()), throttle: 0, boost: false, fire: false, secondary: false, select: null, ...extra };
}

function run(sim, seconds, make = () => controls(sim), each) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each?.(i);
    sim.step(DT, make(i));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A point `ahead` units in front of the player and `side` to its right. */
function ahead(sim, d, side = 0) {
  const p = sim.player.flight;
  return forwardOf(p.quaternion, new Vector3()).multiplyScalar(d).add(p.position).addScaledVector(rightOf(p.quaternion, new Vector3()), side);
}

const hurt = (sim) => sim.player.dmg.hullMax - sim.player.dmg.hull;

/** An armed enemy mine at `pos`. */
const enemyMine = (sim, pos) => sim.ordnance.spawn({ kind: 'mine', pos, vel: new Vector3(), damage: 22, blast: 18, fuse: 12, arm: 0, life: 25, owner: 'enemy' });

test('an enemy missile homes on the player and hits it', () => {
  const sim = arena();
  const from = ahead(sim, 150, 60);
  const wide = ahead(sim, 0, 40).sub(from).normalize(); // aimed 40 units wide of the player: it has to home to hit
  const m = sim.ordnance.spawn({ kind: 'missile', pos: from, vel: wide.multiplyScalar(95), damage: 18, life: 6, turnRate: 1.2, speed: 95, target: sim.player, targetId: sim.player.id, owner: 'enemy' });
  assert.ok(m);
  const ev = run(sim, 4);
  assert.ok(ev.some((e) => e.type === 'ordnanceHit' && e.targetId === sim.player.id), 'it hit the player');
  assert.ok(hurt(sim) > 0);
});

test('an enemy mine blows for the player, not for an enemy beside it', () => {
  const sim = arena();
  const dart = sim.spawnEnemy('dart', ahead(sim, 300));
  dart.stun = 100;
  const mine = enemyMine(sim, dart.flight.position.clone().add(new Vector3(0, 6, 0)));
  let ev = run(sim, 0.5, undefined, () => dart.flight.velocity.set(0, 0, 0));
  assert.ok(mine.active, 'an enemy beside it sets nothing off');
  assert.ok(!ev.some((e) => e.type === 'burst'));
  mine.pos.copy(sim.player.flight.position).add(new Vector3(0, 8, 0));
  ev = run(sim, 0.1);
  assert.ok(ev.some((e) => e.type === 'burst' && e.kind === 'mine'));
  assert.ok(hurt(sim) > 0, 'the player is caught in the blast');
  assert.equal(dart.dmg.hull, dart.dmg.hullMax, 'the dart far away is not');
});

test('a player blast still hurts only enemies', () => {
  const sim = arena(['mines']);
  run(sim, DT, () => controls(sim, { secondary: true }));
  let mine = null;
  sim.ordnance.forEachActive((o) => { mine = o; });
  run(sim, 1.1, undefined, () => { sim.player.flight.position.copy(mine.pos).add(new Vector3(0, 6, 0)); sim.player.flight.velocity.set(0, 0, 0); });
  const dart = sim.spawnEnemy('dart', mine.pos.clone().add(new Vector3(0, 0, 8)));
  dart.stun = 10;
  const ev = run(sim, 0.1);
  assert.ok(ev.some((e) => e.type === 'burst'));
  assert.equal(hurt(sim), 0);
});

test('a player bolt shoots down an enemy missile', () => {
  const sim = arena();
  const p = sim.player.flight;
  const m = sim.ordnance.spawn({ kind: 'missile', pos: ahead(sim, 60), vel: forwardOf(p.quaternion, new Vector3()).multiplyScalar(1), damage: 18, life: 6, turnRate: 0, speed: 1, target: null, targetId: -1, owner: 'enemy' });
  const ev = run(sim, 0.5, () => controls(sim, { fire: true }));
  assert.equal(m.active, false);
  assert.ok(ev.some((e) => e.type === 'ordnanceHit' && e.targetId === null));
  assert.equal(hurt(sim), 0);
});

test('a player bolt sets off an enemy mine', () => {
  const sim = arena();
  const mine = enemyMine(sim, ahead(sim, 80));
  mine.arm = 5; // not armed: only the bolt can set it off
  const ev = run(sim, 0.6, () => controls(sim, { fire: true }));
  assert.equal(mine.active, false);
  assert.ok(ev.some((e) => e.type === 'burst' && e.kind === 'mine'));
});

test('the player\'s mine limit counts only the player\'s mines', () => {
  const sim = arena(['mines']);
  for (let i = 0; i < 6; i++) enemyMine(sim, ahead(sim, 500, i * 40));
  const s = sim.player.secondaries[0];
  for (let i = 0; i < 3; i++) {
    s.charges = s.stats.charges;
    run(sim, DT, () => controls(sim, { secondary: true }));
    run(sim, DT);
  }
  let enemy = 0, mine = 0;
  sim.ordnance.forEachActive((o) => { if (o.owner === 'enemy') enemy++; else mine++; });
  assert.equal(enemy, 6, 'no enemy mine was culled for the player\'s');
  assert.equal(mine, 3);
});

test('EMP clears enemy missiles and mines inside its radius', () => {
  const sim = arena(['emp']); // radius 150
  enemyMine(sim, ahead(sim, 100));
  enemyMine(sim, ahead(sim, 400));
  sim.ordnance.spawn({ kind: 'missile', pos: ahead(sim, 120, 30), vel: new Vector3(0, 1, 0), damage: 18, life: 6, turnRate: 0, speed: 1, target: null, targetId: -1, owner: 'enemy' });
  run(sim, DT, () => controls(sim, { secondary: true }));
  assert.equal(sim.ordnance.activeCount, 1, 'only the far mine is left');
});
