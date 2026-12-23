// A wing that waits for you (the squadron duel design, §2): in a squadron sector your wing fights while you do, at most
// half of three or four hunting at once by turns, its secondaries by one shared gap; in any other it flies as ever.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { forwardOf } from '../src/sim/flight.js';
import { BACK_NEAR, EMPTY_TIME, LEAD_CONE, LEAD_RANGE, LEAD_TIME, REST_TIME, TURN_SHOWN, WING_GAP, createLead, goingIn, noteKill, noteShot, stepTurns } from '../src/sim/pairs.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { dodgeControls, dutyOf, hasPrey, think } from '../src/sim/wing.js';
import { createSim } from '../src/sim/world.js';
import { GOING_IN, rosterRows } from '../src/ui/hud.js';
import { matesAt } from './handskit.js';
import { DT, controls, landed, run } from './simkit.js';

const T = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
/** A Compact squadron attack of `wing` places, `mates` of them your pilots; landed, its enemies gone, you leading unless `lead` is false. */
function squad(wing = 4, { mates = wing, mix = { kind: 'squadron', role: 'attack', wing }, lead = true, habit = null } = {}) {
  const flying = matesAt('compact', 'regular', mates).map((m) => (habit ? { ...m, habit } : m));
  const run0 = { ...createRun(7, [], 'wayfarer', 'compact', {}, 0, [], flying), sector: 5, planet: false, twist: null, territory: T, mix: Object.freeze(mix) };
  const sim = createSim({ ...sectorOptions(run0), ship: shipStats({ ...startingProgress(7), side: 'compact' }) });
  sim.invincible = true;
  for (let i = 0; i < 400 && sim.wing.some((w) => w.arrival > 0); i++) sim.step(DT, controls(sim));
  for (const e of sim.enemies) e.alive = false;
  if (lead && sim.lead) sim.lead.shotAt = sim.time;
  sim.drainEvents();
  return sim;
}
/** A stunned strafer `d` off you, `off` radians from your nose. */
function foe(sim, d, off = 0) {
  const f = sim.player.flight, dir = forwardOf(f.quaternion, new Vector3());
  const side = new Vector3(0, 1, 0).cross(dir).normalize();
  const e = sim.spawnEnemy('strafer', f.position.clone().addScaledVector(dir, d * Math.cos(off)).addScaledVector(side, d * Math.sin(off)));
  landed(e);
  e.stun = 100;
  return e;
}
const hunters = (sim) => sim.wing.filter((w) => w.turn.hunting);

test('only a squadron sector has a lead: an objective, a solo sector and a beacon wing fly as ever', () => {
  assert.ok(squad(4).lead);
  const escort = squad(3, { mix: { kind: 'escort', wing: 3 } });
  assert.equal(escort.lead, null);
  assert.ok(escort.wing.length > 0, 'the set-up: its wing flies');
  assert.ok(escort.wing.every((w) => dutyOf(w, escort) === null && !w.flying?.dodge), 'nor do its mates dodge');
  const sim = squad(4);
  const [w] = sim.wing;
  w.beacon = true;
  assert.equal(dutyOf(w, sim), null, "a beacon's wingman");
  w.beacon = false;
  w.called = 'carrierwing';
  assert.equal(dutyOf(w, sim), null, "an ability's");
});

test('a shot leads the wing only at something: an enemy in range by your nose', () => {
  const led = (d, off, change = () => {}) => {
    const sim = squad(4, { lead: false });
    change(foe(sim, d, off), sim);
    noteShot(sim);
    return sim.lead.shotAt === sim.time;
  };
  assert.equal(led(300, 0), true);
  assert.equal(led(300, LEAD_CONE), true);
  assert.equal(led(300, LEAD_CONE + 0.2), false, 'off to the side');
  assert.equal(led(LEAD_RANGE + 50, 0), false, 'too far');
  assert.equal(led(300, 0, (e) => { e.alive = false; }), false, 'at nothing');
  assert.equal(led(300, 0, (e) => { e.friendly = true; }), false, 'at a friend');
});

test('your guns lead the wing in the sim, and it stops LEAD_TIME after your last shot; in the bay counts as fighting', () => {
  const sim = squad(4, { lead: false });
  run(sim, DT, () => controls(sim));
  assert.ok(sim.wing.every((w) => dutyOf(w, sim) === 'hold'), 'they wait for your first shot');
  foe(sim, 300);
  run(sim, 0.2, () => controls(sim, { fire: true }));
  assert.equal(hunters(sim).length, 2);
  assert.equal(sim.wing.filter((w) => dutyOf(w, sim) === 'cover').length, 2);
  run(sim, LEAD_TIME - 0.5, () => controls(sim));
  assert.ok(hunters(sim).length > 0, 'still');
  run(sim, 1, () => controls(sim));
  assert.ok(sim.wing.every((w) => dutyOf(w, sim) === 'hold'));
  for (const w of sim.wing) w.turn.rest = 0; // whoever shot the foe down has rested
  sim.player.landing = {};
  stepTurns(sim, DT);
  assert.equal(hunters(sim).length, 2, 'aboard a bay');
});

test('at most half of three or four hunt at once; a wing of two hunts whole', () => {
  for (const [wing, most] of [[2, 2], [3, 1], [4, 2]]) {
    const sim = squad(wing);
    stepTurns(sim, DT);
    assert.equal(sim.wing.length, wing);
    assert.equal(hunters(sim).length, most, `${wing}`);
  }
  const sim = squad(4);
  stepTurns(sim, DT);
  for (const w of sim.wing.slice(2)) w.alive = false; // two shot down: the two left are a pair
  stepTurns(sim, DT);
  assert.equal(hunters(sim).length, 2);
});

test('after a kill the hunter is back on your wing REST_TIME before the one who has waited longest goes', () => {
  const sim = squad(4), them = foe(sim, 200);
  for (const w of sim.wing) w.mind.foe = them; // each has someone to hunt
  stepTurns(sim, DT);
  const [a, b] = hunters(sim), [c] = sim.wing.filter((w) => !w.turn.hunting);
  a.flight.position.copy(sim.player.flight.position).x += BACK_NEAR + 100;
  noteKill(a, sim);
  assert.equal(dutyOf(a, sim), 'cover');
  sim.time += 1;
  for (let t = 0; t < 2 * REST_TIME; t += DT) stepTurns(sim, DT);
  assert.deepEqual(hunters(sim), [b], 'not while they are still out there');
  a.flight.position.copy(sim.player.flight.position);
  for (let t = 0; t < REST_TIME - 0.1; t += DT) stepTurns(sim, DT);
  assert.deepEqual(hunters(sim), [b]);
  for (let t = 0; t < 0.2; t += DT) stepTurns(sim, DT);
  assert.deepEqual(new Set(hunters(sim)), new Set([b, c]));

  noteKill(b, sim);
  b.stun = 5; // limp, they keep no one from going
  stepTurns(sim, DT);
  assert.equal(hunters(sim).length, 2);

  const pair = squad(2);
  stepTurns(pair, DT);
  noteKill(pair.wing[0], pair);
  assert.equal(hunters(pair).length, 2, 'a wing of two does not rest');
});

test('a hunter with no one to hunt for EMPTY_TIME gives the turn to another who has, and keeps it if no one has', () => {
  const sim = squad(3), turns = (seconds) => { for (let t = 0; t < seconds; t += DT) stepTurns(sim, DT, hasPrey); };
  stepTurns(sim, DT, hasPrey);
  const [a] = hunters(sim), rest = sim.wing.filter((w) => w !== a), [b, c] = rest;
  a.mind.foe = null;
  turns(2 * EMPTY_TIME);
  assert.deepEqual(hunters(sim), [a], 'no one has anyone to hunt');
  const them = foe(sim, 500);
  a.temper.roam = b.temper.roam = 300;
  turns(2 * EMPTY_TIME);
  assert.deepEqual(hunters(sim), [c], 'the one whose roam reaches it goes, though another has waited as long');
  c.mind.foe = them;
  turns(2 * EMPTY_TIME);
  assert.deepEqual(hunters(sim), [c], 'one with an enemy hunts on');
  c.mind.foe = null;
  them.alive = false;
  turns(2 * EMPTY_TIME);
  assert.deepEqual(hunters(sim), [c]);
});

test('one back from a kill who broke off takes no turn from whoever got it when they are fit again', () => {
  const sim = squad(3), step = () => stepTurns(sim, DT, hasPrey);
  sim.wing.forEach((w, i) => { w.turn.since = i - 10; }); // the first in the wing goes first
  step();
  const [a] = hunters(sim);
  assert.equal(a, sim.wing[0]);
  noteKill(a, sim);
  a.stun = 5;
  step();
  const [b] = hunters(sim);
  assert.ok(b && b !== a);
  b.mind.foe = foe(sim, 200);
  a.stun = 0;
  for (let t = 0; t < 2; t += DT) step();
  assert.deepEqual(hunters(sim), [b]);
});

test('a hunter waiting with no taker holds up no other; one strayed too far to hunt takes no turn', () => {
  const sim = squad(4), step = (seconds) => { for (let t = 0; t < seconds; t += DT) stepTurns(sim, DT, hasPrey); };
  step(DT);
  const [a, b] = hunters(sim);
  a.mind.foe = b.mind.foe = null;
  step(2 * EMPTY_TIME);
  assert.ok(a.turn.empty > EMPTY_TIME && b.turn.empty > EMPTY_TIME, 'both count');

  foe(sim, 200);
  for (const w of sim.wing) w.flight.position.copy(sim.player.flight.position).x += 1e5;
  step(2 * EMPTY_TIME);
  assert.deepEqual(hunters(sim), [a, b], 'no one is near enough to have anyone to hunt');
});

test("a wingman shot down, breaking off or docking gives up their turn", () => {
  for (const out of [(w) => { w.alive = false; }, (w) => { w.pilot.breakT = 3; }, (w) => { w.dock = {}; }]) {
    const sim = squad(4);
    stepTurns(sim, DT);
    const [a] = hunters(sim);
    out(a);
    stepTurns(sim, DT);
    assert.ok(!hunters(sim).includes(a) || !a.alive);
    assert.equal(sim.wing.filter((w) => w.alive && w.turn.hunting).length, sim.wing.filter((w) => w.alive).length === 3 ? 1 : 2);
  }
});

test('one covering takes who is on your tail, or shooting at you; one holding only who shoots at you or the wing; neither goes hunting', () => {
  const now = (sim, w) => {
    w.mind.think = 0;
    think(w, sim, createRng(1), DT);
    return w.mind.foe;
  };
  const sim = squad(4, { habit: 'stubborn' });
  stepTurns(sim, DT);
  const w = sim.wing.find((x) => !x.turn.hunting), near = foe(sim, 150);
  w.flight.position.copy(sim.player.flight.position);
  assert.equal(now(sim, w), null, 'one ahead of you is not theirs');
  const tail = foe(sim, 200, Math.PI);
  assert.equal(now(sim, w), tail);
  assert.equal(now(sim, hunters(sim)[0]) !== null, true, 'a hunter hunts');
  tail.alive = false;
  Object.assign(sim.hurtYou, { by: near.id, at: sim.time });
  assert.equal(now(sim, w), near);
  assert.equal(w.mind.doing, 'attacker', "'guard', and the call that goes with it, is a guardian's alone");
  Object.assign(w.flying, { habit: 'guardian' });
  now(sim, w);
  assert.equal(w.mind.doing, 'guard');

  sim.lead.shotAt = -Infinity;
  sim.hurtYou.by = -1;
  stepTurns(sim, DT);
  for (const x of sim.wing) assert.equal(now(sim, x), null, 'you stopped: they gather');
  Object.assign(sim.wing[0], { attacker: near.id, attackedAt: sim.time });
  assert.equal(now(sim, sim.wing[1]), near, 'one shooting at another of them');
  sim.wing[0].attackedAt = -Infinity;
  near.latch = { host: sim.player };
  assert.equal(now(sim, sim.wing[1]), near, 'one latched onto you');
});

test("the wing's kit secondaries wait on one gap, by your side", () => {
  assert.ok(WING_GAP.hegemony < WING_GAP.compact);
  assert.equal(createLead('hegemony').every, WING_GAP.hegemony);
  const sim = squad(4);
  sim.invincible = true;
  const at = [];
  let gap = 0;
  for (let i = 0; i < 40 / DT; i++) {
    if (sim.enemies.filter((e) => e.alive).length < 4) foe(sim, 250 + (i % 5) * 30, (i % 7) * 0.05).dmg.hull = 1e5;
    sim.lead.shotAt = sim.time;
    sim.step(DT, controls(sim));
    if (sim.lead.gap > gap) at.push(sim.time);
    gap = sim.lead.gap;
  }
  assert.ok(at.length > 3, `the set-up: they fired ${at.length}`);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= WING_GAP.compact - 2 * DT, `${(at[i] - at[i - 1]).toFixed(2)} s apart`);
});

test('a mate in a squadron sector dodges the enemy with its nose on them, and is otherwise left alone', () => {
  const dodging = (aimed) => {
    const sim = squad(1), [w] = sim.wing;
    assert.ok(w.pilot && w.flying.dodge, 'the set-up: a mate');
    w.pilot.breakT = 0;
    const e = foe(sim, 300);
    e.ai.quarry = w;
    e.flight.position.copy(w.flight.position).add(new Vector3(0, 0, 200));
    e.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(aimed ? 0 : 1, 0, aimed ? -1 : 0));
    for (let i = 0; i < 180; i++) dodgeControls(w, sim, { pitch: 0, yaw: 0, roll: 0, throttle: 1, boost: false, fire: false }, DT);
    return w.flying.dodge.n;
  };
  assert.ok(dodging(true) > 0);
  assert.equal(dodging(false), 0);
});

test("the roster says GOING IN by a wingman as their turn comes, in a wing that takes turns", () => {
  const sim = squad(4);
  stepTurns(sim, DT);
  const says = () => rosterRows(sim).filter((r) => r.left === GOING_IN).map((r) => r.id);
  assert.deepEqual(says(), hunters(sim).map((w) => w.id));
  assert.ok(goingIn(hunters(sim)[0], sim));
  sim.time += TURN_SHOWN;
  assert.deepEqual(says(), []);
  const pair = squad(2);
  stepTurns(pair, DT);
  assert.ok(rosterRows(pair).every((r) => r.left === null));
});

test('a brood of three hunts two, so a third creature is never the slower', () => {
  const sim = squad(3);
  sim.brood = {};
  stepTurns(sim, DT);
  assert.equal(hunters(sim).length, 2);
});
