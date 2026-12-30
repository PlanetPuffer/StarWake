// The rogues' space as it stands in the world (src/sim/world.js): what stops a shot, what breaks, a tank's blast, and
// ships of both sides about its great pieces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DT, controls } from './simkit.js';
import { PILOTS, roundPieces, squadronSim } from './handskit.js';
import { ROGUE_SPACE } from '../src/gen/scene.js';
import { LOOSE } from '../src/gen/roguesolids.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { hullGap } from '../src/sim/boss.js';
import { arriving } from '../src/sim/hyperspace.js';
import { createSim } from '../src/sim/world.js';

const space = (seed = 3) => createSim({ seed, environment: ROGUE_SPACE });
const loose = (sim, kind) => sim.asteroids.filter((a) => a.alive && a.litter.kind === kind);
/** The thing's own axis `k` (0 to 2), in the world. */
const axis = (a, k) => new Vector3().setComponent(k, 1).applyQuaternion(a.box.turn);
/** A bolt of `owner` at `a` from `off` it along its axis `k`, a side step `aside` along its axis `j`; the events of its flight. */
function shootAt(sim, a, { owner = 'player', k = 2, j = 0, aside = 0, damage = 5, off = 30 }) {
  const way = axis(a, k).negate(), from = a.pos.clone().addScaledVector(way, -off).addScaledVector(axis(a, j), aside);
  sim.projectiles.spawn({ pos: from, vel: way.clone().multiplyScalar(600), damage, owner, life: 0.2, radius: 0.5 });
  const events = [];
  for (let i = 0; i < 12; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return events;
}

test('a loose plate stops a shot where it is drawn, and not a shot past its flat side', () => {
  const sim = space(), plate = loose(sim, 'plate')[0], hp = plate.hp;
  shootAt(sim, plate, {});
  assert.ok(plate.hp < hp, 'square on, it is hit');
  const now = plate.hp;
  shootAt(sim, plate, { k: 0, j: 2, aside: plate.box.half.z + 4, off: plate.radius + 20 });
  assert.equal(plate.hp, now, 'along its face and just off it, inside the ball round it: a miss');
});

test('a loose thing shot apart is gone, with no stones of it; a great piece never breaks', () => {
  const sim = space(), plate = loose(sim, 'plate')[0], count = sim.asteroids.filter((a) => a.alive).length;
  const events = shootAt(sim, plate, { damage: 1e4 });
  assert.equal(plate.alive, false);
  assert.equal(events.find((e) => e.type === 'asteroidBreak').litter.kind, 'plate');
  assert.ok(!events.some((e) => e.type === 'asteroidSpawn' || e.type === 'pickup'));
  assert.equal(sim.asteroids.filter((a) => a.alive).length, count - 1);
  const wall = sim.plan.litter.ships[1].pieces[0].spheres[0], at = new Vector3(...wall.pos), found = sim.obstacleGrid.query(at, 1).find((o) => o.pos.equals(at));
  assert.equal(found.hp, Infinity);
  assert.ok(sim.obstacleGrid.query(at, 1).includes(found), 'nor is it lost as the grid is laid again');
});

for (const owner of ['player', 'enemy']) test(`a tank set off by ${owner === 'player' ? 'you' : 'them'} goes up and hurts whoever is near, yours and theirs alike`, () => {
  let sim, tank;
  for (let seed = 1; !tank; seed++) { sim = squadronSim({ side: 'compact', number: 6, seed, sky: ROGUE_SPACE, wing: 2 }); tank = loose(sim, 'tank')[0]; }
  sim.spawnEnemy('gunboat', sim.player.flight.position.clone().add(new Vector3(0, 0, -200)), sim.player.flight.quaternion.clone());
  for (let i = 0; i < 400 && (sim.wing.some(arriving) || sim.enemies.some(arriving)); i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  const foe = sim.enemies.find((e) => e.role === 'gunboat'), mate = sim.wing[0], near = [sim.player, foe, mate], { radius } = LOOSE.tank.blast;
  for (const [i, s] of near.entries()) { s.flight.position.copy(tank.pos).addScaledVector(axis(tank, 0), 40 * (i - 1)).addScaledVector(axis(tank, 1), 42); s.flight.velocity.set(0, 0, 0); }
  const whole = (s) => s.dmg.hull + s.dmg.shield + (s.dmg.flesh ?? 0), was = near.map(whole);
  sim.projectiles.spawn({ pos: tank.pos.clone().addScaledVector(axis(tank, 1), -30), vel: axis(tank, 1).multiplyScalar(600), damage: 1e4, owner, life: 0.1, radius: 0.5 });
  const events = [];
  for (let i = 0; i < 6 && tank.alive; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  assert.equal(tank.alive, false);
  assert.ok(events.some((e) => e.type === 'burst' && e.radius === radius), 'it goes up as fuel does');
  near.forEach((s, i) => assert.ok(whole(s) < was[i] - 10, `${['you', 'the raider', 'the wingmate'][i]}: ${was[i]} to ${whole(s)}`));
});

test('two tanks on one lance each go up once, though the first sets off the second', () => {
  let sim, a, b;
  for (let seed = 1; !b; seed++) { sim = squadronSim({ side: 'compact', number: 6, seed, sky: ROGUE_SPACE, wing: 0, secondary: 'lance' }); [a, b] = loose(sim, 'tank'); }
  sim.invincible = true;
  for (let i = 0; i < 400 && arriving(sim.player); i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  const f = sim.player.flight, broken = [], line = () => { for (const [t, away] of [[a, 120], [b, 160]]) t.pos.set(0, 0, -away).applyQuaternion(f.quaternion).add(f.position); };
  for (let i = 0; i < 3 / DT && a.alive; i++) {
    line();
    sim.step(DT, controls(sim, { secondary: i < 1.3 / DT }));
    broken.push(...sim.drainEvents().filter((e) => e.type === 'asteroidBreak').map((e) => e.index));
  }
  assert.deepEqual(broken.filter((k) => k === a.index || k === b.index).sort((x, y) => x - y), [a.index, b.index].sort((x, y) => x - y));
});

test('what an intake drags is solid where it is dragged to', (t) => {
  ROLE_STATS.gunboat.well = { strength: 20, core: 50, reach: 300, swirl: 0, bend: 0, at: [0, 0, -5], pulse: null, cone: Math.PI / 4, drift: 30, bite: 15 };
  t.after(() => { delete ROLE_STATS.gunboat.well; });
  const sim = space(), plate = loose(sim, 'plate')[0], was = plate.pos.clone(), p = sim.player.flight.position;
  sim.invincible = true;
  const e = sim.spawnEnemy('gunboat', p.clone().add(new Vector3(0, 0, -200)));
  e.stun = 1e6;
  for (let i = 0; i < 400 && arriving(e); i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  plate.pos.copy(p).sub(e.flight.position).normalize().multiplyScalar(120).add(e.flight.position);
  const from = plate.pos.clone();
  for (let i = 0; i < 1 / DT; i++) { e.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(plate.alive && plate.pos.distanceTo(from) > 5 && plate.pos.distanceTo(was) > 1, 'dragged');
  assert.ok(plate.box.center.distanceTo(plate.pos) < 1e-9);
});

test('raiders and wingmates fight among the pieces: none hangs, none is inside one, no wave is put into one', () => {
  let flown = 0;
  for (const [seed, number] of [[1, 4], [2, 9], [5, 7]]) {
    const sim = squadronSim({ side: 'compact', number, seed, sky: ROGUE_SPACE }), fly = roundPieces(PILOTS.average(seed)), seen = new Map(), near = [];
    for (let i = 0; i < 60 / DT; i++) {
      sim.step(DT, fly(sim));
      sim.player.dmg.hull = sim.player.dmg.hullMax;
      sim.drainEvents();
      for (const s of [sim.player, ...sim.wing, ...sim.enemies]) {
        if (!s.alive || s.mount || ROLE_STATS[s.role]?.moored) continue;
        const at = s.flight.position, first = !seen.has(s);
        if (first || i % 6 === 0) {
          near.length = 0;
          for (const o of sim.obstacleGrid.query(at, 1, near)) if (o.alive && !o.box) assert.ok(at.distanceTo(o.pos) > o.radius - 1, `seed ${seed}: ${s.role ?? 'one of yours'} ${first ? 'is put' : 'is'} inside a piece`);
        }
        if (arriving(s) || s.role === 'scavenger') continue; // (one feeds on a wreck, standing still)
        const was = seen.get(s) ?? { from: at.clone(), since: sim.time };
        if (at.distanceTo(was.from) > 12) { was.from.copy(at); was.since = sim.time; }
        assert.ok(sim.time - was.since < 5, `seed ${seed}: ${s.role ?? 'one of yours'} hangs at ${at.toArray().map(Math.round)}`);
        seen.set(s, was);
      }
    }
    flown += seen.size;
  }
  assert.ok(flown > 40, `${flown} ships`);
});

test('a capital, a cruiser and a boss come in clear of the great pieces and keep clear of them: a boss at speed may graze one', () => {
  for (const [kind, seed] of [['capital', 3], ['capital', 5], ['cruiser', 3], ['cruiser', 8], ['carrier', 3], ['dreadnought', 5]]) {
    const sim = squadronSim({ side: 'compact', number: 9, seed, sky: ROGUE_SPACE, wing: 3, capital: kind === 'capital' ? 'bastion' : null }), fly = PILOTS.average(seed);
    const balls = sim.plan.litter.ships.flatMap((s) => s.pieces.flatMap((p) => p.spheres.map((b) => ({ pos: new Vector3(...b.pos), radius: b.radius }))));
    let ship = kind === 'capital' ? sim.capitals[0] : null, seen = 0, inside = 0, first = null, deepest = 0;
    sim.invincible = true;
    for (let i = 0; i < 40 / DT; i++) {
      if (i === 60 && !ship) ship = kind === 'cruiser' ? sim.callCruiser('vigil', new Vector3(0, 0, -1)) : sim.spawnBoss(undefined, kind);
      sim.step(DT, fly(sim, DT));
      sim.drainEvents();
      if (i % 10 || !ship || arriving(ship)) continue;
      const at = ship.flight.position, reach = ship.hull?.reach ?? ship.radius;
      let gap = Infinity;
      for (const b of balls) if (b.pos.distanceTo(at) < reach + b.radius) gap = Math.min(gap, (ship.hull ? hullGap(ship, b.pos) : b.pos.distanceTo(at) - ship.radius) - b.radius);
      first ??= gap;
      seen++;
      if (gap < 0) { inside++; deepest = Math.min(deepest, gap); }
    }
    assert.ok(seen > 100 && first > 0, `${kind} ${seed}: seen ${seen}, came in ${first}`);
    if (kind === 'capital' || kind === 'cruiser') assert.equal(inside, 0, `${kind} ${seed}: ${deepest.toFixed(0)} deep in a wreck`);
    else assert.ok(inside < seen * 0.12 && deepest > -25, `${kind} ${seed}: in a wreck ${inside} of ${seen}, ${deepest.toFixed(0)} deep`);
  }
});
