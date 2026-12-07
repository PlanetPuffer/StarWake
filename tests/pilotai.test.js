// How a named pilot flies (the war design, §2): their traits soften an elite's flying toward a plain raider's (a pilot
// of every trait at 1 flies as today's elite, so a tier stays in budget), their nerve may break them off hurt, and
// their habit gives them one signature.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ESCORT_REACH, GUARD_TIME, PILOT_BREAK, aiControls, layLine, pickQuarry, shelterOf } from '../src/sim/ai.js';
import { pilotFlying } from '../src/sim/pilots.js';
import { DT, arena, controls, placeAhead } from './simkit.js';

const SHARP = Object.freeze({ accuracy: 1, aggression: 1, nerve: 1, reflexes: 1 });

/** Make enemy `e` named pilot of `traits` and `habit`, as the world's seatPilot does. */
function seat(e, traits = SHARP, habit = 'stubborn') {
  e.elite = true;
  e.pilot = { id: 'ptest', role: e.role, habit, tier: 'regular', traits, fly: pilotFlying(traits), broke: false, breakT: 0, hurtBy: -1 };
  return e;
}

/** An arena and one `role` placed `ahead` of the player, as a plain elite or seated as a pilot (`pilot(e)`). */
function one(role, ahead, pilot = null) {
  const sim = arena();
  const e = placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -ahead)), ahead);
  e.elite = true;
  e.arrival = 0;
  if (pilot) {
    pilot(e);
    sim.pilotLog[e.pilot.id] = { downed: null, killedYou: false, kills: 0 }; // logged, as the world's seatPilot logs them
  }
  return { sim, e };
}

test('a pilot of every trait at 1 flies exactly as a plain elite: no tier flies past its budget', () => {
  for (const role of ['dart', 'strafer', 'gunboat', 'frigate', 'sniper', 'minelayer', 'rammer']) {
    const a = one(role, 300), b = one(role, 300, (e) => seat(e));
    for (let i = 0; i < 240; i++) {
      a.sim.step(DT, controls(a.sim));
      b.sim.step(DT, controls(b.sim));
    }
    assert.ok(a.e.flight.position.distanceTo(b.e.flight.position) < 1e-6, `${role} flew otherwise`);
  }
});

test('aggression: a timid dart breaks off its pass further out than an elite', () => {
  const ready = (e) => { e.ai.mode = 'attack'; e.ai.rearm = 0; };
  const plain = one('dart', 200), timid = one('dart', 200, (e) => seat(e, { ...SHARP, aggression: 0 }));
  ready(plain.e);
  ready(timid.e);
  aiControls(plain.e, plain.sim, DT);
  aiControls(timid.e, timid.sim, DT);
  assert.equal(plain.e.ai.mode, 'attack', 'an elite presses on at 200');
  assert.equal(timid.e.ai.mode, 'breakoff', 'a timid pilot breaks off at 200');
});

test('nerve: hurt below their break point, a pilot breaks off once, holds fire and flies away for PILOT_BREAK', () => {
  const { sim, e } = one('dart', 120, (x) => seat(x, { ...SHARP, nerve: 0 }, 'guardian'));
  e.dmg.hull = e.dmg.hullMax * 0.4; // below half: nerve 0 breaks at 0.5
  const c = aiControls(e, sim, DT);
  assert.equal(c.fire, false);
  assert.equal(e.pilot.broke, true);
  assert.ok(e.pilot.breakT > 0 && e.pilot.breakT <= PILOT_BREAK);
  for (let i = 0; i < 60; i++) {
    const k = aiControls(e, sim, DT);
    assert.equal(k.fire, false, 'fired while breaking off');
    assert.equal(k.act, undefined);
  }
  assert.ok(e.pilot.breakT < PILOT_BREAK);
  e.pilot.breakT = 0;
  e.dmg.hull = e.dmg.hullMax * 0.3;
  aiControls(e, sim, DT);
  assert.equal(e.pilot.breakT, 0, 'broke off twice');
});

test('a stubborn pilot never breaks off, nor does one whose nerve holds', () => {
  for (const [traits, habit] of [[{ ...SHARP, nerve: 0 }, 'stubborn'], [{ ...SHARP, nerve: 0.9 }, 'guardian']]) {
    const { sim, e } = one('dart', 120, (x) => seat(x, traits, habit));
    e.dmg.hull = e.dmg.hullMax * 0.2;
    aiControls(e, sim, DT);
    assert.equal(e.pilot.broke, false, habit);
  }
});

test('reflexes: a slow pilot rethinks their quarry less often', () => {
  const quick = one('dart', 200, (e) => seat(e)), slow = one('dart', 200, (e) => seat(e, { ...SHARP, reflexes: 0 }));
  aiControls(quick.e, quick.sim, DT);
  aiControls(slow.e, slow.sim, DT);
  assert.ok(Math.abs(slow.e.ai.quarryT / quick.e.ai.quarryT - 2) < 1e-9);
});

test('a grudge-holder hunts whoever hurt them last; a hunter comes for you over a nearer rival', () => {
  const sim = arena();
  const p = sim.player.flight.position;
  const rival = sim.spawnEnemy('dart', p.clone().add(new Vector3(60, 0, -60)), undefined, undefined, { side: 'rogue' });
  rival.arrival = 0;
  const near = (habit) => {
    const e = seat(sim.spawnEnemy('dart', p.clone().add(new Vector3(80, 0, -60)), undefined, undefined, { side: 'hegemony' }), SHARP, habit);
    e.flight.position.copy(p).add(new Vector3(400, 0, -400)); // far from you, near enough the rival
    rival.flight.position.copy(e.flight.position).add(new Vector3(30, 0, 0));
    e.arrival = 0;
    return e;
  };
  const plain = near('stubborn');
  aiControls(plain, sim, DT);
  assert.equal(plain.ai.quarry, rival, 'the set-up: a plain pilot takes the nearer rival');
  const hunter = near('hunter');
  aiControls(hunter, sim, DT);
  assert.equal(hunter.ai.quarry, sim.player);
  const grudge = near('grudge');
  grudge.pilot.hurtBy = sim.player.id;
  aiControls(grudge, sim, DT);
  assert.equal(grudge.ai.quarry, sim.player);
});

test("a guardian rival comes to a wingmate's aid: goes for whoever last hurt one of their side, not long ago, and not them", () => {
  const sim = arena();
  const p = sim.player.flight.position;
  const at = p.clone().add(new Vector3(400, 0, -400)); // you at about 566: weighed at QUARRY_YOU, nearer than the rival
  const rival = sim.spawnEnemy('dart', at.clone().add(new Vector3(0, 0, 420)), undefined, undefined, { side: 'rogue' });
  const mate = sim.spawnEnemy('dart', at.clone().add(new Vector3(0, 200, 0)), undefined, undefined, { side: 'hegemony' });
  for (const e of [rival, mate]) e.arrival = 0;
  const quarryOf = (habit, hurt) => {
    const e = seat(sim.spawnEnemy('dart', at.clone(), undefined, undefined, { side: 'hegemony' }), SHARP, habit);
    e.flight.position.copy(at);
    e.arrival = 0;
    sim.hurtSide.hegemony = { by: rival.id, of: mate.id, at: sim.time, ...hurt(e) };
    aiControls(e, sim, DT);
    e.alive = false;
    return e.ai.quarry;
  };
  assert.equal(quarryOf('stubborn', () => ({})), sim.player, 'the set-up: a plain pilot takes you');
  assert.equal(quarryOf('guardian', () => ({})), rival);
  assert.equal(quarryOf('guardian', () => ({ at: sim.time - GUARD_TIME - 0.1 })), sim.player, 'long ago');
  assert.equal(quarryOf('guardian', (e) => ({ of: e.id })), sim.player, 'it hurt them, not a wingmate: a grudge, not a guard');
  // An escort on watch keeps to its charge: a wingmate hurt out of its reach is not its to guard.
  const charge = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, 400)), undefined, undefined, { side: 'hegemony' });
  charge.arrival = 0;
  const escort = seat(sim.spawnEnemy('dart', at.clone(), undefined, undefined, { side: 'hegemony' }), SHARP, 'guardian');
  escort.arrival = 0;
  escort.ai.guard = charge;
  sim.hurtSide.hegemony = { by: rival.id, of: mate.id, at: sim.time };
  assert.ok(rival.flight.position.distanceTo(charge.flight.position) > ESCORT_REACH, 'the set-up: the rival is out of its watch');
  assert.ok(sim.player.flight.position.distanceTo(charge.flight.position) <= ESCORT_REACH, 'the set-up: you are in it');
  assert.equal(pickQuarry(escort, sim), sim.player);
});

test('a guardian shield drone shelters the wingmate last hurt; a guardian minelayer lays across their attacker', () => {
  const sim = arena();
  const p = sim.player.flight.position;
  const ally = (x, z) => {
    const e = sim.spawnEnemy('dart', p.clone().add(new Vector3(x, 0, z)), undefined, undefined, { side: 'hegemony' });
    e.arrival = 0;
    return e;
  };
  const crowd = [ally(-150, -300), ally(-160, -300), ally(-150, -310)], lone = ally(200, -300);
  const drone = seat(sim.spawnEnemy('shielder', p.clone().add(new Vector3(0, 0, -300)), undefined, undefined, { side: 'hegemony' }));
  drone.arrival = 0;
  sim.hurtSide.hegemony = { by: sim.player.id, of: lone.id, at: sim.time };
  assert.ok(crowd.includes(shelterOf(drone, sim)), 'the set-up: a plain drone shelters the crowd');
  drone.pilot.habit = 'guardian';
  assert.equal(shelterOf(drone, sim), lone);
  sim.hurtSide.hegemony.at = sim.time - GUARD_TIME - 0.1;
  assert.ok(crowd.includes(shelterOf(drone, sim)), 'long ago');
  const rival = sim.spawnEnemy('dart', p.clone().add(new Vector3(500, 0, 0)), undefined, undefined, { side: 'rogue' });
  rival.arrival = 0;
  sim.hurtSide.hegemony = { by: rival.id, of: lone.id, at: sim.time };
  const layer = seat(sim.spawnEnemy('minelayer', p.clone().add(new Vector3(0, 0, -200)), undefined, undefined, { side: 'hegemony' }));
  assert.equal(layLine(layer, sim), sim.player.flight, 'the set-up: across your path');
  layer.pilot.habit = 'guardian';
  assert.equal(layLine(layer, sim), rival.flight);
});
