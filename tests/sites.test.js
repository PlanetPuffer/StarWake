// Surface sites: where the required targets stand, the pieces round them, and (in the sim) the structures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { PAD_RADIUS, STRUCTURES, planSites, structureSpheres } from '../src/gen/sites.js';

const raw = (biome, seed) => createTerrain(planSurface(seed, biome));
const ROLES = {
  4: ['generator', 'flak', 'generator', 'flak'],
  5: ['generator', 'flak', 'hive', 'generator', 'flak'],
  6: ['generator', 'generator', 'generator', 'generator', 'generator', 'generator'],
};
const angleOff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// Everything standing in a site but its walls, as circles; the walls stand on their own ring outside these.
const every = (site) => [...site.pieces.filter((p) => p.kind !== 'wall').map((p) => ({ ...p, r: STRUCTURES[p.kind].radius })), ...site.flak.map((f) => ({ ...f, r: 8 }))];
const walls = (site) => site.pieces.filter((p) => p.kind === 'wall');

test('the same terrain, seed and roles give the same sites', () => {
  const t = raw('rocky', 3), opts = { roles: ROLES[5], sector: 6, start: { x: 0, z: 0 } };
  assert.deepEqual(planSites(t, 3, opts), planSites(t, 3, opts));
});

test('two sites hold up to four targets and three hold more, every role once, one to three in each', () => {
  for (const biome of BIOMES) for (const seed of [1, 2, 3]) for (const n of [4, 5, 6]) {
    const sites = planSites(raw(biome, seed), seed, { roles: ROLES[n], sector: 6, start: { x: 0, z: 0 } });
    const where = `${biome} seed ${seed}, ${n} targets`;
    assert.equal(sites.length, n <= 4 ? 2 : 3, where);
    assert.deepEqual(sites.flatMap((s) => s.targets.map((t) => t.role)).sort(), [...ROLES[n]].sort(), where);
    for (const s of sites) assert.ok(s.targets.length >= 1 && s.targets.length <= 3, where);
  }
});

test('sites stand apart, clear of the start, inside the field, on ground that a pad levels dry', () => {
  for (const biome of BIOMES) for (const seed of [1, 2, 3, 4, 18, 28]) {
    const t = raw(biome, seed), liquid = t.plan.liquid;
    const sites = planSites(t, seed, { roles: ROLES[6], sector: 6, start: { x: 0, z: 0 } });
    const padded = createTerrain(t.plan, sites.map((s) => s.pad));
    assert.equal(sites.length, 3, `${biome} seed ${seed}`);
    for (const [i, s] of sites.entries()) {
      const where = `${biome} seed ${seed} site ${i}`;
      assert.ok(Math.hypot(s.x, s.z) <= 1400 && Math.hypot(s.x, s.z) >= 500, where);
      for (const o of sites.slice(i + 1)) assert.ok(Math.hypot(s.x - o.x, s.z - o.z) >= 450, `${where}: too near another`);
      assert.deepEqual([s.pad.x, s.pad.z, s.pad.radius], [s.x, s.z, PAD_RADIUS]);
      if (liquid) assert.ok(s.pad.level >= liquid.level + 3, `${where}: the pad is at the water`);
      let lo = Infinity, hi = -Infinity;
      for (const r of [0, 0.5, 1]) for (let k = 0; k < 16; k++) {
        const x = s.x + Math.cos((k / 16) * Math.PI * 2) * PAD_RADIUS * r, z = s.z + Math.sin((k / 16) * Math.PI * 2) * PAD_RADIUS * r;
        assert.equal(padded.liquidAt(x, z), null, `${where}: liquid on the pad`);
        assert.ok(Math.abs(padded.heightAt(x, z) - s.pad.level) < 1e-9, `${where}: the pad is not level`);
        lo = Math.min(lo, t.heightAt(x, z)); hi = Math.max(hi, t.heightAt(x, z));
      }
      assert.ok(hi - lo <= 90, `${where}: the ground under the pad varies ${(hi - lo).toFixed(0)}`);
      if (liquid) assert.ok(hi >= liquid.level + 3, `${where}: the pad stands on no shore`);
    }
  }
});

test('the targets are open: nothing within 40 of one, and nothing in the approach', () => {
  for (const biome of BIOMES) for (const seed of [1, 2, 3]) for (const n of [4, 5, 6]) {
    for (const s of planSites(raw(biome, seed), seed, { roles: ROLES[n], sector: 10, start: { x: 0, z: 0 } })) {
      const where = `${biome} seed ${seed} ${s.kind}`;
      for (const p of every(s)) {
        for (const t of s.targets) assert.ok(Math.hypot(p.x - t.x, p.z - t.z) >= 40 + p.r, `${where}: a ${p.kind ?? 'flak'} ${Math.hypot(p.x - t.x, p.z - t.z).toFixed(0)} from a target`);
        const off = angleOff(Math.atan2(p.z - s.z, p.x - s.x), s.approach), half = Math.asin(Math.min(1, p.r / Math.hypot(p.x - s.x, p.z - s.z)));
        assert.ok(off - half >= (35 * Math.PI) / 180, `${where}: a ${p.kind ?? 'flak'} in the approach`);
      }
      for (const [i, a] of every(s).entries()) {
        for (const b of every(s).slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= a.r + b.r, `${where}: a ${a.kind ?? 'flak'} and a ${b.kind ?? 'flak'} overlap`);
        assert.ok(Math.hypot(a.x - s.x, a.z - s.z) + a.r <= 95 - 4.5, `${where}: a ${a.kind ?? 'flak'} stands in the walls`);
      }
      for (const w of walls(s)) { // a wall's ends stay out of the approach too
        for (const end of [-1, 1]) {
          const x = w.x + Math.cos(w.yaw) * STRUCTURES.wall.radius * end, z = w.z + Math.sin(w.yaw) * STRUCTURES.wall.radius * end;
          assert.ok(angleOff(Math.atan2(z - s.z, x - s.x), s.approach) >= (35 * Math.PI) / 180 - 1e-9, `${where}: a wall in the approach`);
        }
      }
      for (const [i, a] of s.targets.entries()) { // side by side across the approach, so none hides another along it
        for (const b of s.targets.slice(i + 1)) assert.ok(angleOff(Math.atan2(b.z - a.z, b.x - a.x), s.approach + Math.PI / 2) < 1e-6 || angleOff(Math.atan2(b.z - a.z, b.x - a.x), s.approach - Math.PI / 2) < 1e-6, where);
      }
    }
  }
});

test('a site is a nest round hives, a camp round generators on rock, sand or lava, else an outpost', () => {
  for (const biome of BIOMES) {
    for (const s of planSites(raw(biome, 2), 2, { roles: ROLES[5], sector: 6, start: { x: 0, z: 0 } })) {
      const roles = s.targets.map((t) => t.role);
      const kind = roles.includes('hive') ? 'nest' : ['rocky', 'desert', 'lava'].includes(biome) && roles.every((r) => r === 'generator') ? 'camp' : 'outpost';
      assert.equal(s.kind, kind, `${biome}: ${roles}`);
      const kinds = new Set(s.pieces.map((p) => p.kind));
      if (s.kind === 'nest') assert.ok(kinds.has('spire') && kinds.has('pod') && !kinds.has('wall'));
      if (s.kind === 'camp') assert.ok(kinds.has('silo') && kinds.has('tank') && kinds.has('mast') && !kinds.has('wall'));
      if (s.kind === 'outpost') assert.ok(kinds.has('wall') && kinds.has('tank') && kinds.has('bunker'));
    }
  }
});

test('optional flak: none before sector 4, one a site from sector 4, two from sector 9', () => {
  const t = raw('ice', 5);
  for (const [sector, each] of [[2, 0], [3, 0], [4, 1], [8, 1], [9, 2], [14, 2]]) {
    for (const s of planSites(t, 5, { roles: ROLES[5], sector, start: { x: 0, z: 0 } })) assert.equal(s.flak.length, each, `sector ${sector}`);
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
});
