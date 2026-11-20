// Primary weapons: a primary's numbers this step, the scatter pattern, and the guns in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { primaryShot, scatterPattern } from '../src/sim/guns.js';
import { createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { forwardOf, upOf } from '../src/sim/flight.js';

const DT = 1 / 60;
const DEG = Math.PI / 180;
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

test("the pulse at level 1 is the tuning panel's guns, and levels scale from them", () => {
  const l1 = primaryShot({ id: 'pulse', level: 1 }, TUNING_DEFAULTS);
  close(l1.period, 1 / 8, 'period');
  assert.deepEqual([l1.damage, l1.speed, l1.life, l1.kind, l1.pellets, l1.cone, l1.pierce], [10, 420, 1.1, 'bolt', 1, 0, 1]);
  const l5 = primaryShot({ id: 'pulse', level: 5 }, TUNING_DEFAULTS);
  close(l5.period, 1 / 12, 'level 5 period');
  assert.equal(l5.damage, 16);
  close(primaryShot({ id: 'pulse', level: 5 }, { ...TUNING_DEFAULTS, fireRate: 16 }).period, 1 / 24, 'slider doubles the rate');
  assert.equal(primaryShot({ id: 'pulse', level: 1 }, { ...TUNING_DEFAULTS, boltDamage: 20 }).damage, 20);
});

test('scatter and rail use their own numbers whatever the tuning', () => {
  for (const tuning of [TUNING_DEFAULTS, { ...TUNING_DEFAULTS, fireRate: 16, boltDamage: 20, boltSpeed: 900, boltLife: 3 }]) {
    const s = primaryShot({ id: 'scatter', level: 1 }, tuning);
    close(s.period, 1 / 2.2, 'scatter period');
    close(s.life, 300 / 420, 'scatter life');
    assert.deepEqual([s.pellets, s.cone, s.damage, s.speed, s.kind, s.pierce], [8, 5, 6, 420, 'pellet', 1]);
    const r = primaryShot({ id: 'rail', level: 5 }, tuning);
    close(r.period, 1 / 2, 'rail period');
    assert.deepEqual([r.damage, r.pierce, r.speed, r.life, r.kind, r.pellets, r.cone], [90, 4, 1400, 1, 'slug', 1, 0]);
  }
});

test('an overdrive boost multiplies rate and damage', () => {
  const s = primaryShot({ id: 'pulse', level: 1 }, TUNING_DEFAULTS, { rateMul: 1.6, damageMul: 1.25 });
  close(s.period, 1 / 12.8, 'period');
  assert.equal(s.damage, 12.5);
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

function arena(loadout, tuning = {}) {
  const sim = createSim({ seed: 5, tuning: { ...TUNING_DEFAULTS, sandboxEnemies: 0, ...tuning }, loadout: mergeLoadout(loadout) });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.asteroidGrid.clear();
  return sim;
}

function controls(sim, extra = {}) {
  const p = sim.player.flight;
  return { aimDir: forwardOf(p.quaternion, new Vector3()), aimUp: upOf(p.quaternion, new Vector3()), throttle: 0, boost: false, fire: false, secondary: false, select: null, ...extra };
}

function run(sim, seconds, make) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, make(i));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A dart `ahead` units in front of the player, held still, with no shield and a deep hull to measure damage on. */
function dartAhead(sim, ahead) {
  const p = sim.player.flight;
  const pos = forwardOf(p.quaternion, new Vector3()).multiplyScalar(ahead).add(p.position);
  const e = sim.spawnEnemy('dart', pos);
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 1000;
  e.stun = 100;
  return e;
}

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
  sim.asteroidGrid.insert(rock, rock.pos, rock.radius);
  run(sim, 0.4, (i) => controls(sim, { fire: i === 0 }));
  assert.equal(dart.dmg.hull, 1000);
  assert.ok(rock.hp < 10000, 'the rock took the hit');
});

test("changing the fire rate mid-flight changes the pulse's rate but not the rail's", () => {
  for (const [id, slow, fast] of [['pulse', 8, 16], ['rail', 2, 2]]) {
    const sim = arena({ primary: { id, level: 1 } });
    const count = () => playerShots(run(sim, 1, () => controls(sim, { fire: true }))).length;
    const before = count();
    sim.tuning.fireRate = 16;
    const after = count();
    assert.ok(Math.abs(before - slow) <= 1, `${id} at fireRate 8: ${before}`);
    assert.ok(Math.abs(after - fast) <= 1, `${id} at fireRate 16: ${after}`);
  }
});
