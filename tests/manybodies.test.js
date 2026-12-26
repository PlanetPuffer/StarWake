// A boss in several bodies, each with its own hull, seal and hardening (the Swarm design, §9), held through a made-up
// one: the carrier's role turned into three bodies flying as a Prism's three do. The Prism's own, which share one hull
// and join again: prismshatter.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS, markable } from '../src/sim/ai.js';
import { SEAL_TIME } from '../src/sim/staying.js';
import { HYPERSPACE_TIME } from '../src/sim/hyperspace.js';
import { sealed } from '../src/sim/targeting.js';
import { bulk } from '../src/sim/wing.js';
import { bossBar, phaseLabel } from '../src/ui/hud.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, run } from './simkit.js';

ROLE_STATS.carrier.bodies = Object.freeze({ into: 'splinter', at: [[-150, 0, 0], [0, 0, 0], [150, 0, 0]] });
Object.assign(ROLE_STATS.splinter, { hull: 600, knee: 0.038, free: 0.03, marks: Object.freeze([0.5]) });

const ofType = (events, type) => events.filter((e) => e.type === type);

/** The made-up boss 400 ahead, arrived, its bodies held still and their shields down: `{ sim, boss, bodies, step, hit }`. */
function stage() {
  const sim = arena();
  const boss = sim.spawnBoss(new Vector3(0, 0, -400), 'carrier');
  const bodies = boss.split.bodies;
  const still = () => { for (const e of bodies) { e.stun = 1000; e.arrival = 0; e.dmg.shield = 0; e.flight.velocity.set(0, 0, 0); } };
  boss.arrival = 0;
  still();
  const step = (seconds, extra) => run(sim, seconds, () => { still(); return controls(sim, extra); });
  /** `damage` in a blast set off on `ship` alone. */
  const hit = (ship, damage) => {
    sim.ordnance.spawn({ kind: 'flak', pos: ship.flight.position.clone(), vel: new Vector3(0, 0, -1), damage, blast: 0.5, fuse: 0, life: 0.001, owner: 'player' });
    return step(DT * 2);
  };
  return { sim, boss, bodies, step, hit };
}

test('it is its bodies from its arrival: no ship of its own in the fight, its hull theirs summed, and it arrives', () => {
  const sim = arena();
  const boss = sim.spawnBoss(new Vector3(0, 0, -400), 'carrier');
  const { bodies } = boss.split;
  assert.equal(sim.boss, boss);
  assert.equal(markable(boss), false);
  assert.deepEqual(sim.enemies, bodies, 'nothing of the carrier stays: neither its ship nor its turrets');
  assert.deepEqual([boss.parts, boss.sockets], [bodies, []], 'none was ever mounted');
  assert.equal(sim.drainEvents().filter((e) => e.type === 'explode' || e.type === 'hit').length, 0);
  for (const b of bodies) {
    assert.equal(b.dmg.staying.full, b.dmg.hullMax);
    assert.deepEqual(b.dmg.staying.marks, [0.5]);
    assert.equal(b.mount.host, boss);
    assert.equal(markable(b), false, 'still jumping in');
  }
  assert.equal(boss.dmg.hullMax, bodies.reduce((n, b) => n + b.dmg.hullMax, 0));
  assert.equal(boss.dmg.hull, boss.dmg.hullMax);
  const ev = run(sim, HYPERSPACE_TIME + DT, () => controls(sim));
  assert.equal(boss.arrival, 0);
  assert.deepEqual(ofType(ev, 'arrived').map((e) => e.id), [boss.id]);
  assert.ok(bodies.every(markable));
  assert.equal(phaseLabel({ ...sim, phase: 'boss' }), 'BOSS');
  assert.equal(bossBar(sim).fuse, null);
});

test('each body hardens and cools by itself', () => {
  const { bodies: [a, b], step, hit } = stage();
  hit(a, 300);
  assert.equal(a.dmg.staying.hard, true);
  assert.equal(b.dmg.staying.hard, false);
  const { heat } = a.dmg.staying;
  step(8);
  assert.ok(a.dmg.staying.heat < heat / 10, 'it cools');
  assert.equal(a.dmg.staying.hard, false);
});

test("each body seals at its own mark, alone: the bracket says so of it, the others are hurt, and the boss's hull follows", () => {
  const { sim, boss, bodies: [a, b], step, hit } = stage();
  const ev = hit(a, 1e9);
  assert.equal(a.dmg.hull, a.dmg.hullMax / 2);
  assert.deepEqual(ofType(ev, 'bossSeal').map((e) => e.id), [a.id]);
  assert.ok(sealed(a) && !sealed(b));
  assert.equal(boss.dmg.hull, boss.dmg.hullMax - a.dmg.hullMax / 2);
  hit(a, 1e9);
  assert.equal(a.dmg.hull, a.dmg.hullMax / 2, 'sealed');
  hit(b, 50);
  assert.ok(b.dmg.hull < b.dmg.hullMax);
  const aimAt = (e) => ({ aimDir: e.flight.position.clone().sub(sim.player.flight.position).normalize() });
  step(0.5, aimAt(a));
  assert.equal(sim.player.target, a);
  assert.equal(sim.player.why, 'sealed');
  step(0.5, aimAt(b));
  assert.equal(sim.player.target, b);
  assert.notEqual(sim.player.why, 'sealed');
  const out = step(SEAL_TIME);
  assert.deepEqual(ofType(out, 'bossUnseal').map((e) => e.id), [a.id]);
  assert.ok(!sealed(a));
  a.dmg.staying.heat = 0;
  const after = hit(a, 1e9);
  assert.equal(a.alive, false, 'nothing seals its last');
  assert.equal(ofType(after, 'bossSeal').length, 0);
});

test("the bar reads hardened or sealed only when every live body is, and its hull only falls", () => {
  const { sim, bodies, hit, step } = stage();
  let low = 1;
  const read = () => {
    const bar = bossBar(sim);
    assert.ok(bar.hull <= low, `rose to ${bar.hull}`);
    low = bar.hull;
    return bar;
  };
  hit(bodies[0], 1e9);
  assert.equal(read().sealed, 0);
  assert.equal(read().hardened, false);
  hit(bodies[1], 1e9);
  hit(bodies[2], 1e9);
  assert.ok(read().sealed > 0);
  assert.equal(read().hardened, true);
  step(SEAL_TIME);
  for (const b of bodies) {
    b.dmg.staying.heat = 0;
    hit(b, 1e9);
    if (sim.boss) read();
  }
  assert.equal(sim.boss, null);
});

test('killing one leaves the others; the last one falling ends the fight, once', () => {
  const { sim, boss, bodies, hit, step } = stage();
  const kill = (b) => {
    const ev = hit(b, 1e9);
    b.dmg.staying.heat = 0;
    return [...ev, ...step(SEAL_TIME), ...hit(b, 1e9)];
  };
  kill(bodies[1]);
  assert.deepEqual(bodies.map((b) => b.alive), [true, false, true]);
  assert.equal(sim.boss, boss);
  assert.equal(boss.alive, true);
  assert.equal(boss.dmg.hull, bodies[0].dmg.hull + bodies[2].dmg.hull);
  const near = bulk(sim).map((o) => o.pos);
  assert.ok(near.includes(bodies[0].flight.position) && !near.includes(bodies[1].flight.position) && !near.includes(boss.flight.position), 'the wing flies round the live ones');
  kill(bodies[0]);
  const ev = [...kill(bodies[2]), ...step(1)];
  assert.equal(sim.boss, null);
  assert.equal(boss.alive, false);
  assert.equal(ofType(ev, 'explode').filter((e) => e.id === boss.id).length, 1);
  assert.equal(sim.kills, 3, 'the three bodies: a boss that is only its bodies is no kill of its own');
});

test('a squadron goes for a living body, and turns to another as one falls', () => {
  const sim = bossSim({ boss: 'carrier', wing: 4 });
  sim.invincible = true;
  const { bodies } = sim.boss.split;
  const foes = () => sim.wing.map((w) => w.mind.foe).filter(Boolean);
  const hunt = () => {
    for (let i = 0; i < 20 / DT; i++) {
      for (const b of bodies) if (b.alive) b.dmg.hull = b.dmg.hullMax;
      sim.step(DT, controls(sim, { aimDir: sim.boss.flight.position.clone().sub(sim.player.flight.position).normalize(), fire: i % 240 === 0 }));
      sim.drainEvents();
      if (foes().some((f) => bodies.includes(f))) return true;
    }
    return false;
  };
  assert.ok(hunt(), 'they take a body');
  const gone = foes().find((f) => bodies.includes(f));
  sim.wakeWreck(gone);
  assert.ok(hunt(), 'and another');
  assert.ok(foes().every((f) => f.alive && f !== sim.boss));
});

test("the last body's fall is the end, not one more of the boss's phases", () => {
  const { sim, bodies, hit } = stage();
  sim.wakeWreck(bodies[0]);
  sim.wakeWreck(bodies[1]);
  bodies[2].dmg.staying.marks = []; // one blow takes it, past the boss's last mark
  sim.drainEvents();
  const ev = hit(bodies[2], 1e9);
  assert.equal(sim.boss, null);
  assert.equal(ofType(ev, 'bossPhase').length, 0);
});

test('a body with no hull is a sphere the wing flies round and a ship bumps into', () => {
  const was = ROLE_STATS.carrier.bodies;
  Object.assign(ROLE_STATS.dart, { knee: 0.038, free: 0.03, marks: Object.freeze([0.5]) });
  ROLE_STATS.carrier.bodies = Object.freeze({ into: 'dart', at: [[0, 0, 0]] });
  try {
    const { sim, boss, bodies: [body], step } = stage();
    assert.equal(body.hull, null);
    assert.ok(bulk(sim).some((o) => o.pos === body.flight.position && o.radius === body.radius));
    sim.player.flight.position.copy(boss.flight.position);
    sim.player.flight.position.x += 1;
    step(DT);
    assert.ok(sim.player.flight.position.distanceTo(body.flight.position) >= body.radius);
  } finally {
    ROLE_STATS.carrier.bodies = was;
  }
});
