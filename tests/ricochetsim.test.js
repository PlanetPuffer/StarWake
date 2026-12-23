// The Ricochet gun in the sim (docs/superpowers/specs/2026-12-07-new-primaries-design.md §3, §6, §8 and "Built: PR 3"):
// a slug with a bounce left glances off a ship, a rock or the ground and flies on, at a share of its weight, into a foe
// of its shooter near by; everything else spends it as any bolt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { createDome } from '../src/sim/domes.js';
import { createPrimary, followOn, BOUNCE_FINDS } from '../src/sim/guns.js';
import { createSim } from '../src/sim/world.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const L1 = statsFor('ricochet', 1);
const RULE = createPrimary('ricochet', 1).shot.bounce;
const HULL = 1e6;

/** A dart held at (x, y, z), stunned, with no shield and a deep hull. */
function held(sim, x, y, z, role = 'dart') {
  const e = landed(sim.spawnEnemy(role, new Vector3(x, y, z)));
  e.stun = 1e6;
  e.dmg.hull = e.dmg.hullMax = HULL;
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.flesh = e.dmg.fleshMax = 0;
  return e;
}
const lost = (e) => HULL - e.dmg.hull;

/** One ricochet slug of `owner`'s from `from` along `dir`; its pool slot. */
function slug(sim, from, dir, { owner = 'player', bounces = 1, life = 1, damage = 20, side = null } = {}) {
  sim.projectiles.spawn({
    pos: from, vel: dir.clone().normalize().multiplyScalar(L1.speed), damage, owner, life, radius: 0.6, kind: 'ricochet',
    damageKind: 'kinetic', bounces, bounce: RULE, side,
  });
  let found = null;
  sim.projectiles.forEachActive((s) => { if (s.kind === 'ricochet') found = s; });
  return found;
}

/** Step `seconds` holding `ships` where they are; the events, and `onStep(events)` after each step. */
function fly(sim, seconds, ships = [], onStep = () => {}) {
  const at = ships.map((e) => [e, e.flight.position.clone()]), events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    for (const [e, p] of at) { e.flight.position.copy(p); e.flight.velocity.set(0, 0, 0); }
    sim.step(DT, controls(sim));
    const made = sim.drainEvents();
    events.push(...made);
    onStep(made);
  }
  return events;
}
const bounces = (events) => events.filter((ev) => ev.type === 'ricochet');
const ahead = new Vector3(0, 0, -1);

test('the model and the kits count a slug\'s bounces as often as they find a ship, at their share', () => {
  const b = BOUNCE_FINDS * 0.7;
  assert.ok(Math.abs(followOn(statsFor('ricochet', 1)) - (1 + b)) < 1e-12);
  assert.ok(Math.abs(followOn(statsFor('ricochet', 5)) - (1 + b + b * b)) < 1e-12);
});

test('a slug glances off the ship it strikes into a second one, at seven tenths, the same slot sent on', () => {
  const sim = arena();
  const first = held(sim, 0, 0, -200), side = held(sim, 90, 0, -200);
  const s = slug(sim, new Vector3(0, 0, -20), ahead);
  const events = fly(sim, 0.6, [first, side]);
  assert.equal(bounces(events).length, 1);
  assert.equal(bounces(events)[0].owner, 'player');
  assert.ok(bounces(events)[0].found);
  assert.ok(lost(first) > 0);
  assert.ok(Math.abs(lost(side) / lost(first) - 0.7) < 1e-9, `${lost(side) / lost(first)}`);
  assert.deepEqual(s.hits, [first.id, side.id]);
  assert.equal(sim.projectiles.activeCount, 0, 'spent on the second');
});

test('it never takes a ship nearly straight on past the one struck: a dead-on glance turns at least sixty degrees', () => {
  const sim = arena();
  const first = held(sim, 0, 0, -200), beyond = held(sim, 0, 40, -260);
  slug(sim, new Vector3(0, 0, -20), ahead);
  const events = fly(sim, 0.6, [first, beyond]);
  assert.equal(bounces(events)[0].found, false);
  assert.equal(lost(beyond), 0);
});

test('with nothing to take it flies on along the mirror of its flight, one ship left to hit, for its bounce life', () => {
  const sim = arena();
  const first = held(sim, 0, 0, -200);
  const s = slug(sim, new Vector3(1.5, 0, -20), ahead); // off centre: the mirror is not straight back
  let vel = null, at = null, life = 0, pierce = 0, left = -1;
  fly(sim, 0.4, [first], (made) => {
    if (made.some((ev) => ev.type === 'ricochet')) {
      vel = s.vel.clone(); at = made.find((ev) => ev.type === 'ricochet').pos.clone(); life = s.life; pierce = s.pierce; left = s.bounces;
    }
  });
  const n = at.clone().sub(first.flight.position).normalize(), v = ahead.clone().multiplyScalar(L1.speed);
  const mirrored = v.clone().addScaledVector(n, -2 * v.dot(n));
  assert.ok(vel.distanceTo(mirrored) < 1e-6, `${vel.toArray()} against ${mirrored.toArray()}`);
  assert.ok(vel.x > 0 && vel.z > 0, 'back and out to the side it struck');
  assert.equal(life, 0.4);
  assert.equal(pierce, 1);
  assert.equal(left, 0);
});

test('a second bounce at level 5 takes a third ship at 49 hundredths; its last spent, it stops, and no ship is hit twice', () => {
  const sim = arena();
  const a = held(sim, 0, 0, -200), b = held(sim, 90, 0, -200), c = held(sim, 90, 90, -200), d = held(sim, 0, 90, -200);
  slug(sim, new Vector3(0, 0, -20), ahead, { bounces: 2 });
  const events = fly(sim, 1, [a, b, c, d]);
  const struck = [a, b, c, d].filter((e) => lost(e) > 0);
  assert.equal(bounces(events).length, 2);
  assert.equal(struck.length, 3, 'two bounces, three ships');
  assert.deepEqual(struck.map((e) => Math.round((lost(e) / lost(a)) * 100) / 100).sort(), [0.49, 0.7, 1]);
  assert.equal(sim.projectiles.activeCount, 0);
});

test('a lone ship takes the strike only', () => {
  const sim = arena();
  const lone = held(sim, 0, 0, -200);
  slug(sim, new Vector3(0, 0, -20), ahead, { bounces: 2 });
  fly(sim, 1, [lone]);
  assert.equal(lost(lone), 20, 'kinetic on a dart: plain');
});

/** The first rock of `sim`, put at `at`, `radius` wide. */
function rock(sim, at, radius) {
  const a = sim.asteroids.find((x) => !x.satellite);
  a.pos.copy(at);
  a.radius = radius;
  a.hp = a.hpMax = 1e6;
  sim.obstacleGrid.insert(a, a.pos, a.radius);
  return a;
}

test('it glances off a rock into a ship, and the rock takes its hit as ever', () => {
  const sim = arena();
  const a = rock(sim, new Vector3(0, 0, -200), 30), target = held(sim, 120, 0, -150);
  slug(sim, new Vector3(0, 0, -20), ahead);
  const events = fly(sim, 0.6, [target]);
  assert.equal(1e6 - a.hp, 20, 'the rock: the raw amount');
  assert.equal(bounces(events).length, 1);
  assert.ok(Math.abs(lost(target) - 20 * 0.7) < 1e-9);
});

test('a rock is never flown through: a ship behind the rock is not taken', () => {
  const sim = arena();
  rock(sim, new Vector3(0, 0, -200), 30);
  // within the cone of the mirrored way (it flies straight back), but behind the face the slug meets
  const behind = held(sim, 100, 0, -185);
  slug(sim, new Vector3(0, 0, -20), ahead);
  const events = fly(sim, 0.6, [behind]);
  assert.equal(bounces(events)[0].found, false);
  assert.equal(lost(behind), 0);
});

test("nor is one it would only meet through the rock: a foe in front of the face, led to a point behind it", () => {
  const sim = arena();
  rock(sim, new Vector3(0, 0, -200), 30);
  const foe = held(sim, 100, 0, -160), v = new Vector3(0, 0, -150);
  slug(sim, new Vector3(0, 0, -20), ahead);
  const made = [];
  for (let i = 0; i < 30; i++) {
    foe.flight.position.set(100, 0, -160); foe.flight.velocity.copy(v);
    sim.step(DT, controls(sim));
    made.push(...bounces(sim.drainEvents()));
  }
  assert.equal(made[0].found, false);
});

test('off a ship it leads a foe that is moving, and may strike the hull it was fired clear of again', () => {
  const sim = arena();
  const first = held(sim, 0, 0, -200), mover = held(sim, 90, -40, -200), v = new Vector3(0, 150, 0);
  const s = slug(sim, new Vector3(0, 0, -20), ahead);
  s.clearOf = sim; // any hull
  let t = 0;
  for (let i = 0; i < 40; i++, t += DT) {
    first.flight.position.set(0, 0, -200); first.flight.velocity.set(0, 0, 0);
    mover.flight.position.set(90, -40, -200).addScaledVector(v, t); mover.flight.velocity.copy(v);
    sim.step(DT, controls(sim));
    if (bounces(sim.drainEvents()).length) assert.equal(s.clearOf, null);
  }
  assert.ok(lost(mover) > 0, 'it was not led');
});

test('an enemy mine spends it, as any bolt', () => {
  const sim = arena();
  sim.ordnance.spawn({ kind: 'mine', pos: new Vector3(0, 0, -100), vel: new Vector3(), damage: 10, blast: 5, fuse: 1, arm: 100, life: 100, owner: 'enemy' });
  slug(sim, new Vector3(0, 0, -20), ahead, { bounces: 2 });
  assert.equal(bounces(fly(sim, 0.3)).length, 0);
  assert.equal(sim.projectiles.activeCount, 0);
});

test('each leg of its flight is kept for the view: to the turn, then on from it', () => {
  const sim = arena();
  const first = held(sim, 0, 0, -200), side = held(sim, 90, 0, -200);
  slug(sim, new Vector3(0, 0, -20), ahead);
  fly(sim, 0.6, [first, side]);
  const { ring, count } = sim.projectiles.strikes;
  assert.equal(count, 2);
  assert.deepEqual(ring.slice(0, 2).map((k) => [k.kind, k.hit, k.bounced]), [['ricochet', true, false], ['ricochet', true, true]]);
  assert.ok(ring[0].to.distanceTo(ring[1].from) < 1e-9);
});

test('it glances off the ground, up and on, and into a ship over it', () => {
  const sim = createSim({ seed: 3, surface: { biome: 'ice' } });
  sim.invincible = true;
  sim.enemies.length = 0;
  sim.domes.length = 0;
  const { terrain } = sim, normal = new Vector3(), z = -100;
  let x = 0;
  while (terrain.normalAt(x, z, normal).y < 0.995) x += 10; // flat ground, so up and on is up and on
  const floor = terrain.surfaceAt(x, z);
  const from = new Vector3(x - 60, floor + 90, z), dir = new Vector3(x, floor, z).sub(from);
  const s = slug(sim, from, dir);
  // a ship up and on along the mirrored way
  const mirrored = dir.clone().normalize().reflect(terrain.normalAt(x, z, normal));
  const over = held(sim, ...new Vector3(x, floor, z).addScaledVector(mirrored, 100).toArray());
  let after = null;
  fly(sim, 0.4, [over], (made) => { if (made.some((ev) => ev.type === 'ricochet')) after = s.vel.clone(); });
  assert.ok(lost(over) > 0, 'the ship over the ground was not struck');
  assert.ok(after !== null, 'it did not bounce');
  assert.ok(after.y > 0, 'it goes up off the ground');
});

test('a structure, a dome, a body and a capital\'s hull spend it as any bolt', () => {
  const at = new Vector3(0, 0, -20);
  const dome = arena();
  dome.domes.push(createDome(new Vector3(0, 0, -200), 30, []));
  slug(dome, at, ahead);
  assert.equal(bounces(fly(dome, 0.6)).length, 0);
  assert.equal(dome.projectiles.activeCount, 0);

  const body = arena();
  body.bodies.push({ pos: new Vector3(0, 0, -200), radius: 40, mass: 0 });
  slug(body, at, ahead);
  assert.equal(bounces(fly(body, 0.6)).length, 0);
  assert.equal(body.projectiles.activeCount, 0);

  const structure = arena();
  const s = rock(structure, new Vector3(0, 0, -200), 30);
  s.structure = { alive: true, hp: Infinity, spheres: [s] };
  slug(structure, at, ahead);
  assert.equal(bounces(fly(structure, 0.6)).length, 0);
  assert.equal(structure.projectiles.activeCount, 0);

  const capital = openSpace(arena());
  const spot = capital.capitalSpot(400);
  const cap = capital.warpCapital(spot.position, spot.quaternion, 'meridian', { side: 'hegemony', arrived: true });
  fly(capital, 0.1);
  slug(capital, at, cap.flight.position.clone().sub(at), { bounces: 2 });
  assert.equal(bounces(fly(capital, 0.8)).length, 0);
  assert.equal(capital.projectiles.activeCount, 0);
});

test('a mirror plate turns the slug back with no bounces', () => {
  const sim = arena();
  const at = new Vector3(0, 0, -100), face = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, 0, 1));
  const plate = landed(sim.spawnEnemy('reflector', at.clone(), face));
  plate.flight.quaternion.copy(face);
  const near = held(sim, 40, 0, -100);
  const s = slug(sim, new Vector3(0, 0, -70), ahead, { bounces: 2, life: 0.2 });
  let turned = null, made = 0;
  for (let i = 0; i < 5; i++) {
    plate.flight.position.copy(at); plate.flight.quaternion.copy(face);
    sim.step(DT, controls(sim));
    made += bounces(sim.drainEvents()).length;
    if (s.owner === 'enemy') turned = s.bounces;
  }
  assert.equal(turned, 0);
  assert.equal(made, 0);
  assert.equal(near.dmg.hull, HULL);
});

test('your slug takes no rival with terms of yours to answer, and in a one on one nobody but the rival', () => {
  const sim = arena();
  const first = held(sim, 0, 0, -200), calling = held(sim, 90, 0, -200);
  calling.pilot = { id: 'p', side: calling.side, callsign: 'RUNE', breakT: 0 };
  sim.parley.call = { e: calling, until: Infinity };
  slug(sim, new Vector3(0, 0, -20), ahead);
  assert.equal(bounces(fly(sim, 0.6, [first, calling]))[0].found, false);
  assert.equal(lost(calling), 0);

  const one = arena();
  const rival = held(one, 0, 0, -200), other = held(one, 90, 0, -200);
  rival.pilot = { id: 'r', side: rival.side, callsign: 'KITE', breakT: 0 };
  one.parley.single = { e: rival, far: 0 };
  slug(one, new Vector3(0, 0, -20), ahead);
  assert.equal(bounces(fly(one, 0.6, [rival, other]))[0].found, false);
  assert.equal(lost(other), 0);
});

test("a wing's slug bounces among its enemies, never onto you or your wing; an enemy's from you to your wingman", () => {
  const sim = arena();
  sim.invincible = false;
  const first = held(sim, 0, 0, -200), open = held(sim, -90, 0, -200);
  const [mate] = landed(sim.callWing({ elite: false }));
  for (const w of sim.wing.slice(1)) w.alive = false;
  mate.flight.position.set(60, 0, -170);
  const hers = mate.dmg.hull + mate.dmg.shield, yours = sim.player.dmg.hull + sim.player.dmg.shield;
  slug(sim, new Vector3(0, 0, -20), ahead, { owner: 'wing' });
  const events = fly(sim, 0.6, [first, open]);
  assert.equal(bounces(events)[0].owner, 'wing');
  assert.ok(lost(open) > 0);
  assert.equal(mate.dmg.hull + mate.dmg.shield, hers);
  assert.equal(sim.player.dmg.hull + sim.player.dmg.shield, yours);

  const foe = arena();
  foe.invincible = false;
  const f = foe.player.flight, d = foe.player.dmg;
  d.hull = d.hullMax = 1000;
  d.shield = d.shieldMax = 0;
  const own = held(foe, f.position.x + 90, f.position.y, f.position.z);
  const [w] = landed(foe.callWing({ elite: false }));
  for (const o of foe.wing.slice(1)) o.alive = false;
  w.dmg.hull = w.dmg.hullMax = 1000;
  w.dmg.shield = w.dmg.shieldMax = 0;
  w.flight.position.copy(f.position).add(new Vector3(-90, 0, 0));
  const s = slug(foe, f.position.clone().add(new Vector3(0, 0, -60)), new Vector3(0, 0, 1), { owner: 'enemy', side: own.side });
  const made = [];
  for (let i = 0; i < 30; i++) {
    w.flight.position.copy(f.position).add(new Vector3(-90, 0, 0)); w.flight.velocity.set(0, 0, 0);
    own.flight.position.copy(f.position).add(new Vector3(90, 0, 0));
    f.velocity.set(0, 0, 0);
    foe.step(DT, controls(foe));
    made.push(...foe.drainEvents());
  }
  assert.equal(bounces(made)[0].owner, 'enemy');
  assert.ok(d.hull < 1000 && w.dmg.hull < 1000, 'you, then your wingman');
  assert.equal(own.dmg.hull, HULL);
  assert.ok(s);
});

test('your Ricochet gun hits what a dead-on aim points at, at 100, 200, 400 and 800, from either gun', () => {
  for (const d of [100, 200, 400, 800]) {
    for (const pulls of [1, 2]) {
      const sim = arena({ primary: { id: 'ricochet', level: 1 } });
      const f = sim.player.flight, from = f.position.clone(), facing = f.quaternion.clone();
      const e = held(sim, from.x, from.y, from.z - d);
      const at = e.flight.position.clone();
      let fired = 0;
      for (let i = 0; i < 120; i++) {
        e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0);
        f.position.copy(from); f.quaternion.copy(facing); f.velocity.set(0, 0, 0);
        sim.step(DT, controls(sim, { fire: fired < pulls }));
        fired += sim.drainEvents().filter((ev) => ev.type === 'shot').length;
      }
      assert.ok(Math.abs(lost(e) - fired * L1.damage) < 1e-6, `at ${d}: ${lost(e)} from ${fired} slugs`);
    }
  }
});

test('two runs of one seed bounce alike', () => {
  const once = () => {
    const sim = arena({ primary: { id: 'ricochet', level: 5 } });
    const f = sim.player.flight, from = f.position.clone();
    const pack = [0, 1, 2, 3].map((i) => held(sim, from.x + (i - 1) * 50, from.y, from.z - 200 - i * 10));
    const events = [];
    for (let i = 0; i < 90; i++) {
      sim.step(DT, controls(sim, { fire: true }));
      events.push(...sim.drainEvents());
    }
    return { events, hulls: pack.map((e) => e.dmg.hull) };
  };
  const a = once(), b = once();
  assert.ok(bounces(a.events).length > 0);
  assert.deepEqual(a.hulls, b.hulls);
  assert.deepEqual(bounces(a.events).map((ev) => ev.pos.toArray()), bounces(b.events).map((ev) => ev.pos.toArray()));
});
