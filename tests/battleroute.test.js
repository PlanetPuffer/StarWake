// A fleet battle on the route (the fleet battles design, §1, "Built: PR 4"): a card marked as one, naming the rival,
// from about sector 7, about one card in eight after that, never two sectors running, and one due once BATTLE_DUE
// sectors have passed without one being offered. It claims its part of the sector mix's special share.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, hashSeed } from '../src/core/rng.js';
import { BATTLE_DUE, BATTLE_FROM, BATTLE_MIX, BATTLE_ODDS, battleCard, isBattle } from '../src/sim/battleroute.js';
import { SECTOR_MIX, SPECIAL_KINDS, drawMix, runShare } from '../src/sim/sectormix.js';
import { drawTerritory } from '../src/sim/territory.js';
import { advanceRun, createRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT } from './simkit.js';
import { capitalsOf, flying, fly } from './battlekit.js';
import { ARENA_RADIUS, BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { rankPerks } from '../src/sim/ranks.js';

const RIVAL = { compact: 'hegemony', hegemony: 'compact' };

/** A cleared sector, as the run reads one (see run.js advanceRun). */
const cleared = {
  score: 0, kills: 0, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, mission: null, battleOver: null,
  player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
};

/** A run for `side` standing in sector `sector`, its route `route`, as if it had flown there. */
const at = (seed, side, sector, extra = {}) => ({ ...createRun(seed, [], 'wayfarer', side, {}, 0), sector, route: Array.from({ length: sector - 1 }, (_, i) => (seed + i) % 2), ...extra });

test('the battle claims its slice of the special share after escort and defend, wingless, leaving room for intercept at escort\'s share', () => {
  assert.equal(BATTLE_FROM, 7);
  assert.equal(BATTLE_DUE, 10);
  assert.ok(BATTLE_ODDS >= 1 / 8 && BATTLE_ODDS <= 1 / 6, `odds ${BATTLE_ODDS}`);
  assert.deepEqual(SPECIAL_KINDS.map(([id]) => id), ['escort', 'defend', 'battle'], 'after both, so no objective draw moves');
  const escort = SPECIAL_KINDS.find(([id]) => id === 'escort')[1];
  assert.ok(SPECIAL_KINDS.reduce((n, [, share]) => n + share, 0) + escort <= SECTOR_MIX.special + 1e-9, 'intercept still fits');
  const entry = SPECIAL_KINDS.find(([id]) => id === 'battle');
  assert.deepEqual(entry, ['battle', runShare(BATTLE_ODDS), 0, 0]);
  assert.ok(SPECIAL_KINDS.reduce((n, [, share]) => n + share, 0) <= SECTOR_MIX.special + 1e-9, 'the special kinds never sum past their share');
  assert.deepEqual(BATTLE_MIX, { kind: 'battle', wing: 0 });
  const drawn = Array.from({ length: 4000 }, (_, seed) => drawMix(createRng(seed), 'compact', 9, 0)).filter(isBattle);
  assert.ok(Math.abs(drawn.length / 4000 - BATTLE_ODDS) < 0.015, `drawn ${drawn.length / 4000}`);
  for (const m of drawn) assert.deepEqual(m, BATTLE_MIX);
});

test("a battle is fought in the rival's space: the side whose capital yours fights", () => {
  for (const side of ['compact', 'hegemony']) {
    for (let seed = 0; seed < 50; seed++) assert.deepEqual(drawTerritory(createRng(seed), side, 9, BATTLE_MIX), { kind: 'rival', sides: [RIVAL[side]] });
  }
});

test('the card rule: from BATTLE_FROM, never a planet card, never right after a battle sector, at most one a draw', () => {
  assert.equal(battleCard(BATTLE_MIX, { k: BATTLE_FROM, planet: false, after: null, held: false }), true);
  assert.equal(battleCard(BATTLE_MIX, { k: BATTLE_FROM - 1, planet: false, after: null, held: false }), false);
  assert.equal(battleCard(BATTLE_MIX, { k: 9, planet: true, after: null, held: false }), false);
  assert.equal(battleCard(BATTLE_MIX, { k: 9, planet: false, after: { rival: 'hegemony' }, held: false }), false);
  assert.equal(battleCard(BATTLE_MIX, { k: 9, planet: false, after: null, held: true }), false);
  assert.equal(battleCard({ kind: 'solo' }, { k: 9, planet: false, after: null, held: false }), false);
});

test('on the cards: marked as a battle and naming the rival, no twist, no planet, no capital raid; the rules hold on every draw', () => {
  let battles = 0;
  for (const side of ['compact', 'hegemony']) {
    for (let seed = 0; seed < 300; seed++) {
      for (const sector of [BATTLE_FROM - 2, BATTLE_FROM - 1, BATTLE_FROM + 1, 12]) {
        const afterBattle = seed % 5 === 0;
        const run = at(seed, side, sector, afterBattle ? { battle: { rival: RIVAL[side] }, mix: BATTLE_MIX } : {});
        const cards = routeCards(run);
        const held = cards.filter((c) => isBattle(c.mix));
        assert.ok(held.length <= 1, 'at most one a draw');
        for (const c of cards) assert.equal(c.battleOffered, held.length > 0, 'every card says whether the draw offered one');
        for (const c of cards) assert.equal(c.battle === null, !isBattle(c.mix), 'a battle card, and only one, names its battle');
        if (sector + 1 < BATTLE_FROM || afterBattle) assert.equal(held.length, 0, `sector ${sector + 1}${afterBattle ? ' after a battle' : ''}`);
        for (const c of held) {
          battles++;
          assert.deepEqual(c.battle, { rival: RIVAL[side] });
          assert.deepEqual(c.territory, { kind: 'rival', sides: [RIVAL[side]] });
          assert.equal(c.twist, null);
          assert.equal(c.planet, false);
          assert.equal(c.capital, null);
        }
      }
    }
  }
  assert.ok(battles > 50, `${battles} battle cards drawn`);
});

test('an unaligned pilot never meets one, and a rank\'s extra card is never one', () => {
  for (let seed = 0; seed < 200; seed++) {
    assert.ok(routeCards(at(seed, null, 10)).every((c) => c.battle === null && !isBattle(c.mix)));
    const run = at(seed, 'compact', 10, { territory: { kind: 'yours', sides: ['hegemony'] } });
    const cards = routeCards(run, rankPerks(7));
    assert.ok(cards.slice(-1).every((c) => c.battle === null && !isBattle(c.mix)), `seed ${seed}`);
  }
});

test('one is due once BATTLE_DUE sectors from BATTLE_FROM on have offered none: a solo card of the draw becomes one', () => {
  let forced = 0;
  for (let seed = 0; seed < 300; seed++) {
    const k = BATTLE_FROM + BATTLE_DUE; // sectors BATTLE_FROM .. k − 1 offered none
    const run = at(seed, 'compact', k - 1, { lastBattle: 0 });
    const cards = routeCards(run);
    const plain = routeCards({ ...run, lastBattle: k - 1 });
    const eligible = plain.some((c) => !c.planet && !c.capital && c.mix.kind === 'solo');
    if (!plain.some((c) => isBattle(c.mix)) && eligible) forced++;
    if (eligible || plain.some((c) => isBattle(c.mix))) assert.ok(cards.some((c) => isBattle(c.mix)), `seed ${seed}: one is due`);
    // Nothing else on the cards moves: the due battle takes one card's place, on a stream of its own.
    cards.forEach((c, i) => {
      if (isBattle(c.mix) && !isBattle(plain[i].mix)) return;
      assert.deepEqual(c.sectorSeed, plain[i].sectorSeed);
      assert.equal(c.boss, plain[i].boss);
    });
    assert.ok(routeCards({ ...run, lastBattle: k - 2 }).length > 0);
  }
  assert.ok(forced > 60, `${forced} forced`);
  // One short of due, the cards are the plain draw.
  for (let seed = 0; seed < 50; seed++) {
    const run = at(seed, 'compact', BATTLE_FROM + BATTLE_DUE - 2, { lastBattle: 0 });
    assert.deepEqual(routeCards(run), routeCards({ ...run, lastBattle: run.sector }));
  }
});

test('the run carries the battle: its rival and the battle arena; the next sector neither; the last sector offered one', () => {
  for (let seed = 0; seed < 400; seed++) {
    const run = at(seed, 'compact', 9);
    const cards = routeCards(run);
    const card = cards.find((c) => isBattle(c.mix));
    if (!card) {
      assert.equal(advanceRun(run, cleared, cards[0]).lastBattle, run.lastBattle, 'none offered: as it was');
      continue;
    }
    const into = advanceRun(run, cleared, card);
    assert.deepEqual(into.battle, { rival: 'hegemony' });
    assert.equal(into.arena, BATTLE_ARENA_RADIUS);
    assert.equal(into.lastBattle, 10, 'offered in sector 10');
    const other = cards.find((c) => c !== card);
    if (other) assert.equal(advanceRun(run, cleared, other).lastBattle, 10, 'offered, even when not taken');
    const out = advanceRun(into, cleared, routeCards(into)[0]);
    assert.equal(out.battle, null);
    assert.equal(out.arena, ARENA_RADIUS);
    return;
  }
  assert.fail('no battle card in 400 seeds');
});

test("a battle card's sector is the battle the battle model holds (tests/battlemodel.test.js): built as the run builds it, it opens against the card's rival in the battle arena, with no waves, boss or twist", () => {
  for (const side of ['compact', 'hegemony']) {
    let seed = 0, card = null, run = null;
    while (!card) {
      run = at(seed++, side, 9);
      card = routeCards(run).find((c) => isBattle(c.mix));
    }
    const into = advanceRun(run, cleared, card);
    const { sector } = sectorOptions(into);
    assert.deepEqual(sector.battle, { rival: RIVAL[side] });
    assert.equal(sector.arena, BATTLE_ARENA_RADIUS);
    assert.equal(sector.twist, null);
    assert.equal(sector.planet, false);
    const sim = createSim({ loadout: mergeLoadout({}), ship: flying(side), ...sectorOptions(into) });
    sim.invincible = true;
    fly(sim, 2 * DT);
    assert.equal(sim.phase, 'battle');
    assert.equal(sim.waveTotal, 0);
    assert.equal(capitalsOf(sim).theirs.side, RIVAL[side]);
    assert.equal(sim.opening?.phase, 'warp', 'opening aboard your capital');
  }
});

// The rate (the owner's "not rare, not frequent"): over the real cards, a pilot picking at random at each warp.
test('measured: about one card in ten from sector 7, a battle about every nine or ten sectors flown from there', (t) => {
  const rng = createRng(hashSeed(11, 'battle rate'));
  let cards = 0, battleCards = 0, flown = 0, battles = 0, gaps = [], runs = 0;
  const perRun = [];
  for (const side of ['compact', 'hegemony']) {
    for (let r = 0; r < 300; r++) {
      let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, 0);
      let n = 0, last = null;
      while (run.sector < 20) {
        const offer = routeCards(run);
        if (run.sector + 1 >= BATTLE_FROM) {
          cards += offer.length;
          battleCards += offer.filter((c) => isBattle(c.mix)).length;
        }
        run = advanceRun(run, cleared, rng.pick(offer));
        if (run.sector >= BATTLE_FROM) flown++;
        if (run.battle) {
          battles++;
          if (run.sector <= 12) n++;
          if (last !== null) gaps.push(run.sector - last);
          last = run.sector;
        }
      }
      perRun.push(n);
      runs++;
    }
  }
  const cardRate = battleCards / cards, sectorRate = battles / flown;
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  t.diagnostic(`from sector ${BATTLE_FROM}: ${(cardRate * 100).toFixed(1)}% of cards, ${(sectorRate * 100).toFixed(1)}% of sectors flown (one in ${(1 / sectorRate).toFixed(1)}); a run to sector 12 meets ${mean(perRun).toFixed(2)} (none in ${perRun.filter((x) => x === 0).length} of ${runs}); the gap between two ${mean(gaps).toFixed(1)} sectors on average, ${Math.min(...gaps)} at least, ${Math.max(...gaps)} at most`);
  assert.ok(cardRate > 0.1 && cardRate < 0.15, `${cardRate}`);
  assert.ok(sectorRate > 0.08 && sectorRate < 0.16, `${sectorRate}`);
  assert.ok(Math.min(...gaps) >= 2, 'never two running');
});
