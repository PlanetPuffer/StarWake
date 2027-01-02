// The ground two armies fight over (src/gen/battlefield.js): ways a tank can drive on every kind of world it is fought on, nothing dug across one, and one ground for all who ask.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, createTerrain, planSurface, withoutShaping } from '../src/gen/terrain.js';
import { planMarch } from '../src/gen/walkerpath.js';
import { WALKERS } from '../src/gen/walkerplan.js';
import { FRONT_GROUNDS } from '../src/sim/fronts.js';
import { roadOf } from '../src/sim/warwalker.js';
import { groundPatch } from '../src/render/surface.js';
import { APART, PLACES, STEEPEST, STRIP, planBattlefield } from '../src/gen/battlefield.js';
import { createRng } from '../src/core/rng.js';
import { warSim } from './groundwarkit.js';

const lay = (seed, biome = 'desert', armed = {}) => {
  const plan = withoutShaping(planSurface(seed, biome)), bare = createTerrain(plan), field = planBattlefield(seed, bare.heightAt, { ...armed, land: plan });
  return { bare, field, terrain: createTerrain(plan, [], field) };
};
/** The steepest a hull's length of the way through `points` is, in degrees. */
function steepest(terrain, points) {
  let worst = 0;
  for (let i = 1; i < points.length; i++) for (const f of [0, 0.5]) {
    const a = points[i - 1], b = points[i], x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, dx = (b.x - a.x) / 2, dz = (b.z - a.z) / 2;
    worst = Math.max(worst, Math.atan2(Math.abs(terrain.heightAt(x + dx, z + dz) - terrain.heightAt(x, z)), Math.hypot(dx, dz)) * (180 / Math.PI));
  }
  return worst;
}
/** Ways over `field` as squads take them: `n`, each from an end of its own at a chance place on open ground, wandering. */
function someWays(field, seed, n = 6) {
  const r = createRng(seed).fork('ways'), out = [];
  for (let tries = 0; out.length < n; tries++) {
    const way = out.length % 2 ? -1 : 1, u = way > 0 ? STRIP.from + 60 : STRIP.to - 60, v = r.range(-200, 200), points = field.ways.open(u, v) && field.ways.path(way, u, v, field.ways.wander(r, r.range(-180, 180)));
    assert.ok(tries < 60, `seed ${seed}: no way`);
    if (points) out.push(points);
  }
  return out;
}

const SEEDS = { desert: 40, forest: 12, lava: 100, ice: 100, rocky: 100 };

for (const biome of FRONT_GROUNDS) test(`whoever drives over any ${biome} world finds a way a tank can drive, round every pit, trench, wire and post, and none of it is under lava`, () => {
  for (let seed = 1; seed <= SEEDS[biome]; seed++) {
    const { field, terrain } = lay(seed, biome), { at } = field;
    for (const points of someWays(field, seed)) {
      const worst = steepest(terrain, points);
      assert.ok(worst < STEEPEST, `seed ${seed}: ${worst.toFixed(1)} degrees`);
      for (const p of points.slice(1)) {
        for (const pit of field.pits) assert.ok(Math.hypot(at.u(p.x, p.z) - pit.u, at.v(p.x, p.z) - pit.v) > pit.r, `seed ${seed}: in a pit`);
        for (const { gun, bunker, mast } of field.places) for (const [e, room] of [[gun, 13], [bunker, 15], [mast, 9]]) assert.ok(Math.hypot(p.x - e.x, p.z - e.z) > room, `seed ${seed}: in a post`);
      }
    }
    for (let u = STRIP.from; terrain.plan.liquid && u <= STRIP.to; u += 10) for (let v = -STRIP.half - STRIP.wide; v <= STRIP.half + STRIP.wide; v += 10) {
      const x = at.x(u, v), z = at.z(u, v);
      if (field.torn(x, z)) assert.equal(terrain.liquidAt(x, z), null, `seed ${seed}: lava at ${u}, ${v}`);
    }
  }
});

for (const biome of FRONT_GROUNDS) test(`each great walker can walk its road from the haze to your end on any ${biome} world, a crawler on its way or none`, () => {
  for (let seed = 1; seed <= SEEDS[biome]; seed++) for (const crawler of [false, true]) {
    const { field, terrain } = lay(seed, biome, { walker: true, crawler }), road = roadOf(field);
    for (const id of Object.keys(WALKERS)) assert.equal(planMarch(terrain, [id], road, 1)?.places.length, road.length - 1, `seed ${seed}: ${id}`);
  }
});

test('the strip lies ahead of where you arrive, five places on it, and nothing on it stands in rows', () => {
  const { field } = lay(7), { at } = field, first = field.places[0], d = Math.hypot(first.mast.x, first.mast.z);
  assert.equal(field.places.length, PLACES);
  assert.ok(Math.abs(d - STRIP.ahead) < 65, `${d}`);
  field.places.forEach((p, i) => assert.ok(Math.abs(at.u(p.mast.x, p.mast.z) - i * APART) < 1e-6));
  const across = (kind) => field.places.map((p) => at.v(p[kind].x, p[kind].z)), spread = (a) => Math.max(...a) - Math.min(...a);
  for (const kind of ['gun', 'bunker']) assert.ok(spread(across(kind)) > 40, kind);
  // No line down the strip that every trench is broken on, nor one that scrapes keep to.
  const v = field.scrapes.map((s) => s.v), by = (w) => v.filter((x) => Math.abs(x - w) < 8).length;
  assert.ok(v.length > 35 && Math.max(...Array.from({ length: 60 }, (_, i) => by(-240 + i * 8))) < 9);
});

test('it is torn: pits and trenches show in it, and past its rim the land is as it was', () => {
  const { bare, field, terrain } = lay(3), out = {};
  let deep = 0, black = 0;
  for (let u = STRIP.from; u <= STRIP.to; u += 5) for (let v = -STRIP.half; v <= STRIP.half; v += 5) {
    const x = field.at.x(u, v), z = field.at.z(u, v), ring = [[25, 0], [-25, 0], [0, 25], [0, -25]].reduce((n, [a, b]) => n + terrain.heightAt(x + a, z + b), 0) / 4;
    if (ring - terrain.heightAt(x, z) > 2.5) deep++;
    if (field.soil(x, z, out).black > 0.5) black++;
  }
  assert.ok(deep > 300 && black > 300, `${deep} ${black}`);
  const far = STRIP.half + STRIP.wide + STRIP.rim + 40;
  for (const v of [-far, far]) assert.equal(terrain.heightAt(field.at.x(400, v), field.at.z(400, v)), bare.heightAt(field.at.x(400, v), field.at.z(400, v)));
});

test('the same seed lays the same field, and asking again gives the same height', () => {
  const a = lay(11), b = lay(11), { at } = a.field;
  for (let u = 0; u < 1200; u += 37) assert.equal(a.terrain.heightAt(at.x(u, 31), at.z(u, 31)), b.terrain.heightAt(at.x(u, 31), at.z(u, 31)));
});

test('where fine ground meets coarse no gap shows, and on the strip what is drawn is what is driven on', () => {
  const { terrain, field } = lay(5), chunks = groundPatch(terrain, field.at.x(600, 0), field.at.z(600, 0), 1300), rims = new Map(), sizes = new Set();
  for (const g of chunks) {
    const p = g.attributes.position, n = Math.sqrt(p.count);
    sizes.add(n);
    for (const [at, along] of [[(k) => k, 0], [(k) => (n - 1) * n + k, 0], [(k) => k * n, 2], [(k) => k * n + n - 1, 2]]) {
      const line = Array.from({ length: n }, (_, k) => [p.array[3 * at(k) + along], p.getY(at(k))]), key = `${along} ${p.array[3 * at(0)]} ${p.array[3 * at(0) + 2]}`;
      if (!rims.has(key)) { rims.set(key, line); continue; }
      const [a, b] = [rims.get(key), line].sort((x, y) => y.length - x.length), step = (a.length - 1) / (b.length - 1);
      a.forEach(([, y], k) => { const i = Math.min(b.length - 2, Math.floor(k / step)), f = k / step - i; assert.ok(Math.abs(y - (b[i][1] * (1 - f) + b[i + 1][1] * f)) < 1e-3, `a gap at ${key}`); });
    }
    for (let k = 0; k < p.count; k += 37) { const x = p.getX(k), z = p.getZ(k); if (field.torn(x, z, -40)) assert.ok(Math.abs(p.getY(k) - terrain.heightAt(x, z)) < 1e-3); }
  }
  assert.equal(sizes.size, 2);
});

test('wrecks that lie in every gap shut nobody out: a way goes over them, never through what is dug there', () => {
  // (as they lay in a battle that never ended: nobody more of either army found a way in)
  const lay = [[658, 149], [468, -10], [427, 102], [486, 122], [365, 76], [571, 189], [62, 295], [480, 116], [383, 20], [434, 9], [389, 45], [465, 104], [426, 73], [287, 65], [271, 163], [581, 159], [375, 52], [338, 109], [705, 222], [628, 219], [693, 220], [180, 208], [148, 227], [126, 232]].map(([u, v]) => ({ u, v, r: 5.5 }));
  const { ways } = warSim({ seed: 38, sector: 5, walker: true, forces: null }).groundFight.field, vs = Array.from({ length: 44 }, (_, i) => 10 * i - 215);
  for (const [way, u] of [[1, -40], [-1, 1250]]) {
    const from = vs.filter((v) => ways.open(u, v)), finds = (lies) => from.filter((v) => ways.path(way, u, v, () => v, lies)).length;
    assert.ok(finds(lay) >= from.length * 0.7, `${finds(lay)} of ${from.length} from ${u}, ${finds([])} with none there`);
  }
});

// A flier's pull-up is cut short by what nothing there is higher than (ai.js surelyOver, escapeLow): were it too low once, one would fly into the ground.
test('nothing of a battlefield is higher than it says: the land, what is dug and heaped in it, a walker\'s road, a pad beside it and its liquid, on every kind of ground', () => {
  let near = 0;
  for (const biome of BIOMES) for (let seed = 1; seed <= 10; seed++) {
    const { bare, field } = lay(seed, biome, { walker: seed % 3 === 0, crawler: seed % 6 === 0 }), { at } = field;
    const terrain = createTerrain(bare.plan, seed % 2 ? [] : [{ x: at.x(600, 750), z: at.z(600, 750), radius: 90, rim: 60, level: 420 }], field), rng = createRng(seed).fork(`tops of ${biome}`);
    let known = 0;
    for (let k = 0; k < 40; k++) {
      const u = rng.range(STRIP.from - 700, STRIP.to + 700), v = rng.range(-900, 900), x = at.x(u, v), z = at.z(u, v), wide = rng.range(0, 240), deep = rng.range(0, 240);
      const box = [x, z, x + wide, z + deep];
      let says = Infinity;
      for (let asked = 0; asked < 40 && says === Infinity; asked++) says = terrain.highestIn(...box); // (a square of it is worked out each time)
      if (says < Infinity) known++;
      let top = -Infinity;
      for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) top = Math.max(top, terrain.surfaceAt(x + (wide * i) / 40, z + (deep * j) / 40));
      assert.ok(says >= top, `${biome} ${seed}: ${top} in ${box}, where nothing is said to be over ${says}`);
      if (v > -STRIP.half && v < 0 && u > 0 && u < STRIP.to && terrain.highestIn(x, z, x + 1, z + 1) < terrain.surfaceAt(x, z) + 40) near++;
    }
    assert.ok(known === 40, `${biome} ${seed}: known in ${known} of 40`);
  }
  assert.ok(near > 200, `close to it in ${near} places on the strips`);
});
