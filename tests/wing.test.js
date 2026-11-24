// Allies, part 1: wingmen and the beacon. A wingman fights its own attacker first, then hunts (your target a nudge),
// and flies with you only with nothing to fight; enemies that take a quarry turn on a wingman near them; nothing of
// either side's hurts the other; allies' kills score a quarter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { DT, arena, controls, run } from './simkit.js';
import { createRng } from '../src/core/rng.js';
import { SHIPS, SHIP_IDS } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { difficulty } from '../src/sim/run.js';
import { ATTACKER_TIME, TEMPER, WING_HULL, WING_SHIELD, planArrival } from '../src/sim/wing.js';

const at = (v) => [v.x, v.y, v.z].map((x) => Math.round(x * 1000) / 1000);
const flying = (sim) => sim.enemies.filter((e) => e.alive && !e.grounded).map((e) => [e.role, ...at(e.flight.position)]);

// ---- With no wing, nothing changes: the enemies' paths for a seed, pinned from before the wing ----

test('with no wing, a sector\'s enemies fly in space exactly as before', () => {
  const sim = createSim({ seed: 11, environment: 'belt', sector: { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  for (let i = 0; i < 60 * 20; i++) sim.step(DT, controls(sim));
  assert.deepEqual(flying(sim), [
    ['dart', -50.588, 1.264, -866.1], ['dart', -11.248, 1.12, -889.957], ['dart', -14.503, 4.741, -880.482],
    ['strafer', -104.123, 52.205, -822.494], ['barbshell', 253.906, 121.683, 96.923], ['barbshell', -113.903, -49.111, 271.15],
    ['dart', 35.969, -0.999, -975.393], ['dart', -38.171, -1.24, -975.484],
  ]);
});

test('with no wing, a surface\'s fliers pull up exactly as before', () => {
  const sim = createSim({ seed: 3, environment: 'belt', surface: { biome: 'rocky' }, sector: { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  for (let i = 0; i < 60 * 20; i++) sim.step(DT, controls(sim));
  assert.deepEqual(flying(sim), [
    ['mimic', -583.41, 55.606, 501.114], ['mimic', 596.786, 46.035, -733.633], ['strafer', -67.172, 382.942, -980.752],
    ['spore', 8.366, 299.601, -750.324], ['gunboat', 101.225, 244.9, -351.801], ['spore', 86.6, 158.385, -649.46],
  ]);
});

test('with no wing, the roles that take a quarry fly and fire at you exactly as before', () => {
  const sim = createSim({ seed: 7, environment: 'belt' });
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1e6;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  for (const [role, x, y, z] of [['frigate', 0, 0, -300], ['rammer', 100, 0, -250], ['gunboat', -150, 30, -200], ['strafer', 60, -40, -280], ['dart', -60, 10, -320]]) {
    sim.spawnEnemy(role, new Vector3(x, y, z));
  }
  let hits = 0;
  for (let i = 0; i < 60 * 12; i++) {
    sim.step(DT, controls(sim));
    hits += sim.drainEvents().filter((e) => e.type === 'playerHit').length;
  }
  assert.equal(hits, 9);
  assert.deepEqual(flying(sim), [
    ['frigate', 239.965, -236.204, -130.435], ['gunboat', 222.241, -0.131, -375.587], ['strafer', -10.457, 67.544, -525.325], ['dart', -17.102, 5.842, -541.576],
  ]);
});

// ---- A wing in a quiet arena ----

/** A quiet belt sim with no sector (rocks moved far off), the player invincible unless `mortal`, and a wing called in. */
function winged({ mortal = false, seed = 5, sector = null } = {}) {
  const sim = createSim({ seed, environment: 'belt', ...(sector ? { sector } : {}) });
  sim.invincible = !mortal;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  const wing = sim.callWing();
  return { sim, wing };
}

/** Hold ship `s` at `pos`, at rest, facing -z. */
const hold = (s, [x, y, z]) => {
  s.flight.position.set(x, y, z);
  s.flight.velocity.set(0, 0, 0);
  s.flight.quaternion.set(0, 0, 0, 1);
  return s;
};

/** A stunned dart at `pos` with a deep hull and no shield, held still. */
function sittingDart(sim, pos) {
  const e = hold(sim.spawnEnemy('dart', new Vector3(...pos)), pos);
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 1000;
  e.stun = 100;
  return e;
}

/** A bolt of `owner`'s straight down through `ship` from just above it. */
const boltDown = (sim, ship, owner, extra = {}) => sim.projectiles.spawn({
  pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 3, 0)), vel: new Vector3(0, -420, 0), damage: 20, owner, life: 1, radius: 0.6, ...extra,
});

test('a beacon wing is two wingmen, each in its own ship, beside you', () => {
  const { sim, wing } = winged();
  assert.equal(wing.length, 2);
  assert.deepEqual(sim.wing, wing);
  for (const w of wing) {
    assert.equal(w.alive, true);
    assert.equal(w.wing, true);
    assert.ok(w.flight.position.distanceTo(sim.player.flight.position) < 100);
    assert.ok(w.dmg.hull > 0 && w.dmg.shield > 0);
  }
  assert.notEqual(wing[0].callsign, wing[1].callsign);
});

// ---- Friend and foe ----

test('your bolts pass through a wingman, and a wingman\'s pass through you', () => {
  const { sim, wing: [w] } = winged({ mortal: true });
  hold(w, [0, 0, -60]);
  const hull = w.dmg.hull, shield = w.dmg.shield;
  boltDown(sim, w, 'player');
  boltDown(sim, sim.player, 'wing');
  sim.step(DT, controls(sim));
  assert.equal(w.dmg.hull, hull);
  assert.equal(w.dmg.shield, shield);
  assert.equal(sim.player.dmg.shield, sim.player.dmg.shieldMax);
});

test('your blasts and your nova never touch a wingman', () => {
  const { sim, wing: [w] } = winged({ mortal: true });
  hold(w, [0, 0, -20]);
  const shield = w.dmg.shield;
  sim.ordnance.spawn({ kind: 'mine', pos: new Vector3(0, 0, -22), vel: new Vector3(), damage: 50, blast: 30, fuse: 40, arm: 0, life: 5, owner: 'player' });
  sittingDart(sim, [0, 0, -25]); // sets the mine off beside the wingman
  sim.step(DT, controls(sim));
  assert.ok(sim.drainEvents().some((e) => e.type === 'burst'));
  assert.equal(w.dmg.shield, shield);
});

test('enemy bolts hurt a wingman, and it learns who shot it', () => {
  const { sim, wing: [w] } = winged();
  hold(w, [0, 0, -60]);
  const dart = sittingDart(sim, [200, 0, -60]);
  const shield = w.dmg.shield;
  boltDown(sim, w, 'enemy', { source: dart.id });
  sim.step(DT, controls(sim));
  assert.ok(w.dmg.shield < shield);
  assert.equal(w.attacker, dart.id);
});

test('an enemy bolt carries the id of the ship that fired it', () => {
  const sim = createSim({ seed: 7, environment: 'belt' });
  sim.invincible = true;
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -150));
  const sources = new Set();
  for (let i = 0; i < 60 * 4; i++) {
    sim.step(DT, controls(sim));
    sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') sources.add(b.source); });
  }
  assert.deepEqual([...sources], [dart.id]);
});

// ---- The beacon ----

/** A quiet arena carrying `count` beacons, selected. */
function beaconed(count = 2) {
  const sim = arena();
  sim.player.consumables = [{ id: 'beacon', count }];
  sim.player.pick = 0;
  return sim;
}
/** One step with F pressed; returns its events. */
const press = (sim) => run(sim, DT, () => controls(sim, { useConsumable: true }));
const typed = (events, type) => events.filter((e) => e.type === type);

test('the beacon on F brings a wing for 40 s and spends one; pressed again while it is out, it is refused and spends nothing', () => {
  const sim = beaconed();
  const ev = press(sim);
  assert.deepEqual(typed(ev, 'consumable'), [{ type: 'consumable', id: 'beacon', amount: 40 }]);
  assert.equal(typed(ev, 'wingIn').length, 2);
  assert.equal(sim.wing.length, 2);
  assert.ok(sim.wing.every((w) => w.beacon));
  assert.deepEqual(sim.player.consumables, [{ id: 'beacon', count: 1 }]);
  assert.deepEqual(typed(press(sim), 'consumableRefused'), [{ type: 'consumableRefused', id: 'beacon', reason: 'wing' }]);
  assert.equal(sim.wing.length, 2);
  assert.deepEqual(sim.player.consumables, [{ id: 'beacon', count: 1 }]);
});

test('the beacon is refused at the gate and on the way down, where the fight is over', () => {
  const gate = beaconed();
  gate.phase = 'gate';
  gate.gate = { pos: new Vector3(0, 0, -5000), normal: new Vector3(0, 0, 1), radius: 30 };
  assert.deepEqual(typed(press(gate), 'consumableRefused'), [{ type: 'consumableRefused', id: 'beacon', reason: 'phase' }]);
  const down = createSim({ seed: 11, sector: { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, planet: true, stage: 'space' } });
  down.invincible = true;
  run(down, 60, (i) => {
    if (i % 60 === 0 && down.phase !== 'descend') down.killAllEnemies();
    return controls(down);
  });
  assert.equal(down.phase, 'descend');
  down.player.consumables = [{ id: 'beacon', count: 1 }];
  down.player.pick = 0;
  assert.deepEqual(typed(press(down), 'consumableRefused'), [{ type: 'consumableRefused', id: 'beacon', reason: 'phase' }]);
  assert.equal(gate.wing.length + down.wing.length, 0);
});

test('a beacon wing breaks off 5 s before its 40 s are up, then warps out, and the beacon may be used again', () => {
  const sim = beaconed();
  const ids = press(sim).filter((e) => e.type === 'wingIn').map((e) => e.id);
  assert.equal(typed(run(sim, 34.9, () => controls(sim)), 'wingLeaving').length, 0);
  assert.equal(typed(run(sim, 0.2, () => controls(sim)), 'wingLeaving').length, 1);
  const ev = run(sim, 5, () => controls(sim));
  assert.deepEqual(typed(ev, 'wingOut').map((e) => e.id), ids);
  assert.deepEqual(typed(ev, 'despawn').map((e) => e.id), ids);
  assert.deepEqual([sim.wing.length, sim.beacon], [0, null]);
  assert.equal(typed(press(sim), 'consumable').length, 1);
});

test('a wingman shot down is gone; with the whole beacon wing down, the beacon may be used again', () => {
  const sim = beaconed();
  press(sim);
  sim.invincible = true;
  for (const w of sim.wing) boltDown(sim, w, 'enemy', { damage: 1e6 });
  const ev = run(sim, DT, () => controls(sim));
  assert.equal(typed(ev, 'wingDown').length, 2);
  assert.equal(sim.wing.length, 0);
  assert.equal(typed(press(sim), 'consumable').length, 1);
});

// ---- Who they are ----

test('a wingman\'s ship is drawn evenly from every player ship, and a callsign and a favourite spot never repeat in a wing', () => {
  const counts = Object.fromEntries(SHIP_IDS.map((id) => [id, 0]));
  const rng = createRng(42);
  for (let i = 0; i < 900; i++) {
    const arrival = planArrival(rng, 4);
    for (const w of arrival) counts[w.ship]++;
    assert.equal(new Set(arrival.map((w) => w.callsign)).size, 4);
    assert.equal(new Set(arrival.map((w) => w.temper.spot)).size, 4);
  }
  for (const id of SHIP_IDS) assert.ok(Math.abs(counts[id] - 1200) < 100, `${id}: ${counts[id]} of 3600`);
});

test('two wingmen\'s temperaments differ, each inside its ranges, and a second arrival takes the spots and callsigns left', () => {
  const { sim, wing: [a, b] } = winged();
  for (const key of ['roam', 'repick', 'linger']) {
    assert.notEqual(a.temper[key], b.temper[key], key);
    for (const w of [a, b]) assert.ok(w.temper[key] >= TEMPER[key][0] && w.temper[key] <= TEMPER[key][1], key);
  }
  const more = sim.callWing();
  assert.equal(sim.wing.length, 4);
  assert.equal(more.length, 2);
  assert.equal(new Set(sim.wing.map((w) => w.temper.spot)).size, 4);
  assert.equal(new Set(sim.wing.map((w) => w.callsign)).size, 4);
  assert.equal(sim.callWing().length, 0, 'at most four out');
});

test('calling a wing shifts no other draw: the sim\'s own stream goes on as without it', () => {
  const plain = createSim({ seed: 9, environment: 'belt' });
  const called = createSim({ seed: 9, environment: 'belt' });
  called.callWing();
  for (let i = 0; i < 5; i++) assert.equal(called.rng.next(), plain.rng.next());
});

test('a wingman flies its ship\'s stock flight numbers, and its hull grows at half the enemies\' rate', () => {
  const { wing } = winged({ sector: { number: 7, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  for (const w of wing) {
    assert.equal(w.params.maxSpeed, TUNING_DEFAULTS.maxSpeed * SHIPS[w.shipId].speed);
    assert.equal(w.params.yawRate, TUNING_DEFAULTS.yawRate * SHIPS[w.shipId].turn);
    assert.equal(w.dmg.hullMax, WING_HULL * (1 + (difficulty(7).hull - 1) / 2));
    assert.equal(w.dmg.shieldMax, WING_SHIELD);
  }
});

// ---- How a wingman fights ----

/**
 * A quiet arena, you held at the centre facing -z, a sitting dart at each of `darts`, one step for your guns to pick a
 * target, then a wing called with its first wingman at `at`. Returns the sim, that wingman and the darts.
 */
function fight(at, darts) {
  const sim = arena();
  hold(sim.player, [0, 0, 0]);
  const es = darts.map((pos) => sittingDart(sim, pos));
  sim.step(DT, controls(sim));
  const [w] = sim.callWing();
  hold(w, at);
  return { sim, w, es };
}
/** Step `seconds` holding you and the darts still. */
const holding = (sim, seconds, es, also = () => {}) => run(sim, seconds, () => {
  hold(sim.player, [0, 0, 0]);
  for (const e of es) e.flight.velocity.set(0, 0, 0);
  also();
  return controls(sim);
});

test('the nudge: a hunting wingman picks your target over an enemy as near', () => {
  const { sim, w, es: [b, a] } = fight([150, 0, -150], [[0, 0, -300], [300, 0, 0]]);
  assert.equal(sim.player.target, b);
  holding(sim, DT, [a, b]);
  assert.equal(w.mind.doing, 'hunt');
  assert.equal(w.mind.foe, b);
});

test('the nudge is only a nudge: a wingman near another enemy fights that one, not your far target', () => {
  const { sim, w, es: [b, a] } = fight([280, 0, -20], [[0, 0, -300], [300, 0, 0]]);
  assert.equal(sim.player.target, b);
  holding(sim, DT, [a, b]);
  assert.equal(w.mind.foe, a);
});

test('a wingman turns on the enemy that shot it, over your target', () => {
  const { sim, w, es: [b, a] } = fight([0, 0, -120], [[0, 0, -300], [300, 0, -120]]);
  holding(sim, 1, [a, b]);
  assert.equal(w.mind.foe, b);
  boltDown(sim, w, 'enemy', { source: a.id });
  holding(sim, 1.1, [a, b]);
  assert.equal(w.mind.doing, 'attacker');
  assert.equal(w.mind.foe, a);
  holding(sim, ATTACKER_TIME + 1.1, [a, b], () => { w.attackedAt = Math.min(w.attackedAt, sim.time - ATTACKER_TIME - 0.5); });
  assert.equal(w.mind.doing, 'hunt', 'its attacker forgotten after a while, it hunts again');
});

test('a wingman flies with you only with no enemy in its roam, and turns to hunt one that comes into it', () => {
  const { sim, wing } = winged();
  const far = sittingDart(sim, [0, 0, -1300]);
  run(sim, 6, () => {
    far.flight.velocity.set(0, 0, 0);
    return controls(sim);
  });
  for (const w of wing) {
    assert.equal(w.mind.doing, 'escort');
    assert.ok(w.flight.position.distanceTo(sim.player.flight.position) < 150, `${w.callsign} strayed`);
  }
  const near = sittingDart(sim, [0, 0, -250]);
  run(sim, 1.1, () => {
    near.flight.velocity.set(0, 0, 0);
    return controls(sim);
  });
  for (const w of wing) assert.deepEqual([w.mind.doing, w.mind.foe], ['hunt', near]);
});

test('a wingman never hunts a hidden enemy, and leaves an ace that is neither your target nor its attacker', () => {
  const { sim, wing } = winged();
  const hidden = sittingDart(sim, [0, 0, -200]);
  hidden.hidden = true;
  const ace = sittingDart(sim, [100, 0, 200]); // behind you, so never your target
  ace.ace = 'VEX';
  sim.armKit(ace, { primary: null, secondaries: [], level: 3 });
  run(sim, 1.1, () => controls(sim));
  for (const w of wing) assert.equal(w.mind.doing, 'escort');
  boltDown(sim, wing[0], 'enemy', { source: ace.id });
  run(sim, 1.1, () => controls(sim));
  assert.deepEqual([wing[0].mind.doing, wing[0].mind.foe], ['attacker', ace], 'an ace that shot it is fair');
});

test('a wingman diving on an enemy low over a surface clears the ground, and leaves the ground targets alone', () => {
  const sim = createSim({ seed: 4, surface: { biome: 'rocky' } });
  sim.invincible = true;
  const wing = sim.callWing();
  const t = sim.terrain;
  const spot = [0, 0, -400];
  spot[1] = t.surfaceAt(0, -400) + 6;
  const low = sittingDart(sim, spot);
  const flak = sim.spawnGround('flak', 60, -350);
  let gap = Infinity;
  run(sim, 12, () => {
    hold(low, spot);
    assert.ok(wing.every((w) => w.mind.foe !== flak), 'it went for a ground target');
    for (const w of wing) {
      const p = w.flight.position;
      gap = Math.min(gap, p.y - t.surfaceAt(p.x, p.z) - w.radius);
    }
    return controls(sim);
  });
  assert.ok(wing.some((w) => w.mind.foe === low), 'it went for the low dart');
  assert.ok(gap > 0, `it touched the ground: ${gap.toFixed(2)}`);
  for (const w of wing) assert.equal(w.dmg.hull, w.dmg.hullMax, `${w.callsign} hit the ground`);
});
