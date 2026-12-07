// Surface sites: where the required targets stand, the pieces round them, and (in the sim) the structures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { Vector3 } from 'three';
import { GUARD_FROM, PAD_RADIUS, STRUCTURES, TARGET_GAP, TARGET_GROW, groundRole, planSites, structureSpheres } from '../src/gen/sites.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { COMBO_WINDOW } from '../src/sim/world.js';
import { statsFor } from '../src/sim/arsenal.js';
import { DT, controls, flatDist, high, inRun, settle, shoot, topOf } from './simkit.js';

const raw = (biome, seed) => createTerrain(planSurface(seed, biome));
const ROLES = {
  4: ['generator', 'flak', 'generator', 'flak'],
  5: ['generator', 'flak', 'hive', 'generator', 'flak'],
  6: ['generator', 'generator', 'generator', 'generator', 'generator', 'generator'],
};
const angleOff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// Everything standing in a site but its walls, as circles; the walls stand on their own ring outside these.
const every = (site) => [...site.pieces.filter((p) => p.kind !== 'wall').map((p) => ({ ...p, r: STRUCTURES[p.kind].radius })), ...site.guards.map((g) => ({ ...g, r: 10 }))];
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
    assert.deepEqual(sites.flatMap((s) => s.targets.map((t) => t.role)).sort(), ROLES[n].map((r) => groundRole(biome, r)).sort(), where); // a biome's creatures in their roles' places
    for (const s of sites) assert.ok(s.targets.length >= 1 && s.targets.length <= 3, where);
  }
});

test('sites stand apart, clear of the start, inside the field, on ground that a pad levels dry', () => {
  const SLACK = 15; // the ground may rise this much over a pad's limit between the points it is judged on
  for (const biome of BIOMES) for (const seed of [1, 2, 3, 4, 18, 28, 58]) {
    const t = raw(biome, seed), liquid = t.plan.liquid;
    const sites = planSites(t, seed, { roles: ROLES[6], sector: 6, start: { x: 0, z: 0 } });
    const padded = createTerrain(t.plan, sites.map((s) => s.pad));
    assert.equal(sites.length, 3, `${biome} seed ${seed}`);
    for (const [i, s] of sites.entries()) {
      const where = `${biome} seed ${seed} site ${i}`;
      assert.ok(Math.hypot(s.x, s.z) <= 1400 && Math.hypot(s.x, s.z) >= 500, where);
      for (const o of sites.slice(i + 1)) assert.ok(Math.hypot(s.x - o.x, s.z - o.z) >= 250, `${where}: too near another`);
      assert.deepEqual([s.pad.x, s.pad.z, s.pad.radius], [s.x, s.z, PAD_RADIUS]);
      if (liquid) assert.ok(s.pad.level >= liquid.level + 3, `${where}: the pad is at the water`);
      // Judged on points of its own, between any the planner might use: 11 rings of 60, half a step round.
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i <= 11; i++) for (let k = 0; k < (i ? 60 : 1); k++) {
        const a = ((k + 0.5) / 60) * Math.PI * 2, r = (PAD_RADIUS * i) / 11, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
        assert.equal(padded.liquidAt(x, z), null, `${where}: liquid on the pad`);
        assert.ok(Math.abs(padded.heightAt(x, z) - s.pad.level) < 1e-9, `${where}: the pad is not level`);
        lo = Math.min(lo, t.heightAt(x, z)); hi = Math.max(hi, t.heightAt(x, z));
      }
      assert.ok(hi - lo <= 90 + SLACK, `${where}: the ground under the pad varies ${(hi - lo).toFixed(0)}`);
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

test('a site is a nest round hives (every site of an alien world), a camp round generators on rock, sand or lava, else an outpost', () => {
  for (const biome of BIOMES) {
    for (const s of planSites(raw(biome, 2), 2, { roles: ROLES[5], sector: 6, start: { x: 0, z: 0 } })) {
      const roles = s.targets.map((t) => t.role);
      const kind = biome === 'alien' || roles.includes('hive') ? 'nest' : ['rocky', 'desert', 'lava'].includes(biome) && roles.every((r) => r === 'generator') ? 'camp' : 'outpost';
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
    for (const s of planSites(t, 5, { roles: ROLES[5], sector, start: { x: 0, z: 0 } })) assert.equal(s.guards.filter((g) => g.role === 'flak').length, each, `sector ${sector}`);
  }
});

test('sites stand guards only from their sectors, at most three a site, and every defense by sector 7', () => {
  const t = raw('ice', 5), seen = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    for (const sector of [2, 3, 5, 7, 10]) {
      for (const s of planSites(t, seed, { roles: ROLES[5], sector, start: { x: 0, z: 0 } })) {
        assert.ok(s.guards.length <= 3, `seed ${seed} sector ${sector}: ${s.guards.length} guards`);
        for (const g of s.guards) assert.ok(GUARD_FROM[g.role] <= sector, `a ${g.role} at sector ${sector}`);
        if (sector === 2) assert.equal(s.guards.length, 0);
        if (sector === 3) assert.ok(s.guards.every((g) => g.role === 'battery'));
        if (sector === 7) for (const g of s.guards) seen.add(g.role);
      }
    }
  }
  assert.deepEqual([...seen].sort(), ['battery', 'beamtower', 'flak', 'mortar', 'pointdef', 'radar']);
});

test('guards never displace targets, pieces or flak', () => {
  const t = raw('ice', 5);
  for (let seed = 1; seed <= 6; seed++) {
    const plan = (sector) => planSites(t, seed, { roles: ROLES[5], sector, start: { x: 0, z: 0 } });
    const early = plan(4), late = plan(7);
    assert.deepEqual(late.map((s) => s.targets), early.map((s) => s.targets));
    assert.deepEqual(late.map((s) => s.pieces), early.map((s) => s.pieces));
    assert.deepEqual(late.map((s) => s.guards.filter((g) => g.role === 'flak')), early.map((s) => s.guards.filter((g) => g.role === 'flak')));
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
  for (const [biome, seed] of [['rocky', 1], ['ocean', 2], ['ice', 3], ['lava', 4], ['desert', 5]]) {
    const sim = inRun(biome, 9, seed), where = `${biome} seed ${seed}`;
    const required = sim.enemies.filter((e) => e.objective), optional = sim.enemies.filter((e) => e.grounded && !e.objective);
    assert.equal(sim.sites.length, 3, where);
    assert.equal(required.length, 6, where);
    assert.deepEqual(sim.objective, { total: 6, left: 6, done: false }, where);
    for (const t of sim.sites.flatMap((s) => s.targets)) {
      assert.ok(required.some((e) => e.role === t.role && flatDist(e.flight.position, t) < 1e-6), `${where}: no ${t.role} at its spot`);
    }
    const guards = sim.sites.flatMap((s) => s.guards);
    assert.equal(optional.length, guards.length, where);
    assert.equal(optional.filter((e) => e.role === 'flak').length, 6, `${where}: two optional flak a site from sector 9`);
    for (const g of guards) assert.ok(optional.some((e) => e.role === g.role && flatDist(e.flight.position, g) < 1e-6), `${where}: no ${g.role} at its spot`);
  }
});

test("each site's ground is its pad, its structures stand on it, and their spheres are in the obstacle grid", () => {
  const sim = inRun('rocky', 6, 2);
  assert.ok(sim.structures.length > 20);
  for (const site of sim.sites) {
    for (let k = 0; k < 16; k++) {
      const x = site.x + Math.cos((k / 16) * Math.PI * 2) * PAD_RADIUS, z = site.z + Math.sin((k / 16) * Math.PI * 2) * PAD_RADIUS;
      assert.ok(Math.abs(sim.terrain.heightAt(x, z) - site.pad.level) < 1e-9, 'the sim stands on unlevelled ground');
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

test('a player bolt wears a silo down; it pays its points times the combo and keeps the combo running, never raising it', () => {
  const sim = inRun('rocky', 6, 1);
  sim.invincible = true;
  const silo = sim.structures.find((s) => s.kind === 'silo');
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
  const sim = inRun('rocky', 6, 1);
  const tanks = sim.structures.filter((s) => s.kind === 'tank');
  const row = tanks.filter((t) => Math.abs(t.yaw - tanks[0].yaw) < 1e-9 && flatDist(t, tanks[0]) < 50);
  assert.ok(row.length >= 3);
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
    const sim = inRun(biome, 6, 1, { environment });
    sim.invincible = true;
    const cover = sim.structures.find((s) => s.kind === kind);
    assert.ok(cover, `no ${kind}`);
    const events = shoot(sim, topOf(cover).add(new Vector3(0, 40, 0)), new Vector3(cover.x, cover.y, cover.z), { damage: 1e6, hold: high(sim) });
    assert.ok(cover.alive && cover.hp === Infinity, kind);
    assert.ok(!events.some((e) => e.type === 'structureDown'));
    const stop = events.find((e) => e.type === 'hit' && e.targetId === null);
    assert.ok(stop && stop.pos.y > cover.y + STRUCTURES[kind].height - 3, `a bolt went through a ${kind}`);
  }
});

test("the player's flak, missiles and lance damage structures; the enemies' flak does not", () => {
  const sim = inRun('rocky', 6, 1, { loadout: { secondaries: [{ id: 'lance', level: 1 }, null, null] } });
  sim.invincible = true;
  const [mastA, mastB] = sim.structures.filter((s) => s.kind === 'mast');
  const shell = (owner, at) => sim.ordnance.spawn({ kind: 'flak', pos: at, vel: new Vector3(0, -1, 0), damage: 30, blast: 15, fuse: 1, life: DT / 2, owner });
  shell('enemy', new Vector3(mastA.x + 4, mastA.y + 30, mastA.z));
  settle(sim, 2, high(sim));
  assert.equal(mastA.hp, mastA.hpMax, "an enemy's flak burst hurt a mast");
  shell('player', new Vector3(mastB.x + 4, mastB.y + 30, mastB.z));
  settle(sim, 2, high(sim));
  assert.ok(mastB.hp < mastB.hpMax, "the player's flak burst missed a mast");
  const silo = sim.structures.find((s) => s.kind === 'silo');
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

test('every required target can be hit from straight above it and along its open approach', () => {
  for (const biome of BIOMES) for (const seed of [1, 2]) {
    const sim = inRun(biome, 10, seed);
    sim.invincible = true;
    for (const site of sim.sites) {
      for (const t of site.targets) {
        const e = sim.enemies.find((x) => x.objective && flatDist(x.flight.position, t) < 1e-6), p = e.flight.position;
        const where = `${biome} seed ${seed} ${site.kind}: a ${t.role}`;
        e.dmg.hull = e.dmg.hullMax = 1e9;
        const fromAbove = shoot(sim, p.clone().add(new Vector3(0, 250, 0)), p, { hold: high(sim) });
        assert.ok(fromAbove.some((ev) => ev.type === 'hit' && ev.targetId === e.id), `${where} out of reach from above`);
        const out = new Vector3(Math.cos(site.approach), 0, Math.sin(site.approach));
        const start = new Vector3(t.x, 0, t.z).addScaledVector(out, 130);
        start.y = Math.max(site.pad.level, sim.terrain.surfaceAt(start.x, start.z)) + 25;
        const along = shoot(sim, start, p, { hold: high(sim) });
        assert.ok(along.some((ev) => ev.type === 'hit' && ev.targetId === e.id), `${where} out of reach along the approach`);
      }
    }
  }
});

test('mimics lie away from the sites, and props keep off the pads', () => {
  for (const seed of [1, 2, 3, 4]) {
    const sim = inRun('desert', 4, seed);
    for (const m of sim.enemies.filter((e) => e.role === 'mimic')) {
      for (const s of sim.sites) assert.ok(flatDist(m.flight.position, s) >= 350, `seed ${seed}: a mimic in a site`);
    }
    for (const p of sim.props) for (const s of sim.sites) assert.ok(flatDist(p, s) >= PAD_RADIUS + 45, `seed ${seed}: a ${p.kind} on a pad`);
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

test('the grown targets leave the sites where they stood: their centres keep their clearance from the start', () => {
  // Pinned from main before the targets grew (the ground sites design, §1), on seeds whose sites stand near it.
  const before = {
    'ocean 1': [[-537, 89], [-1166, -435], [1007, 894]], 'rocky 4': [[230, 501], [-725, -1139], [-1099, -467]],
    'ice 9': [[-523, -170], [-1151, 405], [-182, 706]], 'desert 11': [[969, 292], [516, -616], [-141, 530]],
    'lava 16': [[290, 456], [-292, 1150], [-1096, -530]], 'alien 21': [[397, -367], [-1305, 277], [-646, -567]],
  };
  for (const [key, spots] of Object.entries(before)) {
    const [biome, seed] = [key.split(' ')[0], Number(key.split(' ')[1])];
    const sites = planSites(raw(biome, seed), seed, { roles: ROLES[5], sector: 6, start: { x: 0, z: 0 } });
    assert.deepEqual(sites.map((s) => [Math.round(s.x), Math.round(s.z)]), spots, key);
  }
});
