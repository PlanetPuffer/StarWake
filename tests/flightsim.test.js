// A rival flight flying as a squad in the sim (the squadron duel design, §3; src/sim/rivalsquad.js over squad.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { RIVAL_ON_MATE } from '../src/sim/world.js';
import { flightSim } from './flightkit.js';
import { DT, controls } from './simkit.js';

const step = (sim, seconds, each = () => {}) => {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, controls(sim, { throttle: 0.5 }));
    events.push(...sim.drainEvents());
    each();
  }
  return events;
};
const rivals = (sim) => sim.enemies.filter((e) => e.alive && e.role === 'rival');
/** A flight fight, invincible, its ships arrived. */
function fight(opts) {
  const f = flightSim(opts);
  f.sim.invincible = true;
  step(f.sim, 2);
  return f;
}

test('no more than two of a flight come for you, alone or with mates', () => {
  for (const wing of [0, 3]) {
    const { sim } = fight({ size: 5, wing, seed: 2 });
    let most = 0;
    step(sim, 20, () => { most = Math.max(most, rivals(sim).filter((e) => e.mind.foe === sim.player).length); });
    assert.ok(most >= 1 && most <= 2, `${wing} mates: ${most} on you`);
  }
});

test('one held off with no one else to go for circles you and holds fire', () => {
  const { sim } = fight({ size: 4, seed: 3 });
  step(sim, 8);
  const held = rivals(sim).filter((e) => e.mind.doing === 'hold');
  assert.equal(held.length, 2);
  for (const e of held) assert.ok(e.flight.position.distanceTo(sim.player.flight.position) > 150);
});

test('two pick on your worst-hurt mate, and are marked with them', () => {
  const { sim } = fight({ size: 4, wing: 3, seed: 4 });
  const mate = sim.wing[1];
  mate.dmg.shield = 0;
  mate.dmg.hull = mate.dmg.hullMax * 0.1;
  mate.dmg.regenTimer = 1e9;
  for (const w of sim.wing) w.dmg.hull = Math.max(w.dmg.hull, w === mate ? 0 : w.dmg.hullMax);
  step(sim, 12.1); // they choose again every 12 seconds
  const on = rivals(sim).filter((e) => e.order?.on === mate.callsign);
  assert.equal(on.length, 2);
  for (const e of on) assert.equal(e.mind.foe, mate);
});

test('one hurt under a quarter turns away, holds fire and jumps, scoring nothing, unless stubborn', () => {
  const { sim, ships } = fight({ size: 5, seed: 5 });
  const e = ships.find((x, i) => i > 0 && x.flying.habit !== 'stubborn');
  e.dmg.shield = 0;
  e.dmg.hull = e.dmg.hullMax * 0.2;
  e.dmg.regenTimer = 1e9;
  const kills = sim.kills;
  const events = step(sim, 0.5);
  assert.ok(events.some((ev) => ev.type === 'pilotPulls' && ev.id === e.id));
  assert.ok(e.pilot.breakT > 0);
  events.push(...step(sim, 4));
  assert.equal(e.alive, false);
  assert.ok(events.some((ev) => ev.type === 'pilotOut' && ev.id === e.id));
  assert.ok(!events.some((ev) => ev.type === 'pilotDown' && ev.id === e.id));
  assert.equal(sim.kills, kills);
  assert.equal(sim.pilotLog[e.pilot.id].downed, null);
});

test('at half its nerve the whole flight breaks off and jumps', () => {
  const { sim, ships } = fight({ size: 3, seed: 6 });
  const e = ships[1];
  e.dmg.shield = 0;
  e.dmg.hull = 1;
  e.dmg.regenTimer = 1e9;
  const from = e.flight.position.clone().add(new Vector3(0, e.radius + 4, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6, source: sim.player.id });
  const events = step(sim, 0.3);
  assert.ok(events.some((ev) => ev.type === 'flightBreaks'), 'the flight broke');
  events.push(...step(sim, 4.2));
  assert.equal(rivals(sim).length, 0);
  assert.equal(events.filter((ev) => ev.type === 'pilotOut').length, 2);
});

test("a rival's fire on your mates is halved, an ordinary enemy's is not", () => {
  const hit = (from) => {
    const { sim, ships } = fight({ size: 2, wing: 2, seed: 7 });
    const w = sim.wing[0], source = from === 'rival' ? ships[0].id : -1;
    const before = w.dmg.hull + w.dmg.shield;
    const at = w.flight.position.clone().add(new Vector3(0, w.radius + 2, 0));
    sim.projectiles.spawn({ pos: at, vel: new Vector3(0, -420, 0), damage: 10, owner: 'enemy', life: 1, radius: 0.6, source });
    for (let i = 0; i < 3 && before === w.dmg.hull + w.dmg.shield; i++) sim.step(DT, controls(sim));
    return before - (w.dmg.hull + w.dmg.shield);
  };
  const plain = hit('other'), theirs = hit('rival');
  assert.ok(plain > 0);
  assert.ok(Math.abs(theirs - plain * RIVAL_ON_MATE) < 0.2, `${theirs} of ${plain}`);
});

test('a flight fight is the same for the same seed', () => {
  const play = () => {
    const { sim } = fight({ size: 4, wing: 3, seed: 8 });
    step(sim, 10);
    return sim.enemies.map((e) => e.flight.position.toArray().map((v) => v.toFixed(3)).join()).join(';');
  };
  assert.equal(play(), play());
});
