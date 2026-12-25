// Allies, part 4: the distress call. In a space sector from sector 2, one time in 4, a wave after the first brings
// an allied freighter under raid; kept alive until it jumps it pays its own reward (rescueFor), banked as a bounty is,
// and a consumable straight into your carry. Planned from the sector seed's own stream, so a sector with none is today's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ION_REGEN, createSim } from '../src/sim/world.js';
import { DT, controls, run, landed } from './simkit.js';
import { createRng } from '../src/core/rng.js';
import { environmentOf } from '../src/gen/scene.js';
import { rightOf } from '../src/sim/flight.js';
import { QUARRY_ROLES } from '../src/sim/ai.js';
import { CONSUMABLE_IDS } from '../src/sim/arsenal.js';
import { startingProgress } from '../src/sim/progress.js';
import { wingGrowth } from '../src/sim/wing.js';
import { planShip } from '../src/gen/shipplan.js';
import { ALLY_COLOR } from '../src/gen/palettes.js';
import { FREIGHTER_NAME, freighterBox, rosterRows } from '../src/ui/hud.js';
import { distressText, messageFor } from '../src/ui/messages.js';
import { RADAR_RANGE, createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import {
  WAVE_WEIGHT, advanceRun, createRun, difficulty, endRun, foldLeg, mergeSummary, roleMix, routeCards, runCredits, sectorOptions, waveCount,
} from '../src/sim/run.js';
import {
  DISTRESS_FROM, DISTRESS_ODDS, FREIGHTER_HULL, FREIGHTER_OFF, FREIGHTER_REGEN, FREIGHTER_SHIELD, FREIGHTER_SPEED, JUMP_TIME, RAID_SIZE,
  planDistress, raidMix, rescueFor,
} from '../src/sim/distress.js';

// ---- With no distress call planned, a sector is exactly as before: traces pinned on main before the freighter, and
// pinned again when the boss and the kitted elites came to jump in from hyperspace (they hold still as they arrive) ----

/**
 * Sector `number` of `seed` flown to its boss: the player invincible at a third of the throttle, each wave skipped 6 s
 * after it starts. A digest of where it ends: the phase, the live enemies and the sum of their coordinates, the
 * shots and spawns on the way, and the sim's next draw.
 */
function trace(seed, number, environment, twist) {
  const sim = createSim({ seed, environment, sector: { number, boss: 'carrier', twist, hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  let waveAt = null;
  const types = {};
  for (let i = 0; i < 60 * 70; i++) {
    sim.step(DT, controls(sim, { throttle: 0.3 }));
    for (const ev of sim.drainEvents()) types[ev.type] = (types[ev.type] ?? 0) + 1;
    if (sim.phase === 'wave') {
      waveAt ??= sim.time;
      if (sim.time - waveAt > 6) {
        sim.skipWave();
        waveAt = null;
      }
    } else waveAt = null;
  }
  const live = sim.enemies.filter((e) => e.alive);
  const sum = live.reduce((n, e) => n + e.flight.position.x + e.flight.position.y + e.flight.position.z, 0);
  return { phase: sim.phase, ships: live.length, sum: Math.round(sum * 100) / 100, shots: types.shot ?? 0, spawns: types.spawn, next: sim.rng.next() };
}

const PINNED = [ // re-pinned when the carrier came to fly a course (the boss presence design, §2): each is as it was until its boss arrives
  // re-pinned when a boss came to arrive off the nose (it now draws its spot from the sim's stream)
  // re-pinned when part hosting went to any ship (the small machines design): a boss's parts now mount as it spawns, before it draws its fighters' look
  // all re-pinned when the Carrier's and the Dreadnought's guards went by stage (the warship bosses design, §4): in its
  // first stage a Carrier launches nothing
  // all re-pinned when the Carrier became a great ship (the warship bosses design, §5): its parts, its course and where it arrives
  // (and again when it took the Arsenal's turning law, and again when its fight came: the craft on its deck, its bridge,
  // their size and their places on the deck)
  // seeds 21 to 27 re-pinned when raiders came to wear their side's look (the sides design, §2 and §4): their guns and
  // hulls sit differently; and again when a sector no one holds came to be the rogues' (territory, §3), in their hulls
  [21, 3, 'wrecks', null, { phase: 'boss', ships: 16, sum: 4746.1, shots: 55, spawns: 36, next: 0.43214284954592586 }],
  [23, 3, 'wrecks', null, { phase: 'boss', ships: 20, sum: 1591.05, shots: 98, spawns: 43, next: 0.20632927399128675 }],
  [25, 4, 'belt', 'ion', { phase: 'boss', ships: 24, sum: -5965.36, shots: 157, spawns: 54, next: 0.6811092565767467 }],
  [26, 5, 'nebula', 'ambush', { phase: 'boss', ships: 20, sum: -24445.53, shots: 133, spawns: 57, next: 0.5755266109481454 }],
  // re-pinned when the sides came to fight each other (the sides design, §2): its nebula's creatures and raiders trade fire
  [27, 5, 'nebula', 'ambush', { phase: 'boss', ships: 24, sum: -10831.93, shots: 179, spawns: 67, next: 0.9391963607631624 }],
];

test('a sector with no distress call flies exactly as before', () => {
  for (const [seed, number, environment, twist, pinned] of PINNED) {
    assert.equal(planDistress(createRng(seed).fork('distress'), number, environment), null, `seed ${seed} plans none`);
    assert.deepEqual(trace(seed, number, environment, twist), pinned, `seed ${seed}`);
  }
});

// ---- The plan, from the sector seed's own stream ----

const planFor = (seed, number, environment = 'belt', planet = false) => planDistress(createRng(seed).fork('distress'), number, environment, { planet });
const SEEDS = Array.from({ length: 2000 }, (_, i) => i + 1);
const weight = (raid) => raid.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0);

test('no distress call in sector 1, nor in a planet sector', () => {
  assert.equal(DISTRESS_FROM, 2);
  for (const seed of SEEDS.slice(0, 300)) {
    assert.equal(planFor(seed, 1), null);
    assert.equal(planFor(seed, 4, 'belt', true), null);
  }
});

test('from sector 2 a space sector has one about 1 time in 4', () => {
  assert.equal(DISTRESS_ODDS, 1 / 4);
  for (const n of [2, 5]) {
    const share = SEEDS.filter((seed) => planFor(seed, n)).length / SEEDS.length;
    assert.ok(Math.abs(share - DISTRESS_ODDS) < 0.03, `sector ${n}: ${share}`);
  }
});

test('it comes at the start of a wave after the first, any of them', () => {
  for (const n of [2, 3, 4, 7]) {
    const waves = new Set();
    for (const seed of SEEDS.slice(0, 600)) {
      const d = planFor(seed, n);
      if (d) waves.add(d.wave);
    }
    assert.deepEqual([...waves].sort(), Array.from({ length: waveCount(n) - 1 }, (_, i) => i + 1), `sector ${n}`);
  }
});

test('the same seed plans the same call', () => {
  for (const seed of SEEDS.slice(0, 50)) assert.deepEqual(planFor(seed, 4, 'wrecks'), planFor(seed, 4, 'wrecks'));
});

test('its raid is two to four, of the roles that take a quarry only', () => {
  assert.deepEqual(RAID_SIZE, [2, 4]);
  const sizes = new Set();
  for (const n of [2, 3, 4, 6]) {
    for (const env of ['belt', 'nebula', 'wrecks', 'ringed', 'corona']) {
      for (const seed of SEEDS.slice(0, 200)) {
        const d = planFor(seed, n, env);
        if (!d) continue;
        const w = weight(d.raid);
        sizes.add(w);
        assert.ok(w >= 2 && w <= 4, `a raid of ${w}`);
        for (const g of d.raid) assert.ok(QUARRY_ROLES.includes(g.role), g.role);
      }
    }
  }
  assert.deepEqual([...sizes].sort(), [2, 3, 4]);
});

test("the raid's odds are the sector mix's, renormalised over the roles that take a quarry; darts with none", () => {
  const mix = roleMix(4, 'nebula');
  const raid = raidMix(mix);
  const kept = mix.filter(([role]) => QUARRY_ROLES.includes(role));
  const total = kept.reduce((n, [, p]) => n + p, 0);
  assert.deepEqual(raid.map(([role]) => role), kept.map(([role]) => role));
  raid.forEach(([, p], i) => assert.ok(Math.abs(p - kept[i][1] / total) < 1e-12));
  assert.ok(Math.abs(raid.reduce((n, [, p]) => n + p, 0) - 1) < 1e-12);
  assert.deepEqual(raidMix([['sniper', 0.5], ['jelly', 0.5]]), [['dart', 1]]);
});

test("the freighter's consumable is planned with it, from the whole list", () => {
  const kinds = new Set();
  for (const seed of SEEDS.slice(0, 600)) {
    const d = planFor(seed, 3);
    if (d) kinds.add(d.supply);
  }
  assert.deepEqual([...kinds].sort(), [...CONSUMABLE_IDS].sort());
});

// ---- The freighter and its raid in the sim ----

const sectorOf = (number, extra = {}) => ({ number, boss: 'carrier', twist: null, hull: null, score: 0, slot: 0, ...extra });
const planOf = (seed, n) => planDistress(createRng(seed).fork('distress'), n, environmentOf(seed));
/** The `nth` sector seed (in its own environment) that plans a distress call as sector `n`, with its plan. */
function distressSeed(n, nth = 0) {
  for (let seed = 1, found = 0; ; seed++) if (planOf(seed, n) && found++ === nth) return { seed, plan: planOf(seed, n) };
}

/** Fly `sim` (the player held still) until `done(events)`, each wave skipped a second after it starts; that step's events. */
function flyUntil(sim, done, seconds = 150) {
  let waveAt = null;
  for (let i = 0; i < 60 * seconds; i++) {
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    if (done(events)) return events;
    if (sim.phase === 'wave' && !freighterOf(sim)) {
      waveAt ??= sim.time;
      if (sim.time - waveAt > 1) {
        sim.skipWave();
        waveAt = null;
      }
    } else waveAt = null;
  }
  throw new Error('it never came');
}

/** Sector `n` of the `nth` seed with a distress call, flown (the player invincible) until it comes; the sim, its plan, and that step's events. */
function distressed(n = 3, { nth = 0, sector = {} } = {}) {
  const { seed, plan } = distressSeed(n, nth);
  const sim = createSim({ seed, sector: sectorOf(n, sector) });
  sim.invincible = true;
  const events = flyUntil(sim, (ev) => ev.some((e) => e.type === 'distress'));
  landed(freighterOf(sim));
  return { sim, plan, seed, events };
}

const typed = (events, type) => events.filter((e) => e.type === type);
/** The distress call's freighter out (the sector's only one: no convoy flies here), or null. */
const freighterOf = (sim) => sim.freighters.find((f) => f.alive && f.convoy === undefined) ?? null;
const raiders = (sim) => sim.enemies.filter((e) => e.alive && e.ai?.quarry === freighterOf(sim));
/** Hold the freighter's hull deep, so its raid can't bring it down. */
const deep = (f) => {
  f.dmg.hull = f.dmg.hullMax = 1e9;
  return f;
};
/** A bolt of `owner`'s straight down through `ship` from just above it. */
const boltDown = (sim, ship, owner, extra = {}) => sim.projectiles.spawn({
  pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 3, 0)), vel: new Vector3(0, -420, 0), damage: 20, owner, life: 1, radius: 0.6, ...extra,
});

test('the call comes as its wave starts: the freighter about 350 off your side, its raid with it', () => {
  const { sim, plan, events } = distressed();
  assert.equal(sim.waveIndex, plan.wave);
  assert.deepEqual(typed(events, 'waveStart').map((e) => e.index), [plan.wave]);
  const f = freighterOf(sim);
  assert.equal(f.role, 'freighter');
  assert.equal(f.alive, true);
  assert.ok(f.radius > 9 && f.radius < 11, `radius ${f.radius}`);
  const off = f.flight.position.clone().sub(sim.player.flight.position);
  assert.ok(Math.abs(off.length() - FREIGHTER_OFF) < 60, `${off.length()} off`);
  const across = off.dot(rightOf(sim.player.flight.quaternion, new Vector3())) * plan.side;
  assert.ok(across > 0.5 * FREIGHTER_OFF, `off to its side: ${across}`);
  const raid = raiders(sim);
  assert.deepEqual(raid.map((e) => e.role).sort(), plan.raid.flatMap((g) => Array(g.count).fill(g.role)).sort());
  for (const e of raid) {
    assert.equal(e.wave, plan.wave, 'the raid belongs to the wave');
    assert.ok(e.flight.position.distanceTo(f.flight.position) < 250, 'it arrives with the freighter');
  }
  assert.deepEqual(typed(events, 'distress').map((e) => e.id), [f.id]);
});

test('a raid group never comes in inside a rock: its spot steps back along the wake until it is clear', () => {
  const fresh = () => {
    const sim = createSim({ seed: 21, environment: 'belt', sector: sectorOf(3) });
    sim.invincible = true;
    return sim;
  };
  const open = fresh();
  open.callDistress();
  const lead = raiders(open)[0].flight.position.clone(); // where the first group comes in with nothing in the way
  const sim = fresh();
  const rock = sim.asteroids.find((a) => a.alive);
  rock.pos.copy(lead);
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const f = sim.callDistress();
  assert.ok(f, 'no call');
  const raid = raiders(sim);
  assert.equal(raid.length, raiders(open).length, 'a group was lost');
  for (const e of raid) assert.ok(e.flight.position.distanceTo(rock.pos) > rock.radius + e.radius, `a ${e.role} came in inside the rock`);
});

test('the raid stays on the freighter until it jumps or dies, then turns as any enemy does', () => {
  const { sim } = distressed();
  deep(freighterOf(sim));
  const raid = raiders(sim);
  const count = raid.length;
  run(sim, 4, () => {
    sim.player.flight.position.copy(raid[0].flight.position).add(new Vector3(0, 20, 0)); // you right beside them
    return controls(sim);
  });
  assert.equal(raid.filter((e) => e.ai.quarry === freighterOf(sim)).length, count, 'held on it, you nearer or not');
  const f = freighterOf(sim);
  f.dmg.hull = 1;
  f.dmg.shield = 0;
  boltDown(sim, f, 'enemy', { damage: 50 });
  const ev = run(sim, 0.2, () => controls(sim));
  assert.equal(typed(ev, 'freighterLost').length, 1);
  assert.equal(raid.filter((e) => e.alive && e.ai.quarry === f).length, 0, 'it re-picks once the freighter is gone');
});

test('the raid flies at the freighter and shoots it', () => {
  const { sim } = distressed(4, { nth: 1 });
  const f = deep(freighterOf(sim));
  const near = (e) => e.flight.position.distanceTo(f.flight.position);
  const raid = raiders(sim);
  const start = raid.map(near);
  const ev = run(sim, 6, () => controls(sim));
  assert.ok(typed(ev, 'hit').some((h) => h.targetId === f.id), 'it is hit');
  assert.ok(raid.filter((e) => e.alive).every((e) => near(e) < Math.max(start[raid.indexOf(e)], 200)), 'they close on it');
});

test("enemy fire hurts the freighter; yours and the wing's pass through it", () => {
  const { sim } = distressed();
  const f = freighterOf(sim);
  sim.killAllEnemies();
  const full = f.dmg.hull + f.dmg.shield;
  for (const owner of ['player', 'wing']) boltDown(sim, f, owner, { damage: 30 });
  run(sim, 0.1, () => controls(sim));
  assert.ok(f.dmg.hull + f.dmg.shield >= full - 1e-9, 'unhurt by your side');
  boltDown(sim, f, 'enemy', { damage: 30 });
  run(sim, 0.1, () => controls(sim));
  assert.ok(f.dmg.hull + f.dmg.shield < full - 20, 'hurt by theirs');
});

test("enemy missiles, flak and mines hurt the freighter as they do you; yours pass it by", () => {
  const shot = (owner, kind) => {
    const { sim } = distressed();
    const f = freighterOf(sim);
    sim.killAllEnemies();
    const at = f.flight.position;
    const full = f.dmg.hull + f.dmg.shield;
    const from = at.clone().add(new Vector3(0, 40, 0)), down = new Vector3(0, -120, 0);
    const shell = {
      missile: { kind, pos: from, vel: down, damage: 30, life: 2, turnRate: 3, speed: 120, target: f, targetId: f.id },
      flak: { kind, pos: from, vel: down, damage: 30, blast: 20, fuse: 8, life: 2 },
      mine: { kind, pos: at.clone().add(new Vector3(0, f.radius + 4, 0)), vel: new Vector3(), damage: 30, blast: 20, fuse: 8, arm: 0, life: 5 },
    }[kind];
    sim.ordnance.spawn({ ...shell, owner, source: -1 });
    const events = run(sim, 0.6, () => {
      f.flight.position.copy(at);
      f.flight.velocity.set(0, 0, 0);
      return controls(sim);
    });
    return { hurt: f.dmg.hull + f.dmg.shield < full - 1, events };
  };
  for (const kind of ['missile', 'flak', 'mine']) {
    assert.ok(shot('enemy', kind).hurt, `an enemy ${kind} left it unhurt`);
    assert.ok(!shot('player', kind).hurt, `your ${kind} hurt it`);
  }
});

test("an enemy elite's nova hurts the freighter beside it", () => {
  const { sim } = distressed();
  const f = freighterOf(sim);
  sim.killAllEnemies();
  const at = f.flight.position.clone();
  const e = sim.spawnEnemy('strafer', at.clone().add(new Vector3(0, f.radius + 10, 0)));
  sim.armKit(e, { primary: null, secondaries: [], module: null, shield: 'nova', level: 1 });
  e.stun = 100;
  e.dmg.shield = 1; // the next hit breaks it, and the shockwave goes off
  e.dmg.hull = e.dmg.hullMax = 1e6;
  const full = f.dmg.hull + f.dmg.shield;
  boltDown(sim, e, 'player', { damage: 5 });
  const events = run(sim, 0.2, () => {
    f.flight.position.copy(at);
    f.flight.velocity.set(0, 0, 0);
    return controls(sim);
  });
  assert.ok(events.some((ev) => ev.type === 'burst' && ev.kind === 'nova' && ev.owner === 'enemy'), 'the nova went off');
  assert.ok(f.dmg.hull + f.dmg.shield < full, 'it left the freighter unhurt');
});

test("the wave's other enemies may turn on the freighter, as they would on a wingman", () => {
  const { sim } = distressed();
  const f = deep(freighterOf(sim));
  const dart = sim.spawnEnemy('dart', f.flight.position.clone().add(new Vector3(0, 40, 0)));
  run(sim, 2, () => controls(sim));
  assert.equal(dart.ai.quarry, f);
});

test('a rammer that reaches the freighter goes off, and its blast hurts it', () => {
  const { sim } = distressed();
  const f = freighterOf(sim);
  const full = f.dmg.hull + f.dmg.shield;
  const rammer = sim.spawnEnemy('rammer', f.flight.position.clone().add(new Vector3(0, 3, 0)));
  sim.step(DT, controls(sim));
  assert.equal(rammer.alive, false);
  assert.ok(f.dmg.hull + f.dmg.shield < full);
});

test('the freighter has no guns and flies a straight line away from the fight at about 25', () => {
  const { sim } = distressed();
  const f = deep(freighterOf(sim));
  assert.deepEqual(f.plan.guns, []);
  const from = sim.player.flight.position.clone();
  const start = f.flight.position.clone();
  const away = start.clone().sub(from).normalize();
  const ev = run(sim, 12, () => controls(sim));
  assert.equal(typed(ev, 'shot').filter((s) => s.id === f.id).length, 0);
  assert.ok(Math.abs(f.flight.velocity.length() - FREIGHTER_SPEED) < 2, `at ${f.flight.velocity.length()}`);
  const moved = f.flight.position.clone().sub(start);
  assert.ok(moved.dot(away) > 0.8 * moved.length(), 'away from you');
  assert.ok(moved.length() > 0.7 * FREIGHTER_SPEED * 12);
});

test("the freighter's hull grows with the sector as the wing's does; an ion storm slows its shield as it does the wing's", () => {
  for (const n of [3, 6]) {
    const { sim } = distressed(n);
    const d = freighterOf(sim).dmg;
    assert.ok(Math.abs(d.hullMax - FREIGHTER_HULL * wingGrowth(difficulty(n).hull)) < 1e-9);
    assert.equal(d.shieldMax, FREIGHTER_SHIELD);
    assert.equal(d.regenRate, FREIGHTER_REGEN);
  }
  const { sim } = distressed(3, { sector: { twist: 'ion' } });
  assert.equal(freighterOf(sim).dmg.regenRate, FREIGHTER_REGEN * ION_REGEN);
});

test('a hunting wingman counts an enemy on the freighter nearer, at 0.8 of its distance', () => {
  const pick = (onFreighter) => {
    const { sim } = distressed();
    deep(freighterOf(sim));
    sim.killAllEnemies();
    const [w] = landed(sim.callWing());
    const at = (x) => {
      const e = sim.spawnEnemy('dart', w.flight.position.clone().add(new Vector3(x, 0, 0)));
      e.flight.velocity.set(0, 0, 0);
      e.stun = 100; // stunned, so it keeps the quarry it is given
      return e;
    };
    const a = at(100), b = at(-88);
    a.ai.quarry = onFreighter ? freighterOf(sim) : sim.player;
    b.ai.quarry = sim.player;
    w.mind.think = 0;
    sim.step(DT, controls(sim));
    return w.mind.foe === a ? 'a' : w.mind.foe === b ? 'b' : null;
  };
  assert.equal(pick(true), 'a');
  assert.equal(pick(false), 'b');
});

test('a wingman flies round the freighter, as round the boss, never through it', () => {
  const sim = createSim({ seed: 21, environment: 'belt', sector: sectorOf(3) });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  const f = deep(sim.callDistress());
  sim.killAllEnemies();
  const [w] = sim.callWing({ elite: false });
  const fAt = f.flight.position.clone(), course = f.course.clone();
  const behind = fAt.clone().addScaledVector(course, 140);
  const dart = sim.spawnEnemy('dart', behind);
  dart.dmg.hull = dart.dmg.hullMax = 1e6;
  dart.stun = 100;
  w.flight.position.copy(fAt).addScaledVector(course, -120); // the freighter right between it and its enemy
  w.flight.velocity.copy(course).multiplyScalar(40);
  w.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), course);
  let gap = Infinity;
  run(sim, 5, () => {
    for (const [s, at] of [[f, fAt], [dart, behind]]) {
      s.flight.position.copy(at);
      s.flight.velocity.set(0, 0, 0);
    }
    gap = Math.min(gap, w.flight.position.distanceTo(fAt) - f.radius - w.radius);
    return controls(sim);
  });
  assert.equal(w.mind.foe, dart, 'it went for the dart');
  assert.ok(gap > 0, `it flew ${(-gap).toFixed(1)} into the freighter`);
});

// ---- Saved or lost ----

/** Fly on until the freighter's time is up; the events. */
const untilGone = (sim) => run(sim, JUMP_TIME + 1, () => controls(sim));

test('kept alive 40 s, it jumps: its reward in credits, a hull patch, and its consumable into your carry', () => {
  const n = 3;
  const { sim, plan } = distressed(n);
  const f = deep(freighterOf(sim));
  const score = sim.score;
  const before = run(sim, JUMP_TIME - 1, () => controls(sim));
  assert.equal(typed(before, 'freighterSafe').length, 0, 'not before its time');
  const ev = run(sim, 2, () => controls(sim));
  const kills = [...before, ...ev].filter((e) => e.type === 'kill').reduce((t, k) => t + k.points, 0);
  assert.equal(rescueFor(n), 50 + 50 * n);
  assert.deepEqual(typed(ev, 'freighterSafe').map((e) => e.credits), [rescueFor(n)]);
  assert.equal(sim.rescue, rescueFor(n));
  assert.equal(sim.score - score, kills, 'it never touches the score');
  assert.deepEqual(typed(ev, 'supply').map((e) => [e.id, e.stowed, e.from]), [[plan.supply, false, 'freighter']]);
  assert.equal(sim.player.consumables.find((c) => c.id === plan.supply)?.count, 1);
  assert.ok(sim.pickups.some((p) => p.alive && p.kind === 'hull' && p.pos.distanceTo(f.flight.position) < 30), 'a hull patch where it jumped');
  assert.equal(f.alive, false);
  assert.equal(freighterOf(sim), null);
});

test('with no room in the carry, its consumable goes to the stock', () => {
  const { plan } = distressSeed(3);
  const consumables = CONSUMABLE_IDS.filter((id) => id !== plan.supply).slice(0, 3).map((id) => ({ id, count: 3 }));
  const { sim } = distressed(3, { sector: { consumables } });
  deep(freighterOf(sim));
  const ev = untilGone(sim);
  assert.deepEqual(typed(ev, 'supply').map((e) => [e.id, e.stowed, e.from]), [[plan.supply, true, 'freighter']]);
  assert.deepEqual(sim.stowed, { [plan.supply]: 1 });
});

test('lost, it pays nothing and gives nothing', () => {
  const { sim } = distressed();
  const f = freighterOf(sim);
  f.dmg.shield = 0;
  boltDown(sim, f, 'enemy', { damage: 1e9 });
  const ev = untilGone(sim);
  assert.equal(typed(ev, 'freighterLost').length, 1);
  assert.deepEqual([typed(ev, 'freighterSafe').length, typed(ev, 'supply').length, sim.rescue], [0, 0, 0]);
  assert.equal(freighterOf(sim), null);
});

test('a warp before its jump counts as safe', () => {
  const { sim } = distressed();
  deep(freighterOf(sim));
  sim.killAllEnemies();
  const p = sim.player.flight;
  p.quaternion.set(0, 0, 0, 1);
  sim.gate = { pos: p.position.clone().add(new Vector3(0, 0, -4)), normal: new Vector3(0, 0, 1), radius: 30 };
  sim.phase = 'gate';
  const ev = run(sim, 0.5, () => {
    p.velocity.set(0, 0, -60);
    return controls(sim);
  });
  assert.equal(typed(ev, 'warp').length, 1);
  assert.deepEqual(typed(ev, 'freighterSafe').map((e) => e.credits), [rescueFor(3)]);
  assert.deepEqual(typed(ev, 'supply').map((e) => e.from), ['freighter']);
  assert.ok(ev.findIndex((e) => e.type === 'freighterSafe') < ev.findIndex((e) => e.type === 'warp'), 'paid before the warp');
});

test('once you are destroyed its clock stops: it never jumps for a dead pilot, so pays and gives nothing', () => {
  const { sim } = distressed();
  deep(freighterOf(sim)).left = 0.5;
  sim.killAllEnemies();
  sim.invincible = false;
  sim.player.dmg.shield = 0;
  boltDown(sim, sim.player, 'enemy', { damage: 1e9 });
  const ev = run(sim, 3, () => controls(sim));
  assert.equal(typed(ev, 'playerDestroyed').length, 1);
  assert.deepEqual([typed(ev, 'freighterSafe').length, typed(ev, 'supply').length, sim.rescue], [0, 0, 0]);
});

test('one freighter at a time: a call while one is out is lost, the debug call and the planned one alike', () => {
  const { seed, plan } = distressSeed(3);
  const sim = createSim({ seed, sector: sectorOf(3) });
  sim.invincible = true;
  run(sim, 0.1, () => controls(sim));
  const first = deep(landed(sim.callDistress()));
  assert.ok(first, 'the debug call comes in the first wave');
  assert.equal(sim.callDistress(), null, 'a second is refused');
  first.left = Infinity; // out until the planned wave
  let ev = [];
  while (!typed(ev, 'waveStart').some((w) => w.index === plan.wave)) {
    if (sim.phase === 'wave') sim.skipWave();
    ev = run(sim, 1, () => controls(sim));
  }
  assert.equal(typed(ev, 'distress').length, 0, 'the planned call is lost');
  assert.equal(freighterOf(sim), first);
  assert.equal(first.alive, true);
});

test("no debug call in a planet sector's legs: the freighter never crosses one", () => {
  const sim = createSim({ seed: 3, environment: 'belt', sector: { ...sectorOf(6), planet: true, stage: 'space' } });
  run(sim, 0.1, () => controls(sim));
  assert.equal(sim.callDistress(), null);
});

test('the wave does not clear while its raid flies', () => {
  const { sim } = distressed();
  deep(freighterOf(sim));
  const raid = new Set(raiders(sim));
  let ev = run(sim, 30, () => { // the rest of the wave comes, and goes as it comes
    for (const e of sim.enemies) if (!raid.has(e)) e.alive = false;
    return controls(sim);
  });
  assert.ok([...raid].some((e) => e.alive), 'the raid still flies');
  assert.equal(typed(ev, 'waveClear').length, 0, 'held by the raid');
  sim.killAllEnemies();
  ev = run(sim, 1, () => controls(sim));
  assert.equal(typed(ev, 'waveClear').length, 1, 'clear once it is gone');
});

// ---- Banked by the run, as a bounty is ----

test('its credits are banked by the run: across a warp, a leg, the end, and a death after the jump', () => {
  const { seed } = distressSeed(3);
  const run0 = { ...createRun(7), sector: 3, sectorSeed: seed };
  const sim = createSim(sectorOptions(run0));
  sim.invincible = true;
  flyUntil(sim, (ev) => {
    if (freighterOf(sim)) deep(freighterOf(sim));
    return ev.some((e) => e.type === 'freighterSafe');
  });
  assert.equal(sim.rescue, rescueFor(3));
  assert.equal(runCredits(run0, sim) - runCredits(run0, { ...sim, rescue: 0 }), rescueFor(3));
  assert.equal(foldLeg(run0, sim, 'surface').rescueCredits, rescueFor(3), 'across a leg');
  const next = advanceRun(run0, sim, routeCards(run0)[0]);
  assert.equal(next.rescueCredits, rescueFor(3), 'across a warp');
  const after = createSim(sectorOptions(next));
  assert.equal(after.rescue, 0, "a sector's sim starts afresh");
  after.player.alive = false;
  const ended = endRun(next, after, startingProgress(1));
  assert.equal(ended.summary.fromRescues, rescueFor(3), 'kept, dying included');
  assert.equal(ended.summary.fromTwists, 0, 'not a twist');
  assert.equal(ended.summary.credits, runCredits(next, after));
});

// ---- On screen ----

test('the roster: a line for the freighter after the wingmen, with its hull, shield and seconds to its jump; none once it is gone', () => {
  const { sim } = distressed();
  const [w] = landed(sim.callWing());
  const f = freighterOf(sim);
  f.dmg.hull = f.dmg.hullMax / 2;
  f.left = 12.3;
  const rows = rosterRows(sim);
  assert.deepEqual(rows.map((r) => r.callsign), [...sim.wing.map((x) => x.callsign), FREIGHTER_NAME]);
  assert.equal(rows[0].id, w.id);
  assert.deepEqual(rows.at(-1), { id: f.id, callsign: 'FREIGHTER', hull: 0.5, shield: 1, left: '13 S', kit: '', chips: [], tag: null, taken: false, lost: false, name: null });
  f.dmg.shield = 0;
  boltDown(sim, f, 'enemy', { damage: 1e9 });
  run(sim, 0.1, () => controls(sim));
  assert.ok(rosterRows(sim).every((r) => r.callsign !== FREIGHTER_NAME));
});

test('the distress call says it is coming, when its freighter is safe and with what pay, and when it is lost', () => {
  assert.equal(distressText({ type: 'distress' }), 'DISTRESS CALL · PROTECT THE FREIGHTER');
  assert.equal(messageFor({ type: 'distress' }, {}).centre, undefined, 'in the comms alone');
  assert.equal(distressText({ type: 'freighterSafe', credits: 200 }), 'FREIGHTER SAFE · +200 CREDITS');
  assert.equal(distressText({ type: 'freighterLost' }), 'FREIGHTER LOST');
});

test("the freighter's bracket is an open box of four corners", () => {
  assert.equal(freighterBox(20), 'M-20.0,-11.0 V-20.0 H-11.0 M11.0,-20.0 H20.0 V-11.0 M20.0,11.0 V20.0 H11.0 M-11.0,20.0 H-20.0 V11.0');
});

test('the radar shows the freighter in the ally colour at any range, held in at the rim when far', () => {
  const { sim } = distressed();
  const f = freighterOf(sim);
  sim.killAllEnemies();
  const me = { position: sim.player.flight.position.clone(), quaternion: sim.player.flight.quaternion.clone() };
  const blipOf = () => {
    const out = createBlips();
    return out.slice(0, radarBlips(sim, me, [], out)).filter((b) => b.shape === 'square');
  };
  assert.deepEqual(blipOf().map((b) => [b.color, b.pinned]), [[f.palette.glow, false]]);
  assert.equal(f.palette.glow, ALLY_COLOR);
  f.flight.position.copy(me.position).add(new Vector3(0, 0, -3 * RADAR_RANGE));
  assert.deepEqual(blipOf().map((b) => [b.color, b.pinned]), [[ALLY_COLOR, true]]);
});

test("the run summary shows what saved freighters paid, apart from the twists'", () => {
  const m = summaryModel(mergeSummary({ credits: 854, fromScore: 434, fromSectors: 200, fromChips: 20, fromRescues: 200 }));
  assert.deepEqual(m.details.find((d) => d.title === 'Credits +854').rows.slice(-2), [['Chips', '+20'], ['Rescues', '+200']]);
  assert.equal(mergeSummary({ fromRescues: 200 }).fromRescues, 200);
  assert.equal(mergeSummary({}).fromRescues, 0);
});

test('the freighter wears the ally livery, rimmed, and its design is about radius 10 with no guns', () => {
  for (let s = 1; s <= 12; s++) {
    const p = planShip(createRng(s), 'freighter');
    assert.ok(p.radius >= 9.5 && p.radius <= 10.5);
    assert.deepEqual(p.guns, []);
    assert.equal(p.engines.length, 4);
  }
  const { sim } = distressed();
  const { palette } = freighterOf(sim);
  assert.deepEqual([palette.glow, palette.rim, palette.finish], [ALLY_COLOR, ALLY_COLOR, 'worn']);
});
