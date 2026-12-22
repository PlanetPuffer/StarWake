// Squad voices in the sim (docs/superpowers/specs/2026-12-07-squad-voices-design.md): the world tells the radio what
// happens to your named mates and emits their lines as `callout` events. Anonymous wingmen say nothing, and the radio
// changes nothing of the fight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { EVENT_TYPES, createSim } from '../src/sim/world.js';
import { createRng } from '../src/core/rng.js';
import { newWar, toggleMate } from '../src/sim/campaign.js';
import { squadronFor } from '../src/sim/squadron.js';
import { PILOT_BREAK } from '../src/sim/ai.js';
import { rankPerks } from '../src/sim/ranks.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createRadio, nameOf } from '../src/sim/radio.js';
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
function sector(places, mates, seed = 7, held = attack(places)) {
  const run0 = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0, [], mates), sector: 5, planet: false, twist: null, ...held };
  const sim = createSim({ ...sectorOptions(run0), ship: shipStats({ ...startingProgress(seed), side: 'compact' }) });
  sim.invincible = true;
  landed(sim.wing);
  return sim;
}
/** A fresh radio, so the next line finds the air clear. */
const fresh = (sim) => { sim.radio = createRadio(createRng(99).fork('radio')); };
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

test('a mate says they are with you as they launch; an anonymous wingman says nothing', () => {
  const mates = matesOf(2);
  const sim = sector(4, mates);
  const said = callouts(step(sim));
  assert.ok(EVENT_TYPES.includes('callout'));
  assert.equal(said.length, 1, 'one at a time: the radio keeps its gap');
  assert.equal(said[0].what, 'arrive');
  assert.equal(said[0].name, nameOf(mates[0].callsign));
  assert.ok(sim.wing.some((w) => !w.pilot), 'the set-up: anonymous wingmen fly too');
  const anon = sector(4, []);
  assert.equal(callouts(step(anon, 30)).length, 0, 'no mates, no voices');
});

test("a mate's kill of the one shooting at you is a save; of a rival pilot, the rival by name", () => {
  const sim = sector(1, matesOf(1));
  step(sim);
  const [w] = sim.wing;
  for (const e of sim.enemies) e.alive = false;
  const e = foeAt(sim, w.flight.position, new Vector3(1, 0, 0), 150);
  sim.hurtYou.by = e.id;
  sim.hurtYou.at = sim.time;
  fresh(sim);
  shoot(sim, e, 1e6, 'wing', w.id);
  const [save] = callouts(step(sim));
  assert.equal(save?.what, 'save');
  assert.equal(save.id, w.pilot.id);
  const rival = foeAt(sim, w.flight.position, new Vector3(-1, 0, 0), 150);
  rival.pilot = { id: 'prival', callsign: 'ANVIL', broke: false, breakT: 0 };
  sim.pilotLog.prival = { downed: null, killedYou: false, kills: 0 };
  fresh(sim);
  shoot(sim, rival, 1e6, 'wing', w.id);
  const [fell] = callouts(step(sim));
  assert.equal(fell?.what, 'rival');
  assert.match(fell.text, /Anvil/);
});

test('a mate hit hard says so; one of little nerve breaks off instead, says so, and says so again coming back', () => {
  const hit = (nerve) => {
    const sim = sector(1, matesOf(1, { habit: 'jinker', traits: { nerve } }));
    step(sim);
    const [w] = sim.wing;
    for (const e of sim.enemies) e.alive = false;
    fresh(sim);
    w.dmg.hull = w.dmg.hullMax * 0.52;
    shoot(sim, w, w.dmg.hullMax * 0.04, 'enemy');
    return { sim, said: callouts(step(sim)).map((c) => c.what) };
  };
  assert.deepEqual(hit(1).said, ['hurt'], 'under half: hit hard');
  const shaky = hit(0);
  assert.deepEqual(shaky.said, ['break'], 'under their break point too: breaking off says it');
  assert.deepEqual(callouts(step(shaky.sim, PILOT_BREAK + 0.5)).map((c) => c.what), ['back']);
  // On a convoy a mate guards it and never breaks off (wing.js guardThink): hit hard is what they say.
  const escort = sector(2, matesOf(1, { traits: { nerve: 0 } }), 7, { territory: HEGEMONY_SPACE, mix: Object.freeze({ kind: 'escort', wing: 2 }) });
  step(escort);
  const [w] = escort.wing;
  fresh(escort);
  w.dmg.hull = w.dmg.hullMax * 0.52;
  w.flight.position.y += 300; // clear of the convoy, so the shot finds them
  shoot(escort, w, w.dmg.hullMax * 0.04, 'enemy');
  assert.deepEqual(callouts(step(escort)).map((c) => c.what), ['hurt']);
});

test('a mate down is said by another; a grudge-holder hit says so; a guardian turning on the one shooting at you says so', () => {
  const sim = sector(2, matesOf(2, { habit: 'grudge' }));
  step(sim);
  const [a, b] = sim.wing;
  for (const e of sim.enemies) e.alive = false;
  const e = foeAt(sim, a.flight.position, new Vector3(1, 0, 0), 200);
  fresh(sim);
  shoot(sim, a, 1, 'enemy', e.id);
  const [grudge] = callouts(step(sim));
  assert.equal(grudge?.what, 'grudge');
  assert.equal(grudge.id, a.pilot.id);
  fresh(sim);
  shoot(sim, a, 1e6, 'enemy', e.id);
  const [down] = callouts(step(sim));
  assert.equal(down?.what, 'down');
  assert.equal(down.id, b.pilot.id, 'said by the other');
  assert.match(down.text, new RegExp(nameOf(a.pilot.callsign)));

  const g = sector(1, matesOf(1, { habit: 'guardian' }));
  step(g);
  for (const x of g.enemies) x.alive = false;
  const shooter = foeAt(g, g.player.flight.position, new Vector3(0, 1, 0), 200);
  fresh(g);
  g.hurtYou.by = shooter.id;
  g.hurtYou.at = g.time;
  g.wing[0].mind.think = 0;
  const [guard] = callouts(step(g, DT));
  assert.equal(guard?.what, 'guard');

  const c = sector(1, matesOf(1, { habit: 'guardian' })); // one only closing on you is guarded against, unsaid
  step(c);
  for (const x of c.enemies) x.alive = false;
  const closing = foeAt(c, c.player.flight.position, new Vector3(0, 1, 0), 200);
  closing.flight.velocity.set(0, -50, 0);
  fresh(c);
  c.lead.shotAt = c.time; // you are fighting, so they hunt (see pairs.js)
  c.wing[0].mind.think = 0;
  const quiet = callouts(step(c, DT));
  assert.equal(c.wing[0].mind.doing, 'guard');
  assert.equal(c.wing[0].mind.foe, closing);
  assert.deepEqual(quiet.map((l) => l.what), []);
});

test("the sector's last enemy down: a mate says so", () => {
  const sim = sector(2, matesOf(2));
  step(sim);
  fresh(sim);
  let said = [];
  for (let i = 0; i < 40 && !said.some((c) => c.what === 'clear'); i++) {
    sim.skipWave();
    said = said.concat(callouts(step(sim, 0.5)));
  }
  assert.ok(said.some((c) => c.what === 'clear'), said.map((c) => c.what).join());
});

test("a capital raid won with its escorts still flying: no mate says the sky's clear", () => {
  const sim = sector(2, matesOf(2), 7, { ...attack(2), capital: 'bastion' });
  step(sim);
  let cleared = null;
  for (let i = 0; i < 80 && !cleared; i++) {
    sim.skipWave();
    fresh(sim);
    for (let k = 0; k < 30 && !cleared; k++) {
      const ev = step(sim, DT);
      if (ev.some((e) => e.type === 'sectorClear')) cleared = callouts(ev).map((l) => l.what);
    }
  }
  assert.ok(cleared, 'the raid won');
  const left = sim.enemies.filter((e) => e.alive && !e.mount && !e.friendly && e.side !== sim.player.side);
  assert.ok(left.length > 0, 'its escorts fly on');
  assert.ok(!cleared.includes('clear'), cleared.join());
});

test('the radio changes nothing of the fight: a sector flown with it and with it silenced ends the same', () => {
  const fly = (silent) => {
    const sim = sector(3, matesOf(3), 11);
    sim.invincible = false;
    sim.drainEvents(); // their arrival, said as they were seated
    if (silent) sim.radio = { say: () => null, pick: () => null };
    const events = run(sim, 40, (i) => controls(sim, { fire: i % 3 === 0 }));
    return {
      said: callouts(events).length, score: sim.score, time: sim.time, hull: sim.player.dmg.hull, rng: sim.rng.next(),
      ships: [...sim.enemies, ...sim.wing].map((s) => [s.id, s.alive, s.flight.position.toArray().map((n) => n.toFixed(6))]),
    };
  };
  const heard = fly(false), silent = fly(true);
  assert.ok(heard.said > 1, `the set-up: the mates talk (${heard.said})`);
  assert.equal(silent.said, 0);
  assert.deepEqual({ ...silent, said: 0 }, { ...heard, said: 0 });
  assert.deepEqual(fly(false), heard, 'and the same seed says the same');
});
