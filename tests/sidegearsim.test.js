// Side gear in the sim (the sides design, §6): the beam carbine, the mass driver, the siege mortar and the refractor
// shield, each in a quiet arena.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { DT, arena, controls, dartAhead, landed, run } from './simkit.js';

const shotsOf = (events) => events.filter((e) => e.type === 'shot' && e.owner === 'player').length;

test('a beam carbine tick strikes at once within its reach, from the middle of the guns, and hits harder once warm', () => {
  const sim = arena({ primary: { id: 'beamcarbine', level: 1 } });
  const dart = dartAhead(sim, 300);
  const muzzles = [];
  for (let i = 0; i < 30; i++) {
    sim.step(DT, controls(sim, { fire: true }));
    for (const e of sim.drainEvents()) if (e.type === 'shot' && e.owner === 'player') muzzles.push(e.pos.clone().sub(sim.player.flight.position));
    if (i === 0) {
      const kinds = [];
      sim.projectiles.forEachActive((b) => kinds.push(b.kind));
      assert.deepEqual(kinds, ['beamlet']);
    }
  }
  assert.ok(dart.dmg.hull < 1000, 'hit at once at 300');
  assert.ok(muzzles.length >= 3 && muzzles.every((m) => Math.abs(m.x) < 1e-6), `one muzzle on the centre line: ${muzzles.map((m) => m.x.toFixed(2))}`);
  const st = statsFor('beamcarbine', 1);
  run(sim, st.warmUp, () => controls(sim, { fire: true }));
  assert.equal(sim.player.primary.ramp, 1, 'warm');
  const before = dart.dmg.hull;
  run(sim, 1, () => controls(sim, { fire: true }));
  const warmLoss = before - dart.dmg.hull;
  const fresh = arena({ primary: { id: 'beamcarbine', level: 1 } }), other = dartAhead(fresh, 300);
  run(fresh, 0.2, () => controls(fresh, { fire: true }));
  assert.ok(warmLoss / 1 > 1.2 * (1000 - other.dmg.hull) / 0.2, `warm ${warmLoss} a second against cold ${(1000 - other.dmg.hull) / 0.2}`);
  const far = arena({ primary: { id: 'beamcarbine', level: 1 } }), out = dartAhead(far, st.range + 100);
  run(far, 1, () => controls(far, { fire: true }));
  assert.equal(out.dmg.hull, 1000, 'out of reach');
});

test('the beam carbine stays warm sweeping from one ship to another and over empty sky, and two runs of one seed are the same', () => {
  const play = () => {
    const sim = arena({ primary: { id: 'beamcarbine', level: 1 } });
    const a = dartAhead(sim, 250), b = dartAhead(sim, 250, 1);
    const log = [];
    for (let i = 0; i < 120; i++) {
      const at = i < 60 ? a : i < 90 ? b : null;
      sim.step(DT, controls(sim, { fire: true, ...(at ? { aimDir: at.flight.position.clone().sub(sim.player.flight.position).normalize() } : {}) }));
      for (const e of sim.drainEvents()) log.push(`${e.type} ${e.pos?.toArray() ?? ''}`);
      if (i >= 40) assert.equal(sim.player.primary.ramp, 1, `step ${i}`);
    }
    return { log, hull: [a.dmg.hull, b.dmg.hull] };
  };
  assert.deepEqual(play(), play());
});

test("each beam carbine tick's end is recorded for the view, and a mirror plate's turned tick is marked so", () => {
  const sim = arena({ primary: { id: 'beamcarbine', level: 1 } });
  const dart = dartAhead(sim, 200);
  run(sim, 0.3, () => controls(sim, { fire: true }));
  const { ring, count } = sim.projectiles.strikes;
  assert.ok(count > 0);
  const k = ring[(count - 1) % ring.length];
  assert.equal(k.kind, 'beamlet');
  assert.ok(k.hit && k.to.distanceTo(dart.flight.position) < 12 && !k.turned, `ends on the ship: ${k.to.distanceTo(dart.flight.position).toFixed(1)}`);

  const plated = arena({ primary: { id: 'beamcarbine', level: 1 } });
  const at = plated.player.flight.position.clone().add(new Vector3(0, 0, -100));
  const face = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, 0, 1));
  const plate = landed(plated.spawnEnemy('reflector', at.clone(), face));
  run(plated, 0.5, () => {
    plate.flight.position.copy(at);
    plate.flight.quaternion.copy(face);
    return controls(plated, { fire: true });
  });
  const { strikes } = plated.projectiles;
  assert.ok(strikes.ring.slice(0, strikes.count).some((s) => s.kind === 'beamlet' && s.turned), 'a tick the plate turned back');
});

test('a beam carbine hurts to the end of the range its card gives', () => {
  for (const level of [1, 5]) {
    const sim = arena({ primary: { id: 'beamcarbine', level } });
    const dart = dartAhead(sim, statsFor('beamcarbine', level).range - 5);
    run(sim, 1, () => controls(sim, { fire: true }));
    assert.ok(dart.dmg.hull < 1000, `level ${level}`);
  }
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
