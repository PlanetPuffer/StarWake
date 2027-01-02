// The landmark: one tall, unbreakable place on every surface (see gen/landmarks.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, SURFACE, createTerrain, planSurface } from '../src/gen/terrain.js';
import { planSites } from '../src/gen/sites.js';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { AVENUE, CITY_BLOCK } from '../src/gen/city.js';
import { LANDMARKS, planLandmark } from '../src/gen/landmarks.js';
import { SPOT_CLEAR, createSim } from '../src/sim/world.js';
import { controls, run } from './simkit.js';

const ROLES = ['generator', 'generator', 'flak', 'hive', 'generator', 'flak'];
const START = { x: 0, z: 0 };
/** A surface as a run's sim makes it: its sites, then the ground with their pads levelled (no sites out of a run). */
function surface(biome, seed, run = true) {
  const plan = planSurface(seed, biome);
  const sites = run ? planSites(createTerrain(plan), seed, { roles: ROLES, sector: 6, start: START }) : [];
  return { terrain: createTerrain(plan, sites.flatMap((s) => s.pads)), sites };
}
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 50]; // 50: a rocky wreck whose stern once ended off the ground
/** Every biome's every kind, and `kind`'s landmark on a surface of `biome`, whichever one its seed draws. */
const PLACES = BIOMES.flatMap((biome) => LANDMARKS[biome].map((kind) => [biome, kind]));
const planOf = (kind, terrain, seed, sites) => planLandmark(terrain, seed, { start: START, sites, kinds: [kind] });
/** How tall each kind may stand over the ground (or water) at its centre: a dead walker lies down, a warship lies on the bottom, an arcology stands over every building, a dish lies on its hill, a freighter is frozen in to its deck, a bowl is wide and low. */
const TALL = { arcology: [360, 420], walker: [40, 90], warship: [90, 130], dish: [100, 230], icebound: [90, 160], bowl: [130, 170] }, TALLEST = [150, 300];
const flat = (a, x, z) => Math.hypot(a[0] - x, a[2] - z);

test('the landmark is the same for the same surface', () => {
  for (const [biome, kind] of PLACES) {
    const { terrain, sites } = surface(biome, 3);
    assert.deepEqual(planOf(kind, terrain, 3, sites), planOf(kind, terrain, 3, sites));
    assert.deepEqual(planLandmark(terrain, 3, { start: START, sites }), planLandmark(terrain, 3, { start: START, sites }));
  }
});

test("each biome's kinds each stand on it, tall, far from the start and inside the arena", () => {
  for (const [biome, kind] of PLACES) for (const seed of SEEDS) for (const run of [true, false]) {
    const { terrain, sites } = surface(biome, seed, run);
    const l = planOf(kind, terrain, seed, sites), where = `${biome} ${kind} seed ${seed}${run ? '' : ' (no run)'}`;
    assert.equal(l?.kind, kind, where);
    const d = Math.hypot(l.x - START.x, l.z - START.z);
    assert.ok(d >= 800 && d <= 1500, `${where}: ${d.toFixed(0)} from the start`);
    const top = Math.max(...l.spheres.map((s) => s.pos[1] + s.radius)) - terrain.surfaceAt(l.x, l.z);
    const [low, high] = TALL[kind] ?? TALLEST;
    assert.ok(top >= low && top <= high, `${where}: ${top.toFixed(0)} tall`);
    assert.ok(Math.abs(l.height - top) < 1e-9, `${where}: its height is not its spheres' top`);
    for (const s of l.spheres) {
      assert.ok(Math.max(Math.abs(s.pos[0]), Math.abs(s.pos[2])) + s.radius <= SURFACE.half - 100, `${where}: past the arena`);
      assert.ok(flat(s.pos, l.x, l.z) + s.radius <= l.reach + 1e-9, `${where}: a sphere past its reach`);
    }
  }
});

test('a landmark from before there were more of its biome stands where it did', () => {
  for (const [biome, kind, seed, x, z] of [
    ['city', 'arcology', 4, 240, -1200], ['alien', 'swallowed', 4, -881, -1144], // where their redrawing put them
    ['lava', 'rig', 4, 805, -231], // where the lava country put it, when every lava landing became one (gen/places/lava.js)
    ['rocky', 'wreck', 4, -784, -190], ['ice', 'ribcage', 4, 1185, -257], ['desert', 'obelisks', 4, 770, -352], ['desert', 'ring', 4, -1088, 40], ['desert', 'walker', 4, -1168, -182], ['ocean', 'platform', 4, -1088, 40], ['ocean', 'warship', 4, 460, 1265],
    ['ocean', 'needles', 4, 451, 761], ['ocean', 'needles', 48, -793, 313], // 48: its beacon ends just under the tallest a landmark may stand
  ]) {
    const { terrain, sites } = surface(biome, seed), l = planOf(kind, terrain, seed, sites);
    assert.deepEqual([Math.round(l.x), Math.round(l.z)], [x, z], `${biome} ${kind} seed ${seed}`);
  }
});

test("a surface draws one of its biome's kinds, each as often as the others, and always the same", () => {
  for (const biome of BIOMES.filter((b) => LANDMARKS[b].length > 1)) {
    const terrain = createTerrain(planSurface(1, biome)), drawn = new Map(LANDMARKS[biome].map((k) => [k, 0]));
    for (let seed = 1; seed <= 90; seed++) {
      const { kind } = planLandmark(terrain, seed, { start: START, sites: [] });
      drawn.set(kind, drawn.get(kind) + 1);
    }
    for (const [kind, n] of drawn) assert.ok(n >= 90 / drawn.size / 2 && n <= (90 / drawn.size) * 1.6, `${biome}: ${kind} ${n} times in 90`);
  }
});

test("a city's arcology is the tallest thing in it", () => {
  for (const seed of SEEDS) {
    const sim = surfaceRun('city', 9, seed), l = planOf('arcology', sim.terrain, seed, sim.sites);
    const top = sim.terrain.surfaceAt(l.x, l.z) + l.height;
    const highest = Math.max(...sim.props.flatMap((p) => p.spheres.map((s) => s.pos[1] + s.radius)));
    assert.ok(top > highest + 15, `city seed ${seed}: ${top.toFixed(0)} against a building's ${highest.toFixed(0)}`);
  }
});

test("a city's bowl stands on a crossing and its towers inside one block, square to the streets, in a city of domes and rails too", () => {
  for (const kind of ['arcology', 'bowl', 'split']) for (const [seed, run] of SEEDS.flatMap((s) => [[s, true], [s, false]])) {
    const { terrain, sites } = surface('city', seed, run), l = planOf(kind, terrain, seed, sites), where = `${kind} seed ${seed}`;
    const half = CITY_BLOCK / 2, off = (v) => Math.abs(((v % CITY_BLOCK) + CITY_BLOCK) % CITY_BLOCK - (kind === 'bowl' ? 0 : half));
    for (const v of [l.x, l.z]) assert.ok(Math.min(off(v), CITY_BLOCK - off(v)) < 1e-6, `${where}: off the streets at ${v}`);
    if (kind !== 'bowl') assert.ok(l.reach <= half - AVENUE / 2, `${where}: ${l.reach.toFixed(1)} reaches over an avenue`);
    else assert.ok(l.reach < CITY_BLOCK - AVENUE / 2, `${where}: ${l.reach.toFixed(1)} reaches the next avenue`);
  }
  // Among a run city's domes, rails and convoy each kind still finds its place, so the draw stays even.
  for (const seed of Array.from({ length: 24 }, (_, i) => i + 1)) {
    const { landmark } = surfaceRun('city', 5 + (seed % 8), seed), [first] = LANDMARKS.city.slice(createRng(seed).fork('landmark kind').int(0, 2));
    assert.equal(landmark?.kind, first, `city seed ${seed}`);
  }
});

test('a kind that fits nowhere gives way to the next one that does', () => {
  const terrain = createTerrain(planSurface(1, 'rocky')); // no water on it, so no warship
  assert.equal(planOf('warship', terrain, 1, []), null);
  const l = planLandmark(terrain, 1, { start: START, sites: [], kinds: ['warship', 'ring'] });
  assert.equal(l.kind, 'ring');
  assert.deepEqual(l, planOf('ring', terrain, 1, []));
});

test('the landmark keeps clear of every site and of the start', () => {
  for (const [biome, kind] of PLACES) for (const seed of SEEDS) {
    const { terrain, sites } = surface(biome, seed);
    assert.ok(sites.length > 0, `${biome} ${kind} seed ${seed}: no sites`);
    const l = planOf(kind, terrain, seed, sites);
    for (const s of l.spheres) {
      for (const c of sites.flatMap((site) => site.clear)) { // a site's pads with their rims, its dome, its links and lines
        const gap = flat(s.pos, c.x, c.z) - s.radius - c.r;
        assert.ok(gap >= 55, `${biome} ${kind} seed ${seed}: ${gap.toFixed(0)} from a site`);
      }
      assert.ok(flat(s.pos, START.x, START.z) - s.radius >= 500, `${biome} ${kind} seed ${seed}: in the start's clearing`);
    }
  }
});

test('nothing floats: every leg reaches under the floor, under any liquid', () => {
  for (const [biome, kind] of PLACES) for (const seed of SEEDS) {
    const { terrain, sites } = surface(biome, seed);
    const l = planOf(kind, terrain, seed, sites);
    assert.ok(l.legs.length > 0, `${biome} ${kind} seed ${seed}: no legs`);
    for (const leg of l.legs) {
      const floor = terrain.heightAt(leg.x, leg.z);
      const into = l.spheres.some((s) => flat(s.pos, leg.x, leg.z) < s.radius && s.pos[1] - s.radius < floor - 1);
      assert.ok(into, `${biome} ${kind} seed ${seed}: a leg at ${Math.round(leg.x)}, ${Math.round(leg.z)} stands on nothing`);
    }
  }
});

test("a rig, a platform, a warship, the needles and a dam stand in the liquid, every other kind on dry ground", () => {
  const WET = ['rig', 'platform', 'warship', 'needles', 'dam'];
  for (const [biome, kind] of PLACES) for (const seed of SEEDS) {
    const { terrain, sites } = surface(biome, seed);
    const l = planOf(kind, terrain, seed, sites);
    const wet = terrain.liquidAt(l.x, l.z) !== null;
    assert.equal(wet, WET.includes(kind), `${biome} seed ${seed}: ${l.kind} ${wet ? 'in' : 'out of'} the liquid`);
  }
});

test('a crashed wreck is a hulk for the hulk renderer; no other kind has one', () => {
  for (const [biome, kind] of PLACES) {
    const { terrain, sites } = surface(biome, 2);
    const l = planOf(kind, terrain, 2, sites);
    if (l.kind !== 'wreck') { assert.equal(l.wreck, null); continue; }
    assert.ok(Number.isInteger(l.wreck.seed) && l.wreck.pieces.length >= 1);
    for (const p of l.wreck.pieces) assert.ok(p.centers.length >= 2 && p.radius > 0 && Math.abs(Math.hypot(...p.axis) - 1) < 1e-9);
  }
});

test("a wreck's broken-off stern lies beside its bow, never through it", () => {
  let sterns = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const { terrain, sites } = surface('rocky', seed, false);
    const l = planOf('wreck', terrain, seed, sites);
    if (l.wreck.pieces.length < 2) continue;
    sterns++;
    const [bow, stern] = l.wreck.pieces;
    for (const a of bow.centers) for (const b of stern.centers) {
      const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      assert.ok(d >= bow.radius + stern.radius, `seed ${seed}: the stern cuts ${(bow.radius + stern.radius - d).toFixed(1)} into the bow`);
    }
  }
  assert.ok(sterns >= 30, `only ${sterns} sterns`);
});

test('a surface with no room for its landmark has none, as one with no room for a site has fewer', () => {
  const { terrain } = surface('desert', 3, false);
  const everywhere = []; // a site every 150 units: nowhere is clear of them all
  for (let x = -2000; x <= 2000; x += 150) for (let z = -2000; z <= 2000; z += 150) everywhere.push({ x, z, clear: [{ x, z, r: 20 }] });
  assert.equal(planLandmark(terrain, 3, { start: START, sites: everywhere }), null);
});

// ---------- in the sim ----------

const v3 = (a) => new Vector3(...a);
const surfaceSim = (biome, seed = 7) => createSim({ seed, surface: { biome } });
/** Every place, as the sim of the first surface from seed 7 up that draws it. */
const simsOf = () => PLACES.map(([biome, kind]) => {
  const bare = createTerrain(planSurface(7, biome));
  for (let seed = 7; seed < 60; seed++) if (planLandmark(bare, seed, { start: START, sites: [] }).kind === kind) return [`${biome} ${kind}`, surfaceSim(biome, seed)];
  throw new Error(`no ${biome} surface draws a ${kind}`);
});
const surfaceRun = (biome, n, seed = 1) => createSim({ seed, surface: { biome }, sector: { number: n, boss: 'carrier', hull: null, score: 0, slot: 0 } });
/** The landmark's highest sphere. */
const crown = (l) => l.spheres.reduce((a, b) => (b.pos[1] + b.radius > a.pos[1] + a.radius ? b : a));

test('a surface sim has its landmark, in a run or not; space has none', () => {
  for (const biome of BIOMES) {
    for (const sim of [surfaceSim(biome), surfaceRun(biome, 6)]) {
      assert.ok(sim.landmark, `${biome}: no landmark`);
      assert.deepEqual(sim.landmark, planLandmark(sim.terrain, sim.seed, { start: { x: 0, z: 0 }, sites: sim.sites, clear: (sim.countryWorks ?? []).map((w) => w.clear) })); // (the lava country's foundry and what lies about it: it keeps clear of them)
    }
  }
  assert.equal(createSim({ seed: 7 }).landmark, null);
});

test('a bolt stops on the landmark, with a hit, and the landmark stands', () => {
  for (const [biome, sim] of simsOf()) {
    sim.invincible = true;
    const top = crown(sim.landmark), c = v3(top.pos), from = c.clone().add(new Vector3(0, top.radius + 30, 0));
    sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -400, 0), damage: 1000, owner: 'player', life: 1, radius: 0.6 });
    const events = run(sim, 0.3, () => controls(sim));
    const hit = events.find((e) => e.type === 'hit' && e.targetId === null);
    assert.ok(hit, `${biome}: no hit`);
    assert.ok(hit.pos.distanceTo(c) <= top.radius + 2, `${biome}: the hit is ${hit.pos.distanceTo(c).toFixed(1)} from the sphere's centre`);
    sim.projectiles.forEachActive((b) => assert.ok(b.pos.y > c.y, `${biome}: a bolt went through the landmark`));
    const grid = [];
    sim.obstacleGrid.query(c, 1, grid);
    assert.ok(grid.some((o) => o.alive && o.hp === Infinity && o.pos.distanceTo(c) < 1e-9), `${biome}: the landmark's sphere is gone`);
  }
});

test('a ship that flies into the landmark is pushed out and hurt', () => {
  for (const [biome, sim] of simsOf()) {
    const l = sim.landmark, top = crown(l), c = v3(top.pos), f = sim.player.flight;
    const out = new Vector3(c.x - l.x, 0, c.z - l.z);
    if (out.lengthSq() < 1) out.set(1, 0, 0);
    out.normalize();
    f.position.copy(c).addScaledVector(out, top.radius + 8);
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), out.clone().negate());
    f.velocity.copy(out).multiplyScalar(-90);
    run(sim, 0.5, () => controls(sim));
    const d = sim.player.dmg;
    assert.ok(d.hull < d.hullMax || d.shield < d.shieldMax, `${biome}: the crash did nothing`);
    for (const s of l.spheres) assert.ok(f.position.distanceTo(v3(s.pos)) >= s.radius - 0.01, `${biome}: the ship is inside the landmark`);
  }
});

test('no big prop stands in the landmark', () => {
  for (const biome of BIOMES) for (const sim of [surfaceSim(biome), surfaceRun(biome, 6)]) {
    const l = sim.landmark;
    for (const s of sim.props.flatMap((p) => p.spheres)) {
      assert.ok(Math.hypot(s.pos[0] - l.x, s.pos[2] - l.z) - s.radius >= l.reach, `${biome}: a prop in the landmark`);
    }
  }
});

test("no mimic lies in the landmark: the ground spots keep out of every clearing", () => {
  // Surfaces where a mimic once lay inside the landmark.
  for (const [biome, seed, n] of [['rocky', 9, 7], ['desert', 4, 7], ['desert', 5, 4], ['lava', 4, 7]]) {
    const sim = createSim({ seed, environment: 'belt', surface: { biome }, sector: { number: n, boss: 'carrier', hull: null, score: 0, slot: 0 } });
    const l = sim.landmark, mimics = sim.enemies.filter((e) => e.role === 'mimic');
    assert.ok(mimics.length > 0, `${biome} seed ${seed}: no mimics`);
    for (const m of mimics) {
      const d = Math.hypot(m.flight.position.x - l.x, m.flight.position.z - l.z);
      assert.ok(d >= l.reach + SPOT_CLEAR, `${biome} seed ${seed}: a mimic ${d.toFixed(0)} from the landmark's centre, inside its ${l.reach.toFixed(0)} and SPOT_CLEAR`);
    }
  }
});

test('a piece lying on the ground rests on it all along: never more than its own radius of air under it', () => {
  // Surfaces where a wreck's stern once bridged a canyon (rocky) or a fallen piece a trough (desert).
  const cases = [...[9, 74, 93, 201, 225].map((s) => ['rocky', s]), ...SEEDS.map((s) => ['desert', s])];
  for (const [biome, seed] of cases) {
    const { terrain } = surface(biome, seed, false);
    const l = planOf(LANDMARKS[biome][0], terrain, seed, []);
    const near = (p, r) => Math.abs(p[1] - terrain.heightAt(p[0], p[2])) <= r + 6 + 3;
    // Lying: a wreck's pieces after its bow, and every bar with both ends at the ground.
    const lying = [
      ...(l.wreck ? l.wreck.pieces.slice(1).map((p) => ({ a: p.centers[0], b: p.centers[p.centers.length - 1], r: p.radius })) : []),
      ...l.bars.filter((b) => near(b.a, b.r0) && near(b.b, b.r1)).map((b) => ({ a: b.a, b: b.b, r: Math.max(b.r0, b.r1) })),
    ];
    for (const { a, b, r } of lying) for (let k = 0; k <= 16; k++) {
      const p = a.map((v, i) => v + ((b[i] - v) * k) / 16), air = p[1] - r - terrain.heightAt(p[0], p[2]);
      assert.ok(air <= r, `${biome} seed ${seed}: ${air.toFixed(0)} of air under a lying piece of radius ${r.toFixed(0)}, ${Math.round((k / 16) * 100)}% along`);
    }
  }
});

test('a platform stands within its stilts: no flare boom reaching out over the sea', () => {
  for (const seed of SEEDS) {
    const { terrain, sites } = surface('ocean', seed);
    const l = planOf('platform', terrain, seed, sites);
    const stilts = Math.max(...l.legs.map((g) => Math.hypot(g.x - l.x, g.z - l.z)));
    for (const s of l.spheres) assert.ok(flat(s.pos, l.x, l.z) <= stilts + 8 + 1e-9, `seed ${seed}: a piece reaches past the stilts`);
    assert.equal(l.orbs.length, 1, `seed ${seed}: an orb besides the dome`);
  }
});

test("a platform has one helipad on its deck, clear of the tower, and it is not solid", () => {
  for (const seed of SEEDS) {
    const { terrain, sites } = surface('ocean', seed);
    const l = planOf('platform', terrain, seed, sites);
    assert.equal(l.pads.length, 1, `seed ${seed}`);
    const [pad] = l.pads, dome = l.orbs[0];
    assert.ok(pad.r >= 18 && pad.r <= 22, `seed ${seed}: pad radius ${pad.r}`);
    // The deck is a square in its own frame: stilts 0, 2 and 5 stand at its corners (-h, -h), (h, -h) and (-h, h).
    const [g0, g2, g5] = [l.legs[0], l.legs[2], l.legs[5]], half = Math.hypot(g2.x - g0.x, g2.z - g0.z) / 2;
    const along = (g) => [(g.x - g0.x) / (2 * half), (g.z - g0.z) / (2 * half)];
    const [eu, ev] = [along(g2), along(g5)], [dx, dz] = [pad.c[0] - l.x, pad.c[2] - l.z];
    const u = dx * eu[0] + dz * eu[1], v = dx * ev[0] + dz * ev[1];
    assert.ok(Math.abs(u) + pad.r <= half && Math.abs(v) + pad.r <= half, `seed ${seed}: the pad hangs off the deck`);
    assert.ok(flat(pad.c, dome.c[0], dome.c[2]) >= pad.r + 13, `seed ${seed}: the pad runs into the tower`);
    assert.ok(!l.spheres.some((s) => Math.hypot(s.pos[0] - pad.c[0], s.pos[1] - pad.c[1], s.pos[2] - pad.c[2]) < 1e-6), `seed ${seed}: the pad is solid`);
    // It rests on the bar under its centre (a 1.2-thick disc: its centre 0.6 over the bar's top), not hovering.
    const under = (b) => {
      const [dx, dz] = [b.b[0] - b.a[0], b.b[2] - b.a[2]];
      const t = Math.max(0, Math.min(1, ((pad.c[0] - b.a[0]) * dx + (pad.c[2] - b.a[2]) * dz) / (dx * dx + dz * dz)));
      return { off: Math.hypot(b.a[0] + t * dx - pad.c[0], b.a[2] + t * dz - pad.c[2]), top: b.a[1] + t * (b.b[1] - b.a[1]) + b.r0 + t * (b.r1 - b.r0) };
    };
    const bed = l.bars.map(under).filter((u) => u.off < 1).sort((p, q) => q.top - p.top)[0];
    assert.ok(bed, `seed ${seed}: no bar under the pad`);
    assert.ok(Math.abs(pad.c[1] - 0.6 - bed.top) < 0.05, `seed ${seed}: the pad's underside is ${(pad.c[1] - 0.6 - bed.top).toFixed(2)} off the bar under it`);
  }
  for (const [biome, kind] of PLACES.filter(([, k]) => k !== 'platform')) {
    const { terrain, sites } = surface(biome, 1);
    assert.deepEqual(planOf(kind, terrain, 1, sites).pads, [], kind);
  }
});
