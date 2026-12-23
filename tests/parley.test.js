// Quarter and the one on one (docs/superpowers/specs/2026-12-21-radio-voices-design.md §4.3): a rival breaking off hurt
// asks to be let go, a lone one with a history calls you out; what each does in the fight, at the bank and on the air.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CHALLENGE, QUARTER, TITLES, dealings, owes, titlesFor } from '../src/sim/story.js';
import { bankWar, castOf, mergeWar, newWar, MOVES } from '../src/sim/campaign.js';
import { forwardOf } from '../src/sim/flight.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { yoursToAnswer } from '../src/sim/parley.js';
import { fair } from '../src/sim/wing.js';
import { addDeed, remembered } from '../src/sim/memory.js';
import { pickQuarry } from '../src/sim/ai.js';
import { RIVAL_BANK } from '../src/sim/radio.js';
import { createSim } from '../src/sim/world.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { duelSim } from './duelkit.js';
import { hullPoint } from '../src/sim/boss.js';
import { rivalPast } from '../src/sim/warpast.js';
import { messageFor } from '../src/ui/messages.js';
import { pilotMarks } from '../src/ui/hud.js';
import { flightOf } from './flightkit.js';
import { squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';

const of = (events, type) => events.filter((ev) => ev.type === type);
const said = (events, what) => of(events, 'callout').filter((ev) => ev.what === what);

/** `seconds` flown straight at half throttle, `each` told before each step; the events. */
function step(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each();
    sim.step(DT, controls(sim, { throttle: 0.5 }));
    events.push(...sim.drainEvents());
  }
  return events;
}

/**
 * A squadron sector with `wing` mates and no waves, and a flight of `size` arrived 700 ahead; `set(pilots)` writes what
 * they are before it comes. `asks` and `calls` settle what each draws (null: their own draw).
 */
function meet({ size = 1, wing = 0, seed = 1, set = () => {}, seconds = 4, asks = null, calls = null } = {}) {
  const sim = squadronSim({ wing, seed });
  sim.phaseTimer = Infinity;
  sim.invincible = true;
  step(sim, 2);
  const pilots = flightOf('compact', size, seed).map((p) => ({ ...p, habit: 'hunter', rival: true, traits: { ...p.traits, nerve: 0.6 } }));
  set(pilots);
  const f = sim.player.flight;
  const ships = sim.spawnFlight(pilots, f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), 700));
  for (const e of ships) e.nature = { asks: asks ?? e.nature.asks, calls: calls ?? e.nature.calls };
  const events = [...sim.drainEvents(), ...step(sim, seconds)];
  return { sim, pilots, ships, events };
}
/** One bolt of `damage` of `owner`'s into `ship`, and the step it lands in: the events. */
function shot(sim, ship, damage = 1, owner = 'player') {
  sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 3, 0)), vel: new Vector3(0, -420, 0), damage, owner, life: 1, radius: 0.6, source: owner === 'player' ? sim.player.id : -1 });
  return step(sim, DT);
}
/** `e` hurt past its nerve, by nobody: the step in which it breaks off. */
function breakOff(sim, e) {
  e.flying.fly = { ...e.flying.fly, breakAt: 0.9 };
  e.dmg.shield = 0;
  e.dmg.hull = e.dmg.hullMax * 0.4;
  return step(sim, DT * 2);
}

test('a rival breaking off asks for quarter; your wing leaves them; unhit for four seconds they jump, scoring nothing', () => {
  const { sim, ships: [e] } = meet({ wing: 3, asks: true, calls: false });
  const asked = breakOff(sim, e);
  assert.equal(of(asked, 'quarterAsked').length, 1);
  assert.equal(e.terms, 'quarter');
  assert.ok(!fair(e), 'your wing does not take them');
  assert.equal(pilotMarks(sim)[0].under, 'ASKS QUARTER');
  const kills = sim.kills, after = step(sim, 5, () => assert.ok(sim.wing.every((w) => w.mind.foe !== e)));
  assert.equal(of(after, 'quarterGiven').length, 1);
  assert.ok(!e.alive);
  assert.equal(sim.kills, kills);
  assert.ok(sim.pilotLog[e.pilot.id].let);
  assert.equal(said(after, 'spared').length, 1);
});

test('hit after what was in the air has landed, and they get no quarter: today\'s fight', () => {
  const { sim, ships: [e] } = meet({ wing: 3, asks: true, calls: false });
  breakOff(sim, e);
  const early = shot(sim, e, 1);
  assert.equal(of(early, 'quarterRefused').length, 0, 'what was in the air when they asked does not count');
  step(sim, TUNING_DEFAULTS.boltLife);
  const late = shot(sim, e, 1);
  assert.equal(of(late, 'quarterRefused').length, 1);
  assert.equal(e.terms, null);
  assert.ok(fair(e));
  step(sim, 5);
  assert.ok(e.alive && !sim.pilotLog[e.pilot.id].let);
});

test('one sworn to you or your nemesis never asks, nor one whose draw says no', () => {
  for (const set of [([p]) => Object.assign(p, { owes: 'you' }), ([p]) => Object.assign(p, { nemesis: { title: TITLES.closer, falls: 0 } })]) {
    const { sim, ships: [e] } = meet({ asks: true, calls: false, set });
    e.pilot.broke = false;
    assert.equal(of(breakOff(sim, e), 'quarterAsked').length, 0);
  }
  const { sim, ships: [e] } = meet({ asks: false, calls: false });
  assert.equal(of(breakOff(sim, e), 'quarterAsked').length, 0);
});

test('every rival would ask and one in two calls, drawn alike whatever the sector does', () => {
  const nature = [];
  for (let seed = 1; seed <= 60; seed++) {
    const { ships: [e] } = meet({ seed, seconds: 0 });
    nature.push(e.nature);
  }
  const share = (k) => nature.filter((n) => n[k]).length / nature.length;
  assert.equal(share('asks'), QUARTER.odds);
  assert.ok(share('calls') > 0.3 && share('calls') < 0.7, `calls ${share('calls')}`);
});

test('a lone rival with a history and a steady nerve calls you out; hit them and it is taken; your wing gives room', () => {
  const { sim, ships: [e], events } = meet({ wing: 3, calls: true, asks: true, seconds: CHALLENGE.after + 4 });
  assert.equal(of(events, 'calledOut').length, 1);
  assert.equal(e.terms, null, 'not taken yet');
  assert.equal(pilotMarks(sim)[0].under, 'ONE ON ONE?');
  const taken = shot(sim, e, 1);
  assert.equal(of(taken, 'challengeTaken').length, 1);
  assert.equal(e.terms, 'single');
  assert.equal(pilotMarks(sim)[0].under, 'ONE ON ONE');
  assert.ok(!fair(e));
  const after = step(sim, 6, () => { e.dmg.shield = 0; });
  assert.ok(sim.wing.every((w) => w.mind.foe !== e));
  assert.equal(e.ai.quarry, sim.player, 'they fight only you');
  assert.equal(of(after, 'quarterAsked').length, 0);
  e.flying.fly = { ...e.flying.fly, breakAt: 0.9 };
  e.dmg.hull = e.dmg.hullMax * 0.3;
  step(sim, 1);
  assert.equal(e.pilot.breakT, 0, 'and never break off');
});

test('no call from one who is not the only rival, is sworn to a squadmate, unsteady or unknown to you', () => {
  const none = (opts) => assert.equal(of(meet({ calls: true, seconds: CHALLENGE.after + 6, ...opts }).events, 'calledOut').length, 0, String(opts.set ?? opts.size));
  none({ size: 2 });
  const mated = meet({ wing: 3, calls: false });
  none({ wing: 3, set: ([p]) => Object.assign(p, { owes: mated.sim.wing.find((w) => w.mate).mate.id }) });
  none({ set: ([p]) => Object.assign(p, { traits: { ...p.traits, nerve: 0.4 } }) });
  none({ set: ([p]) => Object.assign(p, { rival: false }) });
});

test('downing them yourself wins fifty credits a sector; the call unanswered passes', () => {
  const { sim, ships: [e] } = meet({ calls: true, seconds: CHALLENGE.after + 4 });
  const bounty = sim.bounty, events = [];
  for (let i = 0; i < 40 && e.alive; i++) {
    e.dmg.shield = 0;
    events.push(...shot(sim, e, 1e6));
  }
  assert.equal(of(events, 'challengeWon')[0]?.credits, CHALLENGE.pay * sim.sector);
  assert.equal(sim.bounty - bounty, CHALLENGE.pay * sim.sector);
  assert.equal(of(events, 'pilotDown')[0].single, true);

  const passed = meet({ calls: true, seconds: CHALLENGE.after + 4 });
  const after = step(passed.sim, CHALLENGE.take + 1);
  assert.equal(of(after, 'challengePassed').length, 1);
  assert.equal(passed.ships[0].terms, null);
  shot(passed.sim, passed.ships[0], 1);
  assert.equal(passed.ships[0].terms, null, 'too late');
});

test('it is off if you down anyone else, or stay away; what your wing downs does not matter', () => {
  const taken = () => {
    const m = meet({ wing: 3, calls: true, seconds: CHALLENGE.after + 4 });
    shot(m.sim, m.ships[0], 1);
    return m;
  };
  const a = taken(), dart = a.sim.spawnEnemy('dart', a.sim.player.flight.position.clone().add(new Vector3(0, 300, 0)));
  const events = [];
  for (let i = 0; i < 40 && dart.alive; i++) {
    dart.dmg.shield = 0;
    events.push(...shot(a.sim, dart, 1e6));
  }
  assert.equal(of(events, 'challengeOff')[0]?.why, 'downed');
  assert.equal(a.ships[0].terms, null);
  assert.equal(said(events.concat(step(a.sim, 6)), 'broken').length, 1);

  const b = taken(), e = b.ships[0];
  const away = step(b.sim, CHALLENGE.awayFor + 1, () => e.flight.position.copy(b.sim.player.flight.position).add(new Vector3(0, CHALLENGE.away + 50, 0)));
  assert.equal(of(away, 'challengeOff')[0]?.why, 'away');

  const c = taken(), other = c.sim.spawnEnemy('dart', c.sim.player.flight.position.clone().add(new Vector3(0, 300, 0)));
  const wing = [];
  for (let i = 0; i < 40 && other.alive; i++) {
    other.dmg.shield = 0;
    wing.push(...shot(c.sim, other, 1e6, 'wing'));
  }
  assert.equal(of(wing, 'challengeOff').length, 0);
});

test('one who owes you holds fire on you for thirty seconds, or until you hit them; once', () => {
  const owing = ([p]) => Object.assign(p, { debt: true });
  const { sim, ships: [e], events } = meet({ set: owing, calls: false, seconds: 1 });
  assert.equal(of(events, 'rivalHolds').length, 1);
  assert.ok(sim.pilotLog[e.pilot.id].paid);
  step(sim, 10, () => assert.notEqual(e.mind.foe, sim.player));
  assert.equal(pilotMarks(sim)[0].under, 'HOLDING FIRE');
  step(sim, QUARTER.holds);
  assert.equal(e.mind.foe, sim.player, 'then they are working');

  const hit = meet({ set: owing, calls: false, seconds: 4 });
  shot(hit.sim, hit.ships[0], 1);
  step(hit.sim, 2);
  assert.equal(hit.ships[0].mind.foe, hit.sim.player);
});

test('one who owes you swears nothing at you', () => {
  const fell = { deeds: [{ what: 'fell', who: 'you' }] };
  assert.equal(owes(fell), 'you');
  assert.equal(owes({ ...fell, debt: true }), undefined);
});

test('at the bank a rival let go is out three runs, remembers it, owes you, and counts half a downing', () => {
  const war = newWar(4), p = war.campaign.rosters.hegemony[0];
  const run = { side: 'compact', sector: 5, seed: 9, war: { line: 0, squadron: [] } };
  const banked = bankWar(war, run, {}, { [p.id]: { downed: null, killedYou: false, kills: 0, let: { sector: 5 } } });
  const q = banked.war.campaign.rosters.hegemony.find((x) => x.id === p.id);
  assert.equal(q.out, QUARTER.out);
  assert.deepEqual([q.record.you.let, q.record.downed, q.debt], [1, 0, true]);
  assert.equal(q.deeds[0].what, 'let');
  assert.equal(dealings(q), 1);
  assert.ok(castOf(q).debt && castOf(q).rival);
  assert.equal(MOVES.rivalLet, MOVES.rivalDowned / 2);
  assert.deepEqual(banked.line.reasons.find((r) => r.key === 'rivalLet'), { key: 'rivalLet', count: 1, move: MOVES.rivalLet });
  assert.ok(banked.line.pilots.some((n) => n.id === q.id && n.what === 'spared' && n.out === QUARTER.out));
  assert.match(remembered(q, banked.war)[0], /^Let go by you .*sector 5/);
  assert.deepEqual(mergeWar(structuredClone(banked.war)).campaign.rosters.hegemony.find((x) => x.id === p.id), q);
  assert.ok(!rivalPast(banked.war, 'compact').ward.some((w) => w.id === q.id), 'not in the ward: nobody shot them');

  const met = bankWar(banked.war, run, {}, { [p.id]: { downed: null, killedYou: false, kills: 0, paid: true } });
  assert.ok(!('debt' in met.war.campaign.rosters.hegemony.find((x) => x.id === p.id)), 'paid once');
});

test('a rival you let go may be named for it', () => {
  const p = { record: { you: { kills: 0, downed: 1, wing: 0, let: 1 } }, deeds: [] };
  assert.ok(titlesFor(p, { was: null, front: 'Here' }).includes(TITLES.unfinished));
});

test('the log says each step of it', () => {
  const sim = { player: { id: 1 }, ship: { side: 'compact' } };
  const news = (ev) => messageFor(ev, sim).news.text;
  assert.equal(news({ type: 'quarterAsked', callsign: 'SLAG' }), 'SLAG ASKS FOR QUARTER · HOLD FIRE');
  assert.equal(news({ type: 'quarterGiven', callsign: 'SLAG' }), 'YOU LET SLAG GO');
  assert.equal(news({ type: 'quarterRefused', callsign: 'SLAG' }), 'NO QUARTER FOR SLAG');
  assert.equal(news({ type: 'calledOut', callsign: 'SLAG' }), 'SLAG CALLS YOU OUT · HIT THEM TO ACCEPT');
  assert.equal(news({ type: 'challengeTaken', callsign: 'SLAG' }), 'ONE ON ONE WITH SLAG');
  assert.equal(news({ type: 'challengePassed', callsign: 'SLAG' }), "SLAG'S CHALLENGE PASSED UP");
  assert.equal(news({ type: 'challengeOff', callsign: 'SLAG', why: 'away' }), 'ONE ON ONE IS OFF');
  assert.equal(news({ type: 'challengeWon', callsign: 'SLAG', credits: 300 }), 'ONE ON ONE WON · +300 CREDITS');
  assert.equal(news({ type: 'rivalHolds', callsign: 'SLAG' }), 'SLAG OWES YOU · HOLDING FIRE');
});

test('talk changes nothing: a parley silenced ends the same', () => {
  const fly = (silent) => {
    const m = meet({ wing: 3, asks: true, calls: false });
    if (silent) m.sim.radio.say = () => null;
    breakOff(m.sim, m.ships[0]);
    step(m.sim, 8);
    return [m.sim.player.flight.position.toArray(), m.sim.wing.map((w) => w.flight.position.toArray()), m.ships[0].alive];
  };
  assert.deepEqual(fly(false), fly(true));
});

test('your shots and missiles already on their way when they ask do not count, however long they take', () => {
  const { sim, ships: [e] } = meet({ asks: true, calls: false });
  const far = sim.player.flight.position.clone().add(new Vector3(0, 4000, 0));
  sim.projectiles.spawn({ pos: far, vel: new Vector3(0, 1, 0), damage: 1, owner: 'player', life: 3, radius: 0.6 });
  breakOff(sim, e);
  step(sim, 2);
  assert.equal(of(shot(sim, e, 1), 'quarterRefused').length, 0);
});

test('one killed by the shot that refuses them says nothing more but their last words, at once', () => {
  const { sim, ships: [e] } = meet({ asks: true, calls: false });
  breakOff(sim, e);
  step(sim, TUNING_DEFAULTS.boltLife + 0.5);
  e.dmg.shield = 0;
  const events = [...shot(sim, e, 1e6), ...step(sim, 3)];
  assert.ok(!e.alive);
  assert.equal(said(events, 'refused').length, 0);
  assert.equal(said(events, 'lastWords').length, 1);
});

test('die before their four seconds are up and nobody was let go', () => {
  const { sim, ships: [e] } = meet({ asks: true, calls: false });
  breakOff(sim, e);
  sim.player.alive = false;
  assert.equal(of(step(sim, 6), 'quarterGiven').length, 0);
  assert.ok(!sim.pilotLog[e.pilot.id].let);
});

test('your drone leaves one asking, calling or owing to your own hand', () => {
  const { sim, ships: [e] } = meet({ calls: true, seconds: CHALLENGE.after + 4 });
  assert.ok(yoursToAnswer(sim, e));
  shot(sim, e, 1);
  assert.ok(!yoursToAnswer(sim, e), 'taken: the fight is on');
});

test('one of a flight asks as one alone does, and their flight gives them no orders meanwhile', () => {
  const { sim, ships } = meet({ size: 3, asks: true, calls: false });
  const e = ships[1];
  assert.equal(of(breakOff(sim, e), 'quarterAsked').length, 1);
  step(sim, 1, () => assert.ok(!e.order));
});

/** `e` with `hull` of theirs and no shield, so that their flight's mind pulls them out: the step. */
function hurt(sim, e, hull = 0.2) {
  e.dmg.shield = 0;
  e.dmg.hull = e.dmg.hullMax * hull;
  return step(sim, DT * 2);
}

test('one their flight pulls out hurt asks too, and jumps as quarter if left be', () => {
  const { sim, ships } = meet({ size: 3, asks: true, calls: false, set: (ps) => ps.forEach((p) => { p.traits.nerve = 0.9; }) });
  const e = ships[1], asked = hurt(sim, e);
  assert.equal(of(asked, 'quarterAsked').length, 1);
  assert.equal(e.terms, 'quarter');
  const after = step(sim, 6);
  assert.equal(of(after, 'quarterGiven').length, 1);
  assert.ok(sim.pilotLog[e.pilot.id].let && !e.alive);
});

test('of a flight that breaks, only the hurt ask; refused, one does not ask again', () => {
  const { sim, ships: [leader, e] } = meet({ size: 2, asks: true, calls: false });
  leader.dmg.shield = 0;
  const events = [];
  for (let i = 0; i < 40 && leader.alive; i++) events.push(...shot(sim, leader, 1e6));
  events.push(...step(sim, 0.2));
  assert.equal(of(events, 'flightBreaks').length, 1);
  assert.ok(e.pilot.breakT > 0);
  assert.equal(of(events, 'quarterAsked').length, 0, 'unhurt, they just go');

  const m = meet({ asks: true, calls: false }), r = m.ships[0];
  breakOff(m.sim, r);
  step(m.sim, TUNING_DEFAULTS.boltLife);
  assert.equal(of(shot(m.sim, r, 1), 'quarterRefused').length, 1);
  r.pilot.shaken = true;
  assert.equal(of(step(m.sim, 0.2), 'quarterAsked').length, 0);
});

test('one with more than half their hull asks nothing as they pull out', () => {
  const { sim, ships: [e] } = meet({ asks: true, calls: false });
  e.dmg.hull = e.dmg.hullMax * (QUARTER.hurt + 0.05);
  e.pilot.shaken = true;
  assert.equal(of(step(sim, 0.2), 'quarterAsked').length, 0);
});

const sworn = ([p]) => Object.assign(p, { owes: 'you' });
/** A lone rival sworn to you who has called, and the one on one taken. */
function swornSingle(more = {}) {
  const m = meet({ set: sworn, calls: true, seconds: CHALLENGE.after + 4, ...more });
  assert.equal(of(m.events, 'calledOut').length, 1, 'one sworn to you may call');
  assert.equal(pilotMarks(m.sim)[0].under, 'SWORN · YOU · ONE ON ONE?');
  return m;
}
/** The roster's pilot `id` and war after banking `log` for one of theirs who last fell to you. */
function banked(log) {
  const war = newWar(4), p = war.campaign.rosters.hegemony[0];
  p.deeds = [{ what: 'fell', who: 'you', at: 0 }];
  const run = { side: 'compact', sector: 5, seed: 9, war: { line: 0, squadron: [] } };
  const out = bankWar(war, run, {}, { [p.id]: { downed: null, killedYou: false, kills: 0, ...log } }).war;
  return { war: out, p: out.campaign.rosters.hegemony.find((x) => x.id === p.id) };
}

test('a one on one with one sworn to you, won by either of you, settles the oath; let pass or called off, it stands', () => {
  const won = swornSingle();
  const e = won.ships[0];
  shot(won.sim, e, 1);
  for (let i = 0; i < 40 && e.alive; i++) {
    e.dmg.shield = 0;
    shot(won.sim, e, 1e6);
  }
  assert.equal(won.sim.pilotLog[e.pilot.id].square, true, 'you downed them');

  const lost = swornSingle(), r = lost.ships[0];
  shot(lost.sim, r, 1);
  lost.sim.invincible = false;
  lost.sim.player.dmg.shield = 0;
  lost.sim.player.dmg.hull = 1;
  lost.sim.projectiles.spawn({ pos: lost.sim.player.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'enemy', life: 0.2, radius: 0.6, source: r.id });
  step(lost.sim, 0.2);
  assert.ok(!lost.sim.player.alive);
  assert.equal(lost.sim.pilotLog[r.pilot.id].square, true, 'they downed you');

  const passed = swornSingle();
  step(passed.sim, CHALLENGE.take + 1);
  assert.ok(!passed.sim.pilotLog[passed.ships[0].pilot.id].square);
  assert.equal(passed.ships[0].pilot.sworn.to, 'you', 'still sworn');

  const off = swornSingle(), o = off.ships[0];
  shot(off.sim, o, 1);
  step(off.sim, CHALLENGE.awayFor + 1, () => o.flight.position.copy(off.sim.player.flight.position).add(new Vector3(0, CHALLENGE.away + 50, 0)));
  assert.ok(!off.sim.pilotLog[o.pilot.id].square);
});

test('a settled fall is nothing to swear over, is kept through a save, and a later fall is a new score', () => {
  const still = banked({});
  assert.equal(owes(still.p), 'you');
  const settled = banked({ square: true });
  assert.equal(owes(settled.p), undefined);
  assert.equal(owes(mergeWar(structuredClone(settled.war)).campaign.rosters.hegemony.find((x) => x.id === settled.p.id)), undefined);
  assert.equal(owes({ deeds: addDeed(settled.p.deeds, { what: 'fell', who: 'you', at: 3 }) }), 'you');
  const inOne = banked({ square: true, downed: { how: 'burned', by: 'you', who: 'you' } });
  assert.ok(inOne.p, 'this one lives to be met again');
  assert.equal(owes(inOne.p), undefined, 'the fall in the one on one is the settled one');
});

test('a sworn rival who calls you out sounds it', () => {
  const lines = new Set(RIVAL_BANK.callsOut.filter((l) => l.needs.includes('swornYou')).map((l) => l.text));
  assert.equal(lines.size, 3);
  let heard = false;
  for (let seed = 1; seed <= 12 && !heard; seed++) heard = swornSingle({ seed }).events.some((ev) => ev.type === 'callout' && lines.has(ev.text));
  assert.ok(heard);
});

test('your capital\'s turrets leave a rival on terms alone', () => {
  const run = { ...createRun(3, [], 'wayfarer', 'compact'), sector: 8, planet: false, twist: null, mix: { kind: 'squadron', role: 'defence', wing: 2, capital: 'meridian' } };
  const fired = (terms) => {
    const sim = createSim({ ...sectorOptions(run), ship: shipStats(startingProgress(3)) });
    sim.invincible = true;
    sim.phaseTimer = Infinity;
    const cap = sim.home.cap, t = sim.home.cover[0];
    const over = hullPoint(cap, t.pos, new Vector3()).addScaledVector(t.up.clone().applyQuaternion(cap.flight.quaternion), 220);
    const [e] = sim.spawnFlight(flightOf('compact', 1, 3), over);
    let shots = 0;
    step(sim, 6, () => {
      for (const w of sim.wing) w.stun = 1;
      for (const x of sim.enemies) if (x !== e) x.alive = false;
      e.terms = terms;
      e.stun = 1;
      e.flight.position.copy(over);
    }).forEach((ev) => { if (ev.type === 'shot' && ev.owner === 'cover') shots++; });
    return shots;
  };
  assert.ok(fired(null) > 0);
  assert.equal(fired('single'), 0);
});

test('your flares and a Bloom ally leave a rival on terms alone', () => {
  const struck = (terms, owner = 'player') => {
    const { sim, ships: [e] } = meet({ calls: false, asks: false });
    e.terms = terms;
    sim.flares.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(), life: 6, owner, from: sim.player, seek: 400, speed: 160, accel: 600, turnRate: 8, damage: 10 });
    const full = e.dmg.shield + e.dmg.hull;
    step(sim, 2, () => { e.stun = 1; });
    return e.dmg.shield + e.dmg.hull < full;
  };
  assert.ok(struck(null) && struck(null, 'wing'));
  assert.ok(!struck('quarter'), 'yours leave one asking');
  assert.ok(!struck('quarter', 'wing') && !struck('single', 'wing'), "your wing's leave either");
  assert.ok(struck('single'), 'one on one, yours are your own');

  const { sim, ships: [e] } = meet({ calls: false, asks: false });
  const ally = sim.spawnEnemy('dart', e.flight.position.clone().add(new Vector3(0, 100, 0)));
  Object.assign(ally, { friendly: true, side: sim.ship.side, fenced: false });
  assert.equal(pickQuarry(ally, sim, sim.player), e);
  e.terms = 'single';
  assert.notEqual(pickQuarry(ally, sim, sim.player), e);
});

test('no squadmate calls for help against a rival on terms', () => {
  const called = (terms) => {
    const { sim, ships: [e] } = meet({ wing: 3, calls: false, asks: false });
    const w = sim.wing.find((m) => m.mate);
    w.flying.traits = { ...w.flying.traits, nerve: 1 };
    const events = [];
    for (let i = 0; i < 2; i++) {
      e.terms = terms;
      w.dmg.shield = 0;
      w.dmg.hull = w.dmg.hullMax - 5;
      e.flight.position.copy(w.flight.position).add(new Vector3(0, 150, 0));
      sim.projectiles.spawn({ pos: w.flight.position.clone().add(new Vector3(0, w.radius + 3, 0)), vel: new Vector3(0, -420, 0).add(w.flight.velocity), damage: 1, owner: 'enemy', life: 0.2, radius: 0.6, source: e.id });
      events.push(...step(sim, 3 * DT, () => { e.stun = 1; w.dmg.shield = 0; }));
    }
    return of(events, 'helpCall').length;
  };
  assert.equal(called(null), 1);
  assert.equal(called('single'), 0);
});

test('in a squadron duel nobody asks, calls or holds fire', () => {
  const sim = duelSim({ seed: 2 });
  sim.invincible = true;
  const until = (phase) => { for (let i = 0; i < 60 && sim.phase !== phase; i++) step(sim, 1); assert.equal(sim.phase, phase); };
  until('wave');
  sim.skipWave();
  until('formup');
  sim.skipWave();
  until('duel');
  const events = step(sim, 2);
  const theirs = sim.enemies.filter((e) => e.role === 'rival');
  assert.ok(theirs.length > 0);
  for (const e of theirs) e.nature = { asks: true, calls: true };
  for (const e of theirs.slice(1)) e.alive = false;
  const e = theirs[0];
  Object.assign(e.pilot, { debt: true, shaken: true });
  e.dmg.hull = e.dmg.hullMax * 0.2;
  events.push(...step(sim, CHALLENGE.after + 3));
  for (const type of ['quarterAsked', 'calledOut', 'rivalHolds']) assert.equal(of(events, type).length, 0, type);
});
