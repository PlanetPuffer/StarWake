// Objective sectors PR 1: escort (the objective sectors design, "Escort"). Your side's convoy of three freighters
// crosses the sector from one edge toward a warp point at the far side; the holder's attackers come in groups along
// the route, from ahead and the flanks, for the freighters. No waves, no boss. Won with any freighter through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { createRun, sectorOptions, waveCount, waveSize, WAVE_WEIGHT } from '../src/sim/run.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { fillTerritory } from '../src/sim/territory.js';
import { waveScale } from '../src/sim/sectormix.js';
import { ARRIVE_TIME, CLEAR_BONUS, FLAWLESS_BONUS } from '../src/sim/world.js';
import { FREIGHTER_HULL, FREIGHTER_SHIELD, FREIGHTER_SPEED } from '../src/sim/distress.js';
import { ATTACK_AHEAD, CONVOY_SIZE, FAIR_AHEAD, FAIR_START, ROUTE_LENGTH, planEscort } from '../src/sim/escort.js';
import { DEDUCTION, OBJECTIVES, objectiveBonus, objectiveSizing } from '../src/sim/objectives.js';
import { wingGrowth } from '../src/sim/wing.js';
import { forwardOf } from '../src/sim/flight.js';
import { rideable } from '../src/sim/ai.js';
import { createRng } from '../src/core/rng.js';
import { DT, controls, run } from './simkit.js';
import { pilot } from './curvekit.js';
import { arrivalText, clearText, distressText, escortNote, escortText, phaseLabel, rosterRows, waveText } from '../src/ui/hud.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const ESCORT = Object.freeze({ kind: 'escort', wing: 0 });
const ship = (side, seed) => shipStats({ ...startingProgress(seed), side });

/**
 * Sector `number` of a run flying for `side`, an escort (with a wing of `wing`) in `slot`'s space (see
 * fillTerritory): its sim, the player invincible.
 */
function escortSim({ number = 6, seed = 7, side = 'compact', wing = 0, slot = 'rival1' } = {}) {
  const territory = fillTerritory(slot, side, side === 'compact' ? 'hegemony' : 'compact');
  const run0 = { ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, territory, mix: { ...ESCORT, wing } };
  const sim = createSim({ ...sectorOptions(run0), ship: ship(side, seed) });
  sim.invincible = true;
  return sim;
}

const convoy = (sim) => sim.freighters.filter((f) => f.convoy !== undefined);
const live = (sim) => convoy(sim).filter((f) => f.alive);

/** One overwhelming hit from above on freighter `f` (a fenced shot, which hurts only your side), and a step. */
function sink(sim, f) {
  const from = f.flight.position.clone().add(new Vector3(0, f.radius + 3, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -400, 0), damage: 1e7, owner: 'enemy', life: 1, radius: 0.6, source: -1, side: null });
  sim.step(DT, controls(sim));
  return sim.drainEvents();
}

/** Your controls parked out of the fight: far above the route, still, nothing pressed. */
function idle(sim) {
  sim.player.flight.position.set(0, 1500, 0);
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim);
}

/** Step until the convoy has arrived (out of hyperspace). */
const arrive = (sim) => run(sim, 4, () => controls(sim));

test('an escort sector has no waves and no boss: a convoy of three of your side, on the distress freighter\'s hull, beside you', () => {
  const sim = escortSim();
  const events = sim.drainEvents();
  assert.deepEqual(sim.waves, []);
  assert.deepEqual(
    { kind: sim.mission.kind, total: sim.mission.total, saved: sim.mission.saved, lost: sim.mission.lost, done: sim.mission.done, won: sim.mission.won },
    { kind: 'escort', total: CONVOY_SIZE, saved: 0, lost: 0, done: false, won: null },
  );
  assert.equal(CONVOY_SIZE, 3);
  const fs = convoy(sim);
  assert.equal(fs.length, 3);
  for (const f of fs) {
    assert.equal(f.side, 'compact');
    assert.equal(f.role, 'freighter');
    assert.equal(f.freighter, true);
    assert.ok(Math.abs(f.dmg.hullMax - FREIGHTER_HULL * wingGrowth(sim.difficulty.hull)) < 1e-9);
    assert.equal(f.dmg.shieldMax, FREIGHTER_SHIELD);
    assert.ok(f.flight.position.distanceTo(sim.player.flight.position) < 200, 'beside you');
  }
  assert.equal(new Set(fs.map((f) => f.plan.seed ?? f.id)).size, 3);
  assert.equal(typed(events, 'warpIn').filter((e) => fs.some((f) => f.id === e.id)).length, 3, 'they jump in');
  assert.equal(typed(events, 'convoyArrive').length, 1);
  // You face along the route, toward the warp point.
  const toEnd = sim.mission.route.end.clone().sub(sim.player.flight.position).normalize();
  assert.ok(forwardOf(sim.player.flight.quaternion, new Vector3()).dot(toEnd) > 0.95);
  // Only you start by the convoy: the arena's home (what strays turn back to) stays its middle.
  assert.ok(sim.player.flight.position.length() > 1000, 'you start near the edge, by the convoy');
  assert.equal(sim.startPoint.length(), 0, "the arena's home is its middle");
});

test('the convoy crosses the sector slowly from one edge to a warp point at the far side, and through it is won: the bonus in place of a boss', () => {
  const sim = escortSim({ number: 6 });
  const { start, end } = sim.mission.route;
  assert.ok(start.distanceTo(end) >= ROUTE_LENGTH - 1 && ROUTE_LENGTH >= 2000, 'across the arena');
  const score0 = sim.score;
  const events = [];
  let crossed = null;
  for (let i = 0; i < 60 * 160 && !crossed; i++) {
    sim.killAllEnemies(); // nothing gets at it
    sim.step(DT, controls(sim));
    for (const f of live(sim)) assert.ok(f.flight.velocity.length() <= FREIGHTER_SPEED + 1e-6, 'slowly: never past a freighter\'s top speed');
    events.push(...sim.drainEvents());
    if (sim.cleared) crossed = sim.time;
  }
  assert.ok(crossed !== null, 'cleared');
  assert.ok(crossed > 90 && crossed < 140, `crossed in ${crossed.toFixed(0)} s`);
  assert.equal(typed(events, 'convoySafe').length, 3);
  assert.equal(typed(events, 'bossWarning').length, 0, 'no boss');
  assert.equal(sim.mission.saved, 3);
  assert.equal(sim.mission.won, true);
  const clear = typed(events, 'sectorClear')[0];
  assert.equal(clear.role, 'escort');
  assert.equal(clear.boss, 10 * objectiveBonus(6), 'the whole bonus, in score as a boss pays');
  assert.deepEqual(clear.objective, { kind: 'escort', saved: 3, total: 3, won: true, deduction: 0 });
  assert.equal(sim.score - score0, CLEAR_BONUS * 6 + (sim.flawless ? FLAWLESS_BONUS * 6 : 0) + 10 * objectiveBonus(6));
  assert.equal(sim.phase, 'gate');
});

test("the attackers come in groups along the route, from ahead and the flanks, the holder's, sized as the sector's waves", () => {
  for (const [side, slot, holder] of [['compact', 'rival1', 'hegemony'], ['hegemony', 'rival1', 'compact'], ['compact', 'open', 'rogue']]) {
    const sim = escortSim({ side, slot, seed: 11 });
    const ids = new Set(convoy(sim).map((f) => f.id));
    const spawns = [];
    for (let i = 0; i < 60 * 130 && !sim.mission.done; i++) {
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) {
        if (ev.type !== 'spawn' || ids.has(ev.ship.id) || !ev.ship.attacker) continue;
        const near = Math.min(...live(sim).map((f) => f.flight.position.distanceTo(ev.ship.flight.position)));
        spawns.push({ t: sim.time, ship: ev.ship, near, along: sim.mission.progress });
      }
      for (const f of live(sim)) { // keep the convoy whole, so every attack comes
        f.dmg.hull = f.dmg.hullMax;
        f.dmg.shield = f.dmg.shieldMax;
      }
      sim.killAllEnemies();
    }
    assert.ok(spawns.length > 0, `${side} in ${slot}`);
    const first = Math.min(...spawns.map((s) => s.t));
    assert.ok(first >= FAIR_START - 1e-6, 'none before the convoy has been under way its fair start');
    assert.ok(first < FAIR_START + 1, `the first comes at the fair start, counted from the convoy's arrival: ${first.toFixed(2)}`);
    assert.ok(spawns[0].near > FAIR_AHEAD - 100, `the first come in well ahead: ${spawns[0].near.toFixed(0)}`);
    assert.ok(Math.min(...spawns.map((s) => s.near)) > 250, 'they come in at a distance, never on top of a freighter');
    for (const s of spawns) assert.ok(s.ship.side === holder || s.ship.side === 'compact' || s.ship.side === 'hegemony', s.ship.side);
    assert.ok(spawns.filter((s) => s.ship.side === holder).length / spawns.length > 0.9, `the holder's: ${holder}`);
    const times = [...new Set(spawns.map((s) => Math.round(s.t / 5)))];
    assert.ok(times.length >= 3, 'in groups along the route, not all at once');
  }
});

test("an escort's attacks weigh what its space's sizing says of the sector's waves (a wing's as a squadron of two's), one attack a wave", () => {
  for (const slot of ['rival1', 'open']) {
    const territory = fillTerritory(slot, 'compact', 'hegemony');
    for (const s of [3, 6, 12]) {
      for (const wing of [0, OBJECTIVES.escort.wing]) {
        const mix = { ...ESCORT, wing };
        for (let seed = 0; seed < 10; seed++) {
          const plan = planEscort(createRng(seed).fork('convoy'), s, { territory, mix });
          assert.equal(plan.attacks.length, waveCount(s));
          plan.attacks.forEach((a, w) => {
            const weight = a.groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0);
            assert.ok(Math.abs(weight - Math.round(objectiveSizing(mix, territory).weight * waveScale(mix) * waveSize(s, w))) <= 1, `${slot} sector ${s} attack ${w}: ${weight}`);
          });
          assert.deepEqual([plan.attacks[0].at, plan.attacks[0].from, plan.attacks[0].ahead], [0, 'ahead', FAIR_AHEAD], 'the first: at the fair start, from ahead, well out');
          for (const a of plan.attacks.slice(1)) assert.ok(['ahead', 'left', 'right'].includes(a.from) && a.ahead === ATTACK_AHEAD);
          assert.ok(plan.attacks.every((a, i) => i === 0 || a.at > plan.attacks[i - 1].at));
        }
      }
    }
  }
});

test('the attackers go for the freighters: a freighter is a ship of your side, so the quarry rules find it', () => {
  const sim = escortSim({ seed: 5 });
  let onFreighter = 0;
  run(sim, 40, () => {
    sim.player.flight.position.set(0, 1400, 0); // you are far off: only the convoy is near them
    onFreighter += sim.enemies.filter((e) => e.alive && e.ai?.quarry?.convoy !== undefined).length;
    return controls(sim);
  });
  assert.ok(onFreighter > 0);
});

test('lost: every freighter down, the HUD says so, no more attacks come, the rest stay, and the clear takes the deduction', () => {
  const sim = escortSim({ number: 6, seed: 3 });
  run(sim, 30, () => controls(sim)); // under way, the first attack in
  const queued = sim.enemies.filter((e) => e.alive && e.attacker).length;
  assert.ok(queued > 0, 'attackers out');
  const events = [];
  for (const f of live(sim)) events.push(...sink(sim, f));
  assert.equal(typed(events, 'freighterLost').length, 3);
  assert.equal(typed(events, 'convoyLost').length, 1);
  assert.equal(sim.mission.done, true);
  assert.equal(sim.mission.won, false);
  assert.equal(sim.cleared, false, 'not cleared while its attackers stay');
  const later = run(sim, 40, () => controls(sim));
  assert.equal(typed(later, 'waveStart').length, 0, 'no attack comes after the convoy is lost');
  assert.equal(typed(later, 'spawn').filter((e) => e.ship.attacker).length, 0, 'nor any attacker');
  sim.killScore = 1000; // what the sector's kills earned (as the kills would have)
  const score = sim.score;
  sim.killAllEnemies();
  const after = run(sim, 1, () => controls(sim));
  const clear = typed(after, 'sectorClear')[0];
  assert.ok(clear, 'the sector clears once they are destroyed');
  assert.deepEqual(clear.objective, { kind: 'escort', saved: 0, total: 3, won: false, deduction: DEDUCTION * 1000 });
  assert.equal(clear.boss, 0, 'no bonus');
  assert.equal(sim.score - score, clear.bonus - DEDUCTION * 1000);
  assert.ok(sim.score - score >= -sim.killScore, 'never less than the kills earned');
});

test('a partial result: two of three through pays two thirds of the bonus and takes a third of the deduction', () => {
  const sim = escortSim({ number: 8, seed: 4 });
  arrive(sim);
  sink(sim, live(sim)[0]);
  assert.equal(sim.mission.lost, 1);
  assert.equal(sim.mission.done, false);
  sim.killScore = 900; // what the sector's kills earned (the debug kills below score nothing)
  const events = [];
  for (let i = 0; i < 60 * 140 && !sim.cleared; i++) {
    sim.killAllEnemies();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  const clear = typed(events, 'sectorClear')[0];
  assert.ok(clear);
  assert.equal(sim.mission.saved, 2);
  assert.equal(clear.boss, Math.round((10 * objectiveBonus(8) * 2) / 3));
  assert.equal(clear.objective.won, true);
  assert.equal(clear.objective.deduction, Math.floor((DEDUCTION * 900) / 3), 'a third of the deduction');
  assert.equal(typed(events, 'convoyThrough').length, 1);
});

test('never lost in the opening: with you idle, no freighter is lost in the first 30 s, in any sector, space or wing (the fair start)', () => {
  for (const slot of ['rival1', 'open']) {
    for (const wing of [0, OBJECTIVES.escort.wing]) {
      for (const number of [4, 8, 12]) {
        for (const seed of [1, 2, 3, 4]) {
          const sim = escortSim({ number, seed, wing, slot });
          const lost = typed(run(sim, 30, () => idle(sim)), 'freighterLost');
          assert.equal(lost.length, 0, `${slot} wing ${wing} sector ${number} seed ${seed}`);
        }
      }
    }
  }
});

test("the wing flies with the convoy: wingmen with no fight keep near it, not you", () => {
  const sim = escortSim({ wing: OBJECTIVES.escort.wing, seed: 9 });
  assert.equal(sim.wing.length > 0, true);
  run(sim, 12, () => {
    sim.killAllEnemies();
    sim.player.flight.position.set(0, 1300, 0); // you fly off
    return controls(sim);
  });
  for (const w of sim.wing.filter((x) => x.alive)) {
    const near = Math.min(...live(sim).map((f) => f.flight.position.distanceTo(w.flight.position)));
    assert.ok(near < 250, `${w.callsign} ${near.toFixed(0)} from the convoy`);
  }
});

/**
 * Fly `sim`'s escort to its end with you idle out of the fight, or, with `defend` (a pilot from curvekit.js), as a
 * stand-in defender: every DEFEND_TICK the attacker nearest the convoy takes the pilot's model damage per second times
 * DEFEND_SHARE (on target that share of the time), in its kind. Returns the freighters through.
 */
function flyEscort(sim, defend = null) {
  let next = DEFEND_TICK;
  for (let i = 0; i < 60 * 200 && !sim.mission.done; i++) {
    next -= DT;
    if (defend && next <= 0) {
      next = DEFEND_TICK;
      const fs = live(sim), near = (e) => Math.min(...fs.map((f) => f.flight.position.distanceTo(e.flight.position)));
      const e = sim.enemies.filter((x) => x.alive && x.attacker && !x.arriving).sort((a, b) => near(a) - near(b))[0];
      if (e) {
        sim.projectiles.spawn({
          pos: e.flight.position.clone().add(new Vector3(0, e.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage: defend.dps * DEFEND_TICK * DEFEND_SHARE,
          owner: 'player', life: 1, radius: 0.6, source: -1, side: null, damageKind: defend.kind,
        });
      }
    }
    sim.step(DT, idle(sim));
    sim.drainEvents();
  }
  return sim.mission.saved;
}
const DEFEND_TICK = 0.25, DEFEND_SHARE = 0.5;
/** The runs the anti-goals are measured over: both spaces, sectors 4, 8 and 12, seeds 1 to 4. */
const RUNS = ['rival1', 'open'].flatMap((slot) => [4, 8, 12].flatMap((number) => [1, 2, 3, 4].map((seed) => ({ slot, number, seed }))));

test('allies never win it for you: with you idle, the convoy is lost in almost every run alone and in most with a wing of two', (t) => {
  for (const wing of [0, OBJECTIVES.escort.wing]) {
    let won = 0;
    for (const r of RUNS) if (flyEscort(escortSim({ ...r, wing, side: r.slot === 'open' ? 'hegemony' : 'compact' })) > 0) won++;
    t.diagnostic(`wing ${wing}: won ${won} of ${RUNS.length} with you idle`);
    if (wing === 0) assert.ok(won <= RUNS.length / 8, `alone it won ${won} of ${RUNS.length}`);
    else assert.ok(won <= RUNS.length / 3, `a wing of ${wing} won ${won} of ${RUNS.length}`);
  }
});

test('a pilot who defends wins: a stand-in at half its model damage on the attackers nearest the convoy brings one through in most runs', (t) => {
  for (const wing of [0, OBJECTIVES.escort.wing]) {
    let won = 0;
    for (const r of RUNS) {
      const side = r.slot === 'open' ? 'hegemony' : 'compact';
      if (flyEscort(escortSim({ ...r, wing, side }), pilot(r.number <= 4 ? 3 : 5, 1, side)) > 0) won++;
    }
    t.diagnostic(`wing ${wing}: won ${won} of ${RUNS.length} defended`);
    assert.ok(won >= 0.9 * RUNS.length, `won ${won} of ${RUNS.length}`);
  }
});

test('a rider never takes a convoy freighter (nor a distress call\'s): each flies its own course', () => {
  const sim = escortSim();
  run(sim, ARRIVE_TIME + 1, () => controls(sim));
  const rider = sim.spawnEnemy('rider', new Vector3(0, 0, -300));
  for (const f of live(sim)) assert.equal(rideable(f, sim, rider), false, `freighter ${f.convoy + 1}`);
  assert.equal(rideable({ freighter: true }, sim, rider), false, "a distress call's");
});

test('an escort plays no twist, even one handed to it (the debug twist key): an objective card never has one', () => {
  for (const twist of ['ambush', 'elite', 'ion', 'bounty', 'salvage']) {
    const territory = fillTerritory('rival1', 'compact', 'hegemony');
    const run0 = { ...createRun(7, [], 'wayfarer', 'compact'), sector: 6, planet: false, twist, territory, mix: ESCORT };
    const sim = createSim({ ...sectorOptions(run0), ship: ship('compact', 7) });
    assert.equal(sim.twist, null, twist);
    run(sim, ARRIVE_TIME + 1, () => controls(sim));
    assert.equal(sim.phase, 'escort', twist);
  }
});

test('an escort replays from its seed', () => {
  const trace = () => {
    const sim = escortSim({ seed: 21, number: 7 });
    run(sim, 45, () => controls(sim, { throttle: 0.4 }));
    return [sim.enemies.length, ...live(sim).map((f) => f.flight.position.toArray().map((v) => v.toFixed(3)).join(','))].join('|');
  };
  assert.equal(trace(), trace());
});

// ---- On the HUD ----

test('the HUD line: the convoy through of three and how far along, then once decided, what is left to do', () => {
  const sim = escortSim();
  run(sim, ARRIVE_TIME + 1, () => controls(sim));
  sim.mission.progress = 0.456;
  assert.equal(phaseLabel(sim), 'ESCORT · 0/3 THROUGH · 46%');
  Object.assign(sim.mission, { saved: 2, lost: 1, done: true, won: true });
  assert.equal(phaseLabel(sim), 'CONVOY THROUGH 2/3 · CLEAR THE ATTACKERS');
  Object.assign(sim.mission, { saved: 0, lost: 3, won: false });
  assert.equal(phaseLabel(sim), 'CONVOY LOST · CLEAR THE ATTACKERS');
});

test('the messages: an escort arrives saying so (and its wing guarding it), an attack says where from, each freighter through or lost, and the convoy', () => {
  assert.match(arrivalText(escortSim()), /\nESCORT · GET THE CONVOY THROUGH$/);
  const winged = escortSim({ wing: 2 });
  assert.ok(winged.wing.length > 0, 'its wing is here as it arrives');
  assert.match(arrivalText(winged), /\nESCORT · GET THE CONVOY THROUGH · (AN ELITE WINGMAN|2 WINGMEN) GUARDS? IT$/);
  const note = (wing) => escortNote({ mission: { kind: 'escort' }, wing: wing.map((kit) => ({ alive: true, kit })) });
  assert.equal(note([null, null]), 'ESCORT · GET THE CONVOY THROUGH · 2 WINGMEN GUARD IT');
  assert.equal(note(['flares']), 'ESCORT · GET THE CONVOY THROUGH · AN ELITE WINGMAN GUARDS IT');
  assert.equal(escortNote({ mission: null, wing: [] }), '', 'none outside an escort');
  assert.equal(waveText({ index: 1, total: 4, from: 'left' }), 'ATTACK 2/4 · FROM THE LEFT');
  assert.equal(waveText({ index: 0, total: 4, from: 'ahead' }), 'ATTACK 1/4 · FROM AHEAD');
  assert.equal(escortText({ type: 'convoySafe', saved: 1, total: 3 }), 'FREIGHTER THROUGH · 1/3');
  assert.equal(escortText({ type: 'freighterLost', left: 2 }), 'FREIGHTER LOST · 2 LEFT');
  assert.equal(escortText({ type: 'convoyThrough', saved: 2, total: 3 }), 'CONVOY THROUGH · 2/3 SAVED');
  assert.equal(escortText({ type: 'convoyLost', total: 3 }), 'CONVOY LOST · NO BONUS · KILL PAY HALVED');
  assert.equal(distressText({ type: 'freighterLost', left: null }), 'FREIGHTER LOST', "a distress call's loss as before");
});

test('the clear says how the escort went: won, with what it paid; lost, with what it cost', () => {
  const objective = (saved, deduction) => ({ kind: 'escort', saved, total: 3, won: saved > 0, deduction });
  assert.equal(clearText({ role: 'escort', bonus: 100, boss: 400, flawless: false, objective: objective(3, 0) }), 'ESCORT WON · 3/3 THROUGH · SECTOR CLEAR · +500');
  assert.equal(clearText({ role: 'escort', bonus: 100, boss: 400, flawless: false, objective: objective(2, 120) }), 'ESCORT WON · 2/3 THROUGH · SECTOR CLEAR · +500 · −120', 'a partial result says its share of the deduction');
  assert.equal(clearText({ role: 'escort', bonus: 100, boss: 0, flawless: false, objective: objective(0, 350) }), 'ESCORT LOST · SECTOR CLEAR · +100 · −350');
});

test('the roster: a line for each live convoy freighter, numbered, with how far along its route it is', () => {
  const sim = escortSim();
  run(sim, ARRIVE_TIME + 1, () => controls(sim));
  const rows = rosterRows(sim);
  assert.deepEqual(rows.map((r) => r.callsign), ['FREIGHTER 1', 'FREIGHTER 2', 'FREIGHTER 3']);
  for (const r of rows) assert.match(r.left, /^\d+%$/);
  live(sim)[1].alive = false;
  assert.deepEqual(rosterRows(sim).map((r) => r.callsign), ['FREIGHTER 1', 'FREIGHTER 3']);
});
