// Bloom space (the creature expansion, §4): the Bloom holds territory on the route, a crowded, disorderly sector of
// skimmers and the existing creatures arriving in uneven clumps; a planet in it is the alien world (§6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { WILDS } from '../src/gen/terrain.js';
import { planSector } from '../src/gen/scene.js';
import { createRun, routeCards, sectorOptions, surfaceMix } from '../src/sim/run.js';
import { BLOOM_FIELD, bloomIn } from '../src/sim/territory.js';
import { CLUMP_GAP, MAX_ENEMIES, RELAY_GAP, createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DT, controls } from './simkit.js';

const BLOOM = Object.freeze({ kind: 'rival', sides: ['bloom'], wing: 0 });
const HEGEMONY = Object.freeze({ kind: 'rival', sides: ['hegemony'], wing: 0 });

/** A sector-`n` sim held by `territory`, its player invincible and held still at the start. */
const sectorSim = (territory, n = 6, seed = 1, extra = {}) => {
  const sim = createSim({ seed, environment: 'belt', tuning: TUNING_DEFAULTS, sector: { number: n, boss: 'carrier', hull: null, score: 0, slot: 0, territory, ...extra } });
  sim.invincible = true;
  return sim;
};

test("a planet the Bloom holds or borders is the alien world, where it would stand; anywhere else a planet never is", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const wild = planSector(seed, null, { descent: true, sector: 9 }), alien = planSector(seed, null, { descent: true, sector: 9, alien: true });
    const was = wild.planets[wild.descent], is = alien.planets[alien.descent];
    assert.notEqual(was.type, 'alien', `seed ${seed}: an alien world where the Bloom is not`);
    assert.equal(is.type, 'alien', `seed ${seed}`);
    assert.deepEqual({ ...is, type: was.type, colors: was.colors, ground: was.ground }, was, `seed ${seed}: it stands where the planet would, its size`);
    if (was.type !== 'city') assert.ok(WILDS.includes(was.type));
  }
});

test("a route card the Bloom holds or borders, with a planet, descends to the alien world, and the run's surface is it", () => {
  let found = 0;
  for (let seed = 1; seed <= 300 && found < 5; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact'), sector: 8 };
    for (const card of routeCards(run)) {
      if (!card.planet) continue;
      assert.equal(card.biome === 'alien', bloomIn(card.territory), `seed ${seed}: ${card.biome} in ${JSON.stringify(card.territory)}`);
      if (!bloomIn(card.territory)) continue;
      found++;
      const at = { ...run, sector: 9, planet: true, leg: 'surface', territory: card.territory, sectorSeed: card.sectorSeed };
      assert.equal(sectorOptions(at).surface.biome, 'alien');
    }
  }
  assert.ok(found >= 3, `${found} Bloom planets met`);
});

test("Bloom space's field holds BLOOM_FIELD more, and its raider roles (no wave plans them) are the rogues'", () => {
  const sim = sectorSim(BLOOM);
  assert.equal(sim.fieldMax, MAX_ENEMIES + BLOOM_FIELD);
  assert.equal(sim.raiders, 'rogue');
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -300));
  assert.equal(dart.side, 'rogue');
  assert.equal(sim.spawnEnemy('skimmer', new Vector3(0, 0, -400)).side, 'bloom');
  assert.equal(sectorSim(HEGEMONY).raiders, 'hegemony');
});

test("its groups come in clumps: a clumped group arrives CLUMP_GAP after the one before, where a human side's group waits a relay's gap at least", () => {
  const gaps = (territory) => {
    const out = [];
    for (let seed = 1; seed <= 6; seed++) {
      const sim = sectorSim(territory, 6, seed);
      let last = null;
      for (let i = 0; i < Math.round(25 / DT); i++) {
        sim.player.flight.position.set(0, 0, 0);
        sim.player.flight.velocity.set(0, 0, 0);
        sim.step(DT, controls(sim));
        const spawned = sim.drainEvents().some((e) => e.type === 'spawn' && e.ship.wave === 0);
        if (spawned) {
          if (last !== null) out.push(sim.time - last);
          last = sim.time;
        }
        if (sim.waveIndex > 0) break;
      }
    }
    return out;
  };
  const bloom = gaps(BLOOM), rival = gaps(HEGEMONY);
  assert.ok(bloom.some((g) => Math.abs(g - CLUMP_GAP) < 2 * DT), `Bloom gaps ${bloom.map((g) => g.toFixed(2))}`);
  assert.ok(rival.every((g) => g >= RELAY_GAP[0] - 2 * DT), `a human side's gaps (a relay's the shortest) ${rival.map((g) => g.toFixed(2))}`);
});

test("an alien world's fliers in Bloom space are the Bloom's: skimmers and creatures, never a raider", () => {
  const mix = surfaceMix(8, 'belt', 'alien', BLOOM);
  assert.ok(mix.some(([r]) => r === 'skimmer'));
  assert.ok(!mix.some(([r]) => ['dart', 'strafer', 'gunboat'].includes(r)));
  assert.ok(surfaceMix(8, 'belt', 'alien', HEGEMONY).some(([r]) => r === 'dart'));
});
