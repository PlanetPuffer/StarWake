// The jammable gear (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts), on a host that isn't
// the Ironmaw: gears put on a dreadnought's flank, one driving a broadside battery, one an act of its host's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { jammed } from '../src/sim/boss.js';
import { bossParts, mountOn } from '../src/sim/bossparts.js';
import { DT, arena, controls, landed } from './simkit.js';

const GEAR = ROLE_STATS.gear;
const ofType = (events, type) => events.filter((e) => e.type === type);

/** A dreadnought 500 ahead with a gear driving its first battery and one driving its act `act`. */
function host(act = 'slam') {
  const sim = arena();
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -500), 'dreadnought'));
  const battery = boss.parts.find((p) => p.role === 'broadside');
  const gear = (drives, side) => sim.addPart(boss, planShip(createRng(3), 'gear'), { kind: 'gear', pos: [side * 80, 0, 0], normal: [side, 0, 0], drives });
  return { sim, boss, battery, toPart: gear(battery, 1), toAct: gear(act, -1) };
}
const steps = (sim, seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(DT, controls(sim)); return sim.drainEvents(); };

/** A player shot of `damage` straight into `ship`'s face. */
function shoot(sim, ship, damage) {
  sim.projectiles.spawn({ pos: ship.flight.position.clone().addScaledVector(ship.mount.up, 15), vel: ship.mount.up.clone().multiplyScalar(-800), damage, owner: 'player', life: 1, radius: 0.6 });
  return steps(sim, 0.1);
}

test('a hit that would break a gear jams the part it drives for its jam instead; its hull refills', () => {
  const { sim, battery, toPart } = host();
  const events = shoot(sim, toPart, 1e6);
  assert.equal(toPart.alive, true, 'it never breaks');
  assert.equal(toPart.dmg.hull, toPart.dmg.hullMax, 'its hull refilled');
  assert.equal(ofType(events, 'gearJam').length, 1);
  assert.ok(battery.stun > GEAR.jam - 0.2, `the battery is stunned ${battery.stun}`);
  assert.ok(toPart.jam > GEAR.jam - 0.2);
});

test('a jammed gear takes no damage until its jam ends; then it can be jammed again', () => {
  const { sim, toPart } = host();
  shoot(sim, toPart, 1e6);
  shoot(sim, toPart, 30);
  assert.equal(toPart.dmg.hull, toPart.dmg.hullMax, 'no damage while jammed');
  steps(sim, GEAR.jam);
  assert.equal(toPart.jam, 0);
  shoot(sim, toPart, 30);
  assert.ok(toPart.dmg.hull < toPart.dmg.hullMax, 'hurt again once its jam is over');
});

test('a gear that drives an act of its host\'s holds that act while it is jammed', () => {
  const { sim, boss, toAct } = host();
  assert.equal(jammed(boss, 'slam'), false);
  shoot(sim, toAct, 1e6);
  assert.equal(jammed(boss, 'slam'), true);
  assert.equal(jammed(boss, 'rail'), false, 'only the act it drives');
  steps(sim, GEAR.jam);
  assert.equal(jammed(boss, 'slam'), false);
});

test('a gear pays nothing: it never goes down', () => {
  const { sim, toPart } = host();
  const score = sim.score;
  for (let k = 0; k < 3; k++) {
    shoot(sim, toPart, 1e6);
    steps(sim, GEAR.jam);
  }
  assert.equal(sim.score, score);
});

test('a plan\'s mount names the part it drives by its index, as `on` does', () => {
  const ships = ['a', 'b', 'c'].map((id) => ({ id }));
  assert.equal(mountOn({ kind: 'gear', drives: 1 }, ships).drives, ships[1]);
  assert.equal(mountOn({ kind: 'gear', drives: 'slam' }, ships).drives, 'slam');
  assert.ok(bossParts(planShip(createRng(1), 'dreadnought'), 1).every((p) => mountOn(p.mount, []).drives === null), 'none, on a mount that drives nothing');
});
