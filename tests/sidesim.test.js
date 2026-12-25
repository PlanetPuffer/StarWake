// Sides in the sim (the sides design, §2): every ship on a side, rivals that target and hurt each other, typed enemy
// fire, each side's lean on its raiders, and the bosses and objectives fenced off from it all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { BOSS_FORMS } from '../src/sim/boss.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, controls, landed, placeAhead, run } from './simkit.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const flying = (side) => shipStats({ ...startingProgress(1), side });

/** A quiet belt sim flying for `side` against `raiders` (the rogues when not given), rocks moved far away. */
function field({ side = null, raiders, seed = 5 } = {}) {
  const sim = createSim({ seed, environment: 'belt', loadout: mergeLoadout({}), ship: flying(side), ...(raiders ? { raiders } : {}) });
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
}

/** An enemy of `role` `ahead` of the player (and `side` to its right), at rest. */
const ahead = (sim, role, dist, side = 0) => placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -dist)), dist, side);

/** An enemy bolt fired for `side` (null: a fenced shooter's) dropping straight onto `e`. */
function boltOn(sim, e, { side, damage = 10, damageKind = null }) {
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -600, 0), damage, owner: 'enemy', life: 0.1, radius: 0.6, damageKind, side });
  return run(sim, DT * 2, () => controls(sim));
}

// ---- Who is on which side ----

test("a sim's raiders fly for its territory's holder (see territory.js), the rogues' with no territory", () => {
  for (const side of [null, ...SIDE_IDS]) assert.equal(field({ side }).raiders, 'rogue', 'no one holds a sim with no sector');
  const held = (territory) => createSim({ seed: 3, sector: { number: 2, boss: 'carrier', hull: null, score: 0, slot: 0, territory } });
  assert.equal(held({ kind: 'rival', sides: ['hegemony'] }).raiders, 'hegemony');
  assert.equal(held({ kind: 'yours', sides: ['compact'] }).raiders, 'compact', "your space's holder is its attacker");
  assert.equal(held({ kind: 'border', sides: ['compact', 'rogue'] }).raiders, 'compact');
});

test("raiders fly for the holder's side and creatures for the Bloom; you, your wing and the freighter for yours", () => {
  const sim = field({ side: 'compact', raiders: 'hegemony' });
  assert.equal(ahead(sim, 'dart', 200).side, 'hegemony');
  assert.equal(ahead(sim, 'leech', 250).side, 'bloom');
  assert.equal(sim.player.side, 'compact');
  assert.equal(sim.player.class, 'light');
  for (const w of sim.callWing()) assert.deepEqual([w.side, w.class], ['compact', 'light']);
  const plain = field();
  assert.deepEqual([plain.player.side, plain.player.class], [null, null], 'unaligned: no side, untyped');
});

test("each side leans its raiders' toughness: the Compact's dart a quarter shield, the Hegemony's armoured, the Bloom's creatures as they are", () => {
  const c = ahead(field({ raiders: 'compact' }), 'dart', 200);
  assert.deepEqual([c.class, c.dmg.hullMax, c.dmg.shieldMax], ['light', 15, 5]);
  const h = ahead(field({ raiders: 'hegemony' }), 'dart', 200);
  assert.deepEqual([h.class, h.dmg.hullMax, h.dmg.shieldMax], ['armoured', 20, 0]);
  const g = ahead(field({ raiders: 'compact' }), 'gunboat', 200);
  assert.deepEqual([g.dmg.hullMax, g.dmg.shieldMax], [105, 95]);
  const leech = ahead(field({ raiders: 'compact' }), 'leech', 200);
  assert.deepEqual([leech.class, leech.dmg.hullMax, leech.dmg.shieldMax], ['creature', ROLE_STATS.leech.hull, 0]);
});

test('a boss, its parts and its fighters are fenced and keep their own toughness', () => {
  const sim = field({ raiders: 'compact' });
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -400), 'carrier'));
  assert.equal(boss.fenced, true);
  assert.deepEqual([boss.dmg.hullMax, boss.dmg.shieldMax], [BOSS_FORMS.carrier[0].hull, ROLE_STATS.carrier.shield]);
  assert.ok(boss.parts.length > 0 && boss.parts.every((p) => p.fenced && p.side === boss.side));
  assert.equal(ahead(sim, 'dart', 200).fenced, false, 'a wave raider is not');
});

test("the Prism's shards are its parts: fenced on its side, structures under their shields, and no rival's foes", () => {
  const sim = field({ raiders: 'hegemony' });
  sim.invincible = true;
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -420), 'prism'));
  boss.ai.beam.timer = Infinity;
  sim.step(DT, controls(sim));
  boss.dmg.hull = 0.29 * boss.dmg.hullMax;
  sim.updateBossPhase();
  sim.step(DT, controls(sim));
  const shards = boss.parts.filter((p) => p.alive && p.role === 'shard');
  assert.ok(shards.length > 0, 'it shatters');
  for (const s of shards) assert.deepEqual([s.side, s.class, s.fenced], ['hegemony', ROLE_STATS.shard.class, true]);
  for (const side of ['compact', 'bloom']) assert.equal(sim.foesOf('enemy', side).filter((e) => e.role === 'shard').length, 0, side);
});

test("a shield drone wards only its own side's ships", () => {
  const sim = field({ raiders: 'compact' });
  const drone = ahead(sim, 'shielder', 300), mate = ahead(sim, 'dart', 300, 15), leech = ahead(sim, 'leech', 300, -15);
  leech.stun = mate.stun = 100;
  run(sim, 0.2, () => controls(sim));
  assert.equal(mate.wardedBy, drone.id);
  assert.equal(leech.wardedBy, null, 'not a Bloom ship');
});

// ---- Typed fire on you ----

test('enemy fire is typed on you by your class: acid strong on a Compact shield, kinetic strong on Hegemony armour, untyped unaligned', () => {
  const onShield = (side) => {
    const sim = field({ side });
    const before = sim.player.dmg.shield;
    boltOn(sim, sim.player, { side: 'bloom', damageKind: 'acid' });
    return before - sim.player.dmg.shield;
  };
  close(onShield('compact'), 15);
  close(onShield(null), 10);
  const onHull = (side) => {
    const sim = field({ side });
    sim.player.dmg.shield = sim.player.dmg.shieldMax = 0;
    const before = sim.player.dmg.hull;
    boltOn(sim, sim.player, { side: 'rogue', damageKind: 'kinetic' });
    return before - sim.player.dmg.hull;
  };
  close(onHull('hegemony'), 12.5);
  close(onHull('compact'), 10);
  close(onHull(null), 10);
});

test("a raider's own fire carries its side's kind and side", () => {
  for (const [raiders, kind] of [['compact', 'energy'], ['hegemony', 'kinetic']]) {
    const sim = field({ raiders });
    sim.invincible = true;
    const d = ahead(sim, 'dart', 120);
    d.flight.quaternion.copy(sim.player.flight.quaternion).invert(); // nose on the player
    let shot = null;
    for (let i = 0; i < 600 && !shot; i++) {
      sim.step(DT, controls(sim));
      sim.projectiles.forEachActive((b) => { if (b.source === d.id) shot = { damageKind: b.damageKind, side: b.side }; });
    }
    assert.deepEqual(shot, { damageKind: kind, side: raiders }, raiders);
  }
});

// ---- Rival fire ----

test("an enemy's fire hurts your side and every rival that is not fenced, never its own side", () => {
  const sim = field({ raiders: 'hegemony' });
  const dart = ahead(sim, 'dart', 200), mate = ahead(sim, 'dart', 220), leech = ahead(sim, 'leech', 260);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -500), 'carrier'));
  const foes = sim.foesOf('enemy', dart.side);
  assert.ok(foes.includes(sim.player) && foes.includes(leech));
  assert.ok(!foes.includes(mate) && !foes.includes(dart), 'never its own side');
  assert.ok(!foes.includes(boss) && boss.parts.every((p) => !foes.includes(p)), 'never a fenced ship');
  assert.deepEqual(sim.foesOf('enemy', null), [sim.player], "a fenced shooter's: your side only");
});

test("a rival killed by another side pays nothing: no score, combo, kill, defeat or drop", () => {
  const sim = field({ raiders: 'hegemony' });
  const leech = ahead(sim, 'leech', 200);
  const ev = boltOn(sim, leech, { side: 'hegemony', damage: 1000, damageKind: 'kinetic' });
  assert.equal(leech.alive, false);
  assert.equal(sim.score, 0);
  assert.equal(sim.kills, 0);
  assert.deepEqual(sim.defeated, {});
  assert.ok(!ev.some((e) => e.type === 'kill'));
  assert.ok(sim.pickups.every((p) => !p.alive), 'no drop');
});

test('rival fire passes its own side and every fenced ship untouched', () => {
  const sim = field({ raiders: 'hegemony' });
  const mate = ahead(sim, 'dart', 200);
  boltOn(sim, mate, { side: 'hegemony', damage: 5 });
  assert.equal(mate.dmg.hull, mate.dmg.hullMax);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -400), 'carrier'));
  const { hull, shield } = boss.dmg;
  boltOn(sim, boss, { side: 'bloom', damage: 5, damageKind: 'acid' });
  assert.deepEqual([boss.dmg.hull, boss.dmg.shield], [hull, shield]);
});

test("a rammer's blast hurts the rivals it reaches, not its own side", () => {
  const sim = field({ raiders: 'hegemony' });
  const leech = ahead(sim, 'leech', 300), mate = ahead(sim, 'dart', 300, 6);
  const rammer = ahead(sim, 'rammer', 300, 3);
  run(sim, DT, () => controls(sim));
  assert.equal(rammer.alive, false, 'it went off on the leech');
  assert.ok(!leech.alive || leech.dmg.hull < leech.dmg.hullMax, 'the leech is hurt');
  assert.equal(mate.dmg.hull, mate.dmg.hullMax, 'its mate is not');
});

// ---- Quarry ----

test('a dart takes the nearest hostile ship of any side for its quarry, still preferring you', () => {
  const sim = field({ raiders: 'hegemony' });
  sim.invincible = true;
  const dart = ahead(sim, 'dart', 300), jelly = ahead(sim, 'jelly', 300, 60);
  run(sim, DT, () => controls(sim));
  assert.equal(dart.ai.quarry, jelly, 'the jelly 60 off against you at 300 (180 as it counts you)');
  const near = field({ raiders: 'hegemony' });
  const d2 = ahead(near, 'dart', 100);
  ahead(near, 'jelly', 100, 80);
  run(near, DT, () => controls(near));
  assert.equal(d2.ai.quarry, near.player, 'you at 100 (60 as it counts you) against the jelly at 80');
});

test('a quarry is never its own side nor fenced, and is re-picked at once when it dies', () => {
  const sim = field({ raiders: 'hegemony' });
  sim.invincible = true;
  const dart = ahead(sim, 'dart', 400);
  ahead(sim, 'dart', 400, 20);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -500), 'carrier'));
  placeAhead(sim, boss, 400, -150);
  run(sim, DT, () => controls(sim));
  assert.equal(dart.ai.quarry, sim.player, 'not its mate, not the boss');
  const leech = ahead(sim, 'leech', 400, 30);
  leech.stun = 100; // it holds still
  run(sim, 2, () => (placeAhead(sim, leech, 400, 30), controls(sim)));
  assert.equal(dart.ai.quarry, leech);
  boltOn(sim, leech, { side: 'hegemony', damage: 1000 });
  assert.equal(leech.alive, false);
  assert.equal(dart.ai.quarry, sim.player, 'it re-picks at once');
});

test("a fenced ship (a boss's fighter, a called pack's) takes no rival for its quarry: it fights only your side", () => {
  const sim = field({ raiders: 'hegemony' });
  sim.invincible = true;
  const [dart] = sim.spawnGroup('dart', new Vector3(0, 0, -600), 1, undefined, undefined, { fenced: true });
  landed(dart);
  placeAhead(sim, dart, 600);
  const leech = ahead(sim, 'leech', 600, 10);
  leech.stun = 100;
  run(sim, 2, () => (placeAhead(sim, leech, 600, 10), controls(sim)));
  assert.equal(dart.fenced, true);
  assert.equal(dart.ai.quarry, sim.player);
});

test('the roles that take no quarry stay on you, rivals or not', () => {
  const sim = field({ raiders: 'hegemony' });
  const sniper = ahead(sim, 'sniper', 300);
  ahead(sim, 'jelly', 300, 20);
  run(sim, DT, () => controls(sim));
  assert.equal(sniper.ai.quarry, undefined);
});
