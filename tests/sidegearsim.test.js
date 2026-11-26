// Side gear in the sim (the sides design, §6): the beam carbine, the mass driver, the siege mortar and the refractor
// shield, each in a quiet arena.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { DT, arena, controls, dartAhead, run } from './simkit.js';

const shotsOf = (events) => events.filter((e) => e.type === 'shot' && e.owner === 'player').length;

test('a beam carbine shot strikes at once, within its short reach, and burns harder held on its target', () => {
  const sim = arena({ primary: { id: 'beamcarbine', level: 1 } });
  const dart = dartAhead(sim, 300);
  sim.step(DT, controls(sim, { fire: true }));
  let kinds = [];
  sim.projectiles.forEachActive((b) => kinds.push(b.kind));
  assert.deepEqual(kinds, ['beamlet']);
  run(sim, 0.1, () => controls(sim, { fire: true }));
  assert.ok(dart.dmg.hull < 1000, 'hit within a tenth of a second at 300');
  const st = statsFor('beamcarbine', 1);
  run(sim, st.focusTime, () => controls(sim, { fire: true }));
  assert.equal(sim.player.primary.ramp, 1, 'focused');
  const before = dart.dmg.hull;
  run(sim, 0.5, () => controls(sim, { fire: true }));
  const focusedLoss = before - dart.dmg.hull;
  const fresh = arena({ primary: { id: 'beamcarbine', level: 1 } }), other = dartAhead(fresh, 300);
  run(fresh, 0.5, () => controls(fresh, { fire: true }));
  assert.ok(focusedLoss > 1.4 * (1000 - other.dmg.hull), `focused ${focusedLoss} against fresh ${1000 - other.dmg.hull}`);
  const far = arena({ primary: { id: 'beamcarbine', level: 1 } }), out = dartAhead(far, st.range + 100);
  run(far, 1, () => controls(far, { fire: true }));
  assert.equal(out.dmg.hull, 1000, 'out of reach');
});

test('the mass driver fires faster the longer the trigger is held', () => {
  const sim = arena({ primary: { id: 'massdriver', level: 1 } });
  const st = statsFor('massdriver', 1);
  const opening = shotsOf(run(sim, 0.5, () => controls(sim, { fire: true })));
  run(sim, st.spinUp, () => controls(sim, { fire: true }));
  const spun = shotsOf(run(sim, 0.5, () => controls(sim, { fire: true })));
  assert.ok(spun >= 2 * opening, `${opening} shots opening, ${spun} spun up`);
  let kinds = new Set();
  sim.projectiles.forEachActive((b) => kinds.add(b.kind));
  assert.deepEqual([...kinds], ['driver']);
  run(sim, st.spinDown, () => controls(sim));
  assert.equal(sim.player.primary.ramp, 0, 'wound down');
});

test('the siege mortar flies over a ship in the way and bursts at its target', () => {
  const sim = arena({ secondaries: [{ id: 'siegemortar', level: 1 }, null, null, null] });
  const target = dartAhead(sim, 450), blocker = dartAhead(sim, 200, 0.5);
  const held = [target, blocker].map((e) => e.flight.position.clone());
  const hold = () => [target, blocker].forEach((e, k) => { e.flight.position.copy(held[k]); e.flight.velocity.set(0, 0, 0); }); // at rest where placed
  const events = run(sim, 3, (i) => { hold(); return controls(sim, { secondary: i < 30 && i > 2 }); });
  const bursts = events.filter((e) => e.type === 'burst' && e.kind === 'shell');
  assert.equal(bursts.length, 1);
  assert.ok(bursts[0].pos.distanceTo(target.flight.position) < 20, `burst ${bursts[0].pos.distanceTo(target.flight.position).toFixed(1)} from its target`);
  assert.ok(target.dmg.hull < 1000, 'its target took the blast');
  assert.equal(blocker.dmg.hull, 1000, 'the ship in the way is untouched');
});

test('with no target the mortar bursts at its full range', () => {
  const sim = arena({ secondaries: [{ id: 'siegemortar', level: 1 }, null, null, null] });
  const start = sim.player.flight.position.clone();
  const events = run(sim, 6, (i) => controls(sim, { secondary: i === 3 }));
  const burst = events.find((e) => e.type === 'burst' && e.kind === 'shell');
  const { range } = statsFor('siegemortar', 1);
  assert.ok(burst && Math.abs(burst.pos.distanceTo(start) - range) < 30, `burst ${burst?.pos.distanceTo(start).toFixed(0)} out`);
});

test('a refractor shield turns an enemy bolt back at its shooter as the player\'s energy shot', () => {
  const sim = arena({ shield: { id: 'refractor', level: 1 } });
  sim.invincible = false;
  const shooter = dartAhead(sim, 200);
  const p = sim.player.flight.position;
  const from = shooter.flight.position.clone().lerp(p, 0.8);
  sim.projectiles.spawn({ pos: from, vel: p.clone().sub(from).setLength(300), damage: 10, owner: 'enemy', life: 2, radius: 0.6, source: shooter.id });
  const shield = sim.player.dmg.shield;
  const events = run(sim, 1.5, () => controls(sim));
  assert.ok(sim.player.dmg.shield < shield, 'the shield took the hit');
  assert.equal(sim.player.dmg.hull, sim.player.dmg.hullMax);
  assert.ok(events.some((e) => e.type === 'refract'));
  const { returnShare } = statsFor('refractor', 1);
  assert.ok(shooter.dmg.hull < 1000 && shooter.dmg.hull >= 1000 - 10 * returnShare * 1.5, `its shooter took ${1000 - shooter.dmg.hull}`);
});

test('a standard shield turns nothing back, and a refractor with its shield down takes the bolt on the hull', () => {
  for (const [shield, down] of [['standard', false], ['refractor', true]]) {
    const sim = arena({ shield: { id: shield, level: 1 } });
    sim.invincible = false;
    if (down) { sim.player.dmg.shield = 0; sim.player.dmg.regenTimer = 100; }
    const shooter = dartAhead(sim, 200);
    const p = sim.player.flight.position, from = shooter.flight.position.clone().lerp(p, 0.8);
    sim.projectiles.spawn({ pos: from, vel: p.clone().sub(from).setLength(300), damage: 10, owner: 'enemy', life: 2, radius: 0.6, source: shooter.id });
    const events = run(sim, 1.5, () => controls(sim));
    assert.ok(!events.some((e) => e.type === 'refract'), shield);
    assert.equal(shooter.dmg.hull, 1000, shield);
  }
});

test('the beam carbine does not focus on a target beyond its reach, however long it is held there', () => {
  const sim = arena({ primary: { id: 'beamcarbine', level: 1 } });
  const { range } = statsFor('beamcarbine', 1);
  const far = dartAhead(sim, range * 2);
  run(sim, 2, () => controls(sim, { fire: true }));
  assert.equal(sim.player.target, far, 'it is the target');
  assert.equal(sim.player.primary.ramp, 0);
});

test('a refractor leads its return onto a moving shooter', () => {
  const sim = arena({ shield: { id: 'refractor', level: 1 } });
  sim.invincible = false;
  const shooter = dartAhead(sim, 150);
  const p = sim.player.flight.position, from = shooter.flight.position.clone().lerp(p, 0.8);
  const drift = new Vector3(1, 0, 0).applyQuaternion(sim.player.flight.quaternion).multiplyScalar(60);
  sim.projectiles.spawn({ pos: from, vel: p.clone().sub(from).setLength(300), damage: 10, owner: 'enemy', life: 2, radius: 0.6, source: shooter.id });
  const start = shooter.flight.position.clone();
  let t = 0;
  run(sim, 1.5, () => { t += DT; shooter.flight.position.copy(start).addScaledVector(drift, t); shooter.flight.velocity.copy(drift); shooter.stun = 5; return controls(sim); });
  assert.ok(shooter.dmg.hull < 1000, 'the turned bolt met it where it was going');
});

test('the mortar leads a moving target', () => {
  const sim = arena({ secondaries: [{ id: 'siegemortar', level: 1 }, null, null, null] });
  const target = dartAhead(sim, 400);
  const start = target.flight.position.clone();
  const drift = new Vector3(1, 0, 0).applyQuaternion(sim.player.flight.quaternion).multiplyScalar(40);
  let burst = null, there = null; // the burst, and where its target was then
  for (let i = 0; i < 3 / DT && !burst; i++) {
    target.flight.position.copy(start).addScaledVector(drift, (i + 1) * DT); target.flight.velocity.copy(drift); target.stun = 5;
    sim.step(DT, controls(sim, { secondary: i === 3, aimDir: target.flight.position.clone().sub(sim.player.flight.position).normalize() }));
    burst = sim.drainEvents().find((e) => e.type === 'burst' && e.kind === 'shell') ?? null;
    there = target.flight.position.clone();
  }
  assert.ok(burst, 'it burst');
  assert.ok(burst.pos.distanceTo(there) < 25, `burst ${burst.pos.distanceTo(there).toFixed(1)} from it`);
  assert.ok(burst.pos.distanceTo(start) > 60, 'not where it was when fired');
});
