import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, createSim } from '../src/sim/world.js';
import { BOSS_ARMOR, GUARD_TEAR, SPACING, along, createTrail, follow, phaseOf } from '../src/sim/boss.js';
import { bossOf } from '../src/sim/run.js';
import { bossBar } from '../src/ui/hud.js';
import { DT, arena, controls } from './simkit.js';
import { pilot } from './bosskit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const total = (d) => d.hull + d.shield;

// ---------- the rotation and the plan ----------

test('from sector 3 the dreadnought, the carrier and the leviathan take turns: the leviathan first ends sector 5', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(bossOf), [
    'carrier', 'carrier', 'dreadnought', 'carrier', 'leviathan', 'dreadnought', 'carrier', 'leviathan', 'dreadnought', 'carrier', 'leviathan',
  ]);
});

test('a leviathan plan is a serpent or an eel: a head with eyes and jaws, 12 body segments tapering to the tail, nodes on four of them', () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'leviathan');
    designs.add(p.design);
    assert.ok(p.parts.some((x) => x.kind === 'jaw'), 'jaws');
    assert.ok(p.parts.filter((x) => x.kind === 'core').length >= 2, 'glowing eyes');
    assert.equal(p.guns.length, 0);
    assert.equal(p.body.length, 12);
    const sizes = p.body.map((b) => b.size);
    assert.ok(Math.abs(sizes[0] - 0.6) < 1e-9 && Math.abs(sizes[11] - 0.3) < 1e-9, `tapers ${sizes[0]} → ${sizes[11]}`);
    for (let i = 1; i < 12; i++) assert.ok(sizes[i] < sizes[i - 1], 'each segment smaller than the one before');
    assert.deepEqual(p.nodes, [2, 5, 8, 11]);
  }
  assert.deepEqual([...designs].sort(), ['eel', 'serpent']);
});

test('a body segment can be planned at a given radius', () => {
  const p = planShip(createRng(4), 'coil', 7.25);
  assert.equal(p.radius, 7.25);
  assert.ok(Math.max(...p.parts.map((x) => Math.hypot(...x.pos) + Math.max(...x.size) / 2)) <= 7.25 + 1e-9);
});

// ---------- the trail ----------

test('a trail starts straight behind the head; a point along it is that far back, facing the head', () => {
  const flight = { position: new Vector3(10, 0, 0), quaternion: new Quaternion() }; // nose -Z, so the trail runs +Z
  const trail = createTrail(flight, 100);
  const p = new Vector3(), dir = new Vector3();
  along(trail, flight.position, 40, p, dir);
  assert.ok(p.distanceTo(new Vector3(10, 0, 40)) < 1e-9, `at ${p.toArray()}`);
  assert.ok(dir.distanceTo(new Vector3(0, 0, -1)) < 1e-9, 'facing the head');
});

test('the body follows the head\'s path: after the head flies a quarter circle, a point 40 back lies on that circle', () => {
  const flight = { position: new Vector3(0, 0, 0), quaternion: new Quaternion() };
  const trail = createTrail(flight, 100);
  const R = 100; // the head flies a circle of radius R round (R, 0, 0), starting at the origin heading -Z
  const head = new Vector3();
  for (let k = 1; k <= 400; k++) {
    const a = (k / 400) * (Math.PI / 2);
    head.set(R - R * Math.cos(a), 0, -R * Math.sin(a));
    follow(trail, head);
  }
  const p = new Vector3(), dir = new Vector3();
  along(trail, head, 40, p, dir);
  const a = Math.PI / 2 - 40 / R; // 40 back along the arc
  const expected = new Vector3(R - R * Math.cos(a), 0, -R * Math.sin(a));
  assert.ok(p.distanceTo(expected) < 2, `${p.toArray().map(Math.round)} vs ${expected.toArray().map(Math.round)}`);
});

// ---------- the fight ----------

/** A quiet arena with a leviathan 300 ahead of the player; the player is mortal, with a deep hull and no shield. */
function lairArena({ seed = 5, at = new Vector3(0, 0, -300) } = {}) {
  const sim = arena({}, {}, seed);
  const boss = sim.spawnBoss(at, 'leviathan');
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 10000;
  d.shield = d.shieldMax = 0;
  return { sim, boss };
}

test('a leviathan arrives with 12 segments laid behind its head, tapering, and a node riding on four of them', () => {
  const { sim, boss } = lairArena();
  const coils = boss.parts.filter((p) => p.role === 'coil'), nodes = boss.parts.filter((p) => p.role === 'node');
  assert.equal(coils.length, 12);
  assert.equal(nodes.length, 4);
  for (let i = 1; i < 12; i++) assert.ok(coils[i].radius < coils[i - 1].radius);
  assert.ok(Math.abs(coils[0].radius - 0.6 * boss.radius) < 1e-9);
  for (const [k, i] of [2, 5, 8, 11].entries()) {
    assert.ok(nodes[k].flight.position.distanceTo(coils[i].flight.position) < coils[i].radius * 1.5, `node ${k} rides segment ${i}`);
  }
  assert.equal(bossBar(sim).name, 'LEVIATHAN');
  assert.equal(bossBar(sim).armored, true);
});

test('as the leviathan weaves, its body stays joined: each segment its spacing behind the one before, no gaps and no bunching', () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  const start = boss.flight.position.clone();
  let lo = Infinity, hi = 0;
  for (let i = 0; i < 20 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    const coils = boss.parts.filter((p) => p.role === 'coil');
    let prev = boss.flight.position;
    for (const c of coils) {
      const gap = c.flight.position.distanceTo(prev) / (SPACING * c.radius); // a chord of the trail: a little short on a bend
      lo = Math.min(lo, gap);
      hi = Math.max(hi, gap);
      prev = c.flight.position;
    }
  }
  assert.ok(boss.flight.position.distanceTo(start) > 100, 'it moved');
  assert.ok(hi <= 1.001 && lo >= 0.9, `gaps from ${lo.toFixed(3)} to ${hi.toFixed(3)} spacings`);
});

/** Fire a bolt of `damage` down onto `at` and let it land. */
function shoot(sim, at, damage) {
  const up = new Vector3(0, 1, 0);
  sim.projectiles.spawn({ pos: at.clone().addScaledVector(up, 40), vel: up.clone().multiplyScalar(-800), damage, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 6; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
}

test('a hit on a segment passes half to the head (armoured while a node stands) and never kills the segment', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity; // no charge
  const coil = boss.parts.filter((p) => p.role === 'coil')[0];
  const before = total(boss.dmg), coilBefore = total(coil.dmg);
  shoot(sim, coil.flight.position, 100);
  assert.ok(Math.abs(before - total(boss.dmg) - 100 * 0.5 * BOSS_ARMOR) < 1e-6, `the head took ${before - total(boss.dmg)}`);
  assert.equal(total(coil.dmg), coilBefore);
  assert.equal(coil.alive, true);
});

test('a rail slug fired down the body hurts the head once, as the first segment it meets', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const coils = boss.parts.filter((p) => p.role === 'coil');
  const tail = coils[11].flight.position, dir = tail.clone().sub(coils[10].flight.position).normalize();
  const before = total(boss.dmg);
  sim.projectiles.spawn({ pos: tail.clone().addScaledVector(dir, 40), vel: dir.clone().multiplyScalar(-800), damage: 100, owner: 'player', life: 1, radius: 0.6, kind: 'slug', pierce: 4 });
  for (let i = 0; i < 12; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(Math.abs(before - total(boss.dmg) - 100 * 0.5 * BOSS_ARMOR) < 1e-6, `the head took ${before - total(boss.dmg)}`);
});

test('a blast on the body hurts the head once, by the segment it lands hardest on', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const coil = boss.parts.filter((p) => p.role === 'coil')[5];
  const before = total(boss.dmg);
  sim.ordnance.spawn({ kind: 'flak', pos: coil.flight.position.clone(), vel: new Vector3(0, 0, -1), damage: 30, blast: 30, fuse: 0, life: 0.001, owner: 'player' });
  for (let i = 0; i < 3; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(Math.abs(before - total(boss.dmg) - 30 * 0.5 * BOSS_ARMOR) < 1e-6, `the head took ${before - total(boss.dmg)}`);
});

test('the body nudges the player aside without hurting them', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const coil = boss.parts.filter((p) => p.role === 'coil')[3], p = sim.player;
  const out = new Vector3(0, 1, 0), reach = p.radius * 0.8;
  p.flight.position.copy(coil.flight.position).addScaledVector(out, coil.radius + reach - 1);
  p.flight.velocity.copy(out).multiplyScalar(-30); // flying into the body
  const hull = total(p.dmg);
  sim.step(DT, controls(sim));
  assert.equal(total(p.dmg), hull, 'no crash damage');
  assert.ok(p.flight.position.distanceTo(coil.flight.position) > coil.radius + reach - 1, 'pushed out');
});

test('the body never pushes the player into a hulk: the hulk has the last word', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const coil = boss.parts.filter((p) => p.role === 'coil')[3], p = sim.player;
  const out = new Vector3(0, 1, 0), reach = p.radius * 0.8;
  p.flight.position.copy(coil.flight.position).addScaledVector(out, coil.radius + reach - 1);
  p.flight.velocity.set(0, 0, 0);
  const hulk = { pos: p.flight.position.clone().addScaledVector(out, 10 + reach - 1), radius: 10, alive: true, hp: Infinity };
  sim.obstacleGrid.insert(hulk, hulk.pos, hulk.radius);
  sim.step(DT, controls(sim));
  assert.ok(p.flight.position.distanceTo(hulk.pos) >= hulk.radius + reach - 1e-6, 'outside the hulk');
});

test('the head breaks the rocks it flies through', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity && a.radius < 6);
  rock.pos.copy(boss.flight.position);
  sim.obstacleGrid.clear();
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  sim.step(DT, controls(sim));
  assert.equal(rock.alive, false);
});

test('each node destroyed breaches 12% of the head; with all four gone the head takes full damage', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const max = boss.dmg.hullMax;
  for (const [k, n] of boss.parts.filter((p) => p.role === 'node').entries()) {
    const before = boss.dmg.hull;
    n.dmg.hull = 1;
    shoot(sim, n.flight.position, 10);
    assert.equal(n.alive, false, `node ${k} blew`);
    assert.ok(Math.abs(before - boss.dmg.hull - GUARD_TEAR * max) < 1e-6, `node ${k} breached ${before - boss.dmg.hull}`);
  }
  assert.equal(bossBar(sim).armored, false);
  const before = total(boss.dmg);
  shoot(sim, boss.flight.position, 100);
  assert.ok(Math.abs(before - total(boss.dmg) - 100) < 1e-6, `took ${before - total(boss.dmg)}`);
});

test('the leviathan charges when its cooldown is up: announced, boosting, it bites once for 30 and weaves again for its phase\'s cooldown', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = 0;
  const hull = sim.player.dmg.hull;
  const events = [];
  let boosted = false, bitAt = -1;
  for (let i = 0; i < 6 / DT; i++) {
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    const ev = sim.drainEvents();
    events.push(...ev);
    boosted ||= boss.flight.boosting;
    if (bitAt < 0 && ofType(ev, 'leviathanBite').length) bitAt = i;
  }
  assert.equal(ofType(events, 'leviathanCharge').length, 1);
  assert.ok(boosted, 'it boosted');
  assert.equal(ofType(events, 'leviathanBite').length, 1);
  assert.ok(bitAt >= 0);
  assert.ok(Math.abs(hull - sim.player.dmg.hull - 30 * sim.difficulty.damage) < 1e-6, `took ${hull - sim.player.dmg.hull}`);
  assert.equal(boss.ai.mode, 'weave');
  assert.ok(boss.ai.timer > phaseOf(boss).cooldown - 6 && boss.ai.timer <= phaseOf(boss).cooldown, `cooldown ${boss.ai.timer}`);
});

test('the cooldown after a charge shortens by phase: 7 s, 5.5 s, 4.5 s; the range it weaves at closes in', () => {
  const { sim, boss } = lairArena();
  sim.invincible = true;
  const seen = [1, 2, 3].map((phase) => {
    boss.phase = phase;
    boss.ai.mode = 'charge';
    boss.ai.timer = DT / 2; // the charge runs out this step
    sim.step(DT, controls(sim));
    sim.drainEvents();
    assert.equal(boss.ai.mode, 'weave');
    return [Math.round((boss.ai.timer + DT) * 100) / 100, phaseOf(boss).range];
  });
  assert.deepEqual(seen, [[7, 220], [5.5, 200], [4.5, 160]]);
});

test('in phase 3 its charge sheds three spores from its tail', () => {
  const { sim, boss } = lairArena();
  boss.phase = 3;
  boss.ai.timer = 0;
  const tail = boss.parts.filter((p) => p.role === 'coil')[11];
  let spores = [];
  for (let i = 0; i < 60 && spores.length === 0; i++) {
    sim.step(DT, controls(sim));
    if (ofType(sim.drainEvents(), 'leviathanCharge').length) spores = sim.enemies.filter((e) => e.role === 'spore');
  }
  assert.equal(spores.length, 3);
  for (const s of spores) assert.ok(s.flight.position.distanceTo(tail.flight.position) < tail.radius * 3, 'from its tail');
});

test('the leviathan breaks the rocks its body passes through', () => {
  const { sim, boss } = lairArena();
  boss.ai.timer = Infinity;
  const coil = boss.parts.filter((p) => p.role === 'coil')[3];
  const rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity && a.radius < 6);
  rock.pos.copy(coil.flight.position);
  sim.obstacleGrid.clear();
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  sim.step(DT, controls(sim));
  assert.equal(rock.alive, false);
});

// ---------- the boss stage ----------

/** A run of sector `n`, its waves skipped, up to its boss's arrival (invincible). */
function stageSim(n, seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: n } });
  sim.invincible = true;
  const events = [];
  for (let w = 0; w < sim.waveTotal; w++) {
    for (let i = 0; i < Math.round(((w === 0 ? ARRIVE_TIME : BREATHER) + 0.1) / DT); i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
    sim.skipWave();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  for (let i = 0; i < Math.round((BOSS_DELAY + 0.1) / DT); i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return { sim, events };
}

test('sector 5 ends with a leviathan, named in its warning and its clear', () => {
  const { sim, events } = stageSim(5);
  assert.deepEqual(ofType(events, 'bossWarning').map((e) => e.role), ['leviathan']);
  assert.equal(sim.boss?.role, 'leviathan');
  sim.skipWave();
  const ev = [];
  for (let i = 0; i < 3; i++) { sim.step(DT, controls(sim)); ev.push(...sim.drainEvents()); }
  assert.deepEqual(ofType(ev, 'sectorClear').map((e) => e.role), ['leviathan']);
  assert.equal(ofType(ev, 'gateOpen').length, 1);
  assert.equal(sim.enemies.filter((e) => e.alive).length, 0, 'its body and nodes go with it');
});

test('the leviathan fight ends: a pilot that shoots the nodes, then the head, brings a sector-5 leviathan down', () => {
  for (const seed of [1, 2, 3]) {
    const { sim } = stageSim(5, seed);
    assert.equal(sim.boss?.role, 'leviathan');
    let opened = false;
    for (let i = 0; i < 420 / DT && !opened; i++) {
      sim.step(DT, pilot(sim));
      opened = ofType(sim.drainEvents(), 'gateOpen').length > 0;
    }
    assert.ok(opened, `seed ${seed}: the leviathan still flies`);
  }
});
