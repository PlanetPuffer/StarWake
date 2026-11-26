// The pulse drone's harness (docs/superpowers/specs/2026-11-26-small-machines-design.md, "Its harness"): a pulse
// drone screening a gunboat, at sector 5's damage scale (the first it comes in), against scripted pilots in a stock
// Wayfarer with a stock seeker, over six seeds. The gunboat is held still and silent so what gets through is the
// drone's: the missiles it pops, the waves it lands. The table is printed as the test's diagnostics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { difficulty } from '../src/sim/run.js';
import { DT, arena, controls } from './simkit.js';

const SECTOR = 5;
const SEEDS = [1, 2, 3, 4, 5, 6];
const FIGHT = 60;   // seconds a fight
const DEEP = 1e6;   // the player's hull, so they never die and every point lost is counted
const FAR = 250;    // the missiler and the kill-first pilot hold this far off the gunboat…
const CLOSE = 80;   // …the close pilot this far, inside the drone's wave
const STATS = ROLE_STATS.pulsedrone;

/**
 * One fight of `pilot` ('missiler', 'killfirst' or 'close') on `seed`: the player held `FAR` (or CLOSE) from a gunboat
 * that neither moves nor fires, its drone starting off to one side by the seed. What the pilot fired and what landed,
 * popped or hurt.
 */
function fight(pilot, seed) {
  const sim = arena({ secondaries: [{ id: 'seeker', level: 1 }, null, null] }, {}, seed);
  sim.difficulty = difficulty(SECTOR);
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = DEEP;
  const off = pilot === 'close' ? CLOSE : FAR;
  const wardAt = new Vector3(0, 0, -off);
  const ward = sim.spawnEnemy('gunboat', wardAt.clone());
  ward.dmg.hull = ward.dmg.hullMax = DEEP;
  ward.stun = 1e9;
  const side = seed % 2 ? 1 : -1;
  const drone = sim.spawnEnemy('pulsedrone', wardAt.clone().add(new Vector3(60 * side, 10 * (seed - 3.5), 40)));
  const seeker = sim.player.secondaries[0];
  const out = { fired: 0, landed: 0, popped: 0, hits: 0, pulses: 0, taken: 0, shove: 0, droneDown: null, firedAfter: 0, landedAfter: 0 };
  let holding = false;
  for (let t = 0; t < FIGHT; t += DT) {
    ward.flight.position.copy(wardAt);
    ward.flight.velocity.set(0, 0, 0);
    sim.player.flight.position.set(0, 0, 0);
    sim.player.flight.velocity.set(0, 0, 0);
    const before = d.hull + d.shield;
    const at = pilot === 'killfirst' && drone.alive ? drone.flight.position : ward.flight.position;
    const aimDir = at.clone().sub(sim.player.flight.position).normalize();
    const missiles = pilot !== 'close' && !(pilot === 'killfirst' && drone.alive);
    const released = holding && seeker.phase === 'locked';
    holding = missiles && seeker.charges > 0 && !released;
    sim.step(DT, controls(sim, { aimDir, secondary: holding, fire: !missiles }));
    for (const v of sim.drainEvents()) {
      if (v.type === 'missile' && v.owner === 'player') {
        out.fired++;
        if (out.droneDown !== null) out.firedAfter++;
      }
      if (v.type === 'ordnanceHit' && v.targetId === ward.id) {
        out.landed++;
        if (out.droneDown !== null) out.landedAfter++;
      }
      if (v.type === 'ordnanceHit' && v.targetId === null) out.popped++;
      if (v.type === 'shockRing' && v.id === drone.id) out.pulses++;
      if (v.type === 'playerHit') {
        out.hits++;
        out.shove = Math.max(out.shove, sim.player.flight.velocity.length());
      }
    }
    out.taken += Math.max(0, before - (d.hull + d.shield)); // what it lost this step (its shield refills between)
    if (out.droneDown === null && !drone.alive) out.droneDown = t;
  }
  return out;
}

/** Each pilot's fights over SEEDS, summed (droneDown averaged over the fights it fell in). */
function pilotRow(pilot) {
  const rows = SEEDS.map((s) => fight(pilot, s));
  const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
  const downs = rows.filter((r) => r.droneDown !== null).map((r) => r.droneDown);
  return {
    pilot, fights: rows.length, fired: sum('fired'), landed: sum('landed'), popped: sum('popped'), hits: sum('hits'), pulses: sum('pulses'),
    taken: sum('taken'), shove: Math.max(...rows.map((r) => r.shove)), firedAfter: sum('firedAfter'), landedAfter: sum('landedAfter'),
    downs: downs.length, droneDown: downs.length ? downs.reduce((a, b) => a + b, 0) / downs.length : null,
  };
}

const table = ['missiler', 'killfirst', 'close'].map(pilotRow);
const row = (pilot) => table.find((r) => r.pilot === pilot);

test('the table: sector 5, a minute a fight, six seeds (per fight)', (t) => {
  const per = (n, r) => (n / r.fights).toFixed(1);
  t.diagnostic('pilot      seekers  landed  popped  pulses  wave hits  taken/min  drone down');
  for (const r of table) {
    t.diagnostic(`${r.pilot.padEnd(10)} ${per(r.fired, r).padStart(7)} ${per(r.landed, r).padStart(7)} ${per(r.popped, r).padStart(7)} ${per(r.pulses, r).padStart(7)} ${per(r.hits, r).padStart(10)} ${per(r.taken, r).padStart(10)}  ${r.droneDown === null ? 'never' : `${r.droneDown.toFixed(1)} s`}`);
  }
  assert.equal(table.length, 3);
});

test('missiles are wasted: a missiler that never shoots the drone sees at least half its seekers popped', () => {
  const r = row('missiler');
  assert.ok(r.fired >= 6 * SEEDS.length, `fired ${r.fired}`);
  assert.ok(r.popped >= r.fired / 2, `popped ${r.popped} of ${r.fired}`);
  assert.equal(r.taken, 0, 'out of its reach, it takes nothing');
});

test('killing it first pays: guns bring it down fast, and then at least 80% of the seekers land', () => {
  const r = row('killfirst');
  assert.equal(r.downs, SEEDS.length, 'down in every fight');
  assert.ok(r.droneDown < 15, `down in ${r.droneDown.toFixed(1)} s on average`);
  assert.ok(r.firedAfter >= 6 * SEEDS.length, `fired ${r.firedAfter} after`);
  assert.ok(r.landedAfter >= 0.8 * r.firedAfter, `landed ${r.landedAfter} of ${r.firedAfter}`);
  assert.ok(r.landedAfter > row('missiler').landed, 'more land than the missiler lands');
});

test('close is costly: inside its wave the close pilot is hit at least once every two pulses, and shoved', () => {
  const r = row('close');
  assert.ok(r.pulses >= 10 * SEEDS.length, `pulses ${r.pulses}`);
  assert.ok(r.hits >= r.pulses / 2, `hit ${r.hits} times of ${r.pulses} pulses`);
  assert.ok(r.shove >= 0.9 * STATS.wave.shove, `shoved ${r.shove.toFixed(1)}`);
  const perHit = r.taken / r.hits;
  assert.ok(Math.abs(perHit - STATS.wave.damage * difficulty(SECTOR).damage) < 1e-6, `each hit ${perHit.toFixed(2)}`);
});
