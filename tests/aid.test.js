// A squadmate's call for help, what your answer or none does to their trust, the one who comes for you and the warning
// of the one on your tail (docs/superpowers/specs/2026-12-21-radio-voices-design.md §4.4 and §4.5), as they are flown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { HELP, TRUST, WARN, mergeTrust, rescuer, trustAfter, trustOf } from '../src/sim/story.js';
import { GUARD_TIME } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';
import { CALLING, GUARDING, aceName, helpFoe, pilotMarks, rosterRows, wingLabel } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';
import { flightOf, flightSim } from './flightkit.js';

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
/** Where `ahead` of your nose and `up` over it is. */
function at(sim, ahead, up = 0) {
  const f = sim.player.flight;
  return f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), ahead).add(new Vector3(0, up, 0));
}
/** Every pilot's nerve, set so nobody breaks off. */
const steady = (sim) => { for (const w of sim.wing) if (w.flying) w.flying.traits = { ...w.flying.traits, nerve: 1 }; };

/**
 * A squadron sector with no waves, `wing` mates in it, the first of them `w` with `shield`; `foe`, a dart held still
 * `off` over them, its guns and yours quiet. `hold` keeps them so for a step.
 */
function trouble({ wing = 3, off = 150, shield = 0, seed = 1, trust = 0, role = 'dart' } = {}) {
  const sim = squadronSim({ wing, seed, gunRank: 4 }); // no Ricochet gun among the mates: theirs would kill the held dart mid-call
  sim.phaseTimer = Infinity;
  sim.invincible = true;
  step(sim, 3);
  steady(sim);
  const [w] = sim.wing.filter((m) => m.mate);
  w.mate.trust = trust;
  const foe = sim.spawnEnemy(role, w.flight.position.clone().add(new Vector3(0, off, 0)));
  const hold = () => {
    if (!foe.alive || !w.alive) return;
    foe.flight.position.copy(w.flight.position).add(new Vector3(0, off, 0));
    foe.stun = 1;
    w.dmg.shield = shield; // none comes back between the shots
  };
  w.dmg.shield = shield;
  w.dmg.hull -= 5;
  return { sim, w, foe, hold };
}
/** One shot of `damage` at `ship`, from `source` (yours, or an enemy's), and the step it lands in: the events. */
function shot(sim, ship, { source = sim.player.id, owner = 'player', damage = 1, each } = {}) {
  sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 3, 0)), vel: new Vector3(0, -420, 0).add(ship.flight.velocity), damage, owner, life: 0.2, radius: 0.6, source });
  return step(sim, 3 * DT, each);
}
/** The mate hit by `foe`, and again. */
const call = ({ sim, w, foe, hold }) => [1, 2].flatMap(() => shot(sim, w, { source: foe.id, owner: 'enemy', each: hold }));

test('the numbers: trust stays from none to the most, a saved one is repaired, and who trusts you most comes, the nearest of equals', () => {
  assert.deepEqual([trustAfter(0, -1), trustAfter(0, 1), trustAfter(TRUST.most, 1), trustAfter(2, -1)], [0, 1, TRUST.most, 1]);
  assert.equal(trustOf({}), 0);
  assert.deepEqual([undefined, null, 'x', -1, 0, 1.5, NaN, 2, 99].map(mergeTrust), [undefined, undefined, undefined, undefined, undefined, undefined, undefined, 2, TRUST.most]);
  const [near, far, most, low] = [{ trust: 2, off: 10 }, { trust: 2, off: 90 }, { trust: 3, off: 900 }, { trust: 1, off: 1 }];
  assert.equal(rescuer([far, low, near]), near);
  assert.equal(rescuer([near, most, low]), most);
  assert.equal(rescuer([low]), undefined);
});

test('a squadmate whose shield is gone, hit in the hull and hit again by somebody near, calls for help, their attacker is marked, and says so', () => {
  const set = trouble(), { sim, w, foe } = set;
  const events = [...call(set), ...step(sim, 6, set.hold)];
  assert.deepEqual(of(events, 'helpCall').map(({ id, callsign, foe: on }) => [id, callsign, on]), [[w.id, w.callsign, foe.id]]);
  assert.equal(sim.aid.call.w, w);
  assert.equal(sim.aid.call.foe, foe);
  assert.equal(said(events, 'help').length, 1);
  assert.equal(said(events, 'help')[0].id, w.mate.id);
  assert.equal(said(events, 'hurt').length, 0, 'the call is said in place of being hurt');
});

test('no call with a shield up, at the first hit, from an attacker far off, from one breaking off, nor of nobody', () => {
  const once = trouble();
  assert.equal(of(shot(once.sim, once.w, { source: once.foe.id, owner: 'enemy', each: once.hold }), 'helpCall').length, 0, 'one hit');
  step(once.sim, HELP.fresh + 0.5, once.hold);
  once.w.dmg.shield = 0;
  assert.equal(of(shot(once.sim, once.w, { source: once.foe.id, owner: 'enemy', each: once.hold }), 'helpCall').length, 0, 'one more, long after');
  for (const [name, set] of [['shielded', trouble({ shield: 30 })], ['far', trouble({ off: HELP.near + 80 })]]) {
    const events = [...call(set), ...step(set.sim, 1, set.hold)];
    assert.equal(of(events, 'helpCall').length, 0, name);
    assert.equal(set.sim.aid.call, null, name);
  }
  const broke = trouble();
  broke.w.pilot.breakT = 3;
  assert.equal(of(call(broke), 'helpCall').length, 0, 'breaking off');
  const two = trouble(), second = two.sim.spawnEnemy('dart', two.w.flight.position.clone().add(new Vector3(0, 200, 0)));
  second.stun = 1;
  for (const by of [two.foe, second]) assert.equal(of(shot(two.sim, two.w, { source: by.id, owner: 'enemy', each: () => { two.hold(); second.stun = 1; } }), 'helpCall').length, 0, 'one hit from each of two');
  const rock = trouble();
  rock.sim.projectiles.spawn({ pos: rock.w.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -420, 0), damage: 1, owner: 'enemy', life: 0.2, radius: 0.6, source: -1 });
  assert.equal(of(step(rock.sim, 0.1, rock.hold), 'helpCall').length, 0, 'nobody shot them');
});

test('one call at a time, and one a mate a sector', () => {
  const set = trouble({ wing: 3 }), { sim, foe } = set, other = sim.wing.filter((m) => m.mate)[1];
  other.dmg.shield = 0;
  call(set);
  assert.equal(sim.aid.call.w, set.w);
  foe.flight.position.copy(other.flight.position).add(new Vector3(0, 100, 0));
  const bare = () => { other.dmg.shield = 0; foe.stun = 1; };
  assert.equal(of(call({ ...set, w: other, hold: bare }), 'helpCall').length, 0, 'one is open');
  step(sim, HELP.time, set.hold);
  assert.equal(sim.aid.call, null);
  assert.equal(of(call(set), 'helpCall').length, 0, 'they have called here');
  foe.flight.position.copy(other.flight.position).add(new Vector3(0, 100, 0));
  assert.equal(of(call({ ...set, w: other, hold: bare }), 'helpCall').length, 1, 'the other has not');
});

test('your hit on their attacker answers it: their trust a step up, their thanks, and one more only in another sector', () => {
  for (const [from, to] of [[0, 1], [2, 3], [3, 3]]) {
    const set = trouble({ trust: from }), { sim, w, foe } = set;
    call(set);
    const events = [...shot(sim, foe, { each: set.hold }), ...step(sim, 6, set.hold)];
    assert.deepEqual(of(events, 'helped').map(({ id, trust }) => [id, trust]), [[w.id, to]], `from ${from}`);
    assert.equal(sim.pilotLog[w.mate.id].trust, from === to ? undefined : to);
    assert.equal(sim.aid.call, null);
    assert.equal(said(events, 'answered').length, 1);
    assert.equal(of(shot(sim, foe, { each: set.hold }), 'helped').length, 0, 'answered once');
  }
});

test('shooting it down is an answer too, thanked once; somebody else hitting it is none', () => {
  const set = trouble(), { sim, w, foe } = set;
  call(set);
  const other = sim.wing.filter((m) => m.mate)[1];
  assert.equal(of(shot(sim, foe, { source: other.id, owner: 'wing', each: set.hold }), 'helped').length, 0);
  assert.ok(sim.aid.call);
  step(sim, 10.5, set.hold); // the air clear again, and theirs
  shot(sim, w, { source: foe.id, owner: 'enemy', each: set.hold });
  const events = [...shot(sim, foe, { damage: 1e6, each: set.hold }), ...step(sim, 8)];
  assert.ok(!foe.alive);
  assert.equal(of(events, 'helped').length, 1);
  assert.equal(said(events, 'saved').length, 0, 'their thanks are said once');
  assert.equal(said(events, 'answered').length, 1);
  assert.equal(sim.pilotLog[w.mate.id].trust, 1);
});

test('nobody came and they were shot down: a step of trust less; too soon to have come, or with nobody shooting, none', () => {
  const lost = (wait, { source, from = 2 } = {}) => {
    const set = trouble({ trust: from }), { sim, w, foe } = set;
    call(set);
    step(sim, wait, set.hold);
    w.dmg.shield = 0;
    const events = shot(sim, w, { source: source ?? foe.id, owner: 'enemy', damage: 1e6, each: set.hold });
    assert.ok(!w.alive);
    return { trust: sim.pilotLog[w.mate.id].trust, down: of(events, 'wingDown')[0], aid: sim.aid.call };
  };
  const late = lost(HELP.grace + 1);
  assert.deepEqual([late.trust, late.down.unanswered, late.aid], [1, true, null]);
  assert.equal(lost(HELP.grace + 1, { from: 0 }).trust, undefined, 'none to lose');
  const soon = lost(HELP.grace - 2);
  assert.deepEqual([soon.trust, 'unanswered' in soon.down], [undefined, false]);
});

test('nobody came but they lived: no trust lost, and once nobody is on them they say they got clear alone', () => {
  const set = trouble({ trust: 2 }), { sim, w } = set;
  call(set);
  const events = step(sim, HELP.time + 5, set.hold);
  assert.equal(sim.aid.call, null);
  assert.equal(sim.pilotLog[w.mate.id].trust, undefined);
  assert.equal(said(events, 'alone').length, 1);
  const still = trouble();
  call(still);
  const under = [];
  for (let i = 0; i < HELP.time + 5; i++) under.push(...shot(still.sim, still.w, { source: still.foe.id, owner: 'enemy', damage: 0.01, each: still.hold }), ...step(still.sim, 1 - 3 * DT, still.hold));
  assert.equal(still.sim.aid.call, null);
  assert.equal(said(under, 'alone').length, 0, 'not clear yet');
});

test('a call ends with nothing made of it as the attacker is gone, the mate leaves or you do', () => {
  for (const [name, end] of [
    ['shot down by another', ({ sim, foe }) => shot(sim, foe, { source: sim.wing[1].id, owner: 'wing', damage: 1e6 })],
    ['the mate leaving', ({ w }) => { w.leaving = true; }],
    ['you down', ({ sim }) => { sim.player.alive = false; }],
  ]) {
    const set = trouble({ trust: 2 });
    call(set);
    assert.ok(set.sim.aid.call, name);
    end(set);
    set.sim.step(DT, controls(set.sim));
    assert.equal(set.sim.aid.call, null, name);
    assert.equal(set.sim.pilotLog[set.w.mate.id].trust, undefined, name);
  }
});

/** Your hull taken under a third by a hit of `foe`'s, with the mates' `trust` as given. */
function lastHull(trust, { seed = 1 } = {}) {
  const sim = squadronSim({ wing: trust.length, seed });
  sim.phaseTimer = Infinity;
  step(sim, 3);
  steady(sim);
  const mates = sim.wing.filter((m) => m.mate);
  mates.forEach((w, i) => { w.mate.trust = trust[i]; });
  const foe = sim.spawnEnemy('dart', at(sim, 300));
  foe.stun = 1;
  const d = sim.player.dmg;
  const thin = () => {
    d.shield = 0;
    d.hull = d.hullMax / 3 + 0.5;
    foe.stun = 1;
    return shot(sim, sim.player, { source: foe.id, owner: 'enemy', damage: 2, each: () => { foe.stun = 1; } });
  };
  return { sim, mates, foe, thin };
}

test('with your hull going, the one who trusts you most drops what they are on and comes, once a sector', () => {
  const { sim, mates, foe, thin } = lastHull([1, 2, 3]);
  const events = [...thin()], w = mates[2];
  assert.deepEqual(of(events, 'rescue').map((ev) => ev.id), [w.id]);
  assert.equal(sim.aid.guard.w, w);
  assert.equal(said(events, 'lastHull').length, 0, 'their word stands in for the wing’s');
  let guarded = 0, n = 0;
  events.push(...step(sim, 3, () => {
    foe.dmg.hull = foe.dmg.hullMax; // and holding out
    foe.stun = 1;
    sim.hurtYou.at = sim.time; // still shooting at you
    sim.hurtYou.by = foe.id;
    n++;
    if (w.mind.foe === foe && w.mind.doing === 'guard') guarded++;
  }));
  assert.ok(guarded > 0.8 * n, `${guarded} of ${n}`);
  assert.equal(said(events, 'rescue').length, 1);
  step(sim, TRUST.guard);
  assert.equal(sim.aid.guard, null);
  assert.equal(of(thin(), 'rescue').length, 0, 'once a sector');
});

test('nobody comes who trusts you less, nor one breaking off or on their way out; the next in trust does', () => {
  const low = lastHull([1, 1, 0]);
  assert.equal(of(low.thin(), 'rescue').length, 0);
  assert.equal(low.sim.aid.guard, null);
  assert.ok(!low.sim.player.perkUses.rescue, 'and it is not used up');
  const { mates, thin } = lastHull([2, 3, 3]);
  mates[1].pilot.breakT = 5;
  mates[2].leaving = true;
  assert.deepEqual(of(thin(), 'rescue').map((ev) => ev.id), [mates[0].id]);
});

/** A squadron sector with a dart `off` behind you, coming on, its guns quiet: `hold` flies it so. */
function tail({ off = WARN.near - 5, mates = 2, seed = 1, reflexes = 0.5, behind = -1, up = 0, near = 100, closing = 30 } = {}) {
  const sim = squadronSim({ wing: Math.max(1, mates), mates, seed });
  sim.phaseTimer = Infinity;
  sim.invincible = true;
  step(sim, 10); // past the arrival's word
  for (const w of sim.wing) if (w.flying) w.flying.traits = { ...w.flying.traits, reflexes };
  const foe = sim.spawnEnemy('dart', at(sim, behind * off, up)), here = sim.player.flight.position.clone();
  const hold = () => {
    if (!foe.alive) return;
    sim.player.flight.position.copy(here); // or a minute of this is out of the arena
    foe.stun = 1;
    foe.flight.position.copy(at(sim, behind * off, up));
    foe.flight.velocity.copy(sim.player.flight.velocity).addScaledVector(sim.player.flight.position.clone().sub(foe.flight.position).normalize(), closing);
    for (const w of sim.wing) if (w.alive) w.flight.position.copy(at(sim, 20, near));
  };
  return { sim, foe, hold };
}

test('a mate near you warns you of the one coming up on your tail, after their reflexes, and not again for a while', () => {
  for (const reflexes of [0, 0.5, 1]) {
    const { sim, foe, hold } = tail({ reflexes });
    let first = null;
    const start = sim.time;
    const events = step(sim, 8, () => { hold(); first ??= sim.aid.warned ? sim.time - start : null; });
    assert.deepEqual(of(events, 'tailWarned').map((ev) => ev.id), [foe.id], String(reflexes));
    const due = WARN.react * (1 - reflexes);
    assert.ok(first >= due - DT && first <= due + 2 * WARN.look + 3 * DT, `${reflexes}: ${first}`);
    assert.equal(said(events, 'warn').length, 1);
    assert.equal(sim.aid.warned, null, 'its mark is down after a while');
    const more = step(sim, WARN.every, hold);
    assert.equal(of(more, 'tailWarned').length, 1);
  }
});

test('no warning of one that is not a threat: ahead, abeam, far, drawing off, after another, just shot you; nor with no mate near', () => {
  const cases = {
    ahead: tail({ behind: 1 }), abeam: tail({ behind: 0, up: WARN.near - 5 }), far: tail({ off: WARN.near + 60 }), 'drawing off': tail({ closing: -40 }), 'there already': tail({ off: 300 }),
    'no mate near': tail({ near: WARN.mate + 200 }), 'no named mate': tail({ mates: 0 }),
  };
  for (const [name, { sim, hold }] of Object.entries(cases)) assert.equal(of(step(sim, 4, hold), 'tailWarned').length, 0, name);
  const shooting = tail();
  assert.equal(of(step(shooting.sim, 4, () => {
    shooting.hold();
    Object.assign(shooting.sim.hurtYou, { by: shooting.foe.id, at: shooting.sim.time - GUARD_TIME / 2 });
  }), 'tailWarned').length, 0, 'you know of it');
  const gone = tail({ reflexes: 0 });
  step(gone.sim, 1, gone.hold);
  gone.foe.alive = false;
  assert.equal(of(step(gone.sim, 3), 'tailWarned').length, 0, 'gone by the time it would be said');
});

test('no warning of one flying at something else than you: its post, its bay, its gate; nor once it has turned away', () => {
  const cases = {
    'a fleet ship with nobody to fight': (foe) => { foe.task = { home: { side: foe.side } }; foe.post = { position: new Vector3(), velocity: new Vector3() }; foe.ai.quarry = null; },
    'one making for its bay': (foe) => { foe.dock = { phase: 'approach', point: new Vector3() }; },
    'the courier': (foe) => { foe.bound = new Vector3(); },
  };
  for (const [name, set] of Object.entries(cases)) {
    const { sim, foe, hold } = tail({ reflexes: 0 });
    // Its flight is held by the test; what it is set to is put back each step, and off again for the sim's own step of it.
    const was = { task: foe.task, post: foe.post, dock: foe.dock, bound: foe.bound };
    const events = [];
    for (let i = 0; i < 4 / DT; i++) {
      hold();
      set(foe);
      foe.ai.think = 9;
      sim.step(DT, controls(sim, { throttle: 0.5 }));
      events.push(...sim.drainEvents());
    }
    Object.assign(foe, was);
    assert.equal(of(events, 'tailWarned').length, 0, name);
  }
  const turned = tail({ reflexes: 0 });
  step(turned.sim, 0.5, turned.hold);
  const away = () => {
    turned.hold();
    turned.foe.flight.velocity.copy(turned.sim.player.flight.velocity).addScaledVector(turned.sim.player.flight.position.clone().sub(turned.foe.flight.position).normalize(), -40);
  };
  assert.equal(of(step(turned.sim, 4, away), 'tailWarned').length, 0, 'drawing off by the time it would be said');
});

test('the words of a call are said only while that ship is on them, and the news says it at once if the radio cannot', () => {
  const set = trouble(), { sim, w, foe } = set, other = sim.spawnEnemy('dart', w.flight.position.clone().add(new Vector3(0, 200, 0))), say = sim.radio.say;
  sim.radio.say = () => null;
  const [asked] = of(call(set), 'helpCall');
  assert.equal(messageFor(asked, {}).news.text, `${w.callsign} NEEDS HELP`);
  sim.radio.say = say;
  const wrong = () => {
    foe.flight.position.copy(w.flight.position).add(new Vector3(0, 1500, 0));
    foe.stun = other.stun = 1;
    w.dmg.shield = 0;
  };
  const events = [];
  for (let i = 0; i < 4; i++) events.push(...shot(sim, w, { source: other.id, owner: 'enemy', each: wrong }), ...step(sim, 1, wrong));
  assert.equal(sim.aid.call.foe, foe);
  assert.equal(said(events, 'help').length, 0);
  const heard = trouble();
  assert.equal(messageFor(of(call(heard), 'helpCall')[0], {}), null, 'said, so the log has it');
});

test('acid already burning on it is no answer; hitting it again is', () => {
  const set = trouble(), { sim, foe } = set;
  foe.burn = { dps: 1, kind: 'acid', left: 5, puff: 1 };
  const events = [...call(set), ...step(sim, 1, set.hold)];
  assert.equal(of(events, 'helpCall').length, 1);
  assert.ok(foe.burn, 'the set-up');
  assert.equal(of(events, 'helped').length, 0);
  assert.equal(of(shot(sim, foe, { each: set.hold }), 'helped').length, 1);
});

test('trust earned counts at once: answered twice over, they come for you in the same sector', () => {
  const set = trouble({ wing: 1, trust: TRUST.comes - 1 }), { sim, w, foe } = set, d = sim.player.dmg;
  call(set);
  shot(sim, foe, { each: set.hold });
  sim.invincible = false;
  [d.shield, d.hull] = [0, d.hullMax / 3 + 0.5];
  assert.deepEqual(of(shot(sim, sim.player, { source: foe.id, owner: 'enemy', damage: 2, each: set.hold }), 'rescue').map((ev) => ev.id), [w.id]);
});

test('a named rival on your tail is warned of only while it is you they are after', () => {
  for (const after of ['you', 'mate']) {
    const { sim, foe: dart, hold } = tail();
    dart.alive = false;
    const [e] = sim.spawnFlight(flightOf('compact', 1, 1), at(sim, -300));
    step(sim, 2);
    const events = step(sim, 4, () => {
      hold();
      e.flight.position.copy(at(sim, 5 - WARN.near));
      e.flight.velocity.copy(sim.player.flight.velocity).addScaledVector(forwardOf(sim.player.flight.quaternion, new Vector3()), 30);
      e.mind.foe = after === 'you' ? sim.player : sim.wing[0];
      e.mind.think = 9;
      e.ai.quarry = e.mind.foe;
      sim.hurtYou.at = -Infinity;
    });
    assert.equal(of(events, 'tailWarned').length > 0, after === 'you', after);
  }
});

/** A step's picture of the fight: everyone's place, hull and shield, and the shots in flight. */
const picture = (sim) => [sim.time, sim.score, ...[sim.player, ...sim.wing, ...sim.enemies].flatMap((s) => [s.id, s.flight.position.x, s.flight.position.y, s.flight.position.z, s.dmg.hull, s.dmg.shield])].join(' ');

test('it is the same with the radio silent, the rescue too', () => {
  const flown = (silent, seed) => {
    const { sim } = flightSim({ wing: 3, size: 3, seed, side: 'compact' }), d = sim.player.dmg;
    if (silent) sim.radio.say = () => null;
    for (const w of sim.wing) if (w.mate) w.mate.trust = 3;
    const seen = [], marks = {};
    d.floor = 0.1;
    for (let i = 0; i < 60 / DT; i++) {
      if (i > 10 / DT && !sim.player.perkUses.rescue) [d.shield, d.hull] = [0, d.hullMax / 3 + 0.1];
      sim.step(DT, controls(sim, { throttle: 0.5, fire: i % 90 < 45 }));
      for (const ev of sim.drainEvents()) if (['helpCall', 'rescue', 'tailWarned'].includes(ev.type)) marks[ev.type] = (marks[ev.type] ?? 0) + 1;
      if (i % 30 === 0) seen.push(picture(sim));
    }
    return { seen, marks };
  };
  const met = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const loud = flown(false, seed), quiet = flown(true, seed);
    for (const k of Object.keys(loud.marks)) met.add(k);
    assert.deepEqual(loud.marks, quiet.marks);
    assert.deepEqual(loud.seen, quiet.seen);
  }
  assert.deepEqual([...met].sort(), ['helpCall', 'rescue', 'tailWarned'], 'something of each to compare');
});

test('the marks: ON KITE over whoever is on the mate who called, rival, ace or plain; GUARDING beside the one who came', () => {
  const kite = { callsign: 'KITE' }, dart = { id: 7, alive: true, role: 'dart' }, vise = { id: 8, alive: true, pilot: { callsign: 'VISE' }, order: { on: 'WREN' } };
  const on = (foe, guard = null) => ({ enemies: [dart, vise], wing: [], freighters: [], pods: [], aid: { call: foe && { w: kite, foe }, guard, warned: null } });
  assert.equal(helpFoe(on(null)), null);
  assert.deepEqual([helpFoe(on(dart)).ship, helpFoe(on(dart)).label], [dart, 'ON KITE']);
  assert.equal(helpFoe(on(vise)), null, 'a named pilot’s own marker says it');
  assert.deepEqual([on(dart), on(vise)].map((sim) => pilotMarks(sim)[0].label), ['VISE · ON WREN', 'VISE · ON KITE']);
  const ace = { alive: true, ace: 'VEX' };
  assert.equal(helpFoe({ ...on(ace) }), null);
  assert.deepEqual([aceName(ace, on(ace)), aceName(ace, on(dart))], ['ACE VEX · ON KITE', 'ACE VEX']);
  assert.equal(wingLabel(kite, 10, true).callsign, 'KITE · GUARDING YOU');
});

test('the roster says who is guarding you and who is calling', () => {
  const set = trouble(), { sim, w } = set, other = sim.wing.filter((m) => m.mate)[1];
  call(set);
  sim.aid.guard = { w: other, until: sim.time + 5 };
  const says = Object.fromEntries(rosterRows(sim).map((r) => [r.id, r.left]));
  assert.deepEqual([says[w.id], says[other.id]], [CALLING, GUARDING]);
});

test('the one you are warned of is marked on the radar while the warning lasts, and nothing else is', () => {
  const { sim, foe, hold } = tail({ reflexes: 1 });
  step(sim, 1, hold);
  assert.equal(sim.aid.warned.ship, foe);
  const out = createBlips(), marked = () => out.slice(0, radarBlips(sim, sim.player.flight, [], out)).filter((b) => b.warned).length;
  assert.equal(marked(), 1);
  sim.aid.warned = null;
  assert.equal(marked(), 0);
});

test('the news: an answered call by name with their trust, and a mate shot down for want of one', () => {
  assert.equal(messageFor({ type: 'helped', id: 1, callsign: 'KITE', trust: 2 }, {}).news.text, 'YOU CAME FOR KITE · TRUST 2 OF 3');
  const down = (more) => messageFor({ type: 'wingDown', id: 1, callsign: 'KITE', name: 'Ada Vale', how: 'burned', ...more }, {}).news.text;
  assert.equal(down({}), 'KITE DOWN · ADA VALE · BURNING');
  assert.equal(down({ unanswered: true }), 'KITE DOWN · ADA VALE · BURNING · NOBODY CAME');
  for (const type of ['rescue', 'tailWarned']) assert.equal(messageFor({ type, id: 1, callsign: 'KITE' }, {}), null, `${type} is said on the radio and marked`);
});
