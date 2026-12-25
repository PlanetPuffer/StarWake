// The city's ground: neighbourhoods planned from the seed, each with its own shapes, between avenues; an elevated rail
// along some of them; plazas and thinning outskirts (docs/superpowers/specs/2026-12-07-city-look-design.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SURFACE, createTerrain, planSurface } from '../src/gen/terrain.js';
import { createProps, fieldChunks } from '../src/gen/props.js';
import { AVENUE, CITY_BLOCK, DECK, TALL_CAP, createCity, planCity, planRails } from '../src/gen/city.js';
import { BUILDING_SHAPES, NECK, feetOf, reachOf, roofAt } from '../src/gen/formations.js';

const terrain = (seed = 7) => createTerrain(planSurface(seed, 'city'));
const all = (city) => fieldChunks(SURFACE.half).flatMap(([i, j]) => city.chunk(i, j));
const blockOf = (x, z) => [Math.floor(x / CITY_BLOCK), Math.floor(z / CITY_BLOCK)];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const START = [{ x: 0, z: 0, r: 150 }];
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const cities = new Map(); // seed → { t, city, buildings }, built once
const built = (seed) => {
  if (!cities.has(seed)) {
    const t = terrain(seed), city = createCity(t, seed, START);
    cities.set(seed, { t, city, buildings: all(city) });
  }
  return cities.get(seed);
};
const offRail = (seed) => built(seed).buildings.filter((b) => b.hood !== 'rail');

/** How far a building's footprint reaches to each side: [least x, most x, least z, most z]. */
function bounds(b) {
  if (b.shape === 'bridge' || b.shape === 'hull') {
    return [Math.min(b.a[0], b.b[0]) - b.r, Math.max(b.a[0], b.b[0]) + b.r, Math.min(b.a[2], b.b[2]) - b.r, Math.max(b.a[2], b.b[2]) + b.r];
  }
  let ex = reachOf(b), ez = ex;
  if (['block', 'wedge', 'beam', 'vault', 'stepped'].includes(b.shape)) {
    const c = Math.abs(Math.cos(b.yaw)), s = Math.abs(Math.sin(b.yaw)), half = b.depth / 2;
    [ex, ez] = [c * b.size + s * half, s * b.size + c * half];
  }
  return [b.x - ex, b.x + ex, b.z - ez, b.z + ez];
}

test("no building reaches an avenue: each, a skybridge and all, stays inside its block's lot", () => {
  for (const seed of SEEDS.slice(0, 8)) {
    for (const b of offRail(seed)) {
      const [bx, bz] = blockOf(b.x, b.z), [x0, x1, z0, z1] = bounds(b);
      const lo = AVENUE / 2, hi = CITY_BLOCK - AVENUE / 2;
      assert.ok(x0 >= bx * CITY_BLOCK + lo - 1e-6 && x1 <= bx * CITY_BLOCK + hi + 1e-6, `seed ${seed}: a ${b.kind} at x ${b.x.toFixed(0)} reaches the avenue`);
      assert.ok(z0 >= bz * CITY_BLOCK + lo - 1e-6 && z1 <= bz * CITY_BLOCK + hi + 1e-6, `seed ${seed}: a ${b.kind} at z ${b.z.toFixed(0)} reaches the avenue`);
    }
  }
});

test('the neighbourhoods: the same for a seed, downtown at the start, one spaceport and one or two industrial zones far out', () => {
  for (const seed of SEEDS) {
    const plan = planCity(seed);
    assert.deepEqual(plan, planCity(seed));
    assert.ok(Math.hypot(plan.downtown.x, plan.downtown.z) <= 250, `seed ${seed}: downtown ${Math.hypot(plan.downtown.x, plan.downtown.z)} out`);
    assert.ok(plan.downtown.radius >= 650 && plan.downtown.radius <= 800);
    assert.ok(plan.centres.length >= 5 && plan.centres.length <= 7, `seed ${seed}: ${plan.centres.length} centres`);
    const of = (kind) => plan.centres.filter((c) => c.kind === kind);
    assert.equal(of('spaceport').length, 1, `seed ${seed}`);
    assert.ok(of('industrial').length >= 1 && of('industrial').length <= 2, `seed ${seed}`);
    assert.equal(of('residential').length, plan.centres.length - 1 - of('industrial').length);
    for (const c of [...of('spaceport'), ...of('industrial')]) assert.ok(flat(c, plan.downtown) >= 1000, `seed ${seed}: a ${c.kind} ${flat(c, plan.downtown).toFixed(0)} from downtown`);
    for (const c of plan.centres) for (const o of plan.centres) assert.ok(c === o || flat(c, o) >= 450, `seed ${seed}: two centres ${flat(c, o).toFixed(0)} apart`);
    assert.ok(plan.spaceport.blocks.length >= 6 && plan.spaceport.blocks.length <= 9);
    assert.equal(plan.spaceport.control, plan.spaceport.blocks[0]);
  }
  assert.notDeepEqual(planCity(1), planCity(2));
});

test('each neighbourhood stands to its own heights, and no tower over the cap', () => {
  for (const seed of SEEDS.slice(0, 8)) {
    const top = (b) => b.height;
    for (const b of offRail(seed)) {
      if (b.shape === 'bridge' || b.shape === 'hull') continue;
      assert.ok(top(b) <= TALL_CAP + 1e-6, `seed ${seed}: a ${b.kind} ${top(b).toFixed(0)} tall`);
      if (b.hood === 'residential' && b.kind !== 'civic dome') assert.ok(top(b) <= 160, `seed ${seed}: a residential ${b.kind} ${top(b).toFixed(0)} tall`);
      if (b.hood === 'industrial' && b.kind !== 'smokestack') assert.ok(top(b) < 50, `seed ${seed}: an industrial ${b.kind} ${top(b).toFixed(0)} tall`);
      if (b.hood === 'spaceport' && b.kind !== 'control tower') assert.ok(top(b) < 40, `seed ${seed}: a spaceport ${b.kind} ${top(b).toFixed(0)} tall`);
    }
  }
});

test('the city leaves plazas, thins to nothing at the outskirts, and is built up at its heart', () => {
  for (const seed of [7, 8]) {
    const full = new Map();
    const industrial = new Set();
    for (const b of offRail(seed)) {
      full.set(blockOf(b.x, b.z).join(','), true);
      if (b.hood === 'industrial' || b.hood === 'spaceport') industrial.add(blockOf(b.x, b.z).join(','));
    }
    let heart = 0, heartBuilt = 0, arena = 0, empty = 0;
    for (let bx = -13; bx < 13; bx++) {
      for (let bz = -13; bz < 13; bz++) {
        const cx = (bx + 0.5) * CITY_BLOCK, cz = (bz + 0.5) * CITY_BLOCK, m = Math.max(Math.abs(cx), Math.abs(cz)), has = full.has(`${bx},${bz}`);
        if (m > 2100 && !industrial.has(`${bx},${bz}`)) assert.ok(!has, `seed ${seed}: block ${bx},${bz} past the outskirts is built`);
        if (m < 1300) { heart++; if (has) heartBuilt++; }
        if (m < SURFACE.half) { arena++; if (!has) empty++; }
      }
    }
    assert.ok(heartBuilt / heart >= 0.6, `seed ${seed}: ${heartBuilt} of ${heart} heart blocks built`);
    assert.ok(empty / arena >= 0.12, `seed ${seed}: ${empty} of ${arena} arena blocks open`);
  }
});

test('the city has every shape, solid and unbreakable, and the same seed gives the same city', () => {
  const t = terrain(), a = all(createCity(t, 7, [])), b = all(createCity(t, 7, []));
  assert.deepEqual(a, b);
  assert.deepEqual([...new Set(SEEDS.slice(0, 6).flatMap((seed) => built(seed).buildings.map((p) => p.shape)))].sort(), [...BUILDING_SHAPES].sort());
  for (const p of a) {
    assert.equal(p.big, true);
    assert.ok(p.spheres.length > 0, `a ${p.kind} with no spheres`);
  }
  assert.notDeepEqual(all(createCity(terrain(8), 8, [])).slice(0, 5), a.slice(0, 5));
});

test("a city's buildings keep out of its clearings", () => {
  const clearings = [{ x: 0, z: 0, r: 300 }, { x: 900, z: -400, r: 145 }, ...[-2, -1, 1, 2].flatMap((i) => [-2, -1, 1, 2].map((j) => ({ x: i * 240, z: j * 240, r: 20 })))];
  for (const p of [1, 7, 9].flatMap((seed) => all(createCity(terrain(seed), seed, clearings))).filter((q) => q.hood !== 'rail')) {
    for (const c of clearings) assert.ok(Math.hypot(p.x - c.x, p.z - c.z) >= c.r + reachOf(p) - 1e-6, `a ${p.kind} in a clearing`);
  }
});

test("a tower's spheres follow its tiers: they reach its top, and none pokes out past its tier", () => {
  const towers = SEEDS.slice(0, 6).flatMap((seed) => built(seed).buildings.filter((q) => q.shape === 'tower'));
  for (const p of towers) {
    if (p.kind === 'control tower') continue; // its cab, wider than its shaft, hangs over it (see below)
    const top = Math.max(...p.spheres.map((s) => s.pos[1] + s.radius));
    assert.ok(Math.abs(top - (p.y + p.height)) <= 2, `a tower ${p.height.toFixed(0)} tall whose spheres top out at ${(top - p.y).toFixed(0)}`);
    assert.equal(p.height, p.tiers.reduce((h, [, th]) => h + th, 0));
    let h = 0;
    for (const [r, th] of p.tiers) {
      const inTier = p.spheres.filter((s) => s.pos[1] >= p.y + h - 1e-6 && s.pos[1] <= p.y + h + th + 1e-6);
      for (const s of inTier) assert.ok(s.radius <= r + 1 && Math.hypot(s.pos[0] - p.x, s.pos[2] - p.z) < 1e-6, 'a sphere wider than its tier');
      h += th;
    }
    // (A control tower's cab is wider than its shaft.)
    for (let k = 1; k < p.tiers.length && p.kind !== 'control tower'; k++) {
      assert.ok(p.tiers[k][0] < p.tiers[k - 1][0], 'a tier wider than the one under it');
      if (p.kind !== 'smokestack') assert.ok(p.tiers[k][1] < p.tiers[k - 1][1], 'a tier taller than the one under it');
    }
    for (const [r, th] of p.tiers) assert.ok(th >= r - 1e-9, 'a tier shorter than it is wide');
  }
});

test("a control tower is a shaft under a wider cab, its cab at least as tall as round", () => {
  for (const seed of SEEDS.slice(0, 6)) {
    for (const p of offRail(seed).filter((q) => q.kind === 'control tower')) {
      const [[shaft], [cab, high]] = p.tiers;
      assert.ok(cab > shaft && high >= cab, `seed ${seed}`);
      assert.ok(Math.abs(Math.max(...p.spheres.map((s) => s.pos[1] + s.radius)) - (p.y + p.height)) <= 2);
    }
  }
});

test('a building stands on the ground: its base under the ground all across its footprint', () => {
  const t = terrain();
  const CARRIED = ['station roof', 'gate deck', 'stilt deck', 'stilt tower']; // each stands on a building, not the ground
  for (const p of all(createCity(t, 7, [])).filter((q) => !CARRIED.includes(q.kind))) {
    for (const [x, z, r] of feetOf(p)) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        assert.ok(p.y <= t.heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r) + 1e-6, `a ${p.kind} floats`);
      }
    }
  }
});

test("a city map's solid spheres stay within their budget: 12,000 on average over 20 seeds, never past 14,000", () => {
  const n = SEEDS.map((seed) => built(seed).buildings.reduce((s, p) => s + p.spheres.length, 0));
  const mean = n.reduce((a, b) => a + b, 0) / n.length;
  assert.ok(mean <= 12000, `mean ${mean.toFixed(0)}`);
  assert.ok(Math.max(...n) <= 14000, `most ${Math.max(...n)}`);
});

test('a skybridge joins two towers of its lot at half to seven tenths of the shorter; a pipe run joins two tanks', () => {
  let bridges = 0, pipes = 0;
  for (const seed of SEEDS.slice(0, 8)) {
    const list = offRail(seed);
    for (const b of list.filter((p) => p.shape === 'bridge')) {
      const block = blockOf(b.x, b.z).join();
      const ends = [b.a, b.b].map(([x, y, z]) => list.find((p) => p.shape === 'tower' && blockOf(p.x, p.z).join() === block && y > p.y && y < p.y + p.height && Math.hypot(x - p.x, z - p.z) < p.size));
      assert.ok(ends[0] && ends[1] && ends[0] !== ends[1], `seed ${seed}: a ${b.kind} with an end in the air`);
      if (b.kind === 'skybridge') {
        bridges++;
        const share = (b.a[1] - Math.min(ends[0].y, ends[1].y)) / Math.min(ends[0].height, ends[1].height);
        assert.ok(share >= 0.5 - 1e-6 && share <= 0.75 + 1e-6, `seed ${seed}: a skybridge ${share.toFixed(2)} up`);
      } else pipes++;
    }
  }
  assert.ok(bridges > 20 && pipes > 20, `${bridges} skybridges, ${pipes} pipe runs`);
});

test("the elevated rail: along the avenues' middles, out of every clearing and the start, its deck 40 over the ground, from a terminal far out", () => {
  for (const seed of SEEDS) {
    const t = terrain(seed), clearings = [{ x: 600, z: 200, r: 250 }, { x: -700, z: -500, r: 200 }], rails = planRails(t, seed, clearings);
    assert.deepEqual(rails, planRails(t, seed, clearings));
    assert.ok(rails.lines.length >= 1 && rails.lines.length <= 2, `seed ${seed}: ${rails.lines.length} lines`);
    const off = (v) => Math.abs(v - Math.round(v / CITY_BLOCK) * CITY_BLOCK);
    for (const line of rails.lines) {
      const [first, last] = [line.path[0], line.path[line.path.length - 1]];
      for (const end of [first, last]) assert.ok(Math.max(Math.abs(end.x), Math.abs(end.z)) <= SURFACE.half, `seed ${seed}: a terminal outside the arena`);
      assert.ok([first, last].some((p) => Math.max(Math.abs(p.x), Math.abs(p.z)) >= 1500), `seed ${seed}: no terminal far out`);
      for (const [i, b] of line.deck.entries()) {
        assert.ok(Math.min(off(b.x), off(b.z)) <= 9, `seed ${seed}: the deck leaves the avenues at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`);
        for (const c of [...clearings, { x: 0, z: 0, r: 150 }]) assert.ok(flat(b, c) >= c.r, `seed ${seed}: the deck in a clearing`);
        if (!i) continue;
        const a = line.deck[i - 1];
        for (let k = 0; k <= 8; k++) {
          const f = k / 8, x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, over = a.y + (b.y - a.y) * f - t.heightAt(x, z);
          assert.ok(over >= DECK.height - 1, `seed ${seed}: the deck ${over.toFixed(1)} over the ground`);
        }
      }
    }
    for (const p of rails.pieces) {
      assert.equal(p.hood, 'rail');
      assert.ok(p.spheres.length > 0);
      if (p.kind === 'pier') assert.ok(Math.min(off(p.x), off(p.z)) <= 9, `seed ${seed}: a pier off the avenue`);
    }
    // The deck's drawn top is where its nodes say.
    const [bar] = rails.pieces, [node] = rails.lines[0].deck;
    assert.ok(Math.abs(bar.a[1] + NECK * bar.r * Math.cos(Math.PI / 8) - node.y) < 1e-6);
  }
});

test("a city surface's props are its buildings", () => {
  const t = terrain(), props = createProps(t, 7, []), city = createCity(t, 7, []);
  for (const [i, j] of [[0, 0], [2, -3], [-5, 4]]) {
    assert.deepEqual(props.chunk(i, j), city.chunk(i, j));
    assert.deepEqual(props.big(i, j), city.chunk(i, j));
  }
});

test('a parked ship lies just over its landing pad', () => {
  let ships = 0;
  for (const seed of SEEDS.slice(0, 8)) {
    const all = built(seed).buildings;
    for (const s of all.filter((p) => p.kind === 'parked ship')) {
      const pad = all.find((p) => p.kind === 'landing pad' && p.x === s.x && p.z === s.z);
      const clear = s.y - (pad.y + pad.height);
      assert.ok(clear > 0 && clear < 3, `seed ${seed}: ${clear.toFixed(1)} over its pad`);
      ships++;
    }
  }
  assert.ok(ships > 8, `${ships} ships`);
});

test('the city has its own shapes, a handful of each: blades under raked roofs, decks on two legs and on four', () => {
  const kinds = new Map();
  for (const seed of SEEDS) for (const p of built(seed).buildings) kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1 / SEEDS.length);
  for (const kind of ['blade', 'gate deck', 'stilt deck']) assert.ok(kinds.get(kind) >= 2 && kinds.get(kind) <= 60, `${kind}: ${kinds.get(kind)} a city`);
});

test('a carried deck or tower rests on what carries it, and the way under a deck is open to fly', () => {
  const reaches = (a, b) => a.spheres.some((s) => b.spheres.some((o) => Math.hypot(...s.pos.map((v, i) => v - o.pos[i])) < s.radius + o.radius));
  let gates = 0, stilts = 0;
  for (const seed of SEEDS.slice(0, 8)) {
    const list = offRail(seed);
    for (const deck of list.filter((p) => p.kind === 'gate deck' || p.kind === 'stilt deck')) {
      const block = blockOf(deck.x, deck.z).join(), here = list.filter((p) => blockOf(p.x, p.z).join() === block);
      const legs = here.filter((p) => p.kind === (deck.kind === 'gate deck' ? 'gate leg' : 'stilt'));
      assert.equal(legs.length, deck.kind === 'gate deck' ? 2 : 4, `seed ${seed}: ${legs.length} legs`);
      for (const leg of legs) assert.ok(reaches(leg, deck), `seed ${seed}: a leg short of its deck`);
      for (const t of here.filter((p) => p.kind === 'stilt tower')) assert.ok(reaches(t, deck));
      assert.ok(!here.some((p) => p.kind === 'low block'), `seed ${seed}: something under a deck`);
      // Under the middle of the deck there is room to fly through.
      const mid = [deck.x, deck.y - 18, deck.z];
      for (const p of here) for (const s of p.spheres) assert.ok(Math.hypot(...s.pos.map((v, i) => v - mid[i])) >= s.radius + 8, `seed ${seed}: the way under a ${deck.kind} is shut by a ${p.kind}`);
      if (deck.kind === 'gate deck') gates++; else stilts++;
    }
  }
  assert.ok(gates > 0 && stilts > 0, `${gates} gates, ${stilts} on stilts`);
});

test('most built blocks have low buildings between, and downtown stands higher in its middle than at its edge', () => {
  for (const seed of [7, 8]) {
    const { buildings } = built(seed), { downtown } = planCity(seed);
    const blocks = (list) => new Set(list.map((p) => blockOf(p.x, p.z).join()));
    const lows = buildings.filter((p) => p.kind === 'low block' || (p.kind === 'tank' && p.hood === 'industrial'));
    assert.ok(blocks(lows).size >= 0.4 * blocks(offRail(seed)).size, `seed ${seed}: ${blocks(lows).size} of ${blocks(offRail(seed)).size}`);
    const tall = (lo, hi) => {
      const list = buildings.filter((p) => p.hood === 'downtown' && ['tower', 'spire', 'stepped', 'wedge'].includes(p.shape) && flat(p, downtown) >= lo && flat(p, downtown) < hi);
      return list.reduce((s, p) => s + p.height, 0) / list.length;
    };
    assert.ok(tall(0, 350) > 1.3 * tall(500, 900), `seed ${seed}: ${tall(0, 350).toFixed(0)} in the middle, ${tall(500, 900).toFixed(0)} outward`);
  }
});

test("a blade's solid is under its roof: no invisible wall over the slope", () => {
  const blades = SEEDS.slice(0, 6).flatMap((seed) => built(seed).buildings.filter((p) => p.shape === 'wedge'));
  assert.ok(blades.length > 40);
  for (const p of blades) {
    const half = p.size - p.depth / 2, cos = Math.cos(p.yaw), sin = Math.sin(p.yaw);
    for (const { pos: [x, y, z], radius } of p.spheres) {
      for (let k = 0; k <= 24; k++) { // over the sphere's top, along the roof
        const a = (k / 24) * Math.PI, u = (x - p.x) * cos + (z - p.z) * sin + Math.cos(a) * radius;
        const roof = roofAt(p, Math.max(-half, Math.min(half, u)));
        assert.ok(y + Math.sin(a) * radius - p.y <= roof + 0.5, `a blade ${p.height.toFixed(0)} tall: solid ${(y + Math.sin(a) * radius - p.y - roof).toFixed(1)} over its roof`);
      }
    }
  }
});
