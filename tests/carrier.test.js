import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, createSim, MAX_ENEMIES } from '../src/sim/world.js';
import { BREACH, CARRIER_ARMOR, CARRIER_FIGHTERS, CARRIER_PHASES, carrierPhase, shipGap } from '../src/sim/carrier.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { DT, arena, controls, killPlayer, run } from './simkit.js';

// ---------- the plans ----------

test('a carrier plan mounts four turrets and two hangar bays, and comes as a bulwark or a spindle', () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'carrier');
    designs.add(p.design);
    const kinds = p.mounts.map((m) => m.kind).sort();
    assert.deepEqual(kinds, ['hangar', 'hangar', 'turret', 'turret', 'turret', 'turret']);
    const turrets = p.mounts.filter((m) => m.kind === 'turret');
    assert.equal(turrets.filter((m) => m.normal[1] === 1).length, 2, 'two on top');
    assert.equal(turrets.filter((m) => m.normal[1] === -1).length, 2, 'two on the belly');
    const bays = p.mounts.filter((m) => m.kind === 'hangar');
    assert.deepEqual(bays.map((m) => m.normal[0]).sort(), [-1, 1], 'one bay on each flank, facing out');
    for (const m of bays) assert.ok(Math.sign(m.pos[0]) === m.normal[0], 'a bay sits on the flank it faces');
    assert.equal(p.guns.length, 0, 'its turrets do the shooting');
  }
  assert.deepEqual([...designs].sort(), ['bulwark', 'spindle']);
});

test("a carrier's hit spheres run its length and stay inside its radius", () => {
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'carrier');
    assert.ok(p.spheres.length >= 5);
    const zs = p.spheres.map((s) => s[2]);
    assert.ok(Math.max(...zs) - Math.min(...zs) > p.radius, 'the row spans more than half the length');
    for (const [x, y, z, r] of p.spheres) assert.ok(Math.hypot(x, y, z) + r <= p.radius * 1.05, `sphere reaches past the radius (${p.design})`);
    for (const m of p.mounts) assert.ok(Math.hypot(...m.pos) <= p.radius, 'mounts sit on the ship');
  }
});

test('turrets have barrels forward; hangar bays have a glowing mouth facing forward and no guns', () => {
  for (let seed = 0; seed < 20; seed++) {
    const t = planShip(createRng(seed), 'turret');
    assert.ok(t.guns.length >= 2);
    for (const g of t.guns) assert.ok(g[2] < 0, 'barrels point along -Z');
    const h = planShip(createRng(seed), 'hangar');
    assert.equal(h.guns.length, 0);
    const mouth = h.parts.find((x) => x.kind === 'core');
    assert.equal(mouth.material, 'glow');
    assert.ok(mouth.pos[2] < 0, 'the mouth is on the front face');
  }
});

// ---------- the fight ----------

const ofType = (events, type) => events.filter((e) => e.type === type);
const hold = (sim) => () => controls(sim);
const total = (d) => d.hull + d.shield;
const stun = (ships) => { for (const e of ships) e.stun = 1000; };

/**
 * A quiet arena with a carrier 250 ahead, broadside (its bow to the left), everything on it stunned so nothing
 * moves, fires or launches until a test lets it.
 */
function bossArena({ seed = 5, loadout = {}, at = new Vector3(0, 0, -250), yaw = Math.PI / 2 } = {}) {
  const sim = arena(loadout, {}, seed);
  const boss = sim.spawnBoss(at);
  boss.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), yaw);
  stun(sim.enemies);
  run(sim, DT, hold(sim));
  return { sim, boss, parts: boss.parts };
}

/** A player bolt from `from` along `dir` (500 units/s), dealing `damage`. */
function shoot(sim, from, dir, damage = 100) {
  sim.projectiles.spawn({ pos: from, vel: dir.clone().normalize().multiplyScalar(500), damage, owner: 'player', life: 1, radius: 0.6 });
}

/** A bolt dropped onto the carrier's bow from 60 above. */
function intoBow(sim, boss, damage) {
  const bow = boss.hull[0], up = upOfBoss(boss);
  shoot(sim, bow.pos.clone().addScaledVector(up, 60), up.clone().negate(), damage);
}

/** A bolt into a part from 40 out along its mount's normal. */
function intoPart(sim, part, damage) {
  const out = part.mount.up.clone();
  shoot(sim, part.flight.position.clone().addScaledVector(out, 40), out.clone().negate(), damage);
}

const upOfBoss = (boss) => upOf(boss.flight.quaternion, new Vector3());
/** The point on the carrier's top, above hull piece `i`. */
const topOf = (boss, i) => boss.hull[i].pos.clone().addScaledVector(upOfBoss(boss), boss.hull[i].radius);
const rightOfBoss = (boss) => rightOf(boss.flight.quaternion, new Vector3());

test('spawnBoss brings a carrier with four turrets and two bays pinned on in its livery; a second one is refused', () => {
  const { sim, boss, parts } = bossArena();
  assert.equal(sim.boss, boss);
  assert.deepEqual(parts.map((p) => p.role).sort(), ['hangar', 'hangar', 'turret', 'turret', 'turret', 'turret']);
  for (const p of parts) {
    assert.equal(p.mount.host, boss);
    assert.equal(p.palette, boss.palette);
    assert.ok(sim.enemies.includes(p));
  }
  for (const kind of ['turret', 'hangar']) assert.equal(new Set(parts.filter((p) => p.role === kind).map((p) => p.plan.design)).size, 1, `its ${kind}s match`);
  assert.equal(sim.spawnBoss(new Vector3(0, 0, 300)), null);
});

test('the parts ride on their mounts as the carrier flies and turns', () => {
  const { sim, boss, parts } = bossArena();
  boss.stun = 0; // it flies; its parts stay stunned
  run(sim, 3, hold(sim));
  const f = boss.flight;
  assert.ok(f.position.distanceTo(new Vector3(0, 0, -250)) > 1, 'the carrier moved');
  for (const p of parts) {
    const seat = p.mount.offset.clone().applyQuaternion(f.quaternion).add(f.position);
    const up = p.mount.normal.clone().applyQuaternion(f.quaternion);
    const off = p.flight.position.clone().sub(seat);
    assert.ok(off.clone().cross(up).length() < 1e-6, `${p.role} sits on its mount's normal`);
    assert.ok(off.dot(up) > 0, `${p.role} sits outside the hull`);
    assert.ok(off.length() < p.radius, `${p.role} sits close to its mount`);
  }
});

test('a bolt beside the long hull misses it (inside its bounding sphere); one into it hits', () => {
  const designs = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { sim, boss } = bossArena({ seed });
    designs.add(boss.plan.design);
    const bow = boss.hull[0], up = upOfBoss(boss), right = rightOfBoss(boss);
    const beside = bow.pos.clone().addScaledVector(right, bow.radius + 5);
    assert.ok(beside.distanceTo(boss.flight.position) < boss.radius * 0.9, 'inside the old single sphere');
    const before = total(boss.dmg);
    shoot(sim, beside.clone().addScaledVector(up, 60), up.clone().negate());
    run(sim, 0.3, hold(sim));
    assert.equal(total(boss.dmg), before, `seed ${seed}: the miss beside the bow`);
    intoBow(sim, boss, 100);
    run(sim, 0.3, hold(sim));
    assert.ok(total(boss.dmg) < before, `seed ${seed}: the shot into the bow`);
  }
  assert.deepEqual([...designs].sort(), ['bulwark', 'spindle']);
});

test('while a bay stands the hull takes 40% of the damage; a bay destroyed breaches 12% of the hull past the shield', () => {
  const { sim, boss, parts } = bossArena();
  let before = total(boss.dmg);
  intoBow(sim, boss, 100);
  run(sim, 0.3, hold(sim));
  assert.ok(Math.abs(before - total(boss.dmg) - 100 * CARRIER_ARMOR) < 1e-9, `took ${before - total(boss.dmg)}`);

  const [bay, other] = parts.filter((p) => p.role === 'hangar');
  bay.dmg.shield = 0;
  bay.dmg.hull = 1;
  const { hull, shield, hullMax } = boss.dmg;
  intoPart(sim, bay, 10);
  const ev = run(sim, 0.3, hold(sim));
  assert.equal(bay.alive, false);
  assert.deepEqual(ofType(ev, 'kill').map((k) => [k.role, k.points]), [['hangar', 250]]);
  assert.ok(Math.abs(boss.dmg.hull - (hull - BREACH * hullMax)) < 1e-9, 'the breach');
  assert.equal(boss.dmg.shield, shield, 'past the shield');

  other.dmg.shield = 0;
  other.dmg.hull = 1;
  intoPart(sim, other, 10);
  run(sim, 0.3, hold(sim));
  assert.equal(other.alive, false);
  boss.dmg.shield = 0;
  before = total(boss.dmg);
  intoBow(sim, boss, 100);
  run(sim, 0.3, hold(sim));
  assert.ok(Math.abs(before - total(boss.dmg) - 100) < 1e-9, 'unarmoured with both bays down');
});

test('bays launch pairs of fighters out of their mouths, never more than six at once', () => {
  const { sim, boss, parts } = bossArena();
  const bays = parts.filter((p) => p.role === 'hangar');
  for (const b of bays) { b.stun = 0; b.ai.timer = 0; }
  const ev = run(sim, DT, hold(sim));
  const darts = sim.enemies.filter((e) => e.carrier === boss.id);
  assert.equal(darts.length, 4);
  assert.equal(ofType(ev, 'scramble').length, 2);
  assert.equal(new Set(darts.map((d) => d.plan.design)).size, 1, "a carrier's fighters share a design");
  for (const d of darts) {
    assert.ok(shipGap(boss, d.flight.position, 1) > d.radius, 'clear of the hull');
    const bay = bays.reduce((a, b) => (a.flight.position.distanceTo(d.flight.position) < b.flight.position.distanceTo(d.flight.position) ? a : b));
    assert.ok(d.flight.velocity.dot(bay.mount.up) > 30, 'flying out of the mouth');
  }
  let most = 0;
  for (let i = 0; i < 40 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    most = Math.max(most, sim.enemies.filter((e) => e.alive && e.carrier === boss.id).length);
  }
  assert.equal(most, CARRIER_FIGHTERS);
});

/** Controls that hold the player `dy` above the carrier's centre (below when negative), at rest. */
const over = (sim, boss, dy) => () => {
  sim.player.flight.position.copy(boss.flight.position).addScaledVector(upOfBoss(boss), dy);
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim);
};

test('a turret fires only at a player on its side of the hull', () => {
  const { sim, boss, parts } = bossArena();
  const turrets = parts.filter((p) => p.role === 'turret');
  for (const t of turrets) t.stun = 0;
  const top = new Set(turrets.filter((t) => t.mount.normal.y > 0).map((t) => t.id));
  const shooters = (ev) => new Set(ofType(ev, 'shot').filter((s) => s.owner === 'enemy').map((s) => s.id));
  const above = shooters(run(sim, 3, over(sim, boss, 150)));
  assert.deepEqual([...above].sort(), [...top].sort(), 'from above, the top turrets');
  const below = shooters(run(sim, 3, over(sim, boss, -150)));
  assert.equal(below.size, 2);
  for (const id of below) assert.ok(!top.has(id), 'from below, the belly turrets');
});

test('at 60% and 30% of its hull the carrier enters a new phase, and its turrets fire faster', () => {
  const { sim, boss, parts } = bossArena();
  for (const t of parts) if (t.role === 'turret') t.stun = 0;
  const keep = over(sim, boss, 150);
  const shots = () => ofType(run(sim, 9, keep), 'shot').filter((s) => s.owner === 'enemy').length;
  const slow = shots();
  const nudge = () => { intoBow(sim, boss, 10); return run(sim, 0.3, keep); };
  boss.dmg.shield = 0;
  boss.dmg.hull = boss.dmg.hullMax * 0.6 + 1;
  assert.deepEqual(ofType(nudge(), 'bossPhase').map((e) => e.phase), [2]);
  boss.dmg.hull = boss.dmg.hullMax * 0.3 + 1;
  assert.deepEqual(ofType(nudge(), 'bossPhase').map((e) => e.phase), [3]);
  assert.equal(boss.phase, 3);
  const fast = shots();
  assert.ok(fast / slow > 1.7 && fast / slow < 2.3, `${slow} shots, then ${fast}`);
  assert.deepEqual([carrierPhase(0.61), carrierPhase(0.6), carrierPhase(0.31), carrierPhase(0.3)], [1, 2, 2, 3]);
  assert.deepEqual(CARRIER_PHASES.map((p) => p.launch), [9, 6, 4]);
});

test('the carrier going down scores 2000 and takes its parts with it unscored; outside a run no gate opens', () => {
  const { sim, boss, parts } = bossArena();
  boss.dmg.shield = 0;
  boss.dmg.hull = 1;
  intoBow(sim, boss, 10);
  const ev = run(sim, 0.3, hold(sim));
  assert.equal(boss.alive, false);
  for (const p of parts) assert.equal(p.alive, false);
  assert.deepEqual(ofType(ev, 'kill').map((k) => [k.role, k.points]), [['carrier', 2000]]);
  assert.equal(sim.boss, null);
  assert.equal(ofType(ev, 'gateOpen').length, 0);
  assert.equal(sim.gate, null);
  assert.ok(ofType(ev, 'explode').length >= 1 + parts.length + 3, 'the hull breaks up');
});

test("a carrier's parts do not count toward the enemy cap", () => {
  const { sim } = bossArena();
  let spawned = 0;
  while (sim.spawnEnemy('dart', new Vector3(0, 300 + spawned * 20, 0))) spawned++;
  assert.equal(spawned, MAX_ENEMIES - 1, 'the carrier is one of the eight');
});

test('flying into the hull pushes the ship out and hurts it', () => {
  const { sim, boss } = bossArena();
  sim.invincible = false;
  const s = boss.hull[0], up = upOfBoss(boss);
  const p = sim.player;
  p.flight.position.copy(s.pos).addScaledVector(up, s.radius);
  p.flight.velocity.copy(up).multiplyScalar(-40);
  const before = total(p.dmg);
  run(sim, DT, hold(sim));
  assert.ok(p.flight.position.distanceTo(s.pos) >= s.radius + p.radius * 0.8 - 1e-6, 'pushed out');
  assert.ok(total(p.dmg) < before, 'a crash');
});

test('the carrier breaks the rocks it touches, unscored', () => {
  const { sim, boss } = bossArena();
  const rock = sim.asteroids[0];
  rock.pos.copy(boss.hull[1].pos);
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const ev = run(sim, DT, hold(sim));
  assert.equal(rock.alive, false);
  assert.ok(ofType(ev, 'asteroidBreak').length >= 1);
  assert.equal(sim.score, 0);
});

test("the EMP reaches the carrier's hull, not just its centre: it strips the shield but does not stun it", () => {
  const { sim, boss } = bossArena({ loadout: { secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }] }, at: new Vector3(0, 0, -180), yaw: 0 });
  boss.stun = 0;
  const me = sim.player.flight.position;
  const near = boss.hull.reduce((a, b) => (a.pos.distanceTo(me) < b.pos.distanceTo(me) ? a : b));
  assert.ok(boss.flight.position.distanceTo(me) > 150, 'the centre is out of reach');
  assert.ok(near.pos.distanceTo(me) - near.radius < 150, 'the nose is in reach');
  run(sim, DT, () => controls(sim, { secondary: true }));
  assert.equal(boss.dmg.shield, 0);
  assert.equal(boss.stun, 0);
});

// ---------- the boss stage of a sector ----------

/** A sector-1 run, its waves skipped, up to the carrier's arrival (invincible, so nothing in the waves ends it). */
function stageSim(seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: 1 } });
  sim.invincible = true;
  for (let w = 0; w < sim.waveTotal; w++) {
    run(sim, (w === 0 ? ARRIVE_TIME : BREATHER) + 0.1, hold(sim));
    sim.skipWave();
    run(sim, DT, hold(sim));
  }
  assert.equal(sim.phase, 'boss');
  return sim;
}

test('a mine that kills the carrier still hits the dart beside it', () => {
  for (const lethal of [false, true]) {
    const sim = stageSim();
    run(sim, BOSS_DELAY + 0.1, hold(sim));
    const boss = sim.boss, up = upOfBoss(boss);
    const at = topOf(boss, boss.hull.length - 1).addScaledVector(up, 4);
    const dart = sim.spawnEnemy('dart', at.clone().addScaledVector(up, 6));
    for (const e of sim.enemies) { e.stun = 1000; e.flight.velocity.set(0, 0, 0); }
    boss.flight.velocity.set(0, 0, 0);
    boss.dmg.shield = 0;
    boss.dmg.hull = lethal ? 1 : 1e6;
    const before = total(dart.dmg);
    sim.ordnance.spawn({ kind: 'mine', pos: at, vel: new Vector3(), damage: 60, blast: 25, fuse: 18, arm: 0, life: 30, owner: 'player' });
    run(sim, DT * 2, hold(sim));
    assert.equal(boss.alive, !lethal);
    assert.ok(total(dart.dmg) < before, `the dart took no damage when the carrier ${lethal ? 'died' : 'lived'}`);
  }
});

test('a carrier killed after the player died clears nothing: no bonus, no gate', () => {
  const sim = stageSim();
  run(sim, BOSS_DELAY + 0.1, hold(sim));
  assert.ok(sim.boss);
  const score = sim.score;
  killPlayer(sim);
  sim.skipWave();
  const ev = run(sim, 0.5, hold(sim));
  assert.equal(sim.boss, null);
  assert.equal(ofType(ev, 'sectorClear').length, 0);
  assert.equal(ofType(ev, 'gateOpen').length, 0);
  assert.equal(sim.cleared, false);
  assert.equal(sim.score, score);
});

test("a debug carrier that flies when the boss stage begins opens no gate; the stage's own carrier comes after it", () => {
  const sim = stageSim();
  const debug = sim.spawnBoss(sim.player.flight.position.clone().add(new Vector3(0, 0, -400)));
  sim.drainEvents(); // its own arrival
  let ev = run(sim, BOSS_DELAY + 0.5, hold(sim));
  assert.equal(sim.boss, debug, 'the stage waits while it flies');
  assert.equal(ofType(ev, 'bossArrive').length, 0);
  sim.skipWave();
  ev = run(sim, DT * 3, hold(sim));
  assert.equal(debug.alive, false);
  assert.equal(ofType(ev, 'gateOpen').length, 0, 'no gate for the debug carrier');
  assert.equal(ofType(ev, 'sectorClear').length, 0);
  assert.equal(ofType(ev, 'bossArrive').length, 1, "then the stage's own arrives");
  sim.skipWave();
  ev = run(sim, DT * 3, hold(sim));
  assert.equal(ofType(ev, 'sectorClear').length, 1);
  assert.equal(ofType(ev, 'gateOpen').length, 1);
});

/** An aim-and-fire pilot: at the nearest enemy, or in the boss stage at the carrier's first standing bay, then its hull. */
function pilot(sim) {
  const p = sim.player.flight;
  const fwd = forwardOf(p.quaternion, new Vector3());
  const bay = sim.boss?.parts.find((x) => x.alive && x.role === 'hangar');
  const target = sim.boss ? (bay ?? sim.boss) : sim.enemies.filter((e) => e.alive)
    .reduce((a, e) => (a && a.flight.position.distanceTo(p.position) <= e.flight.position.distanceTo(p.position) ? a : e), null);
  const range = target ? target.flight.position.distanceTo(p.position) : Infinity;
  const aimDir = target ? target.flight.position.clone().sub(p.position).normalize()
    : p.position.length() > 600 ? p.position.clone().negate().normalize() : fwd;
  const fire = aimDir.dot(fwd) > 0.97 && range < 450;
  return { ...controls(sim), aimDir, throttle: range < 120 ? 0 : 1, fire, secondary: fire };
}

test('the boss fight ends: a pilot that shoots the bays, then the hull, brings a sector-1 carrier down and the gate opens', () => {
  for (const seed of [1, 2, 3]) {
    const sim = createSim({ seed, environment: 'belt', sector: { number: 1 } });
    // A check that the fight can be finished, not of survival (see the sector tests) or of its length: this crude
    // pilot rams the hull and loses its aim, so it takes far longer than a player would.
    sim.invincible = true;
    let arrived = null, opened = false;
    for (let i = 0; i < 420 / DT && !opened; i++) {
      sim.step(DT, pilot(sim));
      const ev = sim.drainEvents();
      if (ofType(ev, 'bossArrive').length) arrived = sim.time;
      opened = ofType(ev, 'gateOpen').length > 0;
    }
    assert.ok(arrived !== null, `seed ${seed}: the boss never came`);
    assert.ok(opened, `seed ${seed}: the carrier still flies ${(sim.time - arrived).toFixed(0)} s after it came`);

  }
});
