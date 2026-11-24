// Flares (spec docs/superpowers/specs/2026-11-20-flares-and-penetration-design.md): thrown behind the ship,
// drifting and burning out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { POINTS } from '../src/sim/world.js';
import { DT, arena, controls, high, inRun, run, settle, shoot } from './simkit.js';

const FLARES = (level = 1) => ({ moduleSlots: 1, modules: [{ id: 'flares', level }, null] });
const armed = (level = 1) => arena(FLARES(level));

/** One step with the module keys up, then one with key E (and F, if `both`) down: the events of the press. */
function press(sim, keys = [true]) {
  run(sim, DT, () => controls(sim));
  return run(sim, DT, () => controls(sim, { modules: keys }));
}

const alive = (sim) => {
  const out = [];
  sim.flares.forEachAlive((f) => out.push(f));
  return out;
};

test("a press throws the level's count of flares behind the ship and starts the cooldown", () => {
  const sim = armed();
  const ev = press(sim);
  const p = sim.player.flight, fwd = forwardOf(p.quaternion, new Vector3());
  const flares = alive(sim);
  assert.equal(flares.length, 6);
  for (const f of flares) assert.ok(f.flight.position.clone().sub(p.position).dot(fwd) < 0, 'a flare ahead of the ship');
  assert.deepEqual(ev.filter((e) => e.type === 'flares').map((e) => e.count), [6]);
  assert.equal(sim.player.modules[0].cooldown, 18);
  assert.equal(press(sim).filter((e) => e.type === 'flares').length, 0, 'a press while cooling throws nothing');
});

test('flares drift apart, slow, and burn out after their burn time', () => {
  const sim = armed();
  press(sim);
  const speeds = alive(sim).map((f) => f.flight.velocity.length());
  run(sim, 1, () => controls(sim));
  alive(sim).forEach((f, i) => assert.ok(f.flight.velocity.length() < speeds[i], 'a flare that never slowed'));
  const spread = alive(sim).map((f) => f.flight.position);
  assert.ok(spread[0].distanceTo(spread[5]) > 20, 'the fan stays bunched');
  let ev = run(sim, 2.85, () => controls(sim));
  assert.equal(alive(sim).length, 6, 'burnt out early');
  ev = run(sim, 0.2, () => controls(sim));
  assert.equal(alive(sim).length, 0);
  assert.deepEqual(ev.filter((e) => e.type === 'flareOut').map((e) => e.soaked), [false, false, false, false, false, false]);
});

test("flares are not solid to the player's bolts", () => {
  const sim = armed();
  press(sim);
  const f = alive(sim)[0];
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
  assert.equal(alive(sim).length, 6);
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
  for (let i = 0; i < sim.flares.max - room; i++) sim.flares.spawn({ pos: far, vel: new Vector3(), life: 100, lure: 0 });
  return sim;
}

test('a crowded flare pool throws what fits, and the module still cools down', () => {
  let sim = crowded(5);
  let ev = press(sim);
  assert.equal(sim.flares.activeCount, sim.flares.max);
  assert.deepEqual(ev.filter((e) => e.type === 'flares').map((e) => e.count), [5]);
  assert.equal(sim.player.modules[0].cooldown, 10);
  sim = crowded(0);
  ev = press(sim);
  assert.equal(ev.filter((e) => e.type === 'flares').length, 0, 'nothing to throw, nothing announced');
  assert.equal(sim.player.modules[0].cooldown, 10);
});

test('the flare pool holds more than one press can throw', () => {
  const sim = armed(5);
  assert.ok(sim.flares.max >= 2 * sim.player.modules[0].stats.count);
});

// ---- luring and soaking (Task 3) ----

/** A point `d` ahead of the player (behind, for a negative `d`), `up` above it. */
const along = (sim, d, up = 0) => forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(d).add(sim.player.flight.position).add(new Vector3(0, up, 0));
const heading = (from, to, speed) => to.clone().sub(from).normalize().multiplyScalar(speed);

/** A frigate's homing missile at `pos`, flying at the player. */
function enemyMissile(sim, pos) {
  return sim.ordnance.spawn({
    kind: 'missile', pos, vel: heading(pos, sim.player.flight.position, 95), damage: 18, life: 6, turnRate: 1.2, speed: 95,
    target: sim.player, targetId: sim.player.id, owner: 'enemy',
  });
}
const flareAt = (sim, pos, life = 6, lure = 250) => sim.flares.spawn({ pos, vel: new Vector3(), life, lure });
const unhurt = (sim) => sim.player.dmg.hull === sim.player.dmg.hullMax && sim.player.dmg.shield === sim.player.dmg.shieldMax;
const hits = (ev) => ev.filter((e) => e.type === 'playerHit').length;
const exposed = () => {
  const sim = armed();
  sim.invincible = false;
  return sim;
};

test('a missile chasing the player turns to a flare inside the lure radius and bursts on it', () => {
  const sim = exposed();
  const m = enemyMissile(sim, along(sim, -150));
  const ev = [...press(sim), ...run(sim, 4, () => controls(sim))];
  assert.ok(!m.active, 'the missile is still flying');
  assert.ok(ev.some((e) => e.type === 'flareOut' && e.soaked), 'no flare took it');
  assert.equal(hits(ev), 0);
  assert.ok(unhurt(sim));
});

test('a lured missile from ahead passes the player without fusing', () => {
  const sim = exposed();
  flareAt(sim, along(sim, -60));
  const m = enemyMissile(sim, along(sim, 120));
  const ev = run(sim, 3, () => controls(sim));
  assert.equal(m.lured, true);
  assert.ok(!m.active);
  assert.equal(hits(ev), 0);
  assert.ok(unhurt(sim));
});

test('a lured missile whose flare burns out pops harmlessly', () => {
  const sim = exposed();
  const at = along(sim, 0, 600);
  flareAt(sim, at, 0.2);
  const pos = at.clone().add(new Vector3(100, 0, 0));
  const m = sim.ordnance.spawn({ kind: 'missile', pos, vel: new Vector3(0, 0, 95), damage: 18, life: 6, turnRate: 0, speed: 95, target: sim.player, targetId: sim.player.id, owner: 'enemy' });
  run(sim, DT, () => controls(sim));
  assert.equal(m.lured, true, 'inside the lure radius, not lured');
  const ev = run(sim, 0.5, () => controls(sim));
  assert.ok(!m.active, 'a lured missile outlived its flare');
  assert.equal(ev.filter((e) => e.type === 'ordnanceHit' && e.targetId === null).length, 1);
  assert.equal(hits(ev), 0);
});

test("a missile outside every flare's lure radius keeps chasing the player", () => {
  const sim = exposed();
  const pos = along(sim, 600);
  const m = enemyMissile(sim, pos);
  flareAt(sim, pos.clone().add(new Vector3(0, 400, 0)));
  run(sim, 0.5, () => controls(sim));
  assert.equal(m.target, sim.player);
  assert.equal(m.lured, false);
});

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

test("the player's missiles and mines pass flares", () => {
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
  const fl = flareAt(sim, along(sim, 150), 6, 0);
  const ev = run(sim, 1.8, () => controls(sim));
  assert.ok(ev.some((e) => e.type === 'beam' && e.owner === 'enemy'), 'the sniper never fired');
  assert.ok(hits(ev) > 0, 'the flare stopped the beam');
  assert.ok(fl.alive);
});

// ---- creatures (spec docs/superpowers/specs/2026-11-23-readable-enemies-design.md, "Flares against creatures") ----

const flareGone = (ev) => ev.filter((e) => e.type === 'flareOut' && e.soaked).length;

test("a spore inside a flare's lure radius chases it and burns on it, as a kill", () => {
  const sim = exposed();
  const fl = flareAt(sim, along(sim, -70), 8);
  const spore = sim.spawnEnemy('spore', along(sim, -40));
  const score = sim.score;
  run(sim, DT, () => controls(sim));
  assert.equal(spore.ai.lure, fl, 'not lured');
  const ev = run(sim, 6, () => controls(sim));
  assert.ok(!spore.alive, 'the spore never reached its flare');
  assert.equal(flareGone(ev), 1);
  assert.ok(!fl.alive);
  assert.ok(sim.score - score >= POINTS.spore, 'the burn did not score');
  assert.equal(sim.defeated.spore, 1);
  assert.ok(unhurt(sim));
});

test('a leech outside every lure radius keeps coming for you', () => {
  const sim = exposed();
  sim.invincible = true;
  flareAt(sim, along(sim, 0, 600), 8);
  const leech = sim.spawnEnemy('leech', along(sim, 30));
  run(sim, DT, () => controls(sim));
  assert.equal(leech.ai.lure, null);
  run(sim, 2, () => controls(sim));
  assert.equal(leech.ai.mode, 'latched');
});

test('a creature whose flare goes comes back for you, and a flare reusing its slot does not lure it', () => {
  const sim = exposed();
  sim.invincible = true;
  const fl = flareAt(sim, along(sim, 0, 300), 8);
  const leech = sim.spawnEnemy('leech', along(sim, 0, 200));
  run(sim, DT, () => controls(sim));
  assert.equal(leech.ai.lure, fl, 'not lured');
  sim.flares.kill(fl);
  const next = flareAt(sim, along(sim, 0, 2000), 8, 10); // far off, with a short reach
  assert.equal(next, fl, 'the next flare took another slot: the test proves nothing');
  run(sim, DT, () => controls(sim));
  assert.equal(leech.ai.lure, null, 'still lured');
  const d = leech.flight.position.distanceTo(sim.player.flight.position);
  run(sim, 1, () => controls(sim));
  assert.ok(leech.flight.position.distanceTo(sim.player.flight.position) < d - 30, 'it does not come back');
});

test('two spores and one flare: one burns, the other comes on', () => {
  const sim = exposed();
  const fl = flareAt(sim, along(sim, -70), 8);
  const spores = [sim.spawnEnemy('spore', along(sim, -40, 4)), sim.spawnEnemy('spore', along(sim, -40, -4))];
  for (let i = 0; i < 6 / DT && fl.alive; i++) run(sim, DT, () => controls(sim));
  assert.ok(!fl.alive, 'no spore reached the flare');
  assert.equal(sim.defeated.spore, 1);
  const [other] = spores.filter((s) => s.alive);
  assert.ok(other, 'both spores went');
  run(sim, DT, () => controls(sim));
  assert.equal(other.ai.lure, null);
  const d = other.flight.position.distanceTo(sim.player.flight.position);
  run(sim, 3, () => controls(sim));
  assert.ok(!other.alive || other.flight.position.distanceTo(sim.player.flight.position) < d, 'it does not come on');
});

test('a flare lures creatures while you are cloaked', () => {
  const sim = arena({ moduleSlots: 1, modules: [{ id: 'cloak', level: 1 }, null] });
  press(sim);
  assert.ok(sim.player.cloaked, 'not cloaked');
  const fl = flareAt(sim, along(sim, -70), 8);
  const leech = sim.spawnEnemy('leech', along(sim, -40));
  run(sim, DT, () => controls(sim));
  assert.ok(sim.player.cloaked);
  assert.equal(leech.ai.lure, fl);
});

test('jellies and mimics ignore flares', () => {
  const sim = exposed();
  flareAt(sim, along(sim, -70), 8);
  const jelly = sim.spawnEnemy('jelly', along(sim, -40));
  const mimic = sim.spawnEnemy('mimic', along(sim, -40, 10));
  run(sim, DT, () => controls(sim));
  assert.equal(jelly.ai.lure, undefined);
  assert.equal(mimic.ai.lure, undefined);
});

/** `n` leeches latched onto the player's back (spawned just ahead, run until they latch). */
function riders(sim, n) {
  const leeches = Array.from({ length: n }, (_, i) => sim.spawnEnemy('leech', along(sim, 12, i * 2)));
  run(sim, 2, () => controls(sim));
  for (const l of leeches) assert.equal(l.ai.mode, 'latched', 'a leech never latched');
  return leeches;
}

test('a throw sheds every latched leech', () => {
  const sim = armed();
  const leeches = riders(sim, 2);
  const ev = press(sim);
  for (const l of leeches) assert.notEqual(l.ai.mode, 'latched');
  assert.equal(ev.filter((e) => e.type === 'leechShed').length, 2);
});

test('a leech the flares shake off is let go unstunned, chases a flare and burns, at every level', () => {
  for (const level of [1, 3, 5]) {
    const sim = armed(level);
    const [leech] = riders(sim, 1);
    const ev = press(sim);
    ev.push(...run(sim, DT, () => controls(sim)));
    assert.equal(leech.stun, 0, 'stunned');
    assert.ok(leech.ai.lure?.alive, 'not lured');
    ev.push(...run(sim, sim.player.modules[0].stats.burn, () => controls(sim)));
    assert.ok(!leech.alive, `level ${level}: the leech outlived the flares`);
    assert.ok(flareGone(ev) >= 1, 'no flare took it');
    assert.equal(sim.defeated.leech, 1);
  }
});

test('a press that throws no flares (a full pool) sheds nothing', () => {
  const sim = crowded(0);
  const [leech] = riders(sim, 1);
  const ev = press(sim);
  assert.equal(leech.ai.mode, 'latched');
  assert.equal(ev.filter((e) => e.type === 'leechShed').length, 0);
});

test("over a surface, a spore lured to a flare low over the ground reaches it and burns (its pull-up aims at the flare, not you)", () => {
  for (const [dx, dz, lift] of [[0, 0, 5], [150, -80, 5], [-120, 140, 5], [150, -80, 1.2], [-120, 140, 1.2]]) { // 1.2: where a thrown flare settles
    const sim = inRun('rocky', 6, 1, { loadout: FLARES(1) });
    sim.invincible = true;
    const hold = high(sim);
    const ground = (x, z) => sim.terrain.surfaceAt(x, z);
    const at = sim.startPoint.clone().add(new Vector3(dx, 0, dz));
    at.y = ground(at.x, at.z) + lift;
    const fl = flareAt(sim, at, 8);
    const from = at.clone().add(new Vector3(60, 0, 0));
    from.y = Math.max(at.y, ground(from.x, from.z) + 5) + 10;
    const spore = sim.spawnEnemy('spore', from);
    settle(sim, Math.round(7 / DT), hold);
    assert.ok(!spore.alive && !fl.alive, `the spore at ${dx},${dz} (flare ${lift} up) never burnt on its flare`);
  }
});

test('a lured leech that touches you does not latch: it flies on to its flare', () => {
  const sim = exposed();
  sim.invincible = true;
  const fl = flareAt(sim, along(sim, -60), 8);
  const leech = sim.spawnEnemy('leech', along(sim, 6));
  run(sim, DT, () => controls(sim));
  assert.equal(leech.ai.lure, fl, 'not lured');
  const ev = run(sim, 2, () => controls(sim));
  assert.equal(ev.filter((e) => e.type === 'leechLatch').length, 0, 'it latched on its way to the flare');
  assert.notEqual(leech.ai.mode, 'latched');
});

test('while you are cloaked, a lured leech flies to its flare', () => {
  const sim = arena({ moduleSlots: 1, modules: [{ id: 'cloak', level: 1 }, null] });
  press(sim);
  const side = rightOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(90); // off the leech's way to you
  const leech = sim.spawnEnemy('leech', along(sim, -200));
  const fl = flareAt(sim, along(sim, -200).add(side), 8);
  const d = leech.flight.position.distanceTo(fl.flight.position);
  run(sim, 2, () => controls(sim));
  assert.ok(sim.player.cloaked, 'the cloak dropped: the test proves nothing');
  assert.ok(!fl.alive || leech.flight.position.distanceTo(fl.flight.position) < d - 20, 'it did not make for the flare');
});

test('a lured creature keeps its first flare when a nearer one comes in reach', () => {
  const sim = exposed();
  sim.invincible = true;
  const first = flareAt(sim, along(sim, 0, 300), 8);
  const leech = sim.spawnEnemy('leech', along(sim, 0, 200));
  run(sim, DT, () => controls(sim));
  assert.equal(leech.ai.lure, first, 'not lured');
  const nearer = flareAt(sim, leech.flight.position.clone().add(new Vector3(10, 0, 0)), 8);
  run(sim, DT, () => controls(sim));
  assert.notEqual(nearer, first);
  assert.equal(leech.ai.lure, first, 'it switched to the nearer flare');
});
