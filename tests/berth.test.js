// The berth (src/sim/storyrelics.js), the story's fifth relic: a run launched with it begins at sector 4, with nothing earned for
// what it skips, on an ordinary run's odds (run.js skipTo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FULL_RUN, newWar, runWeight, shiftOf } from '../src/sim/campaign.js';
import { startingProgress } from '../src/sim/progress.js';
import { BOSSLESS_MAX, advanceRun, createRun, endRun, mergeSummary, routeCards, runCredits, sectorOptions, warReport } from '../src/sim/run.js';
import { RELICS, beginsAt, fitRelic, relicFitted, relicsOf } from '../src/sim/storyrelics.js';
import { mergeVoyage, voyageFor } from '../src/sim/voyage.js';
import { FACTS } from '../src/sim/voices/facts.js';
import { createSim } from '../src/sim/world.js';
import { logTab } from '../src/ui/log.js';
import { summaryModel } from '../src/ui/summarymodel.js';

const DONE = Object.freeze({ heard: 20, done: 5 });
const owner = (over = {}) => ({ ...startingProgress(3), side: 'compact', voyage: DONE, ...over });
const launch = (progress, seed = 5) => createRun(seed, [], 'wayfarer', progress.side, {}, 0, [], [], '', null, null, [], undefined, voyageFor(progress));
const berthed = (seed, over) => launch(fitRelic(owner(over), 'berth'), seed);
/** The sim of `run`'s sector as the books read it at once, left or `cleared`. */
const simOf = (run, over = {}) => Object.assign(createSim(sectorOptions(run)), over);

test('it is yours once chapter 5 is won, an old save with every chapter done too, and the log names it', () => {
  assert.ok(!relicsOf({ heard: 20, done: 4 }).includes('berth'));
  assert.ok(relicsOf(mergeVoyage({ heard: 20, done: 5 })).includes('berth'));
  assert.equal(relicFitted(fitRelic(owner(), 'berth')), 'berth');
  assert.equal(logTab(DONE, 10, 5, 5).shown.relic, 'The berth');
  assert.deepEqual([undefined, null, { relic: 'lamp' }, { relic: 'berth' }].map(beginsAt), [1, 1, 1, 4]);
  assert.match(RELICS.berth.rule, /sector 4/);
});

test('a run begins at sector 4 with nothing cleared, earned or used, and the sim is that of a sector 4', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const run = berthed(seed);
    assert.deepEqual([run.sector, run.sectorsCleared, run.score, run.kills, run.skipped, run.route.length], [4, 0, 0, 0, 3, 3]);
    assert.deepEqual([run.capital, run.battle, run.leg, run.snared], [null, null, 'space', false], 'nothing great is sprung on you');
    assert.deepEqual(berthed(seed), run, 'the same however often');
  }
  const run = berthed(5), sim = simOf(run);
  assert.equal(sim.sector, 4);
  assert.equal(runCredits(run, sim), 0);
  assert.equal(run.entry.voyage.relic, 'berth');
});

test('what it skips pays no credits, no mastery and no standing: one sector cleared is one sector\'s', () => {
  const run = berthed(5), progress = fitRelic(owner(), 'berth');
  const left = endRun(run, simOf(run), progress);
  assert.deepEqual([left.summary.credits, left.summary.sectorsCleared, left.summary.mastery, left.summary.standing], [0, 0, [], null]);
  assert.equal(left.summary.sector, 4);
  const won = endRun({ ...run, mix: { kind: 'solo', wing: 0 }, boss: null }, simOf(run, { cleared: true, mission: null }), progress);
  assert.deepEqual([won.summary.sectorsCleared, won.summary.mastery[0].gained, won.summary.standing.gained], [1, 1, 1]);
});

test('nor do they count in the run\'s weight in the war', () => {
  const report = (run) => warReport({ ...run, war: { ...run.war, line: 0, rivalCleared: 1 } }, simOf(run), { ...owner(), war: newWar(3) });
  const ordinary = launch(owner()), run = berthed(5);
  assert.equal(report(run).weight, runWeight(1));
  assert.equal(report({ ...ordinary, sector: 4 }).weight, runWeight(4));
  assert.equal(report({ ...run, sector: 3 + FULL_RUN }).weight, 1, 'a full run is as many sectors flown');
  assert.equal(shiftOf(0, { rivalCleared: 1 }, 1).weight, 1 / FULL_RUN);
});

test('without it a run is what it was: the relic alone changes where it begins, and no draw of its seed shifts', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const plain = launch(owner(), seed), other = launch(fitRelic(owner(), 'gatekey'), seed);
    assert.equal(plain.sector, 1);
    assert.equal('skipped' in plain, false);
    assert.deepEqual({ ...other, voyage: null, entry: null }, { ...plain, voyage: null, entry: null });
  }
});

test('what it begins in, and what it is dealt next, have an ordinary run\'s odds', () => {
  const kinds = (c) => [c.planet, c.twist !== null, c.mix.kind !== 'solo', c.boss !== null].map(Number), N = 900;
  const sum = { berth: [0, 0, 0, 0], ordinary: [0, 0, 0, 0], next: [0, 0, 0, 0], after: [0, 0, 0, 0] }, add = (k, c) => kinds(c).forEach((n, i) => { sum[k][i] += n; });
  const sim = simOf(launch(owner()), { cleared: true });
  for (let seed = 1; seed <= N; seed++) {
    const run = berthed(seed);
    add('berth', run);
    add('next', routeCards(run)[0]);
    let on = launch(owner(), seed + 5000);
    while (on.sector < 4) on = advanceRun(on, sim, routeCards(on)[0]);
    add('ordinary', on);
    add('after', routeCards(on)[0]);
    assert.ok(run.bossless <= BOSSLESS_MAX);
  }
  for (const [a, b] of [['berth', 'ordinary'], ['next', 'after']]) sum[a].forEach((n, i) => assert.ok(Math.abs(n - sum[b][i]) < 4 * Math.sqrt(n + sum[b][i]), `${a} ${sum[a]} against ${b} ${sum[b]}`));
  console.log(JSON.stringify(sum));
});

test('it flies on as any run, and kept as text deals the same cards', () => {
  const run = berthed(7), cards = routeCards(run);
  assert.deepEqual(routeCards(JSON.parse(JSON.stringify(run))), cards);
  const next = advanceRun(run, simOf(run, { cleared: true }), cards[0]);
  assert.deepEqual([next.sector, next.sectorsCleared, next.skipped], [5, 1, 3]);
});

test('the first three sectors flown with it pay half, to the credit, and those after them in full', () => {
  const progress = fitRelic(owner(), 'berth');
  let run = { ...berthed(7), mix: { kind: 'solo', wing: 0 } }, plain = { ...run, skipped: undefined }, score = 0;
  const seen = [];
  for (let n = 1; n <= 5; n++) {
    score += 10010 * n;
    const sim = simOf(run, { cleared: true, score, chips: 25 }), full = runCredits(plain, sim), paid = runCredits(run, sim), early = n <= 3 ? full : seen[2].full;
    seen.push({ full, paid });
    assert.equal(paid, full - Math.floor(early / 2), `after ${n}`);
    const { summary, progress: banked } = endRun(run, sim, progress);
    assert.deepEqual([summary.credits, summary.unpaid ?? 0, banked.credits], [paid, Math.floor(early / 2), progress.credits + paid]);
    assert.equal('unpaid' in endRun(plain, sim, progress).summary, false, 'an ordinary run is paid whole');
    const shop = { spent: run.spent + 100 };
    assert.equal(runCredits({ ...run, ...shop }, sim), paid - 100, 'what is spent is spent whole');
    const card = routeCards(run)[0], solo = { mix: { kind: 'solo', wing: 0 }, planet: false, twist: null, capital: null, battle: null };
    run = { ...advanceRun(run, sim, { ...card, ...solo }) };
    plain = { ...advanceRun(plain, sim, { ...card, ...solo }) };
  }
  assert.ok(seen[4].paid > seen[3].paid);
});

test('the run\'s summary says so, and only then', () => {
  const run = { ...berthed(7), twist: null }, sim = simOf(run, { cleared: true, score: 9000 }), text = (r) => JSON.stringify(summaryModel(endRun(r, sim, owner()).summary));
  assert.match(text(run), /Berth/);
  assert.equal(mergeSummary(JSON.parse(JSON.stringify(endRun(run, sim, owner()).summary))).unpaid, 500, 'kept in the file');
  assert.doesNotMatch(text(launch(owner())), /Berth/);
});

test('jumped past the third by a debug key, the half ends with the sector left', () => {
  const run = { ...berthed(7), sector: 9 }, next = advanceRun(run, simOf(run, { cleared: true, score: 9000 }), routeCards(run)[0]);
  assert.ok(next.halved > 0);
  assert.equal(advanceRun(next, simOf(next, { cleared: true, score: 20000 }), routeCards(next)[0]).halved, next.halved);
});

test('what counts how long you have been out counts the sectors flown: the summary\'s wake, and the squad\'s tired lines', () => {
  const run = berthed(7), { summary } = endRun(run, simOf(run), owner());
  assert.equal(summaryModel(summary).wake.passed, 0);
  assert.equal(summaryModel(mergeSummary(JSON.parse(JSON.stringify(summary)))).wake.passed, 0);
  const tired = (r) => FACTS.longRun({ sim: { sector: r.sector }, air: sectorOptions(r).sector.radio });
  assert.deepEqual([tired({ ...run, sector: 8 }), tired({ ...run, sector: 11 }), tired({ ...launch(owner()), sector: 8 })], [false, true, true]);
});
