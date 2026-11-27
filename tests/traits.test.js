// The ships' traits and signature tracks, each applied where its system lives: the modules' and secondaries' numbers,
// the hull's hit cap, the boost's top speed, the magnet, the warp repair, and the Nightjar's Shade window in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { createModule, moduleStats, relayCooldowns } from '../src/sim/modules.js';
import { secondaryStats } from '../src/sim/weapons.js';
import { applyDamage, createDamageable } from '../src/sim/damage.js';
import { scaledParams } from '../src/sim/flight.js';
import { wingShip } from '../src/sim/wing.js';
import { DROP_LIFE, MAGNET, createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { BASE_SHIP, SHIPS, shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { advanceRun, createRun, routeCards } from '../src/sim/run.js';
import { DT, controls, run } from './simkit.js';

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

/** Ship `id`'s stats with its tracks at 1 but those in `tracks`. */
function statsOf(id, tracks = {}) {
  const progress = startingProgress(0);
  const base = Object.fromEntries(trackIds(id).map((t) => [t, 1]));
  progress.fleet = { ...progress.fleet, [id]: { tracks: { ...base, ...tracks }, secondarySlots: SHIPS[id].slots.secondary[1], moduleSlots: SHIPS[id].slots.module[1] } };
  return shipStats(progress, id);
}

/** A sim flying ship `id` (see statsOf) with `loadout`, invincible, the rocks pushed out of the way. */
function flying(id, loadout, tracks = {}) {
  const sim = createSim({ seed: 5, environment: 'belt', tuning: TUNING_DEFAULTS, loadout: mergeLoadout(loadout), ship: statsOf(id, tracks) });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
}

const press = (sim, extra) => [...run(sim, DT, () => controls(sim)), ...run(sim, DT, () => controls(sim, extra))];
const Q = { modules: [true, false, false] }, E = { modules: [false, true, false] };

// ---- The numbers ----

test("a ship's module numbers: the Tender's run 25% longer (repair's hull with them), Workshop cuts cooldowns, the Nightjar's cloak cools in half", () => {
  for (const id of ['repair', 'overdrive', 'cloak', 'flares']) assert.deepEqual(moduleStats(id, 3, BASE_SHIP), statsFor(id, 3), `${id} on the stock ship`);
  const tender = statsOf('tendership', { workshop: 3 });
  const repair = moduleStats('repair', 2, tender), cat = statsFor('repair', 2);
  close(repair.duration, cat.duration * 1.25, 'repair runs longer');
  close(repair.amount, cat.amount * 1.25, 'and mends as much more');
  close(repair.cooldown, cat.cooldown * 0.9, 'Workshop at 3');
  const cloak = moduleStats('cloak', 1, statsOf('nightjar', { baffles: 3 }));
  close(cloak.cooldown, statsFor('cloak', 1).cooldown * 0.5, 'Shade halves the cloak cooldown');
  close(cloak.duration, statsFor('cloak', 1).duration + 1, 'Baffles at 3: +1 s');
  close(moduleStats('overdrive', 1, statsOf('nightjar', { baffles: 3 })).duration, statsFor('overdrive', 1).duration, 'Baffles is the cloak only');
  const m = createModule('cloak', 1, 2, cloak);
  assert.deepEqual([m.slot, m.stats], [2, cloak]);
});

test("Relay: a module's end cuts every other module's cooldown, never below 0", () => {
  const [a, b, c] = ['cloak', 'repair', 'overdrive'].map((id, slot) => createModule(id, 1, slot));
  a.cooldown = 10;
  b.cooldown = 2;
  c.cooldown = 5;
  relayCooldowns([a, b, c], c, 3);
  assert.deepEqual([a.cooldown, b.cooldown, c.cooldown], [7, 0, 5]);
});

test("a ship's secondary numbers: Deep racks holds one more, Loaders shortens the recharge, Long reach lengthens the Lance", () => {
  for (const id of ['seeker', 'lance', 'mines']) assert.deepEqual(secondaryStats(id, 2, BASE_SHIP), statsFor(id, 2), `${id} on the stock ship`);
  const mattock = statsOf('mattock', { loaders: 2 });
  const seeker = secondaryStats('seeker', 1, mattock);
  assert.equal(seeker.charges, statsFor('seeker', 1).charges + 1);
  close(seeker.recharge, statsFor('seeker', 1).recharge * 0.95, 'Loaders at 2');
  const interceptor = statsOf('interceptor');
  close(secondaryStats('lance', 1, interceptor).range, 1200 * (4 / 3), 'the Lance a third further');
  assert.equal(secondaryStats('flak', 1, interceptor).range, statsFor('flak', 1).range, 'Long reach is the Lance only');
});

test('Bulkheads: no single hit takes more than its share of the hull, but an infinite one (a crash) still destroys', () => {
  const d = createDamageable({ hull: 100, shield: 20, hitCap: 0.2 });
  const r = applyDamage(d, 500);
  assert.deepEqual([r.shieldDamage, r.hullDamage, d.hull], [20, 20, 80]);
  applyDamage(d, 15);
  assert.equal(d.hull, 65, 'a small hit whole');
  assert.equal(applyDamage(d, Infinity).destroyed, true);
  const plain = createDamageable({ hull: 100 });
  applyDamage(plain, 60);
  assert.equal(plain.hull, 40, 'no cap by default');
});

test("Afterburner raises the boost's top speed only; a wingman's ship has none", () => {
  const ship = statsOf('interceptor', { afterburner: 5 });
  const p = scaledParams(TUNING_DEFAULTS, ship);
  close(p.boostSpeed, TUNING_DEFAULTS.boostSpeed * SHIPS.interceptor.speed * 1.16, 'boost top speed');
  close(p.maxSpeed, TUNING_DEFAULTS.maxSpeed * SHIPS.interceptor.speed, 'top speed unchanged');
  close(p.boostMax, TUNING_DEFAULTS.boostMax * SHIPS.interceptor.boost, 'boost tank unchanged');
  const w = scaledParams(TUNING_DEFAULTS, wingShip('interceptor'));
  close(w.boostSpeed, TUNING_DEFAULTS.boostSpeed * SHIPS.interceptor.speed, 'a wingman flies the ship only');
});

test('Patchwork: a warp mends 30% of the Wayfarer\'s hull, 20% of any other ship\'s', () => {
  const sim = (hull, ship) => ({ ship: shipStats(startingProgress(0), ship),
    score: 0, kills: 0, cleared: true, chips: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
    player: { dmg: { hull, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 },
  });
  for (const [ship, mended] of [['wayfarer', 70], ['gunship', 60], ['mattock', 60]]) {
    const r = createRun(42, [], ship);
    assert.equal(advanceRun(r, sim(40, ship), routeCards(r)[0]).hull, mended, ship);
  }
});

// ---- In the sim ----

test("the Nightjar's cloak cools in half the Wayfarer's time", () => {
  for (const [id, share] of [['wayfarer', 1], ['nightjar', 0.5]]) {
    const sim = flying(id, { modules: [{ id: 'cloak', level: 1 }] });
    press(sim, Q);
    run(sim, statsFor('cloak', 1).duration + 0.1, () => controls(sim));
    const m = sim.player.modules[0];
    assert.equal(m.active, 0, `${id}: the cloak ran out`);
    assert.ok(Math.abs(m.cooldown - statsFor('cloak', 1).cooldown * share) < 0.2, `${id}: cooling ${m.cooldown}`);
  }
});

test("Shade: a bolt fired cloaked and every shot for 2 s after the cloak ends do +50% damage, secondaries too, then none", () => {
  const sim = flying('nightjar', { secondarySlots: 1, secondaries: [{ id: 'mines', level: 1 }, null, null, null], modules: [{ id: 'cloak', level: 1 }] });
  const bolt = 10 * SHIPS.nightjar.damage;
  press(sim, Q);
  assert.equal(sim.player.cloaked, true);
  run(sim, DT, () => controls(sim, { fire: true }));
  close(sim.player.primary.shot.damage, bolt * 1.5, 'the bolt that breaks the cloak');
  assert.equal(sim.player.cloaked, false, 'the shot broke it');
  run(sim, 1, () => controls(sim));
  run(sim, DT, () => controls(sim, { secondary: true }));
  const mines = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine') mines.push(o.damage); });
  assert.deepEqual(mines, [statsFor('mines', 1).damage * 1.5], 'a mine dropped in the window');
  run(sim, 1.1, () => controls(sim));
  close(sim.player.primary.shot.damage, bolt, 'the window is shut');
  const plain = flying('wayfarer', { modules: [{ id: 'cloak', level: 1 }] });
  press(plain, Q);
  run(plain, DT, () => controls(plain, { fire: true }));
  close(plain.player.primary.shot.damage, 10, 'no Shade on another ship');
});

test("Shade's window opens when the cloak runs out too", () => {
  const sim = flying('nightjar', { modules: [{ id: 'cloak', level: 1 }] });
  press(sim, Q);
  run(sim, statsFor('cloak', 1).duration + 0.5, () => controls(sim));
  assert.equal(sim.player.cloaked, false);
  close(sim.player.primary.shot.damage, 15, 'inside the window');
});

test("Relay in the sim: the Tender's overdrive running out cuts its cooling cloak's wait by 3 s; its modules run 25% longer", () => {
  const sim = flying('tendership', { moduleSlots: 2, modules: [{ id: 'cloak', level: 1 }, { id: 'overdrive', level: 1 }, null] });
  const [cloak, overdrive] = sim.player.modules;
  close(overdrive.stats.duration, statsFor('overdrive', 1).duration * 1.25, 'overdrive runs longer');
  press(sim, Q);
  run(sim, cloak.stats.duration + 0.1, () => controls(sim)); // the cloak runs out and cools
  press(sim, E);
  let ran = DT, before = 0;
  while (overdrive.active > 0) {
    before = cloak.cooldown;
    run(sim, DT, () => controls(sim));
    ran += DT;
  }
  assert.ok(Math.abs(ran - overdrive.stats.duration) < 0.05, `overdrive ran ${ran}`);
  assert.ok(before > 3, 'the cloak still had more than 3 s to cool');
  close(cloak.cooldown, before - DT - 3, 'the cloak lost 3 s of its wait as the overdrive ended');
});

test('Bulkheads in the sim: a big hit takes at most 20% of the Gunship\'s hull', () => {
  for (const [id, left] of [['gunship', 0.8], ['wayfarer', null]]) {
    const sim = flying(id, {});
    sim.invincible = false;
    const d = sim.player.dmg;
    d.shield = 0;
    sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 1e4, owner: 'enemy', life: 1, radius: 0.6 });
    run(sim, DT * 3, () => controls(sim));
    if (left === null) assert.equal(sim.player.alive, false, `${id} dies of it`);
    else close(d.hull, d.hullMax * left, `${id} hull`);
  }
});

test('Tractor pulls drops in from 20% further at level 2', () => {
  for (const [tractor, pulled] of [[1, false], [2, true]]) {
    const sim = flying('wayfarer', {}, { tractor });
    const f = sim.player.flight;
    f.velocity.set(0, 0, 0);
    const p = sim.pickups.find((x) => !x.alive);
    Object.assign(p, { kind: 'credits', alive: true, life: DROP_LIFE });
    p.pos.copy(f.position).add(new Vector3(MAGNET * 1.1, 0, 0));
    p.vel.set(0, 0, 0);
    sim.step(DT, controls(sim));
    assert.equal(p.vel.length() > 1, pulled, `tractor ${tractor}: ${p.vel.length()}`);
  }
});

test('the Mattock arms its secondaries with one more charge each', () => {
  const sim = flying('mattock', { secondarySlots: 2, secondaries: [{ id: 'seeker', level: 1 }, { id: 'mines', level: 1 }, null, null] });
  assert.deepEqual(sim.player.secondaries.map((s) => s.charges), [statsFor('seeker', 1).charges + 1, statsFor('mines', 1).charges + 1]);
});
