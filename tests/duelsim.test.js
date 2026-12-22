// The squadron duel as the sim flies it (the squadron duel design, §4): the half wave and the seconds to form up, their
// squadron and the way out, how it ends each way, who is put out, and what a mate does in it.
import { test } from 'node:test';
import { Vector3 } from 'three';
import assert from 'node:assert/strict';
import { DUEL } from '../src/sim/duel.js';
import { SQUAD } from '../src/sim/squad.js';
import { duelSim, fightDuel } from './duelkit.js';
import { DT, controls } from './simkit.js';

/** `sim` stepped for `seconds`, or till `until`, its events collected, you untouched unless it says. */
function run(sim, seconds, until = () => false) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT) && !until(sim); i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
const of = (events, type) => events.filter((e) => e.type === type);
/** A duel sim with their squadron in. */
function arrived(opts) {
  const sim = duelSim(opts);
  sim.invincible = true;
  run(sim, 4, () => sim.phase === 'wave');
  sim.skipWave();
  const events = run(sim, 2, () => sim.phase === 'formup');
  sim.skipWave();
  events.push(...run(sim, 2, () => sim.phase === 'duel'));
  events.push(...run(sim, 2)); // out of hyperspace
  return { sim, events };
}
const mates = (sim) => sim.wing.filter((w) => w.alive && w.mate);
const rivals = (sim) => sim.enemies.filter((e) => e.alive && e.role === 'rival');
const wreck = (ship) => Object.assign(ship.dmg, { shield: 0, hull: ship.dmg.hullMax * 0.1 });

test('half a wave, then twenty seconds, then their squadron ahead of you and the way out astern', () => {
  const sim = duelSim();
  sim.invincible = true;
  assert.equal(sim.waveTotal, 1);
  const first = run(sim, 8, () => sim.phase === 'wave' && sim.enemies.length > 0);
  assert.equal(of(first, 'waveStart').length, 1);
  sim.skipWave();
  run(sim, 2, () => sim.phase === 'formup');
  assert.equal(sim.phase, 'formup');
  assert.equal(rivals(sim).length, 0);
  run(sim, DUEL.formUp - 0.5);
  assert.equal(sim.phase, 'formup');
  const events = run(sim, 1, () => sim.phase === 'duel');
  assert.equal(of(events, 'pilotArrive').length, 5);
  const p = sim.player.flight.position;
  for (const e of rivals(sim)) assert.ok(e.flight.position.distanceTo(p) > DUEL.range - 150);
  assert.ok(sim.gate.breakOff && sim.gate.hole);
  assert.ok(sim.gate.pos.distanceTo(p) > 700);
  assert.equal(sim.duel.ours.size, 4);
  assert.equal(sim.duel.theirs.size, 5);
});

test('their side breaks: they jump, the sector clears and pays, and the gate takes the place of the hole', () => {
  const { sim } = arrived();
  sim.duel.theirs.broken = true;
  const events = run(sim, SQUAD.leave + 2, () => sim.phase === 'gate');
  assert.equal(sim.duel.over, 'won');
  assert.equal(rivals(sim).length, 0);
  assert.equal(sim.cleared, true);
  assert.equal(of(events, 'sectorClear').length, 1);
  assert.equal(sim.gate.hole, false);
  for (const w of mates(sim)) assert.equal(sim.pilotLog[w.mate.id].duelXp, 1);
});

test('your side breaks: everyone leaves, no clear, the hole stays and is the way on', () => {
  const { sim } = arrived();
  sim.duel.ours.nerve = 0;
  const events = run(sim, SQUAD.leave + 3, () => sim.phase === 'gate');
  assert.equal(sim.duel.over, 'lost');
  assert.equal(mates(sim).length, 0);
  assert.equal(of(events, 'wingOut').length, 4);
  assert.equal(rivals(sim).length, 0, 'they jump too');
  assert.equal(sim.cleared, false);
  assert.ok(sim.gate.breakOff);
  assert.equal(Object.values(sim.pilotLog).filter((l) => l.duelXp).length, 5);
});

test('through the hole with it undecided is breaking off', () => {
  const { sim } = arrived();
  const f = sim.player.flight;
  f.position.copy(sim.gate.pos).addScaledVector(sim.gate.normal, 2);
  f.velocity.copy(sim.gate.normal).multiplyScalar(-300);
  run(sim, 1, () => sim.phase === 'warped');
  assert.equal(sim.phase, 'warped');
  assert.equal(sim.duel.over, 'left');
});

test('after 3 minutes level is drawn: they leave, the gate opens and nothing is paid', () => {
  const { sim } = arrived();
  sim.duel.t = DUEL.limit;
  const events = run(sim, SQUAD.leave + 3, () => sim.phase === 'gate');
  assert.equal(sim.duel.over, 'drawn');
  assert.equal(sim.cleared, false);
  assert.equal(of(events, 'sectorClear').length, 0);
  assert.equal(sim.gate.hole, false);
});

test('a mate under a quarter hull pulls out and is gone unhurt; one you answer for holds on to an eighth', () => {
  const { sim } = arrived();
  const [a, b] = mates(sim).filter((w) => w.flying.habit !== 'stubborn');
  const [foe] = rivals(sim);
  sim.spawnTimer = Infinity;
  Object.assign(a.dmg, { shield: 0, hull: a.dmg.hullMax * 0.2 });
  const flight = run(sim, 0.1);
  assert.ok(of(flight, 'pilotPulls').some((e) => e.id === a.id));
  const events = run(sim, SQUAD.leave + 1);
  assert.ok(of(events, 'wingOut').some((e) => e.id === a.id));
  assert.equal(sim.pilotLog[a.mate.id].downed, null);

  foe.ai.quarry = b;
  const from = foe.flight.position.clone().add(new Vector3(0, foe.radius + 3, 0)); // you hit the one after b
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage: 1, owner: 'player', life: 1, radius: 0.6, source: sim.player.id });
  run(sim, 0.1);
  b.dmg.shield = 0;
  b.dmg.hull = b.dmg.hullMax * 0.2;
  assert.equal(of(run(sim, 0.1), 'pilotPulls').some((e) => e.id === b.id), false, 'holds on');
  b.dmg.shield = 0;
  b.dmg.hull = b.dmg.hullMax * 0.1;
  assert.ok(of(run(sim, 0.1), 'pilotPulls').some((e) => e.id === b.id), 'under an eighth');
});

test('three of yours shot down: the third got out, on no book, and the step runs on', () => {
  const { sim } = arrived();
  const [foe] = rivals(sim);
  const events = mates(sim).slice(0, 3).flatMap((w) => down(sim, w, foe.id, 'enemy'));
  assert.deepEqual(of(events, 'wingDown').map((e) => e.how === 'gotOut'), [false, false, true]);
  assert.equal(of(events, 'despawn').length >= 3, true);
});

test('the way out is astern or not yet there, and a win closes it', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const sim = duelSim({ seed }), f = sim.player.flight;
    sim.invincible = true;
    run(sim, 4, () => sim.phase === 'wave');
    sim.skipWave();
    run(sim, 2, () => sim.phase === 'formup');
    f.position.set(0, 0, 1500); // back to the edge
    f.quaternion.identity();
    f.velocity.set(0, 0, 0);
    sim.skipWave();
    run(sim, 2, () => sim.phase === 'duel');
    if (sim.gate) assert.ok(sim.gate.pos.clone().sub(f.position).dot(new Vector3(0, 0, -1).applyQuaternion(f.quaternion)) < sim.gate.pos.distanceTo(f.position) * 0.5);
    sim.duel.theirs.broken = true;
    run(sim, 0.1);
    assert.equal(sim.gate, null);
    assert.equal(sim.duel.over, 'won');
    run(sim, SQUAD.leave + 3, () => sim.phase === 'gate');
    assert.equal(sim.cleared, true);
    assert.ok(mates(sim).every((w) => !w.leaving));
  }
});

/** `ship` shot down by a bolt of `owner`'s from `source`, from just above it. */
function down(sim, ship, source, owner) {
  const events = [];
  for (let i = 0; i < 40 && ship.alive; i++) { // a bolt can miss one on the move
    ship.dmg.shield = 0;
    const from = ship.flight.position.clone().add(new Vector3(0, ship.radius + 3, 0));
    sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage: 1e6, owner, life: 1, radius: 0.6, source });
    events.push(...run(sim, DT));
  }
  assert.ok(!ship.alive, 'the shots missed');
  return events;
}

test('two of a side are out at most: a third shot down got out, and costs the nerve all the same', () => {
  const { sim } = arrived();
  const [a, b, c] = rivals(sim), nerve = sim.duel.ours.nerve;
  const events = [a, b, c].flatMap((e) => down(sim, e, sim.player.id, 'player'));
  assert.deepEqual(of(events, 'pilotDown').map((e) => e.how === 'gotOut'), [false, false, true]);
  assert.equal([a, b, c].filter((e) => sim.pilotLog[e.pilot.id].downed).length, 2);
  assert.ok(sim.pilotLog[a.pilot.id].downed.duel);
  assert.ok(sim.duel.theirs.nerve < 5);
  assert.ok(sim.duel.ours.nerve <= nerve);
});

test('a whole duel fought is deterministic, and ends', () => {
  const a = fightDuel({ seed: 4 }), b = fightDuel({ seed: 4 });
  assert.notEqual(a.result, 'undecided');
  assert.deepEqual([a.result, a.sector, a.yours, a.theirs], [b.result, b.sector, b.yours, b.theirs]);
});
