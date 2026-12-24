// Your capital's state through a run (see docs/superpowers/specs/2026-12-23-capital-tab-design.md, §3 and §7): the run
// holds it from launch, a sector's end changes it and the next sector's cards and numbers with it, and the bank keeps it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceRun, createRun, endRun, leavingLoses, mergeSummary, routeCards, sectorOptions } from '../src/sim/run.js';
import { startingProgress } from '../src/sim/progress.js';
import { CAPITAL_PARTS, WHOLE_PERKS, capitalPerks, homeAfter, launchHome } from '../src/sim/capitalstate.js';
import { BATTLE_DUE, isBattle } from '../src/sim/battleroute.js';
import { capitalOf } from '../src/sim/yourcapital.js';
import { NO_PERKS } from '../src/sim/ranks.js';

const flownIn = (over = {}) => ({
  score: 1000, kills: 2, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' }, ship: { warpRepair: 0.2 },
  player: { alive: true, dmg: { hull: 50, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 }, home: null, battleOver: null, battleLeft: null,
  battleStatus: () => ({ ours: { hp: 1, max: 1 }, theirs: { hp: 1, max: 1 } }), ...over,
});
const launch = (seed, side = 'compact', broken = [], { levels = {}, ...over } = {}) => ({ ...createRun(seed, [], 'wayfarer', side, {}, 0, [], [], '', null, null, [], { broken, levels }), ...over });
const numbers = (...broken) => capitalPerks({ broken, levels: {} });
const save = (side = 'compact', broken = []) => ({ ...startingProgress(1), side, capitals: broken.length ? { [side]: { broken } } : {} });
const brokenIn = (r, side = 'compact') => r.progress.capitals[side]?.broken ?? [];
const BATTLE = { rival: 'hegemony' };
const SQUAD = { kind: 'squadron', role: 'defence', wing: 2, capital: 'meridian' };
const beside = { cap: { alive: true }, fleet: null };

test("the run takes the state of its own side's ship at launch, and hands its sectors the numbers alone", () => {
  const run = launch(1, 'compact', ['bays', 'decks']);
  assert.deepEqual(run.home, launchHome({ broken: ['bays', 'decks'], levels: {} }));
  assert.deepEqual(sectorOptions(run).sector.yours, numbers('bays', 'decks'));
  assert.deepEqual(sectorOptions(launch(1)).sector.yours, WHOLE_PERKS);
  assert.equal(launch(1, null).home, null, 'no side, no ship');
  assert.equal(launch(1, 'bloom').home, null, "the Hive-ark is not one of the navies'");
  assert.equal(sectorOptions(launch(1, null)).sector.yours, null);
});

test('a battle flown on from is felt in the next sector; any other leaves the ship as it was', () => {
  const run = launch(4, 'compact', ['engines'], { sector: 8, battle: BATTLE });
  const won = flownIn({ battleOver: 'won', battleLeft: ['bays'] }), next = advanceRun(run, won, routeCards(run)[0]);
  assert.deepEqual(next.home, { broken: ['bays', 'engines'], hit: ['bays'], lost: false, levels: {} });
  assert.deepEqual(sectorOptions(next).sector.yours, numbers('bays', 'engines'));
  const plain = launch(4, 'compact', ['engines'], { sector: 3, mix: SQUAD });
  assert.deepEqual(advanceRun(plain, flownIn({ home: beside }), routeCards(plain)[0]).home, plain.home);
});

test('with its engines broken it joins fewer sectors, and no other part of a card moves; whole, the cards are as they were', () => {
  const count = { whole: 0, broken: 0 };
  for (let seed = 1; seed <= 700; seed++) {
    const run = launch(seed, 'compact', [], { sector: 7 }), slow = launch(seed, 'compact', ['engines'], { sector: 7 });
    const a = routeCards(run), b = routeCards(slow);
    assert.deepEqual(a, routeCards({ ...run, home: undefined }), 'as it was before the ship had a state');
    a.forEach((card, i) => {
      const { capital: here, ...mix } = card.mix, { capital: there, ...same } = b[i].mix;
      assert.deepEqual([{ ...card, mix }, there ?? here], [{ ...b[i], mix: same }, here], 'never one it was not in whole');
      count.whole += here ? 1 : 0;
      count.broken += there ? 1 : 0;
    });
  }
  assert.ok(count.broken > 0 && count.broken < 0.75 * count.whole, JSON.stringify(count));
});

test('with its engines improved it joins more attacks, then every squadron sector, and no other part of a card moves', () => {
  const held = { 0: { defence: 0, attack: 0 }, 1: { defence: 0, attack: 0 }, 2: { defence: 0, attack: 0 } }, drawn = { defence: 0, attack: 0 };
  for (let seed = 1; seed <= 700; seed++) {
    const cards = [0, 1, 2].map((engines) => routeCards(launch(seed, 'compact', [], { sector: 6, levels: engines ? { engines } : {} })));
    cards[0].forEach((card, i) => {
      if (card.mix.kind !== 'squadron' || card.planet) return;
      drawn[card.mix.role]++;
      cards.forEach((all, engines) => {
        const { capital: here, ...mix } = all[i].mix, { capital: _, ...plain } = card.mix;
        assert.deepEqual({ ...all[i], mix }, { ...card, mix: plain });
        held[engines][card.mix.role] += here ? 1 : 0;
      });
    });
  }
  assert.ok(drawn.attack > 90 && drawn.defence > 90, JSON.stringify(drawn));
  assert.equal(held[1].defence, held[0].defence, 'the first is for attacks alone');
  assert.ok(Math.abs(held[1].attack / drawn.attack - 0.8) < 0.08, JSON.stringify(held));
  assert.deepEqual(held[2], drawn, 'all of them');
});

test('a run launched with improvements keeps them through its sectors and its bank, and lands them all broken without losing one', () => {
  const levels = { bays: 2, decks: 1 }, run = launch(4, 'compact', [], { sector: 8, battle: BATTLE, levels }), progress = { ...save(), capitals: { compact: { broken: [], levels } } };
  assert.deepEqual(sectorOptions(run).sector.yours, capitalPerks({ broken: [], levels }));
  const lost = flownIn({ cleared: false, battleOver: 'lost', battleLeft: [...CAPITAL_PARTS] });
  assert.deepEqual(advanceRun(run, lost, routeCards(run)[0]).home.levels, levels);
  assert.deepEqual(endRun(run, lost, progress).progress.capitals, { compact: { broken: [...CAPITAL_PARTS], levels } });
});

test('a war won is counted for the side it was won for; a lost one, and a run that ends none, are not', () => {
  const end = (line, tally, warsWon) => {
    const run = launch(3), war = { ...run.war, line };
    const progress = { ...save(), warsWon, war: { ...startingProgress(1).war, campaign: { ...startingProgress(1).war.campaign, line } } };
    const r = endRun({ ...run, sector: 10, sectorsCleared: 9, war: { ...war, ...tally } }, flownIn(), progress);
    return [r.summary.war.resolved?.won ?? null, r.progress.warsWon];
  };
  assert.deepEqual(end(97, { fleetWon: 20 }, {}), [true, { compact: 1 }]);
  assert.deepEqual(end(97, { fleetWon: 20 }, { compact: 2, hegemony: 1 }), [true, { compact: 3, hegemony: 1 }]);
  assert.deepEqual(end(-97, { fleetLost: 20 }, { compact: 2 }), [false, { compact: 2 }]);
  assert.deepEqual(end(0, {}, { compact: 2 }), [null, { compact: 2 }]);
});

test('lost in a battle, no card of the run brings it and no battle is offered, though one is due', () => {
  let battles = 0, held = 0;
  const perks = { ...NO_PERKS, routeExtra: 1 };
  for (let seed = 1; seed <= 400; seed++) {
    const over = { sector: 6 + BATTLE_DUE + 1, territory: { kind: 'yours', sides: ['hegemony'], wing: 0 } };
    const run = launch(seed, 'compact', [], over), lost = { ...run, home: { broken: [...CAPITAL_PARTS], hit: [], lost: true, levels: { engines: 2 } } };
    battles += routeCards(run, perks).some((c) => isBattle(c.mix));
    held += routeCards(run, perks).some((c) => capitalOf(c.mix));
    for (const cards of [routeCards(lost, perks), routeCards(run, perks, {}, lost.home)]) for (const c of cards) {
      assert.ok(!isBattle(c.mix) && !c.battle && capitalOf(c.mix) === null, `seed ${seed}`);
    }
  }
  assert.ok(battles > 100 && held > 50, `${battles} ${held}`);
});

test('the cards after a sector are drawn for the ship as that sector left it', () => {
  const run = launch(2, 'compact', [], { sector: 8, battle: BATTLE }), sim = flownIn({ battleOver: 'lost', battleLeft: [...CAPITAL_PARTS] });
  const cards = routeCards(run, NO_PERKS, {}, homeAfter(run.home, run.battle, sim)), next = advanceRun(run, sim, cards[0]);
  assert.equal(next.home.lost, true);
  assert.deepEqual(cards, routeCards({ ...run, home: next.home }));
});

test('a run that ends in an uncleared sector beside it breaks one part of it; cleared, elsewhere or in a battle won, none', () => {
  const run = launch(5, 'compact', [], { sector: 5, mix: SQUAD }), end = (r, sim) => brokenIn(endRun(r, sim, save()));
  const one = end(run, flownIn({ cleared: false, home: beside }));
  assert.equal(one.length, 1);
  assert.deepEqual(end(run, flownIn({ cleared: false, home: beside })), one, 'the same run, the same part');
  assert.deepEqual(end(run, flownIn({ home: beside })), [], 'cleared');
  assert.deepEqual(end({ ...run, mix: { kind: 'solo' } }, flownIn({ cleared: false })), [], 'it was not there');
  assert.deepEqual(end({ ...run, battle: BATTLE }, flownIn({ battleOver: 'won', battleLeft: [], home: { cap: { alive: true }, fleet: {} } })), []);
  assert.deepEqual(end({ ...run, battle: BATTLE }, flownIn({ cleared: false, battleOver: 'won', battleLeft: ['bays'], home: { cap: { alive: true }, fleet: {} } })), ['bays'], 'and one won but not left by the gate is the battle\'s alone');
  const bloom = launch(5, 'bloom', [], { sector: 5, mix: { ...SQUAD, capital: 'hiveark' } });
  assert.deepEqual(endRun(bloom, flownIn({ cleared: false, home: beside }), save('bloom')).progress.capitals, {});
});

test('a battle left before it is decided breaks the defences and the decks', () => {
  const run = launch(5, 'compact', [], { sector: 8, battle: BATTLE });
  assert.deepEqual(brokenIn(endRun(run, flownIn({ cleared: false }), save())), ['defences', 'decks']);
});

test('as a run banks its crews mend one part that was broken before it, after two sectors cleared; the other navy\'s ship waits', () => {
  const progress = { ...save('compact', ['bays', 'engines']), capitals: { compact: { broken: ['bays', 'engines'] }, hegemony: { broken: ['decks'] } } };
  const end = (cleared, over = {}) => endRun(launch(3, 'compact', ['bays', 'engines'], { sectorsCleared: cleared }), flownIn(over), progress).progress.capitals;
  assert.deepEqual(end(1), { compact: { broken: ['engines'] }, hegemony: { broken: ['decks'] } }, 'the sector it ends in counts, once cleared');
  assert.deepEqual(end(1, { cleared: false }).compact.broken, ['bays', 'engines']);
  const fought = endRun(launch(3, 'compact', ['bays', 'engines'], { sectorsCleared: 7, sector: 8, battle: BATTLE }), flownIn({ battleOver: 'won', battleLeft: ['bays'] }), progress);
  assert.deepEqual(brokenIn(fought), ['bays'], 'the bays were hit again: the engines are mended');
});

test("the run's summary says what is broken, and nothing of a whole ship; a saved one is repaired", () => {
  const { summary } = endRun(launch(5, 'compact', [], { sector: 8, battle: BATTLE }), flownIn({ cleared: false }), save());
  assert.deepEqual(summary.capital, { design: 'meridian', broken: ['defences', 'decks'] });
  assert.deepEqual(mergeSummary(JSON.parse(JSON.stringify(summary))).capital, summary.capital);
  assert.equal(endRun(launch(5), flownIn(), save()).summary.capital, null);
  assert.equal(endRun(launch(5, null), flownIn(), save(null)).summary.capital, null);
  for (const bad of [undefined, 4, { design: 'hiveark', broken: ['bays'] }, { design: 'meridian', broken: [] }, { design: 'meridian', broken: 'x' }]) assert.equal(mergeSummary({ ...summary, capital: bad }).capital, null);
});

/** An undecided battle with the two hull bars at these shares. */
const bars = (ours, theirs) => ({ cleared: false, battleStatus: () => ({ ours: { hp: ours, max: 1 }, theirs: { hp: theirs, max: 1 } }) });

test('every way out of a battle, losing, even and ahead: only dying or staying ahead spares you a loss', () => {
  const run = launch(2, 'compact', [], { sector: 8, sectorsCleared: 7, battle: BATTLE });
  // End run and closing the page both bank the run (endRun); dying banks it too, with you dead; a jump goes on (advanceRun).
  const bank = (sim) => {
    const r = endRun(run, sim, save());
    return [brokenIn(r), r.summary.war.reasons.map((x) => x.key).filter((k) => k.startsWith('fleet')), r.progress.battlesWon];
  };
  const lost = bank(flownIn({ cleared: false, battleOver: 'lost', battleLeft: [...CAPITAL_PARTS] }));
  assert.deepEqual(lost, [[...CAPITAL_PARTS], ['fleetLost'], {}], 'staying to lose');
  const losing = flownIn(bars(0.4, 0.5));
  assert.deepEqual(bank(losing), lost, 'End run, or the page closed');
  const card = routeCards(run)[0];
  const on = advanceRun(run, losing, card);
  assert.deepEqual([on.home.broken, on.home.lost, on.war.fleetLost], [[...CAPITAL_PARTS], true, 1], 'jumped out');
  for (const [ours, theirs] of [[0.5, 0.5], [1, 1], [0.6, 0.5]]) {
    const left = flownIn(bars(ours, theirs));
    assert.deepEqual(bank(left), [['defences', 'decks'], [], {}], `left at ${ours} to ${theirs}`);
    const next = advanceRun(run, left, card);
    assert.deepEqual([next.home.broken, next.home.lost, next.war.fleetLost ?? 0], [['defences', 'decks'], false, 0]);
    assert.equal(leavingLoses(run, left), false);
  }
  for (const [ours, theirs] of [[0.4, 0.5], [0.5, 0.5], [0.6, 0.5]]) {
    const died = flownIn({ ...bars(ours, theirs), player: { ...losing.player, alive: false } });
    assert.deepEqual(bank(died), [['defences', 'decks'], [], {}], `dying at ${ours} to ${theirs} is not leaving`);
  }
  assert.equal(leavingLoses(run, losing), true);
  assert.equal(leavingLoses(launch(2), losing), false, 'no battle');
  assert.equal(leavingLoses(run, flownIn({ battleOver: 'lost' })), false, 'lost already');
});
