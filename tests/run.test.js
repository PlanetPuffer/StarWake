import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_DRAW, CURVE_TOP, OPENING, bossPool, routeCards, waveCount, waveSize, difficulty, mixShift, roleMix, surfaceMix, planWaves, createRun, advanceRun, endRun, masteryGained, mergeSummary,
  WAVE_WEIGHT, foldLeg, restartSector, sectorOptions, curveOf, curveAfter,
} from '../src/sim/run.js';
import { BATTLE_MIX } from '../src/sim/battleroute.js';
import { fillTerritory, rogueHeld } from '../src/sim/territory.js';
import { environmentOf, planSector } from '../src/gen/scene.js';
import { createRng } from '../src/core/rng.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';
import { SOLO } from '../src/sim/sectormix.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;

/** A stand-in for a finished sector's sim: only the fields the run reads. */
const sectorSim = (over = {}) => ({
  score: 1200, kills: 5, cleared: true, chips: 25, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, // the stock Wayfarer, as createRun's ship
  player: { dmg: { hull: 30, hullMax: 100 }, secondaries: [{ slot: 0 }, { slot: 1 }], selected: 1, consumables: [], pick: 0, overcharge: 0, plates: null },
  ...over,
});

/** The run's first card (debug N's jump). */
const first = (run) => routeCards(run)[0];
/** The sim left behind in `run`'s sector, as advanceRun reads it. */
const leaving = (run, over = {}) => sectorSim({ plan: { environment: environmentOf(run.sectorSeed) }, ...over });
/** The run from `seed` after choosing card `pick` (wrapped to the cards there are) at each of `picks`. */
function flown(seed, picks) {
  let run = createRun(seed);
  for (const pick of picks) {
    const cards = routeCards(run);
    run = advanceRun(run, leaving(run), cards[pick % cards.length]);
  }
  return run;
}

test('a run opens in a belt, a ringed field or the wrecks, against the carrier or the dreadnought, the same for its seed every time', () => {
  const seen = new Set();
  for (let s = 1; s <= 60; s++) {
    const run = createRun(s);
    const env = environmentOf(run.sectorSeed);
    assert.ok(OPENING.includes(env), `run ${s}: ${env}`);
    assert.ok(['carrier', 'dreadnought'].includes(run.boss), `run ${s}: ${run.boss}`);
    assert.deepEqual(createRun(s), run);
    seen.add(env);
  }
  assert.deepEqual([...seen].sort(), [...OPENING].sort());
});

test('bosses: the carrier and the dreadnought in sectors 1 and 2, the Devilfish and the arsenal from sector 3, the Storm Fort from 4, the maelstrom from 5, the ovarch and the Organ from 6, the prism from 7, the Ironmaw from 8', () => {
  assert.deepEqual(bossPool(1), ['carrier', 'dreadnought']);
  assert.deepEqual(bossPool(2), ['carrier', 'dreadnought']);
  assert.deepEqual(bossPool(3), ['carrier', 'dreadnought', 'devilfish', 'arsenal']);
  assert.deepEqual(bossPool(4), ['carrier', 'dreadnought', 'devilfish', 'arsenal', 'stormfort']);
  assert.deepEqual(bossPool(5), ['carrier', 'dreadnought', 'devilfish', 'arsenal', 'stormfort', 'maelstrom', 'ghost', 'droneswarm']);
  assert.deepEqual(bossPool(6), ['carrier', 'dreadnought', 'devilfish', 'arsenal', 'stormfort', 'maelstrom', 'ghost', 'droneswarm', 'ovarch', 'organ']);
  assert.deepEqual(bossPool(7), ['carrier', 'dreadnought', 'devilfish', 'arsenal', 'stormfort', 'maelstrom', 'ghost', 'droneswarm', 'ovarch', 'organ', 'prism']);
  for (const s of [8, 9]) assert.deepEqual(bossPool(s), ['carrier', 'dreadnought', 'devilfish', 'arsenal', 'stormfort', 'maelstrom', 'ghost', 'droneswarm', 'ovarch', 'organ', 'prism', 'ironmaw']);
});

test("the cards: 2, or 3 from sector 3, each its own environment, never the sector just flown's, nor its boss", () => {
  const counts = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    let run = createRun(seed);
    for (let k = 2; k <= 9; k++) {
      const cards = routeCards(run);
      assert.deepEqual(routeCards(run), cards, 'the same run, the same cards');
      if (k < 3) assert.equal(cards.length, 2);
      else {
        assert.ok(cards.length === 2 || cards.length === 3);
        counts.add(cards.length);
      }
      const here = environmentOf(run.sectorSeed);
      assert.equal(new Set(cards.map((c) => c.environment)).size, cards.length, 'two cards share an environment');
      cards.forEach((c, i) => {
        assert.equal(c.index, i);
        assert.notEqual(c.environment, here, `seed ${seed} sector ${k}: the environment just flown`);
        if (!rogueHeld(c.territory)) assert.equal(environmentOf(c.sectorSeed), c.environment); // rogue space is dealt by no seed
        assert.ok(c.boss === null || rogueHeld(c.territory) || (bossPool(k).includes(c.boss) && c.boss !== run.boss), `seed ${seed} sector ${k}: ${c.boss} after ${run.boss}`); // null: boss-less (see bossodds.test.js)
        if (k < 3 || run.planet) assert.equal(c.planet, false, `seed ${seed} sector ${k}: a planet card`);
        assert.equal(c.biome === null, !c.planet);
      });
      run = advanceRun(run, leaving(run), cards[seed % cards.length]);
    }
  }
  assert.deepEqual([...counts].sort(), [2, 3]);
});

test('a run replays from its seed and its choices; another choice changes what follows', () => {
  assert.deepEqual(routeCards(flown(9, [1, 0, 1])), routeCards(flown(9, [1, 0, 1])));
  assert.deepEqual(flown(9, [1, 0, 1]), flown(9, [1, 0, 1]));
  assert.notDeepEqual(routeCards(flown(9, [0, 0, 1])).map((c) => c.sectorSeed), routeCards(flown(9, [1, 0, 1])).map((c) => c.sectorSeed));
});

test("the sector built from a card is that card's: its seed, its boss, and on a planet card its planet", () => {
  let planets = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const run = { ...createRun(seed), sector: 3, route: [0, 1] };
    for (const card of routeCards(run)) {
      const next = advanceRun(run, leaving(run), card);
      const options = sectorOptions(next);
      assert.equal(options.seed, card.sectorSeed);
      assert.equal(options.sector.boss, card.boss);
      if (card.planet) {
        planets++;
        assert.equal(sectorOptions({ ...next, leg: 'surface' }).surface.biome, card.biome);
      }
    }
  }
  assert.ok(planets > 0, 'no planet card to check');
});

test("the sector built from a card, flown to its boss stage, brings the card's boss (a planet card's on its orbit leg)", () => {
  /** A sim of `options` flown to its boss's arrival, its waves skipped (invincible). */
  const toBoss = (options) => {
    const sim = createSim(options);
    sim.invincible = true;
    for (let i = 0; i < Math.round(90 / DT) && !sim.boss; i++) {
      sim.step(DT, controls(sim));
      if (sim.phase === 'wave' && sim.enemies.some((e) => e.alive)) sim.skipWave();
    }
    return sim;
  };
  const drawn = bossPool(4).filter((b) => BOSS_DRAW[b] > 0);
  const wanted = new Map(); // a card for each boss a run meets, and a planet card
  for (let seed = 1; seed <= 30 && wanted.size < drawn.length + 1; seed++) {
    const run = { ...createRun(seed), sector: 3, route: [0, 1] };
    for (const card of routeCards(run)) {
      const key = card.planet ? card.boss && 'planet' : card.boss; // a boss-less planet card ends on its surface (see planetflow.test.js)
      if (key && !wanted.has(key)) wanted.set(key, { next: { ...advanceRun(run, leaving(run), card), leg: 'space', snared: false }, card }); // no jump trap on the way; a boss-less card has no boss to bring
    }
  }
  assert.deepEqual([...wanted.keys()].sort(), [...drawn, 'planet'].sort());
  for (const [key, { next, card }] of wanted) {
    const sim = toBoss(sectorOptions(key === 'planet' ? { ...next, leg: 'orbit' } : next));
    assert.equal(sim.boss?.role, card.boss, `a ${key} card's sector`);
  }
});

test("a planet card from sector 5 can be a city, before never, and its surface leg is that city", () => {
  const seen = { before: new Set(), after: new Set() };
  for (let seed = 1; seed <= 80; seed++) {
    for (const sector of [3, 4, 5, 6]) {
      const run = { ...createRun(seed), sector, route: [0, 1] };
      for (const card of routeCards(run)) {
        if (!card.planet) continue;
        seen[sector + 1 >= 5 ? 'after' : 'before'].add(card.biome);
        const next = advanceRun(run, leaving(run), card);
        assert.equal(sectorOptions({ ...next, leg: 'surface' }).surface.biome, card.biome, `seed ${seed} sector ${sector + 1}`);
        assert.equal(next.sector, sector + 1);
      }
    }
  }
  assert.ok(!seen.before.has('city'), 'a city before sector 5');
  assert.ok(seen.after.has('city'), 'no city from sector 5');
});

test('wave counts and sizes follow the spec', () => {
  assert.deepEqual([1, 2, 3, 4, 9].map(waveCount), [2, 3, 3, 4, 4]);
  assert.equal(waveSize(1, 0), 4);
  assert.equal(waveSize(1, 1), 6);
  assert.equal(waveSize(2, 2), 8); // 4 + 1.2 + 3 = 8.2
  assert.equal(waveSize(3, 1), 8); // 4 + 2.4 + 1.5 = 7.9
  assert.equal(CURVE_TOP, 6);
  assert.deepEqual([0, 1, 2, 3].map((w) => waveSize(6, w)), [10, 12, 13, 15]);
  for (const s of [7, 9, 12, 20, 40]) assert.deepEqual([0, 1, 2, 3].map((w) => waveSize(s, w)), [10, 12, 13, 15], `sector ${s}: sector 6's sizes`);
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

test('the mix grows by sector: minelayers from 2, snipers and frigates from 3, shield drones and gunboats from 4, pulse drones in 5, scavengers and buzzsaws from 6', () => {
  const roles = (s) => roleMix(s).map(([r]) => r);
  assert.deepEqual(roles(1), ['dart', 'strafer']);
  assert.deepEqual(roles(2), ['dart', 'strafer', 'rammer', 'minelayer']);
  assert.deepEqual(roles(3), ['dart', 'strafer', 'rammer', 'minelayer', 'sniper', 'frigate']);
  assert.deepEqual(roles(4), ['dart', 'strafer', 'rammer', 'minelayer', 'sniper', 'frigate', 'shielder', 'gunboat']);
  assert.deepEqual(roles(5), ['dart', 'strafer', 'rammer', 'minelayer', 'sniper', 'frigate', 'shielder', 'gunboat', 'pulsedrone']);
  for (const s of [6, 9]) assert.deepEqual(roles(s), ['dart', 'strafer', 'rammer', 'minelayer', 'sniper', 'frigate', 'shielder', 'gunboat', 'pulsedrone', 'scavenger', 'buzzsaw']);
  for (let s = 1; s <= 6; s++) assert.ok(Math.abs(roleMix(s).reduce((n, [, p]) => n + p, 0) - 1) < 1e-9, `sector ${s} odds sum to 1`);
});

test('a wave holds at most 1 gunboat, 1 shield drone, 1 pulse drone, 1 scavenger, 2 buzzsaws, 2 snipers and 2 frigates, and a gunboat counts as two', () => {
  const caps = { gunboat: 1, shielder: 1, pulsedrone: 1, scavenger: 1, buzzsaw: 2, sniper: 2, frigate: 2 };
  const seen = {};
  for (let s = 3; s <= 8; s++) for (let seed = 1; seed <= 40; seed++) {
    for (const groups of planWaves(createRng(seed), s)) {
      const n = {};
      for (const g of groups) n[g.role] = (n[g.role] ?? 0) + g.count;
      for (const [role, cap] of Object.entries(caps)) assert.ok((n[role] ?? 0) <= cap, `sector ${s}: ${n[role]} ${role}s in a wave`);
      for (const role of Object.keys(n)) seen[role] = true;
    }
  }
  for (const role of ['minelayer', 'sniper', 'frigate', 'shielder', 'gunboat', 'pulsedrone', 'scavenger', 'buzzsaw']) assert.ok(seen[role], `${role} never flies`);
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

test('a surface\'s mix takes no mix shift: a city drops the creatures and the raiders keep sector 6\'s shares', () => {
  const HEAVIES = ['rammer', 'minelayer', 'sniper', 'frigate', 'shielder', 'gunboat', 'pulsedrone', 'scavenger', 'buzzsaw'];
  const shares = (mix) => {
    const sum = mix.reduce((n, [, p]) => n + p, 0);
    return Object.fromEntries(mix.map(([role, p]) => [role, p / sum]));
  };
  for (const env of ['belt', 'ringed', 'corona', 'nebula', 'wrecks']) {
    for (const s of [7, 12, 16]) {
      const city = shares(surfaceMix(s, env, 'city'));
      assert.deepEqual(Object.keys(city), roleMix(s).map(([role]) => role), `${env} sector ${s}: a creature in a city`);
      for (const r of HEAVIES) assert.ok(near(city[r], shares(surfaceMix(CURVE_TOP, env, 'city'))[r]), `${env} sector ${s}: the city's ${r}s grew`);
      assert.deepEqual(surfaceMix(s, env, 'ocean'), roleMix(s, env, 1), `${env} sector ${s}: the surface took the shift`);
    }
    for (let s = 1; s <= CURVE_TOP; s++) assert.deepEqual(surfaceMix(s, env, 'ocean'), roleMix(s, env), `${env} sector ${s}`);
  }
});

test('past sector 6 the creatures\' shares grow a twentieth of themselves a sector, to 1.5×, out of the darts\' and strafers\' alone', () => {
  for (let s = 1; s <= CURVE_TOP; s++) assert.deepEqual(mixShift(s), { creatures: 1, secondElite: 0 }, `sector ${s} shifts nothing`);
  for (const [s, g] of [[7, 1.05], [8, 1.1], [12, 1.3], [16, 1.5], [30, 1.5]]) assert.ok(near(mixShift(s).creatures, g), `sector ${s}: ${mixShift(s).creatures}`);
  const odds = (s, env) => Object.fromEntries(roleMix(s, env));
  const HEAVIES = ['rammer', 'minelayer', 'sniper', 'frigate', 'shielder', 'gunboat', 'pulsedrone', 'scavenger', 'buzzsaw'];
  for (const env of ['belt', 'ringed', 'corona', 'nebula', 'wrecks']) {
    const top = odds(CURVE_TOP, env);
    const creatures = Object.keys(top).filter((r) => r !== 'dart' && r !== 'strafer' && !HEAVIES.includes(r));
    assert.ok(creatures.length > 0, env);
    for (const s of [7, 9, 12, 16, 20]) {
      const mix = odds(s, env);
      assert.ok(Math.abs(Object.values(mix).reduce((n, p) => n + p, 0) - 1) < 1e-9, `${env} sector ${s} odds sum to 1`);
      assert.ok(Object.values(mix).every((p) => p >= 0), `${env} sector ${s}: a negative share`);
      for (const r of HEAVIES) assert.ok(near(mix[r], top[r]), `${env} sector ${s}: the ${r}s gave room`);
      for (const r of creatures) assert.ok(near(mix[r], top[r] * mixShift(s).creatures), `${env} sector ${s}: ${r}`);
      assert.ok(near(mix.dart / mix.strafer, top.dart / top.strafer) || mix.strafer === 0, `${env} sector ${s}: darts and strafers give room alike`);
    }
  }
  assert.deepEqual(roleMix(12), roleMix(6), 'no field: no creatures to grow');
});

test("the creatures grow only into the darts' and strafers' room: a growth past it takes all of it and no more", () => {
  for (const env of ['belt', 'ringed', 'corona', 'nebula', 'wrecks']) {
    const top = Object.fromEntries(roleMix(CURVE_TOP, env)), mix = Object.fromEntries(roleMix(20, env, 50));
    assert.ok(Object.values(mix).every((p) => p >= 0), `${env}: a negative share`);
    assert.ok(Math.abs(Object.values(mix).reduce((n, p) => n + p, 0) - 1) < 1e-9, `${env}: the odds sum to ${Object.values(mix).reduce((n, p) => n + p, 0)}`);
    assert.ok(near(mix.dart, 0) && near(mix.strafer, 0), `${env}: darts and strafers left`);
    for (const r of ['rammer', 'minelayer', 'sniper', 'frigate', 'shielder', 'gunboat', 'pulsedrone', 'scavenger', 'buzzsaw']) assert.ok(near(mix[r], top[r]), `${env}: the ${r}s gave room`);
  }
});

test('difficulty: the hull grows 12% a sector to sector 6 and 6% after it, to 2.5×; the damage 6% a sector to sector 6, then holds', () => {
  assert.deepEqual(difficulty(1), { hull: 1, damage: 1 });
  const d2 = difficulty(2);
  assert.ok(near(d2.hull, 1.12) && near(d2.damage, 1.06), JSON.stringify(d2));
  assert.ok(near(difficulty(6).hull, 1.6) && near(difficulty(6).damage, 1.3));
  assert.ok(near(difficulty(8).hull, 1.72) && near(difficulty(12).hull, 1.96));
  assert.ok(near(difficulty(20).hull, 2.44));
  assert.equal(difficulty(22).hull, 2.5);
  assert.equal(difficulty(40).hull, 2.5);
  for (const s of [7, 12, 20, 40]) assert.ok(near(difficulty(s).damage, 1.3), `sector ${s}: ${difficulty(s).damage}`);
});

test('advanceRun carries score, kills and hull with the warp repair (a Wayfarer: Patchwork, 30%), counts only cleared sectors, and flies the chosen card', () => {
  const run = createRun(42);
  assert.deepEqual(run, {
    seed: 42, sector: 1, curveLag: 0, environment: null, score: 0, kills: 0, sectorsCleared: 0, chips: 0, hull: null, slot: 0,
    over: false, squadronsCleared: 0, incursionStanding: 0, objectivesWon: 0, defeated: {}, elites: {}, sideDefeats: {}, planet: false, spaceWaves: null, leg: 'space', carry: null,
    sectorSeed: run.sectorSeed, boss: run.boss, bossless: 0, route: [], lastPlanet: 0, twist: null, capital: null, capitalRaids: 0, given: false, battle: null, lastBattle: 0, rogue: false, rogueOffered: false, snared: false, deadShip: false, sheath: { escapes: 0, plated: null }, sheathFrom: 0, afterEvent: false, lastTrap: 0, lastDuel: 0, battlesWon: {}, mix: SOLO, territory: run.territory, arena: 1600, sectorScore: 0, twistCredits: 0, rescueCredits: 0,
    consumables: [], pick: 0, took: {}, stowed: {}, spent: 0, base: null, wrath: null, due: null, warped: false, attack: null, front: null, fronts: { won: 0, lost: 0 }, fight: null, both: null, held: null, attacksHeld: 0, portPay: 0, yardMended: null, baseSpent: 0, ship: 'wayfarer', side: null, loadouts: {}, mastery: {},
    war: { line: null, rivalCleared: 0, borderCleared: 0, frontLost: 0, pilots: [], squadron: [], hires: [], met: {}, forced: false },
    radio: { heard: '', said: '', turns: {} },
    voyage: null,
    brood: null, seeds: [], rack: null, plates: null, home: null, foes: null,
    entry: { brood: null, seeds: [], rack: null, plates: null, kills: 0, defeated: {}, elites: {}, sideDefeats: {}, chips: 0, stowed: {}, twistCredits: 0, rescueCredits: 0, hull: null, slot: 0, consumables: [], pick: 0, war: { line: null, rivalCleared: 0, borderCleared: 0, frontLost: 0, pilots: [], squadron: [], hires: [], met: {}, forced: false }, voyage: null },
  });
  const card = routeCards(run)[1];
  const next = advanceRun(run, sectorSim(), card);
  assert.deepEqual(next, {
    ...run, sector: 2, curveLag: 0, environment: 'belt', score: 1200, kills: 5, sectorsCleared: 1, chips: 25, hull: 60, slot: 1,
    sectorSeed: card.sectorSeed, boss: card.boss, bossless: card.boss ? 0 : 1, planet: false, spaceWaves: null, route: [1], lastPlanet: 0, twist: card.twist, capital: card.capital, capitalRaids: 0, given: false, mix: card.mix, territory: card.territory, arena: 1600, sectorScore: 1200,
    squadronsCleared: 0, // sector 1 is solo
    mastery: { wayfarer: 1 }, // the sector cleared, flown in the Wayfarer
    war: { ...run.war, rivalCleared: run.territory.kind === 'rival' ? 1 : 0, borderCleared: run.territory.kind === 'border' ? 1 : 0 },
    entry: { ...run.entry, kills: 5, chips: 25, hull: 60, slot: 1, war: next.war }, // the war as it entered (checked just above)
  });
  assert.equal(advanceRun({ ...next, sector: 4, planet: true }, sectorSim(), first(next)).lastPlanet, 4, 'a planet sector flown is remembered');
  assert.equal(run.sector, 1, 'the run passed in is unchanged');
  assert.equal(advanceRun(run, sectorSim({ cleared: false }), first(run)).sectorsCleared, 0);
  assert.equal(advanceRun(run, sectorSim({ player: { dmg: { hull: 95, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 } }), first(run)).hull, 100);
  assert.equal(advanceRun(run, sectorSim({ player: { dmg: { hull: 95, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 } }), first(run)).slot, 0);
  const third = advanceRun(next, sectorSim({ score: 3000, kills: 2, chips: 0, plan: { environment: 'nebula' } }), first(next));
  assert.equal(third.sector, 3);
  assert.equal(third.kills, 7);
  assert.equal(third.sectorsCleared, 2);
  assert.equal(third.chips, 25);
  assert.equal(third.score, 3000, 'the sim counts the carried score on');
});

// The curve does not advance over a fleet battle (the fleet battles design, "Built: the curve over a battle"): a battle
// flies no waves and no boss, so the sector after one is planned at the battle's own place on the curve, while the
// sector number, the route, pay and the war's counts go on by the route.
test('the curve: a sector up at each warp, none over a fleet battle; the sector number goes on by the route', () => {
  const run = createRun(7, [], 'wayfarer', 'compact');
  assert.equal(curveOf(run), 1);
  assert.equal(curveAfter({ ...run, sector: 6 }), 7);
  const battle = { ...run, sector: 7, mix: BATTLE_MIX, battle: { rival: 'hegemony' } };
  assert.equal(curveAfter(battle), 7, 'the sector after a battle is at the battle’s place on the curve');
  const after = advanceRun(battle, leaving(battle), first(battle));
  assert.deepEqual([after.sector, after.curveLag, curveOf(after)], [8, 1, 7], 'the route counts the battle; the curve does not');
  const on = advanceRun(after, leaving(after), first(after));
  assert.deepEqual([on.sector, curveOf(on)], [9, 8], 'and the curve goes on a sector a warp after it');
  const twice = advanceRun({ ...on, battle: { rival: 'hegemony' }, mix: BATTLE_MIX }, leaving(on), first(on));
  assert.deepEqual([twice.sector, twice.curveLag, curveOf(twice)], [10, 2, 8], 'each battle holds it once more');
  assert.equal(sectorOptions(after).sector.number, 8, 'the sector shown is the route’s');
  assert.equal(sectorOptions(after).sector.curve, 7, 'what it is built at, the curve’s');
});

test('the curve survives a restart, a planet leg and a run made before it was kept (no lag: at its sector)', () => {
  const run = { ...createRun(3, [], 'wayfarer', 'compact'), sector: 9, curveLag: 1 };
  assert.equal(curveOf(restartSector(run)), 8);
  assert.equal(curveOf(foldLeg({ ...run, planet: true }, sectorSim({ player: { ...sectorSim().player, flight: {}, modules: [], ability: null, novaArmed: false, overcharge: 0 } }), 'surface')), 8);
  const { curveLag, ...old } = run;
  assert.equal(curveLag, 1);
  assert.equal(curveOf(old), 9, 'a run with no lag kept is at its sector number');
  assert.equal(curveAfter(old), 10);
  assert.equal(curveAfter({ ...old, battle: { rival: 'hegemony' } }), 9);
  assert.equal(sectorOptions(old).sector.curve, 9);
  const next = advanceRun(old, leaving(old), first(old));
  assert.deepEqual([next.sector, next.curveLag], [10, 0]);
  assert.equal(advanceRun({ ...old, battle: { rival: 'hegemony' }, mix: BATTLE_MIX }, leaving(old), first(old)).curveLag, 1);
});

test('a sector behind the route on the curve is built at its curve: its waves and scaling, its number and pay the route’s', () => {
  const run = { ...createRun(11, [], 'wayfarer', 'compact'), sector: 9, curveLag: 1 };
  const behind = createSim(sectorOptions(run));
  const level = createSim(sectorOptions({ ...run, sector: 8, curveLag: 0 }));
  assert.equal(behind.sector, 9, 'the number shown (and paid by) is the route’s');
  assert.equal(behind.curve, 8);
  assert.deepEqual(behind.difficulty, difficulty(8));
  assert.deepEqual(behind.waves, level.waves, 'the waves are sector 8’s');
  assert.notDeepEqual(createSim(sectorOptions({ ...run, curveLag: 0 })).difficulty, behind.difficulty);
  // An objective's plan and a squadron's wing follow the curve too.
  const rival = fillTerritory('rival1', 'compact', 'hegemony');
  const escort = { ...run, mix: { kind: 'escort', wing: 0 }, territory: rival, twist: null };
  const plan = (r) => JSON.stringify(createSim(sectorOptions(r)).mission);
  assert.equal(plan(escort), plan({ ...escort, sector: 8, curveLag: 0 }), 'an escort is planned at sector 8');
  assert.notEqual(plan(escort), plan({ ...escort, curveLag: 0 }));
  // The wing's elite odds grow with the sector to a cap (wing.js eliteOdds), so the wing is compared early, where they differ.
  const wing = (r) => {
    const sim = createSim(sectorOptions(r));
    for (let i = 0; i < Math.round(3 / DT); i++) sim.step(DT, controls(sim));
    assert.ok(sim.wing.length > 0, 'the wing is out');
    return sim.wing.map((w) => [w.shipId, w.kit?.plan ?? null]);
  };
  let told = 0;
  for (let seed = 1; seed <= 80; seed++) { // elite odds 5% apart a sector: a few seeds tell them
    const squadron = { ...createRun(seed, [], 'wayfarer', 'compact'), sector: 4, curveLag: 1, mix: { kind: 'squadron', role: 'attack', wing: 3 }, territory: rival, twist: null };
    const lagged = wing(squadron);
    assert.deepEqual(lagged, wing({ ...squadron, sector: 3, curveLag: 0 }), `seed ${seed}: the wing is sector 3's`);
    if (JSON.stringify(lagged) !== JSON.stringify(wing({ ...squadron, curveLag: 0 }))) told++;
  }
  assert.ok(told > 0, 'no seed whose wing tells sector 3 from 4');
});

test('the route after a battle draws from the curve’s boss pool and opens no capital raid before CAPITAL_RAID_FROM on the curve', () => {
  const bosses = (battle) => {
    const seen = new Set();
    for (let seed = 1; seed <= 200; seed++) {
      const run = { ...createRun(seed, [], 'wayfarer', 'compact'), sector: 7, battle, mix: battle ? BATTLE_MIX : SOLO };
      for (const c of routeCards(run)) {
        seen.add(c.boss);
        if (battle) assert.equal(c.capital, null, `seed ${seed}: a capital raid at curve 7`);
      }
    }
    return seen;
  };
  assert.ok(bosses(null).has('ironmaw'), 'sector 8 after a plain sector draws the ironmaw (from 8)');
  assert.ok(!bosses({ rival: 'hegemony' }).has('ironmaw'), 'sector 8 after a battle is at 7 on the curve: no ironmaw');
});

test('endRun pays score ÷ 10 + 100 per cleared sector + chips, and sets the best', () => {
  const run = { ...createRun(1), sector: 3, kills: 9, sectorsCleared: 2, chips: 50, score: 2000 };
  const progress = { ...startingProgress(1), credits: 100 };
  const r = endRun(run, sectorSim({ score: 3456, kills: 3, cleared: false, chips: 25 }), progress);
  assert.equal(r.summary.credits, 345 + 200 + 75);
  assert.deepEqual(r.summary, {
    score: 3456, best: 3456, was: 0, newBest: true, sector: 3, sectorsCleared: 2, kills: 12, credits: 620,
    fromScore: 345, fromSectors: 200, fromChips: 75, fromTwists: 0, fromRescues: 0, fromPort: 0, spent: 0, baseSpent: 0, fromWar: 0,
    mastery: [{ ship: 'wayfarer', gained: 2, points: 2, rank: 0, reached: false }], standing: null, war: null, word: null, capital: null, pods: [],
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

test('a run has no assisted flag: a run that used debug keys banks a best score, mastery and standing as any run does (owner, 2026-12-08)', () => {
  const run = createRun(1, [], 'wayfarer', 'compact');
  assert.equal('assisted' in run, false);
  const sim = sectorSim({ score: 9000, cleared: true, defeated: { carrier: 1 }, chips: 0 });
  const r = endRun(run, sim, startingProgress(1));
  assert.equal(r.progress.best, 9000);
  assert.equal(r.summary.newBest, true);
  assert.equal('assisted' in r.summary, false);
  assert.deepEqual(r.progress.mastery, { wayfarer: { points: 2, perks: [] } });
  assert.equal(r.progress.standing.compact.points, 2);
  assert.equal(masteryGained(run, sim), 2);
});

test('a run records the ship it was launched in', () => {
  assert.equal(createRun(1, [], 'interceptor').ship, 'interceptor');
  assert.equal(createRun(1).ship, 'wayfarer');
});

test('a banked run gives its ship 1 mastery per sector cleared and 1 per boss downed', () => {
  const run = { ...createRun(1, [], 'gunship'), sectorsCleared: 2, defeated: { carrier: 1, dreadnought: 1, dart: 9 } };
  const progress = { ...startingProgress(1), mastery: { gunship: { points: 4 }, wayfarer: { points: 2 } } };
  const sim = sectorSim({ cleared: true, defeated: { devilfish: 1, rammer: 3 } });
  assert.equal(masteryGained(run, sim), 6, 'three sectors cleared, three bosses downed');
  const r = endRun(run, sim, progress);
  assert.deepEqual(r.progress.mastery, { gunship: { points: 10, perks: ['a'] }, wayfarer: { points: 2 } }, 'rank 1 reached: its first perk fitted');
  assert.deepEqual(progress.mastery, { gunship: { points: 4 }, wayfarer: { points: 2 } }, 'the progress passed in is unchanged');
  assert.deepEqual([r.progress.fleet, r.progress.ship], [progress.fleet, progress.ship], 'the fleet and the flown ship are untouched');
  const fresh = endRun(createRun(2, [], 'interceptor'), sim, startingProgress(1)).progress.mastery;
  assert.deepEqual(fresh, { interceptor: { points: 2, perks: [] } }, "a ship's first mastery");
});

test("a run carries its own copy of every ship's loadout from launch, none unless given", () => {
  const saved = { wayfarer: { primary: { id: 'scatter', level: 1 } }, gunship: { primary: { id: 'rail', level: 1 } } };
  const run = createRun(1, [], 'gunship', 'compact', saved);
  assert.deepEqual(run.loadouts, saved);
  saved.gunship.primary.id = 'pulse';
  assert.equal(run.loadouts.gunship.primary.id, 'rail', 'its own copy: a later change to what was saved does not reach it');
  assert.deepEqual(createRun(1).loadouts, {});
  const on = advanceRun(run, leaving(run), first(run));
  assert.equal(on.loadouts, run.loadouts, 'carried from sector to sector');
});

test("each sector's mastery goes to the ship flying when it ended; the summary has a line per ship that gained", () => {
  const launched = createRun(1, [], 'gunship', 'compact');
  // Sector 1 in the gunship: cleared, its boss down (2).
  const second = advanceRun(launched, leaving(launched, { cleared: true, defeated: { carrier: 1 } }), first(launched));
  assert.deepEqual(second.mastery, { gunship: 2 });
  // A swap aboard in sector 2: the interceptor flies from here, clears it with its boss (2), then dies in sector 3 after a boss (1).
  const swapped = { ...second, ship: 'interceptor' };
  const third = advanceRun(swapped, leaving(swapped, { cleared: true, defeated: { devilfish: 1, dart: 4 } }), first(swapped));
  assert.deepEqual(third.mastery, { gunship: 2, interceptor: 2 });
  const progress = { ...startingProgress(1), mastery: { gunship: { points: 9, perks: [] } } };
  const r = endRun(third, sectorSim({ cleared: false, defeated: { carrier: 1 } }), progress);
  assert.deepEqual(r.progress.mastery, { gunship: { points: 11, perks: ['a'] }, interceptor: { points: 3, perks: [] } });
  assert.deepEqual(r.summary.mastery, [
    { ship: 'gunship', gained: 2, points: 11, rank: 1, reached: true },
    { ship: 'interceptor', gained: 3, points: 3, rank: 0, reached: false },
  ]);
  assert.equal(masteryGained(third, sectorSim({ cleared: false, defeated: { carrier: 1 } })), 5, 'the whole run earned 5…');
  assert.equal(r.progress.standing.compact.points, 5, '…and its side as much standing, as before');
});

test('a run records the side it was launched for, none unless given', () => {
  assert.equal(createRun(1, [], 'gunship', 'hegemony').side, 'hegemony');
  assert.equal(createRun(1).side, null);
});

test('a banked run gives its side standing as it gives its ship mastery: 1 per sector cleared, 1 per boss downed', () => {
  const run = { ...createRun(1, [], 'gunship', 'hegemony'), sectorsCleared: 1, defeated: { carrier: 1 } };
  const progress = { ...startingProgress(1), side: 'hegemony', standing: { hegemony: { points: 7 }, compact: { points: 40 } } };
  const r = endRun(run, sectorSim({ cleared: true }), progress);
  assert.deepEqual(r.progress.standing, { hegemony: { points: 10 }, compact: { points: 40 } }, 'two sectors cleared, one boss: 3; the other side keeps its own');
  assert.deepEqual(r.summary.standing, { side: 'hegemony', gained: 3, points: 10, rank: 1, reached: true });
  assert.deepEqual(progress.standing, { hegemony: { points: 7 }, compact: { points: 40 } }, 'the progress passed in is unchanged');
  const first = endRun(createRun(2, [], 'wayfarer', 'compact'), sectorSim({ cleared: true }), startingProgress(1));
  assert.deepEqual(first.progress.standing, { compact: { points: 1 } });
  assert.deepEqual(first.summary.standing, { side: 'compact', gained: 1, points: 1, rank: 0, reached: false });
});

test('an empty run or a run with no side earns no standing and shows no line', () => {
  const progress = { ...startingProgress(1), standing: { compact: { points: 3 } } };
  const empty = endRun(createRun(1, [], 'wayfarer', 'compact'), sectorSim({ cleared: false }), progress);
  assert.equal(empty.summary.standing, null);
  const sideless = endRun(createRun(1), sectorSim({ cleared: true }), progress); // launched before sides: banked by pagehide
  assert.equal(sideless.progress.standing, progress.standing);
  assert.equal(sideless.summary.standing, null);
  assert.equal(endRun({ ...createRun(1), side: 'rogue' }, sectorSim({ cleared: true }), progress).summary.standing, null);
  assert.equal(endRun({ ...createRun(1), side: 'bloom' }, sectorSim({ cleared: true }), progress).summary.standing.side, 'bloom', 'the Bloom is a side you fly for');
});

test("a saved summary's standing line is repaired: a known side that gained some, its rank from its points", () => {
  const base = { score: 1, sector: 1 };
  assert.deepEqual(mergeSummary({ ...base, standing: { side: 'compact', gained: 2.5, points: 31, rank: 9, reached: 'yes' } }).standing,
    { side: 'compact', gained: 2, points: 31, rank: 2, reached: false });
  for (const standing of [undefined, null, { side: 'rogue', gained: 2, points: 2 }, { side: 'compact', gained: 0, points: 5 }]) {
    assert.equal(mergeSummary({ ...base, standing }).standing, null, JSON.stringify(standing));
  }
});

test('a boss you die after is worth 1 mastery', () => {
  const r = endRun(createRun(1), sectorSim({ cleared: false, defeated: { carrier: 1 } }), startingProgress(1));
  assert.deepEqual(r.progress.mastery, { wayfarer: { points: 1, perks: [] } });
});

test('an empty run or an unknown ship earns no mastery', () => {
  const progress = { ...startingProgress(1), mastery: { wayfarer: { points: 3 } } };
  const sim = sectorSim({ cleared: true, defeated: { carrier: 1 } });
  assert.deepEqual(endRun(createRun(1), sectorSim({ cleared: false }), progress).progress.mastery, progress.mastery, 'nothing cleared, no boss');
  assert.deepEqual(endRun(createRun(1, [], 'nope'), sim, progress).progress.mastery, progress.mastery, 'no such ship');
  assert.deepEqual(endRun(createRun(1, [], 'toString'), sim, progress).progress.mastery, progress.mastery, 'no such ship');
});

test('a banked run keeps the perks chosen and fits the first perk of a rank it reaches; the summary says so', () => {
  const sim = sectorSim({ cleared: true, defeated: { carrier: 1 } }); // 2 mastery
  const progress = { ...startingProgress(1), mastery: { wayfarer: { points: 29, perks: ['b'] } } };
  const r = endRun(createRun(1), sim, progress);
  assert.deepEqual(r.progress.mastery.wayfarer, { points: 31, perks: ['b', 'a'] });
  assert.deepEqual(r.summary.mastery, [{ ship: 'wayfarer', gained: 2, points: 31, rank: 2, reached: true }]);
  const on = endRun(createRun(1), sim, r.progress);
  assert.deepEqual(on.summary.mastery, [{ ship: 'wayfarer', gained: 2, points: 33, rank: 2, reached: false }]);
  assert.deepEqual(on.progress.mastery.wayfarer.perks, ['b', 'a']);
  assert.deepEqual(endRun(createRun(1), sectorSim({ cleared: false }), progress).summary.mastery, [], 'an empty run earns none');
});

test("a saved summary keeps its mastery lines, repaired, a line saved before ships changed mid-run read as one; else none", () => {
  const line = { ship: 'gunship', gained: 3, points: 12, rank: 1, reached: true };
  const other = { ship: 'interceptor', gained: 1, points: 1, rank: 0, reached: false };
  assert.deepEqual(mergeSummary({ mastery: [line, other] }).mastery, [line, other]);
  assert.deepEqual(mergeSummary({ mastery: line }).mastery, [line], 'the single line of a summary saved before');
  assert.deepEqual(mergeSummary({ mastery: { ship: 'gunship', gained: 2.5, points: 'x', rank: 9, reached: 1 } }).mastery,
    [{ ship: 'gunship', gained: 2, points: 0, rank: 0, reached: false }]);
  for (const junk of [undefined, null, 'x', { ship: 'nope', gained: 3 }, { ship: 'toString', gained: 1 }, { ship: 'gunship', gained: 0 }]) {
    assert.deepEqual(mergeSummary({ mastery: junk }).mastery, [], JSON.stringify(junk));
    assert.deepEqual(mergeSummary({ mastery: [junk, line] }).mastery, [line], `${JSON.stringify(junk)} in a list`);
  }
});

test('a run banks once', () => {
  const r = endRun(createRun(1), sectorSim(), startingProgress(1));
  assert.equal(endRun(r.run, sectorSim(), r.progress), null);
});

test('a saved run summary is repaired field by field, or dropped when it is not a record', () => {
  const r = endRun(createRun(7), sectorSim(), startingProgress(1));
  assert.deepEqual(mergeSummary(JSON.parse(JSON.stringify(r.summary))), r.summary, 'a real summary comes back as it was');
  for (const junk of [null, undefined, 'run', 42, []]) assert.equal(mergeSummary(junk), null);
  assert.deepEqual(mergeSummary({ score: -5, best: 'lots', newBest: 'yes', sector: 0, kills: 3.7, credits: NaN, assisted: true }), {
    score: 0, best: 0, newBest: false, sector: 1, sectorsCleared: 0, kills: 3, credits: 0,
    fromScore: 0, fromSectors: 0, fromChips: 0, fromTwists: 0, fromRescues: 0, fromPort: 0, spent: 0, baseSpent: 0, fromWar: 0, mastery: [], standing: null, war: null, word: null, capital: null, pods: [],
  });
});

test('about one card in three from sector 3 is a planet sector; one at least once three sectors from sector 3 on had none', () => {
  let cards = 0, planets = 0, open = false, after3 = false;
  for (let seed = 1; seed <= 200; seed++) {
    for (const c of routeCards({ ...createRun(seed), sector: 3, lastPlanet: 0, route: [seed % 2] })) { cards++; if (c.planet) planets++; }
    if (!routeCards({ ...createRun(seed), sector: 4, lastPlanet: 0 }).some((c) => c.planet)) open = true; // sector 5: not due yet
    if (!routeCards({ ...createRun(seed), sector: 5, lastPlanet: 3 }).some((c) => c.planet)) after3 = true; // a planet at 3: not due
    assert.ok(routeCards({ ...createRun(seed), sector: 5, lastPlanet: 0 }).some((c) => c.planet), `seed ${seed}: sector 6 offers no planet`);
  }
  assert.ok(planets / cards > 0.25 && planets / cards < 0.42, `${planets} of ${cards}`);
  assert.ok(open, 'sector 5 always offers a planet');
  assert.ok(after3, 'a planet at sector 3 still forces one at sector 6');
});

test("a planet sector plans its space waves (its card's flow: see planetflow.test.js)", () => {
  for (const s of [3, 6, 11]) {
    assert.equal(waveCount(s, { spaceWaves: 1 }), 1);
    assert.equal(planWaves(createRng(s), s, 'belt', { spaceWaves: 2 }).length, 2);
  }
});

test('a chosen card starts its sector in space, a planet sector or not', () => {
  let run = createRun(7);
  for (let k = 2; k <= 10; k++) {
    const card = routeCards(run).at(-1);
    const next = advanceRun({ ...run, leg: 'orbit', carry: { combo: 3 } }, sectorSim(), card);
    assert.equal(next.planet, card.planet);
    assert.equal(next.leg, next.snared ? 'trap' : 'space'); // or first the jump trap, on the way there
    assert.equal(next.carry, null);
    run = next;
  }
});

/** A leg's sim, as foldLeg reads it. */
const LEG_LOADOUT = { primary: { id: 'pulse', level: 1 } };
const legSim = (over = {}) => sectorSim({
  combo: 3, comboTimer: 1.2, comboPart: 0.4, flawless: false, cleared: false, loadout: LEG_LOADOUT,
  player: {
    dmg: { hull: 42, hullMax: 100, shield: 17 }, flight: { boost: 6 }, selected: 1, novaArmed: false, consumables: [], pick: 0, overcharge: 0, perkUses: { secondWind: true, spare: false },
    secondaries: [{ slot: 0, charges: 2, rechargeT: 0.5, phase: 'locking' }, { slot: 2, charges: 0, rechargeT: 3 }],
    modules: [{ slot: 1, active: 0, cooldown: 7, wasHeld: false }],
  },
  ...over,
});

test('a leg hands the next one its score, hull (unrepaired), shield, boost, combo, flawless, armed state and the perks used, and banks its kills and chips', () => {
  const run = { ...createRun(5), sector: 4, planet: true, kills: 10, chips: 50, score: 900 };
  const next = foldLeg(run, legSim(), 'surface');
  assert.equal(next.leg, 'surface');
  assert.equal(next.score, 1200);
  assert.equal(next.hull, 42);
  assert.equal(next.slot, 2);
  assert.equal(next.kills, 15);
  assert.equal(next.chips, 75);
  assert.deepEqual(next.carry, {
    shield: 17, boost: 6, combo: 3, comboTimer: 1.2, comboPart: 0.4, flawless: false, loadout: LEG_LOADOUT, novaArmed: false, overcharge: 0, scan: 0, wing: [], beacon: null,
    perkUses: { secondWind: true, spare: false },
    secondaries: [{ slot: 0, charges: 2, rechargeT: 0.5 }, { slot: 2, charges: 0, rechargeT: 3 }],
    modules: [{ slot: 1, active: 0, cooldown: 7 }], ability: null, dark: null,
  });
  assert.equal(next.sector, 4);
  assert.equal(next.sectorsCleared, run.sectorsCleared);
  const last = sectorSim({ kills: 2, chips: 0, score: 3000 });
  assert.equal(advanceRun(next, last, first(next)).kills, 17, 'kills counted once across the legs');
  assert.equal(endRun(next, last, startingProgress(1)).summary.kills, 17);
});

test('restarting a sector from its space leg leaves the run as it entered the sector: no leg counts twice', () => {
  const entered = advanceRun(createRun(5), sectorSim({ score: 900, kills: 10, chips: 50, bounty: 30, rescue: 20, defeated: { dart: 4 }, sideDefeats: { compact: { dart: 4 } } }), { ...first(createRun(5)), planet: true });
  const surfaced = foldLeg(entered, legSim({ score: 2000, kills: 6, chips: 40, bounty: 70, rescue: 15, defeated: { dart: 3 }, sideDefeats: { compact: { dart: 1 }, rogue: { dart: 2 } } }), 'surface');
  assert.deepEqual(surfaced.sideDefeats, { compact: { dart: 5 }, rogue: { dart: 2 } }, 'the leg banks its record by side');
  const again = restartSector(surfaced, { twist: 'ion' });
  assert.deepEqual(again, { ...entered, twist: 'ion' });
  assert.deepEqual(again.sideDefeats, { compact: { dart: 4 } });
  assert.deepEqual(restartSector(entered, { sectorSeed: 7 }), { ...entered, sectorSeed: 7 }, 'on the space leg it is the same sector again');
  const flown = advanceRun(again, sectorSim({ score: 1500, kills: 4 }), first(again));
  assert.equal(flown.kills, entered.kills + 4, 'the first leg\'s kills counted once');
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
  assert.deepEqual(o.sector, {
    number: 4, curve: 4, boss: run.boss, twist: run.twist, mix: SOLO, territory: run.territory, hull: null, score: 0, slot: 0, capital: null, battle: null, planet: true, stage: 'surface', carry: run.carry, arena: 1600,
    destroyers: true,
    spaceWaves: 1, // a planet run made without its flow flies one wave
    consumables: [], pick: 0, pilots: null, squadron: [], hires: [], yours: null, foes: null,
    radio: { heard: '', said: '', turns: {}, line: null, met: {}, squadron: [], lost: 0 },
      brood: null, seeded: false, rack: null, plates: null,
  });
  assert.deepEqual(sectorOptions(run, { biome: 'lava' }).surface, { biome: 'lava', ground: null });
  assert.equal(sectorOptions({ ...run, leg: 'orbit' }).surface, null);
  const plain = sectorOptions({ ...run, planet: false, leg: 'space', carry: null });
  assert.equal(plain.seed, 777);
  assert.equal(plain.surface, null);
  assert.equal(plain.sector.stage, null);
});
