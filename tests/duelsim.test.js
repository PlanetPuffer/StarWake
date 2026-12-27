// The squadron duel as the sim flies it (the squadron duel design, §4): the half wave and the seconds to form up, their
// squadron and the way out, how it ends each way, who is put out, and what a mate does in it.
import { test } from 'node:test';
import { Vector3 } from 'three';
import assert from 'node:assert/strict';
import { DUEL, DUEL_NERVE, DUEL_NERVE_GREEN } from '../src/sim/duel.js';
import { rivalToughness } from '../src/sim/squadron.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { SQUAD } from '../src/sim/squad.js';
import { DODGE, DODGE_GREEN } from '../src/sim/wing.js';
import { duelSim, fightDuel } from './duelkit.js';
import { RIVAL_ON_MATE } from '../src/sim/world.js';
import { BANK } from '../src/sim/radio.js';
import { DT, arena, controls } from './simkit.js';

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
  sim.lit = true;
  run(sim, DUEL.formUp - 0.5);
  assert.equal(sim.phase, 'formup');
  const events = run(sim, 1, () => sim.phase === 'duel');
  assert.equal(of(events, 'pilotArrive').length, 5);
  const p = sim.player.flight.position;
  for (const e of rivals(sim)) assert.ok(e.flight.position.distanceTo(p) > DUEL.range - 150);
  assert.ok(sim.gate.breakOff && sim.gate.hole);
  assert.ok(!sim.gate.lit, 'the way out is no gate of the road (litgate.js)');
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

test('after the limit level is drawn: they leave, the gate opens and nothing is paid', () => {
  const { sim } = arrived();
  sim.duel.t = DUEL.limit;
  const events = run(sim, SQUAD.leave + 3, () => sim.phase === 'gate');
  assert.equal(sim.duel.over, 'drawn');
  assert.equal(sim.cleared, false);
  assert.equal(of(events, 'sectorClear').length, 0);
  assert.equal(sim.gate.hole, false);
});

/** `ship` down to `share` of its hull, its shield gone. */
const hurt = (ship, share) => Object.assign(ship.dmg, { shield: 0, hull: ship.dmg.hullMax * share });

for (const whose of ['yours', 'theirs']) {
  test(`one of ${whose} hurt falls back, gets their shield back and comes in again; badly hurt again, they are gone`, () => {
    const { sim } = arrived();
    const [a] = (whose === 'yours' ? mates(sim) : rivals(sim)).filter((w) => w.flying.habit !== 'stubborn' && !w.pilot.sworn);
    const side = whose === 'yours' ? sim.duel.ours : sim.duel.theirs, nerve = side.nerve;
    sim.spawnTimer = Infinity;
    hurt(a, 0.2);
    const first = run(sim, 0.1);
    assert.ok(of(first, 'pilotPulls').some((e) => e.id === a.id), 'it is told');
    assert.ok(a.rally, 'behind their own');
    assert.ok(a.pilot.breakT > 0, 'holding fire');
    assert.equal(side.nerve, nerve);
    const events = run(sim, DUEL_NERVE.rest + 1);
    assert.ok(a.alive, 'still here');
    assert.equal(a.rally ?? null, null, 'in again');
    assert.equal(of(events, whose === 'yours' ? 'wingOut' : 'pilotOut').some((e) => e.id === a.id), false);
    hurt(a, 0.05);
    run(sim, 0.1);
    assert.ok(side.leaving.has(whose === 'yours' ? a.mate.id : a.id));
    const gone = run(sim, SQUAD.leave + 1);
    assert.ok(of(gone, whose === 'yours' ? 'wingOut' : 'pilotOut').some((e) => e.id === a.id));
    assert.equal(sim.pilotLog[(a.mate ?? a.pilot).id].downed, null);
  });
}

test('a mate you answer for falls back only under an eighth of their hull', () => {
  const { sim } = arrived();
  const [b] = mates(sim).filter((w) => w.flying.habit !== 'stubborn');
  const [foe] = rivals(sim);
  sim.spawnTimer = Infinity;
  foe.ai.quarry = b;
  const from = foe.flight.position.clone().add(new Vector3(0, foe.radius + 3, 0)); // you hit the one after b
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage: 1, owner: 'player', life: 1, radius: 0.6, source: sim.player.id });
  run(sim, 0.1);
  hurt(b, 0.2);
  assert.equal(of(run(sim, 0.1), 'pilotPulls').some((e) => e.id === b.id), false, 'holds on');
  hurt(b, 0.1);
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

test("a rival's hull and shield in a duel are their tier's, once, and your mates' are their own", () => {
  for (const tier of ['rookie', 'veteran']) {
    const usual = duelSim({ tier }), { sim } = arrived({ tier });
    usual.invincible = true;
    run(usual, 4, () => usual.phase === 'wave');
    const before = new Map(mates(usual).map((w) => [w.mate.id, w.dmg.hullMax]));
    for (const w of mates(sim)) assert.equal(w.dmg.hullMax, before.get(w.mate.id), `${tier} mate`);
    for (const e of rivals(sim)) {
      const t = rivalToughness(e.shipId, e.pilot.kit, e.pilot.tier, TUNING_DEFAULTS);
      assert.ok(Math.abs(e.dmg.hullMax - t.hull * DUEL.tough[e.pilot.tier]) < 1e-6, `${tier} rival`);
    }
  }
});

test('a rookie in a duel dodges as one (DODGE_GREEN); any other tier, a rookie outside a duel and your mates as ever', () => {
  const { sim } = arrived({ tier: 'rookie' });
  assert.ok(rivals(sim).length === 5 && rivals(sim).every((e) => e.flying.dodge.ways === DODGE_GREEN));
  assert.ok(mates(sim).every((w) => w.flying.dodge.ways === DODGE), 'your mates');
  assert.equal(sim.duel.theirs.rules, DUEL_NERVE_GREEN);
  assert.equal(sim.duel.ours.rules, DUEL_NERVE);
  assert.equal(arrived({ tier: 'rookie', number: 10 }).sim.duel.theirs.rules, DUEL_NERVE_GREEN, 'their leader a tier up');
  assert.ok(rivals(arrived({ tier: 'regular' }).sim).every((e) => e.flying.dodge.ways === DODGE), 'regulars');
  const out = arena(), e = out.spawnRival(rivals(sim)[0].pilot, new Vector3(0, 0, -400));
  assert.equal(e.pilot.tier, 'rookie');
  assert.equal(e.flying.dodge.ways, DODGE, 'outside a duel');
});

test("a rival's fire does DUEL.fire of its harm on your side in a duel, on you and on your mates", () => {
  const { sim } = arrived();
  const [e] = rivals(sim), [w] = mates(sim);
  const harm = (ship, fire) => {
    Object.assign(ship.dmg, { shield: 0, hull: ship.dmg.hullMax });
    sim.projectiles.spawn({ pos: ship.flight.position.clone(), vel: new Vector3(0, 0, -1), damage: fire, owner: 'enemy', life: 1, radius: 50, source: e.id, side: e.side });
    sim.step(DT, controls(sim));
    return ship.dmg.hullMax - ship.dmg.hull;
  };
  sim.invincible = false;
  assert.ok(Math.abs(harm(sim.player, 10) - 10 * DUEL.fire) < 0.5, 'on you');
  assert.ok(Math.abs(harm(w, 10) - 10 * DUEL.fire * RIVAL_ON_MATE) < 0.5, 'on a mate');
});

test('one falling back is told so, and a rival who only falls back says no word of leaving', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const { sim } = arrived({ seed });
    run(sim, 6); // the hails said and the air clear
    const [e] = rivals(sim).filter((w) => w.flying.habit !== 'stubborn' && !w.pilot.sworn);
    sim.spawnTimer = Infinity;
    hurt(e, 0.2);
    const events = run(sim, 4);
    assert.ok(of(events, 'pilotPulls').some((ev) => ev.id === e.id));
    assert.equal(of(events, 'callout').some((ev) => ev.what === 'breakOff'), false, `seed ${seed}`);
  }
});

test('a mate still fallen back as the duel is won is back in the flight by the gate', () => {
  const { sim } = arrived();
  const [a] = mates(sim).filter((w) => w.flying.habit !== 'stubborn');
  sim.spawnTimer = Infinity;
  sim.duel.theirs.broken = true;
  run(sim, 3.5);
  hurt(a, 0.2);
  run(sim, SQUAD.leave + 2, () => sim.phase === 'gate');
  assert.equal(sim.phase, 'gate');
  assert.ok(a.alive);
  assert.equal(a.rally ?? null, null);
  assert.equal(a.pilot.breakT, 0);
});

test('a stun does not part a falling back from its holding fire: both end together, and no word of leaving', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const { sim } = arrived({ seed });
    run(sim, 6);
    const [e] = rivals(sim).filter((w) => w.flying.habit !== 'stubborn' && !w.pilot.sworn);
    const [a] = mates(sim).filter((w) => w.flying.habit !== 'stubborn');
    sim.spawnTimer = Infinity;
    hurt(e, 0.2);
    hurt(a, 0.2);
    run(sim, 0.1);
    e.stun = a.stun = 3;
    const events = run(sim, DUEL_NERVE.rest + 0.5);
    for (const s of [e, a]) assert.equal(s.pilot.breakT, 0, `seed ${seed}: holds no fire once in again`);
    assert.equal(of(events, 'callout').some((ev) => ev.what === 'breakOff'), false, `seed ${seed}`);
  }
});

test('a mate falling back says no line of leaving for good', () => {
  const lines = BANK.break.filter((l) => !l.needs.includes('!fallsBack'));
  assert.ok(lines.filter((l) => l.voice === 'any').length >= 4, 'anyone has a few to say');
  for (const l of lines) assert.doesNotMatch(l.text, /leaving|going\.|i'm going|pulling out|breaking (off|away)|all the way out|can't stay|hull's gone/i, l.text);
  let heard = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { sim } = arrived({ seed });
    run(sim, 6);
    const w = mates(sim).find((m) => m.flying.habit !== 'stubborn');
    sim.spawnTimer = Infinity;
    hurt(w, 0.2);
    for (const ev of of(run(sim, 3), 'callout').filter((c) => c.what === 'break' && c.id === w.mate.id)) {
      heard++;
      assert.ok(lines.some((l) => ev.text.includes(l.text.split('.')[0])), `seed ${seed}: ${ev.text}`);
    }
  }
  assert.ok(heard >= 4, `${heard} heard`);
});

test("a rival's dropped mine is theirs in a duel, so DUEL.fire holds for it", () => {
  const { sim } = arrived();
  const [e] = rivals(sim);
  sim.armKit(e, { ...e.kit.plan, secondaries: ['mines'] });
  let mine = null;
  for (let i = 0; i < Math.round(60 / DT) && !mine; i++) {
    sim.step(DT, controls(sim));
    sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.dropped && o.source >= 0) mine = o; });
  }
  assert.ok(mine, 'a mine of theirs, with its owner');
  assert.ok(rivals(sim).some((r) => r.id === mine.source));
});
