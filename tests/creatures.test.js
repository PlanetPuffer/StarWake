import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { DT, arena, controls } from './simkit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);

/** Step `seconds` with `ctl(sim)` as the controls (holding the heading by default); returns every event. */
function run(sim, seconds, ctl = (s) => controls(s), each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each();
    sim.step(DT, ctl(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A quiet arena with a mortal player (a deep hull and shield, no regen) and nothing else flying. */
function quiet(seed = 5) {
  const sim = arena({}, {}, seed);
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1000;
  d.shield = d.shieldMax = 100;
  d.regenTimer = Infinity;
  return sim;
}

/** A point `dist` ahead of the player. */
const ahead = (sim, dist) => forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(dist).add(sim.player.flight.position);

// ---------- the leech ----------

/** A leech spawned just ahead of the player, run until it latches; returns it and the latch events. */
function latched(sim) {
  const leech = sim.spawnEnemy('leech', ahead(sim, 12));
  const ev = run(sim, 2, (s) => controls(s), () => {});
  return { leech, ev };
}

test('a leech that reaches you latches onto your back and rides with you', () => {
  const sim = quiet();
  const { leech, ev } = latched(sim);
  assert.equal(ofType(ev, 'leechLatch').length, 1);
  assert.equal(leech.ai.mode, 'latched');
  const p = sim.player.flight;
  const local = leech.flight.position.clone().sub(p.position).applyQuaternion(p.quaternion.clone().invert());
  assert.ok(local.y > 0 && local.z > 0, `on the upper rear hull: ${local.toArray().map((v) => v.toFixed(2))}`);
  run(sim, 1, (s) => controls(s, { throttle: 1 }));
  const after = leech.flight.position.clone().sub(p.position).applyQuaternion(p.quaternion.clone().invert());
  assert.ok(after.distanceTo(local) < 1e-6, 'it stays on its spot as you fly');
});

test('a latched leech drains 10 shield a second, then 3 hull a second once the shield is gone', () => {
  const sim = quiet();
  latched(sim);
  const d = sim.player.dmg;
  d.shield = 100;
  run(sim, 1);
  assert.ok(Math.abs(100 - d.shield - 10) < 0.2, `drained ${100 - d.shield}`);
  d.shield = 0;
  const hull = d.hull;
  run(sim, 1);
  assert.ok(Math.abs(hull - d.hull - 3) < 0.1, `took ${hull - d.hull} hull`);
});

test('half a second of boost throws a leech off; it cannot latch again for 4 s', () => {
  const sim = quiet();
  const { leech } = latched(sim);
  let ev = run(sim, 0.3, (s) => controls(s, { boost: true }));
  assert.equal(leech.ai.mode, 'latched', 'not yet');
  ev = run(sim, 0.3, (s) => controls(s, { boost: true }));
  assert.equal(ofType(ev, 'leechShed').length, 1);
  assert.notEqual(leech.ai.mode, 'latched');
  assert.ok(leech.stun > 1, 'it tumbles away stunned');
  assert.ok(leech.flight.position.distanceTo(sim.player.flight.position) > sim.player.radius, 'flung clear');
  // Hold it against the player: it may not latch until its 4 s are up.
  const stick = () => { leech.flight.position.copy(sim.player.flight.position).add(new Vector3(0, sim.player.radius, 0)); };
  ev = run(sim, 3.2, (s) => controls(s), stick);
  assert.equal(ofType(ev, 'leechLatch').length, 0, 'too soon');
  ev = run(sim, 1.2, (s) => controls(s), stick);
  assert.equal(ofType(ev, 'leechLatch').length, 1, 'latched again after 4 s');
});

test('an EMP throws a latched leech off', () => {
  const sim = arena({ secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }] });
  const { leech } = latched(sim);
  const ev = run(sim, DT, (s) => controls(s, { secondary: true }));
  assert.equal(ofType(ev, 'leechShed').length, 1);
  assert.notEqual(leech.ai.mode, 'latched');
});

test('at most three leeches latch at once', () => {
  const sim = quiet();
  const leeches = [0, 1, 2, 3].map((i) => sim.spawnEnemy('leech', ahead(sim, 10 + i)));
  run(sim, 2, (s) => controls(s), () => {
    for (const l of leeches) if (l.ai.mode !== 'latched') l.flight.position.copy(sim.player.flight.position).add(new Vector3(0, 1, 0));
  });
  assert.equal(leeches.filter((l) => l.ai.mode === 'latched').length, 3);
});

// ---------- the spore jelly ----------

test('a jelly pulses a shock ring every 4 s; the ring hits you once as it passes, and rocks do not stop it', () => {
  const sim = quiet();
  const jelly = sim.spawnEnemy('jelly', ahead(sim, 60));
  const rock = sim.asteroids[0];
  rock.pos.copy(ahead(sim, 30));
  rock.radius = 8;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const home = sim.player.flight.position.clone();
  const hold = () => {
    sim.player.flight.position.copy(home);
    sim.player.flight.velocity.set(0, 0, 0);
    jelly.flight.position.copy(ahead(sim, 60));
    jelly.flight.velocity.set(0, 0, 0);
  };
  const ev = run(sim, 8.5, (s) => controls(s), hold);
  const rings = ofType(ev, 'shockRing');
  assert.equal(rings.length, 2, 'two pulses in 8.5 s');
  assert.equal(rings[0].max, 110);
  assert.equal(ofType(ev, 'playerHit').length, 2, 'each ring hits once');
  assert.ok(Math.abs(1100 - sim.player.dmg.shield - sim.player.dmg.hull - 24) < 1e-6, 'two hits of 12');
});

test('a jelly that dies bursts into three spores of its wave; a spore pops on you for 8', () => {
  const sim = quiet();
  const jelly = sim.spawnEnemy('jelly', ahead(sim, 80));
  jelly.wave = 1;
  jelly.dmg.hull = 1;
  sim.projectiles.spawn({ pos: jelly.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -500, 0), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.2);
  assert.equal(jelly.alive, false);
  const spores = sim.enemies.filter((e) => e.role === 'spore');
  assert.equal(spores.length, 3);
  for (const s of spores) assert.equal(s.wave, 1);
  const before = sim.player.dmg.shield;
  spores[0].flight.position.copy(sim.player.flight.position);
  run(sim, DT);
  assert.equal(spores[0].alive, false);
  assert.equal(before - sim.player.dmg.shield, 8);
});

test('a spore withers after 12 s, unscored', () => {
  const sim = quiet();
  const spore = sim.spawnEnemy('spore', ahead(sim, 900));
  run(sim, 11.8, (s) => controls(s), () => spore.flight.position.copy(ahead(sim, 900)));
  assert.equal(spore.alive, true);
  run(sim, 0.4, (s) => controls(s), () => spore.flight.position.copy(ahead(sim, 900)));
  assert.equal(spore.alive, false);
  assert.equal(sim.score, 0);
});

test('spores burst out even when the field is full', () => {
  const sim = quiet();
  const jelly = sim.spawnEnemy('jelly', ahead(sim, 80));
  while (sim.spawnEnemy('dart', ahead(sim, 700))); // fill the field
  jelly.dmg.hull = 1;
  sim.projectiles.spawn({ pos: jelly.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -500, 0), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.2);
  assert.equal(sim.enemies.filter((e) => e.role === 'spore').length, 3);
});

// ---------- the mimic rock ----------

test('a dormant mimic sits still and hidden: never the target, even dead ahead', () => {
  const sim = quiet();
  const mimic = sim.spawnEnemy('mimic', ahead(sim, 300));
  assert.equal(mimic.hidden, true);
  const at = mimic.flight.position.clone();
  run(sim, 2, (s) => controls(s, { throttle: -1 }));
  assert.equal(sim.player.target, null);
  assert.ok(mimic.flight.position.distanceTo(at) < 1e-6, 'it does not move');
});

test('a mimic wakes when you come within 130, when it is hit, or after 30 s', () => {
  {
    const sim = quiet();
    const mimic = sim.spawnEnemy('mimic', ahead(sim, 300));
    const ev = run(sim, 1, (s) => controls(s), () => mimic.flight.position.copy(ahead(sim, 125)));
    assert.equal(ofType(ev, 'mimicWake').length, 1);
    assert.equal(mimic.hidden, false);
  }
  {
    const sim = quiet();
    const mimic = sim.spawnEnemy('mimic', ahead(sim, 300));
    sim.projectiles.spawn({ pos: mimic.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -500, 0), damage: 5, owner: 'player', life: 1, radius: 0.6 });
    const ev = run(sim, 0.2, (s) => controls(s, { throttle: -1 }));
    assert.equal(ofType(ev, 'mimicWake').length, 1, 'a hit wakes it');
  }
  {
    const sim = quiet();
    const mimic = sim.spawnEnemy('mimic', ahead(sim, 600));
    let ev = run(sim, 29.5, (s) => controls(s), () => mimic.flight.position.copy(ahead(sim, 600)));
    assert.equal(ofType(ev, 'mimicWake').length, 0);
    ev = run(sim, 0.6, (s) => controls(s), () => mimic.flight.position.copy(ahead(sim, 600)));
    assert.equal(ofType(ev, 'mimicWake').length, 1, 'it never stalls a wave');
  }
});

test('an awake mimic lunges and bites for 16', () => {
  const sim = quiet();
  const mimic = sim.spawnEnemy('mimic', ahead(sim, 100));
  const home = sim.player.flight.position.clone();
  const ev = run(sim, 12, (s) => controls(s), () => { sim.player.flight.position.copy(home); sim.player.flight.velocity.set(0, 0, 0); });
  assert.equal(ofType(ev, 'mimicWake').length, 1);
  const hits = ofType(ev, 'playerHit').length;
  assert.ok(hits >= 1, 'it bit');
  assert.equal(1100 - sim.player.dmg.shield - sim.player.dmg.hull, 16 * hits);
});

test('a mimic sent in with no spot of its own lurks ahead of you: 250 to 400 out, within 40° of your heading', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const sim = quiet(seed);
    const [mimic] = sim.spawnGroup('mimic');
    const p = sim.player.flight;
    const to = mimic.flight.position.clone().sub(p.position);
    assert.ok(to.length() >= 250 - 1e-6 && to.length() <= 400 + 1e-6, `seed ${seed}: ${to.length().toFixed(0)} out`);
    assert.ok(to.angleTo(forwardOf(p.quaternion, new Vector3())) <= (40 * Math.PI) / 180 + 1e-6, `seed ${seed}: off the heading`);
  }
});

// ---------- found in review ----------

test('a jelly out of reach keeps its pulse waiting, not overdue: its timer never runs below zero', () => {
  const sim = quiet();
  const jelly = sim.spawnEnemy('jelly', ahead(sim, 900));
  run(sim, 20, (s) => controls(s), () => jelly.flight.position.copy(ahead(sim, 900)));
  assert.ok(jelly.ai.timer >= 0, `timer ${jelly.ai.timer.toFixed(2)}`);
});

test('a jelly killed by a blast still bursts: its spores come out after the blast, not into it', () => {
  const sim = arena({ secondarySlots: 1, secondaries: [{ id: 'flak', level: 1 }] });
  const jelly = sim.spawnEnemy('jelly', ahead(sim, 60));
  jelly.dmg.hull = 1;
  const ev = run(sim, 1.5, (s) => controls(s, { secondary: true }), () => jelly.alive && jelly.flight.position.copy(ahead(sim, 60)));
  assert.equal(jelly.alive, false, 'the flak killed it');
  assert.equal(ofType(ev, 'kill').filter((k) => k.role === 'spore').length, 0, 'no spore died in the blast that freed it');
  assert.equal(sim.enemies.filter((e) => e.role === 'spore' && e.alive).length, 3);
});

test('the debug kill and wave skip take a jelly\'s spores too', () => {
  const sim = quiet();
  sim.spawnEnemy('jelly', ahead(sim, 80));
  sim.killAllEnemies();
  assert.equal(sim.enemies.filter((e) => e.alive).length, 0);
});

test('a shock ring that breaks a nova shield still shoves you straight away from the jelly', () => {
  const sim = arena({ shield: { id: 'nova', level: 1 } });
  sim.invincible = false;
  const jelly = sim.spawnEnemy('jelly', ahead(sim, 60));
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(20, 0, 0))); // held in the nova's reach
  const home = sim.player.flight.position.clone();
  const jellyAt = ahead(sim, 60);
  let shove = null;
  for (let i = 0; i < Math.round(6 / DT) && !shove; i++) {
    sim.player.flight.position.copy(home);
    sim.player.flight.velocity.set(0, 0, 0);
    jelly.flight.position.copy(jellyAt);
    jelly.flight.velocity.set(0, 0, 0);
    dart.flight.position.copy(home).add(new Vector3(20, 0, 0));
    dart.dmg.hull = dart.dmg.hullMax = 1e6;
    sim.player.dmg.shield = 1;
    sim.player.novaArmed = true;
    sim.step(DT, controls(sim));
    if (ofType(sim.drainEvents(), 'playerHit').length) shove = sim.player.flight.velocity.clone();
  }
  assert.ok(shove, 'the ring hit');
  const away = home.clone().sub(jellyAt).normalize();
  assert.ok(shove.normalize().dot(away) > 0.95, `shoved along ${shove.toArray().map((v) => v.toFixed(2))}`);
});

test('a shield drone does not escort a dormant mimic', () => {
  const sim = quiet();
  const mimic = sim.spawnEnemy('mimic', ahead(sim, 300));
  const drone = sim.spawnEnemy('shielder', ahead(sim, -300));
  run(sim, 8, (s) => controls(s, { throttle: -1 }), () => mimic.flight.position.copy(ahead(sim, 300)));
  assert.equal(mimic.hidden, true);
  assert.ok(drone.flight.position.distanceTo(mimic.flight.position) > 120, `the drone sits ${drone.flight.position.distanceTo(mimic.flight.position).toFixed(0)} from it`);
});

test('an EMP that reaches a dormant mimic wakes it', () => {
  const sim = arena({ secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }] });
  const mimic = sim.spawnEnemy('mimic', ahead(sim, 140));
  const ev = run(sim, DT, (s) => controls(s, { secondary: true }));
  assert.equal(ofType(ev, 'mimicWake').length, 1);
});
