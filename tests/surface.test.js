import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { SURFACE } from '../src/gen/terrain.js';
import { forwardOf } from '../src/sim/flight.js';
import { DT, controls, run } from './simkit.js';
import { mergeLoadout } from '../src/sim/loadout.js';

const surface = (biome = 'ice', seed = 3) => createSim({ seed, surface: { biome } });
const DOWN = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2); // the nose straight down

/** Put the player `height` above the surface at (x, z), with `velocity`, facing `q`. */
function place(sim, x, z, height, velocity, q = new Quaternion()) {
  const f = sim.player.flight;
  f.position.set(x, sim.terrain.surfaceAt(x, z) + height, z);
  f.velocity.copy(velocity);
  f.quaternion.copy(q);
}

/** A dry spot near the centre (no liquid under it). */
function dry(sim) {
  for (let x = 0; x < 1500; x += 25) if (!sim.terrain.liquidAt(x, 0)) return x;
  throw new Error('no dry ground');
}

test('a surface sim has terrain instead of rocks and bodies, and the player starts high over the centre', () => {
  for (const biome of ['rocky', 'forest', 'ice', 'desert', 'lava', 'ocean']) {
    const sim = surface(biome);
    assert.ok(sim.terrain);
    assert.equal(sim.asteroids.length, 0);
    assert.equal(sim.hulks.length, 0);
    assert.equal(sim.bodies.length, 0);
    assert.equal(sim.phase, 'surface');
    const f = sim.player.flight;
    assert.ok(Math.abs(f.position.y - sim.terrain.surfaceAt(0, 0) - 250) < 1e-6, biome);
    assert.ok(Math.abs(forwardOf(f.quaternion, new Vector3()).y) < 1e-9, 'level');
  }
  assert.equal(createSim({ seed: 3 }).terrain, null);
});

test('the player flies on in level flight without falling out of the sky', () => {
  const sim = surface();
  const y0 = sim.player.flight.position.y;
  run(sim, 5, () => controls(sim, { aimDir: forwardOf(sim.player.flight.quaternion, new Vector3()).setY(0).normalize(), aimUp: new Vector3(0, 1, 0) }));
  assert.ok(sim.player.alive);
  assert.ok(Math.abs(sim.player.flight.position.y - y0) < 40, `drifted to ${sim.player.flight.position.y - y0}`);
});

test('diving into the ground at speed destroys the ship, shield and all', () => {
  const sim = surface();
  const x = dry(sim);
  place(sim, x, 0, 6, new Vector3(0, -80, 0), DOWN);
  const events = run(sim, 0.3, () => controls(sim, { aimDir: new Vector3(0, -1, 0) }));
  assert.equal(sim.player.alive, false);
  assert.ok(events.some((e) => e.type === 'playerDestroyed'));
});

test('scraping the ground hurts badly but is survivable, and the ship ends up above it', () => {
  const sim = surface();
  const x = dry(sim);
  const r = sim.player.radius;
  place(sim, x, 0, r * 0.8 - 0.5, new Vector3(0, -8, -50));
  const hull = sim.player.dmg.hull + sim.player.dmg.shield;
  sim.step(DT, controls(sim));
  assert.ok(sim.player.alive);
  assert.ok(sim.player.dmg.hull + sim.player.dmg.shield < hull - 10, 'a scrape is heavy damage');
  const f = sim.player.flight;
  assert.ok(f.position.y >= sim.terrain.surfaceAt(f.position.x, f.position.z) + r * 0.8 - 1e-6);
});

test('water counts as ground', () => {
  const sim = surface('ocean');
  let x = 0;
  while (!sim.terrain.liquidAt(x, 0)) x += 25;
  place(sim, x, 0, 6, new Vector3(0, -80, 0), DOWN);
  run(sim, 0.3, () => controls(sim, { aimDir: new Vector3(0, -1, 0) }));
  assert.equal(sim.player.alive, false);
});

test('lava burns a ship that skims it', () => {
  const sim = surface('lava');
  let x = 0;
  while (!sim.terrain.liquidAt(x, 0)) x += 10;
  sim.player.dmg.shield = 0;
  const hull = sim.player.dmg.hull;
  for (let i = 0; i < 30; i++) {
    place(sim, x, 0, sim.player.radius * 0.8 - 0.1, new Vector3(0, 0, -1));
    sim.step(DT, controls(sim));
  }
  assert.ok(sim.player.dmg.hull < hull - 20, `hull ${sim.player.dmg.hull} of ${hull}`);
});

test("a bolt fired at the ground stops there, with a hit and no target", () => {
  const sim = surface();
  sim.invincible = true;
  const x = dry(sim);
  place(sim, x, 0, 60, new Vector3(0, -1, 0), DOWN);
  const events = run(sim, 0.5, () => {
    place(sim, x, 0, 60, new Vector3(0, -1, 0), DOWN);
    return controls(sim, { aimDir: new Vector3(0, -1, 0), fire: true });
  });
  const ground = events.filter((e) => e.type === 'hit' && e.targetId === null);
  assert.ok(ground.length > 0, 'no ground hit');
  for (const e of ground) assert.ok(Math.abs(e.pos.y - sim.terrain.surfaceAt(e.pos.x, e.pos.z)) < 3, `hit at ${e.pos.y}`);
  sim.projectiles.forEachActive((b) => assert.ok(b.pos.y > sim.terrain.surfaceAt(b.pos.x, b.pos.z) - 1, 'a bolt went underground'));
});

test('past the edge of the square or above the ceiling the ship is outside and turned home', () => {
  const sim = surface();
  const f = sim.player.flight;
  f.position.set(SURFACE.half + 50, sim.terrain.surfaceAt(SURFACE.half + 50, 0) + 300, 0);
  f.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2); // nose along +x, outward
  f.velocity.set(40, 0, 0);
  const events = run(sim, 4, () => controls(sim, { aimDir: new Vector3(1, 0, 0) }));
  assert.ok(events.some((e) => e.type === 'boundary' && !e.inside));
  assert.ok(f.velocity.x < 0, 'still heading out');

  const high = surface();
  high.player.flight.position.y = high.terrain.ceiling + 20;
  const up = run(high, DT, () => controls(high));
  assert.ok(up.some((e) => e.type === 'boundary' && !e.inside));
});

test('fliers fall without lift and creatures float', () => {
  const sim = surface();
  sim.invincible = true;
  const at = (dx) => new Vector3(dx, sim.player.flight.position.y + 100, -300);
  const dart = sim.spawnEnemy('dart', at(-40)), jelly = sim.spawnEnemy('jelly', at(40));
  for (const e of [dart, jelly]) {
    e.stun = 100;
    e.flight.velocity.set(0, 0, 0);
  }
  const y0 = dart.flight.position.y, j0 = jelly.flight.position.y;
  run(sim, 1, () => controls(sim));
  assert.ok(dart.flight.position.y < y0 - 5, 'the dart did not fall');
  assert.ok(Math.abs(jelly.flight.position.y - j0) < 2, 'the jelly fell');
});

/** A firing line over the rocky ground: from `from`, along `dir`, a hill rises above it and the ground falls away again, so its far end is in open air. */
function lineThroughHill(sim) {
  const t = sim.terrain;
  for (let z = -1200; z <= 1200; z += 40) {
    for (let x = -1200; x <= 400; x += 40) {
      const y = t.surfaceAt(x, z) + 30;
      let hill = null;
      for (let d = 150; d <= 500; d += 5) if (t.surfaceAt(x + d, z) > y + 10) { hill = d; break; }
      if (hill === null) continue;
      let clear = true;
      for (let d = hill + 150; d <= 1100; d += 5) if (t.surfaceAt(x + d, z) > y - 5) { clear = false; break; }
      if (clear) return { from: new Vector3(x, y, z), hill };
    }
  }
  throw new Error('no hill to shoot through');
}

test('the lance stops at a hill, and the ship behind it is unhurt', () => {
  const lance = { secondarySlots: 1, secondaries: [{ id: 'lance', level: 1 }, null, null] };
  const sim = createSim({ seed: 3, surface: { biome: 'rocky' }, loadout: mergeLoadout(lance) });
  sim.invincible = true;
  const { from, hill } = lineThroughHill(sim);
  const east = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2); // the nose along +x
  const behind = from.clone().add(new Vector3(hill + 120, 0, 0));
  const dart = sim.spawnEnemy('dart', behind.clone());
  const hold = () => {
    sim.player.flight.position.copy(from);
    sim.player.flight.quaternion.copy(east);
    sim.player.flight.velocity.set(1, 0, 0);
    dart.flight.position.copy(behind);
    dart.flight.velocity.set(0, 0, 0);
    dart.stun = 10;
  };
  const events = [];
  for (let i = 0; i < 1.3 / DT; i++) { hold(); sim.step(DT, controls(sim, { aimDir: new Vector3(1, 0, 0), secondary: true })); events.push(...sim.drainEvents()); }
  hold(); sim.step(DT, controls(sim, { aimDir: new Vector3(1, 0, 0) })); events.push(...sim.drainEvents());
  const beam = events.find((e) => e.type === 'beam');
  assert.ok(beam, 'the lance fired');
  assert.ok(beam.to.x - from.x <= hill + 1, `the beam ran ${beam.to.x - from.x} past a hill at ${hill}`);
  assert.equal(dart.dmg.hull, dart.dmg.hullMax, 'the dart behind the hill was hurt');
});

test("a sniper's line stops at a hill between it and the player", () => {
  const sim = createSim({ seed: 3, surface: { biome: 'rocky' } });
  sim.invincible = true;
  const { from, hill } = lineThroughHill(sim);
  const east = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);
  const sniper = sim.spawnEnemy('sniper', from.clone(), east);
  const target = from.clone().add(new Vector3(hill + 200, 0, 0));
  for (let i = 0; i < 3; i++) {
    sim.player.flight.position.copy(target);
    sim.player.flight.velocity.set(0, 0, 0);
    sniper.flight.position.copy(from);
    sniper.flight.quaternion.copy(east);
    sniper.flight.velocity.set(0, 0, 0);
    sniper.ai.mode = 'aim';
    sniper.ai.aim.set(1, 0, 0);
    sim.step(DT, controls(sim));
  }
  assert.ok(sniper.ai.reach <= hill + 10, `the line reached ${sniper.ai.reach} past a hill at ${hill}`);
});

test('inside the square but past the space boundary sphere, the ship is still inside', () => {
  const sim = surface();
  const f = sim.player.flight;
  f.position.set(1500, sim.terrain.surfaceAt(1500, 1500) + 300, 1500); // 2121 from the centre, inside the 2000 square
  const events = run(sim, DT * 3, () => controls(sim));
  assert.ok(!events.some((e) => e.type === 'boundary'), 'turned back inside the square');
  assert.equal(sim.player.outside, false);
});
