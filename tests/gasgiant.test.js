// The gas giant (gen/terrain.js, gen/gasworks.js): which planets of a run are one, every other as it was before there were any, and
// its works, laid out so that targets can be stood on them. What happens over it is in gasfight.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Vector3 } from 'three';
import { BIOMES, GAS, SURFACE, WILDS, createTerrain, planSurface } from '../src/gen/terrain.js';
import { nextBiome, planSector } from '../src/gen/scene.js';
import { APART, DECK, SEATS, TOPS, UNIT, planWorks, solidsOf, worksAt } from '../src/gen/gasworks.js';
import { drawWorks } from '../src/gen/shipkit/gasworks.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { hullOf } from '../src/sim/boss.js';
import { solidGap } from '../src/sim/solids.js';
import { debugCommand } from '../src/input/debugkeys.js';

/** A digest of six kinds of ground of 12 seeds: what each is planned as, and its height. */
function grounds() {
  const h = createHash('sha1');
  for (const biome of BIOMES.filter((b) => b !== 'forest' && b !== 'lava')) for (let s = 1; s <= 12; s++) { // (the forest came after; lava's land is a country of its own since)
    const plan = planSurface(s * 7919, biome), t = createTerrain(plan);
    h.update(JSON.stringify(plan));
    for (let i = 0; i < 40; i++) h.update(t.surfaceAt(Math.sin(i * 2.4) * i * 45, Math.cos(i * 2.4) * i * 45).toFixed(6));
  }
  return h.digest('hex');
}

const ASH = { colors: null, ground: null };
/** The planets of 1200 planet sectors number `sector`: how many are of each kind to land on, and a digest of all of them, less the kind of those turned to gas giants or forests, and less lava's colours, which follow its country's. */
function planets(sector, alien = false) {
  const h = createHash('sha1'), kinds = {};
  for (let s = 1; s <= 1200; s++) {
    const { planets: all, descent, ...rest } = planSector(s * 104729, null, { descent: true, sector, alien });
    const { type, colors, ground, ...place } = all[descent];
    kinds[type] = (kinds[type] ?? 0) + 1;
    if (type !== GAS && type !== 'forest') Object.assign(place, { type, colors, ground }, type === 'lava' && ASH);
    h.update(JSON.stringify([all.map((p, i) => (i === descent ? Object.entries(place).sort(([a], [b]) => (a < b ? -1 : 1)) : p.type === 'lava' ? { ...p, ...ASH } : p)), descent, rest.star, rest.asteroids.length]));
  }
  return { kinds, digest: h.digest('hex') };
}

test('one in eight of the wild planets is a gas giant from sector 5, and one in eight of the rest a forest from sector 3, never a city or an alien world, and nothing else of any sector moves', () => {
  assert.ok(!BIOMES.includes(GAS) && !WILDS.includes(GAS), 'a gas giant is no ground to build on');
  assert.equal(grounds(), '8297de2253b116ce7f00643b81dd680a369f3944');
  for (const [sector, digest] of [[2, '2c3194f61f27832bd8a3eb0228d9499cee4e2c08'], [3, 'e8e628370453676296c0a593b62747892327a89f'], [4, 'e8e628370453676296c0a593b62747892327a89f'], [9, '8fdc80f3add90a2cd9593d5c73d1fdf30081d5d6']]) {
    const now = planets(sector), wild = WILDS.reduce((n, k) => n + now.kinds[k], 0), gas = now.kinds[GAS] ?? 0, forest = now.kinds.forest ?? 0;
    assert.equal(now.digest, digest, `the planets of sector ${sector} that are neither moved`);
    if (sector < 5) assert.equal(gas, 0);
    else assert.ok(Math.abs(gas / (wild + forest + gas) - 1 / 8) < 0.03, `${gas} of ${wild + forest + gas}`);
    if (sector < 3) assert.equal(forest, 0);
    else assert.ok(Math.abs(forest / (wild + forest) - 1 / 8) < 0.03, `${forest} forests of ${wild + forest}`);
  }
  assert.deepEqual(Object.keys(planets(9, true).kinds), ['alien'], 'the Bloom\'s own ground is never one');
});

test('Tab+Enter brings you over it, and L goes on to a planet of the sector', () => {
  assert.deepEqual(debugCommand({ code: 'Enter' }, 'playing', true), ['gasGiant']);
  assert.equal(debugCommand({ code: 'Enter' }, 'playing', false), null);
  assert.equal(nextBiome(GAS, 9), BIOMES[0]);
});

test('its works: three or four a planet, the same for a seed, each within 900 of the last and none nearer another than 500', () => {
  for (let s = 1; s <= 400; s++) {
    const works = planWorks(s * 131);
    assert.deepEqual(works, planWorks(s * 131));
    assert.ok(works.length === 3 || works.length === 4, `${works.length} on seed ${s * 131}`);
    works.forEach((w, i) => {
      assert.ok(Math.hypot(w.x, w.z) < SURFACE.half - 600 && w.y > 100 && w.y < 260);
      if (i) assert.ok(Math.hypot(w.x - works[i - 1].x, w.z - works[i - 1].z) <= 900);
      for (const o of works) if (o !== w) assert.ok(Math.hypot(w.x - o.x, w.z - o.z) >= 500);
    });
    assert.equal(new Set(works.map((w) => w.top)).size, 3);
  }
  assert.ok(APART[0] >= 500 && APART[1] <= 900);
});

test('they sway a little and slowly', () => {
  const [w] = planWorks(7), a = {}, b = {};
  for (let t = 0; t < 600; t += 0.5) {
    worksAt(w, t, a); worksAt(w, t + 0.1, b);
    assert.ok(Math.hypot(a.x - w.x, a.y - w.y, a.z - w.z) < 9 && Math.abs(a.pitch) < 0.04 && Math.abs(a.roll) < 0.04);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.25, 'over 2.5 units a second');
  }
});

/** Points all over what is drawn of a works, `[x, y, z, its share of the area]`, about one to each 0.5 across. */
const DRAWN = Object.fromEntries(TOPS.map((top) => [top, drawn(top)]));
function drawn(top) {
  const k = createKit(), out = [];
  drawWorks(k, top);
  const p = k.finish({ shade: false }).attributes.position.array, a = new Vector3(), b = new Vector3(), c = new Vector3(), e = new Vector3(), g = new Vector3();
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i); b.fromArray(p, i + 3); c.fromArray(p, i + 6);
    const area = e.subVectors(b, a).cross(g.subVectors(c, a)).length() / 2, n = Math.min(30, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.5));
    for (let u = 0; u < n; u++) for (let v = 0; u + v < n; v++) {
      const s = (u + 1 / 3) / n, t = (v + 1 / 3) / n;
      out.push([...[0, 1, 2].map((q) => p[i + q] * (1 - s - t) + p[i + 3 + q] * s + p[i + 6 + q] * t), area / ((n * (n + 1)) / 2)]);
    }
  }
  return out;
}

test('every top leaves each seat flat and empty, a target high, on a deck that is solid right under it', () => {
  for (const top of TOPS) {
    const points = DRAWN[top], { solids } = hullOf({ solids: solidsOf(top) });
    for (const { at: [x, y, z], r } of SEATS) {
      assert.ok(Math.abs(x) + r < DECK.half[0] && Math.abs(z) + r < DECK.half[1]);
      for (const c of points) assert.ok(!(Math.hypot(c[0] - x, c[2] - z) < r && c[1] > y + 0.12 && c[1] < y + 2.4), `${top}: ${c.map((q) => q.toFixed(1))} over the seat at ${x}, ${z}`);
      for (let a = 0; a < 6; a++) for (const [up, inside] of [[0.05, false], [1.2, false], [2.4, false], [-0.05, true]]) {
        const at = new Vector3(x + Math.sin(a) * r * 0.95, y + up, z + Math.cos(a) * r * 0.95).multiplyScalar(UNIT);
        assert.equal(solids.some((s) => solidGap(s, at) < 0), inside, `${top}: ${up} over the seat at ${x}, ${z}`);
      }
    }
  }
});

test('its solids are what is drawn: next to none of it stands out of them, and none of them out of it', () => {
  for (const top of TOPS) {
    const points = DRAWN[top], hull = hullOf({ solids: solidsOf(top) }), at = new Vector3();
    let all = 0, bare = 0;
    for (const [x, y, z, area] of points) {
      at.set(x, y, z).multiplyScalar(UNIT);
      all += area;
      if (Math.min(...hull.solids.map((s) => solidGap(s, at))) > 4) bare += area; // (rails, struts and stays)
    }
    assert.ok(bare / all < 0.05, `${top}: ${((bare / all) * 100).toFixed(1)}% of it is over 4 out of every solid`);
    // Each solid's own ends, along its axes, have something drawn by them, or another solid.
    for (const s of hull.solids) for (const axis of [0, 1, 2]) for (const way of [-1, 1]) {
      const reach = s.type === 'box' ? s.half.getComponent(axis) : axis === 2 ? s.half : s.outer, tip = new Vector3().setComponent(axis, way * reach);
      if (s.turn) tip.applyQuaternion(s.turn);
      tip.add(s.center);
      if (hull.solids.some((o) => o !== s && solidGap(o, tip) < 1)) continue; // where it meets another
      tip.divideScalar(UNIT);
      const near = points.reduce((least, q) => Math.min(least, Math.hypot(q[0] - tip.x, q[1] - tip.y, q[2] - tip.z)), Infinity);
      assert.ok(near < 1.1, `${top}: a solid ends at ${tip.toArray().map((q) => q.toFixed(1))}, ${near.toFixed(1)} from all that is drawn`);
    }
  }
});
