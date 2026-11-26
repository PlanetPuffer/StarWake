// The scavenger's harness (docs/superpowers/specs/2026-11-26-small-machines-design.md, PR 2): a scavenger in a field
// where chips keep falling, at sector 6's damage scale (the first it comes in), against scripted pilots in a stock
// Wayfarer, over six seeds. A chip falls every DROP_EVERY between the pilot and the scavenger, where a fight's kills
// would leave it. What it costs is counted twice: the chips it takes, and the hull its spit takes. The table is printed
// as the test's diagnostics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { difficulty } from '../src/sim/run.js';
import { DT, arena, controls } from './simkit.js';

const SECTOR = 6;
const SEEDS = [1, 2, 3, 4, 5, 6];
const FIGHT = 60;        // seconds a fight
const DEEP = 1e6;        // the pilot's hull, so it never dies and every point lost is counted
const START = -380;      // the scavenger starts this far ahead (z), off to the side by the seed
const DROP_EVERY = 5;    // a chip falls this often (from a second in)…
const DROP_NEAR = 120;   // …at least this far out from the pilot…
const DROP_FAR = 320;    // …and at most this far, toward the scavenger…
const DROP_SPREAD = 0.6; // …within this (radians) either way of the line to it
const CRUISE = 100;      // the racer and the hunter fly at this; the scavenger flies at most 75
const HUNT_OFF = 200;    // the hunter shoots from this far
const CLOSE = 140;       // the close pilot sits this far before the scavenger's nose, inside its spit's reach and cone
const STATS = ROLE_STATS.scavenger;

/**
 * One fight of `pilot` on `seed`:
 * - `idle`: holds still at the start and never shoots; it gathers only what drifts to it;
 * - `racer`: flies at CRUISE for the nearest chip and never shoots;
 * - `hunter`: closes to HUNT_OFF and guns the scavenger down, then gathers what is left;
 * - `close`: holds CLOSE before the scavenger's nose and never shoots: what its spit costs.
 */
function fight(pilot, seed) {
  const sim = arena({}, {}, seed);
  sim.difficulty = difficulty(SECTOR);
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = DEEP;
  const rng = createRng(seed).fork('scavenger harness');
  const scav = sim.spawnEnemy('scavenger', new Vector3(rng.range(-80, 80), rng.range(-30, 30), START));
  const pos = new Vector3(), vel = new Vector3();
  const out = { dropped: 0, taken: 0, gathered: 0, spilled: 0, spits: 0, hits: 0, lost: 0, held: 0, down: null };
  let next = 1;
  for (let t = 0; t < FIGHT; t += DT) {
    if (t >= next) {
      next += DROP_EVERY;
      const to = (scav.alive ? scav.flight.position : new Vector3(0, 0, START)).clone().sub(pos).normalize();
      const dir = to.applyAxisAngle(new Vector3(0, 1, 0), rng.range(-DROP_SPREAD, DROP_SPREAD));
      if (sim.addPickup('credits', pos.clone().addScaledVector(dir, rng.range(DROP_NEAR, DROP_FAR)), new Vector3())) out.dropped++;
      sim.drainEvents(); // its `drop` event is the harness's, not the fight's
    }
    let goal = null, aim = null;
    const fire = pilot === 'hunter' && scav.alive && pos.distanceTo(scav.flight.position) < HUNT_OFF + 40;
    if (pilot === 'racer' || (pilot === 'hunter' && !scav.alive)) {
      const drops = sim.pickups.filter((p) => p.alive);
      goal = drops.reduce((a, p) => (a && a.pos.distanceTo(pos) <= p.pos.distanceTo(pos) ? a : p), null)?.pos ?? null;
    } else if (pilot === 'hunter') {
      aim = scav.flight.position;
      goal = aim.clone().addScaledVector(pos.clone().sub(aim).normalize(), HUNT_OFF);
    } else if (pilot === 'close' && scav.alive) {
      pos.copy(scav.flight.position).addScaledVector(new Vector3(0, 0, -1).applyQuaternion(scav.flight.quaternion), CLOSE);
      aim = scav.flight.position;
    }
    vel.set(0, 0, 0);
    if (goal) {
      const way = goal.clone().sub(pos), left = way.length();
      if (left > 1e-6) vel.copy(way).multiplyScalar(Math.min(CRUISE, left / DT) / left);
      pos.addScaledVector(vel, DT);
    }
    sim.player.flight.position.copy(pos);
    sim.player.flight.velocity.copy(vel);
    const before = d.hull + d.shield;
    const held = scav.alive ? scav.ai.hoard.length : 0;
    const aimDir = aim ? aim.clone().sub(pos).normalize() : goal ? goal.clone().sub(pos).normalize() : new Vector3(0, 0, -1);
    sim.step(DT, controls(sim, { aimDir, fire }));
    out.lost += Math.max(0, before - (d.hull + d.shield)); // what it lost this step (its shield refills between)
    let chewed = 0;
    for (const v of sim.drainEvents()) {
      if (v.type === 'chew' && v.id === scav.id && v.drop) chewed++;
      if (v.type === 'pickup') out.gathered++;
      if (v.type === 'spew' && v.id === scav.id) out.spits++;
      if (v.type === 'playerHit') out.hits++;
    }
    out.taken += chewed;
    if (out.down === null && !scav.alive) {
      out.down = t;
      out.spilled = held + chewed; // what it held went back out as it died
    }
  }
  out.held = scav.alive ? scav.ai.hoard.length : 0;
  return out;
}

/** Each pilot's fights over SEEDS, summed (down averaged over the fights it fell in). */
function pilotRow(pilot) {
  const rows = SEEDS.map((s) => fight(pilot, s));
  const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
  const downs = rows.filter((r) => r.down !== null).map((r) => r.down);
  const keys = ['dropped', 'taken', 'gathered', 'spilled', 'spits', 'hits', 'lost', 'held'];
  return {
    pilot, fights: rows.length, ...Object.fromEntries(keys.map((k) => [k, sum(k)])),
    downs: downs.length, down: downs.length ? downs.reduce((a, b) => a + b, 0) / downs.length : null,
  };
}

const table = ['idle', 'racer', 'hunter', 'close'].map(pilotRow);
const row = (pilot) => table.find((r) => r.pilot === pilot);

test('the table: sector 6, a minute a fight, six seeds (per fight)', (t) => {
  const per = (n, r) => (n / r.fights).toFixed(1);
  t.diagnostic('pilot   chips  taken  gathered  spilled  held  spits  hits  hull lost  down');
  for (const r of table) {
    t.diagnostic(`${r.pilot.padEnd(7)} ${per(r.dropped, r).padStart(5)} ${per(r.taken, r).padStart(6)} ${per(r.gathered, r).padStart(9)}`
      + ` ${per(r.spilled, r).padStart(8)} ${per(r.held, r).padStart(5)} ${per(r.spits, r).padStart(6)} ${per(r.hits, r).padStart(5)}`
      + ` ${per(r.lost, r).padStart(10)}  ${r.down === null ? 'never' : `${r.down.toFixed(1)} s`}`);
  }
  assert.equal(table.length, 4);
});

test('left alone it takes the field: it fills its hoard to the brim in every fight, and the pilot gathers nothing', () => {
  const r = row('idle');
  assert.equal(r.taken, STATS.well.hold * SEEDS.length, `took ${r.taken}`);
  assert.equal(r.held, r.taken, 'and still holds it all');
  assert.equal(r.gathered, 0);
});

test('killing it pays it all back, once: the hunter downs it fast and gathers every chip that fell, never one more', () => {
  const r = row('hunter');
  assert.equal(r.downs, SEEDS.length, 'down in every fight');
  assert.ok(r.down < 10, `down in ${r.down.toFixed(1)} s on average`);
  assert.equal(r.gathered, r.dropped, `gathered ${r.gathered} of ${r.dropped}`);
  assert.equal(r.spilled, r.taken, 'what it took came back out');
  for (const p of table) assert.ok(p.gathered <= p.dropped, `${p.pilot} gathered ${p.gathered} of ${p.dropped}`);
});

test('racing it is costly: the racer beats it to most chips, but flies into its spit and loses the most hull', () => {
  const r = row('racer');
  assert.ok(r.gathered >= 0.8 * r.dropped, `gathered ${r.gathered} of ${r.dropped}`);
  for (const p of ['idle', 'close']) assert.ok(r.lost > row(p).lost, `lost ${r.lost.toFixed(0)} against ${p}'s ${row(p).lost.toFixed(0)}`);
});

test("before its nose its spit lands: the close pilot is hit at least once every two spits, each bolt the sim's damage", () => {
  const r = row('close');
  assert.ok(r.spits >= 10 * SEEDS.length, `spits ${r.spits}`);
  assert.ok(r.hits >= r.spits / 2, `hit ${r.hits} times of ${r.spits} spits`);
  const perHit = r.lost / r.hits;
  assert.ok(Math.abs(perHit - STATS.spew.damage * difficulty(SECTOR).damage) < 1e-6, `each hit ${perHit.toFixed(2)}`);
});
