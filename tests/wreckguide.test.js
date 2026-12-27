// The guide that leads ships through the dead ship (src/sim/wreckguide.js), and the two limits of its design: no more than
// 1 in 20 of a sector's enemies dead on its walls and none stuck in it for over 3 seconds, by sector and by whose space it
// is. tests/tools/wreckflight.mjs measures the same over more seeds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { deadShip } from '../src/gen/deadshipplan.js';
import { hullGap, hullOf, nearHull, shipHit, toLocal } from '../src/sim/boss.js';
import { createWreckGuide } from '../src/sim/wreckguide.js';
import { withinWreck } from '../src/sim/wreckinside.js';
import { flyWreck, wreckSim } from './wreckkit.js';
import { flightOf } from './flightkit.js';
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
      for (const e of sim.drainEvents()) if (e.type === 'shot' && e.id === foe.id && foe.led && sim.time - saw > 0.3) blind++;
      if (foe.flight.position.distanceTo(at) < 60 && saw === sim.time) came = sim.time;
    }
    assert.ok(came !== null, `seed ${seed}: it never came (${foe.flight.position.distanceTo(at).toFixed(0)} off)`);
    assert.equal(foe.dmg.hull, foe.dmg.hullMax, `seed ${seed}: it hit something`);
    assert.equal(blind, 0, `seed ${seed}: it fired at a wall`);
  }
});

test('a gunboat and any role as big wait outside for you, in sight of a hole, and none hits a wall', () => {
  for (const role of ['gunboat', 'tether', 'reaver', 'mimic']) for (const seed of [1, 2, 3, 4]) {
    const { sim, ship, step, world } = inTheHall({ seed, number: 8 }), local = new Vector3(), { ways } = ship.plan;
    for (const g of ship.guns) g.alive = false;
    const foe = sim.spawnEnemy(role, world(ways[seed % ways.length].outside.clone().multiplyScalar(1.6)), undefined, seed * 7919);
    foe.arrival = 0;
    if (role === 'mimic') Object.assign(foe, { hidden: false }).ai.mode = 'circle'; // awake
    let near = 0, last = 0;
    for (let i = 0; i < 60 / DT; i++) {
      step();
      sim.drainEvents();
      assert.ok(!withinWreck(ship.plan, toLocal(ship, foe.flight.position, local)), `${role}, seed ${seed}: in its halls after ${(i * DT).toFixed(1)} s`);
      if (i * DT < 40) continue;
      last++;
      if (ways.some((w) => world(w.outside).distanceTo(foe.flight.position) < 60)) near++;
    }
    assert.equal(foe.dmg.hull, foe.dmg.hullMax, `${role}, seed ${seed}: it hit something`);
    assert.ok(near > last * 0.9, `${role}, seed ${seed}: at a hole ${(100 * near / last).toFixed(0)}% of the time`);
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

test('pilots are led through it too: from outside, your wing and a rival pair come to you in it unhurt', () => {
  const flown = (options, call, theirs) => {
    const { sim, ship, at, step, world } = inTheHall({ side: 'compact', slot: 'rival1', ...options }), out = world(new Vector3(260, -230, options.seed % 2 ? 300 : -300));
    call(sim, out);
    for (let i = 0; i < 5 / DT; i++) step();
    const pilots = theirs(sim), came = new Set(), hull = pilots.map((s) => s.dmg.hull);
    pilots.forEach((s, i) => {
      s.flight.position.copy(out).add(new Vector3(0, 0, 30 * i));
      s.flight.velocity.setLength(40);
    });
    for (let i = 0; i < 30 / DT && came.size < pilots.length; i++) {
      step();
      for (const s of pilots) if (s.flight.position.distanceTo(at) < 90 && shipHit(ship, s.flight.position, at, 0, 1) === null) came.add(s);
    }
    assert.ok(pilots.length > 0);
    assert.equal(came.size, pilots.length, `seed ${options.seed}: ${came.size} of ${pilots.length} came`);
    assert.deepEqual(pilots.map((s) => s.dmg.hull), hull, `seed ${options.seed}: one hit something`);
  };
  for (const seed of [1, 4, 11]) flown({ seed }, (sim) => sim.callWing(), (sim) => [...sim.wing]);
  for (const seed of [3, 4, 7]) flown({ seed }, (sim, out) => sim.spawnFlight(flightOf('compact', 2, seed), out.clone()), (sim) => sim.enemies.filter((e) => e.role === 'rival'));
});

test('a wingman in it boosts to shake a leech off, and one with no foe still fires at what crosses its nose', () => {
  for (const seed of [1, 3]) { // 1.2 and 5.2 s when the guide held its boost
    const { sim, ship, step } = inTheHall({ side: 'compact', slot: 'open', seed });
    sim.callWing();
    for (let i = 0; i < 8 / DT; i++) step();
    const w = sim.wing[0], leech = sim.spawnEnemy('leech', w.flight.position.clone());
    assert.ok(nearHull(ship, w.flight.position, 0), `seed ${seed}: it is in the wreck`);
    leech.arrival = 0;
    leech.dmg.hull = leech.dmg.hullMax = w.dmg.hull = w.dmg.hullMax = 1e5;
    leech.ai.quarry = w;
    leech.ai.quarryT = 99;
    let on = 0;
    for (let i = 0; i < 6 / DT; i++) {
      step();
      if (leech.latch?.host === w) on += DT;
    }
    assert.ok(on > 0 && on < 1, `seed ${seed}: it rode ${on.toFixed(1)} s`);
  }
  const { sim, ship, at, step, world } = inTheHall({ side: 'compact', slot: 'open' }), guide = createWreckGuide(ship);
  sim.callWing();
  step();
  const w = sim.wing[0], c = { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: true };
  w.flight.position.copy(world(new Vector3(0, -140, 0)));
  for (const [foe, fires] of [[null, true], [sim.player, false]]) {
    w.mind.foe = foe;
    w.led = undefined;
    assert.equal(guide.lead(w, at, sim, c).fire, fires);
    assert.equal(w.led.seen, false, 'a wall between them');
  }
});

const flown = new Map();
/** The flights of `seeds` summed (flown once a set of `options`): `{ spawned, walls, stuck, stuckBy, taken (a second) }`. */
function flights(options, seeds = [1, 2]) {
  const key = JSON.stringify([options, seeds]);
  if (!flown.has(key)) flown.set(key, summed(seeds.map((seed) => flyWreck({ ...options, seed }))));
  return flown.get(key);
}
function summed(all) {
  const sum = (f) => all.reduce((n, r) => n + f(r), 0);
  const worst = all.reduce((a, b) => (b.stuck > a.stuck ? b : a));
  return { spawned: sum((r) => r.spawned), walls: sum((r) => r.walls.length), stuck: worst.stuck, stuckBy: worst.stuckBy, taken: sum((r) => r.taken) / sum((r) => r.seconds) };
}

// Whose ships they are: the rogues' in open space, a rival navy's in theirs, both navies' or the Bloom's beside one at a border.
const SPACES = [['compact', 'open'], ['compact', 'rival1'], ['hegemony', 'rival1'], ['compact', 'border'], [null, 'border'], ['bloom', 'rival1'], ['hegemony', 'open', 'wrecks'], ['compact', 'rival1', 'corona']];
for (const number of [4, 8, 12]) {
  test(`sector ${number}: chasing you through it, no more than 1 in 20 die on its walls and none is stuck for over 3 seconds, whoever they are`, () => {
    for (const [side, slot, environment = 'belt'] of SPACES) {
      const of = { side, slot, number, environment }, who = `${side ?? 'unaligned'}, ${slot}, ${environment}`;
      const none = (r) => assert.ok(r.stuck <= STUCK, `${who}: a ${r.stuckBy} stuck for ${r.stuck.toFixed(1)} s`);
      let r = flights(of);
      assert.ok(r.spawned > 60, `${who}: ${r.spawned} came`);
      none(r);
      // Under a hundred ships are too few to tell 1 in 60 (about what it is) from 1 in 20: over the limit, eight more flights are judged by it with them.
      if (r.walls > r.spawned * WALLS) none((r = flights(of, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])));
      assert.ok(r.walls <= r.spawned * WALLS, `${who}: ${r.walls} of ${r.spawned} died on its walls`);
    }
  });
}

// Its walls do stop shots, so it is some cover; what camping in it costs you is step 4's of the design, not the guide's.
test('it is no place to be safe in: what lands on you, flying through it or holding in its middle hall, beside the same in open space', () => {
  for (const [way, least] of [['through', 0.6], ['hiding', 0.4]]) {
    let inside = 0, open = 0;
    for (const number of [4, 8, 12]) {
      inside += flights({ side: 'compact', slot: 'rival1', number, environment: 'belt', way }).taken;
      open += flights({ side: 'compact', slot: 'rival1', number, environment: 'belt', way, wreck: false }).taken;
    }
    assert.ok(inside > open * least, `${way}: ${inside.toFixed(2)} against ${open.toFixed(2)}`);
  }
});
