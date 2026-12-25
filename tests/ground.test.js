import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip, ROLE_RADIUS } from '../src/gen/shipplan.js';
import { createSim, MAX_ENEMIES, POINTS } from '../src/sim/world.js';
import { HIVE_SPORES, ROLE_STATS } from '../src/sim/ai.js';
import { DT, controls, run } from './simkit.js';

const GROUND = ['generator', 'flak', 'hive', 'battery', 'beamtower', 'mortar', 'pointdef', 'radar', 'popup', 'flakbattery', 'rocketcarrier', 'repairrig', 'smokegun'];
/** Each ground role's guns: the flak gun's barrels, the battery's three rails, one emitter, tube or barrel; none. */
const GUNS = { generator: 0, hive: 0, radar: 0, battery: 3, beamtower: 1, mortar: 1, pointdef: 1, popup: 1, flakbattery: 10, rocketcarrier: 12, repairrig: 0, smokegun: 2 };

/** A quiet surface sim (no sector, so nothing spawns) with the player held still at `height` over (x, z). */
function field(biome = 'ice', seed = 3) {
  const sim = createSim({ seed, surface: { biome } });
  sim.invincible = true;
  return sim;
}
function holdPlayer(sim, pos) {
  sim.player.flight.position.copy(pos);
  sim.player.flight.velocity.set(0, 0, 0);
}
/** Dry ground near the centre. */
function dryX(sim, from = 0) {
  for (let x = from; x < 1800; x += 25) if (!sim.terrain.liquidAt(x, 0)) return x;
  throw new Error('no dry ground');
}

test('each ground target has a design, in its size range, with its guns', () => {
  for (const role of GROUND) {
    for (let seed = 1; seed <= 6; seed++) {
      const plan = planShip(createRng(seed), role);
      assert.ok(plan.radius >= ROLE_RADIUS[role][0] && plan.radius <= ROLE_RADIUS[role][1], role);
      if (role === 'flak') assert.ok(plan.guns.length > 0);
      else assert.equal(plan.guns.length, GUNS[role], role);
      assert.ok(plan.foot > 0, role);
      assert.equal(plan.engines.length, 0, role);
    }
    assert.ok(POINTS[role] > 0, role);
    assert.ok(ROLE_STATS[role].hull > 0, role);
    assert.equal(ROLE_STATS[role].class, role === 'hive' ? 'creature' : 'structure', role);
  }
});

test('a ground target sits on the ground with its top along the normal, and is not counted toward the cap', () => {
  const sim = field('rocky');
  const t = sim.spawnGround('generator', 300, -200);
  const f = t.flight;
  const surface = sim.terrain.surfaceAt(300, -200);
  const n = sim.terrain.normalAt(300, -200, new Vector3());
  const base = f.position.clone().addScaledVector(n, -t.plan.foot); // its foot, back down along the normal
  assert.ok(Math.hypot(base.x - 300, base.z + 200) <= 0.5, 'its foot is off its spot'); // sunk a little along the normal
  assert.ok(surface - base.y >= 0 && surface - base.y <= 0.5, `its foot ${(surface - base.y).toFixed(2)} into the ground`);
  const start = f.position.clone();
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(f.quaternion).angleTo(n) < 1e-6);
  assert.ok(t.grounded);
  for (let i = 0; i < MAX_ENEMIES; i++) assert.ok(sim.spawnEnemy('dart', new Vector3(i * 30, 600, -400)), `dart ${i} refused`);
  run(sim, 1, () => controls(sim));
  assert.ok(t.alive);
  assert.ok(f.position.distanceTo(start) < 1e-9, 'a ground target moved');
});

test('the flak gun fires at a player above it and in range, and holds when they are low beside it or far off', () => {
  const sim = field();
  const x = dryX(sim);
  const gun = sim.spawnGround('flak', x, 0);
  const base = gun.flight.position;
  const fires = (offset) => {
    let shots = 0;
    for (let i = 0; i < 60; i++) {
      holdPlayer(sim, base.clone().add(offset));
      sim.step(DT, controls(sim));
      shots += sim.drainEvents().filter((e) => e.type === 'shot' && e.id === gun.id).length;
    }
    return shots;
  };
  assert.ok(fires(new Vector3(100, 300, 0)) > 0, 'held fire at a player overhead');
  assert.equal(fires(new Vector3(300, 20, 0)), 0, 'fired along the ground');
  assert.equal(fires(new Vector3(0, 900, 0)), 0, 'fired out of range');
});

test('a hive sends spores at a near player, one at a time, at most four alive, and none once it is destroyed', () => {
  const sim = field();
  const x = dryX(sim);
  const hive = sim.spawnGround('hive', x, 0);
  const near = hive.flight.position.clone().add(new Vector3(0, 300, 200));
  const spores = () => sim.enemies.filter((e) => e.alive && e.role === 'spore');
  run(sim, 3, () => { holdPlayer(sim, near); return controls(sim); });
  assert.ok(spores().length >= 1, 'no spore');
  run(sim, 30, () => {
    holdPlayer(sim, near);
    for (const s of spores()) {
      s.flight.position.copy(hive.flight.position).add(new Vector3(0, 60, 0)); // kept away from the player…
      s.ai.life = 12; // …and from withering
    }
    return controls(sim);
  });
  assert.equal(spores().length, HIVE_SPORES);
  for (const s of spores()) s.alive = false;
  hive.dmg.hull = 0;
  hive.alive = false;
  run(sim, 8, () => { holdPlayer(sim, near); return controls(sim); });
  assert.equal(spores().length, 0, 'a destroyed hive sent spores');
  const far = field();
  const lonely = far.spawnGround('hive', dryX(far), 0);
  run(far, 10, () => { holdPlayer(far, lonely.flight.position.clone().add(new Vector3(0, 300, 1200))); return controls(far); });
  assert.equal(far.enemies.filter((e) => e.role === 'spore').length, 0, 'spores sent at a far player');
});

test('a spore a hive sends in the step it is destroyed never hatches', () => {
  const sim = field();
  const hive = sim.spawnGround('hive', dryX(sim), 0);
  holdPlayer(sim, hive.flight.position.clone().add(new Vector3(0, 300, 200)));
  hive.ai.timer = DT / 2; // it sends one this step…
  hive.dmg.shield = 0;
  hive.dmg.hull = 1;      // …and a bolt already on it destroys it the same step
  sim.projectiles.spawn({ pos: hive.flight.position.clone(), vel: new Vector3(0, -1, 0), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, controls(sim));
  assert.equal(hive.alive, false);
  run(sim, 0.5, () => controls(sim));
  assert.equal(sim.enemies.filter((e) => e.role === 'spore').length, 0);
});

test("a hive's timer waits while it cannot send a spore, so it is never left about to", () => {
  const sim = field();
  const hive = sim.spawnGround('hive', dryX(sim), 0);
  const timer = hive.ai.timer;
  run(sim, 10, () => { holdPlayer(sim, hive.flight.position.clone().add(new Vector3(0, 300, 1200))); return controls(sim); });
  assert.equal(hive.ai.timer, timer, 'it ran down with the player out of reach');
});

test('spores from several hives never take the field past MAX_ENEMIES', () => {
  const sim = field();
  const hives = [0, 1, 2, 3].map((i) => sim.spawnGround('hive', dryX(sim, i * 150), 0));
  let peak = 0;
  run(sim, 40, () => {
    holdPlayer(sim, hives[1].flight.position.clone().add(new Vector3(0, 300, 200)));
    for (const s of sim.enemies) if (s.role === 'spore') { s.flight.position.y = hives[1].flight.position.y + 80; s.ai.life = 12; }
    peak = Math.max(peak, sim.enemies.filter((e) => e.alive && !e.grounded).length);
    return controls(sim);
  });
  assert.equal(peak, MAX_ENEMIES);
});

test("a hive's spores are thrown up into the air, even from a hive on a slope", () => {
  const sim = field('rocky');
  const n = new Vector3();
  let spot = null;
  for (let x = -1500; x < 1500 && !spot; x += 10) for (let z = -1500; z < 1500 && !spot; z += 50) {
    const y = sim.terrain.normalAt(x, z, n).y;
    if (!sim.terrain.liquidAt(x, z) && y > 0.8 && y < 0.86) spot = [x, z];
  }
  const hive = sim.spawnGround('hive', ...spot);
  const near = hive.flight.position.clone().add(new Vector3(0, 300, 200));
  const steep = [];
  for (let i = 0; i < Math.round(60 / DT); i++) {
    holdPlayer(sim, near);
    for (const s of sim.enemies) if (s.role === 'spore') s.alive = false; // each spore is looked at once, then cleared for the next
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) if (e.type === 'spawn' && e.ship.role === 'spore') {
      const v = e.ship.flight.velocity;
      if (v.y / v.length() < Math.sin(Math.PI / 4)) steep.push((Math.asin(v.y / v.length()) * 180 / Math.PI).toFixed(0));
    }
  }
  assert.deepEqual(steep, [], 'spores thrown under 45° up');
});

test('destroying a ground target scores its points', () => {
  const sim = field();
  const t = sim.spawnGround('generator', dryX(sim), 0);
  t.dmg.shield = 0;
  t.dmg.hull = 1;
  holdPlayer(sim, t.flight.position.clone().add(new Vector3(0, 60, 0)));
  sim.player.flight.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  const events = run(sim, 0.5, () => {
    holdPlayer(sim, t.flight.position.clone().add(new Vector3(0, 60, 0)));
    return controls(sim, { aimDir: new Vector3(0, -1, 0), fire: true });
  });
  assert.equal(t.alive, false);
  assert.ok(events.some((e) => e.type === 'kill' && e.role === 'generator' && e.points === POINTS.generator));
});
