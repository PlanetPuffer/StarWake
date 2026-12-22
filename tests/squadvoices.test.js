// Squad voices in the sim (docs/superpowers/specs/2026-12-07-squad-voices-design.md, and 2026-12-21-radio-voices-design.md
// §2): the world tells the radio what happens to your named mates and to you, and emits their lines as `callout` events.
// Anonymous wingmen say nothing, and the radio changes nothing of the fight. What is said, and how often, is the radio's
// (radio.test.js): here a radio that answers everything (`asked`) shows what the world asks for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { EVENT_TYPES, createSim } from '../src/sim/world.js';
import { createRng } from '../src/core/rng.js';
import { castFor, newWar, toggleMate } from '../src/sim/campaign.js';
import { squadronFor } from '../src/sim/squadron.js';
import { PILOT_BREAK } from '../src/sim/ai.js';
import { WAKE_PUFF } from '../src/sim/cloud.js';
import { rankPerks } from '../src/sim/ranks.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { BANK, STREAK_TIME, createRadio, nameOf } from '../src/sim/radio.js';
import { FACTS } from '../src/sim/voices/facts.js';
import { bankHeard } from '../src/sim/voices/heard.js';
import { DT, controls, landed, run } from './simkit.js';

const HEGEMONY_SPACE = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
const attack = (wing) => Object.freeze({ territory: HEGEMONY_SPACE, mix: Object.freeze({ kind: 'squadron', role: 'attack', wing }) });
const callouts = (events) => events.filter((e) => e.type === 'callout');

/** The first `n` Compact pilots of campaign seed 8 as mates, with `habit` and `traits` over their own where given. */
function matesOf(n, { habit, traits } = {}) {
  let c = newWar(8).campaign;
  c = { ...c, squadron: { ...c.squadron, compact: [] } };
  for (const p of c.rosters.compact.slice(0, n)) c = toggleMate(c, 'compact', p.id, 4);
  return squadronFor(c, 'compact', rankPerks(9)).map((m) => ({ ...m, habit: habit ?? m.habit, traits: { ...m.traits, ...traits } }));
}

/** A Compact squadron attack of `places` flown with `mates` (or the sector `held`), invincible, the wing landed. */
function sector(places, mates, seed = 7, held = attack(places), heard = '') {
  const run0 = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0, [], mates, heard), sector: 5, planet: false, twist: null, ...held };
  const sim = createSim({ ...sectorOptions(run0), ship: shipStats({ ...startingProgress(seed), side: 'compact' }) });
  sim.invincible = true;
  landed(sim.wing);
  return sim;
}
/**
 * `sim` with a radio that lets everything through, said by the first it may be: every ask since, `{ what, from (their
 * ids), who, foe, n, true (the facts that hold of the first) }`.
 */
function asked(sim) {
  const asks = [], real = createRadio(createRng(99).fork('radio'));
  sim.radio = {
    say({ what, from, who = null, foe = null, n = null, is }) {
      const facts = Object.keys(FACTS).filter((f) => { try { return is(f, from[0]); } catch { return false; } }); // one that is of another call has nothing to ask of
      asks.push({ what, from: from.map((w) => w.pilot.id), who, foe, n, true: facts });
      return { what, id: from[0].pilot.id, name: nameOf(from[0].pilot.callsign), text: what };
    },
    third: real.third,
    carried: real.carried,
  };
  return asks;
}
const whats = (asks) => asks.map((a) => a.what);
/** A stunned strafer `dist` from `from` along `dir`, landed. */
function foeAt(sim, from, dir, dist) {
  const e = landed(sim.spawnEnemy('strafer', from.clone().addScaledVector(dir, dist)));
  e.stun = 100;
  return e;
}
/** A bolt of `damage` from `owner` (fired by `source`) that lands on `ship` in a step. */
function shoot(sim, ship, damage, owner, source = -1) {
  ship.dmg.shield = 0;
  sim.projectiles.spawn({ pos: ship.flight.position.clone().setY(ship.flight.position.y + ship.radius + 3), vel: new Vector3(0, -420, 0), damage, owner, life: 1, radius: 0.6, source });
}
const step = (sim, seconds = 0.2) => run(sim, seconds, () => controls(sim));

test('a wing arrives with one call, by any of them, and not every time; an anonymous wingman says nothing', () => {
  const mates = matesOf(3), names = new Set();
  let said = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const lines = callouts(sector(4, mates, seed).drainEvents());
    assert.ok(lines.length <= 1, 'one call for the wing');
    for (const l of lines) {
      said++;
      names.add(l.name);
      assert.equal(l.what, 'arrive');
      assert.ok(l.text.length > 0);
    }
  }
  assert.ok(EVENT_TYPES.includes('callout'));
  assert.ok(said > 12 && said < 28, `7 times in 10 (${said} of 30)`);
  assert.equal(names.size, 3, 'and never always the same one');
  assert.ok(sector(4, mates).wing.some((w) => !w.pilot), 'the set-up: anonymous wingmen fly too');
  const anon = sector(4, []);
  assert.equal(callouts(anon.drainEvents()).length + callouts(step(anon, 30)).length, 0, 'no mates, no voices');
});

test("a planet sector's later legs bring no second arrival", () => {
  const run0 = { ...createRun(7, [], 'wayfarer', 'compact', {}, 0, [], matesOf(2)), sector: 5, twist: null, ...attack(2), planet: true, spaceWaves: 1, leg: 'space' };
  const ship = shipStats({ ...startingProgress(7), side: 'compact' });
  const space = createSim({ ...sectorOptions(run0), ship });
  assert.equal(space.wing.filter((w) => w.mate).length, 2, 'the set-up: they fly the first leg');
  for (let seed = 0; seed < 12; seed++) {
    const surface = createSim({ ...sectorOptions({ ...foldLeg(run0, space, 'surface'), seed }), ship });
    assert.equal(surface.wing.filter((w) => w.mate).length, 2, 'and come down with you');
    assert.deepEqual(callouts(surface.drainEvents()), []);
  }
});

test("a mate's kill: of the one shooting at you a save; of a rival pilot, the rival by name; their third in a moment, their fiftieth, or a plain one", () => {
  const sim = sector(1, matesOf(1));
  step(sim);
  const [w] = sim.wing, asks = asked(sim);
  for (const e of sim.enemies) e.alive = false;
  const kill = (set = () => {}) => {
    const e = foeAt(sim, w.flight.position, new Vector3(1, 0, 0), 150);
    set(e);
    asks.length = 0;
    shoot(sim, e, 1e6, 'wing', w.id);
    step(sim);
    return asks.filter((a) => a.from.includes(w.pilot.id) && !['guard', 'back', 'grudge'].includes(a.what));
  };
  const [save] = kill((e) => { sim.hurtYou.by = e.id; sim.hurtYou.at = sim.time; });
  assert.equal(save?.what, 'save');
  const [fell] = kill((rival) => {
    rival.pilot = { id: 'prival', callsign: 'ANVIL', broke: false, breakT: 0 };
    sim.pilotLog.prival = { downed: null, killedYou: false, kills: 0 };
  });
  assert.deepEqual([fell?.what, fell?.foe], ['rival', 'ANVIL']);
  assert.deepEqual(whats(kill()), ['streak'], 'the third within STREAK_TIME');
  sim.time += STREAK_TIME + 1;
  assert.deepEqual(whats(kill()), ['kill']);
  sim.pilotLog[w.mate.id].kills = 49 - w.mate.kills;
  const [count] = kill();
  assert.deepEqual([count.what, count.n], ['count', 'fifty']);
});

test('a save is said once its enemy is gone: with nobody left near you, your six is clear and so are you', () => {
  const sim = sector(1, matesOf(1));
  step(sim);
  const [w] = sim.wing, asks = asked(sim);
  for (const e of sim.enemies) e.alive = false;
  for (const [dir, clear] of [[new Vector3(0, 0, 1), ['behindYou', 'sixClear', 'youClear']], [new Vector3(0, 0, -1), ['youClear']]]) {
    const e = foeAt(sim, sim.player.flight.position, dir.applyQuaternion(sim.player.flight.quaternion), 300);
    e.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), sim.player.flight.position.clone().sub(e.flight.position).normalize());
    sim.hurtYou.by = e.id;
    sim.hurtYou.at = sim.time;
    asks.length = 0;
    shoot(sim, e, 1e6, 'wing', w.id);
    step(sim);
    const save = asks.find((a) => a.what === 'save');
    assert.deepEqual(['behindYou', 'sixClear', 'youClear'].filter((f) => save.true.includes(f)), clear);
  }
});

test("a part shot off a ship is no kill to speak of, a mate's or yours", () => {
  for (const owner of ['wing', 'player']) {
    const sim = sector(2, matesOf(2), 7, { ...attack(2), boss: 'dreadnought' });
    step(sim);
    for (let i = 0; i < 80 && !sim.boss; i++) {
      sim.skipWave();
      step(sim, 0.5);
    }
    const parts = () => sim.enemies.filter((e) => e.alive && e.mount), asks = asked(sim), had = parts().length;
    for (const part of parts()) {
      shoot(sim, part, part.dmg.hull + 1, owner, owner === 'wing' ? sim.wing[0].id : undefined);
      step(sim);
    }
    assert.ok(had - parts().length >= 3, `the set-up: ${had - parts().length} of ${had} parts shot off by ${owner}`);
    assert.deepEqual(whats(asks).filter((w) => ['kill', 'streak', 'count', 'save', 'spree', 'saved'].includes(w)), []);
  }
});

test('your kill of the one shooting at a mate is thanked, by the mate it was; your third in a moment is noticed; a rival you down is named', () => {
  const sim = sector(2, matesOf(2));
  step(sim);
  const [a, b] = sim.wing, asks = asked(sim);
  for (const e of sim.enemies) e.alive = false;
  const kill = (set = () => {}) => {
    const e = foeAt(sim, sim.player.flight.position, new Vector3(0, 1, 0), 200);
    set(e);
    asks.length = 0;
    shoot(sim, e, 1e6, 'player');
    step(sim);
    return asks.filter((x) => ['saved', 'spree', 'rival'].includes(x.what));
  };
  const [saved] = kill((e) => { b.attacker = e.id; b.attackedAt = sim.time; });
  assert.deepEqual([saved?.what, saved?.from], ['saved', [b.pilot.id]]);
  assert.deepEqual(kill(), [], 'a kill of yours is yours');
  assert.deepEqual(kill((e) => { b.attacker = e.id; b.attackedAt = sim.time - 20; }).map((x) => x.what), ['spree'], 'they were shot at long ago; it is your third');
  const [rival] = kill((e) => {
    e.pilot = { id: 'prival', given: 'A', family: 'B', callsign: 'ANVIL', broke: false, breakT: 0 };
    sim.pilotLog.prival = { downed: null, killedYou: false, kills: 0 };
  });
  assert.deepEqual([rival?.what, rival?.foe, rival?.from.length], ['rival', 'ANVIL', 2]);
  assert.ok(a.alive && b.alive);
});

test('your hull under a third is said, once as it goes', () => {
  const sim = sector(1, matesOf(1));
  step(sim);
  const asks = asked(sim), d = sim.player.dmg;
  for (const e of sim.enemies) e.alive = false;
  sim.invincible = false;
  const hit = (share) => {
    asks.length = 0;
    shoot(sim, sim.player, share * d.hullMax, 'enemy');
    step(sim);
    return whats(asks).filter((w) => w === 'lastHull').length;
  };
  d.hull = 0.5 * d.hullMax;
  assert.equal(hit(0.05), 0);
  assert.equal(hit(0.2), 1);
  assert.equal(hit(0.05), 0, 'already said');
  d.hull = 0.34 * d.hullMax; // a drain does it too: no hit, but the hull goes
  d.shield = 0;
  asks.length = 0;
  run(sim, 1, () => {
    sim.cloud.lay(sim.player.flight.position.clone(), WAKE_PUFF);
    return controls(sim);
  });
  assert.ok(d.hull < d.hullMax / 3 && d.hull > 0, 'the set-up: an acid cloud eats at you');
  assert.deepEqual(whats(asks).filter((w) => w === 'lastHull'), ['lastHull']);
});

test('a mate hit hard says so; one of little nerve breaks off instead, says so, and says so again coming back', () => {
  const hit = (nerve, source = 9999) => {
    const sim = sector(1, matesOf(1, { habit: 'jinker', traits: { nerve } }));
    step(sim);
    const [w] = sim.wing;
    for (const e of sim.enemies) e.alive = false;
    const asks = asked(sim);
    w.dmg.hull = w.dmg.hullMax * 0.52;
    shoot(sim, w, w.dmg.hullMax * 0.04, 'enemy', source);
    step(sim);
    return { sim, asks };
  };
  assert.deepEqual(whats(hit(1).asks), ['hurt'], 'under half: hit hard');
  const { sim, asks } = hit(0);
  assert.deepEqual(whats(asks), ['break'], 'under their break point too: breaking off says it');
  asks.length = 0;
  step(sim, PILOT_BREAK + 0.5);
  assert.deepEqual(whats(asks), ['back']);
  assert.ok(hit(1).asks[0].true.includes('shot') && !hit(1, -1).asks[0].true.includes('shot'), 'a rock did not guess right');
  // On a convoy a mate guards it and never breaks off (wing.js guardThink): hit hard is what they say.
  const escort = sector(2, matesOf(1, { traits: { nerve: 0 } }), 7, { territory: HEGEMONY_SPACE, mix: Object.freeze({ kind: 'escort', wing: 2 }) });
  step(escort);
  const [w] = escort.wing, heard = asked(escort);
  w.dmg.hull = w.dmg.hullMax * 0.52;
  w.flight.position.y += 300; // clear of the convoy, so the shot finds them
  shoot(escort, w, w.dmg.hullMax * 0.04, 'enemy');
  step(escort);
  assert.deepEqual(whats(heard), ['hurt']);
});

test('a mate down is said by another; a grudge-holder hit says so; a guardian turning on the one shooting at you says so', () => {
  const sim = sector(2, matesOf(2, { habit: 'grudge' }));
  step(sim);
  const [a, b] = sim.wing;
  for (const e of sim.enemies) e.alive = false;
  const e = foeAt(sim, a.flight.position, new Vector3(1, 0, 0), 200), asks = asked(sim);
  shoot(sim, a, 1, 'enemy', e.id);
  const [line] = callouts(step(sim));
  assert.deepEqual([asks[0]?.what, asks[0]?.from], ['grudge', [a.pilot.id]]);
  assert.deepEqual(line, { type: 'callout', what: 'grudge', id: a.pilot.id, name: nameOf(a.pilot.callsign), text: 'grudge' }, 'what the HUD is told');
  asks.length = 0;
  shoot(sim, a, 1e6, 'enemy', e.id);
  step(sim);
  const down = asks.find((x) => x.what === 'down');
  assert.deepEqual([down?.who, down?.from], [a.callsign, [b.pilot.id]], 'said by the other');
  assert.ok(down.true.includes('shot') && down.true.includes('brokeUp') && down.true.includes('oneDown'), down.true.join());
  // A rock's blow is nobody's to swear at, nor is yours, at a mate the Bloom had turned.
  for (const [owner, source, side] of [['enemy', -1, 'compact'], ['player', undefined, 'hegemony']]) {
    const s = sector(2, matesOf(2));
    step(s);
    const [gone] = s.wing, said = asked(s);
    gone.side = side;
    gone.attackedAt = -Infinity;
    shoot(s, gone, 1e6, owner, source ?? s.player.id);
    step(s);
    const line = said.find((x) => x.what === 'down');
    assert.ok(line && !line.true.includes('shot'), `${owner}: ${line?.true.join()}`);
  }
  const again = sector(2, matesOf(2));
  step(again);
  const [lost, left] = again.wing;
  shoot(again, lost, 1e6, 'enemy');
  const heard = callouts(step(again)).find((c) => c.what === 'down');
  assert.equal(heard.id, left.pilot.id);
  assert.match(heard.text, new RegExp(nameOf(lost.callsign)), 'the radio always lets it through');

  const g = sector(1, matesOf(1, { habit: 'guardian' }));
  step(g);
  for (const x of g.enemies) x.alive = false;
  const shooter = foeAt(g, g.player.flight.position, new Vector3(0, 1, 0), 200);
  const guards = asked(g);
  g.hurtYou.by = shooter.id;
  g.hurtYou.at = g.time;
  g.wing[0].mind.think = 0;
  step(g, DT);
  assert.deepEqual(whats(guards), ['guard']);

  const c = sector(1, matesOf(1, { habit: 'guardian' })); // one only closing on you is guarded against, unsaid
  step(c);
  for (const x of c.enemies) x.alive = false;
  const closing = foeAt(c, c.player.flight.position, new Vector3(0, 1, 0), 200);
  closing.flight.velocity.set(0, -50, 0);
  c.lead.shotAt = c.time; // you are fighting, so they hunt (see pairs.js)
  const quiet = asked(c);
  c.wing[0].mind.think = 0;
  step(c, DT);
  assert.equal(c.wing[0].mind.doing, 'guard');
  assert.equal(c.wing[0].mind.foe, closing);
  assert.deepEqual(whats(quiet), []);
});

test('a sector over: each later wave, its boss coming and going, and the last enemy down, once', () => {
  const sim = sector(2, matesOf(2), 7, { ...attack(2), boss: 'dreadnought' });
  step(sim);
  const asks = asked(sim);
  for (let i = 0; i < 80 && sim.phase !== 'gate'; i++) {
    sim.skipWave();
    step(sim, 0.5);
  }
  const count = (what) => asks.filter((a) => a.what === what).length;
  assert.equal(count('wave'), sim.waveTotal - 1, 'every wave but the first');
  assert.equal(asks.filter((a) => a.what === 'wave').at(-1).true.includes('last'), true);
  assert.deepEqual([count('boss'), count('bossDown'), count('clear')], [1, 1, 1], whats(asks).join());
  assert.ok(asks.find((a) => a.what === 'clear').from.length === 2, 'for the wing');
});

test("an objective's attacks are waves too", () => {
  const sim = sector(2, matesOf(1), 7, { territory: { kind: 'yours', sides: ['hegemony'] }, mix: Object.freeze({ kind: 'defend', wing: 2 }) });
  step(sim);
  const asks = asked(sim);
  let waves = 0;
  for (let i = 0; i < 400 && !sim.mission.done; i++) waves += step(sim, 0.5).filter((e) => e.type === 'waveStart' && e.index > 0).length;
  assert.ok(waves > 0, 'the set-up: more than one attack');
  assert.equal(asks.filter((a) => a.what === 'wave').length, waves);
});

test("a capital raid won with its escorts still flying: no mate says the sky's clear", () => {
  const sim = sector(2, matesOf(2), 7, { ...attack(2), capital: 'bastion' });
  step(sim);
  const asks = asked(sim);
  let cleared = null;
  for (let i = 0; i < 80 && !cleared; i++) {
    sim.skipWave();
    for (let k = 0; k < 30 && !cleared; k++) {
      asks.length = 0;
      if (step(sim, DT).some((e) => e.type === 'sectorClear')) cleared = whats(asks);
    }
  }
  assert.ok(cleared, 'the raid won');
  const left = sim.enemies.filter((e) => e.alive && !e.mount && !e.friendly && e.side !== sim.player.side);
  assert.ok(left.length > 0, 'its escorts fly on');
  assert.ok(!cleared.includes('clear'), cleared.join());
});

test('the radio changes nothing of the fight: a sector flown with it, silenced, and with another past ends the same', () => {
  const fly = (change = () => {}, heard = '') => {
    const sim = sector(3, matesOf(3), 11, attack(3), heard);
    sim.invincible = false;
    const first = callouts(sim.drainEvents()); // their arrival, said as they were seated
    change(sim);
    const events = run(sim, 40, (i) => controls(sim, { fire: i % 3 === 0 }));
    return {
      said: [...first, ...callouts(events)].map((c) => c.text), score: sim.score, time: sim.time, hull: sim.player.dmg.hull, rng: sim.rng.next(),
      ships: [...sim.enemies, ...sim.wing].map((s) => [s.id, s.alive, s.flight.position.toArray().map((n) => n.toFixed(6))]),
    };
  };
  const heard = fly(), silent = fly((sim) => { sim.radio = { say: () => null, third: () => false }; });
  assert.ok(heard.said.length > 1, `the set-up: the mates talk (${heard.said.length})`);
  assert.deepEqual({ ...silent, said: 0 }, { ...heard, said: 0 });
  assert.deepEqual(fly(), heard, 'and the same seed and save say the same');
  const past = fly(undefined, bankHeard('', heard.said.map((t) => Object.values(BANK).flat().find((l) => l.text === t)?.key ?? '').join('')));
  assert.notDeepEqual(past.said, heard.said, 'another past, other words');
  assert.deepEqual({ ...past, said: 0 }, { ...heard, said: 0 });
});

test('nor does what is remembered: a remembered rival flown against, the radio on and silenced, ends the same', () => {
  const [pilot] = castFor(newWar(8).campaign, 'compact');
  const mates = matesOf(3).map((m) => ({ ...m, deeds: [{ what: 'fell', who: pilot.id, name: pilot.callsign, at: 1 }] }));
  const fly = (change = () => {}) => {
    const sim = sector(3, mates, 11, attack(3));
    sim.invincible = false;
    change(sim);
    sim.spawnRival(pilot, sim.player.flight.position.clone().add(new Vector3(0, 0, -900)));
    const events = run(sim, 30, (i) => controls(sim, { fire: i % 3 === 0 }));
    return {
      said: callouts(events).map((c) => c.what), score: sim.score, hull: sim.player.dmg.hull, rng: sim.rng.next(),
      ships: [...sim.enemies, ...sim.wing].map((s) => [s.id, s.alive, s.flight.position.toArray().map((n) => n.toFixed(6))]),
    };
  };
  const heard = fly(), silent = fly((sim) => { sim.radio = { say: () => null, third: () => false }; });
  assert.ok(heard.said.includes('rivalIn'), `the set-up: the rival is spoken of (${heard.said})`);
  assert.deepEqual({ ...silent, said: 0 }, { ...heard, said: 0 });
});
