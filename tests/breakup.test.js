// How a destroyed ship breaks up (src/sim/wreck.js and the wreck hulks in src/sim/world.js): the cut it breaks along,
import { FALLS } from '../src/sim/breakup.js';
// and a big wreck's hulks, real cover that drifts, slows, fades and goes, within a bound; all of it the same every run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planBuilt } from './shipkit.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { BIG_WRECK, HULK_FADE, HULK_LIFE, MAX_WRECK_HULKS, WRECK_CHUNKS, cutPlan, nearestSeed, wreckClass } from '../src/sim/wreck.js';
import { DT, arena, controls, inRun } from './simkit.js';

test('a wreck is big by its kind of ship (a missile frigate and up), capital for a boss, only in space, never a part or the player', () => {
  assert.equal(BIG_WRECK, 4);
  // Each at the top of its kind's size: one strafer is no bigger a wreck than another.
  const ship = (role, extra = {}) => ({ role, plan: { role }, radius: ROLE_RADIUS[role][1], mount: null, ...extra });
  for (const role of ['dart', 'strafer', 'mattock', 'jelly', 'veilwing', 'barbshell']) assert.equal(wreckClass(ship(role), true), 'small', role);
  for (const role of ['frigate', 'gunboat', 'mimic', 'freighter', 'relay', 'tender']) assert.equal(wreckClass(ship(role), true), 'big', role);
  for (const role of ['carrier', 'dreadnought', 'arsenal', 'devilfish', 'stormfort', 'ironmaw', 'ovarch']) assert.equal(wreckClass(ship(role), true), 'capital', role);
  assert.equal(wreckClass(ship('dreadnought'), false), 'small', 'a wreck on a surface leaves no hulk');
  assert.equal(wreckClass(ship('plate', { mount: {} }), true), 'small', "a boss's part breaks with it");
  assert.equal(wreckClass(ship('gunboat', { role: 'player' }), true), 'small');
});

test("a ship's cut is its own: the same from the same draws, spread along its length, each part sample in its nearest cell", () => {
  const plan = planBuilt(createRng(4), 'frigate');
  const a = cutPlan(plan, createRng(9), 4), b = cutPlan(plan, createRng(9), 4);
  assert.equal(a.length, 4);
  a.forEach((c, k) => assert.ok(c.seed.equals(b[k].seed) && c.center.equals(b[k].center) && c.reach === b[k].reach, `cell ${k} differs`));
  const seeds = a.map((c) => c.seed);
  // Spread along its longest extent: the seeds are in order and apart along one axis.
  const spread = ['x', 'y', 'z'].map((ax) => Math.max(...seeds.map((s) => s[ax])) - Math.min(...seeds.map((s) => s[ax])));
  assert.ok(Math.max(...spread) > plan.radius * 0.8, `the seeds bunch: ${spread}`);
  for (const c of a) assert.ok(c.reach > 0 && c.reach < plan.radius * 2, `a cell's reach ${c.reach}`);
  for (const p of plan.parts) {
    const at = new Vector3(...p.pos), k = nearestSeed(seeds, at);
    assert.ok(a[k].center.distanceTo(at) <= a[k].reach + 1e-9, 'a part lies outside its own cell');
  }
});

/** `sim` with one `role` spawned `ahead` of the player, here now (its jump in over). */
function oneAhead(sim, role, ahead = 300) {
  const [e] = role === 'carrier' ? [sim.spawnBoss(new Vector3(0, 0, -ahead), role)] : sim.spawnGroup(role, new Vector3(0, 0, -ahead), 1);
  e.arrival = 0;
  for (const p of e.parts ?? []) p.arrival = 0;
  return e;
}

/** Destroy every enemy now (the debug key's way, unscored); the events of that step. */
function killAll(sim) {
  sim.killAllEnemies();
  return sim.drainEvents();
}

test('a missile frigate leaves two hulks in the obstacle grid; a dart none', () => {
  const sim = arena();
  oneAhead(sim, 'frigate');
  const events = killAll(sim);
  const ex = events.find((e) => e.type === 'explode' && e.role === 'frigate');
  assert.equal(ex.wreck.cells.length, WRECK_CHUNKS.big);
  assert.equal(ex.wreck.cells.filter((c) => c.hulk).length, 2);
  assert.equal(sim.wreckHulks.length, 2);
  for (const h of sim.wreckHulks) {
    assert.equal(h.hp, Infinity);
    assert.ok(sim.obstacleGrid.query(h.pos, 1).includes(h), 'a hulk is not in the obstacle grid');
  }
  const darts = arena();
  oneAhead(darts, 'dart');
  const dartEx = killAll(darts).find((e) => e.type === 'explode' && e.role === 'dart');
  assert.equal(dartEx.wreck.cells.length, WRECK_CHUNKS.small);
  assert.ok(dartEx.wreck.cells.every((c) => c.hulk === null));
  assert.equal(darts.wreckHulks.length, 0);
});

test("a boss (but a warship, which breaks where it is cut) leaves three hulks, its parts none; a ground target's wreck leaves none", () => {
  const sim = arena();
  oneAhead(sim, 'ironmaw', 600);
  killAll(sim);
  assert.equal(sim.wreckHulks.length, 3);
  const ground = inRun('rocky', 6);
  const [t] = ground.enemies.filter((e) => e.grounded);
  assert.ok(t, 'no ground target');
  ground.killAllEnemies();
  assert.equal(ground.wreckHulks.length, 0);
});

test('a hulk is real cover: a bolt fired through it stops on it, and a ship flown into it is pushed out', () => {
  const sim = arena();
  oneAhead(sim, 'frigate');
  killAll(sim);
  const h = sim.wreckHulks[0];
  for (const x of sim.wreckHulks) x.vel.set(0, 0, 0); // held still, to aim at
  const from = h.pos.clone().add(new Vector3(0, 0, h.radius + 30));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, 0, -600), damage: 10, owner: 'player', life: 1, radius: 0.5 });
  let stopped = null;
  for (let i = 0; i < 20 && !stopped; i++) {
    sim.step(DT, controls(sim));
    stopped = sim.drainEvents().find((e) => e.type === 'hit' && e.targetId === null) ?? null;
  }
  assert.ok(stopped, 'the bolt flew through the hulk');
  assert.ok(sim.wreckHulks.some((x) => stopped.pos.distanceTo(x.pos) <= x.radius + 1), 'it stopped on no hulk'); // the other may stand in front
  // The player, put inside it, is pushed out to its surface.
  sim.player.flight.position.copy(h.pos).add(new Vector3(0.5, 0, 0));
  sim.player.flight.velocity.set(0, 0, 0);
  sim.step(DT, controls(sim));
  assert.ok(sim.player.flight.position.distanceTo(h.pos) >= h.radius, 'the player flies inside a hulk');
});

test('no hulk is born on a ship: not on the player, not on a wingman beside the wreck', () => {
  const touches = (h, s) => h.pos.distanceTo(s.flight.position) < h.radius + s.radius * 0.8; // as a ship bumps a hulk
  const sim = arena();
  const e = oneAhead(sim, 'gunboat');
  e.flight.position.copy(sim.player.flight.position).add(new Vector3(0, 0, -2)); // right against the player
  killAll(sim);
  assert.ok(!sim.wreckHulks.some((h) => touches(h, sim.player)), 'a hulk was born around the player');

  const wing = arena();
  wing.callWing();
  const [w] = wing.wing;
  w.arrival = 0;
  const g = oneAhead(wing, 'gunboat');
  w.flight.position.copy(g.flight.position).add(new Vector3(0, 0, 2.5)); // tucked in against the gunboat
  killAll(wing);
  assert.ok(wing.wreckHulks.length < 2, 'the hulk on the wingman was kept');
  assert.ok(!wing.wreckHulks.some((h) => touches(h, w)), 'a hulk was born around a wingman');
});

test("a wreck's cut draws nothing from the fight's own stream", () => {
  const sim = arena();
  oneAhead(sim, 'frigate');
  let draws = 0;
  for (const [k, f] of Object.entries(sim.rng)) if (typeof f === 'function' && k !== 'fork') sim.rng[k] = (...a) => (draws++, f(...a));
  killAll(sim);
  assert.equal(sim.wreckHulks.length, 2);
  assert.equal(draws, 0, "breaking a wreck shifts the fight's draws");
});

test('of the blasts of a boss as she goes, those she splits in are marked, as her death is heard for them, and no other', () => {
  const sim = arena(), marked = [], others = [];
  oneAhead(sim, 'dreadnought', 600);
  killAll(sim);
  for (let i = 0; i < 60 * 8; i++) {
    for (const ev of sim.drainEvents()) {
      if (ev.type !== 'explode') continue;
      (ev.splits ? marked : others).push(i / 60);
    }
    sim.step(1 / 60, controls(sim));
  }
  assert.ok(marked.length > 0 && marked.every((t) => Math.abs(t - FALLS) < 0.1), `splits at ${FALLS}, marked at ${marked}`);
  assert.ok(others.some((t) => t < FALLS - 0.1), 'the blasts before it are heard');
});

test('hulks drift with their ship, slow down, then shrink away and leave the grid', () => {
  const sim = arena();
  const e = oneAhead(sim, 'frigate');
  e.flight.velocity.set(40, 0, 0);
  killAll(sim);
  const h = sim.wreckHulks[0], start = h.pos.clone(), r = h.radius;
  assert.ok(h.vel.x > 15, `a hulk keeps none of its ship's momentum: ${h.vel.x}`);
  const speed0 = h.vel.length();
  for (let t = 0; t < 2; t += DT) sim.step(DT, controls(sim));
  assert.ok(h.pos.x > start.x + 20, 'it does not drift');
  assert.ok(h.vel.length() < speed0, 'it does not slow');
  for (let t = 2; t < HULK_LIFE.big - HULK_FADE / 2; t += DT) sim.step(DT, controls(sim));
  assert.ok(h.alive && h.radius < r * 0.75 && h.radius > 0, `mid-fade its sphere is ${h.radius} of ${r}`);
  for (let t = 0; t < HULK_FADE; t += DT) sim.step(DT, controls(sim));
  assert.equal(h.alive, false);
  assert.equal(sim.wreckHulks.length, 0);
  assert.ok(!sim.obstacleGrid.query(h.pos, r).includes(h), 'a gone hulk stays in the grid');
});

test('never more than the bound of hulks: past it the oldest fades', () => {
  const sim = arena();
  for (let i = 0; i < 10; i++) {
    const e = oneAhead(sim, 'gunboat', 300 + i * 200);
    e.flight.position.x = i * 150;
    killAll(sim);
    sim.step(DT, controls(sim));
  }
  assert.ok(sim.wreckHulks.length <= MAX_WRECK_HULKS + 2 * 4, 'hulks pile up'); // fading ones finish within HULK_FADE
  for (let t = 0; t < HULK_FADE + DT; t += DT) sim.step(DT, controls(sim));
  assert.ok(sim.wreckHulks.length <= MAX_WRECK_HULKS, `${sim.wreckHulks.length} hulks`);
});

test('the same seed breaks the same way, and the fight after it runs the same', () => {
  const play = () => {
    const sim = arena();
    oneAhead(sim, 'frigate');
    oneAhead(sim, 'gunboat', 500);
    const cut = killAll(sim).filter((e) => e.type === 'explode').map((e) => e.wreck.cells.map((c) => [c.seed.toArray(), c.hulk?.radius ?? null]));
    oneAhead(sim, 'dart', 400);
    for (let t = 0; t < 3; t += DT) sim.step(DT, controls(sim, { fire: true }));
    return JSON.stringify({ cut, hulks: sim.wreckHulks.map((h) => h.pos.toArray()), enemies: sim.enemies.map((e) => e.flight.position.toArray()), rng: sim.rng.next() });
  };
  assert.equal(play(), play());
});
