// The life of the rocky, icy and desert planets (src/render/planetlife: falls, landfolk, geysers, devils, sandbeast, spindrift, the aurora): that water runs down and to
// somewhere, that houses, geysers, dust devils and the beast in the sand are only where they could be, walked over the very things shown; that they are few; that Low has none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PROP_CHUNK, createProps } from '../src/gen/props.js';
import { createSim } from '../src/sim/world.js';
import { TORNADO } from '../src/sim/hazards.js';
import { checkModel } from '../scripts/studio/check.js';
import { createPlanetLife } from '../src/render/planetlife/index.js';
import { DEVILS, devilAt } from '../src/render/planetlife/devils.js';
import { FALLS } from '../src/render/planetlife/falls.js';
import { GEYSERS, spouting } from '../src/render/planetlife/geysers.js';
import { COTTAGE, FOOTING, MILL, cottage, mill, sandBeast, vent } from '../src/render/planetlife/landbodies.js';
import { HAMLETS } from '../src/render/planetlife/landfolk.js';
import { BEAST, TRACK } from '../src/render/planetlife/sandbeast.js';
import { DRIFT } from '../src/render/planetlife/spindrift.js';

const SEEDS = [1, 2, 3, 4, 5].map((n) => n * 7919), LANDS = ['rocky', 'ice', 'desert'];
const landed = (biome, seed) => createSim({ seed, environment: 'belt', surface: { biome }, sector: { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0 } });
const ONE = new THREE.Color(1, 1, 1);

/** The life over `sim`; `fly(x, y, z, vx, vz, seconds, dt, each)` flies there on, `each()` after every frame. */
function alive(sim, { cut = null, strength = 1.7 } = {}) {
  const root = new THREE.Group(), sun = new THREE.DirectionalLight(0xffffff, strength);
  sun.position.set(600, 600, 200);
  const life = createPlanetLife(sim, root, { ground: [], sun, clouds: { lit: ONE, shade: ONE }, stones: null, props: createProps(sim.terrain, sim.seed, sim.clearings), cut });
  const ship = { position: new THREE.Vector3(), velocity: new THREE.Vector3() }, clock = { time: 0 };
  const fly = (x, y, z, vx = 0, vz = 0, seconds = 1 / 60, dt = 1 / 60, each = () => {}) => { ship.velocity.set(vx, 0, vz); for (let t = 0; t < seconds; t += dt) { ship.position.set(x + vx * t, y, z + vz * t); clock.time += dt; life.update(clock.time, ship, 'high'); each(); } };
  const drawn = (name) => root.getObjectByName(name);
  fly(0, 5000, 0);
  return { life, root, sun, ship, clock, fly, drawn, shown: (name) => drawn(name).userData.shown.filter(Boolean), herds: () => life.parts.find((p) => p.herds).herds.filter(Boolean) };
}
const CORNERS = [[-1000, -1000], [0, -1000], [1000, -1000], [1000, 0], [0, 0], [-1000, 0], [-1000, 1000], [0, 1000], [1000, 1000]];
/** All of `names`' places on the planet, looked for from all over it in `order`, { name: [place, …] }. */
function places(a, names, order = CORNERS) {
  const all = Object.fromEntries(names.map((n) => [n, new Set()]));
  for (const [x, z] of order) a.fly(x, 5000, z, 0, 0, 12, 1 / 60, () => { for (const n of names) for (const p of a.shown(n)) all[n].add(p); });
  return Object.fromEntries(names.map((n) => [n, [...all[n]]]));
}
/** The ground at (x, z) as surface.js draws it: flat between its own corners. */
function drawnAt(terrain, x, z) {
  const a = Math.floor(x / 10) * 10, b = Math.floor(z / 10) * 10, u = (x - a) / 10, v = (z - b) / 10, h = (i, j) => terrain.heightAt(a + i * 10, b + j * 10);
  return u + v < 1 ? h(0, 0) + u * (h(1, 0) - h(0, 0)) + v * (h(0, 1) - h(0, 0)) : h(1, 1) + (1 - u) * (h(0, 1) - h(1, 1)) + (1 - v) * (h(1, 0) - h(1, 1));
}
/** Fails if (x, z), `wide` round, is in what is solid between the heights `from` and `to`, or on a target's ground. */
function free(sim, x, z, wide, from, to, say) {
  for (const { pos, radius } of sim.obstacleGrid.queryBox(new THREE.Vector3(x - 80, from - 200, z - 80), new THREE.Vector3(x + 80, to + 200, z + 80), [])) if (pos.y - radius < to && pos.y + radius > from) assert.ok(Math.hypot(pos.x - x, pos.z - z) > radius + wide, `${say}: in what is solid`);
  for (const p of sim.terrain.pads) assert.ok(Math.hypot(p.x - x, p.z - z) > p.radius + wide, `${say}: on a target's ground`);
}
/** Fails if a stone, a spike or a bush of any size to speak of stands within `wide` of (x, z). */
const bare = (props, x, z, wide, say, fits = () => true) => { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const p of props.chunk(Math.floor(x / PROP_CHUNK) + i, Math.floor(z / PROP_CHUNK) + j)) if (!p.big && p.size > 1.2 && fits(p)) assert.ok(Math.hypot(p.x - x, p.z - z) > p.size + wide, `${say}: a ${p.shape} in it`); };
const ring = (x, z, r, n = 12) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * 2 * Math.PI) * r, z + Math.sin((k / n) * 2 * Math.PI) * r]);
const found = Object.fromEntries(LANDS.map((biome) => [biome, SEEDS.map((seed) => { const sim = landed(biome, seed), a = alive(sim); return { seed, sim, a, props: createProps(sim.terrain, seed, sim.clearings), ...places(a, { rocky: ['falls', 'people of the land'], ice: ['people of the land', 'geysers'], desert: ['people of the land', 'dust devils'] }[biome]) }; })]));

test('water comes from under higher ground, only ever runs down, over one great drop, and ends in a river or a pool that holds it', () => {
  let falls = 0;
  for (const { seed, sim, props, falls: all } of found.rocky) for (const { run, foot } of all) {
    const { terrain } = sim, { points, pool, ends, fall } = run, [spring] = points, say = `${seed} ${foot.x | 0},${foot.z | 0}`;
    falls++;
    assert.ok(Math.max(...ring(spring.x, spring.z, FALLS.back, 24).map(([x, z]) => terrain.heightAt(x, z))) > spring.bed + FALLS.behind - 3, `${say}: from a peak, where there is no water`);
    for (let i = 1; i < points.length; i++) assert.ok(points[i].y <= points[i - 1].y + 1e-6, `${say}: uphill`);
    for (const p of points) { const y = drawnAt(terrain, p.x, p.z); assert.ok(p.y > y && p.y < y + FALLS.pool + 4.1, `${say}: ${p.y - y} over the ground`); free(sim, p.x, p.z, 0, p.y - 1, p.y + 1, say); bare(props, p.x, p.z, 0, say); }
    assert.ok(fall.drop >= FALLS.drop[0] && fall.drop <= FALLS.drop[1], say);
    const last = points[points.length - 1];
    if (ends === 'river') assert.ok(last.bed < terrain.plan.liquid.level + 1, `${say}: ends dry`);
    else {
      const under = new Map(pool.corners.map((c) => [`${c.x},${c.z}`, c]));
      for (const c of pool.corners) if (c.bed < pool.level) for (const [i, j] of [[10, 0], [-10, 0], [0, 10], [0, -10]]) assert.ok(under.has(`${c.x + i},${c.z + j}`) || terrain.heightAt(c.x + i, c.z + j) >= pool.level, `${say}: its pool runs out`);
      assert.ok(Math.abs(last.y - pool.level) < 1.5, `${say}: it does not reach its pool`);
    }
  }
  assert.ok(falls > 12, `falls were met (${falls})`);
});

test('the skin of a fall lies on the ground as it is drawn, and hangs nowhere', () => {
  let corners = 0;
  for (const { seed, sim, a, falls } of found.rocky) for (const home of falls) {
    a.fly(home.x, 5000, home.z, 0, 0, 1);
    const mesh = a.drawn('falls').children.find((m) => m.geometry === home.skin), { position, run } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) if (run.getW(i) < 0) { // (the stream; its pool is a level of its own)
      const over = position.getY(i) - drawnAt(sim.terrain, position.getX(i), position.getZ(i));
      if (Math.abs(run.getX(i)) < 0.5) { corners++; assert.ok(over > 0.2 && over < FALLS.pool + 5, `${seed}: ${over} over the ground`); }
    }
  }
  assert.ok(corners > 200);
});

for (const biome of LANDS) test(`${biome}: villages stand on level, dry, open ground: none on a slope, a stream, a road, a rock or by a target, and no house in another`, () => {
  let houses = 0;
  for (const { seed, sim, props, 'people of the land': all, falls = [], geysers = [] } of found[biome]) for (const place of all) {
    const { terrain } = sim, level = terrain.plan.liquid?.level ?? -Infinity, { reach } = COTTAGE[biome], stands = [...place.houses.map((h) => ({ ...h, wide: reach * h.size })), ...(place.mill ? [{ ...place.mill, wide: MILL.reach }] : [])], say = `${seed} ${place.x | 0},${place.z | 0}`;
    assert.ok(place.houses.length >= HAMLETS.houses[0] && place.houses.length <= HAMLETS.houses[1], say);
    for (const h of stands) {
      houses++;
      bare(props, h.x, h.z, h.wide, say);
      for (const [x, z] of [...ring(h.x, h.z, h.wide), ...ring(h.x, h.z, h.wide / 2), [h.x, h.z]]) { const y = drawnAt(terrain, x, z); assert.ok(y < h.y + 0.7 && y > h.y - FOOTING, `${say}: floor ${h.y - y} over the ground`); assert.ok(y > level + 3, `${say}: in a river's bed`); free(sim, x, z, 0, y, y + 16, say); }
      for (const p of terrain.pads) assert.ok(Math.hypot(p.x - h.x, p.z - h.z) > p.radius + HAMLETS.off, `${say}: by a target`);
      for (const o of stands) assert.ok(o === h || Math.hypot(o.x - h.x, o.z - h.z) > o.wide + h.wide, `${say}: one house in another`);
      for (const { run } of falls) for (const p of [...run.points, ...(run.pool?.corners.filter((c) => c.bed < run.pool.level) ?? [])]) assert.ok(Math.hypot(p.x - h.x, p.z - h.z) > h.wide + run.wide / 2, `${say}: in a stream`);
      for (const g of geysers) assert.ok(Math.hypot(g.x - h.x, g.z - h.z) > h.wide + GEYSERS.wide, `${say}: on a geyser`);
    }
  }
  assert.ok(houses > 20, `houses were met (${houses})`);
});

test('no village on a convoy\'s road, and no stream over one', () => {
  const sim = landed('rocky', 7919), first = places(alive(sim), ['falls', 'people of the land']), [f] = first.falls, [h] = first['people of the land'];
  for (const at of [f.run.points[2], h.houses[0]]) { // a road laid right there
    const cut = (x, z, y) => (Math.abs(x - at.x) < 25 ? y - 3 : y), again = places(alive(sim, { cut }), ['falls', 'people of the land']);
    for (const { run } of again.falls) assert.ok(run.points.every((p) => Math.abs(p.x - at.x) >= 25));
    for (const v of again['people of the land']) assert.ok(v.houses.every((p) => Math.abs(p.x - at.x) >= 25));
  }
});

test('what takes up ground keeps within its home\'s own square: so whoever keeps off it need not look past that', () => {
  const within = (list, cell, at) => { for (const p of list) for (const b of p.bars) assert.ok([['x', at(p).x], ['z', at(p).z]].every(([k, v]) => b[k] - b.r > Math.floor(v / cell) * cell - 15 && b[k] + b.r < (Math.floor(v / cell) + 1) * cell + 15)); };
  for (const { falls } of found.rocky) within(falls, FALLS.apart, (p) => p.run.points[0]);
  for (const biome of LANDS) for (const f of found[biome]) within(f['people of the land'], HAMLETS.apart, (p) => p);
  for (const { geysers } of found.ice) within(geysers, GEYSERS.apart, (p) => p);
});

test('no geyser and no beast on a road, and no stream through a rock', () => {
  const [{ geysers: [g], seed }] = found.ice, near = (x, at) => Math.abs(x - at) < 25;
  for (const o of places(alive(landed('ice', seed), { cut: (x, z, y) => (near(x, g.x) ? y - 3 : y) }), ['geysers']).geysers) assert.ok(!near(o.x, g.x));
  const sand = landed('desert', SEEDS[0]), lanes = (x) => ((x % 200) + 200) % 420 < 30, a = alive(sand, { cut: (x, z, y) => (lanes(x) ? y - 3 : y) }), { part } = a.drawn('sand beast').userData;
  let roads = 0;
  for (let lap = 0; lap < 20; lap++) a.fly(Math.cos(lap) * (200 + lap * 60), sand.terrain.mean + 90, Math.sin(lap) * (200 + lap * 60), -Math.sin(lap) * 70, Math.cos(lap) * 70, 10, 1 / 20, () => { const b = part.beast; if (b) roads++; if (b) for (let d = -TRACK.half; d <= TRACK.half; d += 6) assert.ok(!lanes(b.x + Math.cos(b.dir) * d), 'the beast on a road'); });
  assert.ok(roads > 0, 'it came between them');
  const [{ falls: [f], seed: rocky }] = found.rocky, sim = landed('rocky', rocky), rock = f.run.points[Math.floor(f.run.points.length / 2)], real = sim.obstacleGrid.queryBox.bind(sim.obstacleGrid);
  sim.obstacleGrid.queryBox = (lo, hi, out) => { real(lo, hi, out); if (rock.x > lo.x - 9 && rock.x < hi.x + 9 && rock.z > lo.z - 9 && rock.z < hi.z + 9) out.push({ pos: new THREE.Vector3(rock.x, rock.y, rock.z), radius: 9 }); return out; };
  for (const { run } of places(alive(sim), ['falls']).falls) assert.ok(run.points.every((p) => Math.hypot(p.x - rock.x, p.z - rock.z) > 9), 'through a rock');
});

test('snow off a peak comes up by degrees, and none is drawn before any is found', () => {
  const a = alive(landed('rocky', SEEDS[0])), mesh = a.drawn('spindrift');
  assert.ok(mesh.geometry.instanceCount === 1 && mesh.geometry.attributes.aHow.array[0] > 1e8, 'one that never comes up, for the warm-up');
  a.fly(300, 300, 300, 0, 0, 20, 1 / 60, () => {});
  assert.ok(mesh.geometry.instanceCount > 0 && mesh.geometry.attributes.aHow.array[0] > 0 && mesh.geometry.attributes.aHow.array[0] < 1e3 && /uLifeTime - aHow\.x/.test(mesh.material.vertexShader));
});

test('birds are there soon after you land, for all that is looked for before them', () => {
  for (const biome of LANDS) { const a = alive(landed(biome, SEEDS[1])), { flocks } = a.life.parts.find((p) => p.flocks); let first = null; a.fly(0, 300, 0, 0, 0, 8, 1 / 60, () => { if (first === null && flocks.some(Boolean)) first = a.clock.time; }); assert.ok(first !== null && first < 4, `${biome}: after ${first} s`); }
});

test('herds keep out of the villages and the streams, however they are run at', () => {
  let near = 0;
  for (const biome of LANDS) for (const { seed, sim, a, 'people of the land': all, falls = [] } of found[biome].slice(0, 3)) for (const place of all) for (let side = 0; side < 4; side++) {
    const c = Math.cos(side * 1.57), s = Math.sin(side * 1.57);
    a.fly(place.x - c * 300, sim.terrain.mean + 60, place.z - s * 300, c * 90, s * 90, 6, 1 / 20, () => { for (const herd of a.herds()) for (const b of herd.beasts) {
      if (Math.hypot(b.x - place.x, b.z - place.z) < 400) near++;
      for (const h of place.houses) assert.ok(Math.hypot(b.x - h.x, b.z - h.z) > COTTAGE[biome].reach * h.size, `${biome} ${seed}: in a house`);
      for (const { run } of falls) for (const p of run.points) assert.ok(Math.hypot(b.x - p.x, b.z - p.z) > run.wide / 2, `${biome} ${seed}: in a stream`);
    } });
  }
  assert.ok(near > 500, `herds by villages were met (${near})`);
});

test('a dust devil keeps to open sand wherever it wanders, and is a small thing beside the tornadoes that throw you', () => {
  let seen = 0;
  for (const { seed, sim, 'dust devils': all, 'people of the land': folk } of found.desert) for (const home of all) for (let t = 0; t < 400; t += 3) {
    const { x, z, share } = devilAt(home, t), say = `${seed} ${home.x | 0},${home.z | 0}`, y = drawnAt(sim.terrain, x, z);
    if (!share) continue;
    seen++;
    for (const [px, pz] of ring(x, z, DEVILS.top[1], 6)) { assert.ok(Math.abs(drawnAt(sim.terrain, px, pz) - y) < DEVILS.top[1] * 1.1, `${say}: at a wall`); free(sim, px, pz, 0, y, y + DEVILS.high[1], say); }
    for (const v of folk) for (const h of v.houses) assert.ok(Math.hypot(h.x - x, h.z - z) > COTTAGE.desert.reach * h.size + DEVILS.top[1], `${say}: through a house`);
  }
  assert.ok(seen > 2000 && DEVILS.high[1] * 10 < TORNADO.height, `${seen}`);
});

test('a geyser stands level, off by itself, and spouts now and then', () => {
  let seen = 0;
  for (const { seed, sim, props, geysers } of found.ice) for (const g of geysers) {
    seen++;
    bare(props, g.x, g.z, GEYSERS.wide, `${seed}`);
    for (const [x, z] of ring(g.x, g.z, GEYSERS.wide)) { assert.ok(Math.abs(drawnAt(sim.terrain, x, z) - g.y) < 1.6, `${seed}: on a slope`); free(sim, x, z, 0, g.y, g.y + g.high, `${seed}`); }
    for (const p of sim.terrain.pads) assert.ok(Math.hypot(p.x - g.x, p.z - g.z) > p.radius + GEYSERS.off);
    let on = 0;
    for (let t = 0; t < 230; t += 0.1) if (spouting(g, t).high > 0) on++;
    assert.ok(on / 2300 > 0.15 && on / 2300 < 0.42, `${on / 2300} of the time`);
  }
  assert.ok(seen > 15);
});

test('the beast in the sand: buried where it comes and goes, its whole length in sand alone on its way, never by a target, a village, a herd or a rock', () => {
  let came = 0;
  for (const { seed, sim, a, props } of found.desert) {
    const { part } = a.drawn('sand beast').userData, at = a.drawn('sand beast').children[0].geometry, { terrain } = sim, box = at.boundingBox, tall = box.max.y;
    let last = null, first = false;
    for (let lap = 0; lap < 14; lap++) {
      const t = lap * 0.9, x = Math.cos(t) * (200 + lap * 60), z = Math.sin(t) * (200 + lap * 60);
      a.fly(x, terrain.mean + 90, z, -Math.sin(t) * 70, Math.cos(t) * 70, 12, 1 / 20, () => {
        const b = part.beast, say = `${seed} ${b?.x | 0},${b?.z | 0}`;
        first = b !== last && Boolean(b);
        if (first) { came++; for (let d = -TRACK.half; d <= TRACK.half; d += 6) bare(props, b.x + Math.cos(b.dir) * d, b.z + Math.sin(b.dir) * d, 7, `${seed}`, (p) => p.shape !== 'shrub'); }
        last = b;
        if (!b) return;
        const [px, py, pz, long] = at.attributes.aAt.array, c = Math.cos(b.dir), s = Math.sin(b.dir);
        for (const q of [-0.4, -0.2, 0, 0.2, 0.4]) for (const side of [-0.13, 0, 0.13]) {
          const wx = px + c * q * long - s * side * long, wz = pz + s * q * long + c * side * long, ground = drawnAt(terrain, wx, wz), mid = py + b.slope * q * long;
          free(sim, wx, wz, 0, mid, mid + 0.13 * long, say);
          if (b.share > 0.95) assert.ok(mid - 0.12 * long < ground, `${say}: out of the sand`);
          if (b.share < 0.01 && side === 0) assert.ok(py + tall * long < ground + 0.5, `${say}: seen to come or go, ${py + tall * long - ground}`);
        }
        for (const p of terrain.pads) assert.ok(Math.hypot(p.x - px, p.z - pz) > p.radius + BEAST.off / 2, `${say}: by a target`);
        for (const v of a.shown('people of the land')) assert.ok(Math.hypot(v.x - px, v.z - pz) > v.r + long / 2, `${say}: in a village`);
        for (const herd of a.herds()) for (const o of herd.beasts) assert.ok(Math.hypot(o.x - px, o.z - pz) > long * 0.5, `${say}: through a herd`);
      });
    }
  }
  assert.ok(came > 10, `it came ${came} times`);
});

test('none of it comes up by a flying foe or a tornado', () => {
  const sim = landed('desert', SEEDS[0]), a = alive(sim), { part } = a.drawn('sand beast').userData, watch = () => { let came = 0, last = null; for (let lap = 0; lap < 20; lap++) { const t = lap * 0.9; a.fly(Math.cos(t) * (200 + lap * 60), sim.terrain.mean + 90, Math.sin(t) * (200 + lap * 60), -Math.sin(t) * 70, Math.cos(t) * 70, 10, 1 / 20, () => { if (part.beast && part.beast !== last) { came++; last = part.beast; } }); } return came; };
  assert.ok(watch() > 0);
  const spare = sim.enemies.slice(), foe = (k) => ({ alive: true, grounded: false, hidden: false, flight: { position: new THREE.Vector3(((k % 13) - 6) * 280, 200, (Math.floor(k / 13) - 6) * 280) } });
  sim.enemies.splice(0, 999, ...Array.from({ length: 169 }, (_, k) => foe(k)));
  a.fly(0, 5000, 0, 0, 0, 14, 1 / 20);
  assert.equal(watch(), 0, 'by a foe');
  sim.enemies.splice(0, 999, ...spare);
  const spouts = sim.hazards.spouts.slice();
  sim.hazards.spouts.splice(0, 99, ...Array.from({ length: 169 }, (_, k) => ({ x: ((k % 13) - 6) * 300, z: (Math.floor(k / 13) - 6) * 300 })));
  a.fly(0, 5000, 0, 0, 0, 14, 1 / 20);
  assert.equal(watch(), 0, 'by a tornado');
  sim.hazards.spouts.splice(0, 99, ...spouts);
});

test('snow blows off crests over the snow line alone, and little of it', () => {
  let seen = 0;
  for (const { sim, a } of found.rocky) {
    a.fly(300, sim.terrain.mean + 200, 300, 0, 0, 8);
    const { geometry } = a.drawn('spindrift'), { array } = geometry.attributes.aAt, { wind } = sim.terrain.plan;
    assert.ok(geometry.instanceCount <= 40);
    seen += geometry.instanceCount;
    for (let i = 0; i < geometry.instanceCount; i++) { const [x, y, z] = array.slice(i * 4, i * 4 + 3); assert.ok(y > sim.terrain.mean + 200 && Math.abs(y - sim.terrain.heightAt(x, z)) < 0.01 && y - sim.terrain.heightAt(x + Math.cos(wind) * DRIFT.within, z + Math.sin(wind) * DRIFT.within) > DRIFT.falls - 0.01); for (const p of sim.terrain.pads) assert.ok(Math.hypot(p.x - x, p.z - z) > p.radius + DRIFT.off, 'by a target'); }
  }
  assert.ok(seen > 10);
});

test('they are fewer than the trial\'s: 20 falls, 4 villages of up to 14 houses, 3 geysers at once and 4 dust devils', () => {
  const mean = (biome, name) => found[biome].reduce((s, f) => s + f[name].length, 0) / SEEDS.length;
  assert.ok(mean('rocky', 'falls') <= 10 && FALLS.near <= 2);
  for (const biome of LANDS) assert.ok(mean(biome, 'people of the land') <= 3.5 && mean(biome, 'people of the land') >= 1, `${biome}: ${mean(biome, 'people of the land')}`);
  assert.ok(GEYSERS.near <= 2 && DEVILS.near <= 2 && HAMLETS.near <= 2);
});

test('the same places from the same seed, whichever way you came', () => {
  for (const [biome, names] of [['rocky', ['falls', 'people of the land']], ['ice', ['people of the land', 'geysers']]]) {
    const { seed, ...was } = found[biome][1], again = places(alive(landed(biome, seed)), names, CORNERS.slice().reverse()), spots = (all) => all.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`).sort();
    for (const n of names) assert.deepEqual(spots(again[n]), spots(was[n]), `${biome} ${n}`);
  }
});

test('the land is read a little a frame, and nothing is made or read on Low', () => {
  for (const biome of LANDS) {
    const sim = landed(biome, SEEDS[2]), { heightAt } = sim.terrain, root = new THREE.Group(), sun = new THREE.DirectionalLight(0xffffff, 1.7), ship = { position: new THREE.Vector3(200, sim.terrain.mean + 90, 0), velocity: new THREE.Vector3(80, 0, 0) };
    let reads = 0, most = 0;
    sim.terrain.heightAt = (x, z) => { reads++; return heightAt(x, z); };
    const life = createPlanetLife(sim, root, { ground: [], sun, clouds: { lit: ONE, shade: ONE }, stones: null, props: null, cut: null });
    for (let t = 0; t < 2; t += 0.1) life.update(t, ship, 'low');
    assert.equal(reads + root.children.length, 0);
    for (let t = 2; t < 30; t += 1 / 60) { ship.position.x += 80 / 60; reads = 0; life.update(t, ship, 'high'); most = Math.max(most, reads); }
    assert.ok(most < 200, `${biome}: ${most} heights in a frame`);
    life.update(31, ship, 'low');
    assert.ok(root.children.every((o) => !o.visible));
  }
});

test('the aurora is only just there at noon and brighter as the sun goes, over the ice alone', () => {
  const strong = (strength) => { const a = alive(landed('ice', SEEDS[0]), { strength }); return a.drawn('aurora').material.uniforms.uStrong.value; };
  assert.ok(strong(1.7) < 0.2 && strong(0) > 0.6);
  for (const biome of ['rocky', 'desert']) assert.equal(found[biome][0].a.drawn('aurora'), undefined);
});

test('all it made is freed on leaving', () => {
  for (const biome of LANDS) {
    const { a } = found[biome][4], held = new Set(), freed = new Set(), note = (o) => { for (const x of [o.geometry, o.material]) if (x && !held.has(x)) { held.add(x); x.addEventListener('dispose', () => freed.add(x)); } };
    a.root.traverse(note);
    a.life.dispose();
    assert.equal(freed.size, held.size, biome);
    assert.equal(a.root.children.length, 0);
  }
});

test('every body is sound and in nobody\'s red or amber', () => {
  const hsl = {}, c = new THREE.Color(), BODIES = { vent, sandBeast, ...Object.fromEntries(LANDS.flatMap((b) => [[`${b} house`, () => cottage(b)], [`${b} mill`, () => mill(b)]])) };
  for (const [name, draw] of Object.entries(BODIES)) {
    const g = draw(), k = name === 'sandBeast' ? 58 : 2, plain = new THREE.BufferGeometry().setAttribute('position', g.attributes.position.clone()).setIndex([...g.index.array]).scale(k, k, k), wrong = checkModel({ name, draw: (kit) => kit.other(plain, 'body') }).findings;
    assert.deepEqual(wrong.filter((f) => !/no thickness/.test(f.what ?? f.text ?? JSON.stringify(f))), [], name);
    const a = g.attributes.color.array;
    for (let i = 0; i < a.length; i += 3) { c.setRGB(a[i], a[i + 1], a[i + 2]).getHSL(hsl, THREE.SRGBColorSpace); assert.ok(!((hsl.h < 0.14 || hsl.h > 0.94) && hsl.s > 0.62 && hsl.l > 0.32 && hsl.l < 0.9), `${name} ${c.getHexString()}`); }
  }
});
