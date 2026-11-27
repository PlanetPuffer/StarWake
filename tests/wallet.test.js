import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceRun, createRun, endRun, foldLeg, mergeSummary, routeCards, runCredits } from '../src/sim/run.js';
import { environmentOf } from '../src/gen/scene.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';

/** A stand-in for a sector's sim: only the fields the run reads. */
const sectorSim = (over = {}) => ({
  score: 1200, kills: 5, cleared: true, chips: 25, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' }, ship: BASE_SHIP,
  combo: 1, comboTimer: 0, flawless: true, loadout: null, scan: 0, wing: [], beacon: null,
  player: {
    alive: true, dmg: { hull: 30, hullMax: 100, shield: 0 }, flight: { boost: 1 }, secondaries: [], modules: [], selected: 0,
    novaArmed: false, consumables: [], pick: 0, overcharge: 0,
  },
  ...over,
});
const leaving = (run, over = {}) => sectorSim({ plan: { environment: environmentOf(run.sectorSeed) }, ...over });

test('a new run has spent nothing', () => {
  assert.equal(createRun(1).spent, 0);
});

test("runCredits is what endRun would pay now: score ÷ 10, the sectors cleared, the chips and twists, less what was spent", () => {
  const run = { ...createRun(1), sector: 3, sectorsCleared: 2, chips: 50, twistCredits: 40, spent: 125 };
  const sim = sectorSim({ score: 3456, cleared: true, chips: 25, bounty: 0 });
  assert.equal(runCredits(run, sim), 345 + 300 + 75 + 40 - 125, 'the sector in the sim counts as cleared');
  assert.equal(runCredits(run, sim), endRun(run, sim, startingProgress(1)).summary.credits);
  assert.equal(runCredits({ ...run, spent: 0 }, sectorSim({ score: 3456, cleared: false, chips: 25 })), 345 + 200 + 75 + 40);
});

test('what was spent rides the run across warps and legs', () => {
  let run = { ...createRun(5), spent: 190 };
  run = advanceRun(run, leaving(run), routeCards(run)[0]);
  assert.equal(run.spent, 190);
  run = foldLeg({ ...run, planet: true }, sectorSim(), 'surface');
  assert.equal(run.spent, 190);
});

test('the wallet runs on across a warp: the same before advancing and after, on the next sector', () => {
  for (const twist of [null, 'ion', 'bounty']) {
    const run = { ...createRun(8), sector: 3, score: 3000, sectorScore: 3000, sectorsCleared: 2, chips: 75, twistCredits: 20, spent: 315, twist };
    const left = leaving(run, { score: 5432, chips: 50, cleared: true, bounty: twist === 'bounty' ? 300 : 0 });
    const next = advanceRun(run, left, routeCards(run)[0]);
    const arrived = sectorSim({ score: next.score, chips: 0, cleared: false, bounty: 0 }); // the next sector's fresh sim
    assert.equal(runCredits(next, arrived), runCredits(run, left), `twist ${twist}`);
  }
  const ion = { ...createRun(8), sector: 3, score: 3000, sectorScore: 3000, twist: 'ion' };
  assert.ok(runCredits(ion, leaving(ion, { score: 5432, cleared: true })) > runCredits({ ...ion, twist: null }, leaving(ion, { score: 5432, cleared: true })), "the ion storm's reward is in it");
});

test('banking pays the bank what the run earned less what it spent; spending more than the run earned comes from the bank', () => {
  const progress = { ...startingProgress(1), credits: 1000 };
  const sim = sectorSim({ score: 1000, cleared: false, chips: 0 });
  const thrifty = endRun({ ...createRun(1), spent: 60 }, sim, progress);
  assert.equal(thrifty.progress.credits, 1000 + 100 - 60);
  assert.equal(thrifty.summary.credits, 40);
  assert.equal(thrifty.summary.spent, 60);
  const spendthrift = endRun({ ...createRun(1), spent: 400 }, sim, progress);
  assert.equal(spendthrift.progress.credits, 700);
  assert.equal(spendthrift.summary.credits, -300, "the run's own total may be negative");
  assert.equal(spendthrift.summary.fromScore, 100, 'the breakdown is as earned');
});

test('a saved summary keeps what was spent and a negative net, and a summary saved before the warp shop spent nothing', () => {
  const r = endRun({ ...createRun(7), spent: 900 }, sectorSim({ score: 100, cleared: false, chips: 0 }), { ...startingProgress(1), credits: 2000 });
  assert.equal(r.summary.credits, -890);
  assert.deepEqual(mergeSummary(JSON.parse(JSON.stringify(r.summary))), r.summary);
  const { spent, ...older } = r.summary;
  assert.equal(mergeSummary({ ...older, credits: 10 }).spent, 0);
  assert.equal(mergeSummary({ ...r.summary, spent: -5, credits: 3.7 }).spent, 0);
  assert.equal(mergeSummary({ ...r.summary, credits: 3.7 }).credits, 3, 'a whole number');
  assert.equal(mergeSummary({ ...r.summary, credits: -3.7 }).credits, -3, 'a whole number, toward 0');
  assert.equal(mergeSummary({ ...r.summary, credits: 'lots' }).credits, 0);
});
