// The story's last sector on paper (src/sim/voyageend.js, storycard.js, voyage.js, voyagewords.js, ui/log.js): its card, what is
// saved of its end, the ship as you get it, its pages. The sector itself is flown in lastsector.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { environmentOf } from '../src/gen/scene.js';
import { newWar } from '../src/sim/campaign.js';
import { GIVEN_SHIP, armedLoadout, mergeLoadouts, mergeProgress, ownsShip, shipStats, startingProgress } from '../src/sim/progress.js';
import { BOSSLESS_MAX, advanceRun, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { ENDING_MIX, LAST_BOSS_MIX, STARWAKE_SEED, offerStory } from '../src/sim/storycard.js';
import { ENDS, bankVoyage, chapterDue, endOf, mergeVoyage, tookHome, voyageAfter, voyageFor } from '../src/sim/voyage.js';
import { boards, endPay } from '../src/sim/voyageend.js';
import { ENDINGS } from '../src/sim/voyagewords.js';
import { createSim } from '../src/sim/world.js';
import { logTab } from '../src/ui/log.js';

const OUT = 5, DUE = Object.freeze({ heard: 20, done: 4, rank: 10, opened: 0, openedIn: 0, waiting: [] });
const runOf = (over = {}) => ({ ...createRun(5, [], 'wayfarer', 'compact', {}, 0, [], []), ...over });
const PLAIN = [1, 2, 3].map((index) => ({ index, sectorSeed: 100 + index, environment: 'wrecks', boss: 'carrier', mix: { kind: 'solo', wing: 0 } }));
const dealt = (k, over = {}) => offerStory(PLAIN, { run: runOf(), k, voyage: DUE, out: OUT, ...over });
const ofStory = (cards) => cards.filter((c) => c.mix.story);

test('its card comes on every second draw from sector 6, never the only one, in nobody\'s space under its own sky, with your squadron', () => {
  assert.deepEqual([4, 5, 6, 7, 8, 9, 10].map((k) => ofStory(dealt(k)).length), [0, 0, 1, 0, 1, 0, 1]);
  assert.equal(offerStory(PLAIN.slice(0, 1), { run: runOf(), k: 6, voyage: DUE, out: OUT })[0].mix.kind, 'solo');
  assert.equal(ofStory(dealt(6, { voyage: { ...DUE, heard: 19 } })).length, 0, 'a recording short');
  assert.equal(ofStory(dealt(6, { voyage: { ...DUE, done: 5, ends: ['compact'] } })).length, 0, 'done');
  const [card] = ofStory(dealt(6, { mates: 2 }));
  assert.deepEqual(card.mix, { ...ENDING_MIX, wing: 2 });
  assert.equal(ofStory(dealt(6))[0].mix.wing, 0, 'nobody to bring');
  assert.equal(card.territory.kind, 'open');
  assert.equal(card.environment, environmentOf(STARWAKE_SEED));
  assert.ok(card.boss === null && card.twist === null && !card.planet && card.capital === null && card.battle === null);
  assert.ok(PLAIN.some((c) => c.sectorSeed === card.sectorSeed), 'the seed of the card it took the place of');
});

test('it waits while the run is owed a boss, and counts as one', () => {
  assert.equal(ofStory(dealt(6, { owed: true })).length, 0);
  assert.equal(offerStory(PLAIN, { run: runOf(), k: 6, voyage: { ...DUE, heard: 16, done: 3 }, owed: true, out: OUT }).filter((c) => c.mix.kind === 'lastwatch').length, 1, 'the others do not');
  const run = runOf({ bossless: BOSSLESS_MAX - 1 }), sim = createSim(sectorOptions(run)), [card] = ofStory(dealt(6));
  assert.equal(advanceRun(run, sim, card).bossless, 0);
  assert.equal(advanceRun(run, sim, { ...card, mix: { kind: 'lastwatch', wing: 0 } }).bossless, BOSSLESS_MAX - 1);
});

test('nothing else dealt shifts: the other cards of every draw are as they were, and the one it takes keeps its seed', () => {
  let dealtAt = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0, [], []), sector: 5 + (seed % 6), route: [seed % 2, 1] };
    const without = routeCards(run, undefined, {}, null, { ...DUE, done: 5, ends: ['compact'] });
    const now = offerStory(without, { run, k: run.sector + 1, voyage: DUE, out: OUT });
    now.forEach((c, i) => {
      if (!c.mix.story) assert.deepEqual(c, without[i]);
      else { dealtAt++; assert.equal(c.sectorSeed, without[i].sectorSeed); assert.equal(c.index, without[i].index); }
    });
  }
  assert.ok(dealtAt >= 15, `${dealtAt}`);
});

/** The last sector's sim as the books read it, won or not. */
const stopped = (won, mix = ENDING_MIX) => ({ mix, mission: { kind: 'starwake', won } });

test('won, the chapter is done, the ship is yours and your side\'s ending is had, once; a debug key\'s duel gives nothing', () => {
  for (const side of ['compact', 'hegemony', 'bloom', null]) {
    const got = voyageAfter({ voyage: DUE, sector: 6, side }, stopped(true), OUT);
    assert.deepEqual([got.done, got.ship, got.ends], [5, true, [side ?? 'none']]);
  }
  assert.equal(voyageAfter({ voyage: DUE, sector: 6, side: 'compact' }, stopped(null), OUT).ship, undefined);
  assert.equal(voyageAfter({ voyage: DUE, sector: 6, side: 'compact' }, stopped(true, LAST_BOSS_MIX), OUT).done, 4);
  assert.deepEqual(tookHome(tookHome({ heard: 20, done: 5 }, 'compact'), 'compact').ends, ['compact']);
  assert.deepEqual(tookHome(tookHome({ heard: 20, done: 5 }, 'compact'), null).ends, ['compact', 'none']);
  assert.deepEqual([undefined, null, 'rogue', 'bloom'].map(endOf), ['none', 'none', 'none', 'bloom']);
});

test('the save: before, and after, whole through a file; four chapters done and nothing said of an end is as it was', () => {
  const old = { heard: 20, done: 4 };
  assert.deepEqual(mergeVoyage(JSON.parse(JSON.stringify(old))), old);
  assert.equal(chapterDue({ ...mergeVoyage(old), rank: 10 }, OUT), 5);
  const banked = bankVoyage(old, voyageAfter({ voyage: DUE, sector: 6, side: 'hegemony' }, stopped(true), OUT));
  assert.deepEqual(banked, { heard: 20, done: 5, ship: true, ends: ['hegemony'] });
  assert.deepEqual(bankVoyage(banked, { ...DUE, ...banked }), banked, 'banked again as the run ends');
  assert.deepEqual(mergeVoyage(JSON.parse(JSON.stringify(banked))), banked);
  assert.deepEqual(mergeVoyage({ heard: 20, done: 5, ship: true, ends: ['bloom', 'x', 'bloom', 3] }).ends, ['bloom']);
  assert.equal(mergeVoyage({ heard: 20, done: 4, ends: ['bloom'] }).ends, undefined, 'none without the ship');
  const saved = mergeProgress(JSON.parse(JSON.stringify({ ...startingProgress(3), side: 'hegemony', voyage: banked })), 3);
  assert.ok(ownsShip(saved, GIVEN_SHIP));
  assert.deepEqual(voyageFor(saved).ends, ['hegemony']);
});

test('a run at the route screen before it: kept as text and read again, it deals the same cards', () => {
  const run = { ...createRun(9, [], 'wayfarer', 'compact', {}, 0, [], [], '', null, null, [], undefined, DUE), sector: 5, route: [0, 1, 0, 1] };
  assert.deepEqual(routeCards(JSON.parse(JSON.stringify(run))), routeCards(run));
});

test('the ship as you get it: the guns, shield and modules of the ship you came in, at your levels, its own ability, your stock\'s carry', () => {
  const start = startingProgress(3), items = { ...start.items, scatter: 4, swarm: 3 };
  const progress = { ...start, side: 'compact', items, stock: { repairkit: 3 }, voyage: { heard: 20, done: 5, ship: true } };
  const loadouts = mergeLoadouts({ wayfarer: { primary: { id: 'scatter' }, secondaries: [{ id: 'swarm' }], consumables: ['repairkit'] } }, null, progress);
  const run = { ...createRun(5, [{ id: 'repairkit', count: 2 }], 'wayfarer', 'compact', { wayfarer: loadouts.wayfarer }, 0, [], []) };
  const sim = { ship: shipStats(progress, 'wayfarer'), loadout: armedLoadout(progress, loadouts.wayfarer, 'wayfarer'), player: { consumables: [{ id: 'repairkit', count: 1 }] } };
  const got = boards(run, sim, progress);
  assert.deepEqual([got.run.ship, got.run.given, got.ship.id], [GIVEN_SHIP, true, GIVEN_SHIP]);
  assert.deepEqual(got.loadout.primary, { id: 'scatter', level: 4 });
  assert.deepEqual(got.loadout.secondaries[0], { id: 'swarm', level: 3 });
  assert.equal(got.loadout.abilities.compact.id, 'starfall');
  assert.deepEqual(got.consumables, [{ id: 'repairkit', count: Math.min(got.ship.carry.each, 2) }], 'one of the three was used');
  assert.equal(got.run.spent, run.spent, 'nothing is paid for it');
  const mine = { ...run, loadouts: { ...run.loadouts, [GIVEN_SHIP]: mergeLoadouts({ [GIVEN_SHIP]: { primary: { id: 'pulse' } } }, null, progress)[GIVEN_SHIP] } };
  assert.equal(boards(mine, sim, progress).loadout.primary.id, 'pulse', 'its own picks, where it has some');
});

test('it pays a chapter\'s bonus and the clear\'s share of its boss', () => assert.ok(endPay(9) > endPay(6) && endPay(6) > 0));

test('four endings, each a page of 40 plain words at most; the log keeps the ones you have had', () => {
  assert.deepEqual(Object.keys(ENDINGS), [...ENDS]);
  for (const [id, { title, paragraphs }] of Object.entries(ENDINGS)) {
    assert.ok(title.length > 0);
    assert.ok(paragraphs.join(' ').split(/\s+/).length <= 40, id);
  }
  const shown = (voyage) => logTab(voyage, 10, 5, OUT).shown;
  const fifth = (voyage) => { const t = logTab(voyage, 10, 5, OUT); return [t.chapters[4].title, t.shown.title]; };
  assert.deepEqual(fifth({ heard: 20, done: 4 }), ['???', '???'], "its chapter bears the ship's name: not before it is won");
  assert.deepEqual(fifth({ heard: 20, done: 5, ship: true }), ['Starwake', 'Starwake']);
  assert.deepEqual(shown({ heard: 20, done: 4 }).ends, []);
  assert.deepEqual(shown({ heard: 20, done: 5, ship: true, ends: ['bloom'] }).ends, [ENDINGS.bloom]);
  assert.equal(shown({ heard: 20, done: 5, ship: true }).relic, 'The berth');
});
