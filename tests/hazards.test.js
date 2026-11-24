// A surface's hazards: sandstorms on a desert, fire geysers on lava, wind gusts on ice; planned from the seed,
// stepped in the sim, told before they hurt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { GEYSER_BURN, GEYSER_TELL, GUST_TELL, GUST_TIME, HAZARD_OF, planHazards, stepHazards } from '../src/sim/hazards.js';

const START = { x: 0, z: 0 };
const ground = (biome, seed = 1) => createTerrain(planSurface(seed, biome));
const plan = (biome, seed = 1) => planHazards(ground(biome, seed), seed, biome, { start: START });
const DT = 1 / 60;

/** Steps `h` for `seconds`, the events with the time each came at. */
function steps(h, terrain, seconds, seed = 1) {
  const rng = createRng(seed).fork('hazard steps'), out = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) for (const ev of stepHazards(h, terrain, rng, DT)) out.push({ ...ev, at: (i + 1) * DT });
  return out;
}

test('a desert has sandstorms, lava fire geysers and ice wind gusts; no other world has a hazard yet', () => {
  assert.deepEqual(HAZARD_OF, { desert: 'storm', lava: 'geyser', ice: 'gust' });
  for (const biome of BIOMES) {
    const h = plan(biome);
    if (!HAZARD_OF[biome]) {
      assert.equal(h, null, biome);
      continue;
    }
    assert.equal(h.kind, HAZARD_OF[biome]);
    assert.equal(h.storms.length > 0, biome === 'desert', `${biome}: storms`);
    assert.equal(h.vents.length > 0, biome === 'lava', `${biome}: vents`);
    assert.equal(h.gust !== null, biome === 'ice', `${biome}: gust`);
  }
});

test('the same seed plans the same hazards; another seed differs', () => {
  for (const biome of ['desert', 'lava', 'ice']) {
    assert.deepEqual(plan(biome, 4), plan(biome, 4), biome);
    assert.notDeepEqual(plan(biome, 4), plan(biome, 5), biome);
  }
});

test('three sandstorms 180 to 260 across drift inside the arena', () => {
  const terrain = ground('desert'), h = planHazards(terrain, 1, 'desert', { start: START });
  assert.equal(h.storms.length, 3);
  const at = h.storms.map((s) => ({ x: s.x, z: s.z }));
  for (const s of h.storms) {
    assert.ok(s.radius >= 180 && s.radius <= 260, `radius ${s.radius}`);
    const speed = Math.hypot(s.vx, s.vz);
    assert.ok(speed >= 10 - 1e-9 && speed <= 18 + 1e-9, `speed ${speed}`);
  }
  for (let i = 0; i < Math.round(300 / DT); i++) {
    stepHazards(h, terrain, null, DT);
    for (const s of h.storms) assert.ok(Math.max(Math.abs(s.x), Math.abs(s.z)) <= 1700, 'a storm left the arena');
  }
  assert.ok(h.storms.every((s, i) => Math.hypot(s.x - at[i].x, s.z - at[i].z) > 1), 'the storms stood still');
});

test('six vents on dry ground away from the start, each told for 2 s before it burns for 1.5 s', () => {
  assert.equal(GEYSER_TELL, 2);
  assert.equal(GEYSER_BURN, 1.5);
  const terrain = ground('lava'), h = planHazards(terrain, 1, 'lava', { start: START });
  assert.equal(h.vents.length, 6);
  for (const v of h.vents) {
    assert.equal(terrain.liquidAt(v.x, v.z), null, 'a vent in the lava');
    assert.ok(Math.hypot(v.x, v.z) >= 300, 'a vent by the start');
    assert.ok(Math.abs(v.y - terrain.surfaceAt(v.x, v.z)) < 1e-9);
    assert.equal(v.phase, 'idle');
    assert.ok(v.timer >= 6 && v.timer <= 12);
  }
  const events = steps(h, terrain, 60);
  for (const [k, v] of h.vents.entries()) {
    const mine = events.filter((e) => e.pos.x === v.x && e.pos.z === v.z);
    const tells = mine.filter((e) => e.type === 'geyserTell'), burns = mine.filter((e) => e.type === 'geyser');
    assert.ok(burns.length >= 2, `vent ${k} burnt ${burns.length} times in a minute`);
    assert.equal(tells.length, burns.length + (tells.length > burns.length ? 1 : 0), `vent ${k}: a burn without its tell`);
    for (const [i, b] of burns.entries()) assert.ok(Math.abs(b.at - tells[i].at - GEYSER_TELL) < DT + 1e-9, `vent ${k}: told ${(b.at - tells[i].at).toFixed(2)} s before`);
    for (let i = 1; i < tells.length; i++) assert.ok(tells[i].at - burns[i - 1].at >= GEYSER_BURN + 6 - DT, `vent ${k}: idle too short`);
  }
});

test('a gust is told 1.5 s before it blows, and blows for 1.2 s, across the ground', () => {
  assert.equal(GUST_TELL, 1.5);
  assert.equal(GUST_TIME, 1.2);
  const terrain = ground('ice'), h = planHazards(terrain, 1, 'ice', { start: START });
  assert.equal(h.gust.phase, 'idle');
  assert.ok(h.gust.timer >= 8 && h.gust.timer <= 14);
  const events = steps(h, terrain, 90), tells = events.filter((e) => e.type === 'gustTell'), gusts = events.filter((e) => e.type === 'gust');
  assert.ok(gusts.length >= 4, `${gusts.length} gusts in 90 s`);
  for (const [i, g] of gusts.entries()) {
    assert.ok(Math.abs(g.at - tells[i].at - GUST_TELL) < DT + 1e-9);
    assert.ok(Math.abs(Math.hypot(...g.dir) - 1) < 1e-9, 'a gust not level or not a unit');
    assert.deepEqual(g.dir, tells[i].dir, 'a gust blew another way than told');
  }
  const g = planHazards(terrain, 1, 'ice', { start: START }), rng = createRng(1), runs = [];
  let run = 0;
  for (let i = 0; i < Math.round(60 / DT); i++) {
    stepHazards(g, terrain, rng, DT);
    if (g.gust.phase === 'blow') run += DT;
    else if (run > 0) { runs.push(run); run = 0; }
  }
  assert.ok(runs.length >= 3);
  for (const r of runs) assert.ok(Math.abs(r - GUST_TIME) < DT + 1e-9, `a gust blew ${r.toFixed(3)} s`);
});

// In the sim.
const { Vector3 } = await import('three');
const { createSim } = await import('../src/sim/world.js');
const { target } = await import('../src/sim/ai.js');
const { controls } = await import('./simkit.js');
const { GEYSER, STORM_TOP } = await import('../src/sim/hazards.js');
const hp = (ship) => ship.dmg.shield + ship.dmg.hull;

/** Steps `sim` for `seconds`, the player held at `at` (if given) looking along -z; the events. */
function hold(sim, seconds, at = null, extra = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    if (at) {
      sim.player.flight.position.copy(at);
      sim.player.flight.velocity.set(0, 0, 0);
      sim.player.flight.quaternion.identity();
    }
    sim.step(DT, controls(sim, { aimDir: new Vector3(0, 0, -1), ...extra }));
    events.push(...sim.drainEvents());
  }
  return events;
}
/** A storm of `sim`'s, standing still over (x, z). */
function stormAt(sim, x, z) {
  const s = sim.hazards.storms[0];
  Object.assign(s, { x, z, vx: 0, vz: 0, radius: 200 });
  for (const o of sim.hazards.storms.slice(1)) Object.assign(o, { x: 1500, z: 1500, vx: 0, vz: 0 });
  return s;
}

test('in a sandstorm the player is unseen: the enemies hold fire and make for where they last saw them', () => {
  const sim = createSim({ seed: 1, surface: { biome: 'desert' } });
  sim.invincible = true;
  const at = sim.player.flight.position.clone();
  at.y = sim.terrain.surfaceAt(at.x, at.z) + 120;
  const dart = sim.spawnEnemy('dart', at.clone().add(new Vector3(0, 0, -600)));
  stormAt(sim, at.x + 3000, at.z); // away
  const seen = hold(sim, 7, at);
  assert.equal(sim.player.unseen, false);
  assert.ok(seen.some((e) => e.type === 'shot' && e.owner === 'enemy'), 'the dart never fired at a seen player');
  stormAt(sim, at.x, at.z);
  hold(sim, DT, at);
  const last = sim.lastSeen.clone();
  const hidden = hold(sim, 7, at);
  assert.equal(sim.player.unseen, true);
  assert.ok(!hidden.some((e) => e.type === 'shot' && e.owner === 'enemy'), 'an enemy fired into the storm');
  assert.ok(target(sim).position.distanceTo(last) < 1e-6, 'the enemies still make for the player');
  assert.ok(dart.alive);
  stormAt(sim, at.x + 3000, at.z);
  hold(sim, DT, at);
  assert.equal(sim.player.unseen, false, 'still unseen out of the storm');
  const over = at.clone();
  over.y = sim.terrain.surfaceAt(over.x, over.z) + STORM_TOP + 50;
  stormAt(sim, at.x, at.z);
  hold(sim, DT, over);
  assert.equal(sim.player.unseen, false, 'unseen over the top of a storm');
});

test('no target is made into or out of a sandstorm', () => {
  const sim = createSim({ seed: 1, surface: { biome: 'desert' } });
  sim.invincible = true;
  const at = sim.player.flight.position.clone();
  at.y = sim.terrain.surfaceAt(at.x, at.z) + 120;
  const ahead = at.clone().add(new Vector3(0, 0, -400));
  const dart = sim.spawnEnemy('dart', ahead);
  const step = (storm) => {
    if (storm) stormAt(sim, storm.x, storm.z);
    dart.flight.position.copy(ahead);
    hold(sim, DT, at);
    return sim.player.target;
  };
  assert.equal(step({ x: at.x + 3000, z: at.z }), dart, 'no target in clear air');
  assert.equal(step({ x: ahead.x, z: ahead.z }), null, 'a target made into a storm');
  assert.equal(step({ x: at.x, z: at.z + 150 }), null, 'a target made out of a storm'); // the player at its edge, inside
  assert.equal(step({ x: at.x + 3000, z: at.z }), dart);
});

test("a geyser's fire hurts every ship in its column, untyped, and nothing over its top or while it only glows", () => {
  const sim = createSim({ seed: 1, surface: { biome: 'lava' } });
  const v = sim.hazards.vents[0];
  for (const o of sim.hazards.vents) Object.assign(o, { phase: 'idle', timer: 1e9 });
  Object.assign(v, { phase: 'tell', timer: 5 });
  const inside = new Vector3(v.x, v.y + 60, v.z), full = hp(sim.player);
  hold(sim, 1, inside);
  assert.equal(hp(sim.player), full, 'a glowing vent burnt');
  Object.assign(v, { phase: 'burn', timer: 5 });
  hold(sim, 1, inside);
  const took = full - hp(sim.player);
  assert.ok(Math.abs(took - GEYSER.dps) < 3, `the fire took ${took.toFixed(1)} in a second`);
  const before = hp(sim.player);
  hold(sim, 1, new Vector3(v.x, v.y + GEYSER.height + 30, v.z));
  assert.equal(hp(sim.player), before, 'the fire reached over its top');
  const dart = sim.spawnEnemy('dart', new Vector3(v.x + 1000, v.y + 60, v.z));
  const dartFull = hp(dart);
  for (let i = 0; i < 30; i++) {
    dart.flight.position.set(v.x, v.y + 80, v.z);
    dart.flight.velocity.set(0, 0, 0);
    hold(sim, DT, new Vector3(v.x + 1000, v.y + 200, v.z));
  }
  assert.ok(hp(dart) < dartFull, 'the fire spared an enemy');
});

test('a gust shoves the player along the wind and does no harm', () => {
  const drift = (blow) => {
    const sim = createSim({ seed: 1, surface: { biome: 'ice' } });
    const g = sim.hazards.gust;
    Object.assign(g, blow ? { phase: 'blow', timer: 1.2, dir: [0, 1] } : { phase: 'idle', timer: 1e9 });
    const at = sim.player.flight.position.clone();
    at.y = sim.terrain.surfaceAt(at.x, at.z) + 150;
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    const full = hp(sim.player);
    hold(sim, 1);
    return { dz: sim.player.flight.position.z - at.z, dx: sim.player.flight.position.x - at.x, hurt: full - hp(sim.player) };
  };
  const calm = drift(false), gust = drift(true);
  assert.ok(gust.dz - calm.dz > 15, `the gust moved the ship ${(gust.dz - calm.dz).toFixed(1)}`);
  assert.ok(Math.abs(gust.dx - calm.dx) < 1, 'the gust moved the ship across the wind');
  assert.equal(gust.hurt, 0);
});

test("inside a storm the fog closes in over half a second, and clears as fast", async () => {
  const { STORM_FOG, closeFog } = await import('../src/render/hazards.js');
  assert.deepEqual(STORM_FOG, [20, 160]);
  let k = 0;
  for (let i = 0; i < 15; i++) k = closeFog(k, true, DT);
  assert.ok(k > 0.4 && k < 0.6, `closed ${k.toFixed(2)} in a quarter second`);
  for (let i = 0; i < 30; i++) k = closeFog(k, true, DT);
  assert.equal(k, 1);
  for (let i = 0; i < 31; i++) k = closeFog(k, false, DT);
  assert.equal(k, 0);
});

test('an enemy in a sandstorm cannot see out of it: a gun under a storm holds fire at a player in clear air', () => {
  const fired = (storm) => {
    const sim = createSim({ seed: 1, surface: { biome: 'desert' } });
    sim.invincible = true;
    const start = sim.player.flight.position;
    const gx = start.x, gz = start.z - 500;
    const gun = sim.spawnGround('flak', gx, gz, 7, { objective: false });
    stormAt(sim, storm ? gx : gx + 3000, gz);
    sim.hazards.storms[0].radius = 120; // over the gun, not the player
    const at = new Vector3(gx + 250, gun.flight.position.y + 400, gz);
    return hold(sim, 4, at).filter((e) => e.type === 'flakFire' || (e.type === 'shot' && e.owner === 'enemy')).length;
  };
  assert.ok(fired(false) > 0, 'the gun never fired in clear air');
  assert.equal(fired(true), 0, 'a gun fired out of a storm');
});

test('vents stand clear of the sites, the landmark and every solid, and the props keep clear of them', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const sim = createSim({ seed, environment: 'belt', surface: { biome: 'lava' }, sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0 } });
    for (const v of sim.hazards.vents) {
      for (const s of sim.sites) assert.ok(Math.hypot(v.x - s.x, v.z - s.z) >= s.pad.radius + GEYSER.radius, `seed ${seed}: a vent on a site`);
      const near = sim.obstacleGrid.query(new Vector3(v.x, v.y + GEYSER.height / 2, v.z), GEYSER.height, []);
      for (const o of near) {
        if (!o.alive || o.pos.y + o.radius < v.y || o.pos.y - o.radius > v.y + GEYSER.height) continue;
        assert.ok(Math.hypot(v.x - o.pos.x, v.z - o.pos.z) >= o.radius + GEYSER.radius, `seed ${seed}: a solid in a vent's column`);
      }
      for (const e of sim.enemies) assert.ok(Math.hypot(v.x - e.flight.position.x, v.z - e.flight.position.z) >= GEYSER.radius + e.radius, `seed ${seed}: a ${e.role} on a vent`);
    }
  }
});

test('the enemies first look for the player at the start, not at the world origin', () => {
  const sim = createSim({ seed: 1, surface: { biome: 'desert' } });
  assert.ok(sim.lastSeen.distanceTo(sim.startPoint) < 1e-9);
});
