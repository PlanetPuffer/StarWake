// Close calls (space events design §3): passing just off a hull without touching it gives back boost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { shipGap } from '../src/sim/boss.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { CLOSE } from '../src/sim/closecall.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { aboard } from './landingkit.js';
import { trapSim } from './snarekit.js';
import { DT, arena, controls, openSpace } from './simkit.js';

const RIDE = 0.8; // world.js COLLIDE_SCALE
const BOOST = 150;

/** An empty field with the player at full boost, its gauge half full so a refill shows. */
function flying(seed = 5) {
  const sim = openSpace(arena({}, {}, seed));
  sim.player.flight.boost = 50;
  return sim;
}

/** The point `ahead` of the player and `right` of its line. */
function off(sim, ahead, right) {
  const f = sim.player.flight;
  return forwardOf(f.quaternion, new Vector3()).multiplyScalar(ahead).add(f.position).addScaledVector(rightOf(f.quaternion, new Vector3()), right);
}

/** A rock of `radius` standing `gap` off your hull as you go by, `ahead` of you. */
function rock(sim, gap, { radius = 10, ahead = 60, side = 1, ...more } = {}) {
  const o = { pos: off(sim, ahead, side * (gap + radius + sim.player.radius * RIDE)), radius, hp: 100, hpMax: 100, alive: true, ...more };
  sim.obstacleGrid.insert(o, o.pos, o.radius);
  return o;
}

/** `seconds` flown straight at `speed` (held there without burning the gauge); `each(i)` before every step. Returns the close calls. */
function fly(sim, seconds, { speed = BOOST, each = () => {} } = {}) {
  const f = sim.player.flight, calls = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    forwardOf(f.quaternion, f.velocity).multiplyScalar(speed);
    each(i);
    sim.step(DT, controls(sim, { throttle: 1 }));
    calls.push(...sim.drainEvents().filter((e) => e.type === 'closeCall'));
  }
  return calls;
}

/** What the gauge holds after `seconds` of flying, with and without the thing `put` sets up. */
function gained(put, seconds = 1.5, opts) {
  const bare = flying(), with_ = flying();
  fly(bare, seconds, opts);
  put(with_);
  const calls = fly(with_, seconds, opts);
  return { calls, back: with_.player.flight.boost - bare.player.flight.boost };
}

test('a rock passed 8 units off the hull gives back 15 boost; 9 units off gives nothing', () => {
  const near = gained((sim) => rock(sim, 7.9));
  assert.equal(near.calls.length, 1);
  assert.equal(near.calls[0].kind, 'rock');
  assert.ok(near.calls[0].side > 0.5, `on the right: ${near.calls[0].side}`);
  assert.ok(Math.abs(near.back - CLOSE.back) < 1e-6, `${near.back}`);
  assert.equal(gained((sim) => rock(sim, 9)).calls.length, 0);
});

test('the side is the side it passed on', () => {
  assert.ok(gained((sim) => rock(sim, 5, { side: -1 })).calls[0].side < -0.5);
});

/** How far `o` still lies ahead of you. */
function ahead(sim, o) {
  return o.pos.clone().sub(sim.player.flight.position).dot(forwardOf(sim.player.flight.quaternion, new Vector3()));
}

test('it pays 0.35 s after you pass, and not if you touch it in between', () => {
  const at = (touchAfter = null) => {
    const sim = flying(), o = rock(sim, 4);
    let passed = null, paid = null;
    for (let i = 0; i < 90; i++) {
      if (passed === null && ahead(sim, o) <= 0) passed = sim.time;
      if (passed !== null && touchAfter !== null && sim.time - passed >= touchAfter) {
        o.pos.copy(sim.player.flight.position); // you meet it after all
        touchAfter = null;
      }
      if (fly(sim, DT).length > 0) paid = sim.time - passed;
    }
    return paid;
  };
  assert.ok(at() >= CLOSE.clean && at() < CLOSE.clean + 0.1, `${at()}`);
  assert.equal(at(0.2), null);
});

test('a touch pays nothing', () => {
  assert.equal(gained((sim) => rock(sim, -1)).calls.length, 0);
});

test('a small rock, or one passed at cruising speed, is no close call', () => {
  assert.equal(gained((sim) => rock(sim, 4, { radius: 5 })).calls.length, 0);
  assert.equal(gained((sim) => rock(sim, 4), 3, { speed: 60 }).calls.length, 0);
  assert.equal(gained((sim) => rock(sim, 4), 3, { speed: CLOSE.speed * 60 + 1 }).calls.length, 1);
});

test('a hulk of many spheres is one thing', () => {
  const { calls } = gained((sim) => {
    const whole = {};
    for (const ahead of [60, 100, 140]) rock(sim, 4, { radius: 3, ahead, hp: Infinity, whole });
  }, 2);
  assert.equal(calls.length, 1);
});

test('the same rock pays once in 20 s', () => {
  const sim = flying(), o = rock(sim, 4);
  const home = sim.player.flight.position.clone();
  const passAgain = () => {
    sim.player.flight.position.copy(home);
    return fly(sim, 1.5).length;
  };
  assert.equal(passAgain(), 1);
  assert.equal(passAgain(), 0);
  sim.time += CLOSE.again;
  assert.equal(passAgain(), 1);
  assert.ok(o.alive);
});

test('nothing pays within 0.8 s of the last', () => {
  const two = (apart) => gained((sim) => {
    rock(sim, 4, { ahead: 60 });
    rock(sim, 4, { ahead: 60 + apart * BOOST, side: -1 });
  }, 2.5).calls.length;
  assert.equal(two(0.5), 1);
  assert.equal(two(1.1), 2);
});

test('circling one rock for two minutes never adds up to endless boost', () => {
  const sim = flying(), f = sim.player.flight, home = f.position.clone();
  const o = rock(sim, 4, { ahead: 0, radius: 40 }), at = o.pos.clone(), right = rightOf(f.quaternion, new Vector3());
  // out of range and back beside it at boost speed, over and over: each time is another pass
  const calls = fly(sim, 120, {
    each: (i) => {
      f.position.copy(home);
      o.pos.copy(at).addScaledVector(right, 25 * (1 - Math.cos(i * DT * 3)));
    },
  });
  assert.ok(calls.length >= 1 && calls.length <= 120 / CLOSE.again + 1, `${calls.length} paid in 120 s`);
});

test('a ship you close at 100 units a second pays; one you drift past does not', () => {
  const park = (sim) => {
    const e = sim.spawnEnemy('dart', off(sim, 60, 0));
    e.flight.position.copy(off(sim, 60, 4 + (e.radius + sim.player.radius) * RIDE));
    e.stun = 100;
    const at = e.flight.position.clone();
    return () => {
      e.flight.position.copy(at);
      e.flight.velocity.set(0, 0, 0);
    };
  };
  const passing = (speed) => {
    const sim = flying(), hold = park(sim);
    return fly(sim, 120 / speed, { speed, each: hold });
  };
  assert.deepEqual(passing(BOOST).map((c) => c.kind), ['ship']);
  assert.equal(passing(CLOSE.closing - 10).length, 0);
});

test("a capital ship's whole hull, its guns with it, is one thing", () => {
  const sim = flying(), home = new Vector3(0, 0, -900), level = sim.player.flight.quaternion.clone().identity();
  const cap = sim.warpCapital(home, level, 'meridian', { parts: true });
  fly(sim, CAPITAL_ARRIVAL + DT, { speed: 0 });
  const own = sim.player.radius * RIDE, long = cap.plan.length, f = sim.player.flight;
  const least = (x) => {
    let gap = Infinity;
    const p = new Vector3();
    for (let z = -long; z <= long; z += 1) {
      p.set(x, 0, home.z + z);
      for (const s of [cap, ...sim.enemies]) gap = Math.min(gap, shipGap(s, p, RIDE) - own);
    }
    return gap;
  };
  let x = long;
  while (least(x) > 5) x -= 0.5;
  f.position.set(x, 0, home.z + long);
  f.quaternion.identity();
  f.boost = 50;
  const calls = fly(sim, (2 * long) / BOOST, {
    each: () => {
      cap.flight.position.copy(home);
      cap.flight.velocity.set(0, 0, 0);
    },
  });
  assert.deepEqual(calls.map((c) => c.kind), ['hull']);
  assert.ok(calls[0].side < -0.3, `on the left: ${calls[0].side}`);
});

test('your own wingman flying past you is no close call', () => {
  const sim = flying();
  const [w] = sim.callWing({ elite: false });
  const at = off(sim, 60, 4 + (w.radius + sim.player.radius) * RIDE);
  assert.equal(fly(sim, 1, { each: () => {
    w.arrival = 0;
    w.flight.position.copy(at);
    w.flight.velocity.set(0, 0, 0);
  } }).length, 0);
});

test('a missile after you that misses pays; one that hits does not', () => {
  const shot = (right) => {
    const sim = flying();
    sim.invincible = true;
    const pos = off(sim, 80, right);
    sim.ordnance.spawn({ kind: 'missile', pos, vel: forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(-100), damage: 1, life: 4, owner: 'enemy', target: sim.player, targetId: sim.player.id, turnRate: 0, speed: 100 });
    return fly(sim, 1.5);
  };
  const hull = flying().player.radius;
  assert.deepEqual(shot(hull + 5).map((c) => c.kind), ['missile']);
  assert.equal(shot(0).length, 0);
});

test('what only appears beside you and leaves is no close call', () => {
  const sim = flying(), f = sim.player.flight, o = rock(sim, 4, { ahead: 0 }), right = rightOf(f.quaternion, new Vector3());
  const home = f.position.clone();
  assert.equal(fly(sim, 1, { each: () => {
    f.position.copy(home);
    o.pos.addScaledVector(right, 0.3);
  } }).length, 0);
});

test("a launch out of your own capital's bay is no close call", () => {
  for (const side of ['compact', 'hegemony']) {
    const { sim } = aboard(side);
    sim.drainEvents();
    assert.equal(sim.launch(), true);
    const events = [];
    for (let i = 0; i < 180; i++) {
      sim.step(DT, controls(sim, { throttle: 1, boost: i > 30 }));
      events.push(...sim.drainEvents().filter((e) => e.type === 'closeCall'));
    }
    assert.deepEqual(events, [], side);
  }
});

test("flying into a leviathan's head or body is a touch, though it pushes you off at its full size", () => {
  for (const part of ['head', 'coil']) {
    const sim = flying(), f = sim.player.flight;
    sim.invincible = true;
    const boss = sim.spawnBoss(off(sim, 600, 0), 'leviathan');
    boss.arrival = 0;
    boss.stun = 1000;
    for (let i = 0; i < 30; i++) sim.step(DT, controls(sim));
    sim.drainEvents();
    const b = part === 'head' ? boss : boss.parts.find((q) => q.role === 'coil' && q.alive);
    const full = b.radius + sim.player.radius * RIDE;
    // straight across it, a graze inside its size
    const at = b.flight.position.clone().addScaledVector(rightOf(f.quaternion, new Vector3()), -(full - 0.6))
      .addScaledVector(forwardOf(f.quaternion, new Vector3()), -40);
    f.position.copy(at);
    const calls = fly(sim, 0.9, { each: () => { boss.stun = 1000; } });
    assert.deepEqual(calls.filter((c) => c.kind === 'ship'), [], part);
  }
});

test('a missile still coming at you is not missed, though you draw away from it', () => {
  const sim = flying(), f = sim.player.flight, r = sim.player.radius;
  sim.invincible = true;
  const pos = off(sim, -40, r + 4);
  sim.ordnance.spawn({ kind: 'missile', pos, vel: forwardOf(f.quaternion, new Vector3()).multiplyScalar(95), damage: 1, life: 8, owner: 'enemy', target: sim.player, targetId: sim.player.id, turnRate: 0, speed: 95 });
  let fled = false;
  const calls = fly(sim, 3, {
    speed: 60,
    each: () => {
      fled ||= sim.ordnance.homingOn(sim.player, []).some((o) => o.pos.distanceTo(f.position) < r + 7);
      if (fled) forwardOf(f.quaternion, f.velocity).multiplyScalar(150);
    },
  });
  assert.ok(fled, 'it came near enough');
  assert.equal(calls.length, 0);
});

test("a big wreck's hulks from one ship are one thing", () => {
  const sim = flying();
  const [e] = sim.spawnGroup('frigate', off(sim, 600, 0), 1);
  e.arrival = 0;
  sim.killAllEnemies();
  assert.ok(sim.wreckHulks.length > 1, `${sim.wreckHulks.length}`);
  assert.equal(new Set(sim.wreckHulks.map((h) => h.whole)).size, 1);
  assert.ok(sim.wreckHulks[0].whole);
});

test('a rock just under the smallest that counts is none', () => {
  assert.equal(gained((sim) => rock(sim, 4, { radius: 5.9 })).calls.length, 0);
  assert.equal(gained((sim) => rock(sim, 4, { radius: 6 })).calls.length, 1);
});

test('the same seed and hands give the same close calls', () => {
  const once = () => {
    const sim = flying(9);
    rock(sim, 3);
    rock(sim, 6, { ahead: 260, side: -1 });
    const calls = fly(sim, 2.5);
    return [calls, sim.player.flight.boost, sim.player.flight.position.toArray()];
  };
  assert.deepEqual(once(), once());
});

test("the Snare is a hull, at its joints too: it counts by your speed, as a capital ship does", () => {
  const sim = trapSim();
  sim.invincible = true;
  sim.enemies.splice(0, sim.enemies.length, ...sim.enemies.filter((e) => e.mount));
  sim.drainEvents();
  const joint = sim.snare.parts[0], f = sim.player.flight;
  const out = joint.mount.normal.clone().applyQuaternion(sim.snare.flight.quaternion).normalize();
  const along = new Vector3(1, 0, 0).cross(out).normalize(); // this way the joint comes near before the arm does
  const speed = CLOSE.speed * 60 + 12; // under a ship pass's closing speed
  assert.ok(speed < CLOSE.closing);
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), along);
  f.position.copy(joint.flight.position).addScaledVector(out, joint.radius + 4 + sim.player.radius * RIDE).addScaledVector(along, -70);
  f.boost = 50;
  const calls = fly(sim, 1.8, { speed });
  assert.deepEqual(calls.map((c) => c.kind), ['hull']);
});
