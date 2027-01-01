// The raider roster in the sim: enemy ordnance that hunts the player, and the five raiders (sniper, minelayer,
// missile frigate, shield drone, gunboat).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';

const DT = 1 / 60;
const loadout = (...ids) => mergeLoadout({ secondarySlots: ids.length, secondaries: [0, 1, 2].map((i) => (ids[i] ? { id: ids[i], level: 1 } : null)) });

/** A quiet sim with rocks moved far away; the player can be hurt (and has a deep hull, so it survives the test). */
function arena(ids = [], seed = 5) {
  const sim = createSim({ seed, loadout: loadout(...ids) });
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1000;
  sim.player.dmg.shield = sim.player.dmg.shieldMax = 0;
  return sim;
}

function controls(sim, extra = {}) {
  const p = sim.player.flight;
  return { aimDir: forwardOf(p.quaternion, new Vector3()), aimUp: upOf(p.quaternion, new Vector3()), throttle: 0, boost: false, fire: false, secondary: false, select: null, ...extra };
}

function run(sim, seconds, make = () => controls(sim), each) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each?.(i);
    sim.step(DT, make(i));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A point `ahead` units in front of the player and `side` to its right. */
function ahead(sim, d, side = 0) {
  const p = sim.player.flight;
  return forwardOf(p.quaternion, new Vector3()).multiplyScalar(d).add(p.position).addScaledVector(rightOf(p.quaternion, new Vector3()), side);
}

const hurt = (sim) => sim.player.dmg.hullMax - sim.player.dmg.hull;

/** An armed enemy mine at `pos`. */
const enemyMine = (sim, pos) => sim.ordnance.spawn({ kind: 'mine', pos, vel: new Vector3(), damage: 22, blast: 18, fuse: 12, arm: 0, life: 25, owner: 'enemy' });

test('an enemy missile homes on the player and hits it', () => {
  const sim = arena();
  const from = ahead(sim, 150, 60);
  const wide = ahead(sim, 0, 40).sub(from).normalize(); // aimed 40 units wide of the player: it has to home to hit
  const m = sim.ordnance.spawn({ kind: 'missile', pos: from, vel: wide.multiplyScalar(95), damage: 18, life: 6, turnRate: 1.2, speed: 95, target: sim.player, targetId: sim.player.id, owner: 'enemy' });
  assert.ok(m);
  const ev = run(sim, 4);
  assert.ok(ev.some((e) => e.type === 'ordnanceHit' && e.targetId === sim.player.id), 'it hit the player');
  assert.ok(hurt(sim) > 0);
});

test('an enemy mine blows for the player, not for an enemy beside it', () => {
  const sim = arena();
  const dart = sim.spawnEnemy('dart', ahead(sim, 300));
  dart.stun = 100;
  const mine = enemyMine(sim, dart.flight.position.clone().add(new Vector3(0, 6, 0)));
  let ev = run(sim, 0.5, undefined, () => dart.flight.velocity.set(0, 0, 0));
  assert.ok(mine.active, 'an enemy beside it sets nothing off');
  assert.ok(!ev.some((e) => e.type === 'burst'));
  mine.pos.copy(sim.player.flight.position).add(new Vector3(0, 8, 0));
  ev = run(sim, 0.1);
  assert.ok(ev.some((e) => e.type === 'burst' && e.kind === 'mine'));
  assert.ok(hurt(sim) > 0, 'the player is caught in the blast');
  assert.equal(dart.dmg.hull, dart.dmg.hullMax, 'the dart far away is not');
});

test('a player blast still hurts only enemies', () => {
  const sim = arena(['mines']);
  run(sim, DT, () => controls(sim, { secondary: true }));
  let mine = null;
  sim.ordnance.forEachActive((o) => { mine = o; });
  run(sim, 1.1, undefined, () => { sim.player.flight.position.copy(mine.pos).add(new Vector3(0, 6, 0)); sim.player.flight.velocity.set(0, 0, 0); });
  const dart = sim.spawnEnemy('dart', mine.pos.clone().add(new Vector3(0, 0, 8)));
  dart.stun = 10;
  const ev = run(sim, 0.1);
  assert.ok(ev.some((e) => e.type === 'burst'));
  assert.equal(hurt(sim), 0);
});

test('a player bolt shoots down an enemy missile', () => {
  const sim = arena();
  const p = sim.player.flight;
  const m = sim.ordnance.spawn({ kind: 'missile', pos: ahead(sim, 60), vel: forwardOf(p.quaternion, new Vector3()).multiplyScalar(1), damage: 18, life: 6, turnRate: 0, speed: 1, target: null, targetId: -1, owner: 'enemy' });
  const ev = run(sim, 0.5, () => controls(sim, { fire: true }));
  assert.equal(m.active, false);
  assert.ok(ev.some((e) => e.type === 'ordnanceHit' && e.targetId === null));
  assert.equal(hurt(sim), 0);
});

test('a player bolt sets off an enemy mine', () => {
  const sim = arena();
  const mine = enemyMine(sim, ahead(sim, 80));
  mine.arm = 5; // not armed: only the bolt can set it off
  const ev = run(sim, 0.6, () => controls(sim, { fire: true }));
  assert.equal(mine.active, false);
  assert.ok(ev.some((e) => e.type === 'burst' && e.kind === 'mine'));
});

test('the player\'s mine limit counts only the player\'s mines', () => {
  const sim = arena(['mines']);
  for (let i = 0; i < 6; i++) enemyMine(sim, ahead(sim, 500, i * 40));
  const s = sim.player.secondaries[0];
  for (let i = 0; i < 3; i++) {
    s.charges = s.stats.charges;
    run(sim, DT, () => controls(sim, { secondary: true }));
    run(sim, DT);
  }
  let enemy = 0, mine = 0;
  sim.ordnance.forEachActive((o) => { if (o.owner === 'enemy') enemy++; else mine++; });
  assert.equal(enemy, 6, 'no enemy mine was culled for the player\'s');
  assert.equal(mine, 3);
});

test('EMP clears enemy missiles and mines inside its radius', () => {
  const sim = arena(['emp']); // radius 150
  enemyMine(sim, ahead(sim, 100));
  enemyMine(sim, ahead(sim, 400));
  sim.ordnance.spawn({ kind: 'missile', pos: ahead(sim, 120, 30), vel: new Vector3(0, 1, 0), damage: 18, life: 6, turnRate: 0, speed: 1, target: null, targetId: -1, owner: 'enemy' });
  run(sim, DT, () => controls(sim, { secondary: true }));
  assert.equal(sim.ordnance.activeCount, 1, 'only the far mine is left');
});

// ---- the raiders ----

import { ROLE_STATS } from '../src/sim/ai.js';
import { POINTS } from '../src/sim/world.js';
import { Quaternion, Matrix4 } from 'three';

const facing = (from, to) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, new Vector3(0, 1, 0)));

/** A raider `d` units ahead of the player (and `side` to its right), facing the player, shields and hull deep. */
function raider(sim, role, d, side = 0) {
  const pos = ahead(sim, d, side);
  const e = sim.spawnEnemy(role, pos, facing(pos, sim.player.flight.position));
  e.dmg.hull = e.dmg.hullMax = 1000;
  return e;
}

/** A sniper about to start aiming. */
function sniperReady(sim, d = 300) {
  const s = raider(sim, 'sniper', d);
  s.ai.mode = 'move';
  s.ai.timer = 0;
  return s;
}

test('every role scores', () => {
  const finisher = ['coupling', 'forge', 'root']; // a raid's finisher pays for the whole of it, not a part (see finisher.js); a root's sacs paid for it
  const thrown = ['stormrod', 'falseghost', 'deckdrone']; // a Storm Fort's wall throws four more of them each time (stormwall.js), and a Ghost comes out of the dark with two (ghostfalse.js); a destroyer's racks fill again (deckdrones.js)
  const unpaid = ['rivalsat', 'satdish', 'satheart', 'organsat', 'fork', 'anvil', 'crescent', 'vigil', 'bombard', 'crawlerrack', 'keellens', 'crawlergun', 'sheath']; // the rogues' cruiser's hull pays nothing while only the debug key calls it; the lens under a Vigil pays as the attack it fires in is worth (basespace.js); an Organ's sound satellites pay nothing: fewer of them is less sound, and that is the reward; nor do its guards, who keep coming (its design, §5); a cruiser pays by its winches; a navy's satellite pays as a whole (rivalsat.js); nothing of the ground war's pays yet, a command crawler's parts neither (its design, §7c), whatever breaks it (crescent.js strip)
  const walker = ['walkerknee', 'walkergun', 'walkercore', 'divergun', 'divercore', 'fortfan', 'fortgun', 'fortcore']; // a mini-boss's pay is shared out by its own fight (walkerfight.js walkerPay)
  // a boss that is only its bodies (a Swarm) pays by them, its command drones
  for (const role of Object.keys(ROLE_STATS)) if (!finisher.includes(role) && !thrown.includes(role) && !unpaid.includes(role) && !walker.includes(role) && !ROLE_STATS[role].bodies && ROLE_STATS[role].relay === undefined && ROLE_STATS[role].jam === undefined && !ROLE_STATS[role].growth) assert.ok(POINTS[role] > 0, role); // the Bloom's growth on a wreck (a husk) pays nothing (see wake.js); a Carrier's bridge, a saw and a gear never die
});

test('a sniper warns, aims for its charge time, then its beam hurts a player who stayed on the line', () => {
  const sim = arena();
  sniperReady(sim);
  let ev = run(sim, 1.4);
  assert.ok(ev.some((e) => e.type === 'snipe'), 'the charge starts with a warning');
  assert.ok(!ev.some((e) => e.type === 'beam'), 'not yet');
  ev = run(sim, 0.4);
  const beam = ev.find((e) => e.type === 'beam');
  assert.ok(beam && beam.owner === 'enemy');
  assert.equal(hurt(sim), 30);
});

test('a player who leaves the line while the sniper is locked is missed', () => {
  const sim = arena();
  sniperReady(sim);
  run(sim, 1.3); // just into the lock: an aim still following would catch the sidestep in time
  const p = sim.player.flight;
  p.position.addScaledVector(rightOf(p.quaternion, new Vector3()), 25);
  const ev = run(sim, 0.4);
  assert.ok(ev.some((e) => e.type === 'beam'), 'it fires anyway');
  assert.equal(hurt(sim), 0);
});

test('a rock between them stops the sniper\'s beam', () => {
  const sim = arena();
  const s = sniperReady(sim, 300);
  const rock = sim.asteroids[0];
  rock.pos.copy(sim.player.flight.position).lerp(s.flight.position, 0.5);
  rock.radius = 15;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const ev = run(sim, 1.8, undefined, () => s.flight.position.copy(ahead(sim, 300)));
  assert.ok(ev.some((e) => e.type === 'beam'));
  assert.equal(hurt(sim), 0);
  assert.ok(rock.alive && rock.hp === rock.hpMax, 'and it does not cut the rock');
});

test('a sniper\'s beam stops at the nearest rock on it, whichever order the rocks are listed in', () => {
  for (const d of [300, -300]) for (const swap of [false, true]) {
    for (const flip of [false, true]) {
      const sim = arena();
      const s = sniperReady(sim, d);
      const [a, b] = swap ? [sim.asteroids[1], sim.asteroids[0]] : [sim.asteroids[0], sim.asteroids[1]];
      const near = flip ? 0.7 : 0.3, far = flip ? 0.3 : 0.7; // as a share of the way from the player to the sniper
      for (const [rock, at] of [[a, near], [b, far]]) {
        rock.pos.copy(sim.player.flight.position).lerp(s.flight.position, at);
        rock.radius = 10;
        sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
      }
      const nearest = flip ? a : b;
      const ev = run(sim, 1.8, undefined, () => s.flight.position.copy(ahead(sim, d)));
      const beam = ev.find((e) => e.type === 'beam');
      assert.ok(beam);
      assert.ok(Math.abs(beam.to.distanceTo(nearest.pos) - nearest.radius) < 1, `d ${d}, swap ${swap}, flip ${flip}: the beam ends ${beam.to.distanceTo(nearest.pos).toFixed(1)} from the nearest rock`);
    }
  }
});

test('a stun cancels a sniper\'s charge: it aims afresh afterwards', () => {
  const sim = arena();
  const s = sniperReady(sim);
  run(sim, 1.0);
  s.stun = 0.2;
  const ev = run(sim, 1.2);
  assert.ok(!ev.some((e) => e.type === 'beam'), 'no beam from the interrupted charge');
  assert.equal(hurt(sim), 0);
});

test('a minelayer sows enemy mines, at most six live at once', () => {
  const sim = arena();
  raider(sim, 'minelayer', 250, 80);
  let most = 0;
  run(sim, 30, undefined, () => { most = Math.max(most, sim.ordnance.countKind('mine', 'enemy')); });
  assert.ok(sim.ordnance.countKind('mine', 'enemy') > 0, 'it laid mines');
  assert.ok(most <= 6, `${most} live at once`);
  assert.equal(sim.ordnance.countKind('mine', 'player'), 0);
});

test('a missile frigate launches a pair of homing missiles at a player in range, slower than a boost', () => {
  const sim = arena();
  const f = raider(sim, 'frigate', 400);
  f.ai.timer = 0;
  const ev = run(sim, DT * 2);
  const missiles = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'enemy') missiles.push(o); });
  assert.equal(missiles.length, 2);
  assert.ok(ev.some((e) => e.type === 'missile' && e.owner === 'enemy'));
  for (const m of missiles) {
    assert.equal(m.target, sim.player);
    assert.ok(m.speed > sim.playerParams.maxSpeed && m.speed < sim.playerParams.boostSpeed, `speed ${m.speed}`);
  }
});

test('a shield drone wards the enemies near it: a quarter of the damage, and none of its effect out of range', () => {
  const sim = arena();
  const drone = raider(sim, 'shielder', 400, 0);
  const near = raider(sim, 'dart', 400, 40);
  const far = raider(sim, 'dart', 400, 300);
  const hold = () => {
    for (const [e, side] of [[drone, 0], [near, 40], [far, 300]]) { e.flight.position.copy(ahead(sim, 400, side)); e.flight.velocity.set(0, 0, 0); }
  };
  hold();
  run(sim, DT, undefined, hold);
  for (const e of [near, far]) e.dmg.shield = e.dmg.shieldMax = 0;
  const shoot = (e) => sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -600, 0), damage: 20, owner: 'player', life: 1, radius: 0.6 });
  shoot(near);
  shoot(far);
  const ev = run(sim, 0.2, undefined, hold);
  assert.equal(near.dmg.hullMax - near.dmg.hull, 5);
  assert.equal(far.dmg.hullMax - far.dmg.hull, 20);
  assert.ok(ev.some((e) => e.type === 'hit' && e.targetId === near.id && e.shield), 'a warded hit shows on the shield');
});

test('a stunned or dead shield drone wards nothing', () => {
  for (const how of ['stun', 'dead']) {
    const sim = arena();
    const drone = raider(sim, 'shielder', 400, 0);
    const dart = raider(sim, 'dart', 400, 30);
    dart.dmg.shield = dart.dmg.shieldMax = 0;
    const hold = () => { dart.flight.position.copy(ahead(sim, 400, 30)); drone.flight.position.copy(ahead(sim, 400, 0)); };
    if (how === 'stun') drone.stun = 10;
    else drone.dmg.hull = 0.01, sim.projectiles.spawn({ pos: drone.flight.position.clone().add(new Vector3(0, 20, 0)), vel: new Vector3(0, -600, 0), damage: 5, owner: 'player', life: 1, radius: 0.6 });
    run(sim, 0.1, undefined, hold);
    if (how === 'dead') assert.equal(drone.alive, false);
    sim.projectiles.spawn({ pos: dart.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -600, 0), damage: 20, owner: 'player', life: 1, radius: 0.6 });
    run(sim, 0.2, undefined, hold);
    assert.equal(dart.dmg.hullMax - dart.dmg.hull, 20, how);
  }
});

test('a gunboat\'s turrets fire at the player wherever its nose points', () => {
  const sim = arena();
  const pos = ahead(sim, 0, 200);
  const g = sim.spawnEnemy('gunboat', pos, facing(pos, pos.clone().add(new Vector3(0, 0, -1)).add(rightOf(sim.player.flight.quaternion, new Vector3()))));
  const ev = run(sim, 1.5);
  const shots = ev.filter((e) => e.type === 'shot' && e.id === g.id);
  assert.ok(shots.length >= 2, `${shots.length} shots`);
  for (const s of shots) {
    const toPlayer = sim.player.flight.position.clone().sub(s.pos).normalize();
    assert.ok(s.dir.dot(toPlayer) > 0.9, `a shot off target by ${Math.acos(s.dir.dot(toPlayer))} rad`);
  }
});

test('a player who sidesteps before the lock is still hit: the unlocked aim follows', () => {
  const sim = arena();
  sniperReady(sim);
  run(sim, 0.6); // well before the lock
  const p = sim.player.flight;
  p.position.addScaledVector(rightOf(p.quaternion, new Vector3()), 25);
  run(sim, 1.2);
  assert.equal(hurt(sim), 30);
});

test('two gunboats each aim their own turrets', () => {
  const sim = arena();
  const boats = [-200, 200].map((side) => { const pos = ahead(sim, 0, side); return sim.spawnEnemy('gunboat', pos, facing(pos, sim.player.flight.position)); });
  const ev = run(sim, 1.5);
  for (const g of boats) {
    const shots = ev.filter((e) => e.type === 'shot' && e.id === g.id);
    assert.ok(shots.length >= 2);
    for (const s of shots) assert.ok(s.dir.dot(sim.player.flight.position.clone().sub(s.pos).normalize()) > 0.9, 'a turret fired away from the player');
  }
});

test('a shield drone shelters a cluster even when its allies are spread far apart', () => {
  const sim = arena();
  const drone = raider(sim, 'shielder', 350, 0);
  const a = raider(sim, 'frigate', 450, -250);
  const b = raider(sim, 'sniper', 450, 250);
  const hold = () => { a.flight.position.copy(ahead(sim, 450, -250)); b.flight.position.copy(ahead(sim, 450, 250)); };
  let warded = 0;
  run(sim, 12, undefined, () => { hold(); if (a.wardedBy === drone.id || b.wardedBy === drone.id) warded++; });
  assert.ok(warded > 60 * 4, `warded for only ${warded} steps`);
});

test('a shield drone sends a ward as it starts to shelter, once until it shelters none', () => {
  const sim = arena();
  const drone = raider(sim, 'shielder', 400, 0);
  const dart = raider(sim, 'dart', 400, 40);
  const hold = () => {
    for (const [e, side] of [[drone, 0], [dart, 40]]) { e.flight.position.copy(ahead(sim, 400, side)); e.flight.velocity.set(0, 0, 0); }
  };
  const wards = (ev) => ev.filter((e) => e.type === 'ward');
  const first = wards(run(sim, 0.5, undefined, hold));
  assert.equal(first.length, 1);
  assert.equal(first[0].id, drone.id);
  assert.ok(first[0].pos.isVector3, 'a ward has no place');
  assert.equal(wards(run(sim, 0.5, undefined, hold)).length, 0, 'it warded again while warding');
  drone.stun = 1; // it shelters none while stunned
  run(sim, 0.2, undefined, hold);
  drone.stun = 0;
  assert.equal(wards(run(sim, 0.5, undefined, hold)).length, 1, 'no ward as it took up warding again');
});
