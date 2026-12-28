// A surface's hazards: sandstorms on a desert, fire geysers on lava, wind gusts on ice, waterspouts on the ocean and
// rockfall on a rocky world; planned from the seed, stepped in the sim, told before they hurt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { BOULDER, GEYSER_BURN, GEYSER_TELL, GUST_TELL, GUST_TIME, HAZARD_OF, ROCK_TELL, SPOUT, SPOUT_LIFT, STORM_SHAPE, STORM_TOP, TORNADO, funnelLean, funnelRadius, inSpout, inStorm, planHazards, stepHazards, stormGap, stormLobe } from '../src/sim/hazards.js';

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

test('every wild world and the gas giant have their hazard, and the city none', () => {
  assert.deepEqual(HAZARD_OF, { desert: 'storm', lava: 'geyser', ice: 'gust', ocean: 'spout', rocky: 'rockfall', forest: 'rockfall', gas: 'lightning' });
  assert.equal(plan('city'), null);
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
    assert.equal(h.spouts.length > 0, biome === 'ocean' || biome === 'desert', `${biome}: spouts`);
    assert.equal(h.rock !== null, biome === 'rocky' || biome === 'forest', `${biome}: rockfall`);
  }
});

test('the same seed plans the same hazards; another seed differs', () => {
  for (const biome of ['desert', 'lava', 'ice', 'ocean', 'rocky', 'forest']) {
    assert.deepEqual(plan(biome, 4), plan(biome, 4), biome);
    assert.notDeepEqual(plan(biome, 4), plan(biome, 5), biome);
  }
});

test('two walls of dust, 180 to 260 in radius, drift inside the arena', () => {
  const terrain = ground('desert'), h = planHazards(terrain, 1, 'desert', { start: START });
  assert.equal(h.storms.length, 2);
  const at = h.storms.map((s) => ({ x: s.x, z: s.z }));
  for (const s of h.storms) {
    assert.ok(s.radius >= 180 && s.radius <= 260, `radius ${s.radius}`);
    const speed = Math.hypot(s.vx, s.vz);
    assert.ok(speed >= 10 - 1e-9 && speed <= 18 + 1e-9, `speed ${speed}`);
  }
  const rng = createRng(1).fork('hazard steps');
  for (let i = 0; i < Math.round(300 / DT); i++) {
    stepHazards(h, terrain, rng, DT);
    for (const s of h.storms) assert.ok(Math.max(Math.abs(s.x), Math.abs(s.z)) <= 1700, 'a storm left the arena');
  }
  assert.ok(h.storms.every((s, i) => Math.hypot(s.x - at[i].x, s.z - at[i].z) > 1), 'the storms stood still');
});

test('a wall of dust starts and drifts as a storm always has, whatever else its desert draws', () => {
  const was = { // where the build before the walls of dust started them: x, z, radius, vx, vz
    1: [[1302.561986, -299.397147, 189.651366, 11.211369, 4.398832], [1252.43402, -609.626947, 241.975393, 7.248773, 9.668304]],
    2: [[-40.64748, 841.320322, 243.053328, -5.815906, 12.28036], [578.498358, 996.872371, 207.808058, 5.848837, -15.58014]],
  };
  for (const [seed, storms] of Object.entries(was)) {
    const h = plan('desert', Number(seed));
    assert.deepEqual(h.storms.map((s) => [s.x, s.z, s.radius, s.vx, s.vz].map((v) => Number(v.toFixed(6)))), storms, `seed ${seed}`);
  }
});

test('a wall of dust hides the plain and the top of the mesa it crosses, under one level top', () => {
  let crossed = 0;
  for (const seed of [1, 2, 3, 4]) {
    const terrain = ground('desert', seed), s = plan('desert', seed).storms[0], h = { storms: [s] };
    s.radius = 220;
    for (let x = -1300; x <= 1300 && crossed < seed * 5; x += 40) {
      for (let z = -1300; z <= 1300 && crossed < seed * 5; z += 40) {
        const c = Math.cos(s.heading), n = Math.sin(s.heading), at = (d) => [x - n * d, z + c * d]; // to its side, along its long way
        const [px, pz] = at(150), [mx, mz] = at(-150), plain = terrain.surfaceAt(px, pz), mesa = terrain.surfaceAt(mx, mz);
        if (plain > terrain.mean + 10 || mesa < terrain.mean + 140) continue;
        crossed++;
        Object.assign(s, { x, z });
        assert.ok(inStorm(h, terrain, px, plain + 5, pz), 'a ship on the plain is seen');
        assert.ok(inStorm(h, terrain, mx, mesa + 5, mz), 'a ship on the mesa is seen');
        assert.ok(!inStorm(h, terrain, x, terrain.mean + STORM_TOP + 1, z) && inStorm(h, terrain, x, terrain.mean + STORM_TOP - 1, z), 'the top is not level');
      }
    }
  }
  assert.ok(crossed >= 10, `only ${crossed} cliffs crossed: the test proves little`);
});

test('a wall of dust is an oval across its heading, lobed at its edge, its sides upright and then rounding in to its top', () => {
  const terrain = ground('desert'), s = { x: 100, z: -50, radius: 200, heading: 0.7, phase: 1.3 }, h = { storms: [s] };
  const c = Math.cos(s.heading), n = Math.sin(s.heading);
  let narrow = 2, wide = 0;
  for (let a = 0; a < Math.PI * 2; a += 0.1) {
    const lobe = stormLobe(a, s.phase);
    narrow = Math.min(narrow, lobe);
    wide = Math.max(wide, lobe);
    for (const k of [0.1, 0.4, 0.6, 0.8, 0.95]) {
      const round = k <= STORM_SHAPE.dome ? 1 : Math.sqrt(1 - ((k - STORM_SHAPE.dome) / (1 - STORM_SHAPE.dome)) ** 2);
      const at = (share) => {
        const u = Math.cos(a) * lobe * round * share * 0.625 * 200, v = Math.sin(a) * lobe * round * share * 1.6 * 200;
        return [s.x + c * u - n * v, terrain.mean + k * STORM_TOP, s.z + n * u + c * v];
      };
      assert.ok(inStorm(h, terrain, ...at(0.99)), `seen just inside at ${a.toFixed(1)}, ${k}`);
      assert.ok(!inStorm(h, terrain, ...at(1.01)), `hidden just outside at ${a.toFixed(1)}, ${k}`);
      assert.ok(Math.abs(stormGap(s, terrain.mean, ...at(1))) < 0.01, 'the edge is not at no distance');
    }
  }
  assert.ok(narrow > 0.85 && narrow < 0.95 && wide < 1.15 && wide > 1.05, `lobes ${narrow.toFixed(2)} to ${wide.toFixed(2)}`);
  // The gap is a distance: 20 outside each end of it reads about 20.
  for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const r = (u ? 0.625 : 1.6) * 200 * stormLobe(Math.atan2(v, u), s.phase) + 20;
    const gap = stormGap(s, terrain.mean, s.x + (c * u - n * v) * r, terrain.mean, s.z + (n * u + c * v) * r);
    assert.ok(Math.abs(gap - 20) < 3, `20 out reads ${gap.toFixed(1)}`);
  }
  assert.ok(stormGap(s, terrain.mean, s.x, terrain.mean, s.z) < -100, 'its middle is not deep inside');
});

test("at the arena's edge a wall of dust goes back the way it came, its heading as it was", () => {
  const terrain = ground('desert'), h = plan('desert'), s = h.storms[0];
  h.spouts.length = 0;
  h.storms.length = 1;
  Object.assign(s, { x: 1700 - s.radius - 1, z: 200, heading: 0.4, vx: Math.cos(0.4) * 15, vz: Math.sin(0.4) * 15 });
  const line = (p) => Math.sin(0.4) * (p.x - s0.x) - Math.cos(0.4) * (p.z - s0.z), s0 = { x: s.x, z: s.z };
  for (let i = 0; i < 60 / DT; i++) stepHazards(h, terrain, null, DT);
  assert.equal(s.heading, 0.4, 'it spun');
  assert.ok(s.x < s0.x - 400, 'it never went back');
  assert.ok(Math.abs(line(s)) < 1e-6, 'it left its line');
});

/** The highest the ground of `terrain` stands within `reach` of (x, z). */
function highest(terrain, x, z, reach) {
  let top = -Infinity;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) for (const k of [0, 0.5, 1]) top = Math.max(top, terrain.surfaceAt(x + Math.cos(a) * reach * k, z + Math.sin(a) * reach * k));
  return top;
}

test('two tornadoes wander the open sand: their feet on the ground, never over a mesa, a clearing or into a wall of dust', () => {
  const clear = [{ x: 0, z: 0, r: 150 }, { x: 600, z: -300, r: 200 }, { x: -700, z: 500, r: 180 }];
  for (const seed of [1, 2, 3, 4]) {
    const terrain = ground('desert', seed), h = planHazards(terrain, seed, 'desert', { start: START, clear });
    assert.equal(h.spouts.length, 2, `seed ${seed}`);
    const rng = createRng(seed).fork('hazard steps'), at = h.spouts.map((p) => [p.x, p.z]);
    let moved = 0;
    for (let i = 0; i < 180 / DT; i++) {
      stepHazards(h, terrain, rng, DT);
      if (i % 20) continue;
      for (const [k, p] of h.spouts.entries()) {
        const where = `seed ${seed}, ${(i * DT).toFixed(0)} s`;
        assert.equal(p.funnel, TORNADO);
        assert.ok(Math.abs(p.y - terrain.surfaceAt(p.x, p.z)) < 1e-9, `${where}: its foot is off the ground`);
        assert.ok(highest(terrain, p.x, p.z, 40) < terrain.mean + 30, `${where}: a tornado on a cliff`);
        for (const c of clear) assert.ok(Math.hypot(p.x - c.x, p.z - c.z) >= c.r + TORNADO.radius, `${where}: a tornado on a site`);
        for (const s of h.storms) assert.ok(stormGap(s, terrain.mean, p.x, p.y, p.z) > 100, `${where}: a tornado in a wall`);
        moved = Math.max(moved, Math.hypot(p.x - at[k][0], p.z - at[k][1]));
      }
    }
    assert.ok(moved > 50, `seed ${seed}: the tornadoes stood still`);
  }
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
const { GEYSER } = await import('../src/sim/hazards.js');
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
/** A wall of dust of `sim`'s, standing still over (x, z), facing down x, so its long way is along z. */
function stormAt(sim, x, z) {
  const s = sim.hazards.storms[0];
  Object.assign(s, { x, z, vx: 0, vz: 0, radius: 200, heading: 0 });
  for (const o of sim.hazards.storms.slice(1)) Object.assign(o, { x: 1500, z: 1500, vx: 0, vz: 0 });
  for (const p of sim.hazards.spouts) Object.assign(p, { x: -1500, z: 1500, vx: 0, vz: 0, timer: 1e9 });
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
  over.y = sim.terrain.mean + STORM_TOP + 10;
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
      for (const s of sim.sites) for (const c of s.clear) assert.ok(Math.hypot(v.x - c.x, v.z - c.z) >= c.r + GEYSER.radius, `seed ${seed}: a vent on a site`);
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

test('four waterspouts wander the sea, never onto land or out of the arena', () => {
  for (const seed of [1, 2, 3]) {
    const terrain = ground('ocean', seed), h = planHazards(terrain, seed, 'ocean', { start: START });
    assert.equal(h.spouts.length, 4, `seed ${seed}`);
    for (const p of h.spouts) assert.ok(Math.hypot(p.x, p.z) >= 400, 'a spout by the start');
    const rng = createRng(seed).fork('hazard steps'), at = h.spouts.map((p) => [p.x, p.z]);
    for (let i = 0; i < Math.round(300 / DT); i++) {
      stepHazards(h, terrain, rng, DT);
      for (const p of h.spouts) {
        assert.ok(terrain.liquidAt(p.x, p.z) !== null, `seed ${seed}: a spout on land at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
        assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) <= 1700, 'a spout left the arena');
      }
    }
    assert.ok(h.spouts.some((p, i) => Math.hypot(p.x - at[i][0], p.z - at[i][1]) > 50), 'the spouts stood still');
  }
});

test('a spout touches what is inside its funnel as drawn: wide at the sea, pinched at the waist, flared at the top', () => {
  const terrain = ground('ocean'), h = planHazards(terrain, 1, 'ocean', { start: START }), p = h.spouts[0];
  assert.ok(funnelRadius(SPOUT, 0.25) < funnelRadius(SPOUT, 0) && funnelRadius(SPOUT, 0.25) < funnelRadius(SPOUT, 0.95), 'no waist');
  for (const k of [0.02, 0.25, 0.6, 0.95]) {
    const y = p.y + k * SPOUT.height, r = funnelRadius(SPOUT, k);
    assert.equal(inSpout(h, p.x + r - 1, y, p.z), p, `not touched inside at ${k}`);
    assert.equal(inSpout(h, p.x + r + 1, y, p.z), null, `touched outside at ${k}`);
    assert.equal(inSpout(h, p.x + r + 1, y, p.z, 2), p, `the pad at ${k}`);
  }
  assert.equal(inSpout(h, p.x, p.y + SPOUT.height + 1, p.z), null);
  assert.equal(inSpout(h, p.x, p.y - 1, p.z), null);
});

/** A rocky world's steps around a fixed `focus`, the events with their times, and the first time a boulder stood. */
function rockSteps(seed, seconds, focus) {
  const terrain = ground('rocky', seed), h = planHazards(terrain, seed, 'rocky', { start: START });
  const rng = createRng(seed).fork('hazard steps'), out = [];
  let firstBoulder = null;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    for (const ev of stepHazards(h, terrain, rng, DT, focus)) out.push({ ...ev, at: (i + 1) * DT });
    if (firstBoulder === null && h.boulders.length) firstBoulder = (i + 1) * DT;
  }
  return { h, terrain, out, firstBoulder };
}

test('rockfall near the player is told for 1.5 s by a dust puff before its boulders fall, and they come to rest', () => {
  assert.equal(ROCK_TELL, 1.5);
  let falls = 0;
  for (const seed of [1, 2, 3, 4]) {
    const focus = { x: 500, y: 200, z: -400 };
    const { out, firstBoulder } = rockSteps(seed, 60, focus);
    const tells = out.filter((e) => e.type === 'rockTell'), loosed = out.filter((e) => e.type === 'rockfall');
    if (!loosed.length) continue;
    falls += loosed.length;
    assert.ok(Math.abs(loosed[0].at - tells[0].at - ROCK_TELL) < 1e-6, `seed ${seed}: told ${loosed[0].at - tells[0].at} s`);
    assert.ok(firstBoulder >= tells[0].at + ROCK_TELL - 1e-6, 'a boulder before the tell ran');
    for (const t of tells) {
      const d = Math.hypot(t.pos.x - focus.x, t.pos.z - focus.z);
      assert.ok(d >= 140 && d <= 360, `seed ${seed}: a cliff ${d.toFixed(0)} from the player`);
    }
    assert.ok(out.some((e) => e.type === 'rockLand'), `seed ${seed}: no boulder landed`);
  }
  assert.ok(falls >= 4, `only ${falls} rockfalls in four minutes`);
});

test('no rockfall without a player to fall near', () => {
  const { out, h } = rockSteps(1, 60, null);
  assert.equal(out.filter((e) => e.type === 'rockTell' || e.type === 'rockfall').length, 0);
  assert.equal(h.boulders.length, 0);
});

test('a boulder falls, tumbles down what it meets, and is gone once it comes to rest on the ground', () => {
  const terrain = ground('rocky'), h = planHazards(terrain, 1, 'rocky', { start: START });
  const g = terrain.surfaceAt(300, 300);
  h.boulders.push({ pos: new Vector3(300, g + 60, 300), vel: new Vector3(0, 0, 0), life: 8 });
  const rng = createRng(1).fork('hazard steps');
  let landed = null;
  for (let i = 0; i < 600 && !landed; i++) landed = stepHazards(h, terrain, rng, DT, null).find((e) => e.type === 'rockLand');
  assert.ok(landed, 'it never landed');
  for (let i = 0; i < 60; i++) stepHazards(h, terrain, rng, DT, null); // it fades where it rests
  assert.equal(h.boulders.length, 0);
  const under = terrain.surfaceAt(landed.pos.x, landed.pos.z);
  assert.ok(Math.abs(landed.pos.y - (under + BOULDER.radius)) < 3, `came to rest at ${landed.pos.y}, ground ${under}`);
  assert.ok(landed.pos.y <= g + BOULDER.radius + 1, 'it rolled uphill');
});

const { SPOUT_AGAIN, SPOUT_HURT } = await import('../src/sim/hazards.js');

/** An ocean sim with its first spout standing still at sea, the others sent far off. */
function spoutSim() {
  const sim = createSim({ seed: 1, surface: { biome: 'ocean' } });
  const [p, ...rest] = sim.hazards.spouts;
  Object.assign(p, { vx: 0, vz: 0, timer: 1e9 });
  for (const o of rest) Object.assign(o, { x: -p.x, z: -p.z, vx: 0, vz: 0, timer: 1e9 });
  return { sim, p };
}

test('a ship flown into a waterspout is thrown up and hurt a little, once a touch', () => {
  const { sim, p } = spoutSim();
  const at = new Vector3(p.x, 40, p.z), full = hp(sim.player);
  const events = hold(sim, DT, at);
  assert.ok(sim.player.flight.velocity.y > 100, `thrown up at ${sim.player.flight.velocity.y.toFixed(0)}`);
  assert.ok(Math.abs(full - hp(sim.player) - SPOUT_HURT) < 1e-6, `took ${full - hp(sim.player)}`);
  assert.equal(events.filter((e) => e.type === 'spout').length, 1);
  const once = hp(sim.player);
  hold(sim, SPOUT_AGAIN - 0.2, at);
  assert.equal(hp(sim.player), once, 'hurt again within a touch');
  hold(sim, 0.4, at);
  assert.ok(hp(sim.player) < once, 'never hurt again');
});

test('a waterspout throws an enemy too', () => {
  const { sim, p } = spoutSim();
  const dart = sim.spawnEnemy('dart', new Vector3(p.x, 40, p.z)), full = hp(dart);
  dart.flight.velocity.set(0, 0, 0);
  hold(sim, DT, new Vector3(-p.x, 200, -p.z));
  assert.ok(hp(dart) < full, 'the spout spared an enemy');
});

/** A desert sim with its first tornado standing still, the other and the walls sent far off. */
function tornadoSim() {
  const sim = createSim({ seed: 1, surface: { biome: 'desert' } });
  const [p, ...rest] = sim.hazards.spouts;
  Object.assign(p, { vx: 0, vz: 0, timer: 1e9 });
  for (const o of [...rest, ...sim.hazards.storms]) Object.assign(o, { x: 3000, z: 3000, vx: 0, vz: 0, timer: 1e9 });
  return { sim, p };
}

test('a tornado throws and hurts a ship as a waterspout does, once a touch, and an enemy too', () => {
  const { sim, p } = tornadoSim();
  const at = new Vector3(p.x, p.y + 60, p.z), full = hp(sim.player);
  const events = hold(sim, DT, at);
  assert.ok(sim.player.flight.velocity.y > 100, `thrown up at ${sim.player.flight.velocity.y.toFixed(0)}`);
  assert.ok(Math.abs(full - hp(sim.player) - SPOUT_HURT) < 1e-6, `took ${full - hp(sim.player)}`);
  assert.equal(events.filter((e) => e.type === 'spout').length, 1);
  const once = hp(sim.player);
  hold(sim, SPOUT_AGAIN - 0.2, at);
  assert.equal(hp(sim.player), once, 'hurt again within a touch');
  hold(sim, 0.4, at);
  assert.ok(hp(sim.player) < once, 'never hurt again');
  const dart = sim.spawnEnemy('dart', at.clone()), whole = hp(dart);
  dart.flight.velocity.set(0, 0, 0);
  hold(sim, DT, at.clone().add(new Vector3(800, 200, 0)));
  assert.ok(hp(dart) < whole, 'the tornado spared an enemy');
});

test('a tornado is touched where it is drawn: its column leans and sways, flaring to its top', () => {
  const { sim, p } = tornadoSim(), h = sim.hazards;
  for (const sway of [0, 2, 4.5]) {
    p.sway = sway;
    for (const k of [0.02, 0.3, 0.6, 0.84]) {
      const [lx, lz] = funnelLean(p, k), y = p.y + k * TORNADO.height, r = funnelRadius(TORNADO, k);
      assert.equal(inSpout(h, p.x + lx + r - 1, y, p.z + lz), p, `not touched inside at ${k}`);
      assert.equal(inSpout(h, p.x + lx + r + 1, y, p.z + lz), null, `touched outside at ${k}`);
    }
  }
  assert.ok(Math.hypot(...funnelLean(p, 1)) > 20, 'it stands straight');
  const was = p.sway;
  stepHazards(h, sim.terrain, createRng(1), 2);
  assert.ok(Math.abs(p.sway - was - 1) < 1e-9, 'it does not sway');
  assert.ok(funnelRadius(TORNADO, 0.25) < funnelRadius(TORNADO, 0) && funnelRadius(TORNADO, 1) > 80, 'no funnel');
});

test('a tornado hides no one', () => {
  const { sim, p } = tornadoSim();
  hold(sim, DT, new Vector3(p.x, p.y + 60, p.z));
  assert.equal(sim.player.unseen, false);
  assert.equal(sim.player.stormed, false);
});

test('a falling boulder hurts and knocks a ship it meets, and breaks on it', () => {
  const sim = createSim({ seed: 1, surface: { biome: 'rocky' } });
  sim.hazards.rock.timer = 1e9;
  const at = sim.player.flight.position.clone();
  at.y = sim.terrain.surfaceAt(at.x, at.z) + 150;
  sim.hazards.boulders.push({ pos: at.clone().add(new Vector3(0, 0, -2)), vel: new Vector3(0, 0, 60), life: 8 });
  const full = hp(sim.player);
  sim.player.flight.position.copy(at);
  sim.player.flight.velocity.set(0, 0, 0);
  sim.step(DT, controls(sim, { aimDir: new Vector3(0, 0, -1) }));
  const events = sim.drainEvents();
  assert.ok(Math.abs(full - hp(sim.player) - BOULDER.hurt) < 1e-6, `took ${full - hp(sim.player)}`);
  assert.ok(sim.player.flight.velocity.z > 30, `knocked at ${sim.player.flight.velocity.z.toFixed(0)}`);
  assert.equal(sim.hazards.boulders.length, 0, 'the boulder went on');
  assert.ok(events.some((e) => e.type === 'rockLand'));
  const flash = events.find((e) => e.type === 'playerHit');
  assert.ok(flash && flash.fromDir.z < 0, 'the hit was shown from where the boulder went, not where it came from');
});

test('waterspouts start clear of the sites and the landmark', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const sim = createSim({ seed, environment: 'belt', surface: { biome: 'ocean' }, sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0 } });
    for (const p of sim.hazards.spouts) for (const c of sim.clearings) {
      assert.ok(Math.hypot(p.x - c.x, p.z - c.z) >= c.r + SPOUT.radius - 1e-6, `seed ${seed}: a spout in a clearing`);
    }
  }
});

test('rockfall in a run falls near the player', () => {
  const sim = createSim({ seed: 2, surface: { biome: 'rocky' } });
  sim.invincible = true;
  const tells = [];
  for (let i = 0; i < Math.round(40 / DT); i++) {
    sim.step(DT, controls(sim, { aimDir: new Vector3(0, 0, -1) }));
    const p = sim.player.flight.position;
    for (const e of sim.drainEvents()) if (e.type === 'rockTell') tells.push(Math.hypot(e.pos.x - p.x, e.pos.z - p.z));
  }
  assert.ok(tells.length > 0, 'no rockfall in 40 s');
  for (const d of tells) assert.ok(d >= 100 && d <= 400, `a rockfall ${d.toFixed(0)} from the player`);
});

test('every boulder loosed falls for more than a step and comes to rest below where it started', () => {
  let seen = 0, loosed = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const terrain = ground('rocky', seed), h = planHazards(terrain, seed, 'rocky', { start: START });
    const rng = createRng(seed).fork('hazard steps'), focus = { x: 300 * (seed % 3) - 300, y: 200, z: 400 - 200 * seed };
    const known = new Map();
    for (let i = 0; i < Math.round(120 / DT); i++) {
      const events = stepHazards(h, terrain, rng, DT, focus);
      loosed += events.filter((e) => e.type === 'rockfall').length * 3;
      for (const b of h.boulders) if (!known.has(b)) { known.set(b, b.pos.y); seen++; }
      for (const [b, y0] of known) if (!h.boulders.includes(b)) {
        assert.ok(b.pos.y < y0 - 5, `seed ${seed}: a boulder came to rest at ${b.pos.y.toFixed(1)}, from ${y0.toFixed(1)}`);
        known.delete(b);
      }
    }
  }
  assert.ok(loosed >= 30, `only ${loosed} boulders`);
  assert.equal(seen, loosed, `${loosed - seen} of ${loosed} boulders were gone the step they were loosed`);
});

test('waterspouts keep out of the sites and the landmark as they wander', () => {
  for (const seed of [1, 2, 3, 4]) {
    const sim = createSim({ seed, environment: 'belt', surface: { biome: 'ocean' }, sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0 } });
    const clear = sim.clearings.slice(), rng = createRng(seed).fork('hazard steps');
    for (let i = 0; i < Math.round(300 / DT); i++) {
      stepHazards(sim.hazards, sim.terrain, rng, DT);
      for (const p of sim.hazards.spouts) for (const c of clear) {
        assert.ok(Math.hypot(p.x - c.x, p.z - c.z) >= c.r + SPOUT.radius - 1e-6, `seed ${seed}: a spout in a clearing at ${(i * DT).toFixed(1)} s`);
      }
    }
  }
});

// The reviews' leftovers.
const { forwardOf } = await import('../src/sim/flight.js');
const ahead = (sim, dist) => forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(dist).add(sim.player.flight.position);

/** A desert sim (flying `loadout`, if given) with the player held high over open ground, its storms sent far off; the player's spot. */
function clearDesert(loadout = undefined) {
  const sim = createSim({ seed: 1, surface: { biome: 'desert' }, loadout });
  for (const o of sim.hazards.storms) Object.assign(o, { x: 1500, z: 1500, vx: 0, vz: 0, radius: 180 });
  const at = sim.player.flight.position.clone();
  at.y = sim.terrain.surfaceAt(at.x, at.z) + 150;
  return { sim, at };
}

/** A clear desert's player armed with a swarm, a dart held 150 ahead; `paint(seconds)` holds the trigger, returning the paint events. */
async function swarmAtDart() {
  const { mergeLoadout } = await import('../src/sim/loadout.js');
  const { sim, at } = clearDesert(mergeLoadout({ secondaries: [{ id: 'swarm', level: 1 }] }));
  const s = sim.player.secondaries[sim.player.selected];
  assert.equal(s.use, 'paint');
  const dart = sim.spawnEnemy('dart', at.clone().add(new Vector3(0, 0, -150)));
  const paint = (seconds) => {
    const events = [];
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      dart.flight.position.copy(at).add(new Vector3(0, 0, -150));
      dart.flight.velocity.set(0, 0, 0);
      events.push(...hold(sim, DT, at, { secondary: true }).filter((e) => e.type === 'paint'));
    }
    return events;
  };
  return { sim, at, s, dart, paint };
}

test('a swarm paints nothing out of a storm', async () => {
  const { sim, at, s, paint } = await swarmAtDart();
  stormAt(sim, at.x, at.z + 60);
  sim.hazards.storms[0].radius = 100; // the player in it, the dart 210 off in clear air
  assert.equal(paint(2).length, 0, 'painted from inside a storm');
  assert.equal(s.painted.length, 0);
});

test('a swarm paints nothing in a storm', async () => {
  const { sim, at, s, dart, paint } = await swarmAtDart();
  stormAt(sim, dart.flight.position.x, dart.flight.position.z - 60);
  sim.hazards.storms[0].radius = 100; // the dart in it, the player 210 off in clear air
  assert.equal(paint(2).length, 0, 'painted into a storm');
  assert.equal(s.painted.length, 0);
});

test('a paint made in clear air is wiped when a storm covers its enemy, or the player', async () => {
  for (const cover of ['dart', 'player']) {
    const { sim, at, s, dart, paint } = await swarmAtDart();
    for (let i = 0; i < 60 && !s.painted.includes(dart); i++) paint(DT);
    assert.ok(s.painted.includes(dart), 'the dart was never painted in clear air');
    const c = cover === 'dart' ? dart.flight.position.clone().add(new Vector3(0, 0, -60)) : at.clone().add(new Vector3(0, 0, 60));
    stormAt(sim, c.x, c.z);
    sim.hazards.storms[0].radius = 100;
    sim.player.flight.position.copy(at);
    assert.equal(paint(DT).length, 0);
    assert.ok(!s.painted.includes(dart), `the paint stayed with the ${cover} in a storm`);
  }
});

test('a leech cannot find a player in a sandstorm to latch on', () => {
  const latch = (stormed) => {
    const { sim, at } = clearDesert();
    sim.player.flight.position.copy(at);
    if (stormed) stormAt(sim, at.x, at.z);
    sim.spawnEnemy('leech', ahead(sim, 12));
    return hold(sim, 2, at).filter((e) => e.type === 'leechLatch').length;
  };
  assert.equal(latch(false), 1, 'the leech never latched in clear air');
  assert.equal(latch(true), 0, 'the leech latched onto a player in a storm');
});

test('a geyser kill scores nothing: no points for the fire', () => {
  const sim = createSim({ seed: 1, surface: { biome: 'lava' } });
  const v = sim.hazards.vents[0];
  for (const o of sim.hazards.vents) Object.assign(o, { phase: 'idle', timer: 1e9 });
  Object.assign(v, { phase: 'burn', timer: 1e9 });
  const dart = sim.spawnEnemy('dart', new Vector3(v.x, v.y + 80, v.z)), score = sim.score;
  for (let i = 0; i < Math.round(20 / DT) && dart.alive; i++) {
    dart.flight.position.set(v.x, v.y + 80, v.z);
    dart.flight.velocity.set(0, 0, 0);
    hold(sim, DT, new Vector3(v.x + 1000, v.y + 200, v.z));
  }
  assert.ok(!dart.alive, 'the fire never killed the dart');
  assert.equal(sim.score, score);
});

test('a boulder shrinks away over its last moments, in the sim as drawn, and one at rest fades too', async () => {
  const { boulderRadius } = await import('../src/sim/hazards.js');
  assert.equal(boulderRadius(8), BOULDER.radius);
  assert.equal(boulderRadius(1), BOULDER.radius);
  assert.ok(boulderRadius(0.2) < BOULDER.radius && boulderRadius(0.2) > 0);
  assert.equal(boulderRadius(0), 0);
  // A boulder at its last moments misses a ship it would have met whole.
  const sim = createSim({ seed: 1, surface: { biome: 'rocky' } });
  sim.hazards.rock.timer = 1e9;
  const at = sim.player.flight.position.clone();
  at.y = sim.terrain.surfaceAt(at.x, at.z) + 150;
  sim.hazards.boulders.push({ pos: at.clone().add(new Vector3(0, 0, -(BOULDER.radius + 1))), vel: new Vector3(0, 0, 0), life: 0.1 });
  const full = hp(sim.player);
  hold(sim, DT, at);
  assert.equal(hp(sim.player), full, 'a shrunken boulder hit at its full size');
  // One that comes to rest on flat ground stays a moment, fading, before it is gone.
  const terrain = ground('rocky'), h = planHazards(terrain, 1, 'rocky', { start: START });
  let flat = null;
  for (let x = -1500; x < 1500 && !flat; x += 25) for (let z = -1500; z < 1500 && !flat; z += 25) {
    const e = 6, g = Math.hypot(terrain.surfaceAt(x + e, z) - terrain.surfaceAt(x - e, z), terrain.surfaceAt(x, z + e) - terrain.surfaceAt(x, z - e)) / (2 * e);
    if (g < 0.2 && terrain.liquidAt(x, z) === null) flat = { x, z };
  }
  assert.ok(flat, 'no flat ground');
  h.boulders.push({ pos: new Vector3(flat.x, terrain.surfaceAt(flat.x, flat.z) + BOULDER.radius + 0.5, flat.z), vel: new Vector3(0, 0, 0), life: 8 });
  const rng = createRng(1).fork('hazard steps');
  let landed = null, steps = 0;
  for (; steps < 60 && !landed; steps++) landed = stepHazards(h, terrain, rng, DT, null).find((e) => e.type === 'rockLand');
  assert.ok(landed, 'it never came to rest');
  assert.equal(h.boulders.length, 1, 'gone whole the moment it came to rest');
  for (let i = 0; i < 60; i++) stepHazards(h, terrain, rng, DT, null);
  assert.equal(h.boulders.length, 0, 'it never faded away');
});

test("a tornado spins a ship round its leaning column, not round its foot", () => {
  const { sim, p } = tornadoSim();
  p.sway = 0;
  const k = 0.7, [lx, lz] = funnelLean(p, k), r = funnelRadius(TORNADO, k) * 0.6;
  hold(sim, DT, new Vector3(p.x + lx + r, p.y + k * TORNADO.height, p.z + lz));
  const v = sim.player.flight.velocity;
  assert.ok(Math.abs(v.x) < 4 && v.z > SPOUT_LIFT / 2 - 4, `thrown (${v.x.toFixed(0)}, ${v.z.toFixed(0)}) aside`);
});
