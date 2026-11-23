import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  sectorSeed, waveCount, waveSize, difficulty, roleMix, planWaves, createRun, advanceRun, endRun, mergeSummary, WAVE_WEIGHT,
  isPlanetSector, foldLeg, sectorOptions,
} from '../src/sim/run.js';
import { environmentOf, planSector } from '../src/gen/scene.js';
import { createRng } from '../src/core/rng.js';
import { startingProgress } from '../src/sim/progress.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;

/** A stand-in for a finished sector's sim: only the fields the run reads. */
const sectorSim = (over = {}) => ({
  score: 1200, kills: 5, cleared: true, chips: 25, defeated: {}, plan: { environment: 'belt' },
  player: { dmg: { hull: 30, hullMax: 100 }, secondaries: [{ slot: 0 }, { slot: 1 }], selected: 1 },
  ...over,
});

test('sector 1 is a belt, and a run is reproducible from its seed', () => {
  for (let s = 1; s <= 30; s++) assert.equal(environmentOf(sectorSeed(s, 1, null)), 'belt', `run ${s}`);
  assert.equal(sectorSeed(9, 4, 'nebula'), sectorSeed(9, 4, 'nebula'));
  assert.notEqual(sectorSeed(9, 2, 'belt'), sectorSeed(10, 2, 'belt'), 'different runs, different sectors');
});

test('no environment repeats back to back', () => {
  const seen = new Set();
  for (let run = 1; run <= 50; run++) {
    let prev = null;
    for (let k = 1; k <= 8; k++) {
      const env = environmentOf(sectorSeed(run, k, prev));
      assert.notEqual(env, prev, `run ${run} sector ${k}`);
      seen.add(env);
      prev = env;
    }
  }
  assert.equal(seen.size, 5, 'every environment comes up');
});

test('wave counts and sizes follow the spec', () => {
  assert.deepEqual([1, 2, 3, 4, 9].map(waveCount), [2, 3, 3, 4, 4]);
  assert.equal(waveSize(1, 0), 4);
  assert.equal(waveSize(1, 1), 6);
  assert.equal(waveSize(2, 2), 8); // 4 + 1.2 + 3 = 8.2
  assert.equal(waveSize(3, 1), 8); // 4 + 2.4 + 1.5 = 7.9
  assert.equal(waveSize(20, 3), 18, 'capped at 18');
});

test('wave plans', () => {
  let rammers = 0;
  for (let s = 1; s <= 6; s++) {
    for (let seed = 1; seed <= 20; seed++) {
      const waves = planWaves(createRng(seed), s);
      assert.equal(waves.length, waveCount(s));
      waves.forEach((groups, w) => {
        assert.equal(groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0), waveSize(s, w), `sector ${s} wave ${w}`);
        for (const g of groups) {
          if (g.role === 'dart') assert.ok(g.count >= 1 && g.count <= 3, `dart pack of ${g.count}`);
          else assert.equal(g.count, 1, g.role);
          if (s === 1) assert.ok(g.role === 'dart' || g.role === 'strafer', g.role);
          if (g.role === 'rammer') rammers++;
        }
      });
    }
  }
  assert.ok(rammers > 0, 'rammers fly from sector 2');
  assert.deepEqual(planWaves(createRng(4), 3), planWaves(createRng(4), 3));
  assert.deepEqual(roleMix(1), [['dart', 0.6], ['strafer', 0.4]]);
});

test('the raiders join by sector: minelayers from 2, snipers and frigates from 3, shield drones and gunboats from 4', () => {
  const roles = (s) => roleMix(s).map(([r]) => r);
  assert.deepEqual(roles(1), ['dart', 'strafer']);
  assert.deepEqual(roles(2), ['dart', 'strafer', 'rammer', 'minelayer']);
  assert.deepEqual(roles(3), ['dart', 'strafer', 'rammer', 'minelayer', 'sniper', 'frigate']);
  for (const s of [4, 9]) assert.deepEqual(roles(s), ['dart', 'strafer', 'rammer', 'minelayer', 'sniper', 'frigate', 'shielder', 'gunboat']);
  for (let s = 1; s <= 5; s++) assert.ok(Math.abs(roleMix(s).reduce((n, [, p]) => n + p, 0) - 1) < 1e-9, `sector ${s} odds sum to 1`);
});

test('a wave holds at most 1 gunboat, 1 shield drone, 2 snipers and 2 frigates, and a gunboat counts as two', () => {
  const caps = { gunboat: 1, shielder: 1, sniper: 2, frigate: 2 };
  const seen = {};
  for (let s = 3; s <= 8; s++) for (let seed = 1; seed <= 40; seed++) {
    for (const groups of planWaves(createRng(seed), s)) {
      const n = {};
      for (const g of groups) n[g.role] = (n[g.role] ?? 0) + g.count;
      for (const [role, cap] of Object.entries(caps)) assert.ok((n[role] ?? 0) <= cap, `sector ${s}: ${n[role]} ${role}s in a wave`);
      for (const role of Object.keys(n)) seen[role] = true;
    }
  }
  for (const role of ['minelayer', 'sniper', 'frigate', 'shielder', 'gunboat']) assert.ok(seen[role], `${role} never flies`);
  assert.equal(WAVE_WEIGHT.gunboat, 2);
});

test('sector 1\'s waves are exactly as before the raiders came', () => {
  assert.deepEqual([3, 7, 11].map((s) => planWaves(createRng(s), 1)), [
    [[{ role: 'strafer', count: 1 }, { role: 'dart', count: 3 }], [{ role: 'dart', count: 3 }, { role: 'dart', count: 3 }]],
    [[{ role: 'dart', count: 3 }, { role: 'dart', count: 1 }], [{ role: 'strafer', count: 1 }, { role: 'strafer', count: 1 }, { role: 'dart', count: 3 }, { role: 'dart', count: 1 }]],
    [[{ role: 'dart', count: 3 }, { role: 'dart', count: 1 }], [{ role: 'strafer', count: 1 }, { role: 'dart', count: 3 }, { role: 'strafer', count: 1 }, { role: 'dart', count: 1 }]],
  ]);
});

test('from sector 2 the environment adds its creatures, shrinking the raiders to make room; sector 1 has none', () => {
  const odds = (s, env) => Object.fromEntries(roleMix(s, env));
  assert.deepEqual(roleMix(1, 'nebula'), roleMix(1), 'sector 1: darts and strafers, whatever the field');
  const nebula = odds(3, 'nebula');
  assert.equal(nebula.jelly, 0.25);
  assert.equal(nebula.leech, 0.15);
  assert.ok(Math.abs(nebula.dart - 0.35 * 0.6) < 1e-9, 'the raiders take the other 60%');
  assert.equal(odds(2, 'belt').mimic, 0.1);
  assert.deepEqual([odds(4, 'wrecks').leech, odds(4, 'wrecks').mimic], [0.2, 0.1]);
  assert.equal(odds(2, 'ringed').leech, 0.08);
  assert.equal(odds(2, 'corona').jelly, 0.08);
  for (const env of ['belt', 'ringed', 'corona', 'nebula', 'wrecks']) for (let s = 1; s <= 5; s++) {
    assert.ok(Math.abs(roleMix(s, env).reduce((n, [, p]) => n + p, 0) - 1) < 1e-9, `${env} sector ${s} odds sum to 1`);
  }
  assert.deepEqual(roleMix(3), roleMix(3, null), 'no field: raiders only');
});

test('a wave holds at most 2 mimics, 2 jellies and 3 leeches, and nebula waves meet creatures', () => {
  const caps = { mimic: 2, jelly: 2, leech: 3 };
  const seen = {};
  for (const env of ['nebula', 'wrecks', 'belt']) for (let s = 2; s <= 6; s++) for (let seed = 1; seed <= 30; seed++) {
    for (const groups of planWaves(createRng(seed), s, env)) {
      const n = {};
      for (const g of groups) n[g.role] = (n[g.role] ?? 0) + g.count;
      for (const [role, cap] of Object.entries(caps)) assert.ok((n[role] ?? 0) <= cap, `${env} sector ${s}: ${n[role]} ${role}s in a wave`);
      for (const role of Object.keys(n)) seen[role] = true;
    }
  }
  for (const role of Object.keys(caps)) assert.ok(seen[role], `${role} never comes`);
});

test('difficulty grows linearly and caps', () => {
  assert.deepEqual(difficulty(1), { hull: 1, damage: 1 });
  const d2 = difficulty(2);
  assert.ok(near(d2.hull, 1.12) && near(d2.damage, 1.06), JSON.stringify(d2));
  assert.equal(difficulty(14).hull, 2.5);
  assert.equal(difficulty(40).hull, 2.5);
  assert.equal(difficulty(20).damage, 2);
});

test('advanceRun carries score, kills and hull with the 20% repair, and counts only cleared sectors', () => {
  const run = createRun(42);
  assert.deepEqual(run, {
    seed: 42, sector: 1, environment: null, score: 0, kills: 0, sectorsCleared: 0, chips: 0, hull: null, slot: 0,
    assisted: false, over: false, defeated: {}, planet: false, leg: 'space', carry: null, sectorSeed: sectorSeed(42, 1, null),
  });
  const next = advanceRun(run, sectorSim());
  assert.deepEqual(next, {
    ...run, sector: 2, environment: 'belt', score: 1200, kills: 5, sectorsCleared: 1, chips: 25, hull: 50, slot: 1,
    sectorSeed: sectorSeed(42, 2, 'belt'),
  });
  assert.equal(run.sector, 1, 'the run passed in is unchanged');
  assert.equal(advanceRun(run, sectorSim({ cleared: false })).sectorsCleared, 0);
  assert.equal(advanceRun(run, sectorSim({ player: { dmg: { hull: 95, hullMax: 100 }, secondaries: [], selected: 0 } })).hull, 100);
  assert.equal(advanceRun(run, sectorSim({ player: { dmg: { hull: 95, hullMax: 100 }, secondaries: [], selected: 0 } })).slot, 0);
  const third = advanceRun(next, sectorSim({ score: 3000, kills: 2, chips: 0, plan: { environment: 'nebula' } }));
  assert.equal(third.sector, 3);
  assert.equal(third.kills, 7);
  assert.equal(third.sectorsCleared, 2);
  assert.equal(third.chips, 25);
  assert.equal(third.score, 3000, 'the sim counts the carried score on');
});

test('endRun pays score ÷ 10 + 100 per cleared sector + chips, and sets the best', () => {
  const run = { ...createRun(1), sector: 3, kills: 9, sectorsCleared: 2, chips: 50, score: 2000 };
  const progress = { ...startingProgress(1), credits: 100 };
  const r = endRun(run, sectorSim({ score: 3456, kills: 3, cleared: false, chips: 25 }), progress);
  assert.equal(r.summary.credits, 345 + 200 + 75);
  assert.deepEqual(r.summary, {
    score: 3456, best: 3456, newBest: true, sector: 3, sectorsCleared: 2, kills: 12, credits: 620,
    fromScore: 345, fromSectors: 200, fromChips: 75, assisted: false,
  });
  assert.equal(r.progress.credits, 720);
  assert.equal(r.progress.best, 3456);
  assert.equal(progress.credits, 100, 'the progress passed in is unchanged');
  assert.equal(r.run.over, true);
  const again = endRun(createRun(2), sectorSim({ score: 100, cleared: false, chips: 0, kills: 0 }), r.progress);
  assert.equal(again.progress.best, 3456);
  assert.equal(again.summary.best, 3456);
  assert.equal(again.summary.newBest, false);
  assert.equal(again.progress.credits, 730);
  const cleared = endRun(createRun(3), sectorSim({ score: 0, cleared: true, chips: 0 }), progress);
  assert.equal(cleared.summary.sectorsCleared, 1, 'a sector cleared before the run ended counts');
});

test('an assisted run pays credits but sets no best', () => {
  const r = endRun({ ...createRun(1), assisted: true }, sectorSim({ score: 9000, cleared: false, chips: 0 }), startingProgress(1));
  assert.equal(r.progress.credits, 900);
  assert.equal(r.progress.best, 0);
  assert.equal(r.summary.newBest, false);
  assert.equal(r.summary.best, 0);
  assert.equal(r.summary.assisted, true);
});

test('a run banks once', () => {
  const r = endRun(createRun(1), sectorSim(), startingProgress(1));
  assert.equal(endRun(r.run, sectorSim(), r.progress), null);
});

test('a saved run summary is repaired field by field, or dropped when it is not a record', () => {
  const r = endRun(createRun(7), sectorSim(), startingProgress(1));
  assert.deepEqual(mergeSummary(JSON.parse(JSON.stringify(r.summary))), r.summary, 'a real summary comes back as it was');
  for (const junk of [null, undefined, 'run', 42, []]) assert.equal(mergeSummary(junk), null);
  assert.deepEqual(mergeSummary({ score: -5, best: 'lots', newBest: 'yes', sector: 0, kills: 3.7, credits: NaN, assisted: 1 }), {
    score: 0, best: 0, newBest: false, sector: 1, sectorsCleared: 0, kills: 3, credits: 0,
    fromScore: 0, fromSectors: 0, fromChips: 0, assisted: false,
  });
});

test('about one sector in three from sector 3 is a planet sector, never two in a row, the same for a run seed every time', () => {
  let eligible = 0, planets = 0;
  for (let seed = 1; seed <= 400; seed++) {
    let prev = false;
    for (let k = 1; k <= 12; k++) {
      const planet = isPlanetSector(seed, k, prev);
      assert.equal(isPlanetSector(seed, k, prev), planet);
      if (k < 3) assert.equal(planet, false, `seed ${seed}: sector ${k}`);
      if (prev) assert.equal(planet, false, `seed ${seed}: two in a row at ${k}`);
      if (k >= 3 && !prev) { eligible++; if (planet) planets++; }
      prev = planet;
    }
  }
  assert.ok(planets / eligible > 0.25 && planets / eligible < 0.42, `${planets} of ${eligible}`);
});

test('a planet sector plans one space wave', () => {
  for (const s of [3, 6, 11]) {
    assert.equal(waveCount(s, { planet: true }), 1);
    assert.equal(planWaves(createRng(s), s, 'belt', { planet: true }).length, 1);
  }
});

test('the run carries whether the next sector is a planet sector, starting it in space', () => {
  let run = createRun(7);
  for (let k = 2; k <= 10; k++) {
    const next = advanceRun({ ...run, leg: 'orbit', carry: { combo: 3 } }, sectorSim());
    assert.equal(next.planet, isPlanetSector(7, k, run.planet));
    assert.equal(next.leg, 'space');
    assert.equal(next.carry, null);
    run = next;
  }
});

/** A leg's sim, as foldLeg reads it. */
const LEG_LOADOUT = { primary: { id: 'pulse', level: 1 } };
const legSim = (over = {}) => sectorSim({
  combo: 3, comboTimer: 1.2, flawless: false, cleared: false, loadout: LEG_LOADOUT,
  player: {
    dmg: { hull: 42, hullMax: 100, shield: 17 }, flight: { boost: 6 }, selected: 1, novaArmed: false,
    secondaries: [{ slot: 0, charges: 2, rechargeT: 0.5, phase: 'locking' }, { slot: 2, charges: 0, rechargeT: 3 }],
    modules: [{ slot: 1, active: 0, cooldown: 7, wasHeld: false }],
  },
  ...over,
});

test('a leg hands the next one its score, hull (unrepaired), shield, boost, combo, flawless and armed state, and banks its kills and chips', () => {
  const run = { ...createRun(5), sector: 4, planet: true, kills: 10, chips: 50, score: 900 };
  const next = foldLeg(run, legSim(), 'surface');
  assert.equal(next.leg, 'surface');
  assert.equal(next.score, 1200);
  assert.equal(next.hull, 42);
  assert.equal(next.slot, 2);
  assert.equal(next.kills, 15);
  assert.equal(next.chips, 75);
  assert.deepEqual(next.carry, {
    shield: 17, boost: 6, combo: 3, comboTimer: 1.2, flawless: false, loadout: LEG_LOADOUT, novaArmed: false,
    secondaries: [{ slot: 0, charges: 2, rechargeT: 0.5 }, { slot: 2, charges: 0, rechargeT: 3 }],
    modules: [{ slot: 1, active: 0, cooldown: 7 }],
  });
  assert.equal(next.sector, 4);
  assert.equal(next.sectorsCleared, run.sectorsCleared);
  const last = sectorSim({ kills: 2, chips: 0, score: 3000 });
  assert.equal(advanceRun(next, last).kills, 17, 'kills counted once across the legs');
  assert.equal(endRun(next, last, startingProgress(1)).summary.kills, 17);
});

test("sectorOptions builds a sector's legs from the run, on the sector's seed: a planet sector's surface on its descent planet", () => {
  const carry = { shield: 1, boost: 2, combo: 1, comboTimer: 0, flawless: true };
  const run = { ...createRun(5), sector: 4, environment: 'belt', planet: true, leg: 'surface', carry, sectorSeed: 777 }; // rebuilt (debug)
  const o = sectorOptions(run);
  assert.equal(o.seed, 777);
  assert.equal(sectorOptions(foldLeg(run, legSim(), 'orbit')).seed, 777, 'a later leg left the rebuilt seed');
  const planet = planSector(o.seed, null, { descent: true });
  const p = planet.planets[planet.descent];
  assert.deepEqual(o.surface, { biome: p.type, ground: p.ground });
  assert.deepEqual(o.sector, { number: 4, hull: null, score: 0, slot: 0, planet: true, stage: 'surface', carry: run.carry });
  assert.deepEqual(sectorOptions(run, { biome: 'lava' }).surface, { biome: 'lava', ground: null });
  assert.equal(sectorOptions({ ...run, leg: 'orbit' }).surface, null);
  const plain = sectorOptions({ ...run, planet: false, leg: 'space', carry: null });
  assert.equal(plain.seed, 777);
  assert.equal(plain.surface, null);
  assert.equal(plain.sector.stage, null);
});
