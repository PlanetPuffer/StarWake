import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BIOMES, SURFACE, planSurface, createTerrain } from '../src/gen/terrain.js';
import { smooth } from '../src/core/noise.js';
import { createRng } from '../src/core/rng.js';

// Each band holds its biome's noise with an overlay on it: a crater's floor some 60 under its lowest, a rim 20 over its highest.
// (lava's is that of its laid out country, gen/places/lava.js: a flat plain of crust, with column stairs, cones and the caldera's wall standing out of it. Seeds 1 to 60 measure -32 to 626 on this grid;
// the band has a little past that, as a grid this coarse can step over a crest)
const BANDS = { rocky: [-170, 450], ice: [-150, 120], desert: [-60, 240], lava: [-50, 660], ocean: [-300, 200], city: [0, 80], alien: [-20, 200], forest: [-40, 260] };

/** Points over the square and a little past its edge, on a coarse grid. */
function* grid(step = 160, reach = SURFACE.half * 1.2) {
  for (let x = -reach; x <= reach; x += step) for (let z = -reach; z <= reach; z += step) yield [x, z];
}

test('the same seed and biome give the same ground; another seed differs', () => {
  for (const biome of BIOMES) {
    const a = createTerrain(planSurface(7, biome)), b = createTerrain(planSurface(7, biome)), c = createTerrain(planSurface(8, biome));
    let differs = false;
    for (const [x, z] of grid(400)) {
      assert.equal(a.heightAt(x, z), b.heightAt(x, z));
      if (a.heightAt(x, z) !== c.heightAt(x, z)) differs = true;
    }
    assert.ok(differs, biome);
  }
});

test("each biome's ground stays in its band, over the square and past its edge", () => {
  for (const biome of BIOMES) {
    for (const seed of [1, 2, 3]) {
      const t = createTerrain(planSurface(seed, biome));
      let lo = Infinity, hi = -Infinity;
      for (const [x, z] of grid()) {
        const h = t.heightAt(x, z);
        assert.ok(Number.isFinite(h), `${biome} ${x},${z}`);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
      assert.ok(lo >= BANDS[biome][0] && hi <= BANDS[biome][1], `${biome} seed ${seed}: ${lo.toFixed(0)}..${hi.toFixed(0)}`);
      assert.ok(hi - lo > (biome === 'city' ? 12 : 30), `${biome} seed ${seed} is flat: ${lo.toFixed(0)}..${hi.toFixed(0)}`);
    }
  }
});

test('an ocean has both water and land; lava fills the lows of a lava plain', () => {
  for (const biome of ['ocean', 'lava']) {
    for (const seed of [1, 2, 3]) {
      const t = createTerrain(planSurface(seed, biome));
      let wet = 0, dry = 0;
      for (const [x, z] of grid(80, SURFACE.half)) (t.liquidAt(x, z) ? wet++ : dry++);
      assert.ok(wet > 0 && dry > 0, `${biome} seed ${seed}: ${wet} wet, ${dry} dry`);
      if (biome === 'ocean') assert.ok(wet > dry, `seed ${seed}: an ocean world is mostly sea`);
    }
  }
  // A rock, ice or sand world has no liquid of its own: only a river overlay brings water.
  for (const biome of ['rocky', 'ice', 'desert']) for (let seed = 1; seed <= 20; seed++) {
    const plan = planSurface(seed, biome);
    assert.deepEqual(plan.liquid, plan.overlay.kind === 'river' ? { kind: 'water', level: plan.overlay.level } : null, `${biome} seed ${seed}`);
  }
});

test('the surface is the ground or the liquid over it, whichever is higher', () => {
  for (const biome of BIOMES) {
    const t = createTerrain(planSurface(5, biome));
    for (const [x, z] of grid(300)) {
      const s = t.surfaceAt(x, z), h = t.heightAt(x, z);
      assert.ok(s >= h);
      if (t.plan.liquid) assert.ok(s >= t.plan.liquid.level);
      assert.equal(s > h, t.liquidAt(x, z) !== null);
    }
  }
});

test('normals are unit length and point up; over liquid straight up', () => {
  const n = new Vector3();
  for (const biome of BIOMES) {
    const t = createTerrain(planSurface(9, biome));
    for (const [x, z] of grid(300)) {
      t.normalAt(x, z, n);
      assert.ok(Math.abs(n.length() - 1) < 1e-9 && n.y > 0, `${biome} ${x},${z}`);
      if (t.liquidAt(x, z)) assert.equal(n.y, 1);
    }
  }
});

test('the ceiling is 900 above the mean ground, and a plan names a sky and ground colours', () => {
  for (const biome of BIOMES) {
    const plan = planSurface(4, biome);
    const t = createTerrain(plan);
    assert.equal(t.ceiling, t.mean + SURFACE.ceiling);
    assert.ok(Number.isInteger(plan.sky.zenith) && Number.isInteger(plan.sky.horizon));
    assert.equal(plan.ground.length, 3);
    assert.ok(plan.sunElevation > 0 && plan.sunElevation < Math.PI / 2);
  }
});

test('a planet type the surface does not know is refused', () => {
  assert.throws(() => planSurface(1, 'cheese'), /unknown biome/);
});

test('a pad is flat across its radius, blends over its rim, and leaves the ground past the rim untouched', () => {
  for (const biome of BIOMES) {
    const plan = planSurface(4, biome), raw = createTerrain(plan);
    const pads = [{ x: 300, z: -200, radius: 100, rim: 45, level: raw.heightAt(300, -200) + 7 }, { x: -600, z: 500, radius: 80, rim: 30, level: raw.heightAt(-600, 500) - 5 }];
    const t = createTerrain(plan, pads);
    for (const p of pads) {
      for (let k = 0; k < 64; k++) {
        const a = (k / 64) * Math.PI * 2;
        for (const r of [0, 0.3, 0.7, 1]) assert.equal(t.heightAt(p.x + Math.cos(a) * p.radius * r, p.z + Math.sin(a) * p.radius * r), p.level, `${biome}: the pad is not flat`);
        const x = p.x + Math.cos(a) * (p.radius + p.rim / 2), z = p.z + Math.sin(a) * (p.radius + p.rim / 2), h = t.heightAt(x, z);
        assert.ok(h >= Math.min(p.level, raw.heightAt(x, z)) - 1e-9 && h <= Math.max(p.level, raw.heightAt(x, z)) + 1e-9, `${biome}: the rim leaves the band between the pad and the ground`);
        const fx = p.x + Math.cos(a) * (p.radius + p.rim + 0.5), fz = p.z + Math.sin(a) * (p.radius + p.rim + 0.5);
        assert.equal(t.heightAt(fx, fz), raw.heightAt(fx, fz), `${biome}: the ground past the rim moved`);
      }
    }
    assert.equal(createTerrain(plan, pads).heightAt(310, -190), t.heightAt(310, -190));
    assert.equal(createTerrain(plan, []).heightAt(50, 60), raw.heightAt(50, 60));
  }
});

test('pads that overlap level in their order, a sample testing only the pads that reach it, to the same heights', () => {
  const plan = planSurface(4, 'rocky'), raw = createTerrain(plan), r = createRng(9);
  // Big and small pads, crowded so most overlap another, some past the arena's edge.
  const pads = Array.from({ length: 40 }, () => {
    const x = r.range(-2300, 2300), z = r.range(-900, 900);
    return { x, z, radius: r.range(8, 160), rim: r.range(4, 60), level: r.range(-50, 300) };
  });
  const loop = (x, z) => { // every pad in turn, as levelling was first written
    let h = raw.heightAt(x, z);
    for (const p of pads) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.radius + p.rim) h = p.level + (h - p.level) * smooth(p.radius, p.radius + p.rim, d);
    }
    return h;
  };
  const t = createTerrain(plan, pads);
  for (let k = 0; k < 20000; k++) {
    const x = r.range(-2500, 2500), z = r.range(-1200, 1200);
    assert.equal(t.heightAt(x, z), loop(x, z), `at (${x.toFixed(1)}, ${z.toFixed(1)})`);
  }
  for (const p of pads) for (const at of [[p.x, p.z], [p.x + p.radius + p.rim, p.z], [p.x, p.z - p.radius - p.rim + 1e-9]]) assert.equal(t.heightAt(...at), loop(...at));
  for (const at of [[NaN, 0], [0, NaN]]) assert.ok(Object.is(t.heightAt(...at), loop(...at)), `at (${at}): not what the plain loop gives`); // no point, in no cell
});

test('a city is broad paved plains: no liquid, gentle relief', () => {
  for (const seed of [1, 2, 3]) {
    const t = createTerrain(planSurface(seed, 'city'));
    assert.equal(t.plan.liquid, null);
    const n = new Vector3();
    for (const [x, z] of grid(80, SURFACE.half)) assert.ok(t.normalAt(x, z, n).y > 0.97, `seed ${seed}: steep at ${x}, ${z}`);
  }
});
