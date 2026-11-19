import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3, Matrix4 } from 'three';
import { createSim, spreadDirection, EVENT_TYPES, BOUNDARY_RADIUS, MAX_ENEMIES } from '../src/sim/world.js';
import { createRng } from '../src/core/rng.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { leadTarget } from '../src/sim/ai.js';
import { forwardOf, upOf } from '../src/sim/flight.js';

const DT = 1 / 60;
/** Player controls that keep the current heading, plus any overrides. */
const hold = (sim, extra = {}) => ({
  aimDir: forwardOf(sim.player.flight.quaternion, new Vector3()),
  aimUp: upOf(sim.player.flight.quaternion, new Vector3()),
  throttle: 0, boost: false, fire: false, ...extra,
});
const quiet = { ...TUNING_DEFAULTS, sandboxEnemies: 0 };

/** A simple autopilot: chase the nearest enemy with lead and fire when lined up. */
function bot(sim) {
  const me = sim.player;
  if (!me.alive) return hold(sim);
  let best = null, bestD = Infinity;
  for (const e of sim.enemies) {
    const d = e.flight.position.distanceTo(me.flight.position);
    if (e.alive && d < bestD) { best = e; bestD = d; }
  }
  if (!best) return hold(sim, { throttle: 1 });
  const rel = best.flight.velocity.clone().sub(me.flight.velocity);
  const aim = leadTarget(me.flight.position, best.flight.position, rel, sim.tuning.boltSpeed, new Vector3())
    ?? best.flight.position.clone();
  const dir = aim.sub(me.flight.position).normalize();
  const angle = forwardOf(me.flight.quaternion, new Vector3()).angleTo(dir);
  return { aimDir: dir, aimUp: upOf(me.flight.quaternion, new Vector3()), throttle: bestD > 150 ? 1 : -1, boost: false, fire: angle < (5 * Math.PI) / 180 && bestD < 500 };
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
      sim.projectiles.forEachActive((b) => assert.ok(finite(b.pos) && finite(b.vel), 'NaN on a bolt'));
      for (const a of sim.asteroids) assert.ok(finite(a.pos) && Number.isFinite(a.radius), `NaN on asteroid ${a.index}`);
      for (const ev of sim.drainEvents()) {
        assert.ok(EVENT_TYPES.includes(ev.type), `unknown event ${ev.type}`);
        if (ev.type === 'explode' && ev.role !== 'player') enemyKills++;
      }
    }
  }
  // A liveness check (fights happen and kills are credited), not a balance check:
  // across seeds 1-8 the bot averages about 9 enemy explosions in 120 s; seed 1 is a quiet one.
  assert.ok(enemyKills >= 3, `only ${enemyKills} enemy explosions`);
  assert.ok(sim.kills >= 2, `only ${sim.kills} kills credited`);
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
    sim.step(DT, hold(sim, { fire: true }));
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
  for (let i = 0; i < 0.3 / DT; i++) sim.step(DT, hold(sim, { throttle: 1 }));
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
    sim.step(DT, hold(sim));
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
  for (let i = 0; i < 12 / DT; i++) {
    sim.step(DT, hold(sim));
    events.push(...sim.drainEvents());
  }
  assert.ok(events.some((e) => e.type === 'boundary' && e.inside === false));
  assert.ok(events.some((e) => e.type === 'boundary' && e.inside === true), 'no event on coming back inside');
  assert.ok(p.flight.position.length() < start, `still at ${p.flight.position.length()}`);
});

test('invincible blocks all player damage', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  sim.invincible = true;
  const rammer = sim.spawnEnemy('rammer', new Vector3(0, 0, -50));
  for (let i = 0; i < 4 / DT && rammer.alive; i++) sim.step(DT, hold(sim));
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
    sim.step(DT, hold(sim));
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
    sim.step(DT, hold(sim));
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

/** Angles (degrees) between each enemy shot and the shooter's nose, over `seconds` of two darts attacking. */
function enemyShotAngles(enemySpread, seconds) {
  const sim = createSim({ seed: 5, tuning: { ...quiet, enemySpread } });
  sim.invincible = true;
  sim.spawnEnemy('dart', new Vector3(10, 0, -160));
  sim.spawnEnemy('dart', new Vector3(-10, 0, -170));
  const angles = [];
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, hold(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.type !== 'shot' || ev.owner !== 'enemy') continue;
      const shooter = sim.enemies.find((e) => e.id === ev.id);
      if (shooter) angles.push((ev.dir.angleTo(forwardOf(shooter.flight.quaternion, new Vector3())) * 180) / Math.PI);
    }
  }
  return angles;
}

test('enemy shots scatter inside the tuned spread cone', () => {
  const tight = enemyShotAngles(0, 6);
  assert.ok(tight.length >= 5, `only ${tight.length} enemy shots`);
  assert.ok(tight.every((a) => a < 1e-3), 'spread 0 must fire straight down the nose');
  const wide = enemyShotAngles(10, 6);
  assert.ok(wide.length >= 5, `only ${wide.length} enemy shots`);
  assert.ok(wide.every((a) => a <= 10 + 1e-6), `a shot left the 10° cone: ${Math.max(...wide)}`);
  assert.ok(Math.max(...wide) > 3, 'spread 10 should visibly scatter');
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

/** Player shots per second while holding fire for `seconds`. */
function playerFireRate(fireRate, seconds) {
  const sim = createSim({ seed: 1, tuning: { ...quiet, fireRate, boltLife: 0.2 } });
  let shots = 0;
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, hold(sim, { fire: true }));
    shots += sim.drainEvents().filter((e) => e.type === 'shot' && e.owner === 'player').length;
  }
  return shots / seconds;
}

test('the player fires at the tuned rate, not a step-rounded one', () => {
  for (const rate of [8, 24]) {
    const got = playerFireRate(rate, 10);
    assert.ok(Math.abs(got - rate) <= 0.15, `rate ${rate} fired ${got}/s`);
  }
});

test('the spawner never fields more enemies than the sandbox count', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const sim = createSim({ seed, tuning: { ...TUNING_DEFAULTS, sandboxEnemies: 1 } });
    sim.invincible = true;
    let most = 0;
    for (let i = 0; i < 60 / DT; i++) {
      sim.step(DT, hold(sim));
      most = Math.max(most, sim.enemies.length);
    }
    assert.equal(most, 1, `seed ${seed} fielded ${most}`);
  }
});

test("the star's heat burns a ship flying near it", () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  const star = sim.bodies.find((b) => b.kind === 'star');
  const p = sim.player;
  p.flight.position.copy(star.pos).add(new Vector3(0, star.radius * 1.3, 0));
  p.flight.quaternion.copy(facing(p.flight.position, p.flight.position.clone().add(new Vector3(1, 0, 0))));
  p.flight.velocity.set(8, 0, 0);
  const before = p.dmg.shield + p.dmg.hull;
  for (let i = 0; i < 2 / DT; i++) sim.step(DT, hold(sim));
  const burned = before - (p.dmg.shield + p.dmg.hull);
  assert.ok(Math.abs(burned - 16) < 2, `burned ${burned}, expected about 8/s for 2 s`);
});

test('flying into the planet hurts and leaves the ship outside it', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  const planet = sim.bodies.find((b) => b.kind === 'planet');
  const p = sim.player;
  p.flight.position.copy(planet.pos).add(new Vector3(0, 0, planet.radius + 15));
  p.flight.quaternion.copy(facing(p.flight.position, planet.pos));
  p.flight.velocity.set(0, 0, -40);
  const before = p.dmg.shield + p.dmg.hull;
  for (let i = 0; i < 1 / DT; i++) sim.step(DT, hold(sim, { throttle: 1 }));
  assert.ok(p.dmg.shield + p.dmg.hull < before - 10, 'no damage from the planet');
  assert.ok(p.flight.position.distanceTo(planet.pos) >= planet.radius, 'ship ended up inside the planet');
});

test('shooting a big rock splits it into half-size pieces', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  const rock = sim.asteroids.find((a) => a.destructible && a.radius > 5);
  assert.ok(rock, 'no big destructible rock in seed 1');
  const p = sim.player;
  p.flight.position.copy(rock.pos).add(new Vector3(0, 0, rock.radius + 60));
  p.flight.quaternion.copy(facing(p.flight.position, rock.pos));
  p.flight.velocity.set(0, 0, 0);
  const events = [];
  for (let i = 0; i < 4 / DT && rock.alive; i++) {
    sim.step(DT, hold(sim, { throttle: -1, fire: true }));
    events.push(...sim.drainEvents());
  }
  assert.equal(rock.alive, false, 'rock survived 4 s of fire');
  assert.ok(events.some((e) => e.type === 'asteroidBreak' && e.index === rock.index));
  const pieces = events.filter((e) => e.type === 'asteroidSpawn');
  assert.ok(pieces.length >= 2 && pieces.length <= 3, `${pieces.length} pieces`);
  for (const e of pieces) {
    assert.equal(e.body.radius, rock.radius / 2);
    assert.ok(e.body.pos.distanceTo(rock.pos) <= rock.radius * 0.5 + 1e-9);
  }
});

test('a strafer fires in bursts of at most four shots', () => {
  const sim = createSim({ seed: 2, tuning: quiet });
  sim.invincible = true;
  const strafer = sim.spawnEnemy('strafer', new Vector3(0, 30, -150));
  const times = [];
  for (let i = 0; i < 25 / DT; i++) {
    sim.step(DT, hold(sim));
    for (const ev of sim.drainEvents()) if (ev.type === 'shot' && ev.id === strafer.id) times.push(sim.time);
  }
  const bursts = [];
  for (const t of times) {
    if (bursts.length && t - bursts.at(-1).at(-1) < 0.3) bursts.at(-1).push(t);
    else bursts.push([t]);
  }
  const sizes = bursts.map((b) => b.length);
  assert.ok(bursts.length >= 2, `only ${bursts.length} bursts`);
  assert.ok(sizes.every((n) => n <= 4), `burst sizes ${sizes}`);
  assert.ok(sizes.filter((n) => n === 4).length >= 2, `burst sizes ${sizes}`);
});

test('a dart that closes inside 25 units breaks off and opens the range', () => {
  const sim = createSim({ seed: 3, tuning: quiet });
  sim.invincible = true;
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -90));
  let brokeAt = -1, closest = Infinity, after = 0;
  for (let i = 0; i < 12 / DT; i++) {
    sim.step(DT, hold(sim));
    const d = dart.flight.position.distanceTo(sim.player.flight.position);
    if (brokeAt < 0) {
      closest = Math.min(closest, d);
      if (dart.ai.mode === 'breakoff') brokeAt = sim.time;
    } else if (sim.time - brokeAt < 1.5) after = Math.max(after, d);
  }
  assert.ok(brokeAt >= 0, 'dart never broke off');
  assert.ok(closest < 25, `closest approach ${closest}`);
  assert.ok(after > 40, `range only opened to ${after}`);
});

const DEG = Math.PI / 180;
/** Point the player's nose (and aim) along `dir` and give it a steady velocity. */
function setPlayer(sim, dir, speed = 60) {
  const p = sim.player.flight;
  p.position.set(0, 0, 0);
  p.quaternion.copy(facing(new Vector3(), dir.clone()));
  p.velocity.copy(dir).setLength(speed);
}
/** A dart `dist` ahead on -Z, flying across at `cross` units/s. */
function crossingDart(sim, dist, cross = 75) {
  const d = sim.spawnEnemy('dart', new Vector3(0, 0, -dist));
  d.flight.velocity.set(cross, 0, 0);
  d.flight.quaternion.copy(facing(d.flight.position, d.flight.position.clone().add(new Vector3(1, 0, 0))));
  return d;
}
/** The one live player bolt, wound back to the moment it left the gun (it has flown one step). */
function launchedBolt(sim) {
  let bolt = null;
  sim.projectiles.forEachActive((b) => { if (b.owner === 'player') bolt = { pos: b.pos.clone().addScaledVector(b.vel, -DT), vel: b.vel.clone() }; });
  return bolt;
}
function closestApproach(p1, v1, p2, v2) {
  const dp = p2.clone().sub(p1), dv = v2.clone().sub(v1);
  const t = Math.max(0, -dp.dot(dv) / Math.max(dv.lengthSq(), 1e-12));
  return dp.addScaledVector(dv, t).length();
}

test('the target is the enemy nearest the aim inside the cone, and keeps it against a slightly nearer rival', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  const at = (deg, dist) => new Vector3(Math.sin(deg * DEG), 0, -Math.cos(deg * DEG)).multiplyScalar(dist);
  const a = sim.spawnEnemy('strafer', at(3, 300));
  const b = sim.spawnEnemy('strafer', at(10, 150));
  sim.spawnEnemy('strafer', at(40, 100)); // outside the cone
  sim.step(DT, hold(sim));
  assert.equal(sim.player.target, a);
  b.flight.position.copy(at(2.5, 150));
  sim.step(DT, hold(sim));
  assert.equal(sim.player.target, a, 'switched to a rival only slightly nearer the aim');
  b.flight.position.copy(at(0.5, 150));
  sim.step(DT, hold(sim));
  assert.equal(sim.player.target, b, 'kept a target while a rival sat right on the aim');
});

test('an assisted bolt hits a crossing dart at 100, 250 and 400 units with the nose 2° off the lead point', () => {
  for (const dist of [100, 250, 400]) {
    const sim = createSim({ seed: 1, tuning: quiet });
    const dart = crossingDart(sim, dist);
    const rel = dart.flight.velocity.clone().sub(new Vector3(0, 0, -60));
    const lead = leadTarget(new Vector3(), dart.flight.position, rel, sim.tuning.boltSpeed, new Vector3());
    const nose = lead.clone().normalize().applyAxisAngle(new Vector3(0, 1, 0), 2 * DEG);
    setPlayer(sim, nose);
    sim.step(DT, hold(sim, { fire: true }));
    assert.equal(sim.player.target, dart, `no target at ${dist}`);
    const bolt = launchedBolt(sim);
    const miss = closestApproach(bolt.pos, bolt.vel, dart.flight.position, dart.flight.velocity);
    assert.ok(miss < 0.5, `missed by ${miss.toFixed(2)} at ${dist}`);
  }
});

test('with aimAssist 0 a bolt leaves along the converged line exactly', () => {
  const sim = createSim({ seed: 1, tuning: { ...quiet, aimAssist: 0 } });
  setPlayer(sim, new Vector3(0.3, 0.1, -1).normalize());
  sim.step(DT, hold(sim, { fire: true }));
  const bolt = launchedBolt(sim);
  const p = sim.player.flight;
  const dir = bolt.vel.clone().sub(p.velocity).normalize();
  const want = forwardOf(p.quaternion, new Vector3()).multiplyScalar(250).add(p.position).sub(bolt.pos).normalize();
  assert.ok(dir.distanceTo(want) < 1e-6, `off by ${dir.angleTo(want) / DEG}°`);
});

test('onTarget is false 6° off the lead point and true on it', () => {
  for (const [off, want] of [[6, false], [0, true]]) {
    const sim = createSim({ seed: 1, tuning: quiet });
    const dart = crossingDart(sim, 200);
    const rel = dart.flight.velocity.clone().sub(new Vector3(0, 0, -60));
    const lead = leadTarget(new Vector3(), dart.flight.position, rel, sim.tuning.boltSpeed, new Vector3());
    setPlayer(sim, lead.normalize().applyAxisAngle(new Vector3(0, 1, 0), off * DEG));
    sim.step(DT, hold(sim));
    assert.equal(sim.player.onTarget, want, `${off}° off`);
  }
});

test('a bolt grazing a ship within its hit radius plus the bolt radius hits', () => {
  const sim = createSim({ seed: 1, tuning: quiet });
  sim.player.flight.position.set(0, 0, 200); // well away from the action
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -60));
  const offset = dart.radius * 0.9 + 0.4; // outside the hull radius, inside it plus the bolt's own 0.6
  sim.projectiles.spawn({ pos: new Vector3(offset, 0, -55), vel: new Vector3(0, 0, -420), damage: 1, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, hold(sim));
  assert.ok(sim.drainEvents().some((e) => e.type === 'hit' && e.targetId === dart.id), 'the graze missed');
});
