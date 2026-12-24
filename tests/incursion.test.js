// Bloom incursions (the incursion design): the Bloom's own space on the route, a card you may take and never one you
// must, warned of, paying more, and sized by who flies. Its bands are in tests/curve.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import {
  BLOOM_FIELD, BLOOM_FROM, BORDER_FROM, INCURSION_PAY, TERRITORY_MAP, UNALIGNED_MAP, bloomHeld, bloomIn, drawTerritory,
} from '../src/sim/territory.js';
import { INCURSION_WAVES, advanceRun, createRun, endRun, masteryGained, planWaves, routeCards } from '../src/sim/run.js';
import { SOLO, fieldRoom } from '../src/sim/sectormix.js';
import { RAIDED } from '../src/sim/capitalraid.js';
import { CLEAR_BONUS, createSim } from '../src/sim/world.js';
import { startingProgress, standingOf } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { cardLines } from '../src/ui/routemodel.js';
import { destinationTag } from '../src/ui/frontmapmodel.js';
import { Vector3 } from 'three';
import { hullPoint } from '../src/sim/boss.js';
import { BREATH } from '../src/sim/finisher.js';
import { typed, watch } from './capitalkit.js';
import { DT, controls } from './simkit.js';

const INCURSION = Object.freeze({ kind: 'rival', sides: Object.freeze(['bloom']) });
const NAVIES = ['compact', 'hegemony'];
const PILOTS = [null, ...NAVIES];
const draws = (side, sector, n = 4000) => Array.from({ length: n }, (_, seed) => drawTerritory(createRng(seed), side, sector, SOLO));
const share = (list, f) => list.filter(f).length / list.length;
/** A run of `side` at sector `sector` (the next cards are sector + 1's). */
const runAt = (seed, side, sector) => ({ ...createRun(seed, [], 'wayfarer', side), sector });
/** What advanceRun reads of a sim left: cleared unless `over` says. */
const left = (over = {}) => ({
  score: 0, kills: 0, defeated: {}, elites: {}, sideDefeats: {}, chips: 0, stowed: {}, bounty: 0, rescue: 0, cleared: true,
  ship: { warpRepair: 0 }, plan: { environment: 'belt' }, battleStatus: () => null, player: { alive: true, dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 }, ...over,
});

test("a navy pilot's second rival slot is the Bloom's own space from BLOOM_FROM; a Bloom pilot never meets it", () => {
  const odds = Object.fromEntries(TERRITORY_MAP);
  for (const side of NAVIES) {
    assert.ok(Math.abs(share(draws(side, BLOOM_FROM), bloomHeld) - odds.rival2) < 0.02, side);
    assert.ok(!draws(side, BLOOM_FROM - 1).some(bloomIn), `${side}: nothing of the Bloom's before BLOOM_FROM`);
  }
  for (const sector of [BLOOM_FROM, BORDER_FROM, 12]) assert.ok(!draws('bloom', sector).some(bloomIn), `sector ${sector}`);
});

test("an unaligned pilot's map: incursions and each navy's borders with the Bloom, out of open space's share, from the same sectors", () => {
  const sum = (map) => map.reduce((n, [, p]) => n + p, 0);
  assert.ok(Math.abs(sum(UNALIGNED_MAP) - 1) < 1e-9);
  assert.deepEqual(UNALIGNED_MAP.slice(0, 3), TERRITORY_MAP.slice(0, 3), 'the navies and their border as they were');
  const odds = Object.fromEntries(UNALIGNED_MAP), open = Object.fromEntries(TERRITORY_MAP).open;
  assert.ok(Math.abs(odds.incursion + odds.bloomBorder + odds.open - open) < 1e-9);
  const late = draws(null, BORDER_FROM, 20000), border = (t) => t.kind === 'border' && t.sides[1] === 'bloom';
  assert.ok(Math.abs(share(late, bloomHeld) - odds.incursion) < 0.01);
  assert.ok(Math.abs(share(late, border) - odds.bloomBorder) < 0.01);
  assert.deepEqual([...new Set(late.filter(border).map((t) => t.sides[0]))].sort(), NAVIES);
  const early = draws(null, BORDER_FROM - 1);
  assert.ok(early.some(bloomHeld) && !early.some(border), 'incursions from BLOOM_FROM, borders not before BORDER_FROM');
  assert.ok(!draws(null, BLOOM_FROM - 1).some(bloomIn));
});

test('never the only way on: every draw holds a card that is no incursion, and about one warp in three offers one from sector 3', () => {
  for (const side of PILOTS) {
    let warps = 0, offered = 0;
    for (let seed = 1; seed <= 3000; seed++) {
      const k = 3 + (seed % 12);
      const cards = routeCards(runAt(seed, side, k - 1));
      assert.ok(cards.some((c) => !bloomHeld(c.territory)), `${side} seed ${seed}: only incursions`);
      warps++;
      if (cards.some((c) => bloomHeld(c.territory))) offered++;
    }
    const [lo, hi] = side ? [0.22, 0.42] : [0.1, 0.25];
    assert.ok(offered / warps > lo && offered / warps < hi, `${side}: ${(offered / warps).toFixed(3)} of warps offer one`);
  }
  for (let seed = 1; seed <= 400; seed++) assert.ok(!routeCards(runAt(seed, 'bloom', 8)).some((c) => bloomHeld(c.territory)), 'a Bloom pilot is offered none');
});

test('a redrawn last card is a whole card of its own: its planet as its space has it, and no Hive-ark left on it', () => {
  for (const side of PILOTS) {
    for (let seed = 1; seed <= 1500; seed++) {
      for (const card of routeCards(runAt(seed, side, 8))) {
        if (card.planet) assert.equal(card.biome === 'alien', bloomIn(card.territory), `${side} seed ${seed}`);
        if (card.capital === RAIDED.bloom) assert.ok(bloomHeld(card.territory), `${side} seed ${seed}: a Hive-ark outside an incursion`);
        if (bloomHeld(card.territory)) assert.deepEqual([card.mix.kind, card.battle], ['solo', null], `${side} seed ${seed}`);
      }
    }
  }
});

test('a pilot who never picks one never meets one', () => {
  for (const side of PILOTS) {
    for (let seed = 1; seed <= 60; seed++) {
      let run = createRun(seed, [], 'wayfarer', side);
      for (let s = 2; s <= 15; s++) {
        const card = routeCards(run).find((c) => !bloomHeld(c.territory));
        run = advanceRun(run, left(), card);
        assert.ok(!bloomHeld(run.territory), `${side} seed ${seed} sector ${s}`);
      }
    }
  }
});

test("an incursion's waves are planned for who flies, and no other sector's sizes change", () => {
  const plan = (you, territory) => planWaves(createRng(7).fork('waves'), 12, null, { you, territory, sideRng: createRng(7).fork('wave sides') });
  const held = { ...INCURSION_WAVES.compact };
  const before = { bloom: plan('compact', INCURSION), rival: plan('compact', { kind: 'rival', sides: ['hegemony'] }), other: plan('hegemony', INCURSION) };
  try {
    INCURSION_WAVES.compact.bodies = held.bodies / 2;
    const bodies = (waves) => waves.flat().reduce((n, g) => n + g.count, 0);
    assert.ok(bodies(plan('compact', INCURSION)) < 0.75 * bodies(before.bloom));
    assert.deepEqual(plan('compact', { kind: 'rival', sides: ['hegemony'] }), before.rival);
    assert.deepEqual(plan('hegemony', INCURSION), before.other);
  } finally {
    Object.assign(INCURSION_WAVES.compact, held);
  }
  assert.ok(fieldRoom(INCURSION, SOLO) === BLOOM_FIELD);
});

/** A boss-less sector-`n` sim held by `territory`, skipped to its clear: the clear's event and the sim. */
function cleared(territory, n) {
  const sim = createSim({ seed: 3, environment: 'belt', tuning: TUNING_DEFAULTS, sector: { number: n, boss: null, hull: null, score: 0, slot: 0, territory, mix: SOLO } });
  sim.invincible = true;
  for (let i = 0; i < 4000 && !sim.cleared; i++) {
    sim.skipWave();
    for (let k = 0; k < 30; k++) sim.step(DT, controls(sim));
  }
  const clear = sim.drainEvents().find((e) => e.type === 'sectorClear');
  return { sim, clear };
}

test("only an unaligned pilot's border with the Bloom is lighter: an objective's attacks, planned for no one, are a navy's", () => {
  const border = { kind: 'border', sides: ['hegemony', 'bloom'] };
  const bodies = (you) => Array.from({ length: 20 }, (_, seed) => planWaves(createRng(seed).fork('waves'), 12, null, { you, territory: border, sideRng: createRng(seed).fork('wave sides') })
    .flat().reduce((n, g) => n + g.count, 0)).reduce((a, b) => a + b, 0);
  assert.equal(bodies(undefined), bodies('compact'));
  assert.ok(bodies(null) < bodies('compact'));
});

test('an incursion cleared pays its clear bonus INCURSION_PAY times; no other sector does', () => {
  assert.equal(INCURSION_PAY, 1.5);
  const there = cleared(INCURSION, 8).clear, away = cleared({ kind: 'open', sides: ['rogue'] }, 8).clear;
  assert.equal(there.flawless, away.flawless);
  assert.equal(there.bonus - away.bonus, (INCURSION_PAY - 1) * CLEAR_BONUS * 8, `${there.bonus} against ${away.bonus}`);
});

test("an incursion's capital pays INCURSION_PAY times: its parts, its clear share and its finisher", () => {
  const raid = (territory) => {
    const sim = createSim({ seed: 3, environment: 'belt', sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0, capital: RAIDED.bloom, mix: SOLO, territory } });
    sim.invincible = true;
    const events = [], run = (seconds) => { watch(sim, seconds, (e) => { events.push(e); }); };
    run(6);
    const cap = sim.capitals[0];
    sim.skipWave();
    run(0.2);
    // A shot down the maw's throat into its heart (see hiveark.test.js).
    const heart = sim.finisher.parts[0], from = hullPoint(cap, new Vector3(0, -30, BREATH.lips - 25), new Vector3());
    sim.player.flight.position.copy(from);
    sim.projectiles.spawn({ pos: from.clone(), vel: heart.flight.position.clone().sub(from).setLength(400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    run(0.5);
    return { parts: cap.payScale, share: typed(events, 'sectorClear')[0].boss, finish: typed(events, 'capitalFinished')[0].pay };
  };
  const there = raid(INCURSION), away = raid({ kind: 'rival', sides: ['rogue'] });
  for (const what of ['parts', 'share', 'finish']) assert.ok(Math.abs(there[what] / away[what] - INCURSION_PAY) < 0.001, `${what}: ${there[what]} against ${away[what]}`);
});

test('an incursion cleared gives its standing INCURSION_PAY times, mastery as any sector', () => {
  const stood = (territory, boss) => {
    const run = { ...createRun(5, [], 'wayfarer', 'compact'), sector: 6, territory, boss };
    const sim = left({ defeated: boss ? { [boss]: 1 } : {} });
    const bank = endRun(run, sim, startingProgress(1));
    return { standing: standingOf(bank.progress, 'compact'), mastery: masteryGained(run, sim) };
  };
  const open = { kind: 'open', sides: ['rogue'] };
  assert.deepEqual(stood(INCURSION, 'carrier'), { standing: 3, mastery: 2 });
  assert.deepEqual(stood(open, 'carrier'), { standing: 2, mastery: 2 });
  assert.deepEqual(stood(INCURSION, null), { standing: 2, mastery: 1 }); // half a point over, rounded up
  // Over a run the halves add up before rounding: two boss-less incursions are 3 standing, not 4.
  let run = { ...createRun(5, [], 'wayfarer', 'compact'), sector: 6, territory: INCURSION, boss: null };
  run = advanceRun(run, left(), { ...routeCards(run)[0], territory: INCURSION, boss: null, mix: SOLO, capital: null, battle: null, planet: false });
  assert.equal(standingOf(endRun(run, left(), startingProgress(1)).progress, 'compact'), 3);
  // Not cleared, it gives nothing over.
  const died = endRun({ ...createRun(5, [], 'wayfarer', 'compact'), sector: 6, territory: INCURSION }, left({ cleared: false }), startingProgress(1));
  assert.equal(standingOf(died.progress, 'compact'), 0);
});

test("its card says what it is, that it is dangerous and what it pays, to a pilot with a side and without", () => {
  const card = { territory: INCURSION, mix: SOLO, environment: 'belt', planet: false, boss: null, twist: null, capital: null, battle: null };
  const texts = (c, aligned) => cardLines(c, 8, aligned).map((l) => l.text);
  assert.deepEqual(texts(card, true).slice(0, 2), ['BLOOM INCURSION · DANGEROUS', 'REWARD · +50% CLEAR BONUS AND STANDING']);
  assert.equal(texts(card, false)[1], 'REWARD · +50% CLEAR BONUS');
  assert.equal(texts({ ...card, capital: 'hiveark' }, true)[1], 'REWARD · +50% CLEAR BONUS, SHIP PAY AND STANDING');
  assert.ok(!texts(card, true).some((t) => t.includes('BLOOM SPACE')));
  assert.equal(destinationTag(card, 'bloom', { aligned: true }), 'INCURSION');
});
