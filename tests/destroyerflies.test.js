// The Hegemony's destroyer in the sim (docs/superpowers/specs/2026-12-31-destroyers-design.md, build 2): its flight, its hull, plates, parts and small guns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Quaternion, Vector3 } from 'three';
import { ROLE_STATS, avoidance, steerToward } from '../src/sim/ai.js';
import { flyDestroyer } from '../src/sim/destroyerhegemony.js';
import { throttleFor } from '../src/sim/flight.js';
import { DT, arena, controls, openSpace } from './simkit.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { DESTROYERS, REACH, TURN_GAP } from '../src/sim/destroyer.js';

/** One in open space, `off` units from you at rest, on your `way`; you cannot die. */
function facing(off, way = [0, 0, -1]) {
  const sim = arena();
  openSpace(sim);
  const ship = sim.spawnEnemy('destroyerhegemony', new Vector3(...way).multiplyScalar(off).add(sim.player.flight.position), new Quaternion(), { side: 'hegemony' });
  sim.drainEvents();
  return { sim, ship, me: sim.player, at: sim.player.flight.position.clone() };
}
function fly({ sim, me, at }, seconds, each = () => {}) {
  for (let t = 0; t < seconds; t += DT) {
    me.flight.position.copy(at); me.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    each();
    me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0;
  }
}
const shoot = ({ sim, ship }, at, out, damage) => {
  const to = new Vector3(...at).applyQuaternion(ship.flight.quaternion).add(ship.flight.position), way = new Vector3(...out).applyQuaternion(ship.flight.quaternion);
  ship.dmg.shield = 0;
  sim.projectiles.spawn({ pos: to.clone().addScaledVector(way, 60), vel: way.multiplyScalar(-900), damage, owner: 'player', life: 0.2, radius: 0.6, source: sim.player.id });
  const was = ship.dmg.hull, events = [];
  for (let i = 0; i < 12; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return { lost: was - ship.dmg.hull, off: events.filter((e) => e.type === 'pieceOff').map((e) => e.piece) };
};

test('it comes in to between 350 and 600 off, holds there with its nose on you, and never rams', () => {
  for (const from of [1000, 450]) {
    const s = facing(from);
    fly(s, 40);
    const d = s.ship.flight.position.distanceTo(s.at), nose = new Vector3(0, 0, -1).applyQuaternion(s.ship.flight.quaternion).dot(s.at.clone().sub(s.ship.flight.position).normalize());
    assert.ok(d >= 350 && d <= 600, `from ${from}: ${d.toFixed(0)} off`);
    assert.ok(nose > 0.98, `nose ${nose.toFixed(3)}`);
  }
});
test('its plates take their share of a blow, the bare place more, and the bow nothing', () => {
  const s = facing(450);
  shoot(s, [15, 2, -33], [1, 0, 0], 20); // (its shield stays down for a while after a blow)
  const bow = shoot(s, [15, 2, -33], [1, 0, 0], 20).lost;
  const first = shoot(s, [20, 2, 15.25], [1, 0, 0], 20), bare = shoot(s, [20, 2, 15.25], [1, 0, 0], 20);
  assert.ok(bow > 0);
  assert.deepEqual(first.off, ['plate-r2']);
  assert.ok(Math.abs(first.lost / bow - 0.3) < 0.01, `first ${first.lost} of ${bow}`);
  assert.ok(Math.abs(bare.lost / bow - 1.25) < 0.01, `bare ${bare.lost} of ${bow}`);
});
test('its gun and its engines come off; one engine gone slows its turn, both stop it', () => {
  const s = facing(450), { ship } = s, big = ship.dmg.hullMax * 0.6;
  for (const [name, at, out] of [['gun', [0, 7.5, -48], [0, 0, -1]], ['engine-r', [12.5, 0, 53], [1, 0, 0]], ['engine-l', [-12.5, 0, 53], [-1, 0, 0]]]) {
    ship.dmg.hull = ship.dmg.hullMax;
    assert.deepEqual(shoot(s, at, out, big).off, [name]);
    if (name === 'engine-r') assert.equal(ship.pieces.flight.yawRate, 0.16);
  }
  assert.equal(ship.pieces.flight.yawRate, 0);
  ship.dmg.hull = ship.dmg.hullMax;
  const was = ship.flight.quaternion.clone();
  s.at.x += 400;
  fly(s, 2);
  const now = ship.flight.quaternion.clone();
  fly(s, 5);
  assert.ok(now.angleTo(ship.flight.quaternion) < 0.02, `turned ${now.angleTo(ship.flight.quaternion)}, ${was.angleTo(now)} before`);
});
test('its small guns wear 0.5 to 1.5 a second off one who sits still at 300', () => {
  const s = facing(300), { me } = s;
  s.ship.attacks.rest = Infinity; // (its railgun has tests of its own: destroyerrail.test.js)
  s.sim.invincible = false;
  let lost = 0;
  fly(s, 60, () => { lost += me.dmg.hullMax - me.dmg.hull; });
  assert.ok(lost / 60 >= 0.5 && lost / 60 <= 1.5, `${(lost / 60).toFixed(2)} a second`);
});
const kill = (s) => { s.ship.dmg.shield = 0; s.ship.dmg.hull = 0.01; for (const p of s.ship.plates) p.off = true; shoot(s, [0, 8, -33], [0, 1, 0], 400); };

test('two that come together at you keep clear of each other', () => {
  const s = facing(1000), f = s.ship.flight;
  const other = s.sim.spawnEnemy('destroyerhegemony', f.position.clone().add(new Vector3(70, 0, 0)), new Quaternion(), { side: 'hegemony' });
  let least = Infinity;
  fly(s, 60, () => { least = Math.min(least, other.flight.position.distanceTo(f.position)); });
  assert.ok(least > 50, `${least.toFixed(0)} between their middles`);
});
/** The least room between the rocks `rocks` (each `[at, radius]`) and its middle, and how far off you it ends, over `seconds` with you still. */
function past(s, rocks, seconds) {
  for (const a of s.sim.asteroids) a.alive = false;
  s.sim.obstacleGrid.clear();
  const placed = rocks.map(([at, radius], i) => {
    const rock = s.sim.asteroids[i];
    rock.alive = true; rock.pos.set(...at); rock.radius = radius; rock.hp = rock.hpMax = 1e9; rock.velocity?.set(0, 0, 0);
    s.sim.obstacleGrid.insert(rock, rock.pos, radius);
    return rock;
  });
  let least = Infinity;
  fly(s, seconds, () => { for (const rock of placed) least = Math.min(least, s.ship.flight.position.distanceTo(rock.pos) - rock.radius); });
  return { least, off: s.ship.flight.position.distanceTo(s.at) };
}
test('a rock in its way it goes round, never nearer than its own length reaches, and still comes to where it holds', () => {
  for (const radius of [30, 60, 150]) {
    const s = facing(1100), { least, off } = past(s, [[[s.at.x + 4, s.at.y, s.at.z - 700], radius]], 75);
    assert.ok(least > REACH, `radius ${radius}: ${least.toFixed(0)} from its middle`);
    assert.ok(off <= 600, `radius ${radius}: ended ${off.toFixed(0)} off`);
  }
});
test('driven towards a rock while it turns, it stops short of it', () => {
  const s = facing(1000), { ship } = s;
  ship.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2); // (its nose to -x)
  ship.flight.velocity.set(-36, 0, 0);
  const at = ship.flight.position;
  const { least } = past(s, [[[at.x - 190, at.y, at.z], 60]], 30);
  assert.ok(least > REACH, `${least.toFixed(0)} from its middle`);
});
test('boxed in ahead and to every side, closer than it likes to be, it turns out the way that is open and comes round to you', () => {
  const s = facing(1100), { x, y, z } = s.ship.flight.position;
  s.ship.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI); // (you lie to +z, and its nose on you)
  const rocks = [[[x, y, z + 90], 20]]; // (you lie to +z)
  for (const tilt of [40, 75]) for (let k = 0; k < 8; k++) {
    const a = (tilt * Math.PI) / 180, b = (k * Math.PI) / 4;
    rocks.push([[x + 90 * Math.sin(a) * Math.cos(b), y + 90 * Math.sin(a) * Math.sin(b), z + 90 * Math.cos(a)], 20]);
  }
  const { least, off } = past(s, rocks, 90);
  assert.ok(least > REACH, `${least.toFixed(0)} from its middle`);
  assert.ok(off <= 600, `ended ${off.toFixed(0)} off`);
});
test('flying it allocates next to nothing, round a rock too', () => {
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc'), s = facing(1100), helm = { ROLE_STATS, avoidance, steerToward, throttleFor };
  past(s, [[[s.at.x + 4, s.at.y, s.at.z - 900], 60]], 2);
  const step = () => flyDestroyer(s.ship, s.sim, helm, s.me.flight, DESTROYERS.hegemony.hold);
  for (let i = 0; i < 20000; i++) step();
  let each = Infinity;
  for (let k = 0; k < 12 && each >= 1000; k++) { // (the grid's query and its list make a few hundred bytes, as for every ship)
    gc();
    const was = process.memoryUsage().heapUsed;
    for (let i = 0; i < 500; i++) step();
    each = Math.min(each, (process.memoryUsage().heapUsed - was) / 500);
  }
  assert.ok(each < 1000, `${Math.round(each)} bytes a step`);
});
test('dying it gives up its turn, hangs together a while, then breaks in two with a blast that hurts whatever is near', () => {
  const s = facing(450), { sim, ship } = s, other = sim.spawnEnemy('destroyerhegemony', new Vector3(0, 900, 0), new Quaternion(), { side: 'hegemony' });
  sim.drainEvents();
  assert.equal(other.turns, ship.turns, 'one turn a side');
  assert.ok(ship.turns.take(ship.id, sim.time) && !other.turns.take(other.id, sim.time));
  kill(s);
  assert.equal(ship.alive, false);
  assert.ok(!other.turns.take(other.id, sim.time) && other.turns.take(other.id, sim.time + TURN_GAP), 'the next one waits out the gap');
  const near = sim.spawnEnemy('dart', ship.flight.position.clone().add(new Vector3(0, 25, 6)), new Quaternion(), { side: 'hegemony' }), full = near.dmg.hull + near.dmg.shield;
  let hurt = null;
  for (let t = 0; t < 4 && hurt === null; t += DT) {
    near.flight.position.copy(ship.flight.position).add(new Vector3(0, 25, 6)); near.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    if (near.dmg.hull + near.dmg.shield < full - 5 || !near.alive) hurt = t;
  }
  assert.ok(hurt !== null && hurt > 1.5 && hurt < 3, `hurt at ${hurt}`);
});
test('its engines hold it against a body’s pull: beside one it comes in as it would in open space', () => {
  const run = (pulled) => {
    const s = facing(1000);
    if (pulled) s.sim.bodies.push({ pos: s.at.clone().add(new Vector3(0, -1500, -500)), radius: 600, harm: 600 });
    fly(s, 8);
    return s.ship.flight.position;
  };
  const drift = run(true).distanceTo(run(false));
  assert.ok(drift < 1, `${drift.toFixed(0)} off its way`);
});
test('a body that burns it keeps out of, by the heat and not the size, and still comes round to you', () => {
  const s = facing(1600), sun = { pos: s.at.clone().add(new Vector3(6, 0, -800)), radius: 120, harm: 300, draws: false };
  s.sim.bodies.push(sun);
  let least = Infinity;
  fly(s, 90, () => { least = Math.min(least, s.ship.flight.position.distanceTo(sun.pos) - sun.harm); });
  const off = s.ship.flight.position.distanceTo(s.at);
  assert.ok(least > REACH, `${least.toFixed(0)} from its heat`);
  assert.ok(off <= 600, `ended ${off.toFixed(0)} off`);
});

/** Ships held where they stand, their attacks kept back but for their small guns, over `seconds`: what each has `lost`, and the first one's `shots`. */
function stood(own, places, seconds) {
  const sim = openSpace(arena({}, {}, 5, { ship: shipStats({ ...startingProgress(1), side: own }) })), at = sim.player.flight.position.clone();
  const ships = places.map(([role, side, ...off]) => {
    const e = sim.spawnEnemy(role, at.clone().add(new Vector3(...off)), new Quaternion(), 1, { side });
    if (e.attacks) e.attacks.rest = Infinity;
    else e.stun = 99;
    return { e, pos: e.flight.position.clone(), whole: e.dmg.hull + e.dmg.shield };
  });
  let lost = ships.map(() => 0), shots = 0;
  for (let t = 0; t < seconds; t += DT) {
    for (const s of ships) { s.e.flight.position.copy(s.pos); s.e.flight.velocity.set(0, 0, 0); }
    sim.player.flight.position.copy(at); sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    shots += sim.drainEvents().filter((e) => e.type === 'shot' && e.id === ships[0].e.id).length;
    lost = lost.map((w, i) => Math.max(w, ships[i].whole - ships[i].e.dmg.hull - ships[i].e.dmg.shield));
  }
  return { ships: ships.map((s) => s.e), lost, shots };
}
test('the small guns of two of your side go for the rogue near them, never for each other', () => {
  const two = [['destroyerhegemony', 'hegemony', 0, 0, -2000], ['destroyerhegemony', 'hegemony', 200, 0, -2000]], { ships, lost, shots } = stood('hegemony', [...two, ['gunboat', 'rogue', 100, 0, -2300]], 4);
  assert.ok(ships[0].friendly && ships[1].friendly);
  assert.ok(lost[2] > 0, 'the rogue is shot at');
  assert.ok(shots > 0);
  assert.equal(stood('hegemony', two, 4).shots, 0, 'with no rogue there, nothing to shoot at');
});
test('a hostile one\'s small guns go for a rogue as for you, and not for its own side', () => {
  const { lost } = stood('compact', [['destroyerhegemony', 'hegemony', 0, 0, -2000], ['gunboat', 'rogue', 0, 0, -2300], ['gunboat', 'hegemony', 150, 0, -2000]], 4);
  assert.ok(lost[1] > 0, 'the rogue is shot at');
  assert.equal(lost[2], 0);
});
