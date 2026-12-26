// A capital ship in the sim (see src/sim/capital.js and docs/superpowers/specs/2026-11-26-capital-ships-design.md,
// PR 1): it jumps in over CAPITAL_ARRIVAL, crawls at a tenth of cruise and turns very slowly; its hull of solids pushes
// ships out (a crash as into rock) but leaves its ring gaps and hangar slots open; shots, missiles and the lance stop
// on it; NPCs steer round it; nothing targets or hurts it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { CAPITAL_ARRIVAL, CAPITAL_GRIND, CAPITAL_SPEED, CAPITAL_TURN, CAPITAL_TURN_BACK, createCapital, hullAvoidance, stepCapital } from '../src/sim/capital.js';
import { EVENT_TYPES, createSim } from '../src/sim/world.js';
import { FLIGHT_DEFAULTS, forwardOf } from '../src/sim/flight.js';
import { hullBounds, hullGap, hullPoint, solidContact } from '../src/sim/boss.js';
import { lanePoint } from '../src/sim/finisher.js';
import { createRng } from '../src/core/rng.js';
import { MERIDIAN } from '../src/gen/capitalplan.js';
import { DT, arena, controls, openSpace, run } from './simkit.js';

const ARRIVAL_STEPS = Math.round(CAPITAL_ARRIVAL / DT);
const typed = (events, type) => events.filter((e) => e.type === type);
const AT = new Vector3(0, 0, -700);
const ALONG = new Quaternion(); // its nose along -Z: its own frame is the world's, offset

/** An arena in open space (see simkit's openSpace) with the Meridian carrier at AT, arrived. */
function withCapital(seed = 5) {
  const sim = openSpace(arena({}, {}, seed));
  const cap = sim.warpCapital(AT, ALONG);
  run(sim, CAPITAL_ARRIVAL + DT, () => controls(sim));
  return { sim, cap };
}

/** The point `local` of the capital's own frame in the world. */
const at = (cap, local) => hullPoint(cap, new Vector3(...local), new Vector3());

/** Put the player at `local` of the capital's frame, nose along world `dir`, moving along it at `speed`. */
function placePlayer(sim, cap, local, dir, speed) {
  const f = sim.player.flight;
  f.position.copy(at(cap, local));
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), dir.clone().normalize());
  f.velocity.copy(dir).normalize().multiplyScalar(speed);
}
const health = (sim) => sim.player.dmg.hull + sim.player.dmg.shield;

/** A bolt of `owner` from `pos` at `vel`: its slot in the pool. */
function fire(sim, pos, vel, owner) {
  sim.projectiles.spawn({ pos, vel, damage: 10, owner, life: 1, radius: 0.6 });
  let slot = null;
  sim.projectiles.forEachActive((b) => { if (b.pos.equals(pos) && b.vel.equals(vel)) slot = b; });
  return slot;
}

test('it jumps in over CAPITAL_ARRIVAL, says so as it starts and as it arrives, never on a surface', () => {
  const sim = arena();
  const cap = sim.warpCapital(AT, ALONG);
  assert.deepEqual(typed(sim.drainEvents(), 'capitalIn').map((e) => e.id), [cap.id]);
  assert.equal(cap.arrival, CAPITAL_ARRIVAL);
  assert.ok(CAPITAL_ARRIVAL > 0.8, 'longer than a boss, for its size');
  assert.equal(typed(run(sim, (ARRIVAL_STEPS - 1) * DT, () => controls(sim)), 'capitalArrived').length, 0);
  assert.deepEqual(typed(run(sim, DT, () => controls(sim)), 'capitalArrived').map((e) => e.id), [cap.id]);
  assert.equal(cap.arrival, 0);
  assert.ok(EVENT_TYPES.includes('capitalIn') && EVENT_TYPES.includes('capitalArrived'), 'both events registered');
  const surface = createSim({ seed: 1, surface: { biome: 'desert' } });
  assert.equal(surface.warpCapital(new Vector3(0, 200, 0), ALONG), null);
});

test('it is no enemy: it has no health, no foe list holds it, nothing can target it', () => {
  const { sim, cap } = withCapital();
  assert.equal(cap.dmg, undefined);
  assert.ok(!sim.enemies.includes(cap));
  for (const side of ['player', 'enemy', 'wing']) assert.ok(!sim.foesOf(side).includes(cap), side);
});

test('it crawls at a tenth of cruise along a straight line, and turns back from the edge no faster than CAPITAL_TURN', () => {
  assert.equal(CAPITAL_SPEED, FLIGHT_DEFAULTS.maxSpeed / 10);
  const { sim, cap } = withCapital();
  const from = cap.flight.position.clone();
  run(sim, 10, () => controls(sim));
  assert.ok(Math.abs(cap.flight.position.distanceTo(from) - CAPITAL_SPEED * 10) < 1e-6);
  assert.ok(cap.flight.position.x === from.x && cap.flight.position.y === from.y, 'straight on');

  const edge = arena();
  const out = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2); // nose along +X
  const far = edge.warpCapital(new Vector3(edge.plan.arena - 300, 0, 0), out);
  const before = forwardOf(far.flight.quaternion, new Vector3());
  run(edge, 10, () => controls(edge));
  const after = forwardOf(far.flight.quaternion, new Vector3());
  const turned = before.angleTo(after);
  assert.ok(turned > 0, 'it turns for the centre');
  assert.ok(turned <= CAPITAL_TURN * 10 + 1e-6, `turned ${turned}`);
  assert.ok(after.x < before.x, 'toward the centre');
});

test('flying into its hull pushes the ship out and hurts as a crash into rock does', () => {
  const { sim, cap } = withCapital();
  sim.invincible = false;
  const hp = health(sim);
  placePlayer(sim, cap, [95, 0, -310], new Vector3(-1, 0, 0), 60); // at the fore block's flank (x 80)
  run(sim, 1, () => controls(sim, { throttle: 1 }));
  assert.ok(health(sim) < hp, 'the crash hurt');
  assert.ok(hullGap(cap, sim.player.flight.position) >= sim.player.radius * 0.8 - 1e-6, 'pushed back out');
});

test('it flies down the slot under its shells\' lips untouched', () => {
  const { sim, cap } = withCapital();
  sim.invincible = false;
  const hp = health(sim);
  const { pos } = MERIDIAN.shells[1].coupling, [x, y] = lanePoint(MERIDIAN, pos[2], new Vector3()).toArray();
  placePlayer(sim, cap, [x, y, pos[2] - 60], new Vector3(0, 0, 1), 60);
  const events = run(sim, 2, () => controls(sim, { throttle: 1 }));
  const local = sim.player.flight.position.clone().sub(cap.flight.position);
  assert.ok(local.z > pos[2] + 30, `past its coupling: z ${local.z.toFixed(1)}`);
  assert.ok(Math.abs(local.y - y) < 0.5 && Math.abs(local.x - x) < 0.5, 'never pushed');
  assert.equal(health(sim), hp);
  assert.equal(typed(events, 'hit').length, 0);
});

test('it flies into a hangar slot untouched, all the way to its back wall', () => {
  const { sim, cap } = withCapital();
  sim.invincible = false;
  const hp = health(sim);
  const bay = MERIDIAN.bays.find((b) => b.open[0] > 0);
  const open = new Vector3(...bay.open), back = bay.center[0] - bay.half[0];
  placePlayer(sim, cap, [bay.center[0] + 50, bay.center[1], bay.center[2]], open.clone().negate(), 20);
  let deepest = Infinity;
  for (let i = 0; i < 3 / DT; i++) {
    sim.step(DT, controls(sim, { throttle: 0.3 }));
    const x = sim.player.flight.position.x - cap.flight.position.x;
    deepest = Math.min(deepest, x);
    if (x < back + sim.player.radius + 2) break; // at its back wall
    assert.equal(health(sim), hp, `touched at x ${x.toFixed(1)}`);
  }
  assert.ok(deepest < back + sim.player.radius + 2, `reached x ${deepest.toFixed(1)}`);
});

test('while it is still jumping in nothing touches it: ships and shots pass through its picture', () => {
  const sim = arena();
  const cap = sim.warpCapital(AT, ALONG);
  sim.drainEvents();
  placePlayer(sim, cap, [0, 0, -310], new Vector3(0, 0, -1), 0); // inside its fore block
  const inside = sim.player.flight.position.clone();
  sim.step(DT, controls(sim));
  assert.ok(sim.player.flight.position.distanceTo(inside) < 1, 'not pushed out');
  const b = fire(sim, at(cap, [120, 0, -310]), new Vector3(-900, 0, 0), 'player');
  sim.step(DT, controls(sim));
  assert.ok(b.active, 'the bolt flies on');
});

test('a player bolt, an enemy bolt and a missile stop on its hull; a bolt down the slot under its lips flies on', () => {
  const { sim, cap } = withCapital();
  sim.player.flight.position.set(0, 600, 0);
  const bolt = fire(sim, at(cap, [120, 0, -310]), new Vector3(-900, 0, 0), 'player');
  const enemy = fire(sim, at(cap, [-120, 0, 320]), new Vector3(900, 0, 0), 'enemy');
  const through = fire(sim, at(cap, [150, 0, -40]), new Vector3(0, 0, 900), 'player');
  const m = sim.ordnance.spawn({ kind: 'missile', pos: at(cap, [60, 170, 250]), vel: new Vector3(0, -95, 0), damage: 18, life: 6, turnRate: 0, speed: 95, target: null, targetId: -1, owner: 'player', source: -1 });
  const gapped = [];
  const events = run(sim, 0.5, () => {
    if (through.active) gapped.push(through.pos.clone().sub(cap.flight.position).z);
    return controls(sim);
  });
  assert.ok(!bolt.active && !enemy.active, 'the bolts stop');
  assert.ok(Math.max(...gapped) > 40, 'the bolt down the slot passed the middle shell');
  assert.ok(typed(events, 'hit').some((e) => e.targetId === null), 'a puff where one struck');
  assert.ok(!m.active, 'the missile goes off on it');
  assert.ok(typed(events, 'ordnanceHit').length >= 1);
});

test('the avoidance the enemies and the wing steer by feels its solids, not a sphere round it', () => {
  const { sim, cap } = withCapital();
  const dart = sim.spawnEnemy('dart', at(cap, [160, 0, -310]));
  dart.flight.velocity.set(-60, 0, 0); // at its flank
  const push = hullAvoidance(dart, cap, 2, 14, 4, new Vector3());
  assert.ok(push.length() > 0.1, 'pushed off the hull ahead');
  assert.ok(Math.abs(push.x) < 1e-6, 'across its path, not back');
  dart.flight.position.copy(at(cap, [165, -4, -60]));
  dart.flight.velocity.set(0, 0, 60); // down the slot past the middle shell
  assert.equal(hullAvoidance(dart, cap, 2, 14, 4, new Vector3()).length(), 0, 'the slot is open');
  dart.flight.position.copy(at(cap, [0, 0, -1200]));
  assert.equal(hullAvoidance(dart, cap, 2, 14, 4, new Vector3()).length(), 0, 'far off: nothing');
});

test('a dart bound straight for the wall between two shelves of a capital, or a bay in it, turns along the hull and never meets it', () => {
  for (const design of ['meridian', 'bastion']) for (const z of [-184, -140, -91, -40, 0, 40, 91, 140, 179]) {
    const sim = openSpace(arena()), cap = sim.warpCapital(AT, ALONG, design);
    run(sim, CAPITAL_ARRIVAL + DT, () => controls(sim));
    const [, y] = cap.plan.bays[0].center, dart = sim.spawnEnemy('dart', at(cap, [440, y, z]));
    dart.flight.velocity.set(-70, 0, 0);
    dart.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(-1, 0, 0));
    for (let i = 0; i < 8 / DT && dart.alive; i++) {
      sim.player.flight.position.copy(at(cap, [-700, y, z])); // far beyond it
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      sim.drainEvents();
      assert.ok(hullGap(cap, dart.flight.position) > dart.radius * 0.8 + 0.05, `${design}: a dart at z ${z} met the hull`);
    }
    assert.ok(dart.alive);
  }
});

test('a dart flying at the player beyond it steers round its hull', () => {
  const { sim, cap } = withCapital();
  sim.player.flight.position.copy(at(cap, [-400, 0, -130]));
  const dart = sim.spawnEnemy('dart', at(cap, [300, 0, -130]));
  let touches = 0;
  for (let i = 0; i < 8 / DT; i++) {
    sim.player.flight.position.copy(at(cap, [-400, 0, -130]));
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (dart.alive && hullGap(cap, dart.flight.position) < dart.radius * 0.8 + 0.05) touches++;
  }
  assert.equal(touches, 0, `the dart touched the hull on ${touches} steps`);
});

test('it is deterministic and draws from no stream', () => {
  const a = withCapital(9), b = withCapital(9), plain = arena({}, {}, 9);
  for (const s of [a.sim, b.sim, plain]) s.spawnEnemy('dart', new Vector3(300, 0, -300));
  run(plain, CAPITAL_ARRIVAL + DT, () => controls(plain));
  for (const s of [a.sim, b.sim, plain]) run(s, 4, () => controls(s));
  assert.ok(a.cap.flight.position.equals(b.cap.flight.position));
  assert.ok(a.sim.enemies[0].flight.position.equals(b.sim.enemies[0].flight.position));
  assert.equal(a.sim.rng.int(0, 1e9), plain.rng.int(0, 1e9), 'the sim stream is where it would be without it');
});

test('once it has arrived it breaks the rocks it meets, as a boss does, within CAPITAL_GRIND', () => {
  const sim = createSim({ seed: 3, environment: 'belt' });
  sim.invincible = true;
  const rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity && !a.satellite && a.radius < 20);
  sim.warpCapital(rock.pos.clone(), ALONG); // the rock in its spine
  run(sim, CAPITAL_ARRIVAL - 0.2, () => controls(sim));
  assert.ok(rock.alive, 'untouched while it jumps in');
  run(sim, 0.2 + CAPITAL_GRIND + DT, () => controls(sim));
  assert.equal(rock.alive, false);
});

/** Every corner of `cap`'s hull's bounding box, in the world. */
const corners = (cap) => {
  const { min, max } = cap.hull, out = [];
  for (let i = 0; i < 8; i++) out.push(hullPoint(cap, new Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z), new Vector3()));
  return out;
};

test('turning back from the edge, every part of it stays inside a normal 1,600 arena, whichever way it heads out', () => {
  const boundary = 1600, from = boundary - CAPITAL_TURN_BACK;
  for (const off of [0, 30, 60, 89]) {
    const heading = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2 + (off * Math.PI) / 180); // nose along +X, turned `off` toward -Z
    const cap = createCapital(1, MERIDIAN, new Vector3(from, 0, 0), heading);
    let most = 0;
    for (let t = 0; t < 600; t += DT) {
      stepCapital(cap, DT, boundary);
      for (const c of corners(cap)) most = Math.max(most, c.length());
    }
    assert.ok(most <= boundary, `heading out ${off}° off the radial, its hull reaches ${most.toFixed(0)}`);
  }
});

test('two of them keep a 2,600 battle arena, with room between them to fight', () => {
  const boundary = 2600;
  const a = createCapital(1, MERIDIAN, new Vector3(0, 0, -600), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2));
  const b = createCapital(2, MERIDIAN, new Vector3(0, 0, 600), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2));
  let nearest = Infinity, most = 0;
  for (let t = 0; t < 300; t += DT) {
    for (const cap of [a, b]) stepCapital(cap, DT, boundary);
    for (const [p, q] of [[a, b], [b, a]]) for (const c of corners(p)) {
      most = Math.max(most, c.length());
      nearest = Math.min(nearest, hullGap(q, c));
    }
  }
  assert.ok(most <= boundary, `a hull reaches ${most.toFixed(0)}`);
  assert.ok(nearest >= 600, `their hulls come within ${nearest.toFixed(0)}`);
});

test('its hull\'s bounds in the world hold every corner of its own box, however it is turned', () => {
  const { cap } = withCapital();
  cap.flight.quaternion.setFromAxisAngle(new Vector3(1, 2, 0.5).normalize(), 0.9);
  const min = new Vector3(), max = new Vector3();
  hullBounds(cap, min, max);
  for (const c of corners(cap)) for (const k of ['x', 'y', 'z']) assert.ok(c[k] >= min[k] - 1e-9 && c[k] <= max[k] + 1e-9);
  assert.ok(max.x - min.x < 2 * cap.hull.reach, 'tighter than its reach each way');
});

test('a ship pushed out of one solid of a hull into the next is pushed out of that one too', () => {
  const { sim, cap } = withCapital();
  const f = sim.player.flight, minD = sim.player.radius * 0.8, rng = createRng(4).fork('push'), n = new Vector3(); // world.js COLLIDE_SCALE
  /** Where the pushes, in the hull's order, leave a ship at `from`: each solid felt from where the last left it, or (`stale`) passed over by where it began. */
  const pushed = (from, stale) => {
    const p = from.clone();
    let times = 0;
    for (const s of cap.hull.solids) {
      if (stale && solidContact(cap, s, from, n, minD) === Infinity) continue;
      const gap = solidContact(cap, s, p, n, minD);
      if (gap >= minD) continue;
      p.addScaledVector(n, minD - gap);
      times++;
    }
    return { p, times };
  };
  let tried = 0;
  const { min, max } = cap.hull;
  for (let i = 0; i < 40000 && tried < 12; i++) {
    const from = at(cap, [rng.range(min.x, max.x), rng.range(min.y, max.y), rng.range(min.z, max.z)]);
    const right = pushed(from, false), wrong = pushed(from, true);
    if (right.times < 2 || right.p.distanceTo(wrong.p) < 3) continue;
    tried++;
    f.position.copy(from);
    f.velocity.copy(cap.flight.velocity);
    sim.step(DT, { ...controls(sim), throttle: 0 });
    assert.ok(f.position.distanceTo(right.p) < 1.5, `left ${f.position.distanceTo(right.p).toFixed(2)} from where its pushes put it`);
  }
  assert.ok(tried >= 6, `${tried} such places`);
});
