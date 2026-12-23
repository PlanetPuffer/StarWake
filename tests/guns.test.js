// Primary weapons: a primary's numbers this step, the scatter pattern, and the guns in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createPrimary, primaryShot, scatterPattern } from '../src/sim/guns.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { forwardOf } from '../src/sim/flight.js';
import { BASE_SHIP, SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { kitShot } from '../src/sim/kits.js';
import { DT, arena, controls, dartAhead, run } from './simkit.js';

const DEG = Math.PI / 180;
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

test("the pulse at level 1 is the tuning panel's guns, and levels scale from them", () => {
  const l1 = primaryShot(createPrimary('pulse', 1), TUNING_DEFAULTS);
  close(l1.period, 1 / 8, 'period');
  assert.deepEqual([l1.damage, l1.speed, l1.life, l1.kind, l1.pellets, l1.cone, l1.pierce], [10, 420, 1.1, 'bolt', 1, 0, 1]);
  const l5 = primaryShot(createPrimary('pulse', 5), TUNING_DEFAULTS);
  close(l5.period, 1 / 12, 'level 5 period');
  assert.equal(l5.damage, 16);
  close(primaryShot(createPrimary('pulse', 5), { ...TUNING_DEFAULTS, fireRate: 16 }).period, 1 / 24, 'slider doubles the rate');
  assert.equal(primaryShot(createPrimary('pulse', 1), { ...TUNING_DEFAULTS, boltDamage: 20 }).damage, 20);
});

test('scatter and rail use their own numbers whatever the tuning', () => {
  for (const tuning of [TUNING_DEFAULTS, { ...TUNING_DEFAULTS, fireRate: 16, boltDamage: 20, boltSpeed: 900, boltLife: 3 }]) {
    const s = primaryShot(createPrimary('scatter', 1), tuning);
    close(s.period, 1 / 2.2, 'scatter period');
    close(s.life, 300 / 420, 'scatter life');
    assert.deepEqual([s.pellets, s.cone, s.damage, s.speed, s.kind, s.pierce], [8, 5, 6, 420, 'pellet', 1]);
    const r = primaryShot(createPrimary('rail', 5), tuning);
    close(r.period, 1 / 2, 'rail period');
    assert.deepEqual([r.damage, r.pierce, r.speed, r.life, r.kind, r.pellets, r.cone], [90, 4, 1400, 1, 'slug', 1, 0]);
  }
});

test('an overdrive boost multiplies rate and damage', () => {
  const s = primaryShot(createPrimary('pulse', 1), TUNING_DEFAULTS, { rateMul: 1.6, damageMul: 1.25 });
  close(s.period, 1 / 12.8, 'period');
  assert.equal(s.damage, 12.5);
});

test("a ship's gun numbers: rate divides the period, damage multiplies (with overdrive's), range lengthens a shot's life at its own speed", () => {
  const gun = { fireRate: 1.25, range: 1.5, damage: 2, reach: { rail: 1, lance: 1 }, rail: { pierce: 0, rate: 1 } };
  for (const [id, level] of [['pulse', 1], ['scatter', 1], ['rail', 5]]) {
    const plain = { ...primaryShot(createPrimary(id, level), TUNING_DEFAULTS) };
    const s = primaryShot(createPrimary(id, level), TUNING_DEFAULTS, { rateMul: 1.6, damageMul: 1.25 }, gun);
    close(s.period, plain.period / (1.25 * 1.6), `${id} period`);
    close(s.damage, plain.damage * 2 * 1.25, `${id} damage`);
    close(s.life, plain.life * 1.5, `${id} life`);
    assert.equal(s.speed, plain.speed, `${id} speed`);
  }
});

test("the Interceptor's rail reaches a third further on top of its range: 1400 x 1.15 x 4/3", () => {
  const r = primaryShot(createPrimary('rail', 5), TUNING_DEFAULTS, null, shipStats(startingProgress(0), 'interceptor'));
  close(r.speed * r.life, 1400 * SHIPS.interceptor.range * (4 / 3), 'rail range');
  const pulse = primaryShot(createPrimary('pulse', 1), TUNING_DEFAULTS, null, shipStats(startingProgress(0), 'interceptor'));
  close(pulse.life, 1.1 * SHIPS.interceptor.range, 'the pulse gets the range only');
});

test("no gun given is the stock gun: the Wayfarer's numbers, and an elite's kit gun unchanged", () => {
  for (const id of ['pulse', 'scatter', 'rail']) {
    assert.deepEqual({ ...primaryShot(createPrimary(id, 3), TUNING_DEFAULTS) }, { ...primaryShot(createPrimary(id, 3), TUNING_DEFAULTS, null, BASE_SHIP) }, id);
  }
  const kit = kitShot(createPrimary('pulse', 1), TUNING_DEFAULTS, 20);
  close(kit.period, 1 / 8, 'kit period');
  assert.equal(kit.life, 1.1);
});

test('the scatter pattern stays inside the cone, has no repeats and turns with turn', () => {
  const a = scatterPattern(8, 5, 0, []);
  const b = scatterPattern(8, 5, 0.3, []);
  assert.equal(a.length, 8);
  const keys = new Set(a.map((p) => `${p.x.toFixed(6)},${p.y.toFixed(6)}`));
  assert.equal(keys.size, 8);
  a.forEach((p, i) => {
    const r = Math.hypot(p.x, p.y);
    assert.ok(r > 0 && r <= 5 * DEG + 1e-9, `pellet ${i} at ${r / DEG}°`);
    close(Math.hypot(b[i].x, b[i].y), r, `pellet ${i} radius under a turn`);
    const turned = Math.atan2(b[i].y, b[i].x) - Math.atan2(p.y, p.x);
    close(Math.cos(turned), Math.cos(0.3), `pellet ${i} turned`);
    close(Math.sin(turned), Math.sin(0.3), `pellet ${i} turned`);
  });
  const out = [];
  assert.equal(scatterPattern(8, 5, 0, out), out, 'fills and returns the array it is given');
});

// --- In the sim ------------------------------------------------------------

const playerShots = (events) => events.filter((e) => e.type === 'shot' && e.owner === 'player');

test('the scatter gun fires 8 pellets per pull and one shot event', () => {
  const sim = arena({ primary: { id: 'scatter', level: 1 } });
  sim.step(DT, controls(sim, { fire: true }));
  assert.equal(sim.projectiles.activeCount, 8);
  const shots = playerShots(sim.drainEvents());
  assert.equal(shots.length, 1);
  assert.equal(shots[0].weapon, 'scatter');
});

test('a rail slug pierces as many ships as its level allows, nearest first', () => {
  for (const [level, damage, hurt] of [[1, 55, [true, true, false]], [5, 90, [true, true, true]]]) {
    const sim = arena({ primary: { id: 'rail', level } });
    const darts = [180, 100, 140].map((d) => dartAhead(sim, d)); // listed out of order: hits go nearest first
    run(sim, 0.4, (i) => controls(sim, { fire: i === 0 }));
    const lost = darts.map((e) => 1000 - e.dmg.hull);
    const expected = [hurt[2], hurt[0], hurt[1]].map((h) => (h ? damage : 0));
    assert.deepEqual(lost, expected, `rail level ${level}`);
  }
});

test('a rock stops a rail slug', () => {
  const sim = arena({ primary: { id: 'rail', level: 5 } });
  const dart = dartAhead(sim, 150);
  const p = sim.player.flight;
  const rock = sim.asteroids[0];
  rock.pos.copy(forwardOf(p.quaternion, new Vector3()).multiplyScalar(70).add(p.position));
  rock.radius = 6;
  rock.hp = rock.hpMax = 10000;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  run(sim, 0.4, (i) => controls(sim, { fire: i === 0 }));
  assert.equal(dart.dmg.hull, 1000);
  assert.ok(rock.hp < 10000, 'the rock took the hit');
});

test("changing the fire rate mid-flight changes the pulse's rate but not the rail's", () => {
  // Over 5 s a rail that wrongly followed the slider would fire 14 times, not 7.
  for (const [id, slow, fast] of [['pulse', 40, 80], ['rail', 7, 7]]) {
    const sim = arena({ primary: { id, level: 1 } });
    const count = () => playerShots(run(sim, 5, () => controls(sim, { fire: true }))).length;
    const before = count();
    sim.tuning.fireRate = 16;
    const after = count();
    assert.ok(Math.abs(before - slow) <= 1, `${id} at fireRate 8: ${before}`);
    assert.ok(Math.abs(after - fast) <= 1, `${id} at fireRate 16: ${after}`);
  }
});

test("primaryShot fills the primary's own shot, so firing allocates nothing per step", () => {
  const rail = createPrimary('rail', 3);
  assert.deepEqual([rail.id, rail.level], ['rail', 3]);
  assert.equal(primaryShot(rail, TUNING_DEFAULTS), rail.shot);
  assert.equal(primaryShot(rail, TUNING_DEFAULTS, { rateMul: 1.6, damageMul: 1.25 }), rail.shot);
  assert.equal(rail.shot.damage, 72.5 * 1.25, 'refilled with the boost');
  assert.equal(primaryShot(rail, TUNING_DEFAULTS).damage, 72.5, 'and without it again');
});

test('the shot the HUD leads with is the equipped primary\'s, at its speed', () => {
  for (const [id, speed] of [['rail', 1400], ['scatter', 420], ['pulse', 420]]) {
    const sim = arena({ primary: { id, level: 1 } });
    run(sim, DT, () => controls(sim));
    assert.equal(sim.player.primary.shot.speed, speed, id);
  }
  const sim = arena({ primary: { id: 'pulse', level: 1 } });
  sim.tuning.boltSpeed = 600;
  run(sim, DT, () => controls(sim));
  assert.equal(sim.player.primary.shot.speed, 600, 'the pulse follows the bolt speed slider');
});

test('a rock shields a ship just behind it, wherever in a step the slug crosses them', () => {
  // A slug moves 23.3 units a step: sweep the rock through one step's length so the rock and the dart land in the
  // same segment in some placements.
  for (let k = 0; k < 12; k++) {
    const sim = arena({ primary: { id: 'rail', level: 5 } });
    const ahead = 70 + k * 2;
    const dart = dartAhead(sim, ahead + 6 + 9); // 9 units past the rock's surface
    const p = sim.player.flight;
    const rock = sim.asteroids[0];
    rock.pos.copy(forwardOf(p.quaternion, new Vector3()).multiplyScalar(ahead).add(p.position));
    rock.radius = 6;
    rock.hp = rock.hpMax = 10000;
    sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
    run(sim, 0.3, (i) => controls(sim, { fire: i === 0 }));
    assert.equal(dart.dmg.hull, 1000, `rock at ${ahead}: the dart behind it was not hit`);
    assert.ok(rock.hp < 10000, `rock at ${ahead}: the rock took the slug`);
  }
});

test('the mass driver spins up over its spin-up while held, from its floor to its full rate, and down once let go', async () => {
  const { stepPrimary } = await import('../src/sim/guns.js');
  const { statsFor } = await import('../src/sim/arsenal.js');
  const st = statsFor('massdriver', 1);
  const g = createPrimary('massdriver', 1);
  assert.ok(Math.abs(primaryShot(g, TUNING_DEFAULTS).period - 1 / (st.rate * st.spinFloor)) < 1e-9, 'it opens slow');
  stepPrimary(g, true, st.spinUp / 2);
  assert.ok(Math.abs(g.ramp - 0.5) < 1e-6, `halfway: ${g.ramp}`);
  for (let i = 0; i < 40; i++) stepPrimary(g, true, 0.1);
  assert.equal(g.ramp, 1);
  assert.ok(Math.abs(primaryShot(g, TUNING_DEFAULTS).period - 1 / st.rate) < 1e-9, 'spun up: its full rate');
  stepPrimary(g, false, st.spinDown / 2);
  assert.ok(Math.abs(g.ramp - 0.5) < 1e-6, 'it winds down over its spin-down');
  stepPrimary(g, false, st.spinDown);
  assert.equal(g.ramp, 0);
});

test('the beam carbine warms over its warm-up while the trigger is held, on a target or not, and drains over its warm-down once let go', async () => {
  const { stepPrimary } = await import('../src/sim/guns.js');
  const { statsFor } = await import('../src/sim/arsenal.js');
  const st = statsFor('beamcarbine', 1);
  assert.deepEqual([st.warmUp, st.warmFloor, st.warmDown], [0.6, 0.5, 0.3]);
  assert.equal(statsFor('beamcarbine', 5).warmUp, 0.25, 'upgrading reduces the time');
  const g = createPrimary('beamcarbine', 1);
  assert.equal(primaryShot(g, TUNING_DEFAULTS).damage, st.damage * st.warmFloor, 'a cold tick deals the floor');
  stepPrimary(g, true, st.warmUp / 2);
  assert.ok(Math.abs(g.ramp - 0.5) < 1e-9);
  assert.equal(g.held, true);
  assert.ok(Math.abs(primaryShot(g, TUNING_DEFAULTS).damage - st.damage * 0.75) < 1e-9, 'halfway');
  stepPrimary(g, true, st.warmUp);
  assert.equal(g.ramp, 1);
  assert.equal(primaryShot(g, TUNING_DEFAULTS).damage, st.damage, 'and then steady');
  stepPrimary(g, false, st.warmDown / 3);
  assert.ok(Math.abs(g.ramp - 2 / 3) < 1e-9, 'a twitch of the trigger costs a third');
  assert.equal(g.held, false);
  stepPrimary(g, true, st.warmUp / 6);
  assert.ok(Math.abs(g.ramp - 5 / 6) < 1e-9, 'held again, it climbs from where it is');
  stepPrimary(g, false, st.warmDown);
  assert.equal(g.ramp, 0, 'cold');
});

test('the other primaries have no ramp', async () => {
  const { stepPrimary } = await import('../src/sim/guns.js');
  for (const id of ['pulse', 'scatter', 'rail']) {
    const g = createPrimary(id, 3), before = { ...primaryShot(g, TUNING_DEFAULTS) };
    stepPrimary(g, true, 5);
    assert.equal(g.ramp, 0, id);
    assert.deepEqual({ ...primaryShot(g, TUNING_DEFAULTS) }, before, id);
  }
});

test("the acid sprayer's shot: its droplets, and the burn they leave through the same multipliers as their damage; no other gun burns", async () => {
  const { statsFor } = await import('../src/sim/arsenal.js');
  const st = statsFor('acidsprayer', 3), gun = shipStats({ ...startingProgress(0), side: 'bloom' });
  const plain = primaryShot(createPrimary('acidsprayer', 3), TUNING_DEFAULTS);
  assert.deepEqual([plain.kind, plain.damageKind, plain.pellets, plain.burn], ['spray', 'acid', st.pellets, st.burn]);
  close(plain.life * plain.speed, st.range, 'its reach');
  const boosted = primaryShot(createPrimary('acidsprayer', 3), TUNING_DEFAULTS, { rateMul: 1, damageMul: 1.5 }, { ...gun, damage: 2 });
  close(boosted.burn, st.burn * 3, 'the burn as the damage: the boost and the gun');
  close(boosted.damage, st.damage * 3, 'the damage');
  for (const id of ['pulse', 'scatter', 'rail', 'beamcarbine', 'massdriver']) assert.equal(primaryShot(createPrimary(id, 3), TUNING_DEFAULTS).burn, 0, id);
});
