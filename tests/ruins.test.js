// Ruins: the overlay that stands broken walls, columns and a toppled tower on a surface, as solid cover on small pads
// of their own (see gen/ruins.js), kept clear of the sites, the start and the landmark.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { SURFACE, createTerrain, planSurface } from '../src/gen/terrain.js';
import { RUINS, START_CLEAR } from '../src/gen/overlays.js';
import { RUIN_KINDS, LANDMARK_GAP, planRuins } from '../src/gen/ruins.js';
import { planSites } from '../src/gen/sites.js';
import { SITE_GAP, planLandmark } from '../src/gen/landmarks.js';
import { createProps, fieldChunks } from '../src/gen/props.js';
import { createSim } from '../src/sim/world.js';
import { avoidance } from '../src/sim/ai.js';
import { DT, controls, inRun, run } from './simkit.js';
import { counted, perSample } from './workkit.js';

const BIOMES = ['rocky', 'ice', 'desert', 'ocean'];
/** The first `count` seeds from `from` whose `biome` surface has ruins. */
function ruinSeeds(biome, count, from = 1) {
  const out = [];
  for (let seed = from; out.length < count; seed++) if (planSurface(seed, biome).overlay?.kind === 'ruins') out.push(seed);
  return out;
}
const v3 = (a) => new Vector3(...a);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const spheres = (ruins) => ruins.pieces.flatMap((p) => p.spheres);
/** The ruins' piece whose spheres stand tallest, and its middle sphere. */
function tallest(sim) {
  const piece = sim.ruins.pieces.reduce((a, b) => (b.height > a.height ? b : a));
  return { piece, mid: piece.spheres[Math.floor(piece.spheres.length / 2)] };
}

test('only the rocky, ice, desert and ocean surfaces have ruins, picked by the seed, the same every time', () => {
  for (const biome of ['lava', 'city']) for (let seed = 1; seed <= 100; seed++) assert.notEqual(planSurface(seed, biome).overlay?.kind, 'ruins', biome);
  for (const biome of BIOMES) for (const seed of ruinSeeds(biome, 3)) {
    const a = createSim({ seed, surface: { biome } }), b = createSim({ seed, surface: { biome } });
    assert.ok(a.ruins, `${biome} seed ${seed}: no ruins`);
    assert.deepEqual(a.ruins, b.ruins, `${biome} seed ${seed}`);
  }
  assert.equal(createSim({ seed: ruinSeeds('rocky', 1)[0] }).ruins, null, 'ruins in space');
  assert.equal(createSim({ seed: ruinSeeds('rocky', 1)[0], surface: { biome: 'rocky' }, bare: {} }).ruins, null, 'ruins on a bare surface');
});

test('a cluster holds 15 to 30 pieces of the ruin kinds, every one inside the cluster and the arena, over many seeds', () => {
  let found = 0, tried = 0;
  for (const biome of BIOMES) for (const seed of ruinSeeds(biome, 15)) for (const sector of [null, 6]) {
    const sim = sector ? inRun(biome, sector, seed) : createSim({ seed, surface: { biome } });
    const where = `${biome} seed ${seed}${sector ? ' in a run' : ''}`;
    tried++;
    if (!sim.ruins) continue;
    found++;
    const { pieces, pads } = sim.ruins;
    assert.ok(pieces.length >= RUINS.pieces[0] && pieces.length <= RUINS.pieces[1], `${where}: ${pieces.length} pieces`);
    assert.ok(pieces.every((p) => RUIN_KINDS.includes(p.kind) && p.spheres.length > 0), `${where}: a piece of no ruin kind`);
    assert.ok(pieces.some((p) => p.kind === 'tower stump'), `${where}: no toppled tower`);
    for (const pad of pads) {
      assert.ok(flat(pad, sim.ruins) + pad.radius + pad.rim <= sim.ruins.radius + 1e-9, `${where}: a pad out of the cluster`);
      assert.ok(Math.max(Math.abs(pad.x), Math.abs(pad.z)) + pad.radius + pad.rim <= SURFACE.half - 100, `${where}: a pad past the arena`);
    }
  }
  assert.ok(found >= tried * 0.95, `ruins on only ${found} of ${tried} surfaces`);
});

test('the ruins keep clear of the sites, the start and the landmark, over many seeds', () => {
  for (const biome of BIOMES) for (const seed of ruinSeeds(biome, 12)) {
    const sim = inRun(biome, 6, seed), where = `${biome} seed ${seed}`;
    if (!sim.ruins) continue;
    for (const pad of sim.ruins.pads) {
      const out = pad.radius + pad.rim;
      assert.ok(Math.hypot(pad.x, pad.z) - out >= START_CLEAR, `${where}: a pad within START_CLEAR of the start`);
      for (const c of sim.sites.flatMap((site) => site.clear)) assert.ok(flat(pad, c) - out >= c.r + SITE_GAP, `${where}: a pad ${(flat(pad, c) - out - c.r).toFixed(0)} past a site's clearing`);
      if (sim.landmark) assert.ok(flat(pad, sim.landmark) - out >= sim.landmark.reach + LANDMARK_GAP, `${where}: a pad in the landmark`);
      for (const other of sim.ruins.pads) if (other !== pad) assert.ok(flat(pad, other) >= out + other.radius + other.rim, `${where}: two pads overlap`);
    }
    for (const s of spheres(sim.ruins)) {
      assert.ok(Math.hypot(s.pos[0], s.pos[2]) - s.radius >= START_CLEAR, `${where}: a piece near the start`);
      for (const c of sim.sites.flatMap((site) => site.clear)) assert.ok(Math.hypot(s.pos[0] - c.x, s.pos[2] - c.z) - s.radius >= c.r + SITE_GAP, `${where}: a piece in a site's clearing`);
    }
  }
});

test('the sites and the landmark stand exactly where they would without the ruins', () => {
  let checked = 0;
  for (const biome of BIOMES) for (const seed of ruinSeeds(biome, 4)) {
    const sim = inRun(biome, 6, seed), plan = planSurface(seed, biome), where = `${biome} seed ${seed}`;
    const roles = sim.sites.flatMap((s) => s.targets.map((t) => t.role));
    if (!sim.ruins) continue; // a surface with no room for them; how many may have none: the test of a cluster's pieces
    checked++;
    assert.ok(sim.sites.length > 0, where);
    // The ruins change no height of the ground the sites are planned on, and the landmark is planned before them.
    const ground = createTerrain(plan), without = createTerrain({ ...plan, overlay: null });
    for (let k = 0; k < 2000; k++) {
      const x = ((k * 97) % 4000) - 2000, z = ((k * 61) % 4000) - 2000;
      assert.equal(ground.heightAt(x, z), without.heightAt(x, z), `${where}: the sites' ground at (${x}, ${z})`);
    }
    const convoy = sim.convoy?.plan; // a convoy's shelter is levelled with the sites, and the landmark keeps off its road
    const levelled = createTerrain(plan, [...sim.sites.flatMap((s) => s.pads), ...(convoy?.pads ?? [])]);
    assert.deepEqual(sim.landmark, planLandmark(levelled, seed, { start: { x: 0, z: 0 }, sites: sim.sites, clear: convoy?.clear ?? [] }), `${where}: the landmark moved`);
    assert.equal(roles.length + (convoy?.count ?? 0), sim.objective.total, where);
  }
  assert.ok(checked >= 15, `only ${checked} of 16 surfaces have ruins`);
});

test('every piece stands level on its pad: on dry ground, or in an ocean in the shallows, at least half out of the water', () => {
  for (const biome of BIOMES) for (const seed of ruinSeeds(biome, 10)) {
    const sim = createSim({ seed, surface: { biome } }), t = sim.terrain, where = `${biome} seed ${seed}`;
    if (!sim.ruins) continue;
    for (const pad of sim.ruins.pads) assert.ok(t.pads.includes(pad), `${where}: a ruin pad not levelled`);
    for (const p of sim.ruins.pieces) {
      const pad = sim.ruins.pads.find((q) => flat(p, q) <= q.radius);
      assert.ok(pad, `${where}: a ${p.kind} off every pad`);
      for (let k = 0; k < 16; k++) for (const share of [0, 0.5, 1]) {
        const a = (k / 16) * Math.PI * 2, x = p.x + Math.cos(a) * p.size * share, z = p.z + Math.sin(a) * p.size * share;
        if (Math.hypot(x - pad.x, z - pad.z) > pad.radius) continue;
        assert.equal(t.heightAt(x, z), pad.level, `${where}: a ${p.kind}'s ground is not level`);
      }
      assert.ok(p.y < pad.level, `${where}: a ${p.kind} floats`);
      const water = (t.plan.liquid?.level ?? -Infinity) - pad.level;
      if (biome === 'ocean') {
        assert.ok(water > 0, `${where}: an ocean ruin on dry ground`);
        assert.ok(water <= (p.y + p.height - pad.level) / 2 + 1e-9, `${where}: a ${p.kind} ${p.height.toFixed(1)} tall drowned in ${water.toFixed(1)}`);
      } else assert.ok(water < 0, `${where}: a ${p.kind} in the liquid`);
    }
  }
});

test('the ruins enter the clearings: no prop, vent or mimic stands in them', () => {
  for (const biome of BIOMES) for (const seed of ruinSeeds(biome, 3)) {
    const sim = inRun(biome, 7, seed), where = `${biome} seed ${seed}`;
    if (!sim.ruins) continue;
    for (const pad of sim.ruins.pads) assert.ok(sim.clearings.some((c) => c.x === pad.x && c.z === pad.z && c.r === pad.radius + pad.rim), `${where}: a pad not cleared`);
    const props = createProps(sim.terrain, sim.seed, sim.clearings);
    const every = fieldChunks(SURFACE.half).flatMap(([i, j]) => props.chunk(i, j));
    for (const pad of sim.ruins.pads) {
      for (const p of every) assert.ok(flat(p, pad) > pad.radius + pad.rim, `${where}: a ${p.kind} in the ruins`);
      for (const s of sim.props.flatMap((q) => q.spheres)) assert.ok(Math.hypot(s.pos[0] - pad.x, s.pos[2] - pad.z) > pad.radius, `${where}: a big prop in the ruins`);
      for (const v of sim.hazards?.vents ?? []) assert.ok(flat(v, pad) > pad.radius + pad.rim, `${where}: a vent in the ruins`);
      for (const e of sim.enemies.filter((q) => q.role === 'mimic')) assert.ok(flat(e.flight.position, pad) > pad.radius + pad.rim, `${where}: a mimic in the ruins`);
    }
  }
});

test('in a run with ruins every target stands on dry, level ground, as many as the sites hold', () => {
  const n = new Vector3();
  for (const biome of BIOMES) for (const seed of ruinSeeds(biome, 3)) {
    const sim = inRun(biome, 7, seed), where = `${biome} seed ${seed}`;
    const targets = sim.enemies.filter((e) => e.alive && e.objective);
    assert.equal(targets.length, 6, where);
    for (const e of targets.filter((t) => !sim.convoy?.ships.includes(t))) { // a convoy's vehicles drive its road (see convoys.test.js)
      const p = e.flight.position;
      assert.equal(sim.terrain.liquidAt(p.x, p.z), null, `${where}: a target in the liquid`);
      assert.ok(sim.terrain.normalAt(p.x, p.z, n).y >= 0.85, `${where}: a target on a slope`);
    }
  }
});

test('every ruin sphere is solid in the obstacle grid and never breaks', () => {
  const biome = 'rocky', sim = createSim({ seed: ruinSeeds(biome, 1)[0], surface: { biome } });
  const near = [];
  for (const s of spheres(sim.ruins)) {
    near.length = 0;
    sim.obstacleGrid.query(v3(s.pos), 0.1, near);
    assert.ok(near.some((o) => o.alive && o.hp === Infinity && o.pos.distanceTo(v3(s.pos)) < 1e-9 && o.radius === s.radius), 'a ruin sphere not in the grid');
  }
});

test('a bolt stops on a ruin, with a hit, and the ruin stands', () => {
  for (const biome of BIOMES) {
    const sim = createSim({ seed: ruinSeeds(biome, 1)[0], surface: { biome } });
    sim.invincible = true;
    const { mid } = tallest(sim), c = v3(mid.pos), from = c.clone().add(new Vector3(-(mid.radius + 30), 0, 0));
    sim.projectiles.spawn({ pos: from, vel: new Vector3(400, 0, 0), damage: 1000, owner: 'player', life: 1, radius: 0.6 });
    const events = run(sim, 0.3, () => controls(sim));
    const hit = events.find((e) => e.type === 'hit' && e.targetId === null);
    assert.ok(hit, `${biome}: no hit`);
    // On the ruin aimed at, or on another of the cluster's standing in front of it.
    const gap = Math.min(...spheres(sim.ruins).map((s) => hit.pos.distanceTo(v3(s.pos)) - s.radius));
    assert.ok(gap <= 2, `${biome}: the hit is ${gap.toFixed(1)} off every ruin`);
    sim.projectiles.forEachActive((b) => assert.ok(b.pos.x < c.x, `${biome}: a bolt went through the ruin`));
    const near = [];
    sim.obstacleGrid.query(c, 0.1, near);
    assert.ok(near.some((o) => o.alive && o.hp === Infinity), `${biome}: the ruin broke`);
  }
});

test('a ship that flies into a ruin is pushed out and hurt', () => {
  for (const biome of BIOMES) {
    const sim = createSim({ seed: ruinSeeds(biome, 1)[0], surface: { biome } });
    const { piece, mid } = tallest(sim), c = v3(mid.pos), f = sim.player.flight;
    f.position.copy(c).add(new Vector3(-(mid.radius + 8), 0, 0));
    f.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);
    f.velocity.set(90, 0, 0);
    run(sim, 0.5, () => controls(sim));
    const d = sim.player.dmg;
    assert.ok(d.hull < d.hullMax || d.shield < d.shieldMax, `${biome}: the crash did nothing`);
    for (const s of piece.spheres) assert.ok(f.position.distanceTo(v3(s.pos)) >= s.radius - 0.01, `${biome}: the ship is inside the ruin`);
  }
});

test('the avoidance the enemies and the wingmen steer by turns a ship flying at a ruin away from it', () => {
  // Every flier on your side or against you sums its pushes away from the obstacle grid with ai.js avoidance (wing.js
  // too), so a ruin there is flown round as a prop is; with the ruins out of the grid, nothing pushes.
  for (const biome of BIOMES) {
    const sim = createSim({ seed: ruinSeeds(biome, 1)[0], surface: { biome } });
    const stump = sim.ruins.pieces.find((p) => p.kind === 'tower stump'), mid = stump.spheres[Math.floor(stump.spheres.length / 2)], c = v3(mid.pos);
    const dart = sim.spawnEnemy('dart', c.clone().add(new Vector3(-(mid.radius + 25), 0.5, 0)));
    dart.flight.velocity.set(80, 0, 0);
    const push = avoidance(dart, sim, new Vector3());
    assert.ok(push.length() > 0.1, `${biome}: no push away from the ruin`);
    assert.ok(push.y > 0, `${biome}: not pushed up off the ruin it would pass just over the middle of`);
    sim.obstacleGrid.clear();
    assert.equal(avoidance(dart, sim, new Vector3()).length(), 0, `${biome}: a push with nothing in the grid`);
  }
});

test('low flight and the ground a ship meets over the ruins are the levelled pad the view draws', () => {
  const seed = ruinSeeds('rocky', 1)[0], sim = createSim({ seed, surface: { biome: 'rocky' } });
  sim.invincible = true;
  const bare = createTerrain(sim.terrain.plan); // the ground as it was before the pads levelled it
  // A spot on a pad, clear of every piece, where the pad moved the ground most.
  let spot = null, pad = null, moved = 0;
  for (const q of sim.ruins.pads) for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2, x = q.x + Math.cos(a) * q.radius * 0.8, z = q.z + Math.sin(a) * q.radius * 0.8;
    const clear = sim.ruins.pieces.every((p) => p.spheres.every((s) => Math.hypot(s.pos[0] - x, s.pos[2] - z) > s.radius + 6));
    if (clear && Math.abs(bare.heightAt(x, z) - q.level) > moved) { moved = Math.abs(bare.heightAt(x, z) - q.level); spot = { x, z }; pad = q; }
  }
  assert.ok(spot && moved > 0.5, `no clear spot on a pad the pad moved (${moved.toFixed(2)})`);
  assert.equal(sim.terrain.surfaceAt(spot.x, spot.z), pad.level);
  const f = sim.player.flight;
  f.position.set(spot.x, pad.level + 1, spot.z);
  f.velocity.set(0, -5, 0);
  sim.step(DT, controls(sim));
  assert.ok(f.position.y >= pad.level + sim.player.radius * 0.8 - 0.2 && f.position.y < pad.level + sim.player.radius + 2, `lifted to ${(f.position.y - pad.level).toFixed(1)} over the pad`);
  const events = run(sim, 0.5, () => {
    f.position.set(spot.x, pad.level + 25, spot.z);
    f.velocity.set(0, 0, 0.9 * sim.playerParams.maxSpeed);
    f.quaternion.identity().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI));
    f.throttle = 1;
    return controls(sim);
  });
  assert.ok(events.some((e) => e.type === 'lowFlight' && e.on), 'not low over the pad');
});

test('planning the ruins is cheap: a few thousand height samples', () => {
  let most = 0, sum = 0, n = 0;
  for (const biome of BIOMES) for (const seed of ruinSeeds(biome, 10)) {
    const plan = planSurface(seed, biome), raw = createTerrain(plan);
    const sites = planSites(raw, seed, { roles: ['generator', 'flak', 'hive', 'generator', 'flak', 'battery'], sector: 6, start: { x: 0, z: 0 } });
    const t = createTerrain(plan, sites.flatMap((s) => s.pads)), landmark = planLandmark(t, seed, { start: { x: 0, z: 0 }, sites });
    let samples = 0;
    const counted = { ...t, heightAt: (x, z) => { samples++; return t.heightAt(x, z); }, liquidAt: (x, z) => { samples++; return t.liquidAt(x, z); }, surfaceAt: (x, z) => { samples++; return t.surfaceAt(x, z); } };
    planRuins(counted, plan.overlay, { start: { x: 0, z: 0 }, sites, landmark });
    most = Math.max(most, samples); sum += samples; n++;
  }
  assert.ok(sum / n < 8000 && most < 30000, `${(sum / n).toFixed(0)} samples on average, ${most} at most`);
});

test("the ruins cost a height sample little: under half a pad test more than the ground without them (see workkit.js)", () => {
  let checked = 0;
  for (const biome of BIOMES) for (const seed of ruinSeeds(biome, 3)) {
    const sim = inRun(biome, 6, seed), { plan, pads } = sim.terrain, tally = { n: 0 };
    if (!sim.ruins) continue;
    checked++;
    const sites = sim.sites.flatMap((s) => s.pads), count = () => tally.n;
    const without = perSample(createTerrain({ ...plan, overlay: null }, counted(sites, 'x', tally)).heightAt, count);
    const extra = perSample(createTerrain(plan, counted(pads, 'x', tally)).heightAt, count) - without;
    assert.ok(pads.length > sites.length, `${biome} seed ${seed}: no ruin pads`);
    assert.ok(extra < 0.5, `${biome} seed ${seed}: ${extra.toFixed(2)} more pad tests a sample`);
  }
  assert.ok(checked >= 11, `only ${checked} of 12 surfaces have ruins`);
});
