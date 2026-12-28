// The ground two armies fight over (src/gen/battlefield.js): lanes a tank can drive on every desert, nothing dug across one, and one ground for all who ask.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrain, planSurface } from '../src/gen/terrain.js';
import { groundPatch } from '../src/render/surface.js';
import { LANES, LANE_SLOPE, PLACES, STRIP, planBattlefield } from '../src/gen/battlefield.js';

const lay = (seed, biome = 'desert') => {
  const plan = { ...planSurface(seed, biome), overlay: null }, bare = createTerrain(plan), field = planBattlefield(seed, bare.heightAt);
  return { bare, field, terrain: createTerrain(plan, [], field) };
};
/** The steepest a hull's length of any lane is, in degrees. */
function steepest({ field, terrain }) {
  let worst = 0;
  for (const { points } of field.lanes) for (let i = 1; i < points.length; i++) for (const f of [0, 0.5]) {
    const a = points[i - 1], b = points[i], x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, dx = (b.x - a.x) / 2, dz = (b.z - a.z) / 2;
    worst = Math.max(worst, Math.atan2(Math.abs(terrain.heightAt(x + dx, z + dz) - terrain.heightAt(x, z)), Math.hypot(dx, dz)) * (180 / Math.PI));
  }
  return worst;
}

test('every lane of every desert is one a tank can drive', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const at = lay(seed), worst = steepest(at);
    assert.ok(worst < LANE_SLOPE, `seed ${seed}: ${worst.toFixed(1)} degrees`);
  }
});

test('the strip lies ahead of where you arrive, five places on it, its lanes 80 apart', () => {
  const { field } = lay(7), first = field.places[0], d = Math.hypot(first.mast.x, first.mast.z);
  assert.equal(field.places.length, PLACES);
  assert.ok(Math.abs(d - STRIP.ahead) < 45, `${d}`);
  assert.equal(field.lanes.length, LANES.length);
  for (const l of field.lanes) for (const p of l.points) assert.ok(Math.abs(field.at.v(p.x, p.z) - l.v) <= 14);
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
