// The penetration missile (spec docs/superpowers/specs/2026-11-20-flares-and-penetration-design.md): a seeker-like
// lock-on whose light kinetic hit breaches what it hits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { applyBreach, breachFactor, chainLinks, createBreach } from '../src/sim/breach.js';
import { statsFor } from '../src/sim/arsenal.js';
import { createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DT, arena, controls, high, inRun, placeAhead, run, settle, shoot, topOf, landed, openRun, openStructures } from './simkit.js';

const armed = (level = 1) => arena({ secondaries: [{ id: 'penetrator', level }, null, null] });

/** A `role` parked `ahead` of the player, stunned, with no shield and a deep hull. */
function parked(sim, role, ahead = 250) {
  const e = placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -ahead)), ahead);
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  e.stun = 1e3;
  return e;
}
const keep = (sim, e, ahead) => { placeAhead(sim, e, ahead); e.stun = 1e3; };
const aimAt = (sim, e) => e.flight.position.clone().sub(sim.player.flight.position).normalize();
const breaches = (ev) => ev.filter((e) => e.type === 'breach');

/** Lock onto parked `e` and fire: the events of the lock and release, then of the flight. `also` runs each step. */
function fireAt(sim, e, ahead = 250, also = () => {}) {
  const lock = run(sim, 0.95, () => (keep(sim, e, ahead), also(), controls(sim, { secondary: true, aimDir: aimAt(sim, e) })));
  const release = run(sim, DT, () => (keep(sim, e, ahead), also(), controls(sim, { aimDir: aimAt(sim, e) })));
  const flight = run(sim, 4, () => (keep(sim, e, ahead), also(), controls(sim, { aimDir: aimAt(sim, e) })));
  return { lock, release, flight };
}

/** A player penetration missile of `level` dropped onto `at` from 30 above. */
function dropOn(sim, at, level = 1, chain = null) {
  const st = { 1: [20, 1.4, 8], 5: [35, 1.6, 14] }[level];
  sim.ordnance.spawn({
    kind: 'missile', pos: at.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -200, 0), damage: st[0], life: 1, owner: 'player',
    damageKind: 'kinetic', breachFactor: st[1], breachTime: st[2], chain,
  });
}

test('it locks and fires one kinetic missile as the seeker does', () => {
  const sim = armed();
  const e = parked(sim, 'gunboat');
  const { lock, release } = fireAt(sim, e);
  assert.ok(lock.some((v) => v.type === 'lock' && v.targetId === e.id), 'no lock');
  assert.deepEqual(release.filter((v) => v.type === 'missile').map((v) => v.count), [1]);
});

test('its hit deals kinetic damage by the table, unboosted by the breach it makes', () => {
  const sim = armed();
  const e = parked(sim, 'gunboat');
  const { flight } = fireAt(sim, e);
  assert.equal(e.dmg.hullMax - e.dmg.hull, 20 * 1.25, 'kinetic on armour, and only once');
  assert.equal(breachFactor(e.breach), 1.4);
  assert.equal(e.breach.left, Infinity, 'a gunboat is small: breached for good');
  assert.deepEqual(breaches(flight).map((v) => [v.targetId, v.big]), [[e.id, false]]);
});

test('a level-5 missile breaches at its level, and a big target for its breach time', () => {
  const sim = arena({ secondaries: [{ id: 'penetrator', level: 5 }, null, null] });
  const e = parked(sim, 'gunboat');
  fireAt(sim, e);
  assert.equal(breachFactor(e.breach), 1.6);
  const ground = inRun('rocky', 6, 1);
  ground.invincible = true;
  const g = ground.enemies.find((x) => x.role === 'generator');
  dropOn(ground, g.flight.position.clone().add(new Vector3(0, g.radius, 0)), 5);
  const ev = settle(ground, 20, high(ground));
  assert.deepEqual(breaches(ev).map((v) => [v.targetId, v.big]), [[g.id, true]]);
  assert.equal(breachFactor(g.breach), 1.6);
  assert.ok(g.breach.left > 13.5 && g.breach.left <= 14, `left ${g.breach.left}`);
});

test('a hit on a big target that is breached, or shrugging one off, breaches nothing', () => {
  const ground = inRun('rocky', 6, 1);
  ground.invincible = true;
  const g = ground.enemies.find((x) => x.role === 'generator');
  const top = g.flight.position.clone().add(new Vector3(0, g.radius, 0));
  applyBreach(g.breach, 1.4, 10, true);
  dropOn(ground, top);
  assert.equal(breaches(settle(ground, 20, high(ground))).length, 0, 'breached while breached');
  assert.equal(g.breach.factor, 1.4);
  Object.assign(g.breach, { factor: 1, left: 0, shrug: 5, lasted: 10 });
  dropOn(ground, top);
  assert.equal(breaches(settle(ground, 20, high(ground))).length, 0, 'breached while shrugging');
  assert.equal(breachFactor(g.breach), 1);
});

test("a segment's hit breaches the leviathan's head", () => {
  const sim = arena();
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -300), 'leviathan'));
  boss.ai.timer = Infinity;
  const coils = boss.parts.filter((p) => p.role === 'coil');
  const tail = coils[11].flight.position, dir = tail.clone().sub(coils[10].flight.position).normalize();
  sim.ordnance.spawn({
    kind: 'missile', pos: tail.clone().addScaledVector(dir, 40), vel: dir.clone().multiplyScalar(-200), damage: 20, life: 1, owner: 'player',
    damageKind: 'kinetic', breachFactor: 1.4, breachTime: 10,
  });
  const ev = run(sim, 0.4, () => controls(sim));
  assert.deepEqual(breaches(ev).map((v) => v.targetId), [boss.id]);
  assert.equal(breachFactor(boss.breach), 1.4);
  for (const c of coils) assert.equal(breachFactor(c.breach), 1, 'a segment breached');
});

test('it breaches a breakable structure it hits: a mast for good, a silo for its time', () => {
  const sim = openRun(['silo', 'mast']);
  sim.invincible = true;
  const mast = openStructures(sim, 'mast')[0], silo = openStructures(sim, 'silo')[0];
  dropOn(sim, topOf(mast));
  dropOn(sim, topOf(silo));
  const ev = settle(sim, 20, high(sim));
  assert.deepEqual(breaches(ev).map((v) => [v.targetId, v.big]).sort(), [[null, false], [null, true]]);
  assert.equal(mast.breach.left, Infinity);
  assert.equal(breachFactor(mast.breach), 1.4);
  assert.ok(silo.breach.left > 7.5 && silo.breach.left <= 8);
});

test('a hit that kills breaches nothing', () => {
  const sim = armed();
  const e = parked(sim, 'gunboat');
  e.dmg.hull = 5;
  const { flight } = fireAt(sim, e);
  assert.equal(e.alive, false);
  assert.equal(breaches(flight).length, 0);
});

test('cover, rocks and a fallen structure are not breached', () => {
  const sim = openRun(['tank', 'bunker']);
  sim.invincible = true;
  const wall = openStructures(sim, 'wall')[0] ?? openStructures(sim, 'bunker')[0];
  const tank = openStructures(sim, 'tank')[0];
  shoot(sim, topOf(tank).add(new Vector3(0, 40, 0)), topOf(tank), { damage: 100, hold: high(sim) });
  assert.equal(tank.alive, false, 'the tank stood');
  dropOn(sim, topOf(wall));
  dropOn(sim, topOf(tank));
  assert.equal(breaches(settle(sim, 20, high(sim))).length, 0);
  assert.equal(breachFactor(wall.breach), 1);
  assert.equal(breachFactor(tank.breach), 1);

  const belt = createSim({ seed: 5, environment: 'belt', tuning: TUNING_DEFAULTS });
  belt.invincible = true;
  const rock = belt.asteroids.find((a) => a.alive && a.radius > 6);
  belt.ordnance.spawn({
    kind: 'missile', pos: rock.pos.clone().add(new Vector3(0, rock.radius + 30, 0)), vel: new Vector3(0, -200, 0), damage: 20, life: 1,
    owner: 'player', damageKind: 'kinetic', breachFactor: 1.4, breachTime: 10,
  });
  const ev = run(belt, 0.3, () => controls(belt));
  assert.ok(ev.some((v) => v.type === 'ordnanceHit'), 'the missile missed the rock');
  assert.equal(breaches(ev).length, 0);
});

// ---- the chain (the weapons and Nightjar design, §1) ----

test('its levels: ships breached, reach, the links\' factor and the time on a big target', () => {
  const at = (l) => { const s = statsFor('penetrator', l); return [s.chain, s.chainReach, Number(s.breachFactor.toFixed(3)), Number(s.linkFactor.toFixed(3)), s.breachTime]; };
  assert.deepEqual(at(1), [3, 150, 1.4, 1.2, 8]);
  assert.deepEqual(at(3), [5, 200, 1.5, 1.2, 11]);
  assert.deepEqual(at(5), [6, 250, 1.6, 1.2, 14]);
  assert.deepEqual([2, 4].map((l) => statsFor('penetrator', l).chain), [4, 5]);
});

const ship = (x, radius = 5) => ({ radius, flight: { position: new Vector3(x, 0, 0) } });

test('the chain jumps from each link to its nearest, within its reach, up to its count', () => {
  const [first, a, b, c, far] = [ship(0), ship(100), ship(230), ship(360), ship(600)];
  assert.deepEqual(chainLinks(first, [far, c, b, a, first], 5, 150), [a, b, c], 'far is 230 past the last link');
  assert.deepEqual(chainLinks(first, [c, b, a], 2, 150), [a, b]);
  assert.deepEqual(chainLinks(first, [b], 5, 150), [], 'nothing within reach of the first');
});

/** Fire a player missile of `level` at `e`, which is dropped on from just ahead of it: the events. */
function strike(sim, e, level = 1, extra = {}) {
  const st = statsFor('penetrator', level);
  sim.ordnance.spawn({
    kind: 'missile', pos: e.flight.position.clone().add(new Vector3(0, 40, 0)), vel: new Vector3(0, -600, 0), damage: st.damage, life: 1,
    owner: 'player', damageKind: 'kinetic', breachFactor: st.breachFactor, breachTime: st.breachTime, chain: st, ...extra,
  });
  return run(sim, 0.2, () => controls(sim));
}

/** `n` stunned gunboats `gap` apart across the player's front, their shields on. */
function row(sim, n, gap = 100) {
  return Array.from({ length: n }, (_, i) => {
    const e = sim.spawnEnemy('gunboat', new Vector3(i * gap, 0, -300));
    e.arrival = 0;
    e.dmg.hull = e.dmg.hullMax = 1e6;
    e.stun = 1e3;
    return e;
  });
}

test('the ship it hits takes the full breach and each link the lesser, to the level\'s count', () => {
  const sim = arena();
  const ships = row(sim, 8);
  const ev = strike(sim, ships[0]);
  assert.deepEqual(ships.map((e) => breachFactor(e.breach)), [1.4, 1.2, 1.2, 1, 1, 1, 1, 1]);
  assert.deepEqual(breaches(ev).map((v) => [v.targetId, v.link ?? 0, v.fromId ?? null]), [[ships[0].id, 0, null], [ships[1].id, 1, ships[0].id], [ships[2].id, 2, ships[1].id]]);
  const big = arena();
  const eight = row(big, 8);
  strike(big, eight[0], 5);
  assert.deepEqual(eight.map((e) => breachFactor(e.breach)).map((f) => Number(f.toFixed(2))), [1.6, 1.2, 1.2, 1.2, 1.2, 1.2, 1, 1]);
});

test('a ship already breached or shrugging one off is passed over, and a lone ship loses nothing', () => {
  const sim = arena();
  const ships = row(sim, 6, 40);
  applyBreach(ships[1].breach, 1.4, 8, false);
  Object.assign(ships[2].breach, { shrug: 5, lasted: 8 });
  strike(sim, ships[0]);
  assert.deepEqual(ships.map((e) => breachFactor(e.breach)), [1.4, 1.4, 1, 1.2, 1.2, 1]);
  const alone = arena();
  const [only] = row(alone, 1);
  strike(alone, only);
  assert.equal(breachFactor(only.breach), 1.4);
});

test('a hit that kills still chains', () => {
  const sim = arena();
  const ships = row(sim, 3);
  ships[0].dmg.shield = 0;
  ships[0].dmg.hull = 1;
  strike(sim, ships[0]);
  assert.equal(ships[0].alive, false);
  assert.deepEqual(ships.slice(1).map((e) => breachFactor(e.breach)), [1.2, 1.2]);
});

test('it strips the shield of the ship it hits, before its hit, and no link\'s', () => {
  const sim = arena();
  const ships = row(sim, 2);
  assert.ok(ships[0].dmg.shieldMax > 0, 'a gunboat has a shield');
  strike(sim, ships[0]);
  assert.equal(ships[0].dmg.shield, 0);
  assert.equal(ships[0].dmg.hullMax - ships[0].dmg.hull, 20 * 1.25, 'the whole hit lands on armour');
  assert.equal(ships[1].dmg.shield, ships[1].dmg.shieldMax);
});

test('only your missile chains and strips: a wingman\'s breaches its target as before', () => {
  const sim = arena();
  const ships = row(sim, 3);
  strike(sim, ships[0], 1, { owner: 'wing', chain: null });
  assert.deepEqual(ships.map((e) => breachFactor(e.breach)), [1.4, 1, 1]);
  assert.ok(ships[0].dmg.shield > 0 || ships[0].dmg.shieldMax === 0);
});

test('a friendly ship, a wingman and a ship still jumping in are never links', () => {
  const sim = arena();
  const ships = row(sim, 4, 40);
  ships[1].friendly = true;
  ships[2].arrival = 5;
  strike(sim, ships[0]);
  assert.deepEqual(ships.map((e) => breachFactor(e.breach)), [1.4, 1, 1, 1.2]);
});

test('a rival asking quarter is left to your own hand', () => {
  const sim = arena();
  const ships = row(sim, 3, 40);
  ships[1].terms = 'quarter';
  strike(sim, ships[0]);
  assert.deepEqual(ships.map((e) => breachFactor(e.breach)), [1.4, 1, 1.2]);
});

test('a direct hit raises a link to the full breach, on the same time', () => {
  const b = createBreach();
  applyBreach(b, 1.2, 8, true, true);
  b.left = 3;
  assert.equal(applyBreach(b, 1.4, 8, true), true);
  assert.deepEqual([b.factor, b.left], [1.4, 3]);
  assert.equal(applyBreach(b, 1.6, 8, true), false, 'a full breach never stacks');
  const c = createBreach();
  applyBreach(c, 1.2, 8, true, true);
  assert.equal(applyBreach(c, 1.4, 8, true, true), false, 'a link never raises a link');
});

test("a boss's body and parts with hull of their own are links; a part that passes its damage on is not", () => {
  const sim = arena();
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -300), 'leviathan'));
  boss.ai.timer = Infinity;
  run(sim, 0.1, () => controls(sim));
  const near = sim.spawnEnemy('gunboat', boss.flight.position.clone().add(new Vector3(0, boss.radius + 90, 0)));
  near.dmg.hull = near.dmg.hullMax = 1e6;
  near.arrival = 0;
  near.stun = 1e3;
  strike(sim, near, 5);
  assert.equal(breachFactor(boss.breach), 1.2, 'the head is a link');
  for (const p of boss.parts.filter((x) => x.role === 'coil')) assert.equal(breachFactor(p.breach), 1, 'a segment is no link');
});

test('the missile you lock and release chains', () => {
  const sim = armed();
  const e = parked(sim, 'gunboat');
  const beside = [40, 80].map((x) => {
    const o = sim.spawnEnemy('gunboat', e.flight.position.clone().add(new Vector3(x, 0, 0)));
    o.arrival = 0;
    o.stun = 1e3;
    return o;
  });
  fireAt(sim, e, 250, () => beside.forEach((o, i) => { o.flight.position.copy(e.flight.position).x += 40 * (i + 1); o.stun = 1e3; }));
  assert.deepEqual([e, ...beside].map((s) => breachFactor(s.breach)), [1.4, 1.2, 1.2]);
});

test('a ship your fire cannot take (jammed, say) is never a link', () => {
  const sim = arena();
  const ships = row(sim, 4, 40);
  ships[2].jam = 30;
  strike(sim, ships[0]);
  assert.deepEqual(ships.map((e) => breachFactor(e.breach)), [1.4, 1.2, 1, 1.2]);
});

test('it strips no shield from a target your fire cannot take', () => {
  const sim = arena();
  const [e] = row(sim, 1);
  e.jam = 30;
  e.dmg.shield = e.dmg.shieldMax = 500;
  strike(sim, e);
  assert.ok(e.dmg.shield > 400, `shield ${e.dmg.shield}`);
});

test('a missile on a structure breaches it and chains nowhere', () => {
  const sim = openRun(['silo']);
  sim.invincible = true;
  const silo = openStructures(sim, 'silo')[0];
  const near = sim.spawnEnemy('dart', topOf(silo).add(new Vector3(60, 30, 0)));
  near.arrival = 0;
  near.stun = 1e3;
  dropOn(sim, topOf(silo), 1, statsFor('penetrator', 1));
  settle(sim, 20, high(sim));
  assert.ok(breachFactor(silo.breach) > 1);
  assert.equal(breachFactor(near.breach), 1);
});
