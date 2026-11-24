// A surface's hazards: sandstorms on a desert, fire geysers on lava, wind gusts on ice; planned from the seed,
// stepped in the sim, told before they hurt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { GEYSER_BURN, GEYSER_TELL, GUST_TELL, GUST_TIME, HAZARD_OF, planHazards, stepHazards } from '../src/sim/hazards.js';

const START = { x: 0, z: 0 };
const ground = (biome, seed = 1) => createTerrain(planSurface(seed, biome));
const plan = (biome, seed = 1) => planHazards(ground(biome, seed), seed, biome, START);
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
  const terrain = ground('desert'), h = planHazards(terrain, 1, 'desert', START);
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
  const terrain = ground('lava'), h = planHazards(terrain, 1, 'lava', START);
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
  const terrain = ground('ice'), h = planHazards(terrain, 1, 'ice', START);
  assert.equal(h.gust.phase, 'idle');
  assert.ok(h.gust.timer >= 8 && h.gust.timer <= 14);
  const events = steps(h, terrain, 90), tells = events.filter((e) => e.type === 'gustTell'), gusts = events.filter((e) => e.type === 'gust');
  assert.ok(gusts.length >= 4, `${gusts.length} gusts in 90 s`);
  for (const [i, g] of gusts.entries()) {
    assert.ok(Math.abs(g.at - tells[i].at - GUST_TELL) < DT + 1e-9);
    assert.ok(Math.abs(Math.hypot(...g.dir) - 1) < 1e-9, 'a gust not level or not a unit');
    assert.deepEqual(g.dir, tells[i].dir, 'a gust blew another way than told');
  }
  const g = planHazards(terrain, 1, 'ice', START), rng = createRng(1), runs = [];
  let run = 0;
  for (let i = 0; i < Math.round(60 / DT); i++) {
    stepHazards(g, terrain, rng, DT);
    if (g.gust.phase === 'blow') run += DT;
    else if (run > 0) { runs.push(run); run = 0; }
  }
  assert.ok(runs.length >= 3);
  for (const r of runs) assert.ok(Math.abs(r - GUST_TIME) < DT + 1e-9, `a gust blew ${r.toFixed(3)} s`);
});
