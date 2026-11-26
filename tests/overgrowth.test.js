// Overgrowth: the overlay that greens one region of a rocky or ocean surface, its small props thickening into growth,
// with no height changed (see gen/overlays.js growthAt, gen/props.js and the ground shader's tint).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SURFACE, createTerrain, planSurface } from '../src/gen/terrain.js';
import { GROWTH, growthAt, growthReach } from '../src/gen/overlays.js';
import { GROWTH_KINDS, PROP_CHUNK, createProps, fieldChunks } from '../src/gen/props.js';
import { detailUniforms } from '../src/render/grounddetail.js';

const BIOMES = ['rocky', 'ocean'];
function growthSeeds(biome, count, from = 1) {
  const out = [];
  for (let seed = from; out.length < count; seed++) if (planSurface(seed, biome).overlay?.kind === 'overgrowth') out.push(seed);
  return out;
}
/** The plan with no overlay. */
const bare = (plan) => ({ ...plan, overlay: null });
const GROWN = new Set(GROWTH_KINDS.map((k) => k.name));
/** How far the chunk (i, j)'s square lies from (x, z) at its nearest. */
const chunkGap = (i, j, x, z) => Math.hypot(Math.max(i * PROP_CHUNK - x, 0, x - (i + 1) * PROP_CHUNK), Math.max(j * PROP_CHUNK - z, 0, z - (j + 1) * PROP_CHUNK));

test('only rocky and ocean surfaces are overgrown, the region the same every time and of its size', () => {
  for (const biome of ['ice', 'desert', 'lava', 'city']) for (let seed = 1; seed <= 100; seed++) assert.notEqual(planSurface(seed, biome).overlay?.kind, 'overgrowth', biome);
  for (const biome of BIOMES) for (const seed of growthSeeds(biome, 20)) {
    const o = planSurface(seed, biome).overlay, where = `${biome} seed ${seed}`;
    assert.deepEqual(o, planSurface(seed, biome).overlay, where);
    assert.ok(o.radius >= GROWTH.radius[0] && o.radius <= GROWTH.radius[1], `${where}: radius ${o.radius}`);
    const d = Math.hypot(o.x, o.z);
    assert.ok(d >= GROWTH.from[0] && d <= GROWTH.from[1], `${where}: ${d.toFixed(0)} from the start`);
    assert.ok(Math.max(Math.abs(o.x), Math.abs(o.z)) + growthReach(o) < SURFACE.half, `${where}: past the arena`);
  }
});

test('the mask is full in its core, fades to nothing at its lobed edge, and is nothing past its reach or on another surface', () => {
  for (const seed of growthSeeds('rocky', 10)) {
    const o = planSurface(seed, 'rocky').overlay;
    assert.equal(growthAt(o, o.x, o.z), 1);
    let low = Infinity, high = 0;
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      let edge = 1;
      for (const [waves, amp, phase] of o.lobes) edge += amp * Math.sin(waves * a + phase);
      const at = (s) => growthAt(o, o.x + Math.cos(a) * s * o.radius * edge, o.z + Math.sin(a) * s * o.radius * edge);
      assert.equal(at(GROWTH.core * 0.99), 1, `seed ${seed}: not full in the core`);
      assert.ok(at(0.8) > 0 && at(0.8) < 1, `seed ${seed}: no fade`);
      assert.equal(at(1.001), 0, `seed ${seed}: growth past the edge`);
      low = Math.min(low, edge); high = Math.max(high, edge);
      const past = growthReach(o) + 1;
      assert.equal(growthAt(o, o.x + Math.cos(a) * past, o.z + Math.sin(a) * past), 0);
    }
    assert.ok(high - low > 0.1, `seed ${seed}: the edge is a plain circle`);
  }
  assert.equal(growthAt(null, 0, 0), 0);
  assert.equal(growthAt(planSurface(1, 'city').overlay, 0, 0), 0);
});

test('overgrowth changes no height and no liquid: the ground is the bare ground to the bit everywhere', () => {
  for (const biome of BIOMES) for (const seed of growthSeeds(biome, 8)) {
    const plan = planSurface(seed, biome), base = createTerrain(bare(plan)), t = createTerrain(plan);
    assert.deepEqual(plan.liquid, biome === 'ocean' ? { kind: 'water', level: 0 } : null);
    for (let x = -2400; x <= 2400; x += 41) for (let z = -2400; z <= 2400; z += 41) {
      assert.equal(t.heightAt(x, z), base.heightAt(x, z), `${biome} seed ${seed} (${x}, ${z})`);
      assert.equal(t.surfaceAt(x, z), base.surfaceAt(x, z));
    }
  }
});

test("an ocean's overgrowth stands over its islands: most of its centres are over more land than the sea's average", () => {
  let over = 0, total = 0;
  for (const seed of growthSeeds('ocean', 20)) {
    const plan = planSurface(seed, 'ocean'), o = plan.overlay, t = createTerrain(plan);
    let land = 0, n = 0, all = 0, m = 0;
    for (let x = -SURFACE.half; x <= SURFACE.half; x += 50) for (let z = -SURFACE.half; z <= SURFACE.half; z += 50) {
      const dry = t.liquidAt(x, z) === null ? 1 : 0;
      all += dry; m++;
      if (growthAt(o, x, z) > 0) { land += dry; n++; }
    }
    total++;
    if (land / n > all / m) over++;
  }
  assert.ok(over >= total * 0.8, `only ${over} of ${total} regions over more land than the average`);
});

test('in the region the small scatter thickens many times over into growth; out of it nothing changes, the formations nowhere', () => {
  for (const biome of BIOMES) for (const seed of growthSeeds(biome, 4)) {
    const plan = planSurface(seed, biome), o = plan.overlay, where = `${biome} seed ${seed}`;
    const grown = createProps(createTerrain(plan), seed, []), plain = createProps(createTerrain(bare(plan)), seed, []);
    let inGrown = 0, inPlain = 0, growth = 0;
    for (const [i, j] of fieldChunks(SURFACE.half)) {
      assert.deepEqual(grown.big(i, j), plain.big(i, j), `${where}: a formation moved in chunk (${i}, ${j})`);
      if (chunkGap(i, j, o.x, o.z) >= growthReach(o)) { assert.deepEqual(grown.chunk(i, j), plain.chunk(i, j), `${where}: chunk (${i}, ${j})`); continue; }
      const core = (p) => !p.big && !p.wet && !p.formation && growthAt(o, p.x, p.z) === 1; // the dry scatter, a formation's rubble aside
      for (const p of grown.chunk(i, j).filter(core)) { inGrown++; if (GROWN.has(p.kind)) growth++; }
      inPlain += plain.chunk(i, j).filter(core).length;
    }
    assert.ok(inGrown >= 4 * inPlain && inGrown >= 40, `${where}: ${inGrown} small props in the core against ${inPlain}`);
    assert.ok(growth >= inGrown * 0.8, `${where}: ${growth} of ${inGrown} are growth`);
  }
});

test("only what grows thickens: an ocean region's reef heads are exactly the bare sea's", () => {
  for (const seed of growthSeeds('ocean', 6)) {
    const plan = planSurface(seed, 'ocean'), o = plan.overlay;
    const grown = createProps(createTerrain(plan), seed, []), plain = createProps(createTerrain(bare(plan)), seed, []);
    const reefs = (props, i, j) => props.chunk(i, j).filter((p) => p.kind === 'reef head');
    for (const [i, j] of fieldChunks(SURFACE.half)) {
      if (chunkGap(i, j, o.x, o.z) < growthReach(o)) assert.deepEqual(reefs(grown, i, j), reefs(plain, i, j), `ocean seed ${seed}: chunk (${i}, ${j})`);
    }
  }
});

test('growth stands as small props do: never solid, under 8 tall, on dry ground', () => {
  for (const biome of BIOMES) for (const seed of growthSeeds(biome, 3)) {
    const plan = planSurface(seed, biome), t = createTerrain(plan), props = createProps(t, seed, [{ x: 0, z: 0, r: 150 }]);
    const growth = fieldChunks(SURFACE.half).flatMap(([i, j]) => props.chunk(i, j)).filter((p) => GROWN.has(p.kind));
    assert.ok(growth.length >= 40, `${biome} seed ${seed}: ${growth.length} growth props`);
    for (const p of growth) {
      assert.ok(!p.big && p.spheres.length === 0 && p.height < 8, `${biome} seed ${seed}: a ${p.kind} solid or tall`);
      assert.equal(t.liquidAt(p.x, p.z), null, `${biome} seed ${seed}: a ${p.kind} in the water`);
      assert.ok(p.y <= t.heightAt(p.x, p.z), `${biome} seed ${seed}: a ${p.kind} floats`);
      assert.ok(Math.hypot(p.x, p.z) > 150 + p.size, `${biome} seed ${seed}: a ${p.kind} in a clearing`);
    }
  }
});

test('an overgrown chunk costs no more height samples a small prop than a bare one, and a few thousand in all', () => {
  for (const biome of BIOMES) for (const seed of growthSeeds(biome, 3)) {
    const plan = planSurface(seed, biome), o = plan.overlay;
    const counted = (p) => {
      const t = createTerrain(p), out = { ...t, samples: 0 };
      out.heightAt = (x, z) => { out.samples++; return t.heightAt(x, z); };
      out.liquidAt = (x, z) => { out.samples++; return t.liquidAt(x, z); };
      return out;
    };
    const i = Math.floor(o.x / PROP_CHUNK), j = Math.floor(o.z / PROP_CHUNK);
    const grownT = counted(plan), plainT = counted(bare(plan));
    // A chunk at the centre, its rivals' proposals planned first so only the chunk's own scatter is counted.
    const grown = createProps(grownT, seed, []), plain = createProps(plainT, seed, []);
    for (const [p, t] of [[grown, grownT], [plain, plainT]]) {
      p.big(i, j);
      t.samples = 0;
      p.chunk(i, j);
    }
    const small = (p) => p.chunk(i, j).filter((q) => !q.big).length;
    const each = grownT.samples / small(grown), plainEach = plainT.samples / small(plain);
    assert.ok(each <= plainEach, `${biome} seed ${seed}: ${each.toFixed(0)} samples a small prop against ${plainEach.toFixed(0)}`);
    assert.ok(grownT.samples <= 6000, `${biome} seed ${seed}: ${grownT.samples} samples for the chunk`);
  }
});

test('the ground shader greens the region it is given; no other surface is green', () => {
  for (const biome of BIOMES) {
    const plan = planSurface(growthSeeds(biome, 1)[0], biome), o = plan.overlay, u = detailUniforms(createTerrain(plan));
    assert.deepEqual(u.uGrowth.value.toArray().slice(0, 3), [o.x, o.z, o.radius]);
    assert.ok(u.uGrowth.value.w > 0, `${biome}: no strength`);
    assert.deepEqual(u.uGrowthLobes.value.toArray(), o.lobes.map(([, amp]) => amp));
    assert.deepEqual(u.uGrowthPhases.value.toArray(), o.lobes.map(([, , phase]) => phase));
  }
  for (const biome of ['ice', 'desert', 'lava', 'city']) assert.equal(detailUniforms(createTerrain(planSurface(1, biome))).uGrowth.value.w, 0, biome);
  const rocky = growthSeeds('rocky', 1)[0];
  for (let seed = 1; seed < 40; seed++) {
    if (seed === rocky || planSurface(seed, 'rocky').overlay.kind === 'overgrowth') continue;
    assert.equal(detailUniforms(createTerrain(planSurface(seed, 'rocky'))).uGrowth.value.w, 0, `rocky seed ${seed}`);
  }
});
