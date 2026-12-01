// Objective sectors PR 3: intercept (the objective sectors design, "Intercept"). A courier of the side holding the
// space (the rogues' in open space), fast and lightly armed, warps in with its escort, crosses the sector toward a
// warp point and charges its jump there. You have until it jumps to destroy it. No waves, no boss. Won when it is
// destroyed; lost when it jumps, its escort staying to be destroyed. All or nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim, ARRIVE_TIME, CLEAR_BONUS, FLAWLESS_BONUS } from '../src/sim/world.js';
import { createRun, sectorOptions, waveCount, waveSize, WAVE_WEIGHT } from '../src/sim/run.js';
import { SHIP_IDS, SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { fillTerritory } from '../src/sim/territory.js';
import { waveScale } from '../src/sim/sectormix.js';
import {
  INTERCEPT_TIME, REAR_FIRST, REAR_LAST, ROUTE_LENGTH, START_OFF, WARP_HOLD, planIntercept,
} from '../src/sim/intercept.js';
import { DEDUCTION, OBJECTIVES, objectiveBonus, objectiveSizing } from '../src/sim/objectives.js';
import { ESCORT_REACH, ROLE_STATS, pickQuarry, rideable } from '../src/sim/ai.js';
import { huntable, yoursToTake } from '../src/sim/wing.js';
import { FLIGHT_DEFAULTS, forwardOf } from '../src/sim/flight.js';
import { STAR_HEAT_RANGE } from '../src/gen/scene.js';
import { createRng } from '../src/core/rng.js';
import { DT, controls, run } from './simkit.js';
import { pilot } from './curvekit.js';
import { arrivalText, bossBar, clearText, interceptNote, interceptText, phaseLabel, waveText } from '../src/ui/hud.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { intensityFor } from '../src/audio/music.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const WING = OBJECTIVES.intercept.wing;
const rivalOf = (side) => (side === 'compact' ? 'hegemony' : 'compact');
const ship = (side, seed, id = 'wayfarer') => shipStats({ ...startingProgress(seed), side }, id);

/** Sector `number` of a run flying for `side`, an intercept (with a wing of `wing`) in `slot`'s space: its sim, you invincible. */
function interceptSim({ number = 6, seed = 7, side = 'compact', wing = 0, slot = 'rival1', id = 'wayfarer' } = {}) {
  const territory = fillTerritory(slot, side, rivalOf(side));
  const run0 = { ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, territory, mix: { kind: 'intercept', wing } };
  const sim = createSim({ ...sectorOptions(run0), ship: ship(side, seed, id) });
  sim.invincible = true;
  return sim;
}

const courierOf = (sim) => sim.enemies.find((e) => e.role === 'courier') ?? null;

/** Your controls parked out of the fight: far above the arena, still, nothing pressed. */
function idle(sim) {
  sim.player.flight.position.set(0, 1500, 0);
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim);
}

/** Your controls parked at `home` (where you started, off the courier's line, your wing beside you): still, nothing pressed. */
function idleAt(sim, home) {
  sim.player.flight.position.copy(home);
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim);
}

/** One overwhelming player shot from above on ship `e`, and a step. */
function strike(sim, e, damage = 1e7, make = () => controls(sim)) {
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, e.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, make());
  return sim.drainEvents();
}

/**
 * Your controls going after the courier: for where it will be (led by your closing time), at full throttle, boosting
 * while it is far and the boost has charge to spare. Once it is gone, held still.
 */
function chase(sim) {
  const c = courierOf(sim), p = sim.player.flight;
  if (!c?.alive) return controls(sim);
  const d = c.flight.position.distanceTo(p.position), t = d / Math.max(60, p.velocity.length());
  const aim = c.flight.position.clone().addScaledVector(c.flight.velocity, Math.min(t, 6)).sub(p.position).normalize();
  return controls(sim, { aimDir: aim, throttle: 1, boost: d > 260 && p.boost > 20 });
}

// ---- The plan ----

test("an intercept's attacks weigh what its space's sizing says of the sector's waves (a border's as its waves are), one attack a wave: its escort first, then its rearguard by the clock", () => {
  for (const slot of ['rival1', 'border', 'open']) {
    const territory = fillTerritory(slot, 'compact', 'hegemony');
    for (const s of [3, 7, 12]) {
      for (const wing of [0, WING]) {
        const mix = { kind: 'intercept', wing };
        for (let seed = 0; seed < 8; seed++) {
          const plan = planIntercept(createRng(seed).fork('courier'), s, { territory, mix });
          assert.equal(plan.attacks.length, waveCount(s));
          plan.attacks.forEach((a, w) => {
            if (slot === 'border') return; // a border's Bloom groups are shoals of a drawn size (see run.js planWaves): sized as a border's waves are
            const weight = a.groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0);
            assert.ok(Math.abs(weight - Math.round(objectiveSizing(mix, territory).weight * waveScale(mix) * waveSize(s, w))) <= 1, `${slot} sector ${s} attack ${w}: ${weight}`);
          });
          assert.equal(plan.attacks[0].at, 0, 'the escort comes with the courier');
          assert.equal(plan.attacks[1].at, REAR_FIRST);
          assert.ok(Math.abs(plan.attacks.at(-1).at - REAR_LAST * INTERCEPT_TIME) < 1e-9, 'the last leaves time to catch it');
          assert.ok(plan.attacks.every((a, i) => i === 0 || a.at > plan.attacks[i - 1].at));
          assert.ok(plan.attacks.flatMap((a) => a.groups).every((g) => g.role !== 'courier'), 'the courier is its own, not a wave\'s');
        }
      }
    }
  }
});

// ---- The sector ----

test('an intercept has no waves and no boss: a courier of the holder, fenced, in its side\'s look, at its route\'s start, and you off its line facing it', () => {
  for (const [side, slot, holder] of [['compact', 'rival1', 'hegemony'], ['hegemony', 'rival1', 'compact'], ['compact', 'open', 'rogue'], ['hegemony', 'border', 'compact']]) {
    const sim = interceptSim({ side, slot, number: 8 });
    sim.drainEvents();
    assert.deepEqual(sim.waves, []);
    const m = sim.mission;
    assert.deepEqual({ kind: m.kind, total: m.total, saved: m.saved, done: m.done, won: m.won }, { kind: 'intercept', total: 1, saved: 0, done: false, won: null });
    assert.equal(m.left, INTERCEPT_TIME);
    const c = courierOf(sim);
    assert.ok(c, `${side} ${slot}: the courier is out`);
    assert.equal(c.side, holder, `${side} in ${slot}: the holder's courier`);
    assert.equal(c.fenced, true, 'fenced: only your side hurts it');
    assert.ok(c.plan.design.startsWith(`${holder}-courier`), c.plan.design);
    assert.ok(c.plan.engines.length >= 3, 'a cluster of engines: built to run');
    assert.equal(c.plan.guns.length, 0, 'no guns: its arms are mines astern');
    const r = m.route;
    assert.ok(c.flight.position.distanceTo(r.start) < 100, 'at its route\'s start');
    assert.ok(Math.abs(r.end.distanceTo(r.start) - ROUTE_LENGTH) < 1e-6);
    const off = sim.player.flight.position.clone();
    assert.ok(Math.abs(off.dot(r.across) + START_OFF) < 1 && Math.abs(off.dot(r.dir)) < 1, 'you start off the middle of its line');
    const toCourier = r.start.clone().sub(off).normalize();
    assert.ok(forwardOf(sim.player.flight.quaternion, new Vector3()).dot(toCourier) > 0.95, 'facing where it warps in');
    assert.equal(sim.distress, null, 'no distress call comes to an intercept');
    assert.equal(sim.boss, null);
  }
});

test("the courier's route keeps clear of every body's heat and inside the arena; you start inside it too", () => {
  for (const side of ['compact', 'hegemony']) for (let seed = 1; seed <= 30; seed++) {
    const sim = interceptSim({ seed, number: 4 + (seed % 9), side });
    const r = sim.mission.route;
    for (const p of [r.start, r.end]) assert.ok(p.length() < sim.plan.arena - 100, `${side} seed ${seed}: an end past the arena`);
    for (const b of sim.bodies) {
      const t = Math.min(r.length, Math.max(0, b.pos.clone().sub(r.start).dot(r.dir)));
      const gap = r.start.clone().addScaledVector(r.dir, t).distanceTo(b.pos) - b.radius * STAR_HEAT_RANGE;
      assert.ok(gap > 0, `${side} seed ${seed}: its line in a body's heat`);
    }
    assert.ok(sim.player.flight.position.length() < sim.plan.arena - 100);
  }
});

test('the courier crosses toward its warp point, charges its jump there, and jumps when the clock runs out: lost, the escort staying', () => {
  const sim = interceptSim({ seed: 3, number: 6 });
  const c = courierOf(sim), end = sim.mission.route.end;
  const events = [];
  let charged = null;
  for (let i = 0; i < 60 * (INTERCEPT_TIME + 1) && !sim.mission.done; i++) {
    sim.step(DT, idle(sim));
    const evs = sim.drainEvents();
    events.push(...evs);
    if (charged === null && typed(evs, 'courierCharge').length) charged = sim.time;
  }
  assert.ok(charged !== null && charged < INTERCEPT_TIME - 15, `it reached its warp point at ${charged} s`);
  assert.equal(typed(events, 'courierJump').length, 1);
  assert.ok(c.flight.position.distanceTo(end) <= WARP_HOLD + 5, 'it jumped from its warp point');
  assert.equal(c.alive, false);
  assert.ok(!sim.enemies.includes(c));
  assert.deepEqual({ done: sim.mission.done, won: sim.mission.won, saved: sim.mission.saved }, { done: true, won: false, saved: 0 });
  assert.equal(phaseLabel(sim), 'COURIER ESCAPED · CLEAR THE ESCORT');
  const out = sim.enemies.filter((e) => e.alive && e.attacker).length;
  assert.ok(out > 0, 'its escort stays');
  const waveAt = sim.waveIndex;
  run(sim, 20, () => idle(sim));
  assert.equal(sim.waveIndex, waveAt, 'no more attacks come once it is decided');
  // The clear: no bonus, the kill pay halved.
  sim.killScore = 800;
  const before = sim.score;
  sim.killAllEnemies();
  const clear = typed(run(sim, 0.5, () => idle(sim)), 'sectorClear')[0];
  assert.ok(clear, 'cleared once the escort is down');
  assert.equal(clear.boss, 0);
  assert.deepEqual(clear.objective, { kind: 'intercept', saved: 0, total: 1, won: false, deduction: DEDUCTION * 800 });
  assert.equal(sim.score - before, clear.bonus - DEDUCTION * 800);
});

test('won: the courier destroyed, the HUD says so, no more attacks come, and the sector clears once the escort is down, the whole bonus in place of a boss', () => {
  const sim = interceptSim({ seed: 5, number: 7 });
  run(sim, 6, () => idle(sim));
  const c = courierOf(sim);
  const events = strike(sim, c);
  assert.equal(typed(events, 'courierDown').length, 1);
  assert.deepEqual({ done: sim.mission.done, won: sim.mission.won, saved: sim.mission.saved }, { done: true, won: true, saved: 1 });
  assert.equal(phaseLabel(sim), 'COURIER DOWN · CLEAR THE ESCORT');
  const waveAt = sim.waveIndex;
  // A result decided late never overwrites an earlier one: the clock running out changes nothing.
  run(sim, INTERCEPT_TIME + 2, () => idle(sim));
  assert.equal(sim.waveIndex, waveAt);
  assert.deepEqual({ won: sim.mission.won, saved: sim.mission.saved }, { won: true, saved: 1 });
  sim.killAllEnemies();
  const clear = typed(run(sim, 0.5, () => idle(sim)), 'sectorClear')[0];
  assert.ok(clear);
  assert.equal(clear.boss, 10 * objectiveBonus(7));
  assert.deepEqual(clear.objective, { kind: 'intercept', saved: 1, total: 1, won: true, deduction: 0 });
  assert.ok(clear.bonus === CLEAR_BONUS * 7 || clear.bonus === (CLEAR_BONUS + FLAWLESS_BONUS) * 7);
});

test('a jump after its kill, or a kill after its jump, never happens: the first result stands', () => {
  const sim = interceptSim({ seed: 9 });
  run(sim, INTERCEPT_TIME + 0.5, () => idle(sim));
  assert.equal(sim.mission.won, false);
  const gone = typed(run(sim, 1, () => idle(sim)), 'courierDown');
  assert.equal(gone.length, 0);
  assert.equal(sim.mission.won, false);
});

test('every attack comes: none waits on a spot it cannot find, holding back those after it', () => {
  for (const [side, slot, seed, number] of [['compact', 'rival1', 8, 4], ['compact', 'open', 16, 9], ['hegemony', 'border', 8, 12], ['hegemony', 'rival1', 2, 7]]) {
    const sim = interceptSim({ side, slot, seed, number });
    const planned = sim.mission.attacks.map((a) => a.groups.reduce((n, g) => n + g.count, 0));
    const came = planned.map(() => 0);
    const c = courierOf(sim);
    for (let i = 0; i < 60 * (INTERCEPT_TIME - 2); i++) {
      c.dmg.hull = c.dmg.hullMax;
      sim.step(DT, idle(sim));
      const events = sim.drainEvents();
      // room on the field for the next each second, so only a spot, not the field's room, could hold one back
      if (i % 60 === 59) for (const e of [...sim.enemies]) if (e !== c && e.alive) events.push(...strike(sim, e, 1e7, () => idle(sim)));
      for (const e of typed(events, 'spawn')) if (e.ship.attacker) came[e.ship.wave]++;
    }
    assert.deepEqual(came, planned, `${side} ${slot} seed ${seed} sector ${number}`);
  }
});

test("its escort's darts fly guard on the courier until you come near it, as a Reaver's do; the rest come for you", () => {
  let guarded = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const sim = interceptSim({ seed, number: 6 });
    run(sim, 4, () => idle(sim));
    const c = courierOf(sim);
    for (const e of sim.enemies.filter((x) => x.role === 'dart' && x.wave === 0)) {
      assert.equal(e.ai.guard, c, `seed ${seed}: a dart of its escort guards it`);
      guarded++;
    }
  }
  assert.ok(guarded > 0, 'some escorts hold darts');
});

test("a hit on the courier breaks its escort's darts off after you, for good, as a hit on a Reaver does", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const sim = interceptSim({ seed, number: 6 });
    run(sim, 4, () => idle(sim));
    const c = courierOf(sim);
    const darts = sim.enemies.filter((e) => e.alive && e.ai?.guard === c);
    if (darts.length === 0) continue;
    strike(sim, c, 1, () => idle(sim)); // a scratch, from you
    for (const e of darts) {
      assert.equal(e.ai.guard, null, `seed ${seed}: off its guard`);
      assert.equal(e.ai.quarry, sim.player, 'after you');
    }
    return;
  }
  assert.fail('no escort held darts');
});

test('the courier is fenced: no other side takes it as a quarry or hurts it, so no rival catches it for you', () => {
  const sim = interceptSim({ side: 'hegemony', slot: 'border', number: 9, seed: 4 });
  run(sim, 3, () => idle(sim));
  const c = courierOf(sim);
  const creature = sim.spawnEnemy('jelly', c.flight.position.clone().add(new Vector3(0, 0, 60)));
  assert.notEqual(pickQuarry(creature, sim), c);
  const hull = c.dmg.hull + c.dmg.shield;
  sim.projectiles.spawn({ pos: c.flight.position.clone().add(new Vector3(0, c.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage: 500, owner: 'enemy', life: 1, radius: 0.6, source: creature.id, side: 'bloom' });
  sim.step(DT, idle(sim));
  assert.equal(c.dmg.hull + c.dmg.shield, hull, "another side's fire passes it by");
  assert.equal(rideable(c, sim, creature) && pickQuarry(creature, sim) === c, false);
});

test("the wing flies with you and never chases the courier on its own: it is the wing's only as your target", () => {
  const sim = interceptSim({ seed: 6, wing: WING });
  run(sim, 3, () => idle(sim));
  const c = courierOf(sim);
  assert.ok(sim.wing.length > 0);
  for (const w of sim.wing) {
    assert.equal(huntable(w, c, sim), false, 'not on its own');
    sim.player.target = c;
    assert.equal(huntable(w, c, sim), true, 'but as your target');
    sim.player.target = null;
  }
  assert.equal(yoursToTake(c), true, "a called strike's fighters and a formation wingman's snap shots pass it by too (see wing.js strikeFoe, crossing)");
});

test("a called strike's fighters, with no target of yours, go for the nearest fair enemy but never the courier", () => {
  const sim = interceptSim({ seed: 6, wing: WING });
  run(sim, 3, () => idle(sim));
  const c = courierOf(sim);
  for (const e of sim.enemies) if (e !== c) e.alive = false; // the courier the only enemy out
  const w = sim.wing[0];
  w.job = 'strike'; // as a Talons call's fighter (see abilities.js)
  sim.player.flight.position.copy(c.flight.position).add(new Vector3(0, 40, 0)); // nearest you
  for (let i = 0; i < 30; i++) {
    sim.player.target = null;
    sim.step(DT, controls(sim));
    sim.drainEvents();
    assert.notEqual(w.mind.foe, c, 'it leaves the courier to you');
  }
});

test('the courier drops mines astern at a chaser close behind it', () => {
  const sim = interceptSim({ seed: 12, number: 6 });
  run(sim, 8, () => idle(sim));
  const c = courierOf(sim);
  let drops = 0;
  for (let i = 0; i < 60 * 8; i++) {
    const back = forwardOf(c.flight.quaternion, new Vector3()).multiplyScalar(-ROLE_STATS.courier.mines.reach * 0.6);
    sim.player.flight.position.copy(c.flight.position).add(back);
    sim.player.flight.velocity.copy(c.flight.velocity);
    sim.step(DT, controls(sim));
    drops += typed(sim.drainEvents(), 'mineDrop').length;
  }
  assert.ok(drops >= Math.floor(8 / ROLE_STATS.courier.mines.gap) - 1, `${drops} mines in 8 s`);
});

// ---- The anti-goals ----

/**
 * The runs the anti-goals are measured over: both sides, in rival space, open space and a border, sectors 4, 8 and 12,
 * seeds 1 to 4 for a chase; seed 1 alone with you idle (the clock's whole length each, as a defend's idle runs are).
 */
const RUNS = ['compact', 'hegemony'].flatMap((side) => ['rival1', 'open', 'border'].flatMap((slot) => [4, 8, 12].flatMap((number) => [1, 2, 3, 4].map((seed) => ({ side, slot, number, seed })))));
const IDLE_RUNS = RUNS.filter((r) => r.seed === 1);

/**
 * Fly `sim`'s intercept to its decision with you idle where you started (its line passing START_OFF off you, your wing
 * beside you), or, with `hunter` (a pilot from curvekit.js),
 * going after the courier (see chase): every HUNT_TICK while you are within HUNT_RANGE of it, it takes the pilot's
 * model damage per second times HUNT_SHARE (on target that share of the time), in its kind. Returns `{ won, at }`:
 * whether it was won, and when (seconds into the sector) it was decided.
 */
function flyIntercept(sim, hunter = null) {
  const home = sim.player.flight.position.clone();
  let next = HUNT_TICK;
  for (let i = 0; i < 60 * (INTERCEPT_TIME + 2) && !sim.mission.done; i++) {
    const c = courierOf(sim);
    next -= DT;
    if (hunter && next <= 0) {
      next = HUNT_TICK;
      if (c?.alive && c.arrival <= 0 && c.flight.position.distanceTo(sim.player.flight.position) <= HUNT_RANGE) {
        sim.projectiles.spawn({
          pos: c.flight.position.clone().add(new Vector3(0, c.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage: hunter.dps * HUNT_TICK * HUNT_SHARE,
          owner: 'player', life: 1, radius: 0.6, source: -1, side: null, damageKind: hunter.kind,
        });
      }
    }
    sim.step(DT, hunter ? chase(sim) : idleAt(sim, home));
    sim.drainEvents();
  }
  return { won: sim.mission.won === true, at: sim.mission.elapsed };
}
const HUNT_TICK = 0.25, HUNT_SHARE = 0.5, HUNT_RANGE = 300;

test('allies never win it for you, and it is never lost in the opening: with you idle, the courier gets away in most runs at every wing size, and only as the clock runs out', (t) => {
  for (const wing of [0, WING]) {
    let won = 0;
    for (const r of IDLE_RUNS) {
      const out = flyIntercept(interceptSim({ ...r, wing }));
      if (out.won) won++;
      else assert.ok(out.at >= INTERCEPT_TIME - 1e-6, `${JSON.stringify(r)} wing ${wing}: lost at ${out.at.toFixed(1)} s`);
    }
    t.diagnostic(`wing ${wing}: won ${won} of ${IDLE_RUNS.length} with you idle`);
    assert.ok(won <= IDLE_RUNS.length / 8, `a wing of ${wing} won ${won} of ${IDLE_RUNS.length}`);
  }
});

test('a pilot who goes after it wins: a chase with a stand-in at half its model damage catches it in most runs', (t) => {
  for (const wing of [0, WING]) {
    let won = 0;
    for (const r of RUNS) if (flyIntercept(interceptSim({ ...r, wing }), pilot(r.number <= 4 ? 3 : 5, 1, r.side)).won) won++;
    t.diagnostic(`wing ${wing}: won ${won} of ${RUNS.length} chased`);
    assert.ok(won >= 0.9 * RUNS.length, `won ${won} of ${RUNS.length}`);
  }
});

test("never unwinnable from the start: every one of the six ships, stock, even the slowest, reaches the courier with most of its clock left", (t) => {
  const slowest = Math.min(...SHIP_IDS.map((id) => SHIPS[id].speed));
  const courier = ROLE_STATS.courier.flight;
  // On paper: the slowest ship at cruise reaches the courier's line before the courier reaches the middle of it, and
  // its boost outruns it.
  assert.ok(START_OFF / (FLIGHT_DEFAULTS.maxSpeed * slowest) < ROUTE_LENGTH / 2 / courier.maxSpeed, 'it meets the line ahead of the courier');
  assert.ok(FLIGHT_DEFAULTS.boostSpeed * slowest > 1.5 * courier.maxSpeed, 'its boost outruns it');
  // In the sim: flown after it, each ship comes within HUNT_RANGE of it with at least half its clock left.
  for (const id of SHIP_IDS) {
    let worst = Infinity;
    for (const [side, seed] of [['compact', 1], ['hegemony', 2], ['compact', 3], ['hegemony', 4]]) {
      const sim = interceptSim({ side, seed, number: 8, id });
      let reached = null;
      for (let i = 0; i < 60 * INTERCEPT_TIME && reached === null; i++) {
        sim.step(DT, chase(sim));
        sim.drainEvents();
        const c = courierOf(sim);
        if (c?.alive && c.flight.position.distanceTo(sim.player.flight.position) <= HUNT_RANGE) reached = sim.mission.left;
      }
      assert.ok(reached !== null, `${id} ${side} seed ${seed}: never reached it`);
      worst = Math.min(worst, reached);
    }
    t.diagnostic(`${id}: reaches it with ${worst.toFixed(1)} s of ${INTERCEPT_TIME} left at worst`);
    assert.ok(worst >= INTERCEPT_TIME / 2, `${id}: ${worst.toFixed(1)} s left`);
  }
});

test('an intercept replays from its seed', () => {
  const trace = () => {
    const sim = interceptSim({ seed: 21, number: 7 });
    run(sim, 30, () => controls(sim, { throttle: 0.4 }));
    return [sim.enemies.length, ...sim.enemies.map((e) => `${e.role}:${e.flight.position.toArray().map((v) => v.toFixed(3)).join(',')}`)].join('|');
  };
  assert.equal(trace(), trace());
});

test('an intercept plays no twist, even one handed to it; the debug skip wins it', () => {
  const territory = fillTerritory('rival1', 'compact', 'hegemony');
  const run0 = { ...createRun(7, [], 'wayfarer', 'compact'), sector: 6, planet: false, twist: 'ambush', territory, mix: { kind: 'intercept', wing: 0 } };
  const sim = createSim({ ...sectorOptions(run0), ship: ship('compact', 7) });
  assert.equal(sim.twist, null);
  run(sim, ARRIVE_TIME + 1, () => controls(sim));
  assert.equal(sim.phase, 'intercept');
  sim.skipWave();
  assert.equal(sim.mission.won, true);
  assert.ok(sim.enemies.every((e) => !e.alive || !e.attacker));
});

// ---- On the HUD ----

test('the HUD line: the clock and the courier\'s health, charging once it is at its warp point, then once decided, what is left to do', () => {
  const sim = interceptSim();
  run(sim, ARRIVE_TIME + 1, () => idle(sim));
  const c = courierOf(sim), d = c.dmg;
  sim.mission.left = 52.2;
  d.shield = 0;
  d.hull = 0.64 * (d.hullMax + d.shieldMax);
  assert.equal(phaseLabel(sim), 'INTERCEPT · 0:53 · COURIER 64%');
  sim.mission.charging = true;
  assert.equal(phaseLabel(sim), 'INTERCEPT · 0:53 · CHARGING ITS JUMP · COURIER 64%');
  Object.assign(sim.mission, { done: true, won: true, saved: 1 });
  assert.equal(phaseLabel(sim), 'COURIER DOWN · CLEAR THE ESCORT');
  Object.assign(sim.mission, { won: false, saved: 0 });
  assert.equal(phaseLabel(sim), 'COURIER ESCAPED · CLEAR THE ESCORT');
  assert.equal(intensityFor('intercept'), 'fight');
});

test('the messages: an intercept arrives saying so (and its wing), its attacks say whose they are, the courier charging, down or away', () => {
  assert.match(arrivalText(interceptSim()), /\nINTERCEPT · DESTROY THE COURIER BEFORE IT JUMPS · 1:15$/);
  assert.match(arrivalText(interceptSim({ wing: WING })), /\nINTERCEPT · DESTROY THE COURIER BEFORE IT JUMPS · 1:15 · (AN ELITE WINGMAN FLIES|2 WINGMEN FLY) WITH YOU$/);
  assert.equal(interceptNote({ mission: null, wing: [] }), '', 'none outside an intercept');
  assert.equal(waveText({ index: 0, total: 4, from: 'escort' }), 'ATTACK 1/4 · ITS ESCORT');
  assert.equal(waveText({ index: 2, total: 4, from: 'rearguard' }), 'ATTACK 3/4 · ITS REARGUARD');
  assert.equal(interceptText({ type: 'courierCharge' }), 'COURIER CHARGING ITS JUMP');
  assert.equal(interceptText({ type: 'courierDown' }), 'COURIER DOWN · CLEAR THE ESCORT');
  assert.equal(interceptText({ type: 'courierJump' }), 'COURIER ESCAPED · NO BONUS · KILL PAY HALVED');
});

test('the clear says how the intercept went: won, with what it paid; lost, with what it cost', () => {
  const objective = (won, deduction) => ({ kind: 'intercept', saved: won ? 1 : 0, total: 1, won, deduction });
  assert.equal(clearText({ role: 'intercept', bonus: 100, boss: 400, flawless: false, objective: objective(true, 0) }), 'COURIER DOWN · SECTOR CLEAR · +500');
  assert.equal(clearText({ role: 'intercept', bonus: 100, boss: 400, flawless: true, objective: objective(true, 0) }), 'COURIER DOWN · SECTOR CLEAR · +500 · FLAWLESS');
  assert.equal(clearText({ role: 'intercept', bonus: 100, boss: 0, flawless: false, objective: objective(false, 350) }), 'COURIER ESCAPED · SECTOR CLEAR · +100 · −350');
});

test('the courier is marked: its bar in the boss bar\'s place, and a diamond on the radar held in at the rim when far', () => {
  const sim = interceptSim();
  run(sim, 3, () => idle(sim));
  const c = courierOf(sim);
  const bar = bossBar(sim);
  assert.equal(bar.name, 'COURIER');
  assert.ok(bar.hull > 0.99 && bar.shield > 0.99);
  assert.deepEqual(bar.marks, []);
  const me = { position: sim.player.flight.position.clone(), quaternion: sim.player.flight.quaternion.clone() };
  const diamonds = () => {
    const out = createBlips();
    return out.slice(0, radarBlips(sim, me, [], out)).filter((b) => b.shape === 'diamond').map((b) => [b.color, b.pinned]);
  };
  assert.deepEqual(diamonds(), [[c.palette.glow, true]], 'far off: held in at the rim');
  me.position.copy(c.flight.position).add(new Vector3(0, 0, 100));
  assert.deepEqual(diamonds(), [[c.palette.glow, false]]);
  strike(sim, c);
  assert.equal(bossBar(sim), null, 'gone with it');
});
