// Planet flow variants (docs/superpowers/specs/2026-12-07-boss-odds-design.md §4, PR 2): each planet card draws its
// flow on its own boss odds stream after its boss draw: straight down from orbit, or 1–3 space waves capped under an
// ordinary sector's; with no boss the sector ends on its surface, a gate opening over the ground.
import { FRONT_WAVES } from '../src/sim/fronts.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import {
  BOSS_ODDS, BOSSLESS_MAX, PLANET_STRAIGHT_DOWN, PLANET_WAVES, WAVE_TWISTS, advanceRun, createRun, curveAfter, isOrdinary,
  planWaves, routeCards, sectorOptions, waveCount,
} from '../src/sim/run.js';
import { GATE_CLEAR, GATE_RADIUS, SURFACE_BONUS, createSim } from '../src/sim/world.js';
import { createRng, hashSeed } from '../src/core/rng.js';
import { ATMOSPHERE_SHELL, environmentOf } from '../src/gen/scene.js';
import { SURFACE } from '../src/gen/terrain.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { DT, controls } from './simkit.js';

/** A stand-in for a finished sector's sim: only the fields the run reads. */
const leaving = (run) => ({
  score: 1200, kills: 5, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {},
  plan: { environment: environmentOf(run.sectorSeed) }, scan: 0, wing: [], beacon: null, ship: BASE_SHIP,
  player: { dmg: { hull: 30, hullMax: 100 }, secondaries: [{ slot: 0 }], selected: 0, consumables: [], pick: 0, overcharge: 0 },
});

/** Every draw of many runs (a planet card picked whenever one is offered, else each in turn), sectors 2 to 14. */
const ALL = (() => {
  const out = [];
  for (const side of [null, 'compact', 'hegemony']) {
    for (let seed = 1; seed <= 60; seed++) {
      let run = { ...createRun(seed, [], 'wayfarer', side, {}, side ? 0 : null), rogueOffered: true }; // rogue space has a flow of its own (roguecard.test.js)
      for (let k = 2; k <= 14; k++) {
        const cards = routeCards(run);
        out.push({ run, cards });
        run = advanceRun(run, leaving(run), cards[(seed + k) % cards.length]);
      }
    }
  }
  return out;
})();

/**
 * Whether a planet card's twist must be met in its space (so it never goes straight down): one that needs a space
 * wave, and an ion storm on a card with no boss (with one it storms the orbit leg).
 */
const needsSpace = (c) => WAVE_TWISTS.includes(c.twist) || (c.twist === 'ion' && !c.boss);

/** Card `index`'s flow as its own stream draws it: its boss, then straight down, then a count of waves. */
function flowOf(run, index) {
  const r = createRng(hashSeed(run.seed, 'boss odds', run.sector + 1, run.route.join('.'), index));
  r.chance(BOSS_ODDS);
  const down = r.chance(PLANET_STRAIGHT_DOWN), u = r.next();
  let n = 0, sum = 0;
  for (const [count, p] of Object.entries(PLANET_WAVES)) {
    sum += p;
    n = Number(count);
    if (u < sum) break;
  }
  return { down, n };
}

test("the flow's numbers are the spec's: a quarter straight down, else 1–3 waves at a half, 0.3 and 0.2", () => {
  assert.equal(PLANET_STRAIGHT_DOWN, 0.25);
  assert.deepEqual(PLANET_WAVES, { 1: 0.5, 2: 0.3, 3: 0.2 });
  assert.deepEqual([...WAVE_TWISTS].sort(), ['ambush', 'bounty', 'elite', 'salvage']);
});

test('a planet card draws its flow on its own stream after its boss draw, capped at an ordinary sector less one wave; any other card has none', () => {
  let planets = 0;
  for (const { run, cards } of ALL) {
    const cap = waveCount(curveAfter(run)) - 1;
    for (const c of cards) {
      if (!c.planet) {
        assert.equal(c.spaceWaves, null, 'no flow off a planet');
        continue;
      }
      planets++;
      if (c.front) { assert.equal(c.spaceWaves, FRONT_WAVES); continue; } // a battle on its ground: always a real fight above
      const { down, n } = flowOf(run, c.index);
      const want = down && !needsSpace(c) ? 0 : Math.min(n, cap);
      assert.equal(c.spaceWaves, want, `seed ${run.seed} sector ${run.sector + 1} card ${c.index}`);
      assert.ok(c.spaceWaves <= cap, 'never past the cap');
    }
  }
  assert.ok(planets > 300, `${planets} planet cards`);
});

test('the cap: sector 3 flies at most 2 space waves, sector 4 on at most 3', () => {
  assert.equal(waveCount(3) - 1, 2);
  assert.equal(waveCount(4) - 1, 3);
  const seen = { 3: new Set(), 6: new Set() };
  for (const { run, cards } of ALL) {
    const k = run.sector + 1;
    for (const c of cards.filter((x) => x.planet)) {
      if (k === 3) assert.ok(c.spaceWaves <= 2, `sector 3: ${c.spaceWaves}`);
      if (seen[k]) seen[k].add(c.spaceWaves);
    }
  }
  assert.deepEqual([...seen[3]].sort(), [0, 1, 2]);
  assert.deepEqual([...seen[6]].sort(), [0, 1, 2, 3]);
});

test("a card whose twist needs its space (an elite wave, a bounty's ace, an ambush, a salvage field; an ion storm with no orbit boss to storm) never opens straight down", () => {
  let met = 0, ion = 0;
  for (const { cards } of ALL) {
    for (const c of cards.filter((x) => x.planet && x.twist === 'ion' && x.boss)) if (c.spaceWaves === 0) ion++;
    for (const c of cards.filter((x) => x.planet && needsSpace(x))) {
      met++;
      assert.ok(c.spaceWaves >= 1, `${c.twist}: ${c.spaceWaves}`);
    }
  }
  assert.ok(met > 10, `${met} such cards`);
  assert.ok(ion > 0, 'an ion storm with a boss still goes straight down, storming the orbit leg');
});

test('about a quarter of planet cards open straight down; the rest fly about as many 1, 2 and 3 wave openings as the odds say', () => {
  const counts = [0, 0, 0, 0];
  for (const { run, cards } of ALL) {
    if (run.sector + 1 < 4) continue; // past sector 3's cap
    for (const c of cards.filter((x) => x.planet && !x.front && !needsSpace(x))) counts[c.spaceWaves]++;
  }
  const total = counts.reduce((a, b) => a + b, 0);
  assert.ok(counts[0] / total > 0.18 && counts[0] / total < 0.32, `${counts[0]} of ${total} straight down`);
  const waved = total - counts[0];
  assert.ok(counts[1] / waved > 0.42 && counts[1] / waved < 0.58, `${counts[1]} of ${waved} one wave`);
  assert.ok(counts[3] / waved > 0.13 && counts[3] / waved < 0.27, `${counts[3]} of ${waved} three waves`);
});

test('a planet card keeps its boss only as any ordinary card does (PR 1\'s overrule lifted): about half are boss-less', () => {
  let planets = 0, bossless = 0;
  for (const { run, cards } of ALL) {
    const due = run.bossless >= BOSSLESS_MAX;
    for (const c of cards.filter((x) => x.planet && !x.front)) {
      assert.ok(isOrdinary(c));
      planets++;
      if (!c.boss) bossless++;
      if (due) assert.ok(c.boss, 'the streak keeps a planet card\'s boss too');
    }
  }
  assert.ok(bossless / planets > 0.35 && bossless / planets < 0.6, `${bossless} of ${planets}`);
});

test('the flow reaches the sim: the run carries the card\'s spaceWaves, sectorOptions passes it, and a run made without it flies one wave', () => {
  const { run, cards } = ALL.find(({ cards: cs }) => cs.some((c) => c.planet && c.spaceWaves === 2));
  const card = cards.find((c) => c.planet && c.spaceWaves === 2);
  const next = advanceRun(run, leaving(run), card);
  assert.equal(next.spaceWaves, 2);
  assert.equal(sectorOptions(next).sector.spaceWaves, 2);
  assert.equal(sectorOptions({ ...next, spaceWaves: undefined }).sector.spaceWaves, 1, 'a planet run without one: as before');
  assert.equal(sectorOptions({ ...next, planet: false }).sector.spaceWaves, null, 'none off a planet');
  assert.equal(createRun(4).spaceWaves, null);
  const plain = cards.find((c) => !c.planet);
  if (plain) assert.equal(advanceRun(run, leaving(run), plain).spaceWaves, null);
  const bossless = ALL.flatMap(({ run: r, cards: cs }) => cs.filter((c) => c.planet && !c.boss && !c.front).map((c) => ({ r, c })))[0];
  assert.equal(advanceRun({ ...bossless.r, bossless: 0 }, leaving(bossless.r), bossless.c).bossless, 1, 'a boss-less planet sector counts toward the streak');
});

test('waveCount and planWaves take a planet sector\'s spaceWaves: that many waves, the first of the sector\'s own sizes, no finale', () => {
  for (const s of [3, 6, 11]) {
    for (const n of [0, 1, 2, 3]) {
      assert.equal(waveCount(s, { spaceWaves: n }), n);
      const waves = planWaves(createRng(s).fork('waves'), s, 'belt', { spaceWaves: n });
      assert.equal(waves.length, n);
    }
    assert.equal(waveCount(s, { spaceWaves: null }), waveCount(s));
  }
  assert.equal(planWaves(createRng(2), 6, 'belt', { spaceWaves: 0, twist: 'bounty' }).length, 0, 'a bounty with no wave plans none, safely');
});

// The sim.
const SECTOR = { number: 6, boss: null, hull: null, score: 0, slot: 0, planet: true };

test('straight down: the sector opens in orbit outside the atmosphere with the descent open, no waves and no boss warning; diving in ends the leg', () => {
  const sim = createSim({ seed: 21, sector: { ...SECTOR, boss: 'carrier', stage: 'space', spaceWaves: 0 } });
  sim.invincible = true;
  assert.equal(sim.phase, 'descend');
  assert.equal(sim.waveTotal, 0);
  const p = sim.plan.planets[sim.plan.descent], center = new Vector3(...p.pos), f = sim.player.flight;
  const gap = f.position.distanceTo(center) - p.radius * ATMOSPHERE_SHELL;
  assert.ok(gap > 0 && gap < 100, `${gap} outside the atmosphere`);
  assert.ok(f.position.length() < sim.plan.arena, 'inside the arena');
  const events = [];
  for (let i = 0; i < 60; i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.ok(!events.some((e) => e.type === 'bossWarning' || e.type === 'waveStart' || e.type === 'atmosphere'), 'it does not dive in on its own');
  const out = f.position.clone().sub(center).normalize();
  f.position.copy(center).addScaledVector(out, p.radius * (ATMOSPHERE_SHELL + 0.02));
  f.quaternion.setFromRotationMatrix(new Matrix4().lookAt(f.position, center, new Vector3(0, 1, 0)));
  for (let i = 0; i < 180 && !events.some((e) => e.type === 'atmosphere'); i++) {
    f.velocity.copy(out).multiplyScalar(-80);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.deepEqual(events.filter((e) => e.type === 'atmosphere').map((e) => e.entering), [true]);
});

test('a planet sector of n space waves flies n waves, then the descent opens', () => {
  for (const n of [2, 3]) {
    const sim = createSim({ seed: 22, sector: { ...SECTOR, boss: 'carrier', stage: 'space', spaceWaves: n } });
    sim.invincible = true;
    assert.equal(sim.phase, 'arrive');
    assert.equal(sim.waveTotal, n);
    const starts = [];
    for (let i = 0; i < 60 * 240 && sim.phase !== 'descend'; i++) {
      if (sim.phase === 'wave') sim.skipWave();
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) if (e.type === 'waveStart') starts.push(e.index);
    }
    assert.equal(sim.phase, 'descend', `${n} waves`);
    assert.deepEqual(starts, Array.from({ length: n }, (_, i) => i));
  }
});

/** A boss-less planet sector's surface leg in sector 6 (its ending), invincible. */
const surfaceEnd = (seed = 23, boss = null) => {
  const sim = createSim({ seed, sector: { ...SECTOR, boss, stage: 'surface', spaceWaves: 1 }, surface: { biome: 'desert', ground: null } });
  sim.invincible = true;
  return sim;
};

test('only a boss-less planet sector ends on its surface', () => {
  assert.equal(surfaceEnd().endsOnSurface, true);
  assert.equal(surfaceEnd(23, 'carrier').endsOnSurface, false);
  assert.equal(createSim({ seed: 3, sector: { ...SECTOR, boss: null, planet: false } }).endsOnSurface, false, 'a boss-less ordinary sector ends on its finale');
  assert.equal(createSim({ seed: 3, sector: { ...SECTOR, boss: null, stage: 'space' } }).endsOnSurface, true, 'every leg of it knows');
});

test('on a boss-less surface the ceiling turns you back as the arena\'s edge does: climbing past it never leaves the leg', () => {
  const sim = surfaceEnd(), f = sim.player.flight;
  const events = [];
  for (let i = 0; i < 90; i++) {
    f.position.set(0, sim.terrain.ceiling + 5, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.ok(!events.some((e) => e.type === 'atmosphere'), 'it left by the ceiling');
  assert.deepEqual(events.filter((e) => e.type === 'boundary').map((e) => e.inside), [false]);
  assert.ok(sim.player.outside);
  assert.equal(sim.phase, 'surface');
});

test('a boss sector\'s surface is still left by its ceiling', () => {
  const sim = surfaceEnd(23, 'carrier'), f = sim.player.flight;
  const events = [];
  for (let i = 0; i < 10; i++) {
    f.position.set(0, sim.terrain.ceiling + 5, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.deepEqual(events.filter((e) => e.type === 'atmosphere').map((e) => e.entering), [false]);
});

/** Every required ground target of `sim` destroyed by the player's fire. */
function clearTargets(sim) {
  const events = [];
  for (let i = 0; i < 60 * 60 && !sim.gate; i++) {
    if (i % 15 === 0) {
      for (const e of sim.enemies) {
        if (!e.alive || !e.objective) continue;
        const from = e.flight.position.clone().add(new Vector3(0, e.radius + 3, 0));
        sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
      }
    }
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

test('the last ground target down clears a boss-less planet sector: the surface bonus, the clear with no boss pay, the supply drop and a gate in the air over the ground', () => {
  const sim = surfaceEnd();
  assert.ok(sim.objective && sim.objective.total > 0);
  const events = clearTargets(sim);
  const types = events.map((e) => e.type);
  assert.ok(types.includes('objectiveDone'));
  const clear = events.find((e) => e.type === 'sectorClear');
  assert.ok(clear, 'never cleared');
  assert.equal(clear.boss, 0);
  assert.equal(clear.role, null);
  assert.equal(clear.surface, SURFACE_BONUS * 6, 'the clear says the surface bonus too (its own line is overwritten)');
  assert.ok(types.indexOf('objectiveDone') < types.indexOf('sectorClear'), 'the surface bonus first');
  assert.ok(events.some((e) => e.type === 'supply' && e.from === 'boss'), 'no supply drop');
  assert.ok(!types.includes('bossWarning'));
  assert.ok(sim.cleared);
  assert.equal(sim.phase, 'gate');
  const { pos } = sim.gate;
  assert.ok(Math.abs(pos.x) < SURFACE.half && Math.abs(pos.z) < SURFACE.half, 'inside the square');
  assert.ok(pos.y - sim.terrain.surfaceAt(pos.x, pos.z) >= GATE_RADIUS + GATE_CLEAR - 1e-6, 'clear of the ground');
  assert.ok(pos.y <= sim.terrain.ceiling - GATE_RADIUS, 'under the ceiling');
  // Through it: the sector warps out.
  const f = sim.player.flight, { normal } = sim.gate;
  f.position.copy(pos).addScaledVector(normal, -6);
  let warped = false;
  for (let i = 0; i < 120 && !warped; i++) {
    f.velocity.copy(normal).multiplyScalar(60);
    sim.step(DT, controls(sim));
    warped = sim.drainEvents().some((e) => e.type === 'warp');
  }
  assert.ok(warped, 'never warped');
});

test('a boss-less surface planned with no targets clears as you arrive', () => {
  const sim = surfaceEnd();
  sim.objective = null; // none planned
  const events = [];
  for (let i = 0; i < 5; i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  const clear = events.find((e) => e.type === 'sectorClear');
  assert.ok(clear);
  assert.equal(clear.surface, 0, 'no targets, no surface bonus');
  assert.ok(sim.gate);
});

test('a boss sector\'s surface never clears on its targets: the climb and the orbit boss still end it', () => {
  const sim = surfaceEnd(23, 'carrier');
  const events = clearTargets(sim);
  assert.ok(events.some((e) => e.type === 'objectiveDone'));
  assert.ok(!events.some((e) => e.type === 'sectorClear'));
  assert.equal(sim.gate, null);
  assert.ok(!sim.cleared);
});
