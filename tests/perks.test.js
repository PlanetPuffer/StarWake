// The mastery perks' rules, each where its system lives: the item numbers (modules, secondaries, the primary), the
// flight numbers, and in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ITEMS, statsFor } from '../src/sim/arsenal.js';
import { moduleStats } from '../src/sim/modules.js';
import { createSecondary, secondaryStats, stepSecondary } from '../src/sim/weapons.js';
import { createPrimary, primaryShot } from '../src/sim/guns.js';
import { forwardOf, scaledParams, upOf } from '../src/sim/flight.js';
import { hullPoint } from '../src/sim/boss.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { CHIP_CREDITS, DROP_LIFE, HULL_PATCH, createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { createRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { BASE_SHIP, mergeProgress, shipStats } from '../src/sim/progress.js';
import { DT, controls, dartAhead, landed, run } from './simkit.js';

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

/** Ship `id` as it flies with `perks` chosen (its ranks reached), its tracks stock. */
function perked(id, perks) {
  const points = [0, 10, 30, 60][perks.length];
  return shipStats(mergeProgress({ fleet: { wayfarer: {}, [id]: {} }, ship: id, mastery: { [id]: { points, perks } } }, 0));
}

// ---- The item numbers ----

test('Deep weld: repair mends 40% more, the drone hits 20% softer; Twin wing: the drone fires 30% faster, repair mends 20% less', () => {
  const weld = perked('tendership', ['a', 'a']), twin = perked('tendership', ['a', 'b']);
  const repair = statsFor('repair', 2), drone = statsFor('drone', 2);
  close(moduleStats('repair', 2, weld).amount, repair.amount * 1.25 * 1.25 * 1.4, 'Deep weld, with Relay and Long shift');
  close(moduleStats('drone', 2, weld).damage, drone.damage * 0.8, 'Deep weld: drone damage');
  close(moduleStats('drone', 2, weld).fireRate, drone.fireRate, 'Deep weld: drone rate');
  close(moduleStats('drone', 2, twin).fireRate, drone.fireRate * 1.3, 'Twin wing: drone rate');
  close(moduleStats('repair', 2, twin).amount, repair.amount * 1.25 * 1.25 * 0.8, 'Twin wing: repair');
});

test('Long shift stacks with Relay; Turnaround cuts the cooldowns and shortens the runs', () => {
  const od = statsFor('overdrive', 1);
  const long = moduleStats('overdrive', 1, perked('tendership', ['a']));
  close(long.duration, od.duration * 1.5625, 'about 56% longer');
  close(long.cooldown, od.cooldown * 1.1, 'cooldown +10%');
  const turn = moduleStats('overdrive', 1, perked('tendership', ['b']));
  close(turn.duration, od.duration * 1.25 * 0.8, 'runs 20% shorter');
  close(turn.cooldown, od.cooldown * 0.85, 'cooldown −15%');
});

test("the Mattock's perks: Heavy loads, Fast loaders, Barrage and Hard lock", () => {
  const seeker = statsFor('seeker', 1), flak = statsFor('flak', 1), mines = statsFor('mines', 1), swarm = statsFor('swarm', 1);
  const heavy = perked('mattock', ['a']);
  close(secondaryStats('seeker', 1, heavy).damage, seeker.damage * 1.1, 'Heavy loads: damage');
  close(secondaryStats('seeker', 1, heavy).recharge, seeker.recharge * 1.1, 'Heavy loads: recharge');
  const fast = perked('mattock', ['b']);
  close(secondaryStats('seeker', 1, fast).recharge, seeker.recharge * 0.85, 'Fast loaders: recharge');
  close(secondaryStats('seeker', 1, fast).damage, seeker.damage * 0.9, 'Fast loaders: damage');
  const barrage = perked('mattock', ['a', 'a', 'a']);
  close(secondaryStats('flak', 1, barrage).blast, flak.blast * 1.2, 'Barrage: wider');
  close(secondaryStats('flak', 1, barrage).damage, flak.damage * 1.1 * 0.9, 'Barrage: damage, with Heavy loads');
  const lock = perked('mattock', ['b', 'a', 'b']);
  close(secondaryStats('seeker', 1, lock).lockTime, seeker.lockTime * 0.75, 'Hard lock: the seeker locks faster');
  close(secondaryStats('swarm', 1, lock).paintInterval, swarm.paintInterval * 0.75, 'Hard lock: the swarm paints faster');
  close(secondaryStats('mines', 1, lock).blast, mines.blast * 0.9, 'Hard lock: smaller blasts');
  assert.equal(secondaryStats('emp', 1, lock).radius, statsFor('emp', 1).radius, 'the EMP is no blast');
});

test("Hair trigger: the Lance charges and overcharges 20% faster and hits 15% softer", () => {
  const lance = statsFor('lance', 1), st = secondaryStats('lance', 1, perked('interceptor', ['b']));
  close(st.chargeTime, lance.chargeTime / 1.2, 'charge');
  close(st.overchargeTime, lance.overchargeTime / 1.2, 'the overcharge runs 20% faster too');
  close(st.damage, lance.damage * 0.85, 'damage');
  close(st.range, lance.range * 4 / 3, 'Long reach still');
});

test('secondaries keep at least one charge (Spare parts)', () => {
  const spare = perked('tendership', ['a', 'a', 'a']);
  assert.equal(secondaryStats('lance', 1, spare).charges, 1, 'a 1-charge Lance');
  assert.equal(secondaryStats('flak', 1, spare).charges, statsFor('flak', 1).charges - 1, 'flak loses one');
});

test('Needle: the rail driver pierces one more ship, a tenth slower; the other primaries as they were', () => {
  const needle = perked('interceptor', ['a']), stock = perked('interceptor', []);
  const rail = createPrimary('rail', 1), plain = createPrimary('rail', 1);
  const shot = { ...primaryShot(rail, TUNING_DEFAULTS, null, needle) }, base = { ...primaryShot(plain, TUNING_DEFAULTS, null, stock) };
  assert.equal(shot.pierce, base.pierce + 1);
  close(shot.period, base.period / 0.9, 'rate −10%');
  const pulse = primaryShot(createPrimary('pulse', 1), TUNING_DEFAULTS, null, needle);
  assert.equal(pulse.pierce, 1);
  close(pulse.period, primaryShot(createPrimary('pulse', 1), TUNING_DEFAULTS, null, stock).period, 'the pulse blasters unchanged');
});

test('an enemy lock slowed (Low signature) takes that much longer to lock', () => {
  const target = { alive: true, hidden: false, role: 'player', flight: {} };
  const lockIn = (slow) => {
    const s = createSecondary('seeker', 1);
    stepSecondary(s, { held: true, target, candidates: [], slow }, 1 / 60); // the press
    let t = 0;
    while (s.phase !== 'locked' && t < 10) { stepSecondary(s, { held: true, target, candidates: [], slow }, 0.01); t += 0.01; }
    return t;
  };
  const plain = lockIn(1), slowed = lockIn(1.25);
  assert.ok(Math.abs(slowed - plain * 1.25) < 0.02, `${slowed} vs ${plain} × 1.25`);
});

test("Field kit's refill cost slows the boost's refill only", () => {
  const kit = perked('wayfarer', ['a', 'a', 'b']);
  const p = scaledParams(TUNING_DEFAULTS, kit), base = scaledParams(TUNING_DEFAULTS, BASE_SHIP);
  close(p.boostRefill, base.boostRefill * 0.9, 'refill');
  close(p.boostMax, base.boostMax, 'capacity');
});

// ---- In the sim ----

/** A quiet sim flying ship `id` with `perks` (see perked) and `loadout`, the rocks pushed away; mortal unless `invincible`. */
function flown(id, perks, loadout = {}, { invincible = false, seed = 5 } = {}) {
  const sim = createSim({ seed, environment: 'belt', tuning: TUNING_DEFAULTS, loadout: mergeLoadout(loadout), ship: perked(id, perks) });
  sim.invincible = invincible;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
}

const pressKey = (sim, extra) => [...run(sim, DT, () => controls(sim)), ...run(sim, DT, () => controls(sim, extra))];
const Q = { modules: [true, false, false] };

/** An enemy bolt of `damage` into the player from just ahead, its shield down; the hull it took. */
function hitPlayer(sim, damage, extra = {}) {
  const d = sim.player.dmg, before = d.hull;
  d.shield = 0;
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage, owner: 'enemy', life: 1, radius: 0.6 });
  run(sim, DT * 3, () => controls(sim, extra));
  return before - d.hull;
}

test('Scrapper: a hull patch mends 25%; Prospector: a chip pays 40', () => {
  const touch = (sim, kind) => {
    const p = sim.pickups.find((x) => !x.alive);
    Object.assign(p, { kind, alive: true, life: DROP_LIFE });
    p.pos.copy(sim.player.flight.position);
    sim.step(DT, controls(sim));
    return sim.drainEvents().filter((e) => e.type === 'pickup');
  };
  for (const [perks, mend, pay] of [[['a', 'a'], 0.25, 15], [['a', 'b'], 0.1, 40], [[], HULL_PATCH, CHIP_CREDITS]]) {
    const sim = flown('wayfarer', perks);
    const d = sim.player.dmg;
    d.hull = d.hullMax / 2;
    touch(sim, 'hull');
    close(d.hull, d.hullMax * (0.5 + mend), `${perks}: mended`);
    assert.deepEqual(touch(sim, 'credits').map((e) => [e.kind, e.credits]), [['credits', pay]], `${perks}: the pickup says what it paid`);
    assert.equal(sim.chips, pay, `${perks}: paid`);
  }
});

test('Second wind: once a sector, a hit to 20% hull refills the shield', () => {
  const sim = flown('wayfarer', ['a', 'a', 'a']);
  const d = sim.player.dmg;
  d.hull = d.hullMax * 0.3;
  hitPlayer(sim, d.hullMax * 0.15);
  close(d.shield, d.shieldMax, 'refilled');
  assert.equal(sim.player.perkUses.secondWind, true);
  d.hull = d.hullMax * 0.3;
  hitPlayer(sim, d.hullMax * 0.15);
  assert.equal(d.shield, 0, 'not twice');
  const plain = flown('wayfarer', ['a', 'a', 'b']);
  plain.player.dmg.hull = plain.player.dmg.hullMax * 0.3;
  hitPlayer(plain, plain.player.dmg.hullMax * 0.15);
  assert.equal(plain.player.dmg.shield, 0, 'Field kit has no second wind');
});

test('Second wind on the hit that breaks the shield: no SHIELDS DOWN over the refilled shield', () => {
  const breakAt30 = (perks) => {
    const sim = flown('wayfarer', perks);
    const d = sim.player.dmg;
    d.hull = d.hullMax * 0.3;
    d.shield = 5;
    sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 5 + d.hullMax * 0.15, owner: 'enemy', life: 1, radius: 0.6 });
    const events = run(sim, DT * 3, () => controls(sim));
    return { sim, downs: events.filter((e) => e.type === 'shieldDown').length };
  };
  const wind = breakAt30(['a', 'a', 'a']);
  close(wind.sim.player.dmg.shield, wind.sim.player.dmg.shieldMax, 'refilled');
  assert.equal(wind.downs, 0, 'SHIELDS DOWN over a full shield');
  assert.equal(breakAt30(['a', 'a', 'b']).downs, 1, 'without Second wind the shield goes down');
});

test('Slipstream: a kill while boosting refunds 20% of the boost', () => {
  const boostAfterKill = (perks, boosting) => {
    const sim = flown('interceptor', perks, {}, { invincible: true });
    const e = dartAhead(sim, 40);
    run(sim, DT * 5, () => controls(sim, { boost: boosting }));
    sim.player.flight.boost = 50;
    sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -600, 0), damage: 1e6, owner: 'player', life: 0.1, radius: 0.6 });
    run(sim, DT * 2, () => controls(sim, { boost: boosting }));
    assert.equal(e.alive, false, 'the dart is down');
    return sim.player.flight.boost;
  };
  const max = scaledParams(TUNING_DEFAULTS, perked('interceptor', ['a', 'a'])).boostMax;
  close(boostAfterKill(['a', 'a'], true) - boostAfterKill(['a', 'b'], true), max * 0.2, 'refunded');
  close(boostAfterKill(['a', 'a'], false), boostAfterKill(['a', 'b'], false), 'not boosting: nothing');
});

test('Marksman hits harder beyond 600 and softer inside 200; Knife fighter the reverse', () => {
  const dealt = (perks, ahead) => {
    const sim = flown('interceptor', perks, {}, { invincible: true });
    const e = dartAhead(sim, ahead);
    sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -600, 0), damage: 10, owner: 'player', life: 0.1, radius: 0.6 });
    run(sim, DT * 2, () => controls(sim));
    return e.dmg.hullMax - e.dmg.hull;
  };
  for (const [perks, near, mid, far] of [[['a', 'a', 'a'], 8, 10, 12], [['a', 'a', 'b'], 12, 10, 8], [['a', 'a'], 10, 10, 10]]) {
    close(dealt(perks, 100), near, `${perks} inside 200`);
    close(dealt(perks, 400), mid, `${perks} between`);
    close(dealt(perks, 700), far, `${perks} beyond 600`);
  }
});

test('Ablative waits 1 s longer for the shield; Quick seals 1 s less', () => {
  const delay = ITEMS.standard.base.regenDelay;
  assert.equal(flown('gunship', ['a']).player.dmg.regenDelay, delay + 1);
  assert.equal(flown('gunship', ['b']).player.dmg.regenDelay, delay - 1);
  close(flown('gunship', ['b'], { shield: { id: 'rapid', level: 1 } }).player.dmg.regenDelay, 0.2, 'the rapid shield: 1.2 − 1');
  assert.equal(flown('gunship', []).player.dmg.regenDelay, delay, 'no perk');
});

test('Ram plate: a crash into rock hurts half as much', () => {
  const crash = (perks) => {
    const sim = createSim({ seed: 2, ship: perked('gunship', perks) });
    const rock = sim.asteroids.filter((a) => !a.satellite).reduce((a, b) => (b.radius > a.radius ? b : a));
    const p = sim.player.flight, d = sim.player.dmg;
    p.position.copy(rock.pos).add(new Vector3(0, 0, rock.radius + sim.player.plan.radius * 0.8 + 0.3));
    p.velocity.set(0, 0, -30);
    d.shield = 0;
    const before = d.hull;
    sim.step(DT, controls(sim));
    return before - d.hull;
  };
  const plain = crash(['a', 'a']), plated = crash(['a', 'b']);
  assert.ok(plain > 5, `a crash hurts (${plain})`);
  close(plated, plain / 2, 'half');
});

test("Ram plate: a crash into a boss's hull hurts the boss too", () => {
  const rammed = (perks) => {
    const sim = flown('gunship', perks, {}, { invincible: true });
    const boss = landed(sim.spawnBoss(new Vector3(0, 0, -250)));
    for (const e of sim.enemies) e.stun = 1000;
    const box = boss.hull.solids[0], up = upOf(boss.flight.quaternion, new Vector3());
    const top = hullPoint(boss, box.center, new Vector3()).addScaledVector(up, box.half.y + sim.player.radius * 0.8 + 0.2);
    const p = sim.player.flight;
    p.position.copy(top);
    p.velocity.copy(up).multiplyScalar(-30);
    const before = boss.dmg.hull + boss.dmg.shield;
    sim.step(DT, controls(sim));
    return before - (boss.dmg.hull + boss.dmg.shield);
  };
  assert.equal(rammed(['a', 'a']), 0, 'no plate: the boss takes nothing');
  assert.ok(rammed(['a', 'b']) > 0, 'the plate hurts it');
});

test('Fortress takes 10% less while cruising and 10% more while boosting; Momentum the reverse', () => {
  for (const [perks, cruising, boosting] of [[['a', 'a', 'a'], 9, 11], [['a', 'a', 'b'], 11, 9]]) {
    close(hitPlayer(flown('gunship', perks), 10), cruising, `${perks} cruising`);
    const sim = flown('gunship', perks);
    run(sim, DT * 3, () => controls(sim, { boost: true }));
    assert.equal(sim.player.flight.boosting, true);
    close(hitPlayer(sim, 10, { boost: true }), boosting, `${perks} boosting`);
  }
});

test("Spare parts: the sector's first module to cool down skips it; the next waits in full, and the legs share the one", () => {
  const sim = flown('tendership', ['a', 'a', 'a'], { modules: [{ id: 'overdrive', level: 1 }, null, null] }, { invincible: true });
  const m = sim.player.modules[0];
  pressKey(sim, Q);
  run(sim, m.stats.duration + 0.1, () => controls(sim));
  assert.equal(m.active, 0, 'it ran out');
  assert.equal(m.cooldown, 0, 'no cooldown');
  assert.equal(sim.player.perkUses.spare, true);
  pressKey(sim, Q);
  run(sim, m.stats.duration + 0.1, () => controls(sim));
  assert.ok(m.cooldown > m.stats.cooldown - 0.5, `the second waits (${m.cooldown})`);
  const next = foldLeg(createRun(1, [], 'tendership'), sim, 'surface');
  assert.deepEqual(next.carry.perkUses, { secondWind: false, spare: true });
  const leg = createSim({ tuning: TUNING_DEFAULTS, loadout: sim.loadout, ship: sim.ship, ...sectorOptions(next) });
  assert.deepEqual(leg.player.perkUses, { secondWind: false, spare: true }, 'the next leg has it used');
});

test('Steady supply: the shield regenerates 20% faster while a module runs', () => {
  const sim = flown('tendership', ['a', 'a', 'b'], { modules: [{ id: 'overdrive', level: 1 }, null, null] }, { invincible: true });
  const base = sim.player.dmg.regenRate;
  pressKey(sim, Q);
  close(sim.player.dmg.regenRate, base * 1.2, 'running');
  run(sim, sim.player.modules[0].stats.duration + 0.1, () => controls(sim));
  close(sim.player.dmg.regenRate, base, 'after');
});

test("Vanish: cloaking drops every enemy missile's lock on you", () => {
  for (const [perks, lost] of [[['a', 'b'], true], [['a', 'a'], false]]) {
    const sim = flown('nightjar', perks, { modules: [{ id: 'cloak', level: 1 }, null, null] }, { invincible: true });
    const p = sim.player;
    const missile = sim.ordnance.spawn({
      kind: 'missile', pos: p.flight.position.clone().add(new Vector3(0, 0, 200)), vel: new Vector3(0, 0, -50), damage: 10, life: 10,
      turnRate: 2, speed: 50, target: p, targetId: p.id, owner: 'enemy',
    });
    pressKey(sim, Q);
    assert.equal(p.cloaked, true);
    assert.equal(missile.target === null, lost, `${perks}`);
  }
});

test('Low signature: an enemy seeker takes 25% longer to lock on you', () => {
  const lockSteps = (perks) => {
    const sim = flown('nightjar', perks, {}, { invincible: true });
    const pf = sim.player.flight;
    const fwd = forwardOf(pf.quaternion, new Vector3());
    const e = sim.spawnEnemy('strafer', pf.position.clone().addScaledVector(fwd, 300));
    sim.armKit(e, { primary: null, secondaries: ['seeker'], level: 1 });
    const item = e.kit.secondaries[0];
    for (let i = 1; i < 600; i++) {
      pf.velocity.set(0, 0, 0);
      e.flight.position.copy(pf.position).addScaledVector(fwd, 300);
      e.flight.velocity.set(0, 0, 0);
      e.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), fwd.clone().negate());
      sim.step(DT, controls(sim));
      if (item.phase === 'locked' || item.charges === 0) return i;
    }
    return Infinity;
  };
  const plain = lockSteps(['a', 'a', 'b']), slow = lockSteps(['a', 'a', 'a']);
  assert.ok(Number.isFinite(plain), 'it locks');
  assert.ok(Math.abs(slow / plain - 1.25) < 0.05, `${slow} steps against ${plain}`);
});

test("Night run: the boost's top speed is 20% higher while cloaked", () => {
  const sim = flown('nightjar', ['a', 'a', 'b'], { modules: [{ id: 'cloak', level: 1 }, null, null] }, { invincible: true });
  const open = sim.playerParams.boostSpeed;
  pressKey(sim, Q);
  sim.step(DT, controls(sim));
  close(sim.playerParams.boostSpeed, open * 1.2, 'cloaked');
  run(sim, sim.player.modules[0].stats.duration + 0.1, () => controls(sim));
  close(sim.playerParams.boostSpeed, open, 'uncloaked');
});
