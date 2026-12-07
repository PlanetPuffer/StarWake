// Flying for the Bloom (the creature expansion, §5; PR 4a): its route, its waves and what it never meets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { BLOOM_BORDER_WEIGHT, CREATURE_ROLES, WAVE_WEIGHT, planWaves, waveSize } from '../src/sim/run.js';
import { fillTerritory } from '../src/sim/territory.js';
import { drawMix } from '../src/sim/sectormix.js';
import { createSim } from '../src/sim/world.js';
import { mergeProgress, shipStats } from '../src/sim/progress.js';

const plan = (seed, s, held, you) => planWaves(createRng(seed).fork('waves'), s, 'nebula', {
  territory: held, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), you,
});

test("a Bloom pilot's waves bring no creatures: the field's creatures are its own, and nothing else in the waves changes", () => {
  let dropped = 0;
  for (const slot of ['rival1', 'rival2', 'open']) {
    const held = fillTerritory(slot, 'bloom', 'compact');
    for (let seed = 1; seed <= 12; seed++) {
      const theirs = plan(seed, 12, held, null), yours = plan(seed, 12, held, 'bloom');
      assert.equal(yours.length, theirs.length, 'as many waves');
      yours.forEach((groups, w) => {
        assert.ok(!groups.some((g) => CREATURE_ROLES.has(g.role)), `${slot} seed ${seed}: no creature in wave ${w}`);
        const raiders = theirs[w].filter((g) => !CREATURE_ROLES.has(g.role));
        assert.deepEqual(groups, raiders, 'the same raiders, in the same order: the creatures left out, their room not filled');
        dropped += theirs[w].length - raiders.length;
      });
    }
  }
  assert.ok(dropped > 0, 'the fields had creatures to leave out');
});

// PR 4b: a Bloom pilot's navies' border, the easiest kind it meets (its gunned floor 0.901× at PR 4a's numbers), a
// little fuller, so the Bloom's abilities have room under the floor (see the spec's "Built: PR 4b").
test("a Bloom pilot's navies' border is BLOOM_BORDER_WEIGHT fuller, its raiders filling the room; its other sectors as they were", () => {
  assert.ok(BLOOM_BORDER_WEIGHT > 1 && BLOOM_BORDER_WEIGHT < 1.1);
  const ships = (waves) => waves.map((groups) => groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0)); // each wave's weight
  const border = fillTerritory('border', 'bloom', 'compact');
  for (const s of [7, 9, 12, 15]) {
    for (let seed = 1; seed <= 6; seed++) {
      const waves = planWaves(createRng(seed).fork('waves'), s, 'nebula', { territory: border, sideRng: createRng(seed).fork('wave sides'), you: 'bloom' });
      assert.deepEqual(ships(waves), waves.map((_, w) => Math.round(BLOOM_BORDER_WEIGHT * waveSize(s, w))), `sector ${s} seed ${seed}`);
      assert.ok(!waves.flat().some((g) => CREATURE_ROLES.has(g.role)));
    }
  }
  for (const slot of ['rival1', 'rival2', 'open']) {
    const held = fillTerritory(slot, 'bloom', 'compact');
    const yours = planWaves(createRng(3).fork('waves'), 12, 'nebula', { territory: held, sideRng: createRng(3).fork('wave sides'), you: 'bloom' });
    const theirs = planWaves(createRng(3).fork('waves'), 12, 'nebula', { territory: held, sideRng: createRng(3).fork('wave sides') });
    assert.deepEqual(yours, theirs.map((groups) => groups.filter((g) => !CREATURE_ROLES.has(g.role))), `${slot}: only the creatures left out`);
  }
  const theirs = planWaves(createRng(3).fork('waves'), 12, 'nebula', { territory: border, sideRng: createRng(3).fork('wave sides') });
  assert.deepEqual(ships(theirs), theirs.map((_, w) => waveSize(12, w)), "an unaligned pilot's border as it was");
});

test('a Bloom pilot meets the navies\' space, their border and open space; never a squadron, objective or fleet battle; never Bloom space', () => {
  assert.deepEqual(['rival1', 'rival2', 'border', 'open'].map((slot) => fillTerritory(slot, 'bloom', 'compact')), [
    { kind: 'rival', sides: ['compact'] }, { kind: 'rival', sides: ['hegemony'] }, { kind: 'border', sides: ['compact', 'hegemony'] }, { kind: 'open', sides: ['rogue'] },
  ]);
  for (let seed = 1; seed <= 200; seed++) for (const line of [-3, 0, 3]) assert.equal(drawMix(createRng(seed), 'bloom', 9, line).kind, 'solo');
});

test('no distress call comes to a Bloom pilot: the Bloom flies no freighters', () => {
  const ship = (side) => shipStats(mergeProgress({ side }, 0));
  const sector = { number: 6, boss: 'carrier', planet: false, territory: fillTerritory('open', 'bloom', 'compact') };
  const sim = (side) => createSim({ seed: 3, environment: 'belt', ship: ship(side), sector });
  assert.equal(sim('bloom').callDistress(), null);
  assert.ok(sim('compact').callDistress(), 'a navy pilot gets one');
});

// ---- The review's findings (PR 4a) ----

test("a standing relay never calls a Bloom pilot's own creature, so every wave ends once its raiders are down", async () => {
  const { Vector3 } = await import('three');
  const { ROLE_STATS } = await import('../src/sim/ai.js');
  const { DT, controls } = await import('./simkit.js');
  const ship = shipStats(mergeProgress({ side: 'bloom' }, 0));
  for (const [environment, seed] of [['belt', 1], ['nebula', 6], ['wrecks', 2], ['corona', 3]]) {
    const sim = createSim({ seed, environment, ship, sector: { number: 9, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null, planet: false, territory: fillTerritory('open', 'bloom', 'compact') } });
    sim.invincible = true;
    sim.spawnEnemy('relay', new Vector3(0, 0, -600));
    sim.phaseTimer = 0;
    for (let i = 0; i < 60 * 120 && sim.phase !== 'breather'; i++) {
      for (const e of sim.enemies) if (!ROLE_STATS[e.role].moored && !e.friendly) e.alive = false;
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      sim.drainEvents();
    }
    assert.equal(sim.phase, 'breather', `${environment} ${seed}: the first wave ended`);
    assert.ok(!sim.enemies.some((e) => e.alive && CREATURE_ROLES.has(e.role)), 'no creature came');
  }
});

test("no creature flies on a Bloom pilot's surfaces: their fliers are the holder's", async () => {
  const { surfaceMix } = await import('../src/sim/run.js');
  for (const biome of ['alien', 'ice', 'rocky', 'ocean']) {
    const mix = surfaceMix(9, 'nebula', biome, fillTerritory('rival1', 'bloom', 'compact'), 'bloom');
    assert.ok(mix.length > 0 && !mix.some(([role]) => CREATURE_ROLES.has(role)), biome);
    assert.ok(surfaceMix(9, 'nebula', biome, fillTerritory('rival1', null, 'compact')).some(([role]) => CREATURE_ROLES.has(role)), `${biome}: an unaligned pilot's has creatures`);
  }
});

test("a fused wingman keeps its toughness across a planet's legs", async () => {
  const { createRun, foldLeg, sectorOptions } = await import('../src/sim/run.js');
  const { DT, controls } = await import('./simkit.js');
  const ship = shipStats(mergeProgress({ side: 'bloom' }, 0));
  let run = { ...createRun(5, [], 'wayfarer', 'bloom'), sector: 4, environment: 'belt', planet: true, leg: 'space', sectorSeed: 777 };
  let sim = createSim({ ...sectorOptions(run), ship });
  sim.invincible = true;
  sim.callBeacon();
  for (let i = 0; i < 120; i++) sim.step(DT, controls(sim));
  const tough = (s) => s.wing.filter((w) => w.alive).map((w) => Math.round(w.dmg.hull + w.dmg.flesh + w.dmg.shield));
  const before = tough(sim);
  assert.ok(before.length > 0);
  for (const leg of ['surface', 'orbit']) {
    run = foldLeg(run, sim, leg);
    sim = createSim({ ...sectorOptions(run), ship });
    sim.invincible = true;
    for (let i = 0; i < 120; i++) sim.step(DT, controls(sim));
    assert.deepEqual(tough(sim), before, `after the ${leg} leg`);
  }
});

test("a fenced Bloom ship (a boss's brood, a hive's spores) never wears the ally mark for a Bloom pilot", async () => {
  const { SIDE_MARKS, markOf } = await import('../src/ui/sidemarks.js');
  const sim = { boss: null, player: { side: 'bloom' } };
  assert.equal(markOf({ side: 'bloom', fenced: true }, sim), SIDE_MARKS.bloom);
  assert.equal(markOf({ side: 'bloom', fenced: false }, sim), SIDE_MARKS.ally);
});

test('a hit on your flesh ends a flawless sector, as one on the hull does', async () => {
  const { Vector3 } = await import('three');
  const sim = createSim({ seed: 5, environment: 'belt', ship: shipStats(mergeProgress({ side: 'bloom' }, 0)) });
  sim.player.dmg.shield = 0;
  sim.flawless = true;
  sim.hurtPlayer?.(5) ?? sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 4, 0)), vel: new Vector3(0, -600, 0), damage: 5, owner: 'enemy', life: 0.1, radius: 0.6, damageKind: 'acid' });
  const { DT, controls, run } = await import('./simkit.js');
  run(sim, DT * 2, () => controls(sim));
  assert.ok(sim.player.dmg.flesh < sim.player.dmg.fleshMax, 'the flesh took it');
  assert.equal(sim.player.dmg.hull, sim.player.dmg.hullMax, 'not the hull');
  assert.equal(sim.flawless, false);
});
