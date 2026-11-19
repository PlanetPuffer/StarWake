import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3, Matrix4 } from 'three';
import { createSim, spreadDirection, EVENT_TYPES, BOUNDARY_RADIUS, MAX_ENEMIES } from '../src/sim/world.js';
import { createRng } from '../src/core/rng.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { leadTarget, steerToward } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';

const DT = 1 / 60;
const idle = { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false };
const quiet = { ...TUNING_DEFAULTS, sandboxEnemies: 0 };

/** A simple autopilot: chase the nearest enemy with lead and fire when lined up. */
function bot(sim) {
  const me = sim.player;
  if (!me.alive) return idle;
  let best = null, bestD = Infinity;
  for (const e of sim.enemies) {
    const d = e.flight.position.distanceTo(me.flight.position);
    if (e.alive && d < bestD) { best = e; bestD = d; }
  }
  if (!best) return { ...idle, throttle: 1 };
  const rel = best.flight.velocity.clone().sub(me.flight.velocity);
  const aim = leadTarget(me.flight.position, best.flight.position, rel, sim.tuning.boltSpeed, new Vector3())
    ?? best.flight.position.clone();
  const dir = aim.sub(me.flight.position).normalize();
  const c = steerToward(me.flight, dir);
  const angle = forwardOf(me.flight.quaternion, new Vector3()).angleTo(dir);
  return { ...c, throttle: bestD > 150 ? 1 : -1, boost: false, fire: angle < (5 * Math.PI) / 180 && bestD < 500 };
}

const finite = (v3) => Number.isFinite(v3.x) && Number.isFinite(v3.y) && Number.isFinite(v3.z);
const facing = (from, to) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, new Vector3(0, 1, 0)));

test('smoke: 120 s of bot-flown combat stays sane', () => {
  const sim = createSim({ seed: 1 });
  let enemyKills = 0;
  for (let i = 0; i < 120 / DT; i++) {
    sim.step(DT, bot(sim));
    assert.ok(sim.projectiles.activeCount <= 400);
    assert.ok(sim.enemies.length <= MAX_ENEMIES);
    if (i % 60 === 0) {
      for (const ship of [sim.player, ...sim.enemies]) {
        assert.ok(finite(ship.flight.position) && finite(ship.flight.velocity), `NaN on ${ship.role}`);
      }
      for (const ev of sim.drainEvents()) {
        assert.ok(EVENT_TYPES.includes(ev.type), `unknown event ${ev.type}`);
        if (ev.type === 'explode' && ev.role !== 'player') enemyKills++;
      }
    }
  }
  assert.ok(enemyKills >= 5, `only ${enemyKills} enemy explosions`);
  assert.ok(sim.kills >= 5, `only ${sim.kills} kills credited`);
});

test('the same seed and inputs give bitwise-identical runs', () => {
  const a = createSim({ seed: 7 });
  const b = createSim({ seed: 7 });
  for (let i = 0; i < 30 / DT; i++) {
    a.step(DT, bot(a));
    b.step(DT, bot(b));
  }
  assert.deepEqual(a.player.flight.position.toArray(), b.player.flight.position.toArray());
});

test('the player kills a dart spawned dead ahead', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -60));
  let died = false;
  for (let i = 0; i < 1.5 / DT && !died; i++) {
    sim.step(DT, { ...idle, fire: true });
    died = sim.drainEvents().some((e) => e.type === 'explode' && e.id === dart.id);
  }
  assert.ok(died, 'dart survived');
  assert.equal(sim.kills, 1);
});

test('crashing into an asteroid hurts and pushes the ship out', () => {
  const sim = createSim({ seed: 2, tuning: quiet });
  const rock = sim.asteroids.find((a) => !a.destructible);
  const p = sim.player;
  const out = rock.pos.clone().normalize();
  p.flight.position.copy(rock.pos).addScaledVector(out, rock.radius + p.plan.radius + 1);
  p.flight.quaternion.copy(facing(p.flight.position, rock.pos));
  p.flight.velocity.copy(rock.pos).sub(p.flight.position).setLength(60);
  const before = p.dmg.hull + p.dmg.shield;
  for (let i = 0; i < 0.3 / DT; i++) sim.step(DT, { ...idle, throttle: 1 });
  assert.ok(p.dmg.hull + p.dmg.shield < before, 'no crash damage');
  assert.ok(p.flight.position.distanceTo(rock.pos) >= rock.radius, 'ship ended inside the rock');
  assert.ok(sim.drainEvents().some((e) => e.type === 'playerHit'));
});

test('a rammer explodes on the player', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  const rammer = sim.spawnEnemy('rammer', new Vector3(0, 0, -50));
  const before = sim.player.dmg.hull + sim.player.dmg.shield;
  const events = [];
  for (let i = 0; i < 4 / DT && rammer.alive; i++) {
    sim.step(DT, idle);
    events.push(...sim.drainEvents());
  }
  assert.equal(rammer.alive, false);
  assert.ok(!sim.enemies.includes(rammer));
  assert.ok(sim.player.dmg.hull + sim.player.dmg.shield <= before - 40 + 1e-9, 'rammer blast too weak');
  assert.ok(events.some((e) => e.type === 'explode' && e.id === rammer.id));
  assert.equal(sim.kills, 0, 'a rammer blowing itself up is not a kill');
});

test('the boundary turns the player back', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  const p = sim.player;
  p.flight.position.set(0, 0, -(BOUNDARY_RADIUS + 100));
  p.flight.quaternion.identity(); // facing -Z, straight out
  p.flight.velocity.set(0, 0, -34);
  const start = p.flight.position.length();
  const events = [];
  for (let i = 0; i < 5 / DT; i++) {
    sim.step(DT, idle);
    events.push(...sim.drainEvents());
  }
  assert.ok(events.some((e) => e.type === 'boundary' && e.inside === false));
  assert.ok(p.flight.position.length() < start, `still at ${p.flight.position.length()}`);
});

test('invincible blocks all player damage', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  sim.invincible = true;
  const rammer = sim.spawnEnemy('rammer', new Vector3(0, 0, -50));
  for (let i = 0; i < 4 / DT && rammer.alive; i++) sim.step(DT, idle);
  assert.equal(rammer.alive, false);
  assert.equal(sim.player.dmg.hull, TUNING_DEFAULTS.playerHull);
  assert.equal(sim.player.dmg.shield, TUNING_DEFAULTS.playerShield);
});

test('the player respawns at full strength two seconds after dying', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  sim.player.dmg.hull = 1;
  sim.player.dmg.shield = 0;
  sim.spawnEnemy('rammer', new Vector3(0, 0, -50));
  const events = [];
  for (let i = 0; i < 7 / DT; i++) {
    sim.step(DT, idle);
    events.push(...sim.drainEvents());
  }
  const died = events.findIndex((e) => e.type === 'playerDestroyed');
  const back = events.findIndex((e) => e.type === 'playerRespawn');
  assert.ok(died >= 0 && back > died, 'no death/respawn sequence');
  assert.equal(sim.player.alive, true);
  assert.equal(sim.player.dmg.hull, TUNING_DEFAULTS.playerHull);
});

test('a dart boosting at a big asteroid steers clear with room to spare', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  sim.invincible = true;
  const rock = sim.asteroids.find((a) => a.radius > 30);
  const start = rock.pos.clone().addScaledVector(new Vector3(1, 0.2, 0.3).normalize(), 300);
  const dart = sim.spawnEnemy('dart', start);
  dart.flight.quaternion.copy(facing(start, rock.pos));
  dart.flight.velocity.copy(rock.pos).sub(start).setLength(150);
  Object.assign(dart.ai, { mode: 'breakoff', timer: 5 });
  dart.ai.breakDir.copy(rock.pos).sub(start).normalize();
  let closest = Infinity;
  for (let i = 0; i < 3 / DT && dart.alive; i++) {
    sim.step(DT, idle);
    closest = Math.min(closest, dart.flight.position.distanceTo(rock.pos) - rock.radius);
  }
  assert.ok(dart.alive, 'dart crashed');
  assert.ok(closest >= 10, `passed only ${closest.toFixed(1)} from the surface`);
});

test('spreadDirection stays inside the cone and actually spreads', () => {
  const rng = createRng(3);
  const fwd = new Vector3(0, 0, -1);
  let max = 0;
  for (let i = 0; i < 2000; i++) {
    const d = spreadDirection(fwd, 10, rng, new Vector3());
    assert.ok(Math.abs(d.length() - 1) < 1e-9);
    max = Math.max(max, d.angleTo(fwd));
  }
  assert.ok(max <= (10 * Math.PI) / 180 + 1e-9, `angle ${max}`);
  assert.ok(max > (5 * Math.PI) / 180, 'no visible spread');
  assert.ok(spreadDirection(fwd, 0, rng, new Vector3()).angleTo(fwd) < 1e-9);
});

test('enemy fire uses the tuned spread', () => {
  assert.equal(TUNING_DEFAULTS.enemySpread, 4);
});

test('spawnGroup puts a dart pack of three, in one livery, near the given point', () => {
  const sim = createSim({ seed: 3, tuning: quiet });
  const at = new Vector3(0, 100, -300);
  const pack = sim.spawnGroup('dart', at);
  assert.equal(pack.length, 3);
  assert.equal(sim.enemies.length, 3);
  for (const d of pack) {
    assert.equal(d.role, 'dart');
    assert.ok(d.flight.position.distanceTo(at) < 25);
    assert.deepEqual(d.palette, pack[0].palette);
  }
});

test('spawnGroup spawns larger roles alone, and nothing at the cap', () => {
  const sim = createSim({ seed: 3, tuning: quiet });
  const one = sim.spawnGroup('strafer', new Vector3(0, 100, -300));
  assert.equal(one.length, 1);
  assert.equal(one[0].role, 'strafer');
  for (let i = sim.enemies.length; i < MAX_ENEMIES; i++) sim.spawnEnemy('rammer', new Vector3(i * 30, 200, -300));
  assert.deepEqual(sim.spawnGroup('dart', new Vector3(0, 300, -300)), []);
});

test('spawnEnemy refuses past the enemy cap', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  for (let i = 0; i < MAX_ENEMIES; i++) assert.ok(sim.spawnEnemy('strafer', new Vector3(i * 30, 200, -300)));
  assert.equal(sim.spawnEnemy('strafer', new Vector3(0, 300, -300)), null);
  assert.equal(MAX_ENEMIES, 8);
});
