// Flares (spec docs/superpowers/specs/2026-11-24-flares-seek-design.md): a press releases them one after another,
// each flies to meet the nearest threat no other flare has taken, and with none in range strikes the nearest hostile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { createFlares } from '../src/sim/flares.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { FLARE_STAGGER, POINTS } from '../src/sim/world.js';
import { createSim } from '../src/sim/world.js';
import { DT, arena, controls, dartAhead, high, inRun, run, settle, shoot } from './simkit.js';

const FLARES = (level = 1) => ({ moduleSlots: 1, modules: [{ id: 'flares', level }, null] });
const armed = (level = 1) => arena(FLARES(level));
const DAMAGE = statsFor('flares', 1).damage;

/** One step with the module keys up, then one with key Q (and E, if `both`) down: the events of the press. */
function press(sim, keys = [true]) {
  run(sim, DT, () => controls(sim));
  return run(sim, DT, () => controls(sim, { modules: keys }));
}

const alive = (sim) => {
  const out = [];
  sim.flares.forEachAlive((f) => out.push(f));
  return out;
};
/** Step until `n` flares are out (a second at most). */
function untilOut(sim, n) {
  for (let i = 0; i < 1 / DT && alive(sim).length < n; i++) run(sim, DT, () => controls(sim));
  assert.equal(alive(sim).length, n);
}

/** A point `d` ahead of the player (behind, for a negative `d`), `up` above it and `side` to its right. */
const along = (sim, d, up = 0, side = 0) => forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(d)
  .add(sim.player.flight.position).add(new Vector3(0, up, 0)).addScaledVector(rightOf(sim.player.flight.quaternion, new Vector3()), side);
const heading = (from, to, speed) => to.clone().sub(from).normalize().multiplyScalar(speed);

/** A frigate's homing missile at `pos`, flying at the player. */
function enemyMissile(sim, pos, speed = 95) {
  return sim.ordnance.spawn({
    kind: 'missile', pos, vel: heading(pos, sim.player.flight.position, speed), damage: 18, life: 6, turnRate: 1.2, speed,
    target: sim.player, targetId: sim.player.id, owner: 'enemy',
  });
}
/** A flare that stays where it is put (no speed of its own), as a test's fixture. */
const flareAt = (sim, pos, life = 6) => sim.flares.spawn({ pos, vel: new Vector3(), life });
const unhurt = (sim) => sim.player.dmg.hull === sim.player.dmg.hullMax && sim.player.dmg.shield === sim.player.dmg.shieldMax;
const hits = (ev) => ev.filter((e) => e.type === 'playerHit').length;
const soaked = (ev) => ev.filter((e) => e.type === 'flareOut' && e.soaked).length;
const exposed = () => {
  const sim = armed();
  sim.invincible = false;
  return sim;
};

// ---- the pool ----

test('a homing flare turns at most its turn rate toward its goal and gains speed up to its top speed; one not homing slows', () => {
  const pool = createFlares(4);
  const f = pool.spawn({ pos: new Vector3(), vel: new Vector3(0, 0, -40), life: 5, speed: 160, accel: 240, turnRate: 4, seek: 250 });
  f.homing = true;
  f.goal.set(100, 0, 0); // square to its heading
  pool.step(0.1);
  const v = f.flight.velocity;
  assert.ok(Math.abs(v.length() - 64) < 1e-9, `speed ${v.length()}`);
  assert.ok(Math.abs(v.clone().normalize().angleTo(new Vector3(0, 0, -1)) - 0.4) < 1e-9, 'turned more or less than 4 rad/s');
  assert.ok(f.prev.equals(new Vector3()), 'prev is not where it was');
  for (let i = 0; i < 20; i++) pool.step(0.1);
  assert.ok(Math.abs(v.length() - 160) < 1e-9, 'past its top speed');
  const g = pool.spawn({ pos: new Vector3(), vel: new Vector3(0, 0, -40), life: 5, speed: 160, accel: 240, turnRate: 4, seek: 250 });
  pool.step(1);
  assert.ok(Math.abs(g.flight.velocity.length() - 40 * 0.35) < 1e-9, 'a flare with no goal kept its speed');
});

// ---- the release ----

test('a press releases its flares one after another, FLARE_STAGGER apart, each from behind the ship', () => {
  const sim = armed();
  const ev = press(sim);
  assert.deepEqual(ev.filter((e) => e.type === 'flares').map((e) => e.count), [6], 'one throw of 6');
  assert.equal(alive(sim).length, 1, 'the first flare is not out at once, or more came with it');
  assert.equal(sim.player.modules[0].cooldown, 18);
  const rises = [];
  let seen = new Set(alive(sim).map((f) => f.id));
  for (let i = 1; i <= Math.round(1 / DT); i++) {
    run(sim, DT, () => controls(sim));
    const now = alive(sim);
    const fresh = now.filter((f) => !seen.has(f.id));
    assert.ok(fresh.length <= 1, 'two flares left together');
    const p = sim.player.flight, fwd = forwardOf(p.quaternion, new Vector3());
    for (const f of fresh) {
      rises.push(i * DT);
      assert.ok(f.flight.position.clone().sub(p.position).dot(fwd) < 0, 'a flare left ahead of the ship');
    }
    seen = new Set(now.map((f) => f.id));
  }
  assert.equal(rises.length, 5, `released ${rises.length + 1} in all`);
  [0, ...rises].reduce((a, b) => {
    assert.ok(Math.abs(b - a - FLARE_STAGGER) <= DT + 1e-9, `${(b - a).toFixed(3)} s between two flares`);
    return b;
  });
  assert.equal(press(sim).filter((e) => e.type === 'flares').length, 0, 'a press while cooling throws nothing');
});

test('with nothing to seek, flares slow and burn out after their burn time', () => {
  const sim = armed();
  press(sim);
  run(sim, 1, () => controls(sim));
  const speeds = alive(sim).map((f) => f.flight.velocity.length());
  run(sim, 0.5, () => controls(sim));
  alive(sim).forEach((f, i) => assert.ok(f.flight.velocity.length() < speeds[i], 'a flare that never slowed'));
  const ev = run(sim, 4, () => controls(sim));
  assert.equal(alive(sim).length, 0);
  assert.deepEqual(ev.filter((e) => e.type === 'flareOut').map((e) => e.soaked), [false, false, false, false, false, false]);
});

test("flares are not solid to the player's bolts", () => {
  const sim = armed();
  const f = flareAt(sim, along(sim, 0, 600));
  const at = f.flight.position.clone();
  shoot(sim, at.clone().add(new Vector3(0, 30, 0)), at.clone().add(new Vector3(0, -10, 0)), { damage: 10 });
  assert.ok(f.alive, 'a player bolt put a flare out');
});

test('a flare thrown low over a surface stays above the ground', () => {
  const sim = inRun('rocky', 1, 1, { loadout: FLARES(1) });
  sim.invincible = true;
  const p = sim.player.flight;
  const hold = p.position.clone();
  hold.y = sim.terrain.surfaceAt(hold.x, hold.z) + 3;
  // Nose up 60°, so straight back points into the ground.
  p.quaternion.premultiply(new Quaternion().setFromAxisAngle(rightOf(p.quaternion, new Vector3()), Math.PI / 3));
  p.position.copy(hold);
  p.velocity.set(0, 0, 0);
  press(sim);
  settle(sim, 120, hold);
  const flares = alive(sim);
  assert.ok(flares.length > 0);
  for (const f of flares) {
    const { x, y, z } = f.flight.position;
    assert.ok(y >= sim.terrain.surfaceAt(x, z), `a flare ${sim.terrain.surfaceAt(x, z) - y} under the ground`);
  }
});

/** A level-5 flares sim whose pool has only `room` free slots (the rest burning far away). */
function crowded(room) {
  const sim = armed(5);
  const far = sim.player.flight.position.clone().add(new Vector3(0, 5000, 0));
  for (let i = 0; i < sim.flares.max - room; i++) flareAt(sim, far, 100);
  return sim;
}

test('a crowded flare pool queues what fits, and the module still cools down', () => {
  let sim = crowded(5);
  let ev = press(sim);
  assert.deepEqual(ev.filter((e) => e.type === 'flares').map((e) => e.count), [5]);
  assert.equal(sim.player.modules[0].cooldown, 10);
  run(sim, 1, () => controls(sim));
  assert.equal(sim.flares.activeCount, sim.flares.max);
  sim = crowded(0);
  ev = press(sim);
  assert.equal(ev.filter((e) => e.type === 'flares').length, 0, 'nothing to throw, nothing announced');
  assert.equal(sim.player.modules[0].cooldown, 10);
});

test('a player destroyed mid-press releases no more flares', () => {
  const sim = armed();
  press(sim);
  assert.equal(alive(sim).length, 1);
  sim.player.alive = false;
  run(sim, 0.5, () => controls(sim));
  assert.equal(alive(sim).length, 1, 'flares kept coming from a wreck');
});

test('the flare pool holds more than one press can throw', () => {
  const sim = armed(5);
  assert.ok(sim.flares.max >= 2 * sim.player.modules[0].stats.count);
});

// ---- seeking ----

test('each flare takes the nearest threat no other flare has taken, and doubles up only once all are taken', () => {
  const sim = exposed();
  const near = enemyMissile(sim, along(sim, -110));
  const far = enemyMissile(sim, along(sim, -40, 0, 170));
  press(sim);
  const [first] = alive(sim);
  assert.equal(first.target, near, 'the first flare did not take the nearest missile');
  untilOut(sim, 2);
  const second = alive(sim).find((f) => f !== first);
  assert.equal(second?.target, far, 'the second flare doubled up on a taken missile');
  untilOut(sim, 3);
  const third = alive(sim).find((f) => f !== first && f !== second);
  assert.ok(third && (third.target === near || third.target === far), 'the third flare took no threat');
});

test('the flares count who holds each threat once a step, not once a flare a threat: the work stays linear', () => {
  const sim = armed();
  const at = along(sim, 0, 600);
  for (let i = 0; i < 6; i++) {
    const leech = sim.spawnEnemy('leech', at.clone().add(new Vector3(i * 10, 0, -100)));
    leech.stun = 1e3;
  }
  for (let i = 0; i < 24; i++) sim.flares.spawn({ pos: at.clone().add(new Vector3(i, 0, 0)), vel: new Vector3(), life: 6, from: sim.player, seek: 250, speed: 160, accel: 240, turnRate: 4 });
  const passes = () => {
    let n = 0;
    const each = sim.flares.forEachAlive;
    sim.flares.forEachAlive = (fn) => (n++, each(fn));
    run(sim, DT, () => controls(sim));
    sim.flares.forEachAlive = each;
    return n;
  };
  assert.ok(alive(sim).length === 24);
  const n = passes();
  assert.ok(n <= 4, `${n} passes over the flares in a step`);
  assert.equal(new Set(alive(sim).map((f) => f.target)).size, 6, 'the flares did not spread over the six leeches');
});

test('one missile and a press: every flare out goes for it', () => {
  const sim = exposed();
  const m = enemyMissile(sim, along(sim, -200));
  press(sim);
  untilOut(sim, 3);
  for (const f of alive(sim)) assert.equal(f.target, m);
});

test('a flare sharing a threat moves to one fewer flares hold once it comes in range; a lone one stays', () => {
  const sim = exposed();
  const at = along(sim, 0, 600);
  const seeker = (dx) => sim.flares.spawn({ pos: at.clone().add(new Vector3(dx, 0, 0)), vel: new Vector3(), life: 6, from: sim.player, seek: 250, speed: 160, accel: 240, turnRate: 4 });
  const flares = [seeker(0), seeker(2)];
  const inRange = enemyMissile(sim, at.clone().add(new Vector3(0, 0, 150)), 1);
  const late = enemyMissile(sim, at.clone().add(new Vector3(0, 0, -400)), 1);
  run(sim, DT, () => controls(sim));
  assert.deepEqual(flares.map((f) => f.target), [inRange, inRange], 'not doubled up with one threat in range');
  late.pos.copy(at).add(new Vector3(0, 0, -100));
  run(sim, DT, () => controls(sim));
  assert.deepEqual(new Set(flares.map((f) => f.target)), new Set([inRange, late]), 'still doubled up with a threat no flare holds');
  run(sim, DT, () => controls(sim));
  assert.deepEqual(new Set(flares.map((f) => f.target)), new Set([inRange, late]), 'a lone flare left its threat');
});

test("a flare drops a missile whose slot is reused by a missile out of its reach", () => {
  const sim = exposed();
  const m = enemyMissile(sim, along(sim, -200));
  press(sim);
  const [f] = alive(sim);
  assert.equal(f.target, m);
  sim.ordnance.kill(m);
  const next = enemyMissile(sim, along(sim, 0, 3000));
  assert.equal(next, m, 'the next missile took another slot: the test proves nothing');
  run(sim, DT, () => controls(sim));
  assert.notEqual(f.target, next, 'it chased the slot, not the missile');
});

test('with no threat in range, a flare strikes the nearest enemy as a small missile', () => {
  const sim = armed();
  const nearest = dartAhead(sim, -120);
  const other = dartAhead(sim, -220, 40);
  press(sim);
  const [f] = alive(sim);
  assert.equal(f.target, nearest);
  const ev = run(sim, 3, () => controls(sim));
  const lost = nearest.dmg.hullMax - nearest.dmg.hull;
  assert.ok(lost >= DAMAGE && lost % DAMAGE === 0, `the nearest dart lost ${lost}`);
  assert.equal(soaked(ev), lost / DAMAGE + (other.dmg.hullMax - other.dmg.hull) / DAMAGE);
  assert.ok(DAMAGE < statsFor('seeker', 1).damage / 3, 'a flare hits near a seeker');
});

test('a striking flare turns to a threat as soon as one comes in range', () => {
  const sim = exposed();
  dartAhead(sim, -150);
  press(sim);
  const [f] = alive(sim);
  assert.equal(f.threat, false);
  const m = enemyMissile(sim, along(sim, -60, 30));
  run(sim, DT, () => controls(sim));
  assert.equal(f.target, m);
  assert.equal(f.threat, true);
});

test('a hidden ship is never sought, even nearer than a seen one', () => {
  const sim = armed();
  const hidden = dartAhead(sim, -100);
  hidden.hidden = true;
  const seen = dartAhead(sim, -200);
  press(sim);
  let chased = false;
  for (let i = 0; i < 3 / DT; i++) {
    run(sim, DT, () => controls(sim));
    sim.flares.forEachAlive((f) => { if (f.target === hidden) chased = true; });
  }
  assert.equal(chased, false, 'a flare sought a hidden ship');
  assert.equal(hidden.dmg.hull, hidden.dmg.hullMax);
  assert.ok(seen.dmg.hull < seen.dmg.hullMax, 'the seen dart was never struck');
});

test('a ship in a sandstorm is never struck: a flare with nothing else to seek strikes it only once the storm has gone', () => {
  const sim = createSim({ seed: 1, surface: { biome: 'desert' } });
  sim.invincible = true;
  const at = sim.player.flight.position.clone();
  at.y = sim.terrain.surfaceAt(at.x, at.z) + 120;
  const there = at.clone().add(new Vector3(0, 0, -150));
  const dart = sim.spawnEnemy('dart', there);
  const storm = sim.hazards.storms[0];
  for (const o of sim.hazards.storms) Object.assign(o, { x: at.x + 3000, z: at.z + 3000, vx: 0, vz: 0 });
  Object.assign(storm, { x: there.x, z: there.z, radius: 60 }); // over the dart, not the player
  const fl = sim.flares.spawn({ pos: at.clone(), vel: new Vector3(), life: 6, from: sim.player, seek: 250, speed: 160, accel: 240, turnRate: 4 });
  const step = () => {
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    dart.flight.position.copy(there);
    dart.flight.velocity.set(0, 0, 0);
    dart.stun = 1e3;
    fl.flight.position.copy(at);
    run(sim, DT, () => controls(sim));
  };
  step();
  assert.equal(sim.player.stormed, false, 'the player is in the storm: the test proves nothing');
  assert.equal(fl.target, null, 'a flare sought a ship in a sandstorm');
  storm.x += 3000;
  step();
  assert.equal(fl.target, dart, 'out of the storm, the dart was not sought: the test proves nothing');
});

test('nothing beyond the seek range is sought', () => {
  const sim = armed();
  dartAhead(sim, -(statsFor('flares', 1).seek + 150));
  press(sim);
  run(sim, DT, () => controls(sim));
  for (const f of alive(sim)) assert.equal(f.target, null);
});

// ---- meeting ----

test('a met missile is destroyed harmlessly where it is, and the flare goes', () => {
  const sim = exposed();
  const m = enemyMissile(sim, along(sim, -150));
  const ev = [...press(sim), ...run(sim, 3, () => controls(sim))];
  assert.ok(!m.active, 'the missile is still flying');
  assert.ok(soaked(ev) >= 1, 'no flare met it');
  assert.ok(ev.some((e) => e.type === 'ordnanceHit' && e.targetId === null));
  assert.equal(hits(ev), 0);
  assert.ok(unhurt(sim));
});

test('a missile from dead ahead, close in, is still met: the flares turn back for it in time', () => {
  for (const d of [150, 200]) {
    const sim = exposed();
    const m = enemyMissile(sim, along(sim, d));
    const ev = [...press(sim), ...run(sim, 3, () => controls(sim))];
    assert.ok(!m.active, 'the missile is still flying');
    assert.equal(hits(ev), 0, `from ${d} ahead it got through`);
  }
});

test('a flare and a missile closing head on at full speed, a little off line, still meet', () => {
  const sim = exposed();
  const at = along(sim, 0, 600);
  const fl = sim.flares.spawn({ pos: at, vel: new Vector3(160, 0, 0), life: 5, speed: 160, accel: 240, turnRate: 0 });
  const m = sim.ordnance.spawn({ kind: 'missile', pos: at.clone().add(new Vector3(60, 3.5, 0)), vel: new Vector3(-95, 0, 0), damage: 18, life: 6, turnRate: 0, speed: 95, owner: 'enemy' });
  run(sim, 0.5, () => controls(sim));
  assert.ok(!m.active && !fl.alive, 'they passed through each other');
});

/** `n` leeches latched onto the player's back (spawned just ahead, run until they latch). */
function riders(sim, n) {
  const leeches = Array.from({ length: n }, (_, i) => sim.spawnEnemy('leech', along(sim, 12, i * 2)));
  run(sim, 2, () => controls(sim));
  for (const l of leeches) assert.equal(l.ai.mode, 'latched', 'a leech never latched');
  return leeches;
}

test('a met leech is shaken off and burnt, and the next flare burns it out', () => {
  const sim = armed();
  const [leech] = riders(sim, 1);
  const ev = press(sim);
  assert.equal(ev.filter((e) => e.type === 'leechShed').length, 1, 'the first flare did not shake it off');
  assert.notEqual(leech.ai.mode, 'latched');
  assert.equal(leech.dmg.hull, leech.dmg.hullMax - DAMAGE, 'not burnt');
  run(sim, 2, () => controls(sim));
  assert.ok(!leech.alive, 'the next flare never burnt it out');
  assert.equal(sim.defeated.leech, 1);
});

test('a met spore is burnt out, as a kill', () => {
  const sim = exposed();
  const spore = sim.spawnEnemy('spore', along(sim, -60));
  const score = sim.score;
  const ev = [...press(sim), ...run(sim, 2, () => controls(sim))];
  assert.ok(!spore.alive, 'no flare met the spore');
  assert.ok(soaked(ev) >= 1);
  assert.ok(sim.score - score >= POINTS.spore, 'the burn did not score');
  assert.equal(sim.defeated.spore, 1);
  assert.ok(unhurt(sim));
});

test('a creature a burn leaves alive stays a threat and draws the next flare', () => {
  const sim = armed();
  const leech = sim.spawnEnemy('leech', along(sim, -80));
  leech.dmg.hull = leech.dmg.hullMax = 2.5 * DAMAGE;
  const ev = [...press(sim), ...run(sim, 3, () => controls(sim))];
  assert.ok(!leech.alive, 'it outlived the press');
  assert.ok(soaked(ev) >= 3, 'three burns, three flares');
});

test("a flare's hit and a press keep a running cloak", () => {
  const sim = arena({ moduleSlots: 2, modules: [{ id: 'cloak', level: 1 }, { id: 'flares', level: 1 }] });
  const dart = dartAhead(sim, -100);
  press(sim, [true, false]);
  assert.ok(sim.player.cloaked, 'not cloaked');
  press(sim, [false, true]);
  run(sim, 2, () => controls(sim));
  assert.ok(dart.dmg.hull < dart.dmg.hullMax, 'no flare struck');
  assert.ok(sim.player.cloaked, 'the cloak broke');
});

// ---- other enemy shots ----

test('an enemy bolt that touches a flare stops on it and burns it out', () => {
  const sim = exposed();
  const fl = flareAt(sim, along(sim, -30));
  const from = along(sim, -60);
  sim.projectiles.spawn({ pos: from, vel: heading(from, sim.player.flight.position, 300), damage: 10, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(sim, 0.5, () => controls(sim));
  assert.ok(!fl.alive);
  assert.deepEqual(ev.filter((e) => e.type === 'flareOut').map((e) => e.soaked), [true]);
  assert.equal(sim.projectiles.activeCount, 0);
  assert.equal(hits(ev), 0);
});

test('an enemy mine that touches a flare blows there, and the flare goes', () => {
  const sim = exposed();
  const at = along(sim, 0, 600);
  const fl = flareAt(sim, at);
  sim.ordnance.spawn({ kind: 'mine', pos: at.clone().add(new Vector3(2, 0, 0)), vel: new Vector3(), damage: 22, blast: 18, fuse: 12, arm: 1, life: 25, owner: 'enemy' });
  const ev = run(sim, DT, () => controls(sim));
  const burst = ev.find((e) => e.type === 'burst');
  assert.equal(burst?.kind, 'mine');
  assert.ok(burst.pos.distanceTo(at) < 1e-9, 'the mine did not burst on the flare');
  assert.ok(!fl.alive);
  assert.equal(sim.ordnance.activeCount, 0);
});

test("the player's missiles and mines pass the player's flares", () => {
  const sim = armed();
  const at = along(sim, 0, 600);
  const fl = flareAt(sim, at);
  const from = at.clone().add(new Vector3(-40, 0, 0));
  const missile = sim.ordnance.spawn({ kind: 'missile', pos: from, vel: new Vector3(140, 0, 0), damage: 45, life: 6, speed: 140, owner: 'player' });
  const mine = sim.ordnance.spawn({ kind: 'mine', pos: at.clone().add(new Vector3(0, 1, 0)), vel: new Vector3(), damage: 60, blast: 25, fuse: 18, arm: 0, life: 30, owner: 'player' });
  run(sim, 0.6, () => controls(sim));
  assert.ok(fl.alive);
  assert.ok(missile.active && missile.pos.x > at.x + 20, 'the missile stopped at the flare');
  assert.ok(mine.active);
});

test("a sniper's beam is not stopped by a flare on its line", () => {
  const sim = exposed();
  const pos = along(sim, 300);
  const s = sim.spawnEnemy('sniper', pos, new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(pos, sim.player.flight.position, new Vector3(0, 1, 0))));
  s.dmg.hull = s.dmg.hullMax = 1000;
  s.ai.mode = 'move';
  s.ai.timer = 0;
  const fl = flareAt(sim, along(sim, 150));
  const ev = run(sim, 1.8, () => controls(sim));
  assert.ok(ev.some((e) => e.type === 'beam' && e.owner === 'enemy'), 'the sniper never fired');
  assert.ok(hits(ev) > 0, 'the flare stopped the beam');
  assert.ok(fl.alive);
});

// ---- determinism ----

test('the same press against the same field flies the same', () => {
  const flight = () => {
    const sim = armed(3);
    dartAhead(sim, -150, 30);
    dartAhead(sim, -260, -50);
    sim.spawnEnemy('spore', along(sim, -90, 10));
    enemyMissile(sim, along(sim, -180, 0, 60));
    press(sim);
    run(sim, 2.5, () => controls(sim));
    return JSON.stringify({
      flares: alive(sim).map((f) => [f.id, f.flight.position.toArray(), f.target?.id ?? null]),
      enemies: sim.enemies.map((e) => [e.id, e.alive, e.dmg.hull]),
      ordnance: sim.ordnance.activeCount,
    });
  };
  assert.equal(flight(), flight());
});

test('a flare over a surface reaches a spore low over the ground and burns it', () => {
  for (const [dx, dz, lift] of [[0, 0, 5], [150, -80, 5], [-120, 140, 1.2]]) {
    const sim = inRun('rocky', 6, 1, { loadout: FLARES(1) });
    sim.invincible = true;
    const hold = high(sim);
    const ground = (x, z) => sim.terrain.surfaceAt(x, z);
    const at = sim.startPoint.clone().add(new Vector3(dx, 0, dz));
    at.y = ground(at.x, at.z) + lift;
    const spore = sim.spawnEnemy('spore', at);
    const from = at.clone().add(new Vector3(60, 0, 0));
    from.y = Math.max(at.y, ground(from.x, from.z) + 5) + 10;
    sim.flares.spawn({ pos: from, vel: new Vector3(), life: 6, from: sim.player, speed: 160, accel: 240, turnRate: 4, seek: 250 });
    settle(sim, Math.round(3 / DT), hold);
    assert.ok(!spore.alive, `the spore at ${dx},${dz} (${lift} up) was never burnt`);
  }
});
