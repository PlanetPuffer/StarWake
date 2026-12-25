// The breach (spec docs/superpowers/specs/2026-11-20-flares-and-penetration-design.md): a penetration missile's mark
// that multiplies every hit the player deals to its target.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { applyBreach, breachFactor, createBreach, isBig, stepBreach, structureBig } from '../src/sim/breach.js';
import { BOSS_ARMOR, GUARD_TEARS } from '../src/sim/boss.js';
import { DT, arena, controls, high, inRun, placeAhead, run, settle, shoot, topOf, landed, openRun, openStructures } from './simkit.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

// ---- the record ----

test("a small target's breach lasts until it dies", () => {
  const b = createBreach();
  assert.equal(breachFactor(b), 1);
  assert.equal(applyBreach(b, 1.4, 10, false), true);
  stepBreach(b, 1000);
  assert.equal(breachFactor(b), 1.4);
});

test("a big target's breach runs its time, then shrugs one off for as long", () => {
  const b = createBreach();
  applyBreach(b, 1.5, 10, true);
  stepBreach(b, 9.9);
  assert.equal(breachFactor(b), 1.5);
  stepBreach(b, 0.2);
  assert.equal(breachFactor(b), 1);
  assert.equal(applyBreach(b, 1.6, 14, true), false, 'breached again while shrugging');
  stepBreach(b, 9.7);
  assert.equal(applyBreach(b, 1.6, 14, true), false, 'the shrug ended early');
  stepBreach(b, 0.31);
  assert.equal(applyBreach(b, 1.6, 14, true), true);
  assert.equal(breachFactor(b), 1.6);
});

test('a breach never stacks', () => {
  const b = createBreach();
  applyBreach(b, 1.4, 10, false);
  assert.equal(applyBreach(b, 1.6, 10, false), false);
  assert.equal(breachFactor(b), 1.4);
});

test('big and small read from the data', () => {
  assert.deepEqual(['carrier', 'node', 'flak', 'gunboat', 'leech'].map(isBig), [true, true, true, false, false]);
  assert.deepEqual(['silo', 'mast', 'tank', 'wall'].map(structureBig), [true, false, false, false]);
});

// ---- in the sim: every player damage path ----

/** A `role` parked `ahead` of the player, stunned, with no shield and a deep hull. */
function parked(sim, role, ahead = 150) {
  const e = placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -ahead)), ahead);
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  e.stun = 1e3;
  return e;
}
const lost = (e) => e.dmg.hullMax - e.dmg.hull;
const keep = (sim, e, ahead) => { placeAhead(sim, e, ahead); e.stun = 1e3; };
const aimAt = (sim, e) => e.flight.position.clone().sub(sim.player.flight.position).normalize();
const FACTOR = 1.5;
const mark = (target) => applyBreach(target.breach, FACTOR, 0, false);

/** What `scenario(prep)` costs its target breached over what it costs it plain (`prep` marks the target before any hit). */
function ratio(scenario) {
  const plain = lost(scenario(() => {}));
  assert.ok(plain > 0, 'the scenario never hurt its target');
  return lost(scenario(mark)) / plain;
}

const PATHS = {
  'a primary bolt': (prep) => {
    const sim = arena();
    const e = parked(sim, 'dart', 120);
    prep(e);
    run(sim, 1, () => (keep(sim, e, 120), controls(sim, { fire: true })));
    return e;
  },
  'a seeker missile': (prep) => {
    const sim = arena({ secondaries: [{ id: 'seeker', level: 1 }, null, null] });
    const e = parked(sim, 'gunboat', 250);
    prep(e);
    run(sim, 0.9, () => (keep(sim, e, 250), controls(sim, { secondary: true, aimDir: aimAt(sim, e) })));
    run(sim, 4, () => (keep(sim, e, 250), controls(sim, { aimDir: aimAt(sim, e) })));
    return e;
  },
  'a flak burst': (prep) => {
    const sim = arena({ secondaries: [{ id: 'flak', level: 1 }, null, null] });
    const e = parked(sim, 'gunboat', 120);
    prep(e);
    run(sim, DT, () => (keep(sim, e, 120), controls(sim, { secondary: true })));
    run(sim, 2, () => (keep(sim, e, 120), controls(sim)));
    return e;
  },
  'a mine': (prep) => {
    const sim = arena({ secondaries: [{ id: 'mines', level: 1 }, null, null] });
    const e = parked(sim, 'dart', -25);
    prep(e);
    run(sim, DT, () => (keep(sim, e, -25), controls(sim, { secondary: true })));
    run(sim, 2, () => (keep(sim, e, -25), controls(sim)));
    return e;
  },
  'the lance': (prep) => {
    const sim = arena({ secondaries: [{ id: 'lance', level: 1 }, null, null] });
    const e = parked(sim, 'strafer', 200);
    prep(e);
    run(sim, 1.3, () => (keep(sim, e, 200), controls(sim, { secondary: true, aimDir: aimAt(sim, e) })));
    run(sim, DT, () => (keep(sim, e, 200), controls(sim, { aimDir: aimAt(sim, e) })));
    return e;
  },
  "the drone's bolts": (prep) => {
    const sim = arena({ modules: [{ id: 'drone', level: 1 }] });
    const e = parked(sim, 'dart', 200);
    prep(e);
    run(sim, DT, () => controls(sim));
    run(sim, DT, () => controls(sim, { modules: [true, false] }));
    run(sim, 3, () => (keep(sim, e, 200), controls(sim)));
    return e;
  },
  "the nova's shockwave": (prep) => {
    const sim = arena({ shield: { id: 'nova', level: 1 } });
    sim.invincible = false;
    sim.player.dmg.hull = sim.player.dmg.hullMax = 1e4;
    sim.player.dmg.shield = 1;
    const e = parked(sim, 'dart', 25);
    prep(e);
    sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 5, owner: 'enemy', life: 1, radius: 0.6 });
    run(sim, DT * 3, () => (keep(sim, e, 25), controls(sim)));
    return e;
  },
};

test('every player damage path is multiplied on a breached target', () => {
  for (const [name, scenario] of Object.entries(PATHS)) {
    const r = ratio(scenario);
    assert.ok(Math.abs(r - FACTOR) < 1e-9, `${name}: ×${r}`);
  }
});

/** A tank shot by the player beside a breached-or-not generator and the player: the generator, and the player's loss. */
function tankBlast(prep) {
  const sim = openRun(['tank']);
  const tanks = openStructures(sim, 'tank');
  const near = tanks.filter((t) => Math.hypot(t.x - tanks[0].x, t.z - tanks[0].z) < 50);
  const target = sim.spawnGround('generator', tanks[0].x + 12, tanks[0].z, 3);
  target.dmg.shield = target.dmg.shieldMax = 0;
  target.dmg.hull = target.dmg.hullMax = 1e6;
  prep(target);
  sim.invincible = false;
  const p = sim.player.dmg;
  p.shield = p.shieldMax = 0;
  p.hull = p.hullMax = 1e6;
  shoot(sim, topOf(tanks[0]).add(new Vector3(0, 40, 0)), topOf(tanks[0]), { damage: 100, hold: topOf(near.at(-1)).add(new Vector3(0, 12, 0)) });
  target.playerLoss = p.hullMax - p.hull;
  return target;
}

test("a tank's blast the player set off is multiplied on a breached target, never on the player", () => {
  const plain = tankBlast(() => {}), marked = tankBlast(mark);
  assert.ok(lost(plain) > 0 && plain.playerLoss > 0, 'the blast missed');
  close(lost(marked) / lost(plain), FACTOR);
  close(marked.playerLoss, plain.playerLoss);
});

/** A gunboat sunk into the ground under the player's start for one step: what scraping the ground costs it. */
function scraped(prep) {
  const sim = inRun('rocky', 6, 1);
  const { x, z } = sim.startPoint;
  const e = sim.spawnEnemy('gunboat', new Vector3(x, sim.terrain.surfaceAt(x, z) - 1, z));
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  e.stun = 1e3;
  prep(e);
  sim.player.flight.position.copy(high(sim));
  sim.step(DT, controls(sim));
  return e;
}

test("damage that is not the player's is never multiplied on a breached target", () => {
  assert.equal(ratio(scraped), 1);
});

test('a ward still applies under a breach', () => {
  const sim = arena();
  const e = parked(sim, 'dart', 120);
  applyBreach(e.breach, 1.4, 0, false);
  const d = sim.spawnEnemy('shielder', new Vector3(0, 0, -120));
  const hold = () => { keep(sim, e, 120); placeAhead(sim, d, 120, 30); };
  run(sim, DT, () => (hold(), controls(sim)));
  assert.equal(e.wardedBy, d.id, 'not warded');
  const ev = run(sim, 1, () => (hold(), controls(sim, { fire: true })));
  const hits = ev.filter((v) => v.type === 'hit' && v.targetId === e.id);
  assert.ok(hits.length > 0);
  close(lost(e), hits.length * sim.player.primary.shot.damage * 1.25 * 0.25 * 1.4, 1e-6);
});

test("a segment's hit reaches a breached head boosted", () => {
  const sim = arena();
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -300), 'leviathan'));
  boss.ai.timer = Infinity;
  applyBreach(boss.breach, FACTOR, 10, true);
  const coils = boss.parts.filter((p) => p.role === 'coil');
  const tail = coils[11].flight.position, dir = tail.clone().sub(coils[10].flight.position).normalize();
  const before = boss.dmg.hull + boss.dmg.shield;
  sim.projectiles.spawn({ pos: tail.clone().addScaledVector(dir, 40), vel: dir.clone().multiplyScalar(-800), damage: 40, owner: 'player', life: 1, radius: 0.6, kind: 'slug', pierce: 4, damageKind: 'kinetic' });
  for (let i = 0; i < 12; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); } // light enough to land in full (see staying.js)
  close(before - boss.dmg.hull - boss.dmg.shield, 40 * 0.5 * BOSS_ARMOR * 1.5 * FACTOR, 1e-6);
});

test('a breached structure takes the factor from every player hit', () => {
  const sim = openRun(['silo']);
  sim.invincible = true;
  const silo = openStructures(sim, 'silo')[0];
  applyBreach(silo.breach, FACTOR, 10, true);
  sim.ordnance.spawn({ kind: 'missile', pos: topOf(silo).add(new Vector3(0, 30, 0)), vel: new Vector3(0, -200, 0), damage: 40, life: 1, owner: 'player', damageKind: 'explosive' });
  settle(sim, 20, high(sim));
  close(silo.hpMax - silo.hp, 40 * 1.5 * FACTOR);
});

test("a guard's death tears the same share of its boss as before, breach or not", () => {
  const sim = arena();
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -250)));
  for (const e of sim.enemies) e.stun = 1000;
  applyBreach(boss.breach, 1.6, 10, true);
  const turret = boss.parts.find((p) => p.role === 'deckgun');
  turret.dmg.shield = 0;
  turret.dmg.hull = 1;
  const { hull, hullMax } = boss.dmg;
  const out = turret.mount.up.clone();
  sim.projectiles.spawn({ pos: turret.flight.position.clone().addScaledVector(out, 40), vel: out.clone().negate().multiplyScalar(500), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.3, () => controls(sim));
  assert.equal(turret.alive, false, 'the bolt missed the turret');
  close(boss.dmg.hull, hull - (GUARD_TEARS / 4) * hullMax);
});

test('a timed breach runs down in the sim', () => {
  const sim = arena();
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -250)));
  for (const e of sim.enemies) e.stun = 1000;
  applyBreach(boss.breach, FACTOR, 10, true);
  run(sim, 9.9, () => controls(sim));
  assert.equal(breachFactor(boss.breach), FACTOR);
  run(sim, 0.2, () => controls(sim));
  assert.equal(breachFactor(boss.breach), 1);
});

test('every enemy and breakable structure carries a breach, unbreached', () => {
  const sim = inRun('rocky', 6, 1);
  for (const s of sim.structures) assert.equal(breachFactor(s.breach), 1, s.kind);
  for (const e of sim.enemies) assert.equal(breachFactor(e.breach), 1, e.role);
  assert.ok(sim.structures.length > 0 && sim.enemies.length > 0);
});
