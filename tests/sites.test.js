// Surface sites: the six layouts (the ground sites design, §2), where the required targets stand in them, the pieces
// and guards round them, and (in the sim) the structures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { Vector3 } from 'three';
import {
  APPROACH_REACH, GUARD_FROM, LAYOUTS, PAD_RADIUS, STAND_INS, STRUCTURES, TARGET_GAP, TARGET_GROW, groundRole, inApproach, layoutsOf, planSites, standIn, structureSpheres,
} from '../src/gen/sites.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { COMBO_WINDOW } from '../src/sim/world.js';
import { statsFor } from '../src/sim/arsenal.js';
import { DT, controls, flatDist, high, inRun, openRun, openStructures, settle, shoot, topOf } from './simkit.js';

const raw = (biome, seed) => createTerrain(planSurface(seed, biome));
const ROLES = {
  4: ['generator', 'flak', 'generator', 'flak'],
  5: ['generator', 'flak', 'hive', 'generator', 'flak'],
  6: ['generator', 'generator', 'generator', 'generator', 'generator', 'generator'],
};
const OPEN_GROUND = BIOMES.filter((b) => b !== 'city');
const plan = (biome, seed, n = 5, sector = 6) => planSites(raw(biome, seed), seed, { roles: ROLES[n], sector, start: { x: 0, z: 0 } });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Everything standing in a site but its walls, as circles; the walls are kept apart below.
const every = (site) => [...site.pieces.filter((p) => p.kind !== 'wall').map((p) => ({ ...p, r: STRUCTURES[p.kind].radius })), ...site.guards.map((g) => ({ ...g, r: 10 }))];
const walls = (site) => site.pieces.filter((p) => p.kind === 'wall');
// Each site's planned surfaces, memoized: [biome, seed, sites].
const SURFACES = OPEN_GROUND.flatMap((biome) => Array.from({ length: 12 }, (_, i) => [biome, i + 1, plan(biome, i + 1, 5, 10)]));

test('the same terrain, seed and roles give the same sites', () => {
  for (const biome of OPEN_GROUND) {
    const t = raw(biome, 3), opts = { roles: ROLES[5], sector: 6, start: { x: 0, z: 0 } };
    assert.deepEqual(planSites(t, 3, opts), planSites(t, 3, opts), biome);
  }
});

test('the layouts by biome: as the design has them, the alien world nests in three of their shapes', () => {
  assert.deepEqual(layoutsOf('rocky'), ['base', 'ridge', 'canyon', 'spread', 'network']);
  assert.deepEqual(layoutsOf('ice'), ['base', 'ridge', 'spread', 'network']);
  assert.deepEqual(layoutsOf('desert'), ['base', 'ridge', 'canyon', 'spread', 'network']);
  assert.deepEqual(layoutsOf('lava'), ['base', 'canyon', 'spread', 'islands']);
  assert.deepEqual(layoutsOf('ocean'), ['spread', 'islands']);
  assert.deepEqual(layoutsOf('alien'), ['ridge', 'canyon', 'spread']);
  assert.deepEqual(layoutsOf('city'), [], 'a city has districts');
  assert.equal(Object.keys(LAYOUTS).length, 7, 'six layouts and the open camp');
});

test('each surface draws its sites from its own layouts (a camp only where they leave no room), and every layout stands on some surface of each of its biomes', () => {
  const seen = {};
  for (const [biome, seed, sites] of SURFACES) {
    for (const s of sites) {
      assert.ok(layoutsOf(biome).includes(s.kind) || s.kind === 'camp', `${biome} seed ${seed}: a ${s.kind}`);
      (seen[biome] ??= new Set()).add(s.kind);
      assert.equal(s.nest, biome === 'alien' || s.targets.some((t) => t.role === 'hive' || t.role === 'eggsac'), `${biome} seed ${seed}: dressed wrong`);
    }
  }
  // Every layout somewhere on its biomes but the lava's canyon: its lava fills its lows (see the Built section).
  for (const biome of OPEN_GROUND) for (const kind of layoutsOf(biome)) if (!(biome === 'lava' && kind === 'canyon')) assert.ok(seen[biome].has(kind), `no ${kind} on ${biome}`);
});

test('a layout searches the whole field before a surface repeats one or falls back to a camp', () => {
  // Found by review: each layout gave up after its first 120 places (and a base or a network after its first
  // courtyard), so these surfaces repeated a layout, or stood a camp, where an unused one had room further on.
  for (const key of ['rocky 38', 'ice 3', 'ocean 4', 'ocean 7', 'ocean 12']) {
    const [biome, seed] = [key.split(' ')[0], Number(key.split(' ')[1])];
    const kinds = plan(biome, seed, 6, 10).map((s) => s.kind);
    assert.ok(!kinds.includes('camp'), `${key}: ${kinds}`);
    if (biome !== 'ocean') assert.equal(new Set(kinds).size, kinds.length, `${key}: ${kinds}`); // an ocean has two layouts
  }
});

test('a surface repeats a layout only where its biome has too few, or the ground too little room for the rest', () => {
  let repeats = 0, surfaces = 0;
  for (const [biome, seed, sites] of SURFACES) {
    const kinds = sites.map((s) => s.kind).filter((k) => k !== 'camp');
    surfaces++;
    if (new Set(kinds).size === kinds.length) continue;
    repeats++;
    assert.ok(layoutsOf(biome).length < 5, `${biome} seed ${seed}: ${kinds} repeats with five layouts to draw from`);
  }
  assert.ok(repeats <= surfaces / 4, `${repeats} of ${surfaces} surfaces repeat a layout`);
});

test('two sites hold up to four targets and three hold more, every role once, one to three in each', () => {
  for (const biome of BIOMES) for (const seed of [1, 2, 3]) for (const n of [4, 5, 6]) {
    const sites = plan(biome, seed, n);
    const where = `${biome} seed ${seed}, ${n} targets`;
    assert.equal(sites.length, n <= 4 ? 2 : 3, where);
    assert.deepEqual(sites.flatMap((s) => s.targets.map((t) => t.role)).sort(), ROLES[n].map((r) => groundRole(biome, r)).sort(), where); // a biome's creatures in their roles' places
    for (const s of sites) assert.ok(s.targets.length >= 1 && s.targets.length <= 3, where);
  }
});

test('every pad stands level and dry, inside the field and clear of the start; sites keep apart', () => {
  for (const [biome, seed, sites] of SURFACES) {
    const t = raw(biome, seed), padded = createTerrain(t.plan, sites.flatMap((s) => s.pads)), liquid = t.plan.liquid;
    for (const [i, s] of sites.entries()) {
      const where = `${biome} seed ${seed} ${s.kind}`;
      for (const p of s.pads) {
        assert.ok(Math.hypot(p.x, p.z) + p.radius <= 1450, `${where}: a pad out of the field`);
        assert.ok(Math.hypot(p.x, p.z) - p.radius >= 440, `${where}: a pad on the start`);
        if (liquid) assert.ok(p.level >= liquid.level + 3, `${where}: a pad at the liquid`);
        // A courtyard's or a target's level to its edge; a guard's or a piece's under it (a neighbour's rim may reach its edge).
        const stands = p.radius === PAD_RADIUS || s.targets.some((t) => flat(t, p) < 1e-6) ? 1 : 0.5;
        for (let k = 0; k <= 12; k++) {
          const r = (p.radius * stands * (k % 4)) / 3, a = k * 0.9, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
          assert.equal(padded.liquidAt(x, z), null, `${where}: liquid on a pad`);
          assert.ok(Math.abs(padded.heightAt(x, z) - p.level) < 1e-6, `${where}: a pad not level`);
        }
      }
      for (const o of sites.slice(i + 1)) { // their pads and domes apart (a camp, only where nothing else fits, nearer), their lines off each other
        const big = (site) => site.clear.filter((c) => c.r > 10);
        const gap = Math.min(...big(s).flatMap((a) => big(o).map((b) => flat(a, b) - a.r - b.r)));
        assert.ok(gap >= (s.kind === 'camp' || o.kind === 'camp' ? -40 : 160) - 1e-6, `${where}: ${gap.toFixed(0)} from a ${o.kind}`);
        assert.ok(Math.min(...s.clear.flatMap((a) => o.clear.map((b) => flat(a, b) - a.r - b.r))) >= 0, `${where}: on a ${o.kind}'s line`);
      }
    }
  }
});

test('the targets are open: nothing within 40 of one, nothing in its approach, and its approach a clear shot', () => {
  for (const [biome, seed, sites] of SURFACES) {
    const t = createTerrain(raw(biome, seed).plan, sites.flatMap((s) => s.pads)); // the ground as its pads level it
    for (const s of sites) {
      const where = `${biome} seed ${seed} ${s.kind}`;
      for (const target of s.targets) {
        for (const p of every(s)) {
          assert.ok(flat(p, target) >= 40 + p.r, `${where}: a ${p.kind ?? 'guard'} ${flat(p, target).toFixed(0)} from a target`);
          assert.ok(!inApproach(target, p, p.r), `${where}: a ${p.kind ?? 'guard'} in a target's approach`);
        }
        for (const w of walls(s)) assert.ok(flat(w, target) >= 40, `${where}: a wall on a target`);
        for (const o of s.targets) if (o !== target) {
          assert.ok(flat(o, target) >= TARGET_GAP - 1e-6, `${where}: targets crowd`);
          assert.ok(!inApproach(target, o, 20), `${where}: a target in another's approach`);
        }
        // the ground under the shot from APPROACH_REACH out, 25 over the surface there, to 6 over its pad
        const sx = target.x + Math.cos(target.approach) * APPROACH_REACH, sz = target.z + Math.sin(target.approach) * APPROACH_REACH;
        const y0 = Math.max(target.level, t.surfaceAt(sx, sz)) + 25, y1 = target.level + 6;
        for (let k = 0.1; k < 0.75; k += 0.05) {
          const x = sx + (target.x - sx) * k, z = sz + (target.z - sz) * k;
          assert.ok(t.surfaceAt(x, z) < y0 + (y1 - y0) * k, `${where}: the ground over a target's approach`);
        }
      }
      for (const [i, a] of every(s).entries()) for (const b of every(s).slice(i + 1)) assert.ok(flat(a, b) >= a.r + b.r, `${where}: a ${a.kind ?? 'guard'} and a ${b.kind ?? 'guard'} overlap`);
    }
  }
});

test('each layout has its shape: a ridge stands high, a canyon low, a spread outpost wide, islands by the liquid', () => {
  const t = (biome, seed) => raw(biome, seed);
  const met = new Set();
  for (const [biome, seed, sites] of SURFACES) {
    const terrain = t(biome, seed);
    for (const s of sites) {
      const where = `${biome} seed ${seed} ${s.kind}`;
      met.add(s.kind);
      // Across some way, 60 out either side: a ledge over the ground on both (a ridge) or well over it on one (a cliff's
      // edge); a floor under walls on both (looser than the planner's own test, which turns with the feature).
      const across = (target) => Array.from({ length: 16 }, (_, k) => {
        const a = (k / 16) * Math.PI, h = terrain.heightAt(target.x, target.z);
        return [1, -1].map((side) => h - terrain.heightAt(target.x - Math.sin(a) * 60 * side, target.z + Math.cos(a) * 60 * side));
      });
      if (s.kind === 'ridge') for (const target of s.targets) {
        assert.ok(across(target).some(([a, b]) => Math.min(a, b) >= 10 || (Math.max(a, b) >= 30 && Math.min(a, b) >= -10)), `${where}: a ledge on no ridge`);
      }
      if (s.kind === 'canyon') for (const target of s.targets) {
        assert.ok(across(target).some(([a, b]) => Math.max(a, b) <= -10), `${where}: a floor without walls`);
      }
      if (s.kind === 'spread') {
        const nodes = s.links.flat();
        assert.ok(s.links.length >= 3 && s.links.length <= 5, `${where}: ${s.links.length + 1} emplacements`);
        const across = Math.max(...nodes.flatMap((a) => nodes.map((b) => flat(a, b))));
        assert.ok(across >= 300 && across <= 640, `${where}: ${across.toFixed(0)} across`);
      }
      if (s.kind === 'islands') for (const target of s.targets) {
        const wet = Array.from({ length: 8 }, (_, k) => terrain.heightAt(target.x + Math.cos(k * 0.785) * 80, target.z + Math.sin(k * 0.785) * 80)).filter((h) => h < terrain.plan.liquid.level);
        assert.ok(wet.length >= 2, `${where}: a target on no island or shelf`);
      }
      if (s.kind === 'base' && !s.nest) {
        assert.ok(walls(s).length >= 6, `${where}: ${walls(s).length} walls`);
        for (const w of walls(s)) {
          const off = Math.abs(Math.atan2(Math.sin(Math.atan2(w.z - s.z, w.x - s.x) - s.approach), Math.cos(Math.atan2(w.z - s.z, w.x - s.x) - s.approach)));
          assert.ok(off > 0.3, `${where}: a wall across the gate`);
        }
      }
      if (s.kind === 'network') {
        assert.ok(s.dome.relays.length >= 2 && s.dome.relays.length <= 3, where);
        for (const target of s.targets) assert.ok(flat(target, s.dome) + 30 <= s.dome.radius, `${where}: a target out from under its dome`);
        for (const r of s.dome.relays) {
          const out = flat(r, s.dome) - s.dome.radius;
          assert.ok(out >= 120 && out <= 230, `${where}: a relay ${out.toFixed(0)} off its dome`);
        }
        for (const g of s.guards) assert.ok(flat(g, s.dome) > s.dome.radius + 10, `${where}: a guard under its dome or on its skin, where your fire cannot reach it`);
      }
    }
  }
  assert.deepEqual([...met].sort(), ['base', 'camp', 'canyon', 'islands', 'network', 'ridge', 'spread'].filter((k) => met.has(k) || k !== 'camp'));
});

/** The role a guard stands in for, or its own. */
const plainRole = (role) => STAND_INS[role]?.for ?? role;

test('a stand-in takes the place of its kin and changes nothing else about a site', () => {
  for (const biome of ['ice', 'rocky', 'desert', 'ocean']) for (let seed = 1; seed <= 12; seed++) {
    const t = raw(biome, seed), at = (sector) => planSites(t, seed, { roles: ROLES[5], sector, start: { x: 0, z: 0 } });
    assert.deepEqual(at(9), at(9));
    for (const s of at(9)) {
      for (const role of Object.keys(STAND_INS)) assert.ok(s.guards.filter((g) => g.role === role).length <= 1, `${biome} seed ${seed}: two of ${role} at a site`);
      assert.ok(s.targets.every((x) => !STAND_INS[x.role]), 'a stand-in is a required target');
    }
    for (const [role, s] of Object.entries(STAND_INS)) for (const site of at(s.from - 1)) assert.ok(!site.guards.some((g) => g.role === role), `a ${role} before sector ${s.from}`);
  }
  const counts = { popup: 0, flakbattery: 0, rocketcarrier: 0, repairrig: 0, smokegun: 0 }, times = 3000;
  for (let seed = 1; seed <= times; seed++) {
    const guards = [{ role: 'battery', x: 1, z: 2 }, { role: 'flak', x: 3, z: 4 }, { role: 'flak', x: 5, z: 6 }, { role: 'radar', x: 7, z: 8 }, { role: 'mortar', x: 9, z: 1 }], were = structuredClone(guards);
    standIn(guards, 9, 'ice', createRng(seed));
    assert.deepEqual(guards.map((g) => ({ ...g, role: plainRole(g.role) })), were);
    for (const g of guards) if (g.role in counts) counts[g.role]++;
  }
  for (const [role, n] of Object.entries(counts)) assert.ok(Math.abs(n / times - STAND_INS[role].odds) < 0.03, `${n} of ${role} in ${times} sites`);
});

test('no stand-in on living ground', () => {
  const t = raw('alien', 4);
  for (let seed = 1; seed <= 10; seed++) for (const s of planSites(t, seed, { roles: ROLES[5], sector: 12, start: { x: 0, z: 0 } })) assert.ok(!s.guards.some((g) => STAND_INS[g.role]));
});

test('no repair rig on an ocean world, whose isles it could not drive off', () => {
  const rigs = (biome) => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const guards = [{ role: 'radar', x: 0, z: 0 }]; standIn(guards, 9, biome, createRng(seed)); n += guards[0].role === 'repairrig'; } return n; };
  assert.equal(rigs('ocean'), 0);
  assert.ok(rigs('rocky') > 10);
});

test('optional flak: none before sector 4, one a site from sector 4, two from sector 9', () => {
  for (const [biome, seed] of [['ice', 5], ['rocky', 2], ['desert', 3], ['alien', 4]]) {
    const t = raw(biome, seed);
    for (const [sector, each] of [[2, 0], [3, 0], [4, 1], [8, 1], [9, 2], [14, 2]]) {
      for (const s of planSites(t, seed, { roles: ROLES[5], sector, start: { x: 0, z: 0 } })) {
        assert.equal(s.guards.filter((g) => plainRole(g.role) === groundRole(biome, 'flak')).length, each, `${biome} seed ${seed} sector ${sector} ${s.kind}`);
      }
    }
  }
});

test('sites stand guards only from their sectors, at most three a site, and every defense by sector 7', () => {
  const t = raw('ice', 5), seen = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    for (const sector of [2, 3, 5, 7, 10]) {
      for (const s of planSites(t, seed, { roles: ROLES[5], sector, start: { x: 0, z: 0 } })) {
        assert.ok(s.guards.length <= 3, `seed ${seed} sector ${sector}: ${s.guards.length} guards`);
        for (const g of s.guards) assert.ok((GUARD_FROM[g.role] ?? STAND_INS[g.role].from) <= sector, `a ${g.role} at sector ${sector}`);
        if (sector === 2) assert.equal(s.guards.length, 0);
        if (sector === 3) assert.ok(s.guards.every((g) => g.role === 'battery'));
        if (sector === 7) for (const g of s.guards) seen.add(g.role);
      }
    }
  }
  assert.deepEqual([...seen].sort(), ['battery', 'beamtower', 'flak', 'flakbattery', 'mortar', 'pointdef', 'popup', 'radar', 'repairrig', 'rocketcarrier', 'smokegun']);
});

test('guards never displace targets, pieces or flak', () => {
  for (const biome of ['ice', 'rocky', 'desert', 'alien', 'lava']) for (let seed = 1; seed <= 4; seed++) {
    const t = raw(biome, seed);
    const at = (sector) => planSites(t, seed, { roles: ROLES[5], sector, start: { x: 0, z: 0 } });
    const early = at(4), late = at(7), flak = groundRole(biome, 'flak');
    const spots = (s) => s.guards.filter((g) => plainRole(g.role) === flak).map(({ x, z }) => ({ x, z }));
    assert.deepEqual(late.map((s) => s.targets), early.map((s) => s.targets));
    assert.deepEqual(late.map((s) => s.pieces), early.map((s) => s.pieces));
    assert.deepEqual(late.map(spots), early.map(spots));
  }
});

test("a structure's spheres fill its footprint and height, and the destructible kinds pay", () => {
  for (const [kind, k] of Object.entries(STRUCTURES)) {
    const spheres = structureSpheres({ kind, x: 10, z: -20, yaw: 0.7 }, 5);
    assert.ok(spheres.length > 0, kind);
    const top = Math.max(...spheres.map((s) => s.pos[1] + s.radius)), reach = Math.max(...spheres.map((s) => Math.hypot(s.pos[0] - 10, s.pos[2] + 20) + s.radius));
    assert.ok(top >= 5 + k.height * 0.95 && top <= 5 + k.height * 1.3, `${kind}: its spheres reach ${(top - 5).toFixed(1)} of ${k.height}`);
    assert.ok(reach >= k.radius * 0.95 && reach <= k.radius * 1.4 + 2, `${kind}: its spheres reach ${reach.toFixed(1)} out of ${k.radius}`);
    assert.ok(spheres.every((s) => s.pos[1] - s.radius <= 5 + k.height), kind);
    if (k.hp === Infinity) assert.equal(k.points, 0, kind);
    else assert.ok(k.points > 0 && k.hp > 0, kind);
  }
  assert.ok(STRUCTURES.tank.blast && STRUCTURES.pod.blast && !STRUCTURES.silo.blast);
});

test('ground with room for one site holds only the targets one site can: three, and none where there is no room', () => {
  // A deep sea with one flat island, 1000 out: room for one pad and no more, even out over the shallows.
  const island = (x, z) => (Math.hypot(x - 1000, z) < 160 ? 10 : -120);
  const sea = (land) => ({
    plan: { biome: 'ocean', liquid: { kind: 'water', level: 0 } },
    heightAt: land, surfaceAt: (x, z) => Math.max(0, land(x, z)),
    liquidAt: (x, z) => (land(x, z) < 0 ? { kind: 'water', level: 0 } : null),
  });
  const one = planSites(sea(island), 1, { roles: ROLES[6], sector: 6, start: { x: 0, z: 0 } });
  assert.equal(one.length, 1);
  assert.equal(one[0].targets.length, 3);
  assert.deepEqual(planSites(sea(() => -120), 1, { roles: ROLES[6], sector: 6, start: { x: 0, z: 0 } }), []);
  for (let seed = 1; seed <= 60; seed++) { // and a site of three keeps its targets open too, the outer two included
    const [site] = planSites(sea(island), seed, { roles: ROLES[6], sector: 10, start: { x: 0, z: 0 } });
    for (const p of every(site)) for (const t of site.targets) {
      assert.ok(Math.hypot(p.x - t.x, p.z - t.z) >= 40 + p.r, `seed ${seed}: a ${p.kind ?? 'guard'} ${Math.hypot(p.x - t.x, p.z - t.z).toFixed(0)} from a target`);
    }
  }
});

// ---- Structures in the sim ----

test('in a run, every required target stands at its site and counts, and the optional guards around them do not', () => {
  // Surfaces with no convoy (whose vehicles take three of the roles' places: see convoysim.test.js).
  for (const [biome, seed] of [['rocky', 1], ['ocean', 2], ['ice', 3], ['lava', 4], ['desert', 5]]) {
    const sim = inRun(biome, 9, seed), where = `${biome} seed ${seed}`;
    assert.equal(sim.convoy, null, where);
    const required = sim.enemies.filter((e) => e.objective), optional = sim.enemies.filter((e) => e.grounded && !e.objective && !e.relay && !sim.walker?.has(e));
    assert.equal(sim.sites.length, 3, where);
    assert.equal(required.length, 6, where);
    assert.deepEqual(sim.objective, { total: 6, left: 6, done: false, escaped: 0, bonus: 0, deduction: 0 }, where);
    for (const t of sim.sites.flatMap((s) => s.targets)) {
      assert.ok(required.some((e) => e.role === t.role && flatDist(e.flight.position, t) < 1e-6), `${where}: no ${t.role} at its spot`);
    }
    const guards = sim.sites.flatMap((s) => s.guards);
    assert.equal(optional.length, guards.length, where);
    assert.equal(optional.filter((e) => plainRole(e.role) === 'flak').length, 6, `${where}: two optional flak a site from sector 9`);
    for (const g of guards) assert.ok(optional.some((e) => e.role === g.role && flatDist(e.flight.position, g) < 1e-6), `${where}: no ${g.role} at its spot`);
  }
});

test("each site's ground is its pads, its structures stand on it, and their spheres are in the obstacle grid", () => {
  const sim = inRun('rocky', 6, 2);
  assert.ok(sim.structures.length > 15);
  for (const site of sim.sites) {
    for (const pad of site.pads) for (let k = 0; k < 16; k++) {
      const reach = pad.radius === PAD_RADIUS || site.targets.some((t) => flatDist(t, pad) < 1e-6) ? pad.radius : pad.radius / 2; // see above
      const x = pad.x + Math.cos((k / 16) * Math.PI * 2) * reach, z = pad.z + Math.sin((k / 16) * Math.PI * 2) * reach;
      assert.ok(Math.abs(sim.terrain.heightAt(x, z) - pad.level) < 1e-9, 'the sim stands on unlevelled ground');
    }
  }
  for (const s of sim.structures) {
    const k = STRUCTURES[s.kind];
    assert.ok(Math.abs(s.y - sim.terrain.surfaceAt(s.x, s.z)) < 1e-9, `a ${s.kind} off the ground`);
    assert.deepEqual([s.hp, s.hpMax, s.points, s.alive], [k.hp, k.hp, k.points, true]);
    const near = [];
    sim.obstacleGrid.query(new Vector3(s.x, s.y + k.height / 2, s.z), k.height + k.radius, near);
    assert.ok(near.some((e) => e.structure === s), `a ${s.kind} that nothing meets`);
  }
});

const open = openStructures, standing = openRun;

test('a player bolt wears a silo down; it pays its points times the combo and keeps the combo running, never raising it', () => {
  const sim = standing(['silo']);
  sim.invincible = true;
  const [silo] = open(sim, 'silo');
  const above = topOf(silo).add(new Vector3(0, 60, 0)), hold = high(sim), kills = sim.kills;
  shoot(sim, above, topOf(silo), { damage: 120, hold });
  shoot(sim, above, topOf(silo), { damage: 120, hold });
  assert.equal(silo.hp, 60);
  assert.ok(silo.alive);
  sim.combo = 3;
  sim.comboTimer = 1;
  const score = sim.score;
  const events = shoot(sim, above, topOf(silo), { damage: 120, hold });
  const down = events.filter((e) => e.type === 'structureDown');
  assert.equal(down.length, 1);
  assert.deepEqual([down[0].id, down[0].kind, down[0].points], [silo.id, 'silo', 750]);
  assert.ok(events.some((e) => e.type === 'explode' && e.pos.distanceTo(down[0].pos) < 1e-9), 'no explosion');
  assert.equal(silo.alive, false);
  assert.equal(sim.score - score, 750, 'a structure pays its points times the combo');
  assert.equal(sim.combo, 3, 'a structure never raises the combo');
  assert.ok(sim.comboTimer > COMBO_WINDOW - 0.2, 'a structure keeps the combo running');
  assert.equal(sim.kills, kills, 'a structure is not a kill');
  const after = shoot(sim, above, new Vector3(silo.x, silo.y + 1, silo.z), { hold });
  assert.ok(!after.some((e) => e.type === 'hit' && e.targetId === null && e.pos.y > silo.y + 5), 'a fallen silo still stops bolts');
});

test('with the combo run out, a structure pays its points once and leaves the combo at one', () => {
  const sim = inRun('rocky', 6, 1);
  sim.invincible = true;
  const mast = sim.structures.find((s) => s.kind === 'mast');
  sim.combo = 1;
  sim.comboTimer = 0;
  const score = sim.score;
  shoot(sim, topOf(mast).add(new Vector3(0, 40, 0)), new Vector3(mast.x, mast.y + 20, mast.z), { damage: 500, hold: high(sim) });
  assert.equal(mast.alive, false);
  assert.equal(sim.score - score, 100);
  assert.deepEqual([sim.combo, sim.comboTimer], [1, 0]);
});

test('an enemy bolt stops on a tank and leaves it whole', () => {
  const sim = inRun('rocky', 6, 1);
  sim.invincible = true;
  const tank = sim.structures.find((s) => s.kind === 'tank');
  const events = shoot(sim, topOf(tank).add(new Vector3(0, 50, 0)), new Vector3(tank.x, tank.y, tank.z), { damage: 1000, owner: 'enemy', hold: high(sim) });
  assert.equal(tank.hp, tank.hpMax);
  assert.ok(tank.alive);
  assert.ok(events.some((e) => e.type === 'hit' && e.targetId === null && e.pos.distanceTo(topOf(tank)) < 4), 'the bolt went through the tank');
});

test('a tank shot down sets off the rest of its row, and its blast hurts the player and a target in range, which counts', () => {
  // A rocky run (seed 1 on) with a row of three tanks out from under its domes.
  const rowOf = (tanks) => tanks.filter((t) => Math.abs(t.yaw - tanks[0].yaw) < 1e-9 && flatDist(t, tanks[0]) < 50);
  let sim = null;
  for (let seed = 1; !sim; seed++) {
    const run = inRun('rocky', 6, seed), tanks = openStructures(run, 'tank');
    if (tanks.length && rowOf(tanks).length >= 3) sim = run;
  }
  const row = rowOf(openStructures(sim, 'tank'));
  const end = row.reduce((a, t) => (flatDist(t, row[0]) > flatDist(a, row[0]) ? t : a), row[0]);
  // The player hovers over the far end of the row; a target stands beside the near end.
  const hold = topOf(end).add(new Vector3(0, 12, 0));
  const target = sim.spawnGround('generator', row[0].x + 12, row[0].z, 3);
  target.dmg.shield = 0;
  target.dmg.hull = 1;
  const left = sim.objective.left, player = sim.player.dmg, before = player.hull + player.shield;
  const events = shoot(sim, topOf(row[0]).add(new Vector3(0, 40, 0)), topOf(row[0]), { damage: 100, hold });
  const down = events.filter((e) => e.type === 'structureDown').map((e) => e.id);
  for (const t of row) assert.ok(down.includes(t.id), 'a tank in the row stood through the chain');
  assert.equal(new Set(down).size, down.length, 'a structure went down twice');
  assert.ok(player.hull + player.shield < before, 'the blast spared the player');
  assert.equal(target.alive, false);
  assert.ok(events.some((e) => e.type === 'targetDown' && e.left === left - 1), 'the target the blast destroyed did not count');
});

test('cover never breaks, and stops the bolts that meet it', () => {
  for (const [biome, kind, environment] of [['rocky', 'wall', 'belt'], ['rocky', 'bunker', 'belt'], ['ice', 'spire', 'nebula']]) {
    let sim = null;
    for (let seed = 1; !sim; seed++) { // a run with one standing out from under every dome
      const run = inRun(biome, 6, seed, { environment });
      if (open(run, kind).length) sim = run;
    }
    sim.invincible = true;
    const cover = open(sim, kind)[0];
    assert.ok(cover, `no ${kind}`);
    const events = shoot(sim, topOf(cover).add(new Vector3(0, 40, 0)), new Vector3(cover.x, cover.y, cover.z), { damage: 1e6, hold: high(sim) });
    assert.ok(cover.alive && cover.hp === Infinity, kind);
    assert.ok(!events.some((e) => e.type === 'structureDown'));
    const stop = events.find((e) => e.type === 'hit' && e.targetId === null);
    assert.ok(stop && stop.pos.y > cover.y + STRUCTURES[kind].height - 3, `a bolt went through a ${kind}`);
  }
});

test("the player's flak, missiles and lance damage structures; the enemies' flak does not", () => {
  const sim = standing(['silo', 'mast'], 2, { loadout: { secondaries: [{ id: 'lance', level: 1 }, null, null] } });
  sim.invincible = true;
  const [mastA, mastB] = open(sim, 'mast');
  const shell = (owner, at) => sim.ordnance.spawn({ kind: 'flak', pos: at, vel: new Vector3(0, -1, 0), damage: 30, blast: 15, fuse: 1, life: DT / 2, owner });
  shell('enemy', new Vector3(mastA.x + 4, mastA.y + 30, mastA.z));
  settle(sim, 2, high(sim));
  assert.equal(mastA.hp, mastA.hpMax, "an enemy's flak burst hurt a mast");
  shell('player', new Vector3(mastB.x + 4, mastB.y + 30, mastB.z));
  settle(sim, 2, high(sim));
  assert.ok(mastB.hp < mastB.hpMax, "the player's flak burst missed a mast");
  const [silo] = open(sim, 'silo');
  silo.hp = silo.hpMax = 5000; // tough enough to outlive a missile and the lance, so the hurt reads off its hp
  sim.ordnance.spawn({ kind: 'missile', pos: topOf(silo).add(new Vector3(0, 30, 0)), vel: new Vector3(0, -200, 0), damage: 40, life: 1, owner: 'player' });
  settle(sim, 20, high(sim));
  assert.equal(silo.hp, silo.hpMax - 40, "the player's missile left a silo whole");
  // The lance, straight down through the silo's column of spheres: hurt once, not once a sphere.
  const f = sim.player.flight, over = topOf(silo).add(new Vector3(0, 80, 0));
  f.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  const aim = { aimDir: new Vector3(0, -1, 0), aimUp: new Vector3(0, 0, -1) };
  for (let i = 0; i < Math.round(1.3 / DT); i++) {
    f.position.copy(over);
    f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { ...aim, secondary: true }));
  }
  sim.player.secondaries[0].chargeT = sim.player.secondaries[0].stats.chargeTime; // the minimum shot, no overcharge
  f.position.copy(over);
  f.velocity.set(0, 0, 0);
  sim.step(DT, controls(sim, aim));
  assert.ok(sim.drainEvents().some((e) => e.type === 'beam'), 'no beam');
  assert.equal(silo.hp, silo.hpMax - 40 - statsFor('lance', 1).damage, 'the lance hurt the silo other than once');
});

test('every required target can be hit from straight above it and along its open approach (its dome down)', () => {
  for (const biome of BIOMES) for (const seed of [1, 2, 3]) {
    const sim = inRun(biome, 10, seed);
    sim.invincible = true;
    for (const d of sim.domes) Object.assign(d, { up: false, lost: true, fall: 0 });
    for (const site of sim.sites) {
      for (const t of site.targets) {
        const e = sim.enemies.find((x) => x.objective && flatDist(x.flight.position, t) < 1e-6), p = e.flight.position;
        const where = `${biome} seed ${seed} ${site.kind}: a ${t.role}`;
        e.dmg.hull = e.dmg.hullMax = 1e9;
        const fromAbove = shoot(sim, p.clone().add(new Vector3(0, 250, 0)), p, { hold: high(sim) });
        assert.ok(fromAbove.some((ev) => ev.type === 'hit' && ev.targetId === e.id), `${where} out of reach from above`);
        const out = new Vector3(Math.cos(t.approach), 0, Math.sin(t.approach));
        const start = new Vector3(t.x, 0, t.z).addScaledVector(out, 130);
        start.y = Math.max(t.level, sim.terrain.surfaceAt(start.x, start.z)) + 25;
        const along = shoot(sim, start, p, { hold: high(sim) });
        assert.ok(along.some((ev) => ev.type === 'hit' && ev.targetId === e.id), `${where} out of reach along the approach`);
      }
    }
  }
});

test("mimics lie away from the sites, and props keep off the pads, the trenches and the networks' lines", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const sim = inRun('desert', 4, seed);
    for (const m of sim.enemies.filter((e) => e.role === 'mimic')) {
      for (const c of sim.sites.flatMap((s) => s.clear)) assert.ok(flatDist(m.flight.position, c) >= c.r + 200, `seed ${seed}: a mimic in a site`);
    }
    for (const p of sim.props) for (const s of sim.sites) {
      for (const pad of s.pads) assert.ok(flatDist(p, pad) >= pad.radius + pad.rim, `seed ${seed}: a ${p.kind} on a pad`);
      for (const [a, b] of [...s.links, ...(s.dome?.relays.map((r) => [r, s.dome]) ?? [])]) {
        const len = flatDist(a, b), k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (len * len)));
        assert.ok(Math.hypot(p.x - a.x - (b.x - a.x) * k, p.z - a.z - (b.z - a.z) * k) >= 8, `seed ${seed}: a ${p.kind} on a trench or a line`);
      }
    }
  }
});

test('an enemy breaking a nova shield never sets off a tank beside the player', () => {
  const sim = inRun('rocky', 6, 1, { loadout: { shield: { id: 'nova', level: 1 } } });
  const tank = sim.structures.find((s) => s.kind === 'tank');
  const hold = topOf(tank).add(new Vector3(0, 10, 0));
  sim.player.dmg.shield = 1;
  assert.ok(sim.player.novaArmed, 'the nova is not armed');
  const events = shoot(sim, hold.clone().add(new Vector3(0, 30, 0)), hold, { damage: 20, owner: 'enemy', hold });
  assert.ok(events.some((e) => e.type === 'burst' && e.kind === 'nova'), 'the nova did not go off');
  assert.equal(tank.hp, tank.hpMax, 'the nova hurt a tank');
});

test("a grinding body never breaks a structure: a leviathan's coil through a tank leaves it standing", () => {
  const sim = inRun('rocky', 6, 1);
  const tank = sim.structures.find((s) => s.alive && s.kind === 'tank');
  const at = tank.spheres[0].pos.clone();
  const coil = sim.spawnEnemy('coil', at.clone());
  // A segment alone (no leviathan comes to a surface) clear of the ground, so only the tank is touched, and still in it.
  at.y = Math.max(at.y, sim.terrain.surfaceAt(at.x, at.z) + coil.radius + 0.5);
  assert.ok(tank.spheres.some((e) => e.pos.distanceTo(at) < e.radius + coil.radius), 'the coil is not in the tank');
  const hold = high(sim);
  for (let i = 0; i < 10; i++) {
    coil.flight.position.copy(at);
    coil.flight.velocity.set(0, 0, 0);
    coil.stun = 1e3;
    sim.player.flight.position.copy(hold);
    sim.step(DT, controls(sim));
  }
  assert.ok(tank.alive, 'the coil ground the tank down');
  assert.equal(tank.hp, tank.hpMax);
  assert.ok(tank.spheres.every((e) => e.alive), "the coil broke one of the tank's spheres");
});

test('no boss comes to a surface, so no boss meets its structures', () => {
  const sim = inRun('rocky', 6, 1);
  assert.ok(sim.structures.length > 0);
  for (const role of ['carrier', 'dreadnought', 'leviathan']) assert.equal(sim.spawnBoss(undefined, role), null, `a ${role} came down`);
  assert.equal(sim.boss, null);
});

test('two of the biggest hives grown to TARGET_GROW stand clear of each other side by side', () => {
  assert.ok(TARGET_GAP >= 2 * ROLE_RADIUS.hive[1] * TARGET_GROW.ground, `${TARGET_GAP} apart`);
});

test('the layouts are pinned: the same seed stands the same kinds of site in the same places', () => {
  // Pinned when the layouts came (ground sites PR 3): each site's kind and centre, rounded, on one seed a biome.
  const pins = {
    'rocky 4': [['network', -1116, -619], ['ridge', 107, 922], ['base', 263, 497]],
    'ice 9': [['spread', -198, 1212], ['base', -526, -203], ['network', 714, -101]],
    'desert 11': [['base', 684, -697], ['network', -83, -686], ['spread', 325, 556]],
    'lava 16': [['islands', -1376, -160], ['spread', -555, -789], ['base', 682, -1121]],
    'ocean 1': [['spread', -962, -426], ['islands', -541, -925], ['camp', 1001, 895]],
    'alien 21': [['spread', 391, -862], ['canyon', 653, 399], ['ridge', 454, 908]],
  };
  for (const [key, want] of Object.entries(pins)) {
    const [biome, seed] = [key.split(' ')[0], Number(key.split(' ')[1])];
    assert.deepEqual(plan(biome, seed).map((s) => [s.kind, Math.round(s.x), Math.round(s.z)]), want, key);
  }
});

test('every required target can be killed, from over it, on every biome: under a dome, once all that powers it is down', () => {
  // A boss-less surface has no way out but its targets (the boss odds design, planet flow), so no layout may leave one
  // out of reach. A player bolt dropped from over each target in turn; a dome over it first dropped by a bolt on each
  // source still standing (a network's relays, a district's generator and its rooftop relays) and its line's drain.
  const drop = (sim, e) => {
    const from = e.flight.position.clone().add(new Vector3(0, e.radius + 30, 0));
    sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -600, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    settle(sim, 20, high(sim));
  };
  for (const biome of BIOMES) for (const sector of [5, 10]) for (const seed of [1, 2, 3]) {
    const sim = inRun(biome, sector, seed), where = `${biome} sector ${sector} seed ${seed}`;
    sim.invincible = true;
    const required = sim.enemies.filter((e) => e.objective && e.alive);
    assert.ok(required.length >= 4, where);
    for (const t of required) {
      if (!t.alive) continue;
      for (const d of sim.domes) {
        if (!d.up || d.lost || flatDist(d.center, t.flight.position) > d.radius) continue;
        for (const id of d.sources.filter((s) => !s.lost).map((s) => s.id)) drop(sim, sim.enemies.find((e) => e.id === id));
        settle(sim, 60, high(sim));
        assert.ok(!d.up, `${where}: a dome stood with every source down`);
      }
      drop(sim, t);
      assert.ok(!t.alive, `${where}: a ${t.role} stood a bolt from over it`);
    }
    assert.equal(sim.objective.left, 0, where);
  }
});
