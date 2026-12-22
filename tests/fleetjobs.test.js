// A battle fleet's jobs (the fleet war design, §4 and §5; src/sim/fleetjobs.js): the sixty, their order and the last
// twelve; and a goal held, dropped when shot at within range, taken up again, deaf for a while, given up. Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import {
  DEAF_TIME, FLEET_LAST, FLEET_ORDER, GROUP_EVERY, GUARD_REACH, HEAVY, JOBS, MIDDLE_REACH, SCREEN_REACH, TURN_REACH, TURN_TIME,
  createTask, createWar, fleetGroups, groupGap, nextGroup, partFor, postOf, stepTasks, wasHit,
} from '../src/sim/fleetjobs.js';

const count = (groups) => groups.reduce((n, g) => n + g.count, 0);
const of = (groups, job) => count(groups.filter((g) => g.job === job));

test('a capital carries sixty, by job: 12 interceptors, 16 in swarms, 12 on bombing runs, 6 breakers, 6 raiders, 6 guards and two of its side\'s own', () => {
  for (const side of ['compact', 'hegemony']) {
    const groups = fleetGroups(side);
    assert.equal(count(groups), 60);
    assert.deepEqual(['interceptors', 'swarm', 'bombing', 'breakers', 'raiders', 'guards', 'navy'].map((job) => of(groups, job)), [12, 16, 12, 6, 6, 6, 2]);
    assert.deepEqual(groups.filter((g) => g.job === 'navy').flatMap((g) => g.ships.map((s) => s.role)), Array(2).fill(side === 'compact' ? 'aegis' : 'tether'));
    for (const g of groups) assert.equal(g.count, g.ships.length);
  }
  for (const side of ['compact', 'hegemony']) assert.deepEqual(fleetGroups(side).filter((g) => !g.last).map((g) => g.job), [...FLEET_ORDER[side]]);
  assert.equal(of(fleetGroups('compact', 1), 'swarm'), 20, "a General's extra swarm");
});

test('the last twelve hold a bombing run, breakers and raiders, each group led by an elite; nobody before them is one', () => {
  const groups = fleetGroups('compact'), last = groups.filter((g) => g.last), first = groups.filter((g) => !g.last);
  assert.equal(count(last), 12);
  assert.deepEqual(last.map((g) => g.job), [...FLEET_LAST]);
  for (const job of ['bombing', 'breakers', 'raiders']) assert.ok(FLEET_LAST.includes(job));
  for (const g of last) assert.deepEqual(g.ships.map((s) => s.elite), g.ships.map((_, i) => i === 0));
  assert.ok(first.every((g) => g.ships.every((s) => !s.elite)));
});

test('the groups leave in order, the last twelve only from the turning point, and then first', () => {
  const groups = fleetGroups('compact');
  assert.equal(nextGroup(groups, false), 0);
  assert.equal(nextGroup(groups, true), FLEET_ORDER.compact.length);
  assert.equal(nextGroup(groups.filter((g) => g.last), false), -1, 'held');
  assert.equal(nextGroup([], true), -1);
  assert.equal(groupGap(4, 4), GROUP_EVERY);
  assert.equal(groupGap(1, 4), GROUP_EVERY * 2, 'a quarter of its bays: twice as long');
  assert.equal(groupGap(0, 4), Infinity);
});

// ---- Goals ----

let nextId = 1;
const at = (x, y = 0, z = 0) => ({ position: new Vector3(x, y, z), velocity: new Vector3() });
const capital = (side, x) => ({ id: nextId++, side, alive: true, flight: at(x), hullBar: { hp: 100, max: 100 }, parts: [], plan: { bays: [{}, {}] } });
/** A part of `cap`'s, facing the other capital, at `x`. */
function part(cap, role, x, y = 0, bay = null) {
  const p = { id: nextId++, role, alive: true, hidden: false, mount: { host: cap, up: new Vector3(x < 0 ? 1 : -1, 0, 0), bay }, flight: at(x, y) };
  cap.parts.push(p);
  return p;
}

/** A war between two capitals 1800 apart, with `add(side, kind, x)` for a ship on it and `step(now)`. */
function war() {
  const ours = { cap: capital('compact', -900) }, theirs = { cap: capital('hegemony', 900) };
  const w = createWar(ours, theirs), you = { id: 0, alive: true, side: 'compact', flight: at(-5000) };
  theirs.foes.push(you);
  const shut = new Set();
  const add = (side, kind, x, y = 0) => {
    const [mine, foe] = side === 'compact' ? [ours, theirs] : [theirs, ours];
    const e = { id: nextId++, alive: true, side, arrival: 0, flight: at(x, y), ai: { quarry: null }, task: createTask(kind, mine.cap, foe.cap), dock: null };
    mine.ships.push(e);
    foe.foes.push(e);
    return e;
  };
  return { ours, theirs, you, shut, add, war: w, step: (now) => stepTasks(w, now, you, (p) => !shut.has(p)) };
}

test('a goal is held: a bomber keeps its part until it is gone or shut, whatever flies by', () => {
  const s = war(), gun = part(s.theirs.cap, 'pdturret', 800), other = part(s.theirs.cap, 'pdturret', 700, 300);
  const bomber = s.add('compact', 'bomb', 0);
  s.step(0);
  const first = bomber.ai.quarry;
  assert.ok(first === gun || first === other);
  s.add('hegemony', 'swarm', 10);
  bomber.flight.position.copy((first === gun ? other : gun).flight.position);
  s.step(1);
  assert.equal(bomber.ai.quarry, first);
  s.shut.add(first);
  s.step(2);
  assert.equal(bomber.ai.quarry, first === gun ? other : gun, 'the next, once it is shut');
});

test(`hit from within ${TURN_REACH}, it turns on who hit it for ${TURN_TIME} s, then goes back, deaf for ${DEAF_TIME}`, () => {
  const s = war(), gun = part(s.theirs.cap, 'pdturret', 800), bomber = s.add('compact', 'bomb', 0), foe = s.add('hegemony', 'swarm', TURN_REACH - 10);
  s.step(0);
  wasHit(bomber.task, foe);
  s.step(1);
  assert.equal(bomber.ai.quarry, foe);
  s.step(1 + TURN_TIME - 0.01);
  assert.equal(bomber.ai.quarry, foe);
  s.step(1 + TURN_TIME);
  assert.equal(bomber.ai.quarry, gun, 'back to its goal');
  wasHit(bomber.task, foe);
  s.step(1 + TURN_TIME + DEAF_TIME - 0.01);
  assert.equal(bomber.ai.quarry, gun, 'deaf');
  s.step(1 + TURN_TIME + DEAF_TIME);
  assert.equal(bomber.ai.quarry, gun, 'a hit while deaf is not remembered');
  wasHit(bomber.task, foe);
  s.step(1 + TURN_TIME + DEAF_TIME + 0.1);
  assert.equal(bomber.ai.quarry, foe);
});

test('it goes back at once when who hit it dies, docks or is away; one far off turns nobody', () => {
  for (const gone of [(f) => { f.alive = false; }, (f) => { f.dock = {}; }, (f) => { f.flight.position.x = TURN_REACH + 1; }]) {
    const s = war(), gun = part(s.theirs.cap, 'pdturret', 800), bomber = s.add('compact', 'bomb', 0), foe = s.add('hegemony', 'swarm', 100);
    wasHit(bomber.task, foe);
    s.step(0);
    assert.equal(bomber.ai.quarry, foe);
    gone(foe);
    s.step(1);
    assert.equal(bomber.ai.quarry, gun);
  }
  const s = war(), gun = part(s.theirs.cap, 'pdturret', 800), bomber = s.add('compact', 'bomb', 0);
  wasHit(bomber.task, s.add('hegemony', 'swarm', TURN_REACH + 1));
  s.step(0);
  assert.equal(bomber.ai.quarry, gun);
});

test('you turn it as any ship does', () => {
  const s = war();
  part(s.ours.cap, 'pdturret', -800);
  const bomber = s.add('hegemony', 'bomb', 0);
  s.you.flight.position.set(100, 0, 0);
  wasHit(bomber.task, s.you);
  s.step(0);
  assert.equal(bomber.ai.quarry, s.you);
});

test('interceptors hold the nearest bomber, breaker or raider, and fight whoever is near with none out', () => {
  const s = war(), hunter = s.add('compact', 'hunt', 0), dart = s.add('hegemony', 'swarm', 50);
  s.step(0);
  assert.equal(hunter.ai.quarry, dart);
  const raider = s.add('hegemony', 'raid', 600), breaker = s.add('hegemony', 'break', 400);
  s.step(5);
  assert.equal(hunter.ai.quarry, breaker);
  raider.flight.position.x = 10;
  s.step(6);
  assert.equal(hunter.ai.quarry, breaker, 'held');
  breaker.dock = {};
  s.step(7);
  assert.equal(hunter.ai.quarry, raider);
});

test('a bombing run\'s darts take whoever comes near its frigate; with it down they join the nearest', () => {
  const s = war(), frigate = s.add('compact', 'bomb', 0), dart = s.add('compact', 'screen', 20), far = s.add('hegemony', 'swarm', SCREEN_REACH + 1);
  s.step(0);
  assert.equal(dart.ai.guard, frigate);
  assert.equal(dart.ai.quarry, null, 'nobody near it: it flies with it');
  far.flight.position.x = SCREEN_REACH - 1;
  s.step(5);
  assert.equal(dart.ai.quarry, far);
  frigate.alive = false;
  const other = s.add('compact', 'break', -200);
  s.step(10);
  assert.equal(dart.ai.guard, other);
});

test('an Aegis shelters the nearest bombing run\'s frigate, aiming at whoever comes near it; a Tether goes for the nearest foe', () => {
  const s = war(), breaker = s.add('compact', 'break', 10), frigate = s.add('compact', 'bomb', 100), aegis = s.add('compact', 'navy', 0), foe = s.add('hegemony', 'swarm', 100 + SCREEN_REACH + 1), tether = s.add('hegemony', 'navy', 500);
  aegis.role = 'aegis';
  tether.role = 'tether';
  s.step(0);
  assert.equal(aegis.task.charge, frigate);
  assert.equal(aegis.ai.quarry, null);
  assert.equal(tether.ai.quarry, frigate);
  foe.flight.position.x = 200;
  s.step(5);
  assert.equal(aegis.ai.quarry, foe);
  frigate.alive = false;
  s.step(10);
  assert.equal(aegis.task.charge, null, 'no run left to shelter');
  assert.ok(breaker.alive);
});

test('swarms fight what is near the middle, guards what is near their capital, and each waits at its post with nobody there', () => {
  const s = war(), swarm = s.add('compact', 'swarm', -800), guard = s.add('compact', 'guard', -800), foe = s.add('hegemony', 'swarm', MIDDLE_REACH + 10);
  s.step(0);
  assert.equal(swarm.ai.quarry, null);
  assert.equal(guard.ai.quarry, null);
  assert.equal(postOf(s.war, s.ours.cap, 'swarm').position.x, 0, 'the middle');
  assert.ok(postOf(s.war, s.ours.cap, 'guard').position.x > -900, 'out from its capital, toward the other');
  foe.flight.position.x = 0;
  s.step(5);
  assert.equal(swarm.ai.quarry, foe);
  assert.equal(guard.ai.quarry, null);
  foe.flight.position.x = -900 + GUARD_REACH - 1;
  s.step(10);
  assert.equal(guard.ai.quarry, foe);
});

test('each heavy kind goes for its own first: a run the open guns and nodes, then the bays; breakers what opens a section; raiders the bays', () => {
  const cap = capital('hegemony', 900), open = () => true, from = new Vector3();
  const gun = part(cap, 'pdturret', 700), emitter = part(cap, 'emitter', 600), engine = part(cap, 'engine', 500), bay = part(cap, 'bay', 650, 0, 0);
  assert.equal(partFor('bomb', cap, from, open), gun);
  assert.equal(partFor('bomb', cap, from, (p) => p !== gun), bay);
  assert.equal(partFor('break', cap, from, open), emitter);
  assert.equal(partFor('break', cap, from, (p) => p !== emitter), gun, 'with nothing to open, it bombs');
  assert.equal(partFor('raid', cap, from, open), bay);
  assert.equal(partFor('bomb', cap, from, (p) => p === engine), engine, 'an engine last');
  assert.equal(partFor('bomb', cap, from, () => false), null);
});

test('a raider goes for the bay you are docked in while it can hurt it, and else keeps the one it holds', () => {
  const s = war(), cap = s.theirs.cap, near = part(cap, 'bay', 650, 0, 0), yours = part(cap, 'bay', 890, 0, 1), far = part(cap, 'bay', 880, 300, 2);
  cap.plan.bays.push({});
  const raider = s.add('compact', 'raid', 0);
  s.step(0);
  assert.equal(raider.ai.quarry, near);
  s.you.landing = { cap, bay: cap.plan.bays[1] };
  s.shut.add(yours);
  raider.flight.position.copy(far.flight.position);
  s.step(1);
  assert.equal(raider.ai.quarry, near, 'yours is shut: held, whatever is nearer');
  s.shut.delete(yours);
  s.step(2);
  assert.equal(raider.ai.quarry, yours);
});

test('two darts screening one frigate fly either flank of it', () => {
  for (const g of fleetGroups('compact').filter((x) => x.job === 'bombing')) {
    assert.deepEqual(g.ships.filter((x) => x.role === 'dart').map((x) => x.flank).sort(), [-1, 1]);
  }
});

test('a goal is given up with nothing of it left: a heavy ship with no part to hurt fights as any', () => {
  const s = war(), gun = part(s.theirs.cap, 'pdturret', 800), breaker = s.add('compact', 'break', 0), foe = s.add('hegemony', 'swarm', 300);
  s.step(0);
  assert.equal(breaker.ai.quarry, gun);
  gun.alive = false;
  s.step(2);
  assert.equal(breaker.ai.quarry, foe);
});

test('every kind a group holds is one the tasks know', () => {
  const kinds = new Set(Object.values(JOBS).flatMap((g) => g.map((s) => s.kind)));
  for (const k of HEAVY) assert.ok(kinds.has(k));
});
