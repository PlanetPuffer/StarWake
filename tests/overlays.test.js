// Surface overlays: one per surface, picked by the seed. Here the pick, and the two that reshape the ground itself: a
// crater field or a river canyon (the two that stand on it are overgrowth.test.js's and ruins.test.js's).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BIOMES, SURFACE, createTerrain, planSurface } from '../src/gen/terrain.js';
import { CRATER, OVERLAYS, OVERLAY_BANDS, RIVER, SHAPING, START_CLEAR, overlaid, overlayReach, riverPoint } from '../src/gen/overlays.js';
import { PAD_RADIUS, planSites } from '../src/gen/sites.js';
import { PROP_CHUNK, createProps, fieldChunks } from '../src/gen/props.js';
import { createSim } from '../src/sim/world.js';
import { createRng, hashSeed } from '../src/core/rng.js';
import { DT, controls, inRun, run } from './simkit.js';
import { counted, perSample } from './workkit.js';

/** The biomes whose ground an overlay can reshape, and a surface's plan when its overlay is one that does. */
const OVERLAID = BIOMES.filter((b) => OVERLAYS[b].some((kind) => SHAPING.includes(kind)));
const shaped = (seed, biome) => {
  const plan = planSurface(seed, biome);
  return SHAPING.includes(plan.overlay?.kind) ? plan : null;
};
/** The first `count` seeds from 1 whose `biome` surface has an overlay that reshapes its ground. */
const shapedSeeds = (biome, count) => {
  const out = [];
  for (let seed = 1; out.length < count; seed++) if (shaped(seed, biome)) out.push(seed);
  return out;
};
/** The plan as it was before overlays: no overlay, and no liquid (only dry biomes are reshaped; a river's water is the overlay's). */
const bare = (plan) => ({ ...plan, overlay: null, liquid: null });
/** The first seeds from `from` whose `biome` surface has an overlay of `kind`. */
function seedsWith(biome, kind, count, from = 1) {
  const out = [];
  for (let seed = from; out.length < count; seed++) if (planSurface(seed, biome).overlay?.kind === kind) out.push(seed);
  return out;
}
function* grid(step, reach = SURFACE.half * 1.2) {
  for (let x = -reach; x <= reach; x += step) for (let z = -reach; z <= reach; z += step) yield [x, z];
}
const ROLES = ['generator', 'flak', 'hive', 'generator', 'flak', 'battery'];

test('each biome draws one overlay by its bands, the same every time, its kinds spread evenly; the city and the lava none', () => {
  assert.deepEqual(OVERLAYS, {
    rocky: ['craters', 'overgrowth', 'river', 'ruins'], ice: ['craters', 'ruins', 'river'], desert: ['craters', 'ruins', 'river'],
    ocean: ['overgrowth', 'ruins'], city: [], lava: [], alien: ['ruins', 'craters'], forest: ['river', 'ruins'],
  });
  for (const biome of BIOMES) {
    const seen = {}, n = 600, due = (kind) => (biome === 'forest' ? { river: 3 / 4, ruins: 1 / 4 }[kind] : 1 / OVERLAYS[biome].length); // (a forest is mostly a river's valley)
    for (let seed = 1; seed <= n; seed++) {
      const plan = planSurface(seed, biome);
      assert.deepEqual(plan.overlay, planSurface(seed, biome).overlay, `${biome} seed ${seed}`);
      const kind = plan.overlay?.kind ?? null;
      seen[kind] = (seen[kind] ?? 0) + 1;
    }
    if (OVERLAYS[biome].length === 0) assert.deepEqual(seen, { null: n }, biome);
    else {
      assert.deepEqual(Object.keys(seen).sort(), [...OVERLAYS[biome]].sort(), biome);
      for (const kind of OVERLAYS[biome]) assert.ok(Math.abs(seen[kind] - n * due(kind)) < n * 0.06, `${biome}: ${JSON.stringify(seen)}`);
    }
    // Each band's share is its kind's even share, whichever bands a kind holds.
    let from = 0;
    const share = {};
    for (const [kind, bound] of OVERLAY_BANDS[biome]) { share[kind] = (share[kind] ?? 0) + bound - from; from = bound; }
    for (const kind of OVERLAYS[biome]) assert.ok(Math.abs(share[kind] - due(kind)) < 1e-12, `${biome}: ${kind} has ${share[kind]}`);
  }
});

test('a seed that keeps the kind it had before the standing kinds came keeps its every parameter; the rest took a standing kind', () => {
  // The first draw of a seed's overlay stream picked crater field (under 1/2) or river (over it) before; a seed whose
  // draw now falls in its kind's kept band has exactly the overlay it had.
  const before = (u) => (u < 1 / 2 ? 'craters' : 'river');
  const parts = [];
  for (const biome of ['rocky', 'ice', 'desert']) for (let seed = 1; seed <= 300; seed++) {
    const u = createRng(seed).fork('overlay').next(), { overlay } = planSurface(seed, biome);
    if (SHAPING.includes(overlay.kind)) {
      assert.equal(overlay.kind, before(u), `${biome} seed ${seed} changed its shaping kind`);
      parts.push(biome, seed, JSON.stringify(overlay));
    } else assert.ok(['overgrowth', 'ruins'].includes(overlay.kind), `${biome} seed ${seed}`);
  }
  assert.equal(hashSeed(...parts), 4283479947); // these seeds' overlays as PR A planned them (without the lava's, which has none since its land became a country of its own)
});

test("an overlay draws from its own stream: every surface's sky, ground colours, sun and wind are as before overlays", () => {
  const parts = [];
  for (const biome of BIOMES.filter((b) => b !== 'alien' && b !== 'forest' && b !== 'lava')) for (let seed = 1; seed <= 50; seed++) {
    const { overlay, liquid, ...rest } = planSurface(seed, biome);
    parts.push(JSON.stringify(rest));
  } // (the alien world and the forest came after; a lava plan carries its country)
  assert.equal(hashSeed(...parts), 3623879777); // these plans' hash before overlays were added
});

test('the ground is the base to the bit wherever the overlay is absent, and changed inside it', () => {
  for (const biome of OVERLAID) for (const seed of shapedSeeds(biome, 16)) {
    const plan = planSurface(seed, biome), base = createTerrain(bare(plan)), over = createTerrain(plan);
    let inside = 0, changed = 0;
    for (const [x, z] of grid(53)) {
      if (overlayReach(plan.overlay, x, z) > 0) assert.equal(over.heightAt(x, z), base.heightAt(x, z), `${biome} seed ${seed} (${x}, ${z})`);
      else { inside++; if (over.heightAt(x, z) !== base.heightAt(x, z)) changed++; }
    }
    // A river's walls reach their furthest only through the highest ground, so not all of its reach is changed.
    assert.ok(inside > 50 && changed > inside * 0.5, `${biome} seed ${seed}: ${changed} of ${inside} changed`);
  }
  for (let seed = 1; seed <= 10; seed++) assert.equal(planSurface(seed, 'city').overlay, null);
  for (let seed = 1; seed <= 40; seed++) assert.ok(!SHAPING.includes(planSurface(seed, 'ocean').overlay.kind), 'the ocean reshaped');
});

test('the start is as it was: no overlay reaches within START_CLEAR of it', () => {
  for (const biome of OVERLAID) for (const seed of shapedSeeds(biome, 60)) {
    const { overlay } = planSurface(seed, biome);
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * Math.PI * 2;
      for (const d of [0, START_CLEAR / 2, START_CLEAR]) assert.ok(overlayReach(overlay, Math.cos(a) * d, Math.sin(a) * d) >= 0, `${biome} seed ${seed}: ${overlay.kind} at ${d}`);
    }
  }
});

test('a crater field: up to 12 craters, never fewer than 5, one of them big', () => {
  for (const biome of OVERLAID) for (let seed = 1; seed <= 1000; seed++) {
    const { overlay } = planSurface(seed, biome);
    if (overlay?.kind !== 'craters') continue;
    assert.ok(overlay.craters.length >= 5 && overlay.craters.length <= 12, `${biome} seed ${seed}: ${overlay.craters.length} craters`);
    assert.ok(overlay.craters[0].radius >= CRATER.big, `${biome} seed ${seed}: no big crater`);
  }
});

test('a crater: apart from the others, a floor sunk under the ground, a bowl and a rim in bounds', () => {
  for (const biome of OVERLAID.filter((b) => OVERLAYS[b].includes('craters'))) for (const seed of seedsWith(biome, 'craters', 12)) {
    const plan = planSurface(seed, biome), { craters } = plan.overlay, base = createTerrain(bare(plan)), t = createTerrain(plan);
    const where = `${biome} seed ${seed}`;
    for (const [i, c] of craters.entries()) {
      assert.ok(c.radius >= CRATER.radius[0] && c.radius <= CRATER.radius[1], `${where}: radius ${c.radius}`);
      assert.ok(c.depth >= CRATER.depth[0] * c.radius && c.depth <= CRATER.depth[1] * c.radius, `${where}: depth ${c.depth}`);
      assert.ok(c.rim >= CRATER.rim[0] * c.radius && c.rim <= CRATER.rim[1] * c.radius, `${where}: rim ${c.rim}`);
      for (const o of craters.slice(i + 1)) assert.ok(Math.hypot(c.x - o.x, c.z - o.z) >= (c.radius + o.radius) * (1 + CRATER.apron), `${where}: craters overlap`);
      // Its floor lies `depth` under the ground, its rim crest `rim` over it, and nothing of it goes past those or its apron.
      for (const s of [0, 0.5 * CRATER.floor, 0.99 * CRATER.floor]) {
        const x = c.x + s * c.radius, z = c.z;
        assert.ok(Math.abs(t.heightAt(x, z) - (base.heightAt(x, z) - c.depth)) < 1e-9, `${where}: the floor at ${s}`);
      }
      assert.ok(Math.abs(t.heightAt(c.x, c.z + c.radius) - (base.heightAt(c.x, c.z + c.radius) + c.rim)) < 1e-9, `${where}: the rim crest`);
      for (let k = 0; k < 24; k++) for (const s of [0.1, 0.4, 0.7, 0.9, 1, 1.2, 1.45]) {
        const a = (k / 24) * Math.PI * 2, x = c.x + Math.cos(a) * s * c.radius, z = c.z + Math.sin(a) * s * c.radius;
        const dh = t.heightAt(x, z) - base.heightAt(x, z);
        assert.ok(dh >= -c.depth - 1e-9 && dh <= c.rim + 1e-9, `${where}: ${dh.toFixed(1)} at ${s}`);
      }
      const past = (1 + CRATER.apron) * c.radius + 0.5;
      assert.equal(t.heightAt(c.x + past, c.z), base.heightAt(c.x + past, c.z), `${where}: the ground past the apron moved`);
    }
  }
});

test('a river canyon crosses the whole field: a level floor, water of its depth along it, walls back to the ground', () => {
  for (const biome of OVERLAID.filter((b) => OVERLAYS[b].includes('river'))) for (const seed of seedsWith(biome, 'river', 12)) {
    const plan = planSurface(seed, biome), o = plan.overlay, base = createTerrain(bare(plan)), t = createTerrain(plan);
    const where = `${biome} seed ${seed}`;
    assert.ok(o.half >= RIVER.half[0] && o.half <= RIVER.half[1], `${where}: half width ${o.half}`);
    assert.ok(o.bank >= RIVER.bank[0] && o.bank <= RIVER.bank[1], `${where}: bank ${o.bank}`);
    const depth = o.level - o.floor;
    assert.ok(depth >= RIVER.water[0] && depth <= RIVER.water[1], `${where}: water ${depth.toFixed(1)} deep`);
    assert.deepEqual(plan.liquid, { kind: 'water', level: o.level }, where);
    let crossing = 0;
    for (let u = -2400; u <= 2400; u += 40) {
      const [x, z] = riverPoint(o, u);
      if (Math.max(Math.abs(x), Math.abs(z)) <= SURFACE.half) crossing++;
      assert.ok(t.heightAt(x, z) <= Math.max(o.floor, base.heightAt(x, z)) + 1e-9 && t.heightAt(x, z) >= Math.min(o.floor, base.heightAt(x, z)) - 1e-9, `${where}: the floor at ${u}`);
      if (base.heightAt(x, z) >= o.floor) assert.equal(t.heightAt(x, z), o.floor, `${where}: the floor is not level at ${u}`);
      assert.ok(t.liquidAt(x, z), `${where}: dry along the river at ${u}`);
      // Across it (off the centreline in the river's own frame, where its width is measured along the normal, so
      // at least as wide as across): wet over its floor, never over the ground, and the ground again past its reach.
      const leaning = 1 / Math.cos(Math.atan(RIVER.slope)); // the most an offset across exceeds its distance along the normal
      for (const side of [-1, 1]) {
        for (let d = 0; d <= o.half * 0.95; d += 5) assert.ok(t.liquidAt(...riverPoint(o, u, d * side)), `${where}: dry ${d} across at ${u}`);
        for (let d = 0; d <= o.reach * leaning; d += 15) {
          const [px, pz] = riverPoint(o, u, d * side);
          assert.ok(t.heightAt(px, pz) <= base.heightAt(px, pz) + 1e-9, `${where}: the canyon raised the ground`);
        }
        const [px, pz] = riverPoint(o, u, (o.reach * leaning + 1) * side);
        assert.equal(t.heightAt(px, pz), base.heightAt(px, pz), `${where}: the ground past the canyon moved`);
      }
    }
    assert.ok(crossing >= 40, `${where}: the river crosses only ${crossing * 40} of the field`);
  }
});

test("a river's water lies only in its canyon: everywhere the overlay is absent the ground stays dry", () => {
  for (const biome of ['rocky', 'ice', 'desert']) for (const seed of seedsWith(biome, 'river', 10)) {
    const plan = planSurface(seed, biome), t = createTerrain(plan);
    for (const [x, z] of grid(37)) if (overlayReach(plan.overlay, x, z) > 0) assert.equal(t.liquidAt(x, z), null, `${biome} seed ${seed} (${x}, ${z})`);
  }
});

// Sites share one stream for their layouts, so a site the overlay moves can move or re-lay the ones after it: what
// holds is that a surface whose sites the overlay reaches none of keeps every one exactly, and none loses a site.
test('sites stand exactly as they did when the overlay reaches none of them, and never fewer', () => {
  const opts = { roles: ROLES, sector: 6, start: { x: 0, z: 0 } };
  const SAMPLED = 150; // a site judges its ground out past its pads, its walks along a ridge or a canyon and its targets' approaches
  let untouched = 0, moved = 0;
  for (const biome of OVERLAID) for (const seed of shapedSeeds(biome, 12)) {
    const plan = planSurface(seed, biome);
    const before = planSites(createTerrain(bare(plan)), seed, opts), after = planSites(createTerrain(plan), seed, opts);
    const where = `${biome} seed ${seed}`;
    assert.equal(after.length, before.length, `${where}: lost a site`);
    assert.equal(after.flatMap((s) => s.targets).length, before.flatMap((s) => s.targets).length, `${where}: lost a target`);
    const touched = [...before, ...after].some((s) => s.clear.some((c) => overlayReach(plan.overlay, c.x, c.z) < c.r + SAMPLED));
    if (touched) { moved++; continue; }
    untouched++;
    assert.deepEqual(after, before, `${where}: a site moved with the overlay nowhere near it`);
  }
  assert.ok(untouched >= 10 && moved >= 1, `${untouched} untouched, ${moved} moved`);
});

test('on an overlaid surface every site pad stays level, dry and open to the sky', () => {
  for (const biome of OVERLAID) for (const seed of shapedSeeds(biome, 12)) {
    const plan = planSurface(seed, biome), raw = createTerrain(plan);
    const sites = planSites(raw, seed, { roles: ROLES, sector: 6, start: { x: 0, z: 0 } });
    const t = createTerrain(plan, sites.flatMap((s) => s.pads));
    assert.equal(sites.length, 3, `${biome} seed ${seed}`);
    for (const s of sites) {
      const where = `${biome} seed ${seed} ${s.kind} at (${s.x.toFixed(0)}, ${s.z.toFixed(0)})`;
      // The pad under each target (its own, or its courtyard's), level over its top, dry, and well under the ceiling.
      for (const target of s.targets) {
        const pad = s.pads.find((p) => Math.hypot(p.x - target.x, p.z - target.z) + 10 <= p.radius);
        assert.ok(pad, `${where}: a target off its pads`);
        for (let i = 0; i <= 4; i++) for (let k = 0; k < (i ? 24 : 1); k++) {
          const a = ((k + 0.5) / 24) * Math.PI * 2, r = (10 * i) / 4, x = target.x + Math.cos(a) * r, z = target.z + Math.sin(a) * r;
          assert.equal(t.heightAt(x, z), pad.level, `${where}: not level`);
          assert.equal(t.liquidAt(x, z), null, `${where}: wet`);
        }
        assert.ok(pad.level < t.ceiling - 400, `${where}: the pad is near the ceiling`);
        // A courtyard's open approach (the way its ground falls): no crater's wall, the ground 150 out along it within a
        // crater's depth and rim of it. (A ridge's, a canyon's or an island's target lies in its ground by design: its
        // approach is judged by line of sight, in sites.test.js.)
        if (s.pads[0].radius < PAD_RADIUS) continue;
        const out = t.surfaceAt(target.x + Math.cos(target.approach) * 150, target.z + Math.sin(target.approach) * 150);
        assert.ok(out - pad.level < CRATER.radius[1] * (CRATER.depth[1] + CRATER.rim[1]), `${where}: walled in, ${(out - pad.level).toFixed(0)} up its approach`);
      }
    }
  }
});

test('formations stand exactly as they did where the overlay leaves their ground alone; on overlaid ground every piece stands on it', () => {
  // A chunk's formation is judged against its rivals' two chunks out, each sampling its ground some 250 past its spot.
  const SAMPLED = 2.5 * PROP_CHUNK * Math.SQRT2 + 300;
  const n = new Vector3();
  let same = 0;
  for (const biome of OVERLAID) for (const seed of shapedSeeds(biome, 6)) {
    const plan = planSurface(seed, biome), raw = createTerrain(bare(plan)), t = createTerrain(plan);
    const before = createProps(raw, seed, []), after = createProps(t, seed, []);
    for (const [i, j] of fieldChunks(SURFACE.half)) {
      const pieces = after.big(i, j), where = `${biome} seed ${seed} chunk (${i}, ${j})`;
      if (overlayReach(plan.overlay, (i + 0.5) * PROP_CHUNK, (j + 0.5) * PROP_CHUNK) > SAMPLED) {
        assert.deepEqual(pieces, before.big(i, j), where);
        same++;
      }
      for (const p of pieces) {
        if (!p.wet) assert.equal(t.liquidAt(p.x, p.z), null, `${where}: a ${p.kind} in the liquid`);
        assert.ok(p.y <= t.heightAt(p.x, p.z) + 1e-9, `${where}: a ${p.kind} floats`);
        if (!p.wet) assert.ok(t.normalAt(p.x, p.z, n).y >= p.minUp - 1e-9, `${where}: a ${p.kind} on a slope`);
      }
    }
  }
  assert.ok(same > 200, `only ${same} chunks out of the overlays' reach`);
});

test("in a run on an overlaid surface every target stands on dry, level ground, as many as without it", () => {
  const n = new Vector3();
  for (const biome of OVERLAID) for (const kind of SHAPING.filter((k) => OVERLAYS[biome].includes(k))) for (const seed of seedsWith(biome, kind, 2)) {
    const sim = inRun(biome, 7, seed), where = `${biome} ${kind} seed ${seed}`;
    const targets = sim.enemies.filter((e) => e.alive && e.objective);
    assert.equal(targets.length, 6, where);
    for (const e of targets) {
      const p = e.flight.position;
      assert.equal(sim.terrain.liquidAt(p.x, p.z), null, `${where}: a target in the liquid`);
      assert.ok(sim.terrain.normalAt(p.x, p.z, n).y >= 0.85, `${where}: a target on a slope`);
    }
  }
});

test("the sim flies over the overlay's ground: it is the height it collides with and scores low flight over", () => {
  const seed = seedsWith('rocky', 'craters', 1)[0];
  const sim = createSim({ seed, surface: { biome: 'rocky' } });
  sim.invincible = true;
  sim.obstacleGrid.clear(); // the props a crater floor may hold, out of the way
  const c = sim.terrain.plan.overlay.craters[0], base = createTerrain(bare(sim.terrain.plan));
  const floor = sim.terrain.surfaceAt(c.x, c.z);
  assert.ok(base.heightAt(c.x, c.z) - floor > 25, 'the crater is too shallow to tell');
  // Held just under the crater's floor, the ship is lifted onto it; low over the floor it flies low.
  const f = sim.player.flight;
  f.position.set(c.x, floor + 1, c.z);
  f.velocity.set(0, -5, 0);
  sim.step(DT, controls(sim));
  assert.ok(f.position.y >= floor + sim.player.radius * 0.8 - 0.2 && f.position.y < floor + sim.player.radius + 2, `lifted to ${(f.position.y - floor).toFixed(1)} over the floor`);
  const along = (k) => () => {
    f.position.set(c.x, sim.terrain.surfaceAt(c.x, c.z) + 25, c.z);
    f.velocity.set(0.9 * sim.playerParams.maxSpeed, 0, 0);
    f.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);
    f.throttle = 1;
    return controls(sim);
  };
  const events = run(sim, 1.2, along());
  assert.ok(events.some((e) => e.type === 'lowFlight' && e.on), 'not low over the crater floor');
  // And over the ground the base had there, with the crater under it, it is high in the air: nothing to meet.
  f.position.set(c.x, base.heightAt(c.x, c.z) + 1, c.z);
  f.velocity.set(0, 0, 0);
  sim.step(DT, controls(sim));
  assert.ok(Math.abs(f.position.y - (base.heightAt(c.x, c.z) + 1)) < 1, 'it met ground the crater took away');
});

// At these bounds, by the costs in workkit.js, an overlay costs the cheapest ground it lies on (ice's, 7 octaves)
// under 1.3 of its own: 2.5 crater tests a sample come to 7% more, the meander on 45% of samples to 18%.
const CRATER_TESTS = 2.5;   // crater tests a sample, on average over the arena
const MEANDER_SHARE = 0.45; // the share of samples inside the river's band, which work out its meander

test('an overlay costs a height sample little, in every biome: one sample of the ground, and few crater tests or meanders', () => {
  for (const biome of OVERLAID) for (const kind of SHAPING.filter((k) => OVERLAYS[biome].includes(k))) for (const seed of seedsWith(biome, kind, 5)) {
    const plan = planSurface(seed, biome), o = plan.overlay, ground = createTerrain(bare(plan)).heightAt, where = `${biome} ${kind} seed ${seed}`;
    const tally = { n: 0 }, grounds = { n: 0 }, count = () => tally.n;
    const shaped = kind === 'river'
      ? Object.defineProperty({ ...o }, 'waves', { get() { tally.n++; return o.waves; } }) // read once a meander
      : { ...o, craters: counted(o.craters, 'x', tally) };
    const heightAt = overlaid(shaped, (x, z) => { grounds.n++; return ground(x, z); });
    assert.equal(perSample(heightAt, () => grounds.n), 1, `${where}: the ground sampled more than once`);
    const work = perSample(heightAt, count);
    if (kind === 'river') assert.ok(work < MEANDER_SHARE, `${where}: the meander on ${(100 * work).toFixed(0)}% of samples`);
    else assert.ok(work < CRATER_TESTS, `${where}: ${work.toFixed(2)} crater tests a sample`);
  }
});
