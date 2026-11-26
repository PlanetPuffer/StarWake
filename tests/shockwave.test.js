// The shockwave (the Ironmaw's design, Reusable parts): a shell of its emitter's own numbers that hurts and shoves the
// player once as it passes them and, discharging, sets off every missile its shell passes, harmlessly. Tested on a
// stand-in emitter, not the Ironmaw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { JELLY_WAVE, ROLE_STATS, pulseClock, pulseGlow } from '../src/sim/ai.js';
import { DT, arena, controls } from './simkit.js';

const WAVE = Object.freeze({ max: 200, speed: 100, damage: 20, shove: 50, band: 3, discharge: true });

/** A still emitter (a stunned dart) `d` ahead of a still, mortal player, and the step function that holds them. */
function setup(d) {
  const sim = arena();
  sim.invincible = false;
  const p = sim.player.flight;
  const at = p.position.clone().add(new Vector3(0, 0, -d));
  const ship = sim.spawnEnemy('dart', at);
  ship.stun = 1e9;
  const hold = () => {
    p.position.set(0, 0, 0);
    p.velocity.set(0, 0, 0);
    ship.flight.position.copy(at);
    ship.flight.velocity.set(0, 0, 0);
  };
  p.position.set(0, 0, 0);
  at.set(0, 0, -d);
  hold();
  return { sim, ship, hold };
}

function runFor(sim, seconds, each) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

test('a wave of its own numbers grows at its speed to its max, hitting the player once for its damage and shoving them out', () => {
  const { sim, ship } = setup(150);
  sim.emitWave(ship, WAVE);
  const d = sim.player.dmg, before = d.hull + d.shield;
  let hits = 0, shoved = null;
  for (let i = 0; i < Math.round(2.5 / DT); i++) {
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { throttle: 0 }));
    const ev = sim.drainEvents();
    if (ev.some((e) => e.type === 'playerHit')) {
      hits++;
      shoved ??= sim.player.flight.velocity.clone();
    }
    sim.player.flight.position.set(0, 0, 0);
  }
  assert.equal(hits, 1, 'once');
  assert.ok(Math.abs(before - d.hull - d.shield - 20 * sim.difficulty.damage) < 1e-6, `took ${before - d.hull - d.shield}`);
  assert.ok(shoved.z > 40, `shoved out from the emitter (+z): ${shoved.z.toFixed(1)}`);
  assert.equal(sim.rings.length, 0, 'gone once grown to its max');
});

test('the shell event carries the wave\'s own reach and speed', () => {
  const { sim, ship } = setup(150);
  sim.emitWave(ship, WAVE);
  const ring = sim.drainEvents().find((e) => e.type === 'shockRing');
  assert.equal(ring.max, 200);
  assert.equal(ring.speed, 100);
});

test('a discharging wave sets off the missiles its shell passes, either side\'s, harmlessly, as it reaches each; a mine, flak and a glob in it stay', () => {
  const { sim, ship, hold } = setup(400);
  const near = (z) => ship.flight.position.clone().add(new Vector3(30, 0, z));
  const still = { vel: new Vector3(), damage: 50, life: 30, owner: 'enemy' };
  const mine = sim.ordnance.spawn({ ...still, kind: 'mine', pos: near(50), blast: 10, fuse: 5 });
  const flak = sim.ordnance.spawn({ ...still, kind: 'flak', pos: near(-40), blast: 10, fuse: 20 });
  const glob = sim.ordnance.spawn({ ...still, kind: 'glob', pos: near(40) });
  const theirs = sim.ordnance.spawn({ kind: 'missile', pos: near(20), vel: new Vector3(0, 0, 1), speed: 1, damage: 50, life: 30, owner: 'enemy' });
  const yours = sim.ordnance.spawn({ kind: 'missile', pos: near(-90), vel: new Vector3(0, 0, -1), speed: 1, damage: 50, life: 30, owner: 'player' });
  sim.emitWave(ship, WAVE);
  const before = sim.player.dmg.hull + sim.player.dmg.shield;
  const events = runFor(sim, 0.45, hold); // the shell at 45: past the near missile (about 36 off), short of the far one (about 95)
  assert.deepEqual([theirs.active, yours.active], [false, true], 'the nearer went off as the shell reached it; the farther not yet');
  events.push(...runFor(sim, 0.75, hold));
  assert.equal(yours.active, false, 'then the farther, yours');
  assert.deepEqual([mine.active, flak.active, glob.active], [true, true, true], 'not missiles');
  const pops = events.filter((e) => e.type === 'ordnanceHit' && e.targetId === null);
  assert.equal(pops.length, 2, 'each went off where it was');
  assert.equal(sim.player.dmg.hull + sim.player.dmg.shield, before, 'harmlessly: the player, 400 off, took nothing');
});

test('a wave that does not discharge leaves a missile it passes', () => {
  const { sim, ship, hold } = setup(400);
  const m = sim.ordnance.spawn({ kind: 'missile', pos: ship.flight.position.clone().add(new Vector3(30, 0, 60)), vel: new Vector3(0, 0, 1), speed: 1, damage: 50, life: 30, owner: 'enemy' });
  sim.emitWave(ship, { ...WAVE, discharge: false });
  runFor(sim, 1.2, hold);
  assert.equal(m.active, true);
});

test('the jelly and the ringfort keep the jelly\'s shell: 110 at 70, 12, shoving 35, and no discharge', () => {
  assert.deepEqual({ ...JELLY_WAVE }, { max: 110, speed: 70, damage: 12, shove: 35, band: 3, discharge: false });
  assert.equal(ROLE_STATS.jelly.wave, JELLY_WAVE);
  assert.equal(ROLE_STATS.ringfort.wave, JELLY_WAVE);
});

test('a pulse clock runs while it may pulse and fires every `every`; held, it waits a tell off and glows only before a pulse it will send', () => {
  const pulse = { every: 4, tell: 1 };
  const ai = { pulse: 4 };
  let fired = 0, t = 0;
  for (; t < 4.5; t += 0.1) if (pulseClock(ai, pulse, true, 0.1)) fired++;
  assert.equal(fired, 1, 'one pulse in 4.5 s');
  assert.ok(Math.abs(ai.pulse - 3.5) < 0.11, `its clock reset to every: ${ai.pulse}`);
  for (let i = 0; i < 100; i++) assert.equal(pulseClock(ai, pulse, false, 0.1), false, 'held, never');
  assert.ok(Math.abs(ai.pulse - 1) < 1e-9, 'held a tell off');
  assert.equal(pulseGlow(ai, pulse), 0, 'unlit at a tell off');
  ai.pulse = 0.25;
  assert.ok(Math.abs(pulseGlow(ai, pulse) - 0.75) < 1e-9, 'lit as its pulse comes');
});

test('a wave faster than its shell is thick still hits a player it passes in one step', () => {
  const { sim, ship, hold } = setup(40);
  const fast = { ...WAVE, speed: 3000, max: 300 }; // 50 a step, its shell (radius + band) far thinner
  sim.emitWave(ship, fast);
  const d = sim.player.dmg, before = d.hull + d.shield;
  runFor(sim, 0.2, hold);
  assert.equal(before - (d.hull + d.shield), WAVE.damage * sim.difficulty.damage);
});
