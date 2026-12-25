import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3, Matrix4 } from 'three';
import { createSim, spreadDirection, rockHp, ROCK_TOUGHNESS, EVENT_TYPES, MAX_ENEMIES } from '../src/sim/world.js';
import { createRng } from '../src/core/rng.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { leadTarget, ROLE_STATS } from '../src/sim/ai.js';
import { forwardOf, upOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { wornPaints } from '../src/gen/palettes.js';
import { STAR_HEAT_RANGE } from '../src/gen/scene.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { breakRock, run, controls } from './simkit.js';

const DT = 1 / 60;
/** Player controls that keep the current heading, plus any overrides. */
const hold = (sim, extra = {}) => ({
  aimDir: forwardOf(sim.player.flight.quaternion, new Vector3()),
  aimUp: upOf(sim.player.flight.quaternion, new Vector3()),
  throttle: 0, boost: false, fire: false, ...extra,
});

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
const largestRock = (sim) => sim.asteroids.filter((a) => !a.satellite).reduce((a, b) => (b.radius > a.radius ? b : a)); // not a derelict

/**
 * Shoot `rock` from above until it breaks and return the pieces it split into. Pieces overlap, so a smaller rock
 * in front may take a shot first; that rock breaks instead and the next shot goes on to `rock`.
 */
function shootUntilBroken(sim, rock) {
  for (let shot = 0; shot < 40; shot++) {
    const events = breakRock(sim, rock);
    const at = events.findIndex((e) => e.type === 'asteroidBreak' && e.index === rock.index);
    if (at < 0) continue;
    const pieces = [];
    for (let i = at + 1; events[i]?.type === 'asteroidSpawn'; i++) pieces.push(events[i].body);
    return pieces;
  }
  assert.fail(`rock ${rock.index} never broke`);
}

test('smoke: 120 s of bot-flown combat stays sane', () => {
  const sim = createSim({ seed: 1, sector: { number: 2, boss: 'carrier' } });
  sim.invincible = true; // a liveness check of the fight, not of survival
  let enemyKills = 0;
  for (let i = 0; i < 120 / DT; i++) {
    sim.step(DT, bot(sim));
    assert.ok(sim.projectiles.activeCount <= 400);
    assert.ok(sim.enemies.filter((e) => !e.mount && !e.onStrip).length <= MAX_ENEMIES, "a carrier's parts, and what stands on its deck, are outside the cap");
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
  // A liveness check (fights happen and kills are credited), not a balance check.
  assert.ok(enemyKills >= 3, `only ${enemyKills} enemy explosions`);
  assert.ok(sim.kills >= 2, `only ${sim.kills} kills credited`);
});

test('the same seed and inputs give bitwise-identical runs', () => {
  const a = createSim({ seed: 7, sector: { number: 2, boss: 'carrier' } });
  const b = createSim({ seed: 7, sector: { number: 2, boss: 'carrier' } });
  for (let i = 0; i < 30 / DT; i++) {
    a.step(DT, bot(a));
    b.step(DT, bot(b));
  }
  assert.deepEqual(a.player.flight.position.toArray(), b.player.flight.position.toArray());
});

test('an enemy wears its type colour: a dart red, the boss and its parts pale gold', async () => {
  const { TYPE_COLORS } = await import('../src/gen/palettes.js');
  const sim = createSim({ seed: 1 });
  assert.equal(sim.spawnEnemy('dart', new Vector3(0, 0, -60)).palette.glow, TYPE_COLORS.red.hex);
  const boss = sim.spawnBoss(new Vector3(0, 0, 300));
  assert.equal(boss.palette.glow, TYPE_COLORS.gold.hex);
  for (const part of sim.enemies.filter((e) => e.mount)) assert.equal(part.palette.glow, TYPE_COLORS.gold.hex, part.role);
});

test('the player kills a dart spawned dead ahead', () => {
  const sim = createSim({ seed: 1 });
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
  const sim = createSim({ seed: 2 });
  const rock = largestRock(sim);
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
  const sim = createSim({ seed: 1 });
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

/** A direction out of the field whose line to well past the boundary keeps clear of every planet and star. */
function openDirection(sim) {
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]].map((d) => new Vector3(...d));
  return dirs.find((d) => sim.bodies.every((b) => {
    const along = Math.max(0, Math.min(sim.plan.arena + 600, b.pos.dot(d)));
    return b.pos.distanceTo(d.clone().multiplyScalar(along)) > b.radius + 200;
  }));
}

test('the boundary turns the player back', () => {
  const sim = createSim({ seed: 1, environment: 'belt' });
  const p = sim.player;
  const out = openDirection(sim);
  p.flight.position.copy(out).multiplyScalar(sim.plan.arena + 100);
  p.flight.quaternion.copy(facing(p.flight.position, p.flight.position.clone().add(out))); // straight out
  p.flight.velocity.copy(out).multiplyScalar(34);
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
  const sim = createSim({ seed: 1 });
  sim.invincible = true;
  const rammer = sim.spawnEnemy('rammer', new Vector3(0, 0, -50));
  for (let i = 0; i < 4 / DT && rammer.alive; i++) sim.step(DT, hold(sim));
  assert.equal(rammer.alive, false);
  assert.equal(sim.player.dmg.hull, TUNING_DEFAULTS.playerHull);
  assert.equal(sim.player.dmg.shield, TUNING_DEFAULTS.playerShield);
});

test('a dart chasing a full-throttle player through a big asteroid steers clear with room to spare', () => {
  const sim = createSim({ seed: 1, environment: 'belt' });
  sim.invincible = true;
  const rock = sim.asteroids.find((a) => a.radius > 30);
  const away = new Vector3(1, 0.2, 0.3).normalize();
  const start = rock.pos.clone().addScaledVector(away, 300);
  // The player sits beyond the rock, flying straight away at full throttle, so the dart's attack line runs
  // through the rock at the fastest a dart flies outside a boost (the player's speed plus its margin).
  const p = sim.player.flight;
  p.position.copy(rock.pos).addScaledVector(away, -(rock.radius + 200));
  p.quaternion.copy(facing(p.position, p.position.clone().addScaledVector(away, -1)));
  p.velocity.copy(away).multiplyScalar(-sim.tuning.maxSpeed);
  p.throttle = 1;
  const dart = sim.spawnEnemy('dart', start);
  dart.flight.quaternion.copy(facing(start, rock.pos));
  dart.flight.velocity.copy(rock.pos).sub(start).setLength(ROLE_STATS.dart.flight.maxSpeed);
  let closest = Infinity;
  for (let i = 0; i < 6 / DT && dart.alive; i++) {
    sim.step(DT, hold(sim, { throttle: 1 }));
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
  const sim = createSim({ seed: 5, tuning: { ...TUNING_DEFAULTS, enemySpread } });
  sim.invincible = true;
  // Inside firing range but outside the break-off distance, so both make a firing pass.
  sim.spawnEnemy('dart', new Vector3(10, 0, -240));
  sim.spawnEnemy('dart', new Vector3(-10, 0, -245));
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
  const tight = enemyShotAngles(0, 20);
  assert.ok(tight.length >= 5, `only ${tight.length} enemy shots`);
  assert.ok(tight.every((a) => a < 1e-3), 'spread 0 must fire straight down the nose');
  const wide = enemyShotAngles(10, 20);
  assert.ok(wide.length >= 5, `only ${wide.length} enemy shots`);
  assert.ok(wide.every((a) => a <= 10 + 1e-6), `a shot left the 10° cone: ${Math.max(...wide)}`);
  assert.ok(Math.max(...wide) > 3, 'spread 10 should visibly scatter');
});

test('spawnGroup puts a dart pack of three, one design in one livery, near the given point', () => {
  const sim = createSim({ seed: 3 });
  const at = new Vector3(0, 100, -300);
  const pack = sim.spawnGroup('dart', at);
  assert.equal(pack.length, 3);
  assert.equal(sim.enemies.length, 3);
  for (const d of pack) {
    assert.equal(d.role, 'dart');
    assert.ok(d.flight.position.distanceTo(at) < 25);
    assert.deepEqual(d.palette, pack[0].palette);
    assert.deepEqual(d.plan, pack[0].plan, 'a pack flies one ship design');
  }
  const side = (d) => Math.sign(d.flight.position.clone().sub(pack[0].flight.position).x); // the lead faces -z
  assert.deepEqual([side(pack[1]), side(pack[2])].sort(), [-1, 1], 'a wingman on each side of the lead');
});

test('spawnGroup spawns larger roles alone, and nothing at the cap', () => {
  const sim = createSim({ seed: 3 });
  const one = sim.spawnGroup('strafer', new Vector3(0, 100, -300));
  assert.equal(one.length, 1);
  assert.equal(one[0].role, 'strafer');
  for (let i = sim.enemies.length; i < MAX_ENEMIES; i++) sim.spawnEnemy('rammer', new Vector3(i * 30, 200, -300));
  assert.deepEqual(sim.spawnGroup('dart', new Vector3(0, 300, -300)), []);
});

test('spawnEnemy refuses past the enemy cap', () => {
  const sim = createSim({ seed: 1 });
  for (let i = 0; i < MAX_ENEMIES; i++) assert.ok(sim.spawnEnemy('strafer', new Vector3(i * 30, 200, -300)));
  assert.equal(sim.spawnEnemy('strafer', new Vector3(0, 300, -300)), null);
  assert.equal(MAX_ENEMIES, 8);
});

/** Player shots per second while holding fire for `seconds`. */
function playerFireRate(fireRate, seconds) {
  const sim = createSim({ seed: 1, tuning: { ...TUNING_DEFAULTS, fireRate, boltLife: 0.2 } });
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

test("the star's heat burns a ship flying near it", () => {
  const sim = createSim({ seed: 1 });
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
  const sim = createSim({ seed: 1 });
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
  const sim = createSim({ seed: 1 });
  const rock = sim.asteroids.find((a) => a.radius > 5 && a.radius < 12);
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
  const sim = createSim({ seed: 2 });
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

test('a dart that closes inside 150 units breaks off without passing close, and turns back once it is 320 ahead', () => {
  const sim = createSim({ seed: 3 });
  sim.invincible = true;
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -300));
  let brokeAt = -1, distAtBreak = 0, closest = Infinity, back = -1, backDist = 0, backAhead = false;
  for (let i = 0; i < 12 / DT && back < 0; i++) {
    sim.step(DT, hold(sim));
    const p = sim.player.flight;
    const rel = dart.flight.position.clone().sub(p.position);
    if (brokeAt < 0 && dart.ai.mode === 'breakoff') { brokeAt = sim.time; distAtBreak = rel.length(); }
    if (brokeAt >= 0) {
      closest = Math.min(closest, rel.length());
      if (dart.ai.mode === 'attack') { back = sim.time; backDist = rel.length(); backAhead = rel.dot(p.velocity) > 0; }
    }
  }
  assert.ok(brokeAt >= 0, 'dart never broke off');
  assert.ok(distAtBreak > 130 && distAtBreak <= 150, `broke off at ${distAtBreak.toFixed(0)}`);
  assert.ok(closest > 25, `jousted to within ${closest.toFixed(0)}`);
  assert.ok(back > 0, 'never went back to attacking');
  assert.ok(backDist > 320 && backAhead, `turned back ${backDist.toFixed(0)} out, ${backAhead ? 'ahead' : 'behind'}`);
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
  const sim = createSim({ seed: 1 });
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
    const sim = createSim({ seed: 1 });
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
  const sim = createSim({ seed: 1, tuning: { ...TUNING_DEFAULTS, aimAssist: 0 } });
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
    const sim = createSim({ seed: 1 });
    const dart = crossingDart(sim, 200);
    const rel = dart.flight.velocity.clone().sub(new Vector3(0, 0, -60));
    const lead = leadTarget(new Vector3(), dart.flight.position, rel, sim.tuning.boltSpeed, new Vector3());
    setPlayer(sim, lead.normalize().applyAxisAngle(new Vector3(0, 1, 0), off * DEG));
    sim.step(DT, hold(sim));
    assert.equal(sim.player.onTarget, want, `${off}° off`);
  }
});

test('a bolt grazing a ship within its hit radius plus the bolt radius hits', () => {
  const sim = createSim({ seed: 1 });
  sim.player.flight.position.set(0, 0, 200); // well away from the action
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -60));
  const offset = dart.radius * 0.9 + 0.4; // outside the hull radius, inside it plus the bolt's own 0.6
  sim.projectiles.spawn({ pos: new Vector3(offset, 0, -55), vel: new Vector3(0, 0, -420), damage: 1, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, hold(sim));
  assert.ok(sim.drainEvents().some((e) => e.type === 'hit' && e.targetId === dart.id), 'the graze missed');
});

test('a bolt grazing an asteroid within its radius plus the bolt radius hits it', () => {
  const sim = createSim({ seed: 2 });
  const rock = largestRock(sim);
  sim.player.flight.position.copy(rock.pos).add(new Vector3(0, rock.radius + 200, 0)); // well clear
  const across = new Vector3(1, 0, 0), side = new Vector3(0, 0, 1);
  const from = rock.pos.clone().addScaledVector(side, rock.radius + 0.4).addScaledVector(across, -20);
  sim.projectiles.spawn({ pos: from, vel: across.clone().multiplyScalar(420), damage: 1, owner: 'player', life: 1, radius: 0.6 });
  let hit = false;
  for (let i = 0; i < 6 && !hit; i++) {
    sim.step(DT, hold(sim));
    hit = sim.drainEvents().some((e) => e.type === 'hit' && e.targetId === null);
  }
  assert.ok(hit, 'the graze passed through');
});

test("outside the boundary only the player's own autopilot turns the ship home", () => {
  const sim = createSim({ seed: 1 });
  const p = sim.player.flight;
  const out = new Vector3(1, 0, 0);
  p.position.copy(out).multiplyScalar(sim.plan.arena + 20);
  p.quaternion.copy(facing(p.position, p.position.clone().add(out))); // facing straight away from home
  sim.step(DT, hold(sim));
  const before = p.quaternion.clone();
  sim.step(DT, hold(sim));
  const t = sim.tuning;
  const maxStep = Math.hypot(t.pitchRate, t.yawRate, t.rollRate) * DT;
  assert.ok(sim.player.outside, 'not outside');
  assert.ok(before.angleTo(p.quaternion) <= maxStep * 1.01, `turned ${before.angleTo(p.quaternion) / DEG}° in a step`);
});

test("spawnGroup's wingmen share the lead's heading, given or not", () => {
  const sim = createSim({ seed: 3 });
  const given = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 1.2);
  for (const q of [given, undefined]) {
    sim.killAllEnemies();
    const pack = sim.spawnGroup('dart', new Vector3(0, 100, -300), Infinity, q);
    assert.equal(pack.length, 3);
    if (q) assert.ok(pack[0].flight.quaternion.angleTo(q) < 1e-6, 'lead ignored the given heading');
    for (const d of pack) assert.ok(d.flight.quaternion.angleTo(pack[0].flight.quaternion) < 1e-6);
  }
});

test('with aim assist off, a close target inside its own angular size is still on target', () => {
  const sim = createSim({ seed: 1, tuning: { ...TUNING_DEFAULTS, aimAssist: 0 } });
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -40));
  dart.flight.quaternion.identity(); // nose on -Z, flying away nose first
  dart.flight.velocity.set(0, 0, -60); // keeping pace with the player: the lead is the dart itself
  setPlayer(sim, new Vector3(0, 0, -1).applyAxisAngle(new Vector3(0, 1, 0), 1.5 * DEG));
  sim.step(DT, hold(sim));
  assert.equal(sim.player.target, dart);
  const size = Math.atan2(dart.radius * 0.9 + 0.6, 40);
  assert.ok(sim.player.leadAngle > 0.5 * DEG && sim.player.leadAngle < size, 'set-up is not inside the angular size');
  assert.equal(sim.player.onTarget, true);
});

test('the target is chosen by where the player aims, not where the nose points', () => {
  const sim = createSim({ seed: 1 });
  const right = new Vector3(Math.sin(15 * DEG), 0, -Math.cos(15 * DEG));
  const onAim = sim.spawnEnemy('strafer', right.clone().multiplyScalar(300));
  sim.spawnEnemy('strafer', new Vector3(0, 0, -300)); // dead ahead of the nose
  sim.step(DT, { ...hold(sim), aimDir: right.clone() });
  assert.equal(sim.player.target, onAim);
});

test("a dart's break-off crosses the player's forward 30° cone without boosting", () => {
  const sim = createSim({ seed: 4 });
  sim.invincible = true;
  const dart = sim.spawnEnemy('dart', new Vector3(20, 0, 0)); // abeam, close: it breaks off at once
  const fwd = new Vector3();
  let crossed = false, boosted = false, brokeOff = false;
  for (let i = 0; i < 3 / DT; i++) {
    sim.step(DT, hold(sim));
    if (dart.ai.mode !== 'breakoff') continue;
    brokeOff = true;
    boosted ||= dart.flight.boosting;
    const p = sim.player.flight;
    const rel = dart.flight.position.clone().sub(p.position);
    if (rel.length() > 50 && forwardOf(p.quaternion, fwd).angleTo(rel) < 30 * DEG) crossed = true;
  }
  assert.ok(brokeOff, 'never broke off');
  assert.ok(!boosted, 'boosted away');
  assert.ok(crossed, "never passed through the player's view");
});

test("a dart attacking head-on stays within 45° of the player's nose for most of a fight, at half and full throttle", () => {
  for (const throttle of [0, 1]) {
    let inView = 0, steps = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const sim = createSim({ seed });
      sim.invincible = true;
      const dart = sim.spawnEnemy('dart', new Vector3(10 * ((seed % 3) - 1), 5 * (seed % 2), -300));
      const fwd = new Vector3();
      for (let i = 0; i < 15 / DT; i++) {
        sim.step(DT, hold(sim, { throttle }));
        if (sim.time < 3.5) continue; // judge from the first pass on
        const p = sim.player.flight;
        steps++;
        if (forwardOf(p.quaternion, fwd).angleTo(dart.flight.position.clone().sub(p.position)) < 45 * DEG) inView++;
      }
    }
    assert.ok(inView / steps >= 0.7, `in view ${((100 * inView) / steps).toFixed(0)}% of the time at throttle input ${throttle}`);
  }
});

test('the first group of a sector spawns within 30° of the player\'s nose and flies across it', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const sim = createSim({ seed, sector: { number: 1, boss: 'carrier' } });
    let first = null;
    for (let i = 0; i < 5 / DT && !first; i++) {
      sim.step(DT, hold(sim));
      first = sim.enemies[0] ?? null;
    }
    assert.ok(first, `nothing spawned (seed ${seed})`);
    const p = sim.player.flight;
    const toShip = first.flight.position.clone().sub(p.position);
    assert.ok(forwardOf(p.quaternion, new Vector3()).angleTo(toShip) < 30 * DEG, `spawned off the nose (seed ${seed})`);
    const heading = forwardOf(first.flight.quaternion, new Vector3());
    const across = heading.angleTo(toShip.clone().negate());
    assert.ok(across > 60 * DEG && across < 120 * DEG, `heads ${(across / DEG).toFixed(0)}° from the player (seed ${seed})`);
  }
});

/** One enemy of `role` starting 300 ahead; per seed, the angles off the player's nose of its shots after its first pass. */
function shotsAfterFirstPass(role, throttle, seed, seconds = 26) {
  const sim = createSim({ seed });
  sim.invincible = true;
  const e = sim.spawnEnemy(role, new Vector3(10 * ((seed % 3) - 1), 5 * (seed % 2), -300));
  const angles = [];
  let inView = 0, steps = 0, passed = false;
  const fwd = new Vector3();
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, hold(sim, { throttle }));
    const p = sim.player.flight;
    const rel = e.flight.position.clone().sub(p.position);
    const angle = forwardOf(p.quaternion, fwd).angleTo(rel);
    passed ||= rel.length() < 160 || sim.time > 4;
    for (const ev of sim.drainEvents()) if (passed && ev.type === 'shot' && ev.owner === 'enemy') angles.push(angle);
    if (passed) { steps++; if (angle < 45 * DEG) inView++; }
  }
  return { angles, inView: inView / steps };
}

test('a dart keeps making firing passes from in front of the player, at half and full throttle', () => {
  for (const throttle of [0, 1]) {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { angles } = shotsAfterFirstPass('dart', throttle, seed);
      assert.ok(angles.length >= 2, `seed ${seed}, throttle input ${throttle}: ${angles.length} shots after the first pass`);
      assert.ok(angles.every((a) => a < 90 * DEG), `seed ${seed}, throttle input ${throttle}: a shot from behind the beam`);
    }
  }
});

test('a strafer attacks from in front of the player, and stays in view at half throttle', () => {
  for (const throttle of [0, 1]) {
    let front = 0, total = 0, inView = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = shotsAfterFirstPass('strafer', throttle, seed);
      assert.ok(r.angles.length > 0, `seed ${seed}, throttle input ${throttle}: never fired after the first pass`);
      front += r.angles.filter((a) => a < 90 * DEG).length;
      total += r.angles.length;
      inView += r.inView / 6;
    }
    assert.ok(front / total >= 0.9, `throttle input ${throttle}: only ${((100 * front) / total).toFixed(0)}% of shots from in front`);
    if (throttle === 0) assert.ok(inView >= 0.6, `in view ${(100 * inView).toFixed(0)}% of the time at half throttle`);
  }
});

/**
 * Plays like a person: looks at the target's lead ring (or the nearest enemy) but only updates where it is
 * looking every 0.2 s, with about 0.7° of error, and pulls the trigger only while the sight shows on-target.
 */
function humanBot(sim, rng) {
  const me = sim.player;
  const state = { timer: 0, dir: null };
  return () => {
    if (!me.alive) return hold(sim);
    state.timer -= DT;
    if (state.timer <= 0 || !state.dir) {
      state.timer = 0.2;
      let at = null;
      if (me.target?.alive) at = me.hasLead ? me.lead : me.target.flight.position;
      else {
        let bestD = Infinity;
        for (const e of sim.enemies) {
          const d = e.flight.position.distanceTo(me.flight.position);
          if (e.alive && d < bestD) { bestD = d; at = e.flight.position; }
        }
      }
      state.dir = at ? spreadDirection(at.clone().sub(me.flight.position).normalize(), 0.7, rng, new Vector3()) : null;
    }
    if (!state.dir) return hold(sim, { throttle: 1 });
    return { aimDir: state.dir, aimUp: upOf(me.flight.quaternion, new Vector3()), throttle: 0, boost: false, fire: me.onTarget };
  };
}

test('a human-like bot gets its first kill within 45 s on at least 15 of 16 seeds', () => {
  const times = [];
  for (let seed = 1; seed <= 16; seed++) {
    const sim = createSim({ seed, sector: { number: 1, boss: 'carrier' } });
    sim.invincible = true; // the first kill is the point, not surviving to it
    const play = humanBot(sim, createRng(seed * 977));
    let t = null;
    for (let i = 0; i < 45 / DT && t === null; i++) {
      sim.step(DT, play());
      if (sim.kills > 0) t = sim.time;
    }
    times.push(t);
  }
  const hits = times.filter((t) => t !== null).length;
  assert.ok(hits >= 15, `first kills: ${times.map((t) => (t === null ? '—' : t.toFixed(1))).join(', ')}`);
});

test("every rock's hit points follow 1.6 × radius^1.5", () => {
  assert.equal(ROCK_TOUGHNESS, 1.6);
  for (const r of [3, 12, 45]) assert.equal(rockHp(r), 1.6 * r ** 1.5);
  const sim = createSim({ seed: 1 });
  for (const a of sim.asteroids) {
    assert.equal(a.hp, rockHp(a.radius));
    assert.equal(a.hpMax, a.hp);
  }
});

test('the largest rock breaks under steady fire in 4 to 9 seconds', () => {
  const sim = createSim({ seed: 1, environment: 'belt' });
  const rock = largestRock(sim);
  assert.ok(rock.radius > 35, `largest rock is only ${rock.radius}`);
  const p = sim.player;
  p.flight.position.copy(rock.pos).add(new Vector3(0, 0, rock.radius + 60));
  p.flight.quaternion.copy(facing(p.flight.position, rock.pos));
  p.flight.velocity.set(0, 0, 0);
  let t = 0;
  for (; t < 9 && rock.alive; t += DT) {
    sim.step(DT, hold(sim, { throttle: -1, fire: true }));
    sim.drainEvents();
    if (t < 4) assert.ok(rock.alive, `broke after only ${t.toFixed(2)} s`);
  }
  assert.equal(rock.alive, false, 'rock survived 9 s of fire');
});

test('rocks keep splitting long after 200 pieces have been made, and the list stays capped', () => {
  const sim = createSim({ seed: 1, environment: 'belt' });
  const initial = sim.asteroids.length;
  sim.player.flight.position.set(0, 1500, 0); // well away from the field
  let made = 0;
  for (let broken = 0; broken < 120; broken++) {
    const rock = sim.asteroids.find((a) => a.alive && a.radius > 5);
    assert.ok(rock, `ran out of big rocks after ${broken}`);
    const pieces = shootUntilBroken(sim, rock);
    assert.ok(pieces.length >= 2 && pieces.length <= 3, `break ${broken + 1} made ${pieces.length} pieces`);
    made += pieces.length;
    // Crumble the small pieces, as a player clearing up would, so the live count stays under the cap.
    for (const piece of pieces) if (piece.alive && piece.radius <= 5) shootUntilBroken(sim, piece);
  }
  assert.ok(made > 200, `only ${made} pieces made`);
  assert.ok(sim.asteroids.length <= initial + 200, `${sim.asteroids.length} rocks in the list`);
});

/**
 * A wreck sector with every rock inert, the player `gap` units off the side of a hulk's middle sphere, facing
 * it. Returns the sim, that sphere (from sim.hulks) and the unit direction from the sphere out to the player.
 */
function besideHulk(gap, extra = {}) {
  const sim = createSim({ seed: 2, environment: 'wrecks', ...extra });
  sim.invincible = true;
  for (const a of sim.asteroids) a.alive = false;
  const wreck = sim.plan.wrecks[0];
  const piece = wreck.pieces[0];
  const own = wreck.pieces.flatMap((q) => q.centers.map((cc) => new Vector3(...cc)));
  const ofThisHulk = (h) => own.some((o) => o.distanceTo(h.pos) < 1e-6);
  const c = new Vector3(...piece.centers[Math.floor(piece.centers.length / 2)]);
  const sphere = sim.hulks.find((h) => h.pos.distanceTo(c) < 1e-6);
  const axis = new Vector3(...piece.axis);
  const side = new Vector3().crossVectors(axis, Math.abs(axis.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize();
  const out = [side, side.clone().negate()].find((d) => {
    const at = c.clone().addScaledVector(d, piece.radius + gap);
    return sim.hulks.every((h) => ofThisHulk(h) || h.pos.distanceTo(at) > h.radius + 20); // clear of other hulks
  });
  const p = sim.player.flight;
  p.position.copy(c).addScaledVector(out, piece.radius + gap);
  p.quaternion.copy(facing(p.position, c));
  p.velocity.set(0, 0, 0);
  return { sim, sphere, out };
}

test('a hulk stops bolts with sparks and never breaks', () => {
  const { sim, sphere } = besideHulk(120);
  const events = [];
  for (let i = 0; i < 2 / DT; i++) {
    sim.step(DT, hold(sim, { fire: true }));
    events.push(...sim.drainEvents());
  }
  const sparks = events.filter((e) => e.type === 'hit' && e.targetId === null);
  assert.ok(sparks.length > 5, `only ${sparks.length} sparks`);
  assert.ok(sparks.every((e) => e.pos.distanceTo(sphere.pos) < sphere.radius + 2), 'a spark away from the hulk');
  assert.ok(!events.some((e) => e.type === 'asteroidBreak'));
  assert.ok(sim.hulks.every((h) => h.alive && h.hp === Infinity));
});

test('a hulk pushes a ship out', () => {
  const { sim, sphere, out } = besideHulk(-2);
  const p = sim.player;
  p.flight.velocity.copy(out).multiplyScalar(-40);
  for (let i = 0; i < 0.5 / DT; i++) sim.step(DT, hold(sim));
  assert.ok(p.flight.position.distanceTo(sphere.pos) >= sphere.radius + p.radius - 0.5, 'ship left inside the hulk');
});

test('the lance stops at a hulk', () => {
  const lance = mergeLoadout({ secondarySlots: 1, secondaries: [{ id: 'lance', level: 1 }, null, null] });
  const { sim, sphere, out } = besideHulk(150, { loadout: lance });
  const behind = sphere.pos.clone().addScaledVector(out, -(sphere.radius + 60));
  const dart = sim.spawnEnemy('dart', behind);
  const park = () => { dart.flight.position.copy(behind); dart.flight.velocity.set(0, 0, 0); dart.stun = 10; };
  const events = [];
  for (let i = 0; i < 1.3 / DT; i++) { park(); sim.step(DT, hold(sim, { secondary: true })); events.push(...sim.drainEvents()); }
  park(); sim.step(DT, hold(sim)); events.push(...sim.drainEvents());
  const beam = events.find((e) => e.type === 'beam');
  assert.ok(beam, 'the lance fired');
  assert.ok(beam.to.distanceTo(sphere.pos) < sphere.radius + 1, `beam ends ${beam.to.distanceTo(sphere.pos)} from the hulk`);
  assert.equal(dart.dmg.hull, dart.dmg.hullMax, 'the dart behind the hulk was hurt');
  assert.equal(dart.dmg.shield, dart.dmg.shieldMax);
});

test('missiles stop at a hulk', () => {
  const { sim, sphere, out } = besideHulk(150);
  const behind = sphere.pos.clone().addScaledVector(out, -(sphere.radius + 60));
  const dart = sim.spawnEnemy('dart', behind);
  const from = sim.player.flight.position.clone();
  sim.ordnance.spawn({
    kind: 'missile', pos: from, vel: out.clone().multiplyScalar(-200), damage: 50, life: 3,
    turnRate: 2, speed: 200, target: dart, targetId: dart.id, owner: 'player',
  });
  const events = [];
  for (let i = 0; i < 2 / DT; i++) {
    dart.flight.position.copy(behind); dart.flight.velocity.set(0, 0, 0); dart.stun = 10;
    sim.step(DT, hold(sim));
    events.push(...sim.drainEvents());
  }
  const hit = events.find((e) => e.type === 'ordnanceHit');
  assert.ok(hit, 'the missile met nothing');
  assert.equal(hit.targetId, null, 'the missile reached the dart');
  assert.ok(hit.pos.distanceTo(sphere.pos) < sphere.radius + 2);
  assert.equal(dart.dmg.hull, dart.dmg.hullMax);
});

test('hulks survive a rock breaking', () => {
  const { sim, sphere, out } = besideHulk(120);
  const rock = sim.asteroids.find((a) => a.radius > 5);
  rock.alive = true;
  shootUntilBroken(sim, rock);
  sim.projectiles.spawn({ pos: sphere.pos.clone().addScaledVector(out, sphere.radius + 5), vel: out.clone().multiplyScalar(-420), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, hold(sim));
  assert.ok(sim.drainEvents().some((e) => e.type === 'hit' && e.targetId === null), 'the bolt went through the hulk');
});

/** Where `count` enemies spawn around the player as it stands; each is cleared before the next, so the cap never bites. */
function spawnPoints(sim, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const ship = sim.spawnEnemy('dart');
    if (ship) out.push(ship.flight.position.clone());
    sim.killAllEnemies();
  }
  sim.drainEvents();
  return out;
}

// The spawner rings the player at 400–600, so each case parks the player where that ring crosses the hazard.
test('enemies never spawn inside the corona heat', () => {
  for (const seed of [1, 2, 3]) {
    const sim = createSim({ seed, environment: 'corona' });
    const star = sim.bodies[sim.bodies.length - 1];
    sim.player.flight.position.copy(star.pos).normalize().multiplyScalar(300);
    const points = spawnPoints(sim, 300);
    assert.ok(points.length > 100, `seed ${seed}: only ${points.length} spawned`);
    for (const at of points) assert.ok(at.distanceTo(star.pos) >= star.radius * STAR_HEAT_RANGE, `seed ${seed}: spawned in the heat`);
  }
});

test('enemies never spawn inside a hulk', () => {
  for (const seed of [1, 2, 3]) {
    const sim = createSim({ seed, environment: 'wrecks' });
    let spawns = 0;
    for (const wreck of sim.plan.wrecks) {
      const centers = wreck.pieces.flatMap((p) => p.centers.map((c) => new Vector3(...c)));
      const middle = centers.reduce((m, c) => m.add(c), new Vector3()).divideScalar(centers.length);
      sim.player.flight.position.copy(middle).addScaledVector(middle.clone().normalize(), -500);
      const points = spawnPoints(sim, 150);
      spawns += points.length;
      for (const at of points) assert.ok(sim.hulks.every((h) => at.distanceTo(h.pos) > h.radius), `seed ${seed}: spawned in a hulk`);
    }
    assert.ok(spawns > 300, `seed ${seed}: only ${spawns} spawned`);
  }
});

test('the ship and its tracks reach speed, turning, boost, hull and shield', () => {
  const tuning = { ...TUNING_DEFAULTS };
  const copy = { ...tuning };
  const ship = { ...BASE_SHIP, speed: 1.2, turn: 1.1, boost: 1.5, hull: 1.6, shield: 1.2 };
  const sim = createSim({ seed: 1, environment: 'belt', tuning, ship });
  const base = createSim({ seed: 1, environment: 'belt', tuning });
  const p = sim.playerParams;
  assert.equal(p.maxSpeed, TUNING_DEFAULTS.maxSpeed * 1.2);
  assert.equal(p.boostSpeed, TUNING_DEFAULTS.boostSpeed * 1.2);
  assert.equal(p.accel, TUNING_DEFAULTS.accel * 1.2);
  assert.equal(p.pitchRate, TUNING_DEFAULTS.pitchRate * 1.1);
  assert.equal(p.yawRate, TUNING_DEFAULTS.yawRate * 1.1);
  assert.equal(p.rollRate, TUNING_DEFAULTS.rollRate * 1.1);
  assert.equal(p.boostMax, TUNING_DEFAULTS.boostMax * 1.5);
  assert.equal(p.boostRefill, TUNING_DEFAULTS.boostRefill * 1.5);
  assert.equal(p.boostDrain, TUNING_DEFAULTS.boostDrain, 'what the ship does not change stays the tuning');
  assert.equal(sim.player.flight.boost, p.boostMax, 'the boost starts full');
  assert.equal(sim.player.dmg.hullMax, 160);
  assert.equal(sim.player.dmg.hull, 160);
  assert.ok(Math.abs(sim.player.dmg.shieldMax - base.player.dmg.shieldMax * 1.2) < 1e-9);
  run(sim, 1, () => controls(sim, { throttle: 1, boost: true }));
  assert.deepEqual(tuning, copy, 'the saved tuning is never changed');
  assert.deepEqual(base.playerParams, { ...TUNING_DEFAULTS }, 'the base ship flies the tuning as it is');
});

test('an upgraded ship flies faster than the base one', () => {
  const fast = createSim({ seed: 1, environment: 'belt', ship: { ...BASE_SHIP, speed: 1.3 } });
  const base = createSim({ seed: 1, environment: 'belt' });
  for (const sim of [fast, base]) run(sim, 4, () => controls(sim, { throttle: 1 }));
  assert.ok(fast.player.flight.velocity.length() > base.player.flight.velocity.length() * 1.2);
});

test('a tuning change still reaches an upgraded ship', () => {
  const tuning = { ...TUNING_DEFAULTS };
  const sim = createSim({ seed: 1, environment: 'belt', tuning, ship: { ...BASE_SHIP, speed: 1.2 } });
  tuning.maxSpeed = 80;
  run(sim, DT, () => controls(sim));
  assert.equal(sim.playerParams.maxSpeed, 80 * 1.2);
});

test("the player's ship looks the same in every sector for one ship seed", () => {
  const ship = { ...BASE_SHIP, seed: 7 };
  const a = createSim({ seed: 1, ship }), b = createSim({ seed: 2, ship });
  assert.deepEqual(a.player.plan, b.player.plan);
  assert.deepEqual(a.player.palette, b.player.palette);
  const g = createSim({ seed: 1, ship: { ...ship, id: 'gunship' } });
  assert.notDeepEqual(g.player.plan, a.player.plan, 'the design follows the ship');
  assert.equal(g.player.radius, g.player.plan.radius);
  assert.equal(g.player.role, 'player');
});

test("an enemy's looks draw one number from the sim's random stream, however its design is built", () => {
  const a = createSim({ seed: 9 });
  const b = createSim({ seed: 9 });
  a.rng.next();
  b.spawnEnemy('dart', new Vector3(0, 0, -200), new Quaternion()); // a dart's AI draws nothing, so the one draw is its looks
  for (let i = 0; i < 5; i++) assert.equal(b.rng.next(), a.rng.next());
});

test("a raider wears the look of the side it flies for; creatures keep theirs", () => {
  const plain = createSim({ seed: 3, raiders: 'compact' }).spawnGroup('dart', new Vector3(0, 100, -300))[0];
  const sim = createSim({ seed: 3, raiders: 'hegemony' });
  const dart = sim.spawnGroup('dart', new Vector3(0, 100, -300))[0];
  assert.equal(dart.plan.design, 'hegemony-dart');
  assert.ok(wornPaints('hegemony').some((p) => p.body === dart.palette.body && p.accent === dart.palette.accent), 'graphite and orange, as your own Hegemony ships');
  assert.equal(dart.palette.rim, plain.palette.rim, 'its rim its type colour');
  assert.equal(plain.plan.design, 'compact-dart');
  assert.equal(createSim({ seed: 3, raiders: 'rogue' }).spawnGroup('dart', new Vector3(0, 100, -300))[0].plan.design, 'rogue-dart');
  const jelly = sim.spawnGroup('jelly', new Vector3(0, 100, 300))[0];
  assert.equal(jelly.side, 'bloom');
  assert.equal(jelly.palette.finish, 'flesh', 'a creature wears no side');
  assert.ok(!jelly.plan.design.includes('-'), jelly.plan.design);
  const shown = createSim({ seed: 3, raiders: 'hegemony', bare: {} }).spawnGroup('dart', new Vector3(0, 100, -300))[0];
  assert.equal(shown.plan.design, 'hegemony-dart', "a bare sim's (the show's) wears its side's too");
});
