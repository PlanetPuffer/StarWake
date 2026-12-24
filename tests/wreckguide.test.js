// The guide that leads ships through the dead ship (src/sim/wreckguide.js), and the two limits of its design: no more than
// 1 in 20 of a sector's enemies dead on its walls and none stuck in it for over 3 seconds, by sector and by whose space it
// is. tests/tools/wreckflight.mjs measures the same over more seeds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { deadShip } from '../src/gen/deadshipplan.js';
import { hullGap, hullOf, shipHit } from '../src/sim/boss.js';
import { createWreckGuide } from '../src/sim/wreckguide.js';
import { flyWreck, wreckSim } from './wreckkit.js';
import { DT, controls } from './simkit.js';

const WALLS = 1 / 20, STUCK = 3;

test('its points stand clear of the walls, and a ship can fly from any of them to any other', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const plan = deadShip(seed), wreck = { plan, hull: hullOf(plan), flight: { position: new Vector3(40, -30, 700), quaternion: new Quaternion().setFromAxisAngle(new Vector3(0.6, 0.8, 0), 0.9) } };
    const { points } = createWreckGuide(wreck), reached = new Set([0]), open = [0];
    for (const p of points) assert.ok(hullGap(wreck, p) > 14, `seed ${seed}: a point ${hullGap(wreck, p).toFixed(1)} from a wall`);
    while (open.length) {
      const a = open.pop();
      points.forEach((p, b) => { if (!reached.has(b) && shipHit(wreck, points[a], p, 8, 1) === null) { reached.add(b); open.push(b); } });
    }
    assert.equal(reached.size, points.length, `seed ${seed}`);
  }
});

/** `sim` with you held in the wreck's middle hall and its waves kept away. */
function inTheHall(options) {
  const { sim, ship } = wreckSim(options), world = (v) => v.clone().applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
  const at = world(ship.plan.pieces[4].middles[0]);
  sim.phaseTimer = Infinity;
  sim.invincible = true;
  const step = () => {
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
  };
  step();
  return { sim, ship, at, step, world };
}

test('a fighter outside it finds its way in to you, unhurt, and by it fires only as it sees you or has just lost you', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { sim, ship, at, step, world } = inTheHall({ seed });
    const foe = sim.spawnEnemy('strafer', world(new Vector3(260, -230, seed % 2 ? 300 : -300)));
    let came = null, blind = 0, saw = -Infinity;
    for (let i = 0; i < 40 / DT && came === null; i++) {
      step();
      if (shipHit(ship, foe.flight.position, at, 0, 1) === null) saw = sim.time;
      for (const e of sim.drainEvents()) if (e.type === 'shot' && e.owner === 'enemy' && foe.led && sim.time - saw > 0.3) blind++;
      if (foe.flight.position.distanceTo(at) < 60 && saw === sim.time) came = sim.time;
    }
    assert.ok(came !== null, `seed ${seed}: it never came (${foe.flight.position.distanceTo(at).toFixed(0)} off)`);
    assert.equal(foe.dmg.hull, foe.dmg.hullMax, `seed ${seed}: it hit something`);
    assert.equal(blind, 0, `seed ${seed}: it fired at a wall`);
  }
});

test('the same flight is flown the same way twice', () => {
  const trace = () => {
    const at = [];
    flyWreck({ seed: 5, seconds: 40, slot: 'rival1', watch: (sim, ship, i) => { if (i % 60 === 0) at.push(...sim.enemies.map((e) => e.flight.position.toArray())); } });
    return at;
  };
  assert.deepEqual(trace(), trace());
});

test('pilots are led through it too: your wing, and a rival flight', () => {
  const wing = flyWreck({ side: 'compact', slot: 'rival1', number: 4, seconds: 150, wing: true }), led = flyWreck({ side: 'compact', slot: 'rival1', number: 8, seconds: 60, flight: 4 });
  assert.ok(wing.mates >= 3, `${wing.mates} flew with you`);
  assert.deepEqual(wing.matesOnWalls, []);
  assert.equal(led.spawned, 4);
  assert.deepEqual(led.walls, []);
  assert.ok(led.stuck < STUCK, `one stood ${led.stuck.toFixed(1)} s`);
  assert.ok(led.inside > 0.2, `in its halls ${(100 * led.inside).toFixed(0)}% of the time`);
});

const flown = new Map();
/** Two flights summed (flown once a set of `options`): `{ spawned, walls, stuck, stuckBy, taken (a second) }`. */
function flights(options) {
  const key = JSON.stringify(options);
  if (!flown.has(key)) flown.set(key, summed([1, 2].map((seed) => flyWreck({ ...options, seed }))));
  return flown.get(key);
}
function summed(all) {
  const sum = (f) => all.reduce((n, r) => n + f(r), 0);
  const worst = all.reduce((a, b) => (b.stuck > a.stuck ? b : a));
  return { spawned: sum((r) => r.spawned), walls: sum((r) => r.walls.length), stuck: worst.stuck, stuckBy: worst.stuckBy, taken: sum((r) => r.taken) / sum((r) => r.seconds) };
}

// Whose ships they are: the rogues' in open space, a rival navy's in theirs, both navies' or the Bloom's beside one at a border.
const SPACES = [['compact', 'open'], ['compact', 'rival1'], ['hegemony', 'rival1'], ['compact', 'border'], [null, 'border'], ['bloom', 'rival1']];
for (const number of [4, 8, 12]) {
  test(`sector ${number}: chasing you through it, no more than 1 in 20 die on its walls and none is stuck for over 3 seconds, whoever they are`, () => {
    for (const [side, slot] of SPACES) {
      const r = flights({ side, slot, number }), who = `${side ?? 'unaligned'}, ${slot}`;
      assert.ok(r.spawned > 60, `${who}: ${r.spawned} came`);
      assert.ok(r.walls <= r.spawned * WALLS, `${who}: ${r.walls} of ${r.spawned} died on its walls`);
      assert.ok(r.stuck <= STUCK, `${who}: a ${r.stuckBy} stuck for ${r.stuck.toFixed(1)} s`);
    }
  });
}

test('it is no place to be safe in: a chase through it lands on you well over half of what one in open space does', () => {
  let inside = 0, open = 0;
  for (const number of [4, 8, 12]) {
    inside += flights({ side: 'compact', slot: 'rival1', number }).taken;
    open += flights({ side: 'compact', slot: 'rival1', number, wreck: false }).taken;
  }
  assert.ok(inside > open * 0.6, `${inside.toFixed(2)} against ${open.toFixed(2)}`);
});
