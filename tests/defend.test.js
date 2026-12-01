// Objective sectors PR 2: defend (the objective sectors design, "Defend"). A station of your side's stands in your own
// space; the rival named on the card attacks it in waves for a set time, going for the station and for you. No waves of
// the field's, no boss. Won when the timer runs out with the station standing; lost if it is destroyed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim, ARRIVE_TIME, CLEAR_BONUS, FLAWLESS_BONUS } from '../src/sim/world.js';
import { createRun, sectorOptions, waveCount, waveSize, WAVE_WEIGHT } from '../src/sim/run.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { fillTerritory } from '../src/sim/territory.js';
import { waveScale } from '../src/sim/sectormix.js';
import {
  ATTACK_LAST, ATTACK_RANGE, BESIDE, STATION_ROOM, DEFEND_TIME, FAIR_START, FIRST_RANGE, STATION_HULL, STATION_SHIELD, STATION_STEPS, TURRET_REACH, planDefend, stationSaved,
} from '../src/sim/defend.js';
import { DEDUCTION, OBJECTIVES, objectiveBonus, objectiveSizing } from '../src/sim/objectives.js';
import { wingGrowth } from '../src/sim/wing.js';
import { forwardOf } from '../src/sim/flight.js';
import { QUARRY_ROLES, pickQuarry, rideable } from '../src/sim/ai.js';
import { createRng } from '../src/core/rng.js';
import { DT, controls, run } from './simkit.js';
import { pilot } from './curvekit.js';
import { arrivalText, clearText, defendNote, defendText, phaseLabel, rosterRows, waveText } from '../src/ui/hud.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { MARK_BIT, SIDE_MARKS, sidesPresent } from '../src/ui/sidemarks.js';
import { intensityFor } from '../src/audio/music.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const WING = OBJECTIVES.defend.wing;
const ship = (side, seed) => shipStats({ ...startingProgress(seed), side });
const rivalOf = (side) => (side === 'compact' ? 'hegemony' : 'compact');

/** Sector `number` of a run flying for `side`, a defend (with a wing of `wing`) in your space: its sim, you invincible. */
function defendSim({ number = 6, seed = 7, side = 'compact', wing = WING } = {}) {
  const territory = fillTerritory('yours', side, rivalOf(side));
  const run0 = { ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, territory, mix: { kind: 'defend', wing } };
  const sim = createSim({ ...sectorOptions(run0), ship: ship(side, seed) });
  sim.invincible = true;
  return sim;
}

/** One overwhelming hit from above on the station (a fenced shot, which hurts only your side), and a step. */
function sink(sim, damage = 1e7) {
  const st = sim.station;
  const from = st.flight.position.clone().add(new Vector3(0, st.hull.max.y + 3, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -400, 0), damage, owner: 'enemy', life: 1, radius: 0.6, source: -1, side: null });
  sim.step(DT, controls(sim));
  return sim.drainEvents();
}

/** Your controls parked out of the fight: far above the station, still, nothing pressed. */
function idle(sim) {
  sim.player.flight.position.set(0, 1500, 0);
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim);
}

test('a defend sector has no waves and no boss: a station of your side, in your side\'s look, beside you, its health grown with the sector', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = defendSim({ side });
    const events = sim.drainEvents();
    assert.deepEqual(sim.waves, []);
    const m = sim.mission;
    assert.deepEqual({ kind: m.kind, total: m.total, saved: m.saved, done: m.done, won: m.won }, { kind: 'defend', total: STATION_STEPS, saved: 0, done: false, won: null });
    assert.equal(m.left, DEFEND_TIME);
    const st = sim.station;
    assert.equal(st.role, 'station');
    assert.equal(st.side, side);
    assert.equal(st.friendly, true);
    assert.equal(st.plan.design.startsWith(side), true, `${side}'s kit: ${st.plan.design}`);
    assert.equal(st.plan.engines.length, 0, 'a station, not a ship: no engines');
    assert.ok(st.hull, 'hit by its boxes');
    assert.ok(st.plan.mounts.filter((t) => t.kind === 'turret').length >= 6, 'its light turrets');
    assert.ok(Math.abs(st.dmg.hullMax - STATION_HULL * wingGrowth(sim.difficulty.hull)) < 1e-9);
    assert.ok(Math.abs(st.dmg.shieldMax - STATION_SHIELD * wingGrowth(sim.difficulty.hull)) < 1e-9);
    assert.equal(st.flight.velocity.length(), 0);
    assert.ok(!sim.enemies.includes(st) && !sim.capitals.includes(st), 'not an enemy, and no capital: it cannot be landed on');
    assert.ok(typed(events, 'spawn').some((e) => e.ship === st), 'the view builds it');
    const d = st.flight.position.distanceTo(sim.player.flight.position);
    assert.ok(Math.abs(d - BESIDE) < 1, `you start beside it: ${d.toFixed(0)}`);
    const out = sim.player.flight.position.clone().sub(st.flight.position).normalize();
    assert.ok(forwardOf(sim.player.flight.quaternion, new Vector3()).dot(out) > 0.95, 'facing out, toward the first attack');
    assert.equal(sim.startPoint.length(), 0, "the arena's home is its middle");
    assert.equal(sim.distress, null, 'no distress call comes to a defend');
  }
});

test("the station stands at the arena's middle in a clearing of its own, clear of every body's heat, its attacks inside the arena", () => {
  for (const side of ['compact', 'hegemony']) for (let seed = 1; seed <= 40; seed++) {
    const sim = defendSim({ seed, number: 4 + (seed % 9), side });
    const st = sim.station, at = st.flight.position;
    assert.equal(at.length(), 0, `${side} seed ${seed}: at the middle`);
    for (const a of sim.asteroids) if (a.alive) assert.ok(a.pos.length() - a.radius >= STATION_ROOM, `${side} seed ${seed}: a rock in the clearing`);
    for (const b of sim.bodies) assert.ok(b.pos.length() > b.radius * 1.5 + st.hull.reach, `${side} seed ${seed}: in a body's heat`);
    for (const a of sim.mission.attacks) assert.ok(a.range < sim.plan.arena - 100, `${side} seed ${seed}: an attack past the arena`);
  }
});

test('every attack comes: none waits on a spot it cannot find, holding back those after it', () => {
  for (const [side, seed, number] of [['compact', 8, 4], ['compact', 16, 4], ['hegemony', 8, 8]]) {
    const sim = defendSim({ side, seed, number, wing: 0 });
    const planned = sim.mission.attacks.map((a) => a.groups.reduce((n, g) => n + g.count, 0));
    const came = planned.map(() => 0);
    for (let i = 0; i < 60 * DEFEND_TIME && !sim.mission.done; i++) {
      sim.station.dmg.hull = sim.station.dmg.hullMax;
      sim.step(DT, idle(sim));
      for (const e of typed(sim.drainEvents(), 'spawn')) if (e.ship.attacker) came[e.ship.wave]++;
      if (i % 300 === 299) sim.killAllEnemies(); // room on the field for the next
    }
    assert.deepEqual(came, planned, `${side} seed ${seed} sector ${number}`);
  }
});

test("a defend's attacks weigh what its space's sizing says of the sector's waves (its wing's as a squadron's), one attack a wave, by the clock", () => {
  const territory = fillTerritory('yours', 'compact', 'hegemony');
  for (const s of [3, 6, 12]) {
    for (const wing of [0, WING]) {
      const mix = { kind: 'defend', wing };
      for (let seed = 0; seed < 10; seed++) {
        const plan = planDefend(createRng(seed).fork('station'), s, { territory, mix });
        assert.equal(plan.attacks.length, waveCount(s));
        plan.attacks.forEach((a, w) => {
          const weight = a.groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0);
          assert.ok(Math.abs(weight - Math.round(objectiveSizing(mix, territory).weight * waveScale(mix) * waveSize(s, w))) <= 1, `sector ${s} attack ${w}: ${weight}`);
        });
        assert.deepEqual([plan.attacks[0].at, plan.attacks[0].bearing, plan.attacks[0].range], [FAIR_START, plan.heading, FIRST_RANGE], 'the first: at the fair start, from ahead of you, well out');
        for (const a of plan.attacks.slice(1)) assert.equal(a.range, ATTACK_RANGE);
        assert.ok(plan.attacks.every((a, i) => i === 0 || a.at > plan.attacks[i - 1].at));
        assert.ok(Math.abs(plan.attacks.at(-1).at - ATTACK_LAST * DEFEND_TIME) < 1e-9, 'the last leaves time to fight it');
      }
    }
  }
});

test("the attackers come by the clock, the rival named on the card's, out from the station, and go for it", () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = defendSim({ side, seed: 11 });
    const st = sim.station, spawns = [];
    let onStation = 0;
    for (let i = 0; i < 60 * 100; i++) {
      sim.step(DT, idle(sim));
      for (const ev of sim.drainEvents()) if (ev.type === 'spawn' && ev.ship.attacker === true) spawns.push({ t: sim.time, ship: ev.ship, d: ev.ship.flight.position.distanceTo(st.flight.position) });
      onStation += sim.enemies.filter((e) => e.alive && e.ai?.quarry === st).length;
      st.dmg.hull = st.dmg.hullMax; // keep it standing, so every attack comes
      if (i % 600 === 599) sim.killAllEnemies();
    }
    assert.ok(spawns.length > 0, side);
    const first = Math.min(...spawns.map((s) => s.t));
    assert.ok(first >= FAIR_START - 1e-6 && first < FAIR_START + 1, `the first at the fair start: ${first.toFixed(2)}`);
    assert.ok(Math.min(...spawns.map((s) => s.d)) > 400, 'they come in at a distance, never on top of the station');
    assert.ok(spawns.filter((s) => s.ship.side === rivalOf(side)).length / spawns.length > 0.9, 'the rival named on the card');
    assert.ok(new Set(spawns.map((s) => Math.round(s.t / 10))).size >= 3, 'in waves, not all at once');
    assert.ok(onStation > 0, 'the quarry rules find the station: a structure of your side');
  }
});

test('with you beside the station the attack is shared: of the attackers that take a quarry, some go for it and some for you (ai.js QUARRY_STATION)', () => {
  const sim = defendSim({ number: 8, seed: 2, wing: 0 });
  const home = sim.player.flight.position.clone();
  let you = 0, station = 0;
  run(sim, 90, () => {
    sim.player.flight.position.copy(home);
    sim.player.flight.velocity.set(0, 0, 0);
    const d = sim.station.dmg;
    d.hull = d.hullMax;
    for (const e of sim.enemies) {
      if (!e.alive || e.attacker !== true || e.arrival > 0 || !QUARRY_ROLES.includes(e.role)) continue;
      if (e.ai.quarry === sim.player) you++;
      else if (e.ai.quarry === sim.station) station++;
    }
    return controls(sim);
  });
  const share = station / (you + station);
  assert.ok(share > 0.15 && share < 0.6, `${(share * 100).toFixed(0)}% on the station`);
});

test("the station's turrets cover the space near it: they fire at an enemy close by, not at one far off, and their kills pay nothing", () => {
  const sim = defendSim({ seed: 4, wing: 0 }); // no wing, whose kills pay
  run(sim, ARRIVE_TIME + 1, () => idle(sim));
  sim.killAllEnemies();
  const st = sim.station;
  const near = sim.spawnEnemy('dart', st.flight.position.clone().add(new Vector3(0, 0, -(st.hull.reach + 80))));
  const far = sim.spawnEnemy('dart', st.flight.position.clone().add(new Vector3(0, 0, st.hull.reach + TURRET_REACH + 400)));
  const score = sim.score;
  const events = run(sim, 8, () => {
    near.flight.position.copy(st.flight.position).add(new Vector3(0, 0, -(st.hull.reach + 80)));
    far.flight.position.copy(st.flight.position).add(new Vector3(0, 0, st.hull.reach + TURRET_REACH + 400));
    near.flight.velocity.set(0, 0, 0);
    return idle(sim);
  });
  const shots = typed(events, 'shot').filter((e) => e.owner === 'cover' && e.id === st.id);
  assert.ok(shots.length > 0, 'it fires');
  const toward = (e, ship) => e.dir.dot(ship.flight.position.clone().sub(e.pos).normalize());
  assert.ok(shots.every((e) => toward(e, near) > toward(e, far)), 'aimed at the near one, never at the one far off');
  assert.ok(!near.alive || near.dmg.hull < near.dmg.hullMax, 'the near one is hit');
  assert.equal(sim.score, score, 'its kills pay nothing');
});

test('the player\'s fire passes the station by: it is your own side\'s, never a target', () => {
  const sim = defendSim();
  assert.ok(!sim.foesOf('player').includes(sim.station));
  assert.ok(sim.foesOf('enemy', 'hegemony').includes(sim.station), "the rival's fire hurts it");
  assert.ok(!sim.foesOf('enemy', 'compact').includes(sim.station), 'not its own side\'s');
});

test('a ship that flies into the station is pushed out of it', () => {
  const sim = defendSim();
  run(sim, 1, () => controls(sim));
  const st = sim.station;
  sim.player.flight.position.copy(st.flight.position);
  sim.player.flight.velocity.set(0, 0, 0);
  run(sim, 0.5, () => controls(sim));
  assert.ok(sim.player.flight.position.distanceTo(st.flight.position) > 5, 'out of its hull');
});

test('won: the timer runs out with the station standing; no more come, and the sector clears once the attackers are down, the whole bonus in place of a boss', () => {
  const sim = defendSim({ number: 6, seed: 3, wing: 0 }); // no wing, whose kills pay: the score moves only at the clear
  const score0 = sim.score;
  const events = [];
  for (let i = 0; i < 60 * (DEFEND_TIME + 5) && !sim.mission.done; i++) {
    sim.station.dmg.hull = sim.station.dmg.hullMax;
    sim.station.dmg.shield = sim.station.dmg.shieldMax;
    sim.step(DT, idle(sim));
    events.push(...sim.drainEvents());
  }
  assert.equal(sim.mission.done, true);
  assert.equal(sim.mission.won, true);
  assert.ok(Math.abs(sim.time - DEFEND_TIME) < 0.1, `held at ${sim.time.toFixed(1)} s`);
  assert.equal(typed(events, 'stationHeld').length, 1);
  assert.equal(sim.mission.saved, STATION_STEPS);
  const later = run(sim, 5, () => idle(sim));
  assert.equal(typed(later, 'waveStart').length, 0, 'no attack comes once it is held');
  if (sim.enemies.some((e) => e.alive && e.attacker)) {
    assert.equal(sim.cleared, false, 'not cleared while its attackers stay');
    sim.killAllEnemies();
  }
  const after = run(sim, 1, () => idle(sim));
  const clear = typed([...later, ...after], 'sectorClear')[0];
  assert.ok(clear, 'cleared');
  assert.equal(clear.role, 'defend');
  assert.equal(typed(events, 'bossWarning').length, 0, 'no boss');
  assert.equal(clear.boss, 10 * objectiveBonus(6));
  assert.deepEqual(clear.objective, { kind: 'defend', saved: STATION_STEPS, total: STATION_STEPS, won: true, deduction: 0 });
  assert.equal(sim.score - score0, CLEAR_BONUS * 6 + (sim.flawless ? FLAWLESS_BONUS * 6 : 0) + 10 * objectiveBonus(6));
  assert.equal(sim.phase, 'gate');
});

test('lost: the station destroyed, the HUD says so, no more attacks come, the rest stay, and the clear takes the deduction', () => {
  const sim = defendSim({ number: 6, seed: 3 });
  run(sim, FAIR_START + 4, () => idle(sim));
  assert.ok(sim.enemies.some((e) => e.alive && e.attacker), 'attackers out');
  const events = sink(sim);
  assert.equal(typed(events, 'stationLost').length, 1);
  assert.equal(sim.station.alive, false);
  assert.equal(sim.mission.done, true);
  assert.equal(sim.mission.won, false);
  assert.equal(sim.mission.saved, 0);
  assert.equal(sim.cleared, false, 'not cleared while its attackers stay');
  const later = run(sim, 60, () => idle(sim));
  assert.equal(typed(later, 'waveStart').length, 0, 'no attack comes after the station is lost');
  assert.equal(typed(later, 'spawn').filter((e) => e.ship.attacker).length, 0, 'nor any attacker');
  sim.killScore = 1000;
  const score = sim.score;
  sim.killAllEnemies();
  const clear = typed(run(sim, 1, () => idle(sim)), 'sectorClear')[0];
  assert.ok(clear, 'the sector clears once they are destroyed');
  assert.deepEqual(clear.objective, { kind: 'defend', saved: 0, total: STATION_STEPS, won: false, deduction: DEDUCTION * 1000 });
  assert.equal(clear.boss, 0, 'no bonus');
  assert.equal(sim.score - score, clear.bonus - DEDUCTION * 1000);
});

test('a held defend stays held: the station sunk by the attackers still out after the timer changes nothing of the result', () => {
  const sim = defendSim({ number: 6, seed: 3, wing: 0 });
  for (let i = 0; i < 60 * (DEFEND_TIME + 5) && !sim.mission.done; i++) {
    sim.station.dmg.hull = sim.station.dmg.hullMax;
    sim.station.dmg.shield = sim.station.dmg.shieldMax;
    sim.step(DT, idle(sim));
    sim.drainEvents();
  }
  assert.equal(sim.mission.won, true);
  const events = sink(sim);
  assert.equal(typed(events, 'stationLost').length, 0, 'no loss after the hold');
  assert.deepEqual([sim.mission.won, sim.mission.saved], [true, STATION_STEPS]);
  sim.killAllEnemies();
  const clear = typed(run(sim, 1, () => idle(sim)), 'sectorClear')[0];
  assert.ok(clear, 'cleared');
  assert.equal(clear.objective.won, true);
  assert.equal(clear.boss, 10 * objectiveBonus(6));
});

test('a partial result: the station\'s health in thirds, rounded up: held at half pays two thirds of the bonus and takes a third of the deduction', () => {
  assert.deepEqual([1, 0.9, 0.67, 0.66, 0.5, 0.34, 0.33, 0.01, 0].map(stationSaved), [3, 3, 3, 2, 2, 2, 1, 1, 0]);
  const sim = defendSim({ number: 8, seed: 4 });
  sim.killScore = 900;
  const events = [];
  for (let i = 0; i < 60 * (DEFEND_TIME + 3) && !sim.cleared; i++) {
    const d = sim.station.dmg;
    d.shield = 0;
    d.hull = 0.5 * (d.hullMax + d.shieldMax); // held at half its health (hull and shield over their maximums)
    sim.killAllEnemies();
    sim.step(DT, idle(sim));
    events.push(...sim.drainEvents());
  }
  const clear = typed(events, 'sectorClear')[0];
  assert.ok(clear);
  assert.equal(sim.mission.saved, 2);
  assert.equal(clear.boss, Math.round((10 * objectiveBonus(8) * 2) / 3));
  assert.equal(clear.objective.won, true);
  assert.equal(clear.objective.deduction, Math.floor((DEDUCTION * 900) / 3));
});

test('never lost in the opening: with you idle, the station is not lost in the first 40 s, in any sector, side or wing (the fair start)', () => {
  for (const side of ['compact', 'hegemony']) {
    for (const wing of [0, WING]) {
      for (const number of [4, 8, 12]) {
        for (const seed of [1, 2, 3, 4]) {
          const sim = defendSim({ number, seed, wing, side });
          assert.equal(typed(run(sim, 40, () => idle(sim)), 'stationLost').length, 0, `${side} wing ${wing} sector ${number} seed ${seed}`);
        }
      }
    }
  }
});

test('the wing guards the station: wingmen with no fight keep near it, not you', () => {
  const sim = defendSim({ seed: 9 });
  assert.ok(sim.wing.length > 0);
  run(sim, 10, () => {
    sim.killAllEnemies();
    return idle(sim);
  });
  for (const w of sim.wing.filter((x) => x.alive)) {
    const d = w.flight.position.distanceTo(sim.station.flight.position);
    assert.ok(d < sim.station.hull.reach + 150, `${w.callsign} ${d.toFixed(0)} from the station`);
  }
});

/**
 * Fly `sim`'s defend to its end with you idle out of the fight, or, with `defender` (a pilot from curvekit.js), as a
 * stand-in defender: every DEFEND_TICK the attacker nearest the station takes the pilot's model damage per second
 * times DEFEND_SHARE (on target that share of the time), in its kind. Returns whether it was won.
 */
function flyDefend(sim, defender = null) {
  let next = DEFEND_TICK;
  for (let i = 0; i < 60 * (DEFEND_TIME + 5) && !sim.mission.done; i++) {
    next -= DT;
    if (defender && next <= 0) {
      next = DEFEND_TICK;
      const at = sim.station.flight.position;
      const e = sim.enemies.filter((x) => x.alive && x.attacker && x.arrival <= 0).sort((a, b) => a.flight.position.distanceTo(at) - b.flight.position.distanceTo(at))[0];
      if (e) {
        sim.projectiles.spawn({
          pos: e.flight.position.clone().add(new Vector3(0, e.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage: defender.dps * DEFEND_TICK * DEFEND_SHARE,
          owner: 'player', life: 1, radius: 0.6, source: -1, side: null, damageKind: defender.kind,
        });
      }
    }
    sim.step(DT, idle(sim));
    sim.drainEvents();
  }
  return sim.mission.won === true;
}
const DEFEND_TICK = 0.25, DEFEND_SHARE = 0.5;
/** The runs the anti-goals are measured over: both sides, sectors 4, 8 and 12, seeds 1 to 4. */
const RUNS = ['compact', 'hegemony'].flatMap((side) => [4, 8, 12].flatMap((number) => [1, 2, 3, 4].map((seed) => ({ side, number, seed }))));

test('allies never win it for you: with you idle, the station is lost in most runs at every wing size', (t) => {
  for (const wing of [0, WING]) {
    let won = 0;
    for (const r of RUNS) if (flyDefend(defendSim({ ...r, wing }))) won++;
    t.diagnostic(`wing ${wing}: won ${won} of ${RUNS.length} with you idle`);
    if (wing === 0) assert.ok(won <= RUNS.length / 8, `alone it won ${won} of ${RUNS.length}`);
    else assert.ok(won <= RUNS.length / 3, `a wing of ${wing} won ${won} of ${RUNS.length}`);
  }
});

test('a pilot who defends wins: a stand-in at half its model damage on the attackers nearest the station holds it in most runs', (t) => {
  for (const wing of [0, WING]) {
    let won = 0;
    for (const r of RUNS) if (flyDefend(defendSim({ ...r, wing }), pilot(r.number <= 4 ? 3 : 5, 1, r.side))) won++;
    t.diagnostic(`wing ${wing}: won ${won} of ${RUNS.length} defended`);
    assert.ok(won >= 0.9 * RUNS.length, `won ${won} of ${RUNS.length}`);
  }
});

test('a rider never takes the station', () => {
  const sim = defendSim();
  run(sim, ARRIVE_TIME + 1, () => controls(sim));
  const rider = sim.spawnEnemy('rider', sim.station.flight.position.clone().add(new Vector3(0, 0, -150)));
  assert.equal(rideable(sim.station, sim, rider), false);
  assert.notEqual(pickQuarry(rider, sim), sim.station);
});

test('a defend plays no twist, even one handed to it (the debug twist key): an objective card never has one', () => {
  for (const twist of ['ambush', 'elite', 'ion', 'bounty', 'salvage']) {
    const territory = fillTerritory('yours', 'compact', 'hegemony');
    const run0 = { ...createRun(7, [], 'wayfarer', 'compact'), sector: 6, planet: false, twist, territory, mix: { kind: 'defend', wing: WING } };
    const sim = createSim({ ...sectorOptions(run0), ship: ship('compact', 7) });
    assert.equal(sim.twist, null, twist);
    run(sim, ARRIVE_TIME + 1, () => controls(sim));
    assert.equal(sim.phase, 'defend', twist);
  }
});

test('a defend replays from its seed', () => {
  const trace = () => {
    const sim = defendSim({ seed: 21, number: 7 });
    run(sim, 45, () => controls(sim, { throttle: 0.4 }));
    return [sim.enemies.length, sim.station.dmg.hull.toFixed(3), ...sim.enemies.map((e) => e.flight.position.toArray().map((v) => v.toFixed(3)).join(','))].join('|');
  };
  assert.equal(trace(), trace());
});

// ---- On the HUD ----

test('the HUD line: the time left and the station\'s health, then once decided, what is left to do', () => {
  const sim = defendSim();
  run(sim, ARRIVE_TIME + 1, () => controls(sim));
  sim.mission.left = 83.2;
  const d = sim.station.dmg;
  d.shield = 0;
  d.hull = 0.78 * (d.hullMax + d.shieldMax);
  assert.equal(phaseLabel(sim), 'DEFEND · 1:24 · STATION 78%');
  Object.assign(sim.mission, { done: true, won: true, saved: 2 });
  assert.equal(phaseLabel(sim), 'STATION HELD · CLEAR THE ATTACKERS');
  Object.assign(sim.mission, { won: false, saved: 0 });
  assert.equal(phaseLabel(sim), 'STATION LOST · CLEAR THE ATTACKERS');
});

test('the messages: a defend arrives saying so (and its wing), an attack says it is on the station, the station held or lost', () => {
  assert.match(arrivalText(defendSim({ wing: 0 })), /\nDEFEND · HOLD THE STATION 2:30$/);
  assert.match(arrivalText(defendSim()), /\nDEFEND · HOLD THE STATION 2:30 · (AN ELITE WINGMAN|2 WINGMEN) GUARDS? IT$/);
  assert.equal(defendNote({ mission: null, wing: [] }), '', 'none outside a defend');
  assert.equal(waveText({ index: 1, total: 4, from: 'station' }), 'ATTACK 2/4 · ON THE STATION');
  assert.equal(defendText({ type: 'stationHeld', saved: 3, total: 3 }), 'STATION HELD · CLEAR THE ATTACKERS');
  assert.equal(defendText({ type: 'stationLost' }), 'STATION LOST · NO BONUS · KILL PAY HALVED');
  assert.equal(defendText({ type: 'stationWarn', share: 0.5 }), 'STATION AT 50%');
});

test('the station warns as it falls to half and a quarter of its health, once each', () => {
  const sim = defendSim();
  run(sim, 1, () => controls(sim));
  const d = sim.station.dmg, max = d.hullMax + d.shieldMax;
  const warns = [];
  for (const share of [0.8, 0.45, 0.4, 0.2, 0.15]) {
    d.shield = 0;
    d.hull = share * max;
    warns.push(...typed(run(sim, 0.1, () => controls(sim)), 'stationWarn').map((e) => e.share));
  }
  assert.deepEqual(warns, [0.5, 0.25]);
});

test('the clear says how the defend went: won, with what of the station stands; lost, with what it cost', () => {
  const objective = (saved, deduction) => ({ kind: 'defend', saved, total: 3, won: saved > 0, deduction });
  assert.equal(clearText({ role: 'defend', bonus: 100, boss: 400, flawless: false, objective: objective(3, 0) }), 'STATION HELD · SECTOR CLEAR · +500');
  assert.equal(clearText({ role: 'defend', bonus: 100, boss: 400, flawless: false, objective: objective(2, 120) }), 'STATION HELD · 2/3 STANDING · SECTOR CLEAR · +500 · −120');
  assert.equal(clearText({ role: 'defend', bonus: 100, boss: 0, flawless: false, objective: objective(0, 350) }), 'STATION LOST · SECTOR CLEAR · +100 · −350');
});

test('the radar shows the station as a square in its glow, held in at the rim when far; the legend counts it for your side', () => {
  const sim = defendSim({ wing: 0 });
  sim.drainEvents();
  const st = sim.station;
  const me = { position: sim.player.flight.position.clone(), quaternion: sim.player.flight.quaternion.clone() };
  const squares = () => {
    const out = createBlips();
    return out.slice(0, radarBlips(sim, me, [], out)).filter((b) => b.shape === 'square').map((b) => [b.color, b.pinned]);
  };
  assert.deepEqual(squares(), [[st.palette.glow, false]]);
  me.position.add(new Vector3(0, 0, 50000));
  assert.deepEqual(squares(), [[st.palette.glow, true]]);
  const ally = MARK_BIT.get(SIDE_MARKS.ally);
  assert.equal(sidesPresent(sim) & ally, ally, 'your side, by its station');
  sim.station.alive = false;
  assert.equal(sidesPresent(sim) & ally, 0, 'and only by it');
  sim.station.alive = true;
  assert.equal(intensityFor('defend'), 'fight');
});

test('the roster: a line for the station, its health and the time left', () => {
  const sim = defendSim({ wing: 0 });
  run(sim, ARRIVE_TIME + 1, () => controls(sim));
  const rows = rosterRows(sim);
  assert.deepEqual(rows.map((r) => r.callsign), ['STATION']);
  assert.match(rows[0].left, /^\d+ S$/);
});
