// Allies, part 1: wingmen and the beacon. A wingman fights its own attacker first, then hunts (your target a nudge),
// and flies with you only with nothing to fight; enemies that take a quarry turn on a wingman near them; nothing of
// either side's hurts the other; allies' kills score a quarter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ACE_POINTS, ARRIVE_TIME, BOSS_DELAY, BREATHER, ELITE_POINTS, POINTS, createSim } from '../src/sim/world.js';
import { bountyFor } from '../src/sim/twists.js';
import { ROGUE_BOUNTY } from '../src/sim/sides.js';
import { BOSS_CLEAR_SHARE, bossPay } from '../src/sim/bosspay.js';
import { ALLY_COLOR, RIMMED_FINISHES, TYPE_COLORS } from '../src/gen/palettes.js';
import { ALLY_ARROW_RANGE, rosterLayout, rosterRows } from '../src/ui/hud.js';
import { DT, arena, controls, dartAhead, inRun, landed, placeAhead, run, topOf, openRun, openStructures } from './simkit.js';
import { solidContact } from '../src/sim/boss.js';
import { createRng } from '../src/core/rng.js';
import { SHIPS, SHARED_SHIPS } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { advanceRun, createRun, difficulty, foldLeg, routeCards, sectorOptions } from '../src/sim/run.js';
import { ATTACKER_TIME, CROWD, LEASH, NUDGE, SWITCH, TEMPER, WING_GUN, WING_HULL, WING_SHIELD, planArrival } from '../src/sim/wing.js';
import { newsSaid } from './messagekit.js';

const at = (v) => [v.x, v.y, v.z].map((x) => Math.round(x * 1000) / 1000);
const flying = (sim) => sim.enemies.filter((e) => e.alive && !e.grounded).map((e) => [e.role, ...at(e.flight.position)]);

// ---- With no wing, nothing changes: the enemies' paths for a seed, pinned from before the wing ----

test('with no wing, a sector\'s enemies fly in space exactly as before', () => {
  const sim = createSim({ seed: 11, environment: 'belt', sector: { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  for (let i = 0; i < 60 * 20; i++) sim.step(DT, controls(sim));
  // Re-pinned when raiders came to wear their side's look (the sides design, §2 and §4): the first pack's darts, in
  // their side's hulls, steer round each other a little differently; and again when a sector no one holds came to be
  // the rogues' (territory, §3), in the rogues' hulls.
  assert.deepEqual(flying(sim), [
    ['dart', -50.597, 1.162, -866.048], ['dart', -11.158, 1.05, -891.319], ['dart', -14.834, 4.972, -881.406],
    ['strafer', -104.123, 52.205, -822.494], ['barbshell', 253.906, 121.683, 96.923], ['barbshell', -113.903, -49.111, 271.15],
    ['dart', 35.969, -0.999, -975.393], ['dart', -38.171, -1.24, -975.484],
  ]);
});

test('with no wing, a surface\'s fliers pull up exactly as before', () => {
  const sim = createSim({ seed: 3, environment: 'belt', surface: { biome: 'rocky', airfield: false }, sector: { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  for (let i = 0; i < 60 * 20; i++) sim.step(DT, controls(sim));
  // Re-pinned when the ground guns came to turn and fire only on their aim, so their spread draws fell elsewhere; and
  // when overlays came: this surface's crater field moves its first site's hive and guns, whose draws come before
  // the waves' on the sim's stream, so two of the fliers drawn are frigates. Re-pinned when a sector no one holds came
  // to be the rogues' (territory, §3): the frigates, in the rogues' hulls, fly a little differently. Re-pinned when the
  // pull-up came to keep a way out (the wing fixes, ai.js mustEscape): the second frigate, diving at you near the end,
  // starts climbing out at 19.4 s, so it is a little higher at 20 s (run on, it bottoms out 31.7 over the ground at
  // 23.8 s, where before it came to 28 at 20.7 s); the rest never come near enough the ground for it to act.
  // Re-pinned when the required ground targets grew (the ground sites design, §1): the sites stand where they did, but
  // their hive, generators and guns stand 1.6 times their size (their muzzles elsewhere, so their shots and spread
  // draws on the sim's stream fall elsewhere) and the third site fits one more piece, so the groups drawn after
  // differ: a gunboat, a sniper and a minelayer in place of the two frigates. The mimics lie where they did.
  // Re-pinned when the six layouts came (the ground sites design, §2): this surface's sites are now a fortified base, a
  // spread outpost and a shield network (with its relays), standing elsewhere with other pieces and guards, so the
  // mimics lie elsewhere (they keep off the sites) and the draws after them differ: a strafer and three darts in place of
  // the gunboat, the sniper and the minelayer.
  assert.deepEqual(flying(sim), [
    ['mimic', 752.026, 43.897, 446.895], ['mimic', -148.857, 42.77, 491.875], ['strafer', -23.621, 423.129, -832.498],
    ['dart', 8.408, 379.546, -870.623], ['dart', -55.998, 395.449, -869.266], ['dart', -50.471, 390.595, -843.907],
    ['spore', 222.136, 165.87, -693.69],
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
  // Re-pinned when the gunboat took a belly dome and quicker domes (8 hits became 11): it fires 33 shots, not 29, so
  // the rolls after its spread draws (the strafer's orbit timers) fell elsewhere. Its own flight, the frigate's and the
  // dart's are unchanged. Re-pinned again when raiders came to wear their side's look (11 hits became 13): its
  // designs' guns sit elsewhere on their hulls; every flight is unchanged. And again when a sector no one holds came
  // to be the rogues' (territory, §3; 13 hits became 11), for the same reason in the rogues' hulls.
  assert.equal(hits, 11);
  assert.deepEqual(flying(sim), [
    ['frigate', 239.965, -236.204, -130.435], ['gunboat', 222.241, -0.131, -375.587], ['strafer', 18.599, 50.19, -505.845], ['dart', -17.102, 5.842, -541.576],
  ]);
});

// ---- A wing in a quiet arena ----

/** A quiet belt sim with no sector (rocks moved far off), the player invincible unless `mortal`, and a wing called in. */
function winged({ mortal = false, seed = 5, sector = null } = {}) {
  const sim = createSim({ seed, environment: 'belt', ...(sector ? { sector } : {}) });
  sim.invincible = !mortal;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  const wing = landed(sim.callWing({ elite: false }));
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

test("each side's foes come as a list of their own: a later ask never changes one held", () => {
  const { sim, wing: [w] } = winged();
  const dart = sittingDart(sim, [0, 0, -200]);
  const enemyFoes = sim.foesOf('enemy'), wingFoes = sim.foesOf('wing');
  assert.ok(enemyFoes.includes(sim.player) && enemyFoes.includes(w));
  assert.deepEqual(wingFoes, [dart]);
  w.alive = false;
  dart.grounded = true;
  assert.ok(!sim.foesOf('enemy').includes(w) && sim.foesOf('wing').length === 0);
  assert.ok(enemyFoes.includes(w), 'the list held is as it was');
  assert.deepEqual(wingFoes, [dart]);
});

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

  const nova = arena({ shield: { id: 'nova', level: 1 } });
  nova.invincible = false;
  nova.player.dmg.hull = nova.player.dmg.hullMax = 1e4;
  nova.player.dmg.shield = 1; // the next hit breaks it, and the shockwave goes off
  const [v] = landed(nova.callWing({ elite: false }));
  const me = nova.player.flight.position;
  const beside = () => hold(v, [me.x + 15, me.y, me.z]);
  beside();
  const vShield = v.dmg.shield;
  nova.projectiles.spawn({ pos: me.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 5, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(nova, DT * 3, () => (beside(), controls(nova)));
  assert.ok(ev.some((e) => e.type === 'burst' && e.kind === 'nova'), 'the nova went off');
  assert.equal(v.dmg.shield, vShield);
});

/** A wingman's hull and shield, to see it was untouched. */
const state = (w) => [w.alive, w.dmg.hull, w.dmg.shield];

test('your lance passes through a wingman on its line and still takes the enemy past it', () => {
  const sim = arena({ secondarySlots: 1, secondaries: [{ id: 'lance', level: 1 }] });
  const [w] = sim.callWing({ elite: false });
  const dart = dartAhead(sim, 450);
  const keep = () => (placeAhead(sim, w, 200), placeAhead(sim, dart, 450));
  keep();
  const before = state(w);
  run(sim, 1.4, () => (keep(), controls(sim, { secondary: true })));
  const ev = run(sim, DT, () => (keep(), controls(sim)));
  assert.ok(typed(ev, 'beam').length === 1 && dart.dmg.hull < dart.dmg.hullMax, 'the beam went down the line');
  assert.deepEqual(state(w), before);
});

test('your EMP neither strips a wingman\'s shield nor stuns it', () => {
  const sim = arena({ secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }] });
  const [w] = sim.callWing({ elite: false });
  const dart = dartAhead(sim, 120, 20);
  dart.dmg.shield = dart.dmg.shieldMax = 50;
  placeAhead(sim, w, 100);
  const before = state(w);
  const ev = run(sim, DT, () => (placeAhead(sim, w, 100), controls(sim, { secondary: true })));
  assert.ok(typed(ev, 'emp').length === 1 && dart.dmg.shield === 0, 'the EMP went off over both');
  assert.deepEqual([...state(w), w.stun ?? 0], [...before, 0]);
});

test('your drone\'s bolts pass through a wingman between it and its target', () => {
  const sim = arena({ modules: [{ id: 'drone', level: 1 }] });
  const [w] = sim.callWing({ elite: false });
  const dart = dartAhead(sim, 200);
  const between = () => w.flight.position.copy(sim.drone.pos).lerp(dart.flight.position, 0.5);
  const keep = () => {
    placeAhead(sim, dart, 200);
    if (sim.drone.active) between();
    else placeAhead(sim, w, -80);
    w.flight.velocity.set(0, 0, 0);
    return controls(sim);
  };
  run(sim, DT, keep);
  run(sim, DT, () => (keep(), controls(sim, { modules: [true, false] })));
  const before = state(w);
  const ev = run(sim, 2, keep);
  assert.ok(ev.some((e) => e.type === 'shot' && e.drone) && dart.dmg.hull < dart.dmg.hullMax, 'the drone shot through');
  assert.deepEqual(state(w), before);
});

test('a fuel tank you set off hurts you and never a wingman beside it', () => {
  const sim = openRun(['tank']);
  const tank = openStructures(sim, 'tank')[0];
  const [w] = sim.callWing({ elite: false });
  const p = sim.player.dmg;
  p.shield = p.shieldMax = 0;
  p.hull = p.hullMax = 1e6;
  const beside = topOf(tank).add(new Vector3(6, 0, 0)), from = topOf(tank).add(new Vector3(0, 40, 0));
  const keep = () => {
    for (const [s, at] of [[sim.player, topOf(tank).add(new Vector3(-10, 6, 0))], [w, beside]]) {
      s.flight.position.copy(at);
      s.flight.velocity.set(0, 0, 0);
    }
    return controls(sim);
  };
  keep();
  const before = state(w);
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -600, 0), damage: 1e4, owner: 'player', life: 0.2, radius: 0.6 });
  const ev = run(sim, 0.2, keep);
  assert.ok(ev.some((e) => e.type === 'burst' && e.kind === 'fuel'), 'the tank went up');
  assert.ok(p.hull < p.hullMax, 'its blast reached you');
  assert.deepEqual(state(w), before);
});

test('the wing\'s bolts pass through a ground target: the surface objective stays yours', () => {
  const sim = inRun('rocky', 3, 1);
  sim.invincible = true;
  const t = sim.enemies.find((e) => e.objective && e.alive);
  const { hull } = t.dmg, left = sim.objective.left;
  boltDown(sim, t, 'wing', { damage: 1e6 });
  const ev = run(sim, DT, () => controls(sim));
  assert.deepEqual([t.alive, t.dmg.hull, sim.objective.left], [true, hull, left]);
  assert.deepEqual(typed(ev, 'kill'), []);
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
  assert.equal(typed(ev, 'warpIn').length, 2);
  assert.equal(sim.wing.length, 2);
  assert.ok(sim.wing.every((w) => w.beacon));
  assert.deepEqual(sim.player.consumables, [{ id: 'beacon', count: 1 }]);
  assert.deepEqual(typed(press(sim), 'consumableRefused'), [{ type: 'consumableRefused', id: 'beacon', reason: 'wing' }]);
  assert.equal(sim.wing.length, 2);
  assert.deepEqual(sim.player.consumables, [{ id: 'beacon', count: 1 }]);
});

test('the debug beacon (Tab+B) is the beacon spending none: refused while its wing is out, its 40 s not restarted', () => {
  const sim = beaconed();
  sim.drainEvents();
  const came = sim.callBeacon();
  assert.equal(came.length, 2);
  assert.deepEqual(typed(sim.drainEvents(), 'consumable'), [{ type: 'consumable', id: 'beacon', amount: 40 }]);
  assert.deepEqual(sim.player.consumables, [{ id: 'beacon', count: 2 }], 'it spends none');
  run(sim, 10, () => controls(sim));
  const left = sim.beacon.left;
  assert.deepEqual(sim.callBeacon(), []);
  assert.deepEqual(typed(sim.drainEvents(), 'consumableRefused'), [{ type: 'consumableRefused', id: 'beacon', reason: 'wing' }]);
  assert.equal(sim.beacon.left, left, 'the wing out keeps its seconds and its warning');
  assert.equal(sim.wing.length, 2);
  const gate = beaconed();
  gate.phase = 'gate';
  assert.deepEqual([gate.callBeacon(), gate.beacon], [[], null], 'nor does it start a timer where no wing comes');
  assert.equal(sim.callBeacon({ elite: true }).length, 0);
  const elite = beaconed().callBeacon({ elite: true });
  assert.ok(elite.length === 1 && elite[0].kit, 'Tab+V: an elite one');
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
  const leaving = beaconed();
  leaving.phase = 'leaving';
  assert.deepEqual(typed(press(leaving), 'consumableRefused'), [{ type: 'consumableRefused', id: 'beacon', reason: 'phase' }]);
  assert.equal(gate.wing.length + down.wing.length + leaving.wing.length, 0);
});

test('a beacon wing breaks off 5 s before its 40 s are up, then warps out, and the beacon may be used again', () => {
  const sim = beaconed();
  const ids = press(sim).filter((e) => e.type === 'warpIn').map((e) => e.id);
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
  landed(sim.wing);
  sim.invincible = true;
  for (const w of sim.wing) boltDown(sim, w, 'enemy', { damage: 1e6 });
  const ev = run(sim, DT, () => controls(sim));
  assert.equal(typed(ev, 'wingDown').length, 2);
  assert.equal(sim.wing.length, 0);
  assert.equal(typed(press(sim), 'consumable').length, 1);
});

// ---- Who they are ----

test('a wingman\'s ship is drawn evenly from every shared ship, and a callsign and a favourite spot never repeat in a wing', () => {
  const counts = Object.fromEntries(SHARED_SHIPS.map((id) => [id, 0]));
  const rng = createRng(42);
  for (let i = 0; i < 900; i++) {
    const arrival = planArrival(rng, 4);
    for (const w of arrival) counts[w.ship]++;
    assert.equal(new Set(arrival.map((w) => w.callsign)).size, 4);
    assert.equal(new Set(arrival.map((w) => w.temper.spot)).size, 4);
  }
  const even = 3600 / SHARED_SHIPS.length;
  for (const id of SHARED_SHIPS) assert.ok(Math.abs(counts[id] - even) < 100, `${id}: ${counts[id]} of 3600`);
});

test('two wingmen\'s temperaments differ, each inside its ranges, and a second arrival takes the spots and callsigns left', () => {
  const { sim, wing: [a, b] } = winged();
  for (const key of ['roam', 'repick', 'linger']) {
    assert.notEqual(a.temper[key], b.temper[key], key);
    for (const w of [a, b]) assert.ok(w.temper[key] >= TEMPER[key][0] && w.temper[key] <= TEMPER[key][1], key);
  }
  const more = landed(sim.callWing({ elite: false }));
  assert.equal(sim.wing.length, 4);
  assert.equal(more.length, 2);
  assert.equal(new Set(sim.wing.map((w) => w.temper.spot)).size, 4);
  assert.equal(new Set(sim.wing.map((w) => w.callsign)).size, 4);
  assert.equal(landed(sim.callWing({ elite: false })).length, 0, 'at most four out');
});

test('calling a wing shifts no other draw: the sim\'s own stream goes on as without it', () => {
  const plain = createSim({ seed: 9, environment: 'belt' });
  const called = createSim({ seed: 9, environment: 'belt' });
  landed(called.callWing({ elite: false }));
  for (let i = 0; i < 5; i++) assert.equal(called.rng.next(), plain.rng.next());
});

test('a wingman flies its ship\'s stock flight numbers, and its hull and damage grow at half the enemies\' rate', () => {
  const { sim, wing } = winged({ sector: { number: 7, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  for (const w of wing) {
    assert.equal(w.params.maxSpeed, TUNING_DEFAULTS.maxSpeed * SHIPS[w.shipId].speed);
    assert.equal(w.params.yawRate, TUNING_DEFAULTS.yawRate * SHIPS[w.shipId].turn);
    assert.equal(w.dmg.hullMax, WING_HULL * (1 + (difficulty(7).hull - 1) / 2));
    assert.equal(w.dmg.shieldMax, WING_SHIELD);
  }
  const me = sim.player.flight.position;
  const e = sittingDart(sim, [me.x, me.y, me.z - 250]);
  const damages = new Set();
  run(sim, 1, () => {
    hold(wing[0], [me.x, me.y, me.z - 60]);
    e.flight.velocity.set(0, 0, 0);
    sim.projectiles.forEachActive((b) => { if (b.owner === 'wing') damages.add(b.damage); });
    return controls(sim);
  });
  assert.deepEqual([...damages], [WING_GUN.damage * (1 + (difficulty(7).damage - 1) / 2)]);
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
  const [w] = landed(sim.callWing({ elite: false }));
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

test('the nudge: a hunting wingman picks your target over an enemy nearer to it', () => {
  // Your target is 1.31× as far as the other (240 against 184): nudged to 0.78× of it, a margin either side.
  const { sim, w, es: [b, a] } = fight([170, 0, -130], [[0, 0, -300], [300, 0, 0]]);
  const far = (e) => e.flight.position.distanceTo(w.flight.position);
  assert.ok(far(b) > 1.25 * far(a) && far(b) * NUDGE < 0.8 * far(a));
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

/** The fight with its other wingman kept out of it (no roam), and `w` held at `pos`. */
const alone = (sim, w, pos) => {
  for (const o of sim.wing) if (o !== w) o.temper.roam = 0;
  return () => hold(w, pos);
};

test('a hunting wingman holds its enemy against one only a little nearer, and changes for one much nearer', () => {
  const { sim, w, es: [a] } = fight([0, 0, 100], [[0, 0, 400]]); // behind you: never your target
  const still = alone(sim, w, [0, 0, 100]);
  holding(sim, DT, [a], still);
  assert.equal(w.mind.foe, a); // 300 off
  const b = sittingDart(sim, [300 * (SWITCH + 0.1), 0, 100]);
  holding(sim, 1.1, [a, b], still);
  assert.equal(w.mind.foe, a, 'it changed for one hardly nearer');
  const c = sittingDart(sim, [-300 * (SWITCH - 0.1), 0, 100]);
  holding(sim, 1.1, [a, b, c], still);
  assert.equal(w.mind.foe, c);
});

test('a wingman goes for an enemy a little farther over one another wingman is on', () => {
  // a 200 off, b nearer than 1.25× that; the wing thinks in its order, so o (first) is on a before w looks
  const { sim, w: o, es: [a, b] } = fight([0, 0, 260], [[0, 0, 300], [200 * (CROWD - 0.1), 0, 100]]);
  const w = sim.wing[1];
  holding(sim, DT, [a, b], () => { hold(w, [0, 0, 100]); hold(o, [0, 0, 260]); });
  assert.equal(o.mind.foe, a);
  assert.equal(w.mind.foe, b);
});

test('a wingman past its roam and the leash from you drops even its attacker and comes back', () => {
  const { sim, w } = fight([0, 0, 0], []);
  const far = w.temper.roam + LEASH + 100;
  const a = sittingDart(sim, [0, 0, far + 100]);
  const still = alone(sim, w, [0, 0, far]);
  still();
  boltDown(sim, w, 'enemy', { source: a.id });
  holding(sim, 1.1, [a], still);
  assert.equal(w.attacker, a.id);
  assert.deepEqual([w.mind.doing, w.mind.foe], ['escort', null]);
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
  const wing = landed(sim.callWing({ elite: false }));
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

// A wingman flying your wing low over a surface keeps its clearance: tests/wingground.test.js, every ship, seeds 1 to 20.

// ---- What the enemies attack ----

/** A quiet arena, you held at the centre, one wingman of a wing called (the other sent far off), and an enemy of `role`. */
function hunted(role, enemyAt, wingAt) {
  const sim = arena();
  hold(sim.player, [0, 0, 0]);
  const [w, other] = landed(sim.callWing({ elite: false }));
  hold(other, [0, 0, 5000]);
  hold(w, wingAt);
  const e = sim.spawnEnemy(role, new Vector3(...enemyAt));
  return { sim, w, e };
}
const keep = (sim, w, at, you = [0, 0, 0], other = sim.wing[1]) => () => {
  hold(sim.player, you);
  hold(w, at);
  if (other) hold(other, [0, 0, 5000]);
  return controls(sim);
};

test('the roles that take a quarry turn on a wingman nearer them than 0.6× your distance, and keep you otherwise', () => {
  for (const role of ['dart', 'strafer', 'rammer', 'gunboat', 'frigate']) {
    const near = hunted(role, [0, 0, -300], [0, 0, -130]); // 170 from it, under 0.6 × 300
    run(near.sim, DT, keep(near.sim, near.w, [0, 0, -130]));
    assert.equal(near.e.ai.quarry, near.w, `${role} near`);
    const far = hunted(role, [0, 0, -300], [0, 0, -100]); // 200 from it, over 0.6 × 300
    run(far.sim, DT, keep(far.sim, far.w, [0, 0, -100]));
    assert.equal(far.e.ai.quarry, far.sim.player, `${role} far`);
  }
});

test('an enemy keeps its quarry for 1.5 s, and turns on a wingman when you cloak', () => {
  const { sim, w, e } = hunted('dart', [0, 0, -300], [0, 0, -130]);
  run(sim, DT, keep(sim, w, [0, 0, -130]));
  assert.equal(e.ai.quarry, w);
  run(sim, 1.2, keep(sim, w, [0, 0, 600]));
  assert.equal(e.ai.quarry, w, 'it re-picks only every 1.5 s');
  run(sim, 0.4, keep(sim, w, [0, 0, 600]));
  assert.equal(e.ai.quarry, sim.player);
  run(sim, 1.6, () => {
    sim.player.cloaked = true;
    return keep(sim, w, [0, 0, 600])();
  });
  assert.equal(e.ai.quarry, w, 'unseen, you are no candidate');
});

test('the other roles stay on you, a wingman beside them or not', () => {
  for (const role of ['sniper', 'minelayer', 'shielder']) { // the creatures now hunt (see creaturehunt.test.js)
    const { sim, w, e } = hunted(role, [0, 0, -300], [0, 0, -290]);
    run(sim, 1, keep(sim, w, [0, 0, -290]));
    assert.equal(e.ai.quarry ?? null, null, role);
  }
});

test('an enemy on a wingman flies at it and shoots it', () => {
  const { sim, w, e } = hunted('dart', [0, 0, -500], [0, 0, -260]);
  sim.invincible = true;
  e.dmg.hull = e.dmg.hullMax = 1e6; // the wingman fights back, flying free
  let hit = false;
  run(sim, 8, () => {
    if (w.dmg.shield < w.dmg.shieldMax || w.dmg.hull < w.dmg.hullMax) hit = true;
    w.dmg.shield = w.dmg.shieldMax;
    w.dmg.hull = w.dmg.hullMax;
    hold(sim.player, [0, 0, 0]);
    hold(sim.wing[1], [0, 0, 5000]);
    return controls(sim);
  });
  assert.equal(e.ai.quarry, w);
  assert.ok(hit, 'it never hurt the wingman');
});

test('a frigate\'s missiles home on its quarry', () => {
  const { sim, w, e } = hunted('frigate', [0, 0, -350], [0, 0, -200]);
  sim.invincible = true;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  const targets = new Set();
  run(sim, 8, () => {
    sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'enemy') targets.add(o.target); });
    w.dmg.hull = w.dmg.hullMax;
    return keep(sim, w, [0, 0, -200], [0, 0, 1200])(); // you far off: it circles the wingman
  });
  assert.deepEqual([...targets], [w]);
});

test('a rammer goes off on a wingman it reaches, and its blast hurts the wing', () => {
  const { sim, w, e } = hunted('rammer', [0, 0, -400], [0, 0, -395]);
  sim.invincible = true;
  const shield = w.dmg.shield;
  const ev = run(sim, DT, keep(sim, w, [0, 0, -395]));
  assert.equal(e.alive, false);
  assert.ok(ev.some((x) => x.type === 'explode' && x.id === e.id));
  assert.ok(w.dmg.shield < shield);
});

// ---- Scoring ----

const SECTOR = { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0 };

test('an enemy the wing destroys pays a quarter of its points, with no combo, and never counts as your kill', () => {
  const { sim } = winged({ sector: SECTOR });
  const e = sittingDart(sim, [0, 0, -400]);
  sim.combo = 3;
  sim.comboTimer = 2;
  const score = sim.score;
  boltDown(sim, e, 'wing', { damage: 1e6 });
  const ev = run(sim, DT, () => controls(sim));
  assert.equal(e.alive, false);
  assert.equal(sim.score - score, POINTS.dart / 4);
  assert.deepEqual(typed(ev, 'kill').map((k) => [k.role, k.points, k.by]), [['dart', POINTS.dart / 4, 'wing']]);
  assert.equal(sim.combo, 3, 'the combo neither rises nor resets');
  assert.ok(sim.comboTimer < 2, 'nor does its window restart');
  assert.deepEqual([sim.kills, sim.defeated, sim.elites], [0, {}, {}]);
});

test('an elite or an ace the wing destroys pays a quarter of its rank\'s points, and an ace half its bounty', () => {
  const { sim } = winged({ sector: SECTOR });
  const elite = sittingDart(sim, [0, 0, -400]);
  sim.armKit(elite, { primary: null, secondaries: [], level: 1 });
  elite.elite = true; // as the director marks one
  const ace = sittingDart(sim, [60, 0, -400]);
  ace.ace = 'VEX';
  sim.armKit(ace, { primary: null, secondaries: [], level: 3 });
  const score = sim.score;
  boltDown(sim, elite, 'wing', { damage: 1e6 });
  boltDown(sim, ace, 'wing', { damage: 1e6 });
  const ev = run(sim, DT, () => controls(sim));
  assert.equal(sim.score - score, (POINTS.dart * (ELITE_POINTS + ACE_POINTS)) / 4);
  // A sector no one holds is the rogues' (territory, §3): the elite is a rogue, and its bounty is paid whole.
  assert.equal(elite.side, 'rogue');
  assert.equal(sim.bounty, ROGUE_BOUNTY.elite + Math.round(bountyFor(SECTOR.number) / 2));
  assert.deepEqual(typed(ev, 'bounty').map((b) => b.credits), [ROGUE_BOUNTY.elite, Math.round(bountyFor(SECTOR.number) / 2)]);
});

test('the wing\'s kills drop as yours do', () => {
  const drops = (by) => {
    const { sim } = winged({ sector: SECTOR });
    const es = [0, 1, 2, 3, 4, 5].map((i) => sittingDart(sim, [i * 40 - 100, 0, -400]));
    es[0].ace = 'VEX';
    sim.armKit(es[0], { primary: null, secondaries: [], level: 3 });
    for (const e of es) boltDown(sim, e, by, { damage: 1e6 });
    run(sim, DT, () => controls(sim));
    return sim.pickups.filter((p) => p.alive).map((p) => [p.kind, p.item]);
  };
  const yours = drops('player');
  assert.ok(yours.length > 1);
  assert.deepEqual(drops('wing'), yours);
});

/** A sector of seed `seed` run to its boss `role`, every wave skipped, you invincible. */
function atBoss(seed, role) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: 3, boss: role } });
  sim.invincible = true;
  for (let w = 0; w < sim.waveTotal; w++) {
    run(sim, (w === 0 ? ARRIVE_TIME : BREATHER) + 0.1, () => controls(sim));
    sim.skipWave();
    run(sim, DT, () => controls(sim));
  }
  run(sim, BOSS_DELAY + 0.1, () => controls(sim));
  landed(sim.boss);
  return sim;
}

test('a wingman fighting a boss never flies into its hull', () => {
  for (const [seed, role] of [[3, 'carrier'], [5, 'dreadnought'], [6, 'carrier'], [8, 'carrier']]) {
    const sim = atBoss(seed, role);
    const boss = sim.boss, n = new Vector3();
    assert.equal(boss?.role, role);
    landed(sim.callWing({ elite: false }));
    let touches = 0, onBoss = 0;
    run(sim, 30, () => {
      for (const w of sim.wing) {
        w.dmg.hull = w.dmg.hullMax; // kept flying, whatever hits it
        if (w.mind.foe === boss || w.mind.foe?.mount) onBoss++;
        if (boss.hull.solids.some((box) => solidContact(boss, box, w.flight.position, n) < w.radius * 0.8 + 0.01)) touches++;
      }
      return controls(sim);
    });
    assert.ok(onBoss > 60 * 5, `seed ${seed}: the wing hardly went for the boss (${onBoss} steps)`);
    assert.equal(touches, 0, `seed ${seed}: a wingman touched the ${role}'s hull`);
  }
});

test('a boss the wing finishes still clears the sector in full; only its own points are a quarter', () => {
  const sim = atBoss(3, 'carrier');
  const boss = sim.boss;
  assert.equal(boss?.role, 'carrier');
  boss.dmg.hull = 1; // its last point: no blow takes a boss past its phase marks (see staying.js)
  sim.ordnance.spawn({ kind: 'mine', pos: boss.flight.position.clone(), vel: new Vector3(), damage: 1e7, blast: 400, fuse: 400, arm: 0, life: 5, owner: 'wing' });
  const ev = run(sim, 0.2, () => controls(sim));
  assert.equal(boss.alive, false);
  // sector 3's carrier pays 275: half on the clear, half in its kills (2,000 of their 2,900 points its own, so 948), a quarter of that the wing's
  assert.deepEqual(typed(ev, 'kill').filter((k) => k.role === 'carrier').map((k) => k.points), [237]);
  const clear = typed(ev, 'sectorClear');
  assert.equal(clear.length, 1);
  assert.equal(clear[0].boss, Math.round(10 * bossPay('carrier', 3) * BOSS_CLEAR_SHARE));
  assert.equal(typed(ev, 'gateOpen').length, 1);
  assert.equal(sim.kills, 0);
});

// ---- Across legs ----

test('a wing out at a descent and a climb-out goes with you, with its hull, its pilots and its seconds left', () => {
  const run0 = { ...createRun(7), sector: 3, planet: true };
  const space = createSim(sectorOptions(run0));
  space.invincible = true;
  const wing = landed(space.callWing({ elite: false }));
  run(space, 3, () => controls(space));
  wing[0].dmg.hull = 31;
  const left = space.beacon.left;
  const down = foldLeg(run0, space, 'surface');
  const surface = createSim(sectorOptions(down));
  const pilots = (sim) => sim.wing.map((w) => [w.callsign, w.shipId, w.look, w.temper.spot, w.beacon]);
  assert.deepEqual(pilots(surface), pilots(space));
  assert.equal(surface.wing[0].dmg.hull, 31);
  assert.equal(surface.beacon.left, left);
  for (const w of surface.wing) {
    assert.ok(w.flight.position.distanceTo(surface.player.flight.position) < 120);
    assert.ok(w.flight.position.y > surface.terrain.surfaceAt(w.flight.position.x, w.flight.position.z));
  }
  run(surface, 2, () => controls(surface));
  const orbit = createSim(sectorOptions(foldLeg(down, surface, 'orbit')));
  assert.deepEqual(pilots(orbit), pilots(space));
  assert.ok(Math.abs(orbit.beacon.left - (left - 2)) < 1e-6);
});

test('a warp ends the wing, and the beacon stays spent', () => {
  const run0 = { ...createRun(7), sector: 2 };
  const sim = createSim(sectorOptions(run0));
  landed(sim.callWing({ elite: false }));
  const next = createSim(sectorOptions(advanceRun(run0, sim, routeCards(run0)[0])));
  assert.deepEqual([next.wing.length, next.beacon], [0, null]);
});

test('with no wing, a leg carries none', () => {
  const run0 = { ...createRun(7), sector: 3, planet: true };
  const space = createSim(sectorOptions(run0));
  const carry = foldLeg(run0, space, 'surface').carry;
  assert.deepEqual([carry.wing, carry.beacon], [[], null]);
});

// ---- The look ----

test('a wingman wears the ally livery: your worn paints, the azure lights and a rim of it', () => {
  const { wing } = winged();
  for (const w of wing) {
    assert.deepEqual([w.palette.glow, w.palette.rim, w.palette.finish], [ALLY_COLOR, ALLY_COLOR, 'worn']);
    assert.equal(w.plan.role, w.shipId, 'it flies a player ship design');
  }
  assert.ok(RIMMED_FINISHES.includes('worn'), 'the view keeps a rimmed worn hull ready');
  for (const c of Object.values(TYPE_COLORS)) assert.notEqual(c.hex, ALLY_COLOR);
});

test('the wing\'s bolts and muzzle flashes are its own, in the ally colour', async () => {
  const { boltShape, muzzleColor } = await import('../src/render/effects.js');
  const wing = boltShape('bolt', 'wing');
  assert.notEqual(wing, boltShape('bolt', 'player'));
  assert.notEqual(wing, boltShape('bolt', 'enemy'));
  assert.equal(wing, boltShape('bolt', 'wing'), 'one shared look');
  assert.ok(wing.color.b > wing.color.r, 'blue');
  assert.notEqual(muzzleColor('wing'), muzzleColor('player', 'pulse'));
  assert.notEqual(muzzleColor('wing'), muzzleColor('enemy'));
});

// ---- On the HUD ----

test('the roster: a line per wingman with its callsign, hull, shield and the beacon wing\'s seconds left; none with no wing', () => {
  const { sim, wing } = winged();
  assert.deepEqual(rosterRows(arena()), []);
  wing[0].dmg.hull = wing[0].dmg.hullMax / 2;
  wing[1].dmg.shield = wing[1].dmg.shieldMax / 4;
  sim.beacon.left = 12.3;
  assert.deepEqual(rosterRows(sim), [
    { id: wing[0].id, callsign: wing[0].callsign, hull: 0.5, shield: 1, left: '13 S', kit: '', chips: [], tag: null, taken: false, lost: false, name: null },
    { id: wing[1].id, callsign: wing[1].callsign, hull: 1, shield: 0.25, left: '13 S', kit: '', chips: [], tag: null, taken: false, lost: false, name: null },
  ]);
  assert.equal(rosterLayout(rosterRows(sim)), rosterLayout(rosterRows(sim)), 'the same wing, the same layout');
  wing[0].alive = false;
  assert.deepEqual(rosterRows(sim).map((r) => r.callsign), [wing[1].callsign], 'the dead leave it');
});

test('the wing says when it breaks off and when one of it goes down', () => {
  assert.equal(newsSaid({ type: 'wingLeaving' }), 'WING BREAKING OFF');
  assert.equal(newsSaid({ type: 'wingDown', callsign: 'WREN' }), 'WREN IS DOWN');
});

test('an ally\'s edge arrow shows out to 1500, past an enemy\'s', () => {
  assert.equal(ALLY_ARROW_RANGE, 1500);
});
