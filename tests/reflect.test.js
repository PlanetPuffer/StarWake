// The reflector as a part of its own (src/sim/reflect.js and the `reflector` role): a ship whose role reflects turns
// your side's unguided shots back the way they came, as enemy shots, taking a share of each itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { reflectBolt } from '../src/sim/reflect.js';
import { createProjectiles } from '../src/sim/projectiles.js';
import { DT, arena, controls, landed } from './simkit.js';

const RULE = ROLE_STATS.reflector.reflect;
const AT = 100; // the plate stands this far ahead of the player

test('a reflector role carries its rule: a quarter taken, three fifths sent back, half a degree of spread, 1.6 s to fly', () => {
  assert.deepEqual(RULE, { takes: 0.25, damage: 0.6, spread: 0.5, life: 1.6 });
  assert.equal(ROLE_STATS.reflector.class, 'armoured');
  assert.equal(ROLE_STATS.reflector.hull, 48);
});

test('reflectBolt turns a shot of your side into an enemy shot along a new direction at its own speed', () => {
  const pool = createProjectiles(4);
  pool.spawn({ pos: new Vector3(0, 0, -50), vel: new Vector3(0, 0, -400), damage: 12, owner: 'wing', life: 0.2, radius: 0.6, kind: 'slug', pierce: 3, damageKind: 'kinetic', source: 7, twin: 1 });
  let b;
  pool.forEachActive((s) => { b = s; });
  b.hits.push(99);
  const at = new Vector3(0, 0, -60), dir = new Vector3(0, 0.1, 1).normalize();
  reflectBolt(b, at, dir, RULE, 42);
  assert.equal(b.twin, -1, 'one of the two guns\' marks nobody turned back');
  assert.ok(b.pos.equals(at) && b.prev.equals(at));
  assert.ok(b.vel.clone().normalize().distanceTo(dir) < 1e-12);
  assert.ok(Math.abs(b.vel.length() - 400) < 1e-9);
  assert.equal(b.owner, 'enemy');
  assert.equal(b.damage, 12 * RULE.damage);
  assert.equal(b.damageKind, null);
  assert.equal(b.pierce, 1);
  assert.deepEqual(b.hits, []);
  assert.equal(b.source, 42);
  assert.equal(b.life, 1.6);
  assert.equal(b.kind, 'slug', 'it keeps its look');
});

/** A lone reflector AT ahead of the player, its face (+Y) to them, held there; the sim mortal. */
function plate() {
  const sim = arena();
  sim.invincible = false;
  const at = new Vector3(0, 0, -AT), face = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, 0, 1));
  const e = sim.spawnEnemy('reflector', at.clone(), face);
  const hold = () => { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); e.flight.quaternion.copy(face); };
  return { sim, e, hold };
}

/** Fire one bolt of `owner`'s from `from` along `dir` (straight ahead, -Z), then step `time`, holding the plate and calling `each`. */
function shoot(sim, hold, { from = new Vector3(), owner = 'player', damage = 10, pierce = 1, each = () => {}, time = 1.2, dir = new Vector3(0, 0, -1) } = {}) {
  sim.projectiles.spawn({ pos: from, vel: dir.clone().multiplyScalar(420), damage, owner, life: 2, radius: 0.6, pierce });
  const events = [];
  for (let t = 0; t < time; t += DT) {
    hold();
    each();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

test('a bolt at a reflector comes back along its line and hurts a player who holds it', () => {
  const { sim, e, hold } = plate();
  const p = sim.player.dmg, before = p.hull + p.shield, plateBefore = e.dmg.hull;
  const home = sim.player.flight.position.clone();
  const events = shoot(sim, hold, { each: () => { sim.player.flight.position.copy(home); sim.player.flight.velocity.set(0, 0, 0); } });
  assert.ok(events.some((ev) => ev.type === 'playerHit'), 'the player was hit');
  assert.ok(Math.abs(before - (p.hull + p.shield) - 10 * RULE.damage) < 1e-9, `took ${(before - p.hull - p.shield).toFixed(2)}`);
  assert.ok(Math.abs(plateBefore - e.dmg.hull - 10 * RULE.takes * 1) < 1e-9, `the plate took ${(plateBefore - e.dmg.hull).toFixed(2)}`);
});

test('a player moving across the line at cruise is clear of their own reflected bolt', () => {
  const { sim, hold } = plate();
  const p = sim.player.dmg, before = p.hull + p.shield;
  const events = shoot(sim, hold, { each: () => { sim.player.flight.position.x += 60 * DT; } });
  assert.ok(!events.some((ev) => ev.type === 'playerHit'));
  assert.equal(p.hull + p.shield, before);
});

test('a rail slug that would pierce on is turned once and pierces nothing behind the plate', () => {
  const { sim, e, hold } = plate();
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -AT - 30));
  dart.stun = 100;
  const dartBefore = dart.dmg.hull + dart.dmg.shield, plateBefore = e.dmg.hull;
  shoot(sim, () => { hold(); dart.flight.position.set(0, 0, -AT - 30); dart.flight.velocity.set(0, 0, 0); }, { pierce: 3, time: 0.5 });
  assert.equal(dart.dmg.hull + dart.dmg.shield, dartBefore, 'the dart behind is untouched');
  assert.ok(Math.abs(plateBefore - e.dmg.hull - 10 * RULE.takes) < 1e-9, 'the plate took one share, once');
});

test("the wing's bolts come back too, as enemy shots, and hurt the wingman who fired", () => {
  const { sim, e, hold } = plate();
  const [w] = landed(sim.callWing({ elite: false }));
  const home = new Vector3(0, 0, 0), aside = new Vector3(60, 0, 0);
  const before = w.dmg.hull + w.dmg.shield;
  shoot(sim, hold, {
    owner: 'wing', time: 1.2,
    each: () => {
      w.flight.position.copy(home); w.flight.velocity.set(0, 0, 0);
      sim.player.flight.position.copy(aside); sim.player.flight.velocity.set(0, 0, 0);
    },
  });
  assert.ok(before - (w.dmg.hull + w.dmg.shield) >= 10 * RULE.damage - 1e-9, `the wingman took ${(before - w.dmg.hull - w.dmg.shield).toFixed(2)}, at least the one shot back (it fires at the plate too)`);
  assert.equal(w.attacker, e.id, 'and holds the plate its attacker');
});

test('a shot that meets a mirror from behind is not turned: the plate takes it as any ship, and it pierces on', () => {
  const { sim, e, hold } = plate();
  const plateBefore = e.dmg.hull;
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -AT + 30));
  dart.stun = 100;
  const dartBefore = dart.dmg.hull + dart.dmg.shield;
  const events = shoot(sim, () => { hold(); dart.flight.position.set(0, 0, -AT + 30); dart.flight.velocity.set(0, 0, 0); }, {
    from: new Vector3(0, 0, -AT - 60), pierce: 3, time: 0.5, each: () => {}, dir: new Vector3(0, 0, 1),
  });
  assert.ok(Math.abs(plateBefore - e.dmg.hull - 10) < 1e-9, `the plate took ${(plateBefore - e.dmg.hull).toFixed(2)}, the whole shot`);
  assert.ok(dart.dmg.hull + dart.dmg.shield < dartBefore, 'it pierced on into the dart beyond');
  let back = 0;
  sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') back++; });
  assert.equal(back, 0, 'nothing turned');
  assert.ok(!events.some((ev) => ev.type === 'playerHit'));
});

test("an enemy's bolt passes a reflector as it would any ship of its own side", () => {
  const { sim, hold } = plate();
  const home = sim.player.flight.position.clone();
  sim.projectiles.spawn({ pos: new Vector3(0, 0, -AT - 40), vel: new Vector3(0, 0, 420), damage: 10, owner: 'enemy', life: 2, radius: 0.6 });
  const events = [];
  for (let t = 0; t < 0.5; t += DT) {
    hold();
    sim.player.flight.position.copy(home);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.ok(events.some((ev) => ev.type === 'playerHit'), 'it flew on through the plate and hit the player');
});

test("a missile hurts a reflector by its full damage, as it would any part", () => {
  const { sim, e, hold } = plate();
  const before = e.dmg.hull;
  sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(0, 0, -AT + 20), vel: new Vector3(0, 0, -200), damage: 40, life: 3, turnRate: 3, speed: 200, target: e, targetId: e.id, owner: 'player' });
  for (let t = 0; t < 0.5; t += DT) { hold(); sim.step(DT, controls(sim)); }
  assert.ok(before - e.dmg.hull >= 40 - 1e-9, `took ${(before - e.dmg.hull).toFixed(1)}`);
});
