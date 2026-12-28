import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  planSector, nextEnvironment, seedFor, ENVIRONMENTS, RECIPES, NEBULA_COLORS, STAR_HEAT_RANGE, RING_OUTER,
  FIELD_RADIUS, CLEAR_RADIUS, ROCK_EXTENT, MIN_R, ATMOSPHERE_SHELL, ARENA_RADIUS, BATTLE_ARENA_RADIUS, CITY_FROM, FOREST_FROM, nextBiome,
} from '../src/gen/scene.js';
import { SLAB_HALF, planField } from '../src/gen/field.js';
import { createRng } from '../src/core/rng.js';
import { BIOMES, WILDS, groundPalettes, planSurface } from '../src/gen/terrain.js';
import { HULK_SPACING } from '../src/gen/hulks.js';

const len = (p) => Math.hypot(p[0], p[1], p[2]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v) => Math.abs(len(v) - 1) < 1e-9;

test('planSector is deterministic', () => {
  for (const env of ENVIRONMENTS) assert.deepEqual(planSector(3, env), planSector(3, env));
  assert.notDeepEqual(planSector(3).asteroids.slice(0, 5), planSector(4).asteroids.slice(0, 5));
});

test('field constants match the plan', () => {
  assert.equal(FIELD_RADIUS, 900);
  assert.equal(CLEAR_RADIUS, 60);
  assert.equal(MIN_R, 3);
});

test('the seed picks every environment, belt the most', () => {
  const counts = Object.fromEntries(ENVIRONMENTS.map((e) => [e, 0]));
  for (let s = 1; s <= 1000; s++) counts[planSector(s).environment]++;
  for (const e of ENVIRONMENTS) assert.ok(counts[e] > 100, `${e} ${counts[e]}`);
  assert.ok(counts.belt > 240 && counts.belt < 360, `belt ${counts.belt}`);
});

test('an environment override wins', () => {
  assert.equal(planSector(7, 'nebula').environment, 'nebula');
});

test('the belt comes as a disc or in clusters', () => {
  const shapes = new Set();
  for (let s = 1; s <= 40; s++) shapes.add(planSector(s, 'belt').shape);
  assert.deepEqual([...shapes].sort(), ['clusters', 'disc']);
});

test('the sky has eight palettes', () => {
  assert.equal(NEBULA_COLORS.length, 8);
});

for (const env of ENVIRONMENTS) {
  for (const seed of [1, 2, 3, 17, 58, 101, 256, 731]) {
    test(`${env} field is well formed (seed ${seed})`, () => {
      const plan = planSector(seed, env);
      const recipe = RECIPES[env];
      const { asteroids } = plan;
      assert.ok(asteroids.length >= 0.9 * recipe.count[0], `only ${asteroids.length} rocks`);
      assert.ok(recipe.materials.includes(plan.material), plan.material);
      assert.ok(recipe.shapes.includes(plan.shape), plan.shape);
      for (const a of asteroids) {
        assert.ok(len(a.pos) <= FIELD_RADIUS, 'rock outside the field');
        assert.ok(len(a.pos) - a.radius >= CLEAR_RADIUS, 'rock inside the spawn clearing');
        assert.ok(a.radius >= MIN_R && a.radius <= recipe.maxRadius, `radius ${a.radius}`);
        assert.ok(Number.isInteger(a.variant) && a.variant >= 0 && a.variant <= 5);
        assert.ok(unit(a.axis), 'axis not unit length');
      }
      for (let i = 0; i < asteroids.length; i++) for (let j = i + 1; j < asteroids.length; j++) {
        const a = asteroids[i], b = asteroids[j];
        assert.ok(dist(a.pos, b.pos) >= (a.radius + b.radius) * ROCK_EXTENT, `rocks ${i} and ${j} overlap as drawn`);
      }
    });

    test(`${env} bodies sit outside the field and apart (seed ${seed})`, () => {
      const { planets, star, nebula } = planSector(seed, env);
      const bodies = [...planets, star];
      for (const b of bodies) assert.ok(len(b.pos) > FIELD_RADIUS + b.radius, 'body reaches into the field');
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        assert.ok(dist(bodies[i].pos, bodies[j].pos) > bodies[i].radius + bodies[j].radius, `bodies ${i} and ${j} overlap`);
      }
      for (const p of planets) {
        assert.ok(['gas', ...BIOMES].includes(p.type));
        assert.equal(p.colors.length, 3);
        assert.equal(typeof p.rings, 'boolean');
        assert.ok(unit(p.axis), 'planet axis not unit length');
      }
      assert.equal(nebula.colors.length, 2);
      assert.ok(nebula.density > 0 && nebula.density <= 1);
    });
  }
}

test('the ringed giant lines its rings up with a thin debris disc, seen at a slant', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const { planets, asteroids } = planSector(seed, 'ringed');
    const giant = planets[0];
    assert.equal(giant.type, 'gas');
    assert.equal(giant.rings, true);
    const n = giant.axis; // the debris disc and the rings share this normal
    // From the arena the rings are seen 8–16° from edge-on: flat enough to line up with the debris, open enough to see.
    const slant = (Math.asin(Math.abs(dot(giant.pos, n)) / len(giant.pos)) * 180) / Math.PI;
    assert.ok(slant >= 8 && slant <= 16, `rings seen ${slant.toFixed(1)}° from edge-on`);
    const inPlane = Math.sqrt(len(giant.pos) ** 2 - dot(giant.pos, n) ** 2);
    assert.ok(inPlane - giant.radius * RING_OUTER > FIELD_RADIUS, 'rings reach over the field');
    for (const a of asteroids) assert.ok(Math.abs(dot(a.pos, n)) <= SLAB_HALF + 1e-9, `rock ${dot(a.pos, n)} off the plane`);
  }
});

test("the corona's heat reaches into the field but not the spawn, at the battle arena's size too (its field as much larger)", () => {
  for (const arena of [ARENA_RADIUS, BATTLE_ARENA_RADIUS]) for (let seed = 1; seed <= 10; seed++) {
    const { star } = planSector(seed, 'corona', { arena }), scale = arena / ARENA_RADIUS, at = `arena ${arena} seed ${seed}`;
    assert.ok(star.radius >= 500 && star.radius <= 700, `${at}: radius ${star.radius}`);
    const edge = len(star.pos) - star.radius * STAR_HEAT_RANGE;
    assert.ok(edge >= 500 * scale && edge < FIELD_RADIUS * scale, `${at}: heat edge at ${edge}`);
    assert.ok(len(star.pos) - star.radius > FIELD_RADIUS * scale, `${at}: the star inside the field`);
  }
});

test("no planet's rings pass through the star or another body, a planet sector's descent planet's too", () => {
  for (const env of ENVIRONMENTS) for (const descent of [false, true]) {
    const seeds = env === 'corona' ? 2000 : 300; // a corona's star is big and close: the case that had it
    for (let seed = 1; seed <= seeds; seed++) {
      const { planets, star } = planSector(seed, env, { descent });
      for (const p of planets.filter((q) => q.rings)) {
        for (const o of [star, ...planets.filter((q) => q !== p)]) {
          const gap = dist(p.pos, o.pos) - p.radius * RING_OUTER - o.radius;
          assert.ok(gap > 0, `${env} seed ${seed}${descent ? ' (descent)' : ''}: rings ${(-gap).toFixed(0)} into ${o === star ? 'the star' : 'a planet'}`);
        }
      }
    }
  }
});

test('a nebula has no planet', () => {
  assert.equal(planSector(4, 'nebula').planets.length, 0);
});

test('generation over many seeds finishes quickly', () => {
  const t0 = Date.now();
  for (let s = 1; s <= 300; s++) planSector(s);
  assert.ok(Date.now() - t0 < 6000, `${Date.now() - t0} ms`);
});

test('a debris field with no hulks scatters its wreckage', () => {
  const rocks = planField(createRng(1), { count: 40, maxRadius: 12, shape: 'debris', hulks: [] });
  assert.ok(rocks.length > 30, `only ${rocks.length} rocks`);
});

test('a wreck field holds 3–6 hulks clear of the spawn, the rocks and each other', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { wrecks, asteroids } = planSector(seed, 'wrecks');
    assert.ok(wrecks.length >= 3 && wrecks.length <= 6, `seed ${seed}: ${wrecks.length} hulks`);
    const spheres = wrecks.map((w) => w.pieces.flatMap((p) => p.centers.map((c) => ({ pos: c, radius: p.radius }))));
    for (const w of wrecks) {
      assert.ok(Number.isInteger(w.seed));
      assert.ok(w.pieces.length === 1 || w.pieces.length === 2);
      for (const p of w.pieces) {
        assert.ok(p.radius >= 35 && p.radius <= 65, `radius ${p.radius}`);
        assert.ok(p.centers.length >= 5 && p.centers.length <= 10);
        assert.ok(unit(p.axis));
        for (let i = 1; i < p.centers.length; i++) assert.ok(Math.abs(dist(p.centers[i], p.centers[i - 1]) - HULK_SPACING * p.radius) < 1e-6);
      }
    }
    for (const s of spheres.flat()) {
      assert.ok(len(s.pos) <= FIELD_RADIUS, 'hulk outside the field');
      assert.ok(len(s.pos) - s.radius >= CLEAR_RADIUS, 'hulk covers the spawn');
      for (const a of asteroids) assert.ok(dist(a.pos, s.pos) >= (a.radius + s.radius) * ROCK_EXTENT, 'rock inside a hulk');
    }
    for (let i = 0; i < spheres.length; i++) for (let j = i + 1; j < spheres.length; j++) {
      for (const a of spheres[i]) for (const b of spheres[j]) {
        assert.ok(dist(a.pos, b.pos) >= (a.radius + b.radius) * ROCK_EXTENT, `hulks ${i} and ${j} overlap`);
      }
    }
  }
});

test('other environments have no hulks', () => {
  for (const env of ['belt', 'ringed', 'corona', 'nebula']) assert.equal(planSector(2, env).wrecks.length, 0);
});

test('a nebula is foggy with drifting clouds; other sectors are clear', () => {
  const { fog, clouds } = planSector(4, 'nebula');
  assert.ok(fog.density >= 0.0026 && fog.density <= 0.0034, `density ${fog.density}`);
  assert.ok(Number.isInteger(fog.color) && fog.color >= 0 && fog.color <= 0xffffff);
  assert.equal(clouds.length, 24);
  for (const c of clouds) {
    assert.ok(c.radius >= 140 && c.radius <= 320);
    assert.ok(c.opacity >= 0.1 && c.opacity <= 0.22);
    assert.ok(c.tint >= 0 && c.tint <= 1);
    assert.equal(c.pos.length, 3);
  }
  for (const env of ['belt', 'ringed', 'corona', 'wrecks']) {
    const plan = planSector(4, env);
    assert.equal(plan.fog, null, env);
    assert.equal(plan.clouds.length, 0, env);
  }
});

test('Tab+N steps through the environments in order', () => {
  assert.deepEqual(ENVIRONMENTS.map(nextEnvironment), ['ringed', 'corona', 'nebula', 'wrecks', 'belt']);
});

test("seedFor finds a seed whose own sector is the environment asked for, so the seed alone brings it back", () => {
  for (const env of ENVIRONMENTS) {
    for (const start of [0, 12345, 2 ** 32 - 3]) {
      const seed = seedFor(env, start);
      assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32, `seed ${seed}`);
      assert.equal(planSector(seed).environment, env, `${env} from ${start}`);
    }
  }
  assert.equal(seedFor('nebula', 777), seedFor('nebula', 777));
  assert.throws(() => seedFor('swamp', 1), /unknown environment/);
});

test('a planet sector has a descendable planet, never a moon, whose atmosphere is well inside the arena, clear of the other bodies', () => {
  assert.equal(ARENA_RADIUS, 1600);
  const belt48 = planSector(48, 'belt', { descent: true }); // a small ice moon by a gas giant qualified here
  assert.ok(belt48.planets.some((o) => o.moon), 'seed 48 no longer has a moon to pass over');
  assert.equal(belt48.planets[belt48.descent].moon, false);
  for (const env of ENVIRONMENTS) for (let seed = 1; seed <= 100; seed++) {
    const plan = planSector(seed, env, { descent: true });
    const where = `${env} seed ${seed}`;
    const p = plan.planets[plan.descent];
    assert.ok(p && BIOMES.includes(p.type), `${where}: no descendable planet`);
    assert.equal(p.moon, false, `${where}: it is a moon`);
    assert.ok(len(p.pos) - p.radius * ATMOSPHERE_SHELL <= plan.arena - 200, `${where}: its atmosphere starts ${(len(p.pos) - p.radius * ATMOSPHERE_SHELL).toFixed(0)} out`);
    assert.ok(len(p.pos) - p.radius >= FIELD_RADIUS, `${where}: it reaches into the field`);
    for (const o of plan.planets) if (o !== p) assert.ok(dist(o.pos, p.pos) > o.radius + p.radius, `${where}: it overlaps a planet`);
    assert.ok(dist(plan.star.pos, p.pos) > plan.star.radius * STAR_HEAT_RANGE + p.radius, `${where}: it sits in the star's heat`);
  }
});

test('the descent planet changes nothing else in the sector, and a sector without one has none', () => {
  for (const env of ENVIRONMENTS) for (let seed = 1; seed <= 20; seed++) {
    const plain = planSector(seed, env), planet = planSector(seed, env, { descent: true });
    assert.equal(plain.descent, null);
    for (const k of ['asteroids', 'wrecks', 'star', 'nebula', 'fog', 'clouds']) assert.deepEqual(planet[k], plain[k], `${env} ${seed}: ${k}`);
    assert.deepEqual(planet.planets.slice(0, plain.planets.length), plain.planets);
  }
});

test('planets in space come in six types, the five wild surfaces and gas giants: a city, an alien world or a forest is only ever a descent planet', () => {
  const types = new Set();
  for (let seed = 1; seed <= 200; seed++) for (const p of planSector(seed, 'belt').planets) types.add(p.type);
  assert.deepEqual([...types].sort(), ['desert', 'gas', 'ice', 'lava', 'ocean', 'rocky']);
  assert.deepEqual(WILDS, BIOMES.filter((b) => !['city', 'alien', 'forest'].includes(b)));
});

test('debug L steps through the biomes in turn, past the city before CITY_FROM, FOREST_FROM, as no sector plans one there', () => {
  const tour = (sector) => {
    const seen = [];
    for (let b = BIOMES[0], k = 0; k < BIOMES.length; k++, b = nextBiome(b, sector)) seen.push(b);
    return seen;
  };
  assert.deepEqual(tour(CITY_FROM), BIOMES, 'from CITY_FROM, FOREST_FROM, every biome');
  assert.deepEqual(tour(CITY_FROM - 1), [...BIOMES.filter((b) => b !== 'city'), BIOMES[0]], 'before it, round again without the city');
  assert.equal(nextBiome('ocean', 1), 'alien');
  assert.equal(nextBiome('alien', 1), 'forest');
  assert.equal(nextBiome('forest', 1), 'rocky');
  assert.equal(nextBiome('city', CITY_FROM), 'alien');
});

test('a city is a descent planet from sector CITY_FROM only, about one in six, and that draw and the gas giant\'s and the forest\'s after it change nothing else', () => {
  assert.equal(CITY_FROM, FOREST_FROM, 5);
  let cities = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const before = planSector(seed, null, { descent: true, sector: FOREST_FROM - 1 });
    const at = planSector(seed, null, { descent: true, sector: CITY_FROM });
    assert.ok(before.planets.every((p) => p.type !== 'city'), `seed ${seed}: a city before sector ${CITY_FROM}`);
    assert.ok(planSector(seed, null, { descent: true, sector: CITY_FROM - 1 }).planets.every((p) => p.type !== 'city'), `seed ${seed}: a city in sector ${CITY_FROM - 1}`);
    at.planets.forEach((p, i) => {
      if (i !== at.descent) return assert.deepEqual(p, before.planets[i], `seed ${seed}: planet ${i} changed`);
      if (!['city', 'gas', 'forest'].includes(p.type)) return assert.deepEqual(p, before.planets[i]);
      for (const k of ['pos', 'radius', 'rings', 'axis', 'moon']) assert.deepEqual(p[k], before.planets[i][k], `seed ${seed}: the ${p.type}'s ${k}`);
      if (p.type !== 'city') return;
      cities++;
      assert.deepEqual(p.colors, groundPalettes('city')[p.ground]);
    });
    for (const k of ['asteroids', 'wrecks', 'star', 'nebula', 'fog', 'clouds', 'descent']) assert.deepEqual(at[k], before[k], `seed ${seed}: ${k}`);
  }
  assert.ok(cities >= 16 && cities <= 56, `${cities} cities in 200 sectors`);
});

test("a descendable planet wears one of its biome's ground palettes, and its surface uses the same one", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const plan = planSector(seed, 'belt', { descent: true });
    for (const p of plan.planets) {
      if (p.type === 'gas') continue;
      assert.deepEqual(p.colors, groundPalettes(p.type)[p.ground], `seed ${seed}: a ${p.type} planet's colours`);
    }
    const p = plan.planets[plan.descent];
    assert.deepEqual(planSurface(seed, p.type, p.ground).ground, p.colors);
  }
});
