// The Hive-ark's own damage, healing and improvements (docs/superpowers/specs/2026-12-23-capital-tab-design.md, §7): what
// each part changes broken and grown, what it costs, what a run does to it, and that the save keeps it. What the tab says:
// capitalmodel.test.js; Regrow and
// the time in its maw: regrow.test.js; how it looks: arklook.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARK_PARTS, SHIP_PARTS, mergeScars } from '../src/sim/capitalparts.js';
import { ARK_RANK, FIX_PRICE, IMPROVE_PRICES, LEVELS_MOST, WHOLE_PERKS, YOUR_CAPITAL_ODDS, buyOwn, capitalPerks, fixCapital, improveCapital, launchHome, leftBeside, mended, mergeCapitals, nextLevel } from '../src/sim/capitalstate.js';
import { createRng } from '../src/core/rng.js';
import { sanitizeSave } from '../src/platform/savemerge.js';
import { advanceRun, createRun, endRun, mergeSummary, routeCards, sectorOptions } from '../src/sim/run.js';
import { chooseSide, resetProgress, startingProgress } from '../src/sim/progress.js';
import { REGROW_SECTORS, regrowOf, settleBrood, starterBrood } from '../src/sim/brood.js';
import { RANK_TITLES, STANDING_RANKS } from '../src/sim/sides.js';
import { broodFile } from '../src/ui/broodmodel.js';

const CAPTAIN = { bloom: { points: STANDING_RANKS[ARK_RANK - 1] } }, SHORT = { bloom: { points: STANDING_RANKS[ARK_RANK - 1] - 1 } };
const RICH = { ...startingProgress(1), side: 'bloom', credits: 35000, standing: CAPTAIN };
const but = (ship, over) => assert.deepEqual(capitalPerks({ broken: [], levels: {}, ...ship }), { ...WHOLE_PERKS, improved: { levels: ship.levels ?? {}, dark: (ship.broken ?? []).filter((id) => ship.levels?.[id]) }, ...over }, JSON.stringify(ship));

test('it has three parts, which a broken one makes worse in one way each', () => {
  assert.deepEqual([ARK_PARTS, SHIP_PARTS.bloom], [['sacs', 'bladders', 'gut'], ARK_PARTS]);
  but({ broken: ['sacs'] }, { orders: { battle: 0, sector: 0 } });
  but({ broken: ['bladders'] }, { odds: { defence: 0.6, attack: 0.3 } });
  but({ broken: ['gut'] }, { service: 1.5 });
});

test('five improvements, each doing its one thing, asleep while its part is broken', () => {
  but({ levels: { sacs: 1 } }, { quick: true });
  but({ levels: { sacs: 2 } }, { quick: true, freeRegrow: true });
  but({ levels: { bladders: 1 } }, { odds: { ...YOUR_CAPITAL_ODDS, defence: 1 } });
  but({ levels: { gut: 1 } }, { sooner: 1 });
  but({ levels: { gut: 2 } }, { sooner: 1, service: 0.5 });
  but({ broken: ['sacs'], levels: { sacs: 2 } }, { orders: { battle: 0, sector: 0 } });
  but({ broken: ['bladders'], levels: { bladders: 1 } }, { odds: { defence: 0.6, attack: 0.3 } });
  but({ broken: ['gut'], levels: { gut: 2 } }, { service: 1.5 });
});

test('healing is 800 a part; growing 5,000 then 10,000, 35,000 for all five, the second for a Captain of the Bloom', () => {
  assert.equal(RANK_TITLES[ARK_RANK], 'Captain');
  const hurt = { ...RICH, capitals: { bloom: { broken: ['sacs', 'gut'], own: ['veil'] } } };
  assert.deepEqual(fixCapital(hurt, 'gut').progress.capitals, { bloom: { broken: ['sacs'], own: ['veil'] } });
  assert.equal(fixCapital(hurt, 'all').progress.credits, 35000 - 2 * FIX_PRICE);
  assert.deepEqual([nextLevel(hurt, 'sacs'), improveCapital(hurt, 'sacs')], [null, { ok: false }], 'a broken part is healed first');
  let p = RICH;
  for (const id of ARK_PARTS) for (let level = 1; level <= LEVELS_MOST[id]; level++) {
    assert.deepEqual(nextLevel(p, id), { level, price: IMPROVE_PRICES[level - 1], locked: false });
    p = improveCapital(p, id).progress;
  }
  assert.deepEqual([p.credits, p.capitals], [0, { bloom: { broken: [], levels: { sacs: 2, bladders: 1, gut: 2 } } }]);
  for (const id of [...ARK_PARTS, 'bays', 'decks']) assert.equal(nextLevel(p, id), null, id);
  const below = { ...RICH, standing: SHORT, warsWon: { compact: 3 }, capitals: { bloom: { broken: [], levels: { gut: 1 } } } };
  assert.deepEqual([nextLevel(below, 'gut'), improveCapital(below, 'gut')], [{ level: 2, price: 10000, locked: true }, { ok: false }]);
  assert.equal(nextLevel(below, 'sacs').locked, false);
  assert.equal(nextLevel({ ...RICH, side: 'compact' }, 'sacs'), null, "no navy's ship has any");
});

test('the save keeps its damage, what it grew and its own upgrades, field by field; an old one is whole and grown nowhere; no part goes to the wrong ship', () => {
  const load = (progress) => sanitizeSave({ keys: { progress: JSON.parse(JSON.stringify(progress)) } }, 1).keys.progress;
  const ark = { broken: ['bladders'], levels: { sacs: 2, gut: 1 }, own: ['veil'] }, navy = { broken: ['bays'], levels: { decks: 3 } };
  assert.deepEqual(load({ ...RICH, capitals: { bloom: ark, compact: navy } }).capitals, { bloom: ark, compact: navy });
  assert.deepEqual(load({ ...RICH, capitals: { bloom: { broken: [], own: ['veil'] } } }).capitals, { bloom: { broken: [], own: ['veil'] } }, 'as it was saved before it had parts');
  assert.deepEqual(load({ ...RICH, capitals: undefined }).capitals, {});
  assert.deepEqual(mergeCapitals({ bloom: { broken: ['gut', 'bays', 'sacs', 'gut'], levels: { sacs: 9, bladders: 1.8, gut: -1, engines: 2 } }, compact: { broken: ['sacs'], levels: { gut: 1 } } }),
    { bloom: { broken: ['sacs', 'gut'], levels: { sacs: 2, bladders: 1 } } });
  assert.equal(mergeScars({ side: 'compact', broken: ['sacs'] }), null);
  assert.deepEqual(mergeSummary({ sector: 3, score: 1, best: 2, capital: { design: 'hiveark', broken: ['gut', 'bays'] } }).capital, { design: 'hiveark', broken: ['gut'] });
  const own = { ...RICH, capitals: { bloom: ark } };
  assert.deepEqual(chooseSide(own, 'compact').capitals, own.capitals, 'it waits while you fly for another');
  assert.deepEqual(resetProgress(own, 2).capitals, {});
  assert.deepEqual(buyOwn(own, 'oldcodes').ok, true);
});

const launch = (seed, ship = {}, over = {}) => ({ ...createRun(seed, [], 'wayfarer', 'bloom', {}, 0, [], [], '', null, null, [], { broken: [], levels: {}, ...ship }), ...over });
const HOME = { kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' };
const flownIn = (over = {}) => ({
  score: 1000, kills: 2, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' }, ship: { warpRepair: 0.2 },
  player: { alive: true, dmg: { hull: 50, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 }, home: null, battleOver: null, battleLeft: null, ...over,
});

test('a run that ends in an uncleared sector beside it breaks one part of it, and nothing else does; it heals one a run after two sectors', () => {
  const seen = new Set(), save = { ...startingProgress(1), side: 'bloom' }, beside = { cap: { alive: true }, fleet: null };
  const end = (run, sim, capitals = {}) => endRun(run, flownIn(sim), { ...save, capitals });
  for (let seed = 1; seed <= 40; seed++) {
    const run = launch(seed, {}, { sector: 5, mix: HOME }), r = end(run, { cleared: false, home: beside }), { broken } = r.progress.capitals.bloom;
    assert.equal(broken.length, 1);
    assert.deepEqual(r.summary.capital, { design: 'hiveark', broken });
    seen.add(broken[0]);
    assert.deepEqual([end(run, { home: beside }), end(run, { cleared: false })].map((x) => [x.progress.capitals, x.summary.capital]), [[{}, null], [{}, null]], 'cleared, or not there');
  }
  assert.deepEqual([...seen].sort(), ['bladders', 'gut', 'sacs']);
  const hurt = { broken: ['sacs', 'gut'], levels: { sacs: 1 }, own: ['veil'] }, run = launch(3, hurt, { sector: 5, sectorsCleared: 4 });
  assert.deepEqual(end(run, {}, { bloom: hurt }).progress.capitals, { bloom: { ...hurt, broken: ['gut'] } });
  assert.deepEqual(mended(launchHome(hurt), 1), hurt.broken);
  assert.equal(leftBeside(launchHome({ broken: [...ARK_PARTS], levels: {} }), 'bloom', createRng(1)).hit.length, 0);
});

test('it joins fewer home defences with its bladders broken and every one with them grown, and no other card moves', () => {
  const count = { whole: 0, broken: 0, grown: 0, homes: 0 };
  for (let seed = 1; seed <= 700; seed++) {
    const at = (ship) => routeCards(launch(seed, ship, { sector: 5 })), whole = at({}), broken = at({ broken: ['bladders'] }), grown = at({ levels: { bladders: 1 } });
    whole.forEach((card, i) => {
      const { capital, ...mix } = card.mix;
      for (const [k, cards] of Object.entries({ whole, broken, grown })) {
        const { capital: here, ...same } = cards[i].mix;
        assert.deepEqual({ ...cards[i], mix: same }, { ...card, mix });
        count[k] += here ? 1 : 0;
      }
      count.homes += mix.kind === 'squadron' && !card.planet ? 1 : 0;
    });
  }
  assert.equal(count.grown, count.homes);
  assert.ok(count.broken < 0.85 * count.whole && count.whole < count.homes, JSON.stringify(count));
});

test('with its gut grown a fallen creature sits out a sector fewer, none at the most regrowth, and its page says so', () => {
  const fall = (m, sooner) => {
    let b = settleBrood([m], { flew: [m.id], fed: [], fell: [m.id], regrown: [], kills: {} }, true, sooner), out = 0;
    for (; b[0].regrow > 0; out++) b = settleBrood(b, null, true, sooner);
    return out;
  };
  const [m] = starterBrood(1), most = { ...m, regrowth: 3 };
  assert.deepEqual([fall(m, 0), fall(m, 1), fall(most, 0), fall(most, 1)], [REGROW_SECTORS, REGROW_SECTORS - 1, 1, 0]);
  const run = { ...launch(2, { levels: { gut: 1 } }, { sector: 5 }), brood: { members: [m], slots: 4 } }, log = { flew: [m.id], fed: [], fell: [m.id], regrown: [], kills: {} };
  const next = advanceRun(run, flownIn({ brood: log }), routeCards(run)[0]);
  assert.equal(next.brood.members[0].regrow, regrowOf(m) - 1);
  const falls = (over) => broodFile({ ...RICH, brood: [most], ...over }, m.id).lines.find(([k]) => k === 'Falls')[1];
  assert.deepEqual([falls({}), falls({ capitals: { bloom: { broken: [], levels: { gut: 1 } } } })], ['Regrows a hatchling after 1 sector', 'Regrows a hatchling for the next sector']);
});

test('the sector is handed its numbers alone, and unhurt and ungrown they are as ever', () => {
  assert.deepEqual(sectorOptions(launch(1)).sector.yours, WHOLE_PERKS);
  assert.deepEqual(sectorOptions(launch(1, { broken: ['gut'], levels: { sacs: 1 } })).sector.yours, capitalPerks({ broken: ['gut'], levels: { sacs: 1 } }));
});
