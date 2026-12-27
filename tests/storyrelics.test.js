// The Starwake's relics (src/sim/storyrelics.js) and the first two, the gate key and the graft: what is saved of them, what a run
// takes, and the route's cards redrawn, or a twist moved, once a run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEACON_MIX } from '../src/sim/storycard.js';
import { mergeProgress, resetProgress, startingProgress } from '../src/sim/progress.js';
import { isObjective } from '../src/sim/objectives.js';
import { graftMoves } from '../src/sim/graft.js';
import { canRedraw, fitRelic, graft, redraw, relicsOf } from '../src/sim/storyrelics.js';
import { advanceRun, createRun, routeCards } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { bankVoyage, voyageFor } from '../src/sim/voyage.js';

/** Progress with the first chapter done, or as `voyage` says. */
const with1 = (voyage = { heard: 4, done: 1 }) => ({ ...startingProgress(3), voyage });
/** A run of `seed` launched from `progress`, `sector` sectors in. */
const runFrom = (progress, seed = 5, sector = 4) => ({ ...createRun(seed, [], 'wayfarer', 'compact', {}, null, [], [], '', null, null, [], undefined, voyageFor(progress)), sector, route: Array(sector - 1).fill(0) });
const keyed = (seed, sector) => runFrom(fitRelic(with1(), 'gatekey'), seed, sector);
/** What tells one deal from another. */
const dealt = (cards) => JSON.stringify(cards.map(({ sectorSeed, environment, boss, twist, planet, mix }) => ({ sectorSeed, environment, boss, twist, planet, mix })));

test('the gate key is yours once the first chapter is done, goes in and out, and is saved, reset or not', () => {
  assert.deepEqual([relicsOf({ heard: 4, done: 0 }), relicsOf({ heard: 4, done: 1 }), relicsOf(undefined)], [[], ['gatekey'], []]);
  assert.equal('relic' in fitRelic(with1({ heard: 4, done: 0 }), 'gatekey'), false, 'not yours yet');
  const fitted = fitRelic(with1(), 'gatekey');
  assert.equal(fitted.relic, 'gatekey');
  assert.equal('relic' in fitRelic(fitted, 'gatekey'), false, 'a second click takes it out');
  assert.equal(mergeProgress(JSON.parse(JSON.stringify(fitted)), 1).relic, 'gatekey');
  assert.equal(resetProgress(fitted, 9).relic, 'gatekey');
  for (const bad of [{ ...fitted, relic: 'graft' }, { ...fitted, voyage: { heard: 4, done: 0 } }, startingProgress(1)]) assert.equal('relic' in mergeProgress(JSON.parse(JSON.stringify(bad)), 1), false);
});

test('a run flies with what was fitted at its launch, and banks nothing of it with the story', () => {
  assert.ok(canRedraw(keyed()));
  assert.equal(canRedraw(runFrom(with1())), false, 'left at home');
  assert.equal(canRedraw(createRun(5)), false);
  assert.deepEqual(bankVoyage({ heard: 4, done: 1 }, redraw(keyed()).voyage), { heard: 4, done: 1 });
});

test('redrawn, the cards are others of the same rules, the same however often they are asked for, and only once a run', () => {
  let other = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const run = keyed(seed), was = routeCards(run), again = redraw(run), now = routeCards(again);
    if (dealt(was) !== dealt(now)) other += 1;
    assert.equal(dealt(routeCards(JSON.parse(JSON.stringify(again)))), dealt(now), 'a run kept and read back deals the same');
    assert.equal(canRedraw(again), false);
    assert.equal(redraw(again), again);
    assert.ok(now.length >= 2 && new Set(now.map((c) => c.environment)).size === now.length);
  }
  assert.equal(other, 40);
});

test('the sector after it deals as if nothing had been redrawn, and the key stays spent', () => {
  const again = redraw(keyed()), next = { ...again, sector: 5, route: [...again.route, 1] };
  assert.equal(dealt(routeCards(next)), dealt(routeCards({ ...next, voyage: { ...next.voyage, redrawn: undefined } })));
  const run = redraw({ ...createRun(5, [], 'wayfarer', 'compact', {}, null, [], [], '', null, null, [], undefined, voyageFor(fitRelic(with1(), 'gatekey'))) });
  const on = advanceRun(run, createSim({ seed: 1 }), routeCards(run)[0]);
  assert.equal(on.voyage.redrawn, 2);
  assert.equal(canRedraw(on), false);
});

test('the same odds: over many runs a redrawn deal has as many planets, twists and squadrons as a first one', () => {
  const count = (cards) => [cards.length, cards.filter((c) => c.planet).length, cards.filter((c) => c.twist).length, cards.filter((c) => c.mix.kind !== 'solo').length];
  const sum = [[0, 0, 0, 0], [0, 0, 0, 0]];
  for (let seed = 1; seed <= 1200; seed++) [keyed(seed, 5), redraw(keyed(seed, 5))].forEach((run, i) => count(routeCards(run)).forEach((n, j) => { sum[i][j] += n; }));
  sum[0].forEach((n, j) => assert.ok(Math.abs(n - sum[1][j]) < 4 * Math.sqrt(2 * n), `${sum[0]} against ${sum[1]}`));
});

const grafting = (seed, sector = 4) => runFrom(fitRelic(with1({ heard: 8, done: 2 }), 'graft'), seed, sector);

test('the graft moves a twist between plain sectors only, once a run, and the rest of the deal stays as it was', () => {
  let made = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const run = grafting(seed), was = routeCards(run), moves = graftMoves(run, was);
    assert.deepEqual(graftMoves(keyed(seed), was), [], 'not with the key');
    for (const { from, to, twist } of moves) {
      for (const c of [was[from], was[to]]) assert.ok(!c.planet && !c.capital && !c.battle && !c.mix.duel && !isObjective(c.mix));
      assert.deepEqual([was[from].twist, was[to].twist], [twist, null]);
      const done = JSON.parse(JSON.stringify(graft(run, { from, to }))), now = routeCards(done);
      now.forEach((c, i) => assert.equal(dealt([c]), dealt([{ ...was[i], twist: i === to ? twist : i === from ? null : was[i].twist }])));
      assert.deepEqual(graftMoves(done, now), [], 'spent');
      const on = { ...done, sector: 5, route: [...done.route, 1] };
      assert.equal(dealt(routeCards(on)), dealt(routeCards({ ...on, voyage: { ...on.voyage, grafted: undefined } })), 'the sector after deals as ever');
      made += 1;
    }
  }
  assert.ok(made > 30, `${made} moves in 300 deals`);
});

test("a redraw never loses you the story's own card", () => {
  const run = { ...keyed(5, 4), voyage: { heard: 4, done: 0, rank: 2, relic: 'gatekey', opened: 0, openedIn: 0, waiting: [] } };
  for (const r of [run, redraw(run)]) assert.equal(routeCards(r).filter((c) => c.mix.kind === BEACON_MIX.kind).length, 1);
});
