// Consumables, part 3: drops. Elites, aces, derelicts and salvage drop consumables from their own stream, the boss
// delivers one straight into the carry, and a drop with no room in the carry goes to the stock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import {
  ARRIVE_TIME, BOSS_DELAY, BREATHER, DERELICT_SUPPLY, DROP_LIFE, ELITE_SUPPLY, MAGNET, SALVAGE_SUPPLY, createSim,
} from '../src/sim/world.js';
import { CONSUMABLE_IDS } from '../src/sim/arsenal.js';
import { BASE_SHIP, launchCarry, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, endRun, foldLeg, routeCards, sectorOptions } from '../src/sim/run.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { forwardOf } from '../src/sim/flight.js';
import { addOne, carryRefusal } from '../src/sim/consumables.js';
import { DT, arena, breakRock, controls, run } from './simkit.js';

// ---- Room in the carry ----

const caps = { kinds: 3, each: 3 };
const carry = (...pairs) => pairs.map(([id, count]) => ({ id, count }));

test('a kind carried has room under the cap of each; at the cap it is full', () => {
  assert.equal(carryRefusal(carry(['repairkit', 2]), 'repairkit', caps), null);
  assert.equal(carryRefusal(carry(['repairkit', 3]), 'repairkit', caps), 'full');
});

test('a kind not carried has room while a kind slot is free; with every slot taken there is none', () => {
  assert.equal(carryRefusal(carry(), 'scanner', caps), null);
  assert.equal(carryRefusal(carry(['repairkit', 3], ['shieldcell', 3]), 'scanner', caps), null);
  assert.equal(carryRefusal(carry(['repairkit', 1], ['shieldcell', 1], ['overcharge', 1]), 'scanner', caps), 'slots');
  assert.equal(carryRefusal(carry(['repairkit', 1]), 'scanner', { kinds: 1, each: 4 }), 'slots');
});

test('adding one raises a carried kind in place, and a new kind joins at the end', () => {
  const c = carry(['repairkit', 1], ['scanner', 2]);
  addOne(c, 'scanner', caps);
  assert.deepEqual(c, carry(['repairkit', 1], ['scanner', 3]));
  addOne(c, 'overcharge', caps);
  assert.deepEqual(c, carry(['repairkit', 1], ['scanner', 3], ['overcharge', 1]));
});

// ---- Today's drops, unchanged for a seed ----

/** A sector-3 sim of `seed` (invincible) with `twist`. */
const sectorSim = (seed, twist = null) => {
  const sim = createSim({ seed, environment: 'belt', sector: { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist } });
  sim.invincible = true;
  return sim;
};
const ofType = (events, type) => events.filter((e) => e.type === type);
const at = (pos) => [pos.x, pos.y, pos.z].map((v) => Math.round(v * 10) / 10);
const drops = (events) => ofType(events, 'drop').map((d) => [d.kind, ...at(d.pos)]);
const clearPickups = (sim) => { for (const p of sim.pickups) p.alive = false; };

/** A dart `ahead` of the ship, held still, made an elite or an ace (`rank`) or left plain, and killed by a player bolt; the step's events. */
function kill(sim, rank = 'plain', ahead = 80) {
  const f = sim.player.flight;
  const dir = forwardOf(f.quaternion, new Vector3());
  const e = sim.spawnEnemy('dart', f.position.clone().addScaledVector(dir, ahead));
  e.stun = 100;
  e.flight.velocity.set(0, 0, 0);
  if (rank !== 'plain') {
    if (rank === 'ace') e.ace = 'VEX';
    sim.armKit(e, { primary: null, secondaries: [], level: rank === 'ace' ? 3 : 1 });
  }
  sim.projectiles.spawn({ pos: e.flight.position.clone().addScaledVector(dir, -4), vel: dir.clone().multiplyScalar(300), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, controls(sim));
  assert.equal(e.alive, false);
  return sim.drainEvents();
}

/** Seed 3's sector: 60 kills, every fourth an elite and every seventh an ace; each kill's drops. */
function killDrops(twist = null) {
  const sim = sectorSim(3, twist);
  const out = [];
  for (let i = 0; i < 60; i++) {
    out.push(...drops(kill(sim, i % 7 === 6 ? 'ace' : i % 4 === 3 ? 'elite' : 'plain')));
    clearPickups(sim);
  }
  return out;
}

/** Every derelict of wreck fields of seeds 1–5 broken by the player; their drops. */
function derelictDrops(twist = null) {
  const out = [];
  for (let seed = 1; seed <= 5; seed++) {
    const sim = createSim({ seed, environment: 'wrecks', sector: twist ? { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist } : null });
    sim.invincible = true;
    for (const a of sim.asteroids.filter((r) => r.satellite)) {
      out.push(...drops(breakRock(sim, a)));
      clearPickups(sim);
    }
  }
  return out;
}

/** Seed 3's salvage field flown idle for 120 s; the salvage that drifted in. */
function salvageDrops() {
  const sim = sectorSim(3, 'salvage');
  const events = run(sim, 120, () => controls(sim));
  return drops(events.filter((e) => e.type !== 'drop' || e.salvage));
}

// Pinned from the sim before consumables dropped (main at 55b9432), in a plain sector and in a salvage field.
const TODAY = {
  kills: [
    ['hull',0,0,-81.1], ['credits',0,0,-81.7], ['hull',0,0,-82.8], ['credits',0,0,-83.4], ['credits',0,0,-84],
    ['credits',0,0,-85.1], ['credits',0,0,-86.2], ['credits',0,0,-86.8], ['credits',0,0,-87.4], ['credits',0,0,-87.9],
    ['credits',0,0,-88.5], ['credits',0,0,-89.1], ['credits',0,0,-90.2], ['credits',0,0,-90.8], ['credits',0,0,-91.3],
    ['credits',0,0,-93], ['credits',0,0,-95.3], ['credits',0,0,-97.6], ['credits',0,0,-98.7], ['credits',0,0,-99.3],
    ['credits',0,0,-99.8], ['hull',0,0,-101], ['credits',0,0,-102.1], ['credits',0,0,-103.2], ['credits',0,0,-104.4],
    ['credits',0,0,-106.1], ['credits',0,0,-106.6], ['credits',0,0,-107.2], ['credits',0,0,-108.9],
    ['credits',0,0,-110], ['credits',0,0,-111.2], ['credits',0,0,-112.3], ['credits',0,0,-112.9],
    ['credits',0,0,-113.4],
  ],
  derelicts: [
    ['hull',559.6,151.6,-59.2], ['credits',411.9,-172.9,-370.3], ['hull',780.4,142.2,19.9],
    ['credits',521.4,82.2,-430.9], ['credits',657.4,87.6,209.7], ['credits',-212.5,24.7,-336.7],
    ['credits',-320.1,4.2,-125.7], ['hull',-560,-174.3,-58.7], ['hull',-227.4,-252.5,395.5],
    ['credits',-363.3,-179,528.9], ['credits',-421.7,-246,298.9], ['credits',-307.4,-261.3,-86],
    ['credits',-304.3,-208.3,240.3], ['credits',-299.6,153.7,-257.9], ['credits',-421.8,-316.1,191.2],
    ['credits',201.7,210.8,126], ['hull',113.7,283.3,-405.6], ['credits',248.5,280.5,46.1], ['credits',60.4,30.4,234],
    ['hull',-240.9,268.3,-380.3], ['credits',-429.4,-224,363.5], ['hull',165.1,58.8,481.8],
    ['hull',-414.9,-119.3,249.9], ['hull',99.3,264.4,-72.2], ['hull',467.4,114.9,-344.1], ['hull',582.2,155.1,-46.8],
    ['hull',177.9,-377,290.5], ['credits',166.6,-114.2,331.6], ['credits',-224.7,-351.4,-365.9],
    ['credits',-391.9,15.9,-28.1], ['credits',514.9,-130.6,363.9], ['credits',-497.2,-269.3,-237.9],
    ['credits',476.2,-194,105.9], ['hull',178.1,-137.9,-604.5], ['credits',-500.4,-372.6,-351.8],
    ['credits',653.9,-276,463], ['credits',-344.6,-252.8,-318.4],
  ],
  salvage: [
    ['credits',11.4,-63.4,-376], ['credits',53,-33.1,-454.7], ['credits',-39.6,-23,-618.5],
    ['credits',-22,42.5,-974.9], ['hull',-29,88.2,-1139.6], ['hull',-66.7,-70.3,-1344.5], ['credits',-26,-51,-1460.5],
    ['credits',-55.8,40.6,-1459.3], ['hull',35.6,79,-1306.3], ['credits',-87.9,-39.5,-1158.2],
    ['credits',52.4,78.2,-964.7], ['hull',-91.1,-20.7,-704.8], ['credits',-27.5,81.5,-564.4],
    ['credits',75.7,-51.1,-257.1], ['credits',-62.5,-41.6,-171.9], ['credits',64.9,-23.9,133.3],
    ['credits',-63.7,79.3,336.1], ['credits',53.4,73.7,462.3], ['credits',79.8,-60,756.2],
  ],
  salvageKills: [
    ['credits',0,0,-80], ['hull',0,0,-81.1], ['credits',0,0,-81.7], ['hull',0,0,-82.8], ['credits',0,0,-83.4],
    ['credits',0,0,-84], ['credits',0,0,-84.5], ['hull',0,0,-85.1], ['credits',0,0,-86.2], ['hull',0,0,-86.8],
    ['credits',0,0,-87.4], ['hull',0,0,-87.9], ['credits',0,0,-88.5], ['hull',0,0,-89.1], ['credits',0,0,-89.6],
    ['hull',0,0,-90.2], ['credits',0,0,-90.8], ['credits',0,0,-91.3], ['credits',0,0,-93], ['credits',0,0,-94.2],
    ['credits',0,0,-94.7], ['credits',0,0,-95.3], ['credits',0,0,-96.4], ['credits',0,0,-97.6], ['hull',0,0,-98.7],
    ['credits',0,0,-99.3], ['credits',0,0,-99.8], ['hull',0,0,-101], ['credits',0,0,-102.1], ['credits',0,0,-102.7],
    ['credits',0,0,-103.2], ['credits',0,0,-104.4], ['credits',0,0,-106.1], ['credits',0,0,-106.6],
    ['credits',0,0,-107.2], ['credits',0,0,-108.3], ['credits',0,0,-108.9], ['hull',0,0,-110], ['credits',0,0,-110.6],
    ['credits',0,0,-111.2], ['hull',0,0,-112.3], ['hull',0,0,-112.9], ['credits',0,0,-113.4],
  ],
  salvageDerelicts: [
    ['hull',559.6,151.6,-59.2], ['credits',411.9,-172.9,-370.3], ['hull',780.4,142.2,19.9],
    ['credits',521.4,82.2,-430.9], ['credits',657.4,87.6,209.7], ['credits',-212.5,24.7,-336.7],
    ['hull',-371.9,-60.1,-193.1], ['credits',242.6,-50.9,159], ['hull',592.3,139.1,4], ['hull',767.6,-8,-28.7],
    ['credits',242.8,108.5,134.4], ['hull',272.6,70.1,28.5], ['credits',-320.1,4.2,-125.7],
    ['hull',-560,-174.3,-58.7], ['hull',-227.4,-252.5,395.5], ['credits',-363.3,-179,528.9],
    ['credits',-421.7,-246,298.9], ['credits',-307.4,-261.3,-86], ['credits',-304.3,-208.3,240.3],
    ['credits',-299.6,153.7,-257.9], ['credits',-421.8,-316.1,191.2], ['credits',-529.6,27,131.5],
    ['hull',-314.6,-340.4,495.2], ['hull',-472.2,-138.5,142.8], ['credits',-260.4,122.9,-429.7],
    ['hull',-455.8,-168.3,176.1], ['credits',124.1,12.3,573.1], ['credits',-285.5,-300.7,431.9],
    ['credits',-341.9,-0.9,-387.9], ['credits',-195,-249.9,483.8], ['credits',201.7,210.8,126],
    ['hull',113.7,283.3,-405.6], ['credits',248.5,280.5,46.1], ['credits',60.4,30.4,234],
    ['hull',-240.9,268.3,-380.3], ['credits',-429.4,-224,363.5], ['hull',165.1,58.8,481.8],
    ['hull',-414.9,-119.3,249.9], ['hull',99.3,264.4,-72.2], ['hull',25.5,249.8,-116.7],
    ['credits',-39.5,-22.1,-570.9], ['credits',-300.9,-198.8,449.9], ['credits',-402.9,-238.3,388.9],
    ['credits',663.1,-141,353.6], ['credits',73.7,14.7,-227.3], ['credits',548.8,-38.8,336.1],
    ['credits',-379.1,-145.2,302.2], ['credits',326.5,247.7,96.3], ['hull',467.4,114.9,-344.1],
    ['hull',582.2,155.1,-46.8], ['hull',177.9,-377,290.5], ['credits',166.6,-114.2,331.6],
    ['credits',-224.7,-351.4,-365.9], ['credits',-391.9,15.9,-28.1], ['credits',554.7,150.8,-250.9],
    ['hull',-370.1,-552.5,-214.2], ['hull',-690.9,-311.7,-95.3], ['credits',-561.8,26.2,-64.7],
    ['credits',113,-438.6,246.2], ['credits',108.1,-174.6,105.2], ['credits',514.9,-130.6,363.9],
    ['credits',-497.2,-269.3,-237.9], ['credits',476.2,-194,105.9], ['hull',178.1,-137.9,-604.5],
    ['credits',-500.4,-372.6,-351.8], ['credits',653.9,-276,463], ['credits',-344.6,-252.8,-318.4],
    ['credits',575,-124.7,99.1], ['credits',31.6,-0.8,-490.3], ['hull',-519,-288,-376.8],
    ['credits',648.4,-252.3,91.2], ['credits',347.6,-150.4,-633.4], ['credits',380.9,-12.2,-171.9],
    ['credits',54.4,38.1,-502.9],
  ],
};

test("a kill's drops are today's: every plain kill's and every elite's chip, where and as before, in a salvage field too", () => {
  assert.deepEqual(killDrops().filter(([kind]) => kind !== 'consumable'), TODAY.kills);
  assert.deepEqual(killDrops('salvage').filter(([kind]) => kind !== 'consumable'), TODAY.salvageKills);
});

test("a derelict's drop is today's, but for a chip turned into a consumable, in a salvage field too", () => {
  for (const [now, today] of [[derelictDrops(), TODAY.derelicts], [derelictDrops('salvage'), TODAY.salvageDerelicts]]) {
    assert.equal(now.length, today.length);
    now.forEach(([kind, ...pos], i) => {
      const [was, ...wasAt] = today[i];
      assert.deepEqual(pos, wasAt);
      assert.ok(kind === was || (kind === 'consumable' && was === 'credits'), `derelict ${i}: ${kind}, was ${was}`);
    });
  }
});

test('the salvage that drifts in is today\'s, where and when it was, but for a piece turned into a consumable', () => {
  const now = salvageDrops();
  assert.equal(now.length, TODAY.salvage.length);
  now.forEach(([kind, ...pos], i) => {
    const [was, ...wasAt] = TODAY.salvage[i];
    assert.deepEqual(pos, wasAt);
    assert.ok(kind === was || kind === 'consumable', `salvage ${i}: ${kind}, was ${was}`);
  });
});

// ---- The odds, over many seeds ----

const share = (n, of) => n / of;
const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) < tol, `${what}: ${got.toFixed(3)} against ${want.toFixed(3)}`);
const consumableDrops = (events) => ofType(events, 'drop').filter((d) => d.kind === 'consumable');

/** `sectorSim` with its rocks moved far off, so nothing stands between the guns and a kill. */
const openSim = (seed, twist = null) => {
  const sim = sectorSim(seed, twist);
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
};

/** Over seeds 1–40 of `twist`'s sector, 16 kills of `rank` each: the share that dropped a consumable. */
function killOdds(rank, twist = null) {
  let kills = 0, dropped = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const sim = openSim(seed, twist);
    for (let i = 0; i < 16; i++) {
      const found = consumableDrops(kill(sim, rank));
      assert.ok(found.length <= 1, 'a kill dropped two consumables');
      kills++;
      dropped += found.length;
      clearPickups(sim);
    }
  }
  return share(dropped, kills);
}

test('an elite or an ace drops a consumable 1 time in 3 beside its chip, a plain kill never', () => {
  assert.equal(ELITE_SUPPLY, 1 / 3);
  near(killOdds('elite'), 1 / 3, 0.06, 'elites');
  near(killOdds('ace'), 1 / 3, 0.06, 'aces');
  assert.equal(killOdds('plain'), 0);
  const events = [];
  const sim = sectorSim(2);
  for (let i = 0; i < 30; i++) {
    events.push(...kill(sim, 'elite'));
    clearPickups(sim);
  }
  assert.equal(ofType(events, 'drop').filter((d) => d.kind === 'credits').length, 30, 'an elite always drops its chip');
});

test('in a salvage field an elite or an ace drops one 2 times in 3', () => {
  near(killOdds('elite', 'salvage'), 2 / 3, 0.06, 'elites');
  near(killOdds('ace', 'salvage'), 2 / 3, 0.06, 'aces');
});

/** Every derelict of wreck fields of seeds 1–60 (`twist`'s sector, or none) broken by the player: each one's drop. */
function derelictKinds(twist = null) {
  const kinds = [];
  for (let seed = 1; seed <= 60; seed++) {
    const sim = createSim({ seed, environment: 'wrecks', sector: twist ? { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist } : null });
    sim.invincible = true;
    for (const a of sim.asteroids.filter((r) => r.satellite)) {
      const found = ofType(breakRock(sim, a), 'drop');
      assert.equal(found.length, 1, 'a derelict left not one drop');
      kinds.push(found[0].kind);
      clearPickups(sim);
    }
  }
  return kinds;
}
const shareOf = (kinds, kind) => share(kinds.filter((k) => k === kind).length, kinds.length);

test('a quarter of derelicts drop a consumable, in place of a chip: a hull patch still one time in three', () => {
  assert.equal(DERELICT_SUPPLY, 3 / 8);
  const kinds = derelictKinds();
  assert.ok(kinds.length > 300, `${kinds.length} derelicts`);
  near(shareOf(kinds, 'consumable'), 1 / 4, 0.06, 'consumables');
  near(shareOf(kinds, 'hull'), 1 / 3, 0.06, 'hull patches');
});

test('in a salvage field half of derelicts drop a consumable', () => {
  const kinds = derelictKinds('salvage');
  near(shareOf(kinds, 'consumable'), 1 / 2, 0.06, 'consumables');
  near(shareOf(kinds, 'hull'), 1 / 3, 0.06, 'hull patches');
});

test('one piece of salvage in six drifts in as a consumable', () => {
  assert.equal(SALVAGE_SUPPLY, 1 / 6);
  const kinds = [];
  for (let seed = 1; seed <= 60; seed++) {
    const sim = sectorSim(seed, 'salvage');
    for (let i = 0; i < 600; i++) { // 150 s in quarter-second steps: the salvage keeps its own clock
      sim.step(0.25, controls(sim));
      for (const d of ofType(sim.drainEvents(), 'drop')) if (d.salvage) kinds.push(d.kind);
    }
  }
  assert.ok(kinds.length > 1200, `${kinds.length} pieces of salvage`);
  near(shareOf(kinds, 'consumable'), 1 / 6, 0.04, 'consumables');
});

test('a dropped consumable is any kind, evenly', () => {
  const items = [];
  for (let seed = 1; seed <= 30; seed++) {
    const sim = openSim(seed, 'salvage');
    for (let i = 0; i < 20; i++) {
      for (const d of consumableDrops(kill(sim, 'ace'))) items.push(d.item);
      clearPickups(sim);
    }
  }
  assert.ok(items.length > 300, `${items.length} drops`);
  for (const id of CONSUMABLE_IDS) near(shareOf(items, id), 1 / CONSUMABLE_IDS.length, 0.06, id);
});

// ---- Where a dropped consumable goes ----

/** An arena carrying `consumables` (`[[id, count]]`), the first selected. */
function carrying(consumables) {
  const sim = arena();
  sim.player.consumables = carry(...consumables);
  sim.player.pick = 0;
  return sim;
}
/** A consumable pickup of `item` in a free slot at `pos` (the ship's, by default), at rest with a full life. */
function inject(sim, item, pos = sim.player.flight.position) {
  const p = sim.pickups.find((x) => !x.alive);
  Object.assign(p, { kind: 'consumable', item, alive: true, life: DROP_LIFE, salvage: false });
  p.pos.copy(pos);
  p.vel.set(0, 0, 0);
  return p;
}
/** A consumable pickup of `item` on the ship, collected this step; the step's pickup events. */
function pickUp(sim, item) {
  inject(sim, item);
  sim.step(DT, controls(sim));
  return ofType(sim.drainEvents(), 'pickup');
}
const counts = (sim) => sim.player.consumables.map(({ id, count }) => [id, count]);

test('a consumable picked up joins the carry under its cap, or takes a free kind slot at the end; the selection stays', () => {
  const sim = carrying([['repairkit', 1], ['scanner', 2]]);
  sim.player.pick = 1;
  assert.deepEqual(pickUp(sim, 'scanner'), [{ type: 'pickup', kind: 'consumable', item: 'scanner', stowed: false }]);
  assert.deepEqual(counts(sim), [['repairkit', 1], ['scanner', 3]]);
  pickUp(sim, 'overcharge');
  assert.deepEqual(counts(sim), [['repairkit', 1], ['scanner', 3], ['overcharge', 1]]);
  assert.equal(sim.player.pick, 1);
  assert.deepEqual(sim.stowed, {});
  const none = carrying([]);
  pickUp(none, 'shieldcell');
  assert.deepEqual(counts(none), [['shieldcell', 1]]);
  assert.equal(none.player.pick, 0);
});

test('a full carry sends a consumable picked up to the stock: its kind at the cap, or every kind slot taken', () => {
  const sim = carrying([['repairkit', 3], ['shieldcell', 1], ['overcharge', 2]]);
  assert.deepEqual(pickUp(sim, 'repairkit'), [{ type: 'pickup', kind: 'consumable', item: 'repairkit', stowed: true }]);
  pickUp(sim, 'scanner');
  pickUp(sim, 'scanner');
  assert.deepEqual(counts(sim), [['repairkit', 3], ['shieldcell', 1], ['overcharge', 2]], 'the carry changed');
  assert.deepEqual(sim.stowed, { repairkit: 1, scanner: 2 });
});

test("the ship's carry caps decide the room", () => {
  const sim = createSim({ seed: 5, environment: 'belt', ship: { ...BASE_SHIP, carry: { kinds: 1, each: 4 } } });
  sim.invincible = true;
  sim.player.consumables = carry(['repairkit', 3]);
  pickUp(sim, 'repairkit');
  pickUp(sim, 'scanner');
  assert.deepEqual(counts(sim), [['repairkit', 4]]);
  assert.deepEqual(sim.stowed, { scanner: 1 });
});

test('a consumable pickup is pulled in by the magnet, and fades like any drop', () => {
  const sim = carrying([]);
  const f = sim.player.flight;
  inject(sim, 'scanner', f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), MAGNET * 0.8));
  assert.equal(ofType(run(sim, 3, () => controls(sim)), 'pickup').length, 1, 'the magnet never brought it in');
  assert.deepEqual(counts(sim), [['scanner', 1]]);
  const far = carrying([]);
  const p = inject(far, 'scanner', far.player.flight.position.clone().add(new Vector3(0, 400, 0)));
  run(far, DROP_LIFE + 0.1, () => controls(far));
  assert.equal(p.alive, false, 'it never faded');
  assert.deepEqual(counts(far), []);
});

// ---- The boss's delivery ----

/** Skip `sim`'s waves to its boss and down it; the events from the boss going down through the next half second. */
function downBoss(sim) {
  for (let w = 0; w < sim.waveTotal; w++) {
    run(sim, (w === 0 ? ARRIVE_TIME : BREATHER) + 0.1, () => controls(sim));
    sim.skipWave();
    run(sim, DT, () => controls(sim));
  }
  run(sim, BOSS_DELAY + 0.1, () => controls(sim));
  assert.ok(sim.boss, 'the boss arrived');
  sim.skipWave();
  return run(sim, 0.5, () => controls(sim));
}

test('the boss delivers one consumable straight into the carry as the sector clears: no pickup to chase', () => {
  const ids = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const sim = sectorSim(seed);
    sim.player.consumables = carry(['repairkit', 1]);
    const events = downBoss(sim);
    const supply = ofType(events, 'supply');
    assert.equal(supply.length, 1, 'not one delivery');
    assert.equal(supply[0].stowed, false);
    ids.add(supply[0].id);
    const types = events.map((e) => e.type);
    assert.ok(types.indexOf('sectorClear') < types.indexOf('supply'), 'delivered before the clear');
    assert.equal(consumableDrops(events).length, 0, 'the boss dropped a pickup');
    const held = sim.player.consumables;
    assert.equal(held.reduce((n, c) => n + c.count, 0), 2, 'the carry did not gain it');
    assert.ok(held.some((c) => c.id === supply[0].id));
  }
  assert.ok(ids.size >= 3, `only ${[...ids]} delivered`);
});

test("the boss's delivery goes to the stock when the carry is full", () => {
  const sim = sectorSim(4);
  sim.player.consumables = carry(...CONSUMABLE_IDS.slice(0, 3).map((id) => [id, 3]));
  const [supply] = ofType(downBoss(sim), 'supply');
  assert.equal(supply.stowed, true);
  assert.deepEqual(sim.stowed, { [supply.id]: 1 });
});

test("the boss of a planet sector's orbit leg delivers too; a debug boss, which clears nothing, delivers nothing", () => {
  const orbit = createSim({ seed: 6, environment: 'belt', sector: { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, planet: true, stage: 'orbit' } });
  orbit.invincible = true;
  run(orbit, BOSS_DELAY + 2, () => controls(orbit));
  assert.ok(orbit.boss, 'the boss never came');
  orbit.skipWave();
  assert.equal(ofType(run(orbit, 0.5, () => controls(orbit)), 'supply').length, 1);

  const sim = arena();
  sim.spawnBoss(undefined, 'carrier');
  assert.ok(sim.boss, 'no debug boss');
  sim.phase = 'boss';
  sim.skipWave();
  assert.equal(sim.boss, null);
  assert.equal(ofType(run(sim, 0.5, () => controls(sim)), 'supply').length, 0);
});

// ---- Stowed, through the run to the stock ----

test('what was stowed crosses warps and legs, and banks into the stock with the run, dying included', () => {
  const progress = { ...startingProgress(1), stock: { repairkit: 5, scanner: 1 } };
  let run = createRun(9, launchCarry(progress, mergeLoadout({ consumables: ['repairkit', null, null] })));
  assert.deepEqual(run.stowed, {});
  const first = createSim(sectorOptions(run));
  first.invincible = true;
  assert.deepEqual(pickUp(first, 'repairkit').map((e) => e.stowed), [true], 'the launch filled the kind');
  run = advanceRun(run, first, routeCards(run)[0]);
  assert.deepEqual(run.stowed, { repairkit: 1 });
  assert.deepEqual(createSim(sectorOptions(run)).stowed, {}, "a sector's sim stows afresh");

  const second = createSim(sectorOptions(run));
  second.invincible = true;
  pickUp(second, 'repairkit');
  run = foldLeg(run, second, 'surface');
  assert.deepEqual(run.stowed, { repairkit: 2 });

  const last = createSim(sectorOptions(run));
  last.invincible = true;
  last.player.consumables = carry(['repairkit', 3], ['shieldcell', 3], ['overcharge', 3]);
  pickUp(last, 'scanner');
  for (const alive of [true, false]) {
    last.player.alive = alive;
    const banked = endRun(run, last, progress).progress.stock;
    // 5 kits less the 3 taken, the 3 left, the 2 stowed before; the shield and overcharge cells picked up; 1 scanner and the stowed one
    assert.deepEqual(banked, { repairkit: 7, scanner: 2, shieldcell: 3, overcharge: 3 }, `alive ${alive}`);
  }
});
