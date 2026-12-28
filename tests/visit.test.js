// A visit to your base between two sectors (the home-planet design's §3 and §8): what it costs, what it leaves alone, and
// that the run and the bank agree on it, whenever the run ends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceRun, createRun, endRun, mergeSummary, routeCards, runCredits, sectorOptions } from '../src/sim/run.js';
import { baseOf, hullQuote, mendAtBase, visitAct } from '../src/sim/visit.js';
import { buyOffer, spendable, warpOffers } from '../src/sim/warpshop.js';
import { breakAt, tryAct } from '../src/sim/base.js';
import { BASE_SHIP, mergeProgress, shipStats, startingProgress } from '../src/sim/progress.js';
import { hullPointPrice, landingFactor } from '../src/sim/landing.js';
import { statsFor } from '../src/sim/arsenal.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import { environmentOf } from '../src/gen/scene.js';

/** The sim frozen in the warp out of `run`'s sector: only what the run, the shop and a visit read. */
const left = (run, over = {}, dmg = { hull: 60, hullMax: 100 }) => ({
  score: run.score + 1500, kills: 5, cleared: true, chips: 25, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {},
  plan: { environment: environmentOf(run.sectorSeed) }, ship: BASE_SHIP, sector: run.sector, landings: 0, yours: { service: 1 },
  player: { alive: true, dmg, secondaries: [], selected: 0, consumables: [], pick: 0 }, ...over,
});
const bank = (credits) => ({ ...startingProgress(1), credits });
const HOMES = { do: 'buy', at: 'l1', id: 'homes' }, WALL = { do: 'buy', at: 'wall3' }, FLAK = { do: 'buy', at: 'i1', id: 'flak' };
const reload = (v) => JSON.parse(JSON.stringify(v));

test('what is bought there is the run\'s, paid from its one wallet, and saved progress is untouched until it banks', () => {
  const run = createRun(7), sim = left(run), progress = bank(700), kept = reload(progress), had = spendable(run, sim, progress);
  assert.equal(had, 700 + 150 + 100 + 25);
  const r = visitAct(run, sim, progress, HOMES);
  assert.equal(r.ok, true);
  assert.equal(r.cost, 800);
  assert.equal(spendable(r.run, sim, progress), had - 800, 'the bank and what the run has earned pay together');
  assert.deepEqual(baseOf(r.run, progress).lots, { l1: { id: 'homes', level: 1 } });
  assert.deepEqual(reload(progress), kept);
  assert.equal(run.base, null, 'nothing passed in is changed');
  assert.deepEqual(visitAct(r.run, sim, progress, FLAK).why, { short: 300 - (had - 800) }, 'and no further than the wallet goes');
  assert.equal(buyOffer(r.run, sim, progress, warpOffers(run).find((o) => o.price > had - 800)?.id ?? 'none').ok, false, 'the warp shop reads the same wallet');
});

test('it is paid once and banked once, and what was built is there', () => {
  const run = createRun(7), sim = left(run), progress = bank(5000);
  const bought = [HOMES, WALL].reduce((r, act) => visitAct(r, sim, progress, act).run, run);
  assert.equal(bought.baseSpent, 1100);
  const end = endRun(bought, sim, progress), plain = endRun(run, sim, progress);
  assert.equal(end.progress.credits, plain.progress.credits - 1100);
  assert.equal(end.summary.credits, plain.summary.credits - 1100);
  assert.deepEqual(end.progress.base, bought.base);
  assert.equal(endRun(end.run, sim, end.progress), null);
  assert.deepEqual(mergeProgress(reload(end.progress), 1).base, end.progress.base, 'through a reload');
  assert.deepEqual({ ...end.progress, credits: 0, base: 0 }, { ...plain.progress, credits: 0, base: 0 }, 'and nothing else of the save differs');
});

test('a run that never went leaves the base as it stands at its end', () => {
  const run = createRun(7), progress = { ...bank(0), base: { ...bank(0).base, starts: 2 } };
  assert.equal(endRun(run, left(run), progress).progress.base, progress.base);
});

test('the start of the run stays counted after a visit', () => {
  const run = createRun(7), sim = left(run), begun = { ...bank(5000), base: { ...bank(0).base, starts: 1 } };
  assert.equal(endRun(visitAct(run, sim, begun, HOMES).run, sim, begun).progress.base.starts, 1);
});

test('more salvaged than spent is a gain, and keeps its sign through a reload', () => {
  const run = createRun(7), sim = left(run), whole = tryAct(bank(0).base, HOMES).base, progress = { ...bank(100), base: breakAt(whole, 'l1') };
  const r = visitAct(run, sim, progress, { do: 'salvage', at: 'l1' });
  assert.equal(r.run.baseSpent, -200);
  const end = endRun(r.run, sim, progress);
  assert.equal(end.progress.credits, 100 + 275 + 200);
  const s = mergeSummary(reload(end.summary));
  assert.deepEqual([s.baseSpent, s.credits], [-200, 475]);
  assert.deepEqual(creditRows(s).find(([label]) => label === 'Cairn'), ['Cairn', '+200']);
});

const creditRows = (s) => summaryModel(s).details.find((d) => d.title.startsWith('Credits')).rows;

test('the run-over screen gives it a line of its own beside the warp shop, and none with nothing spent', () => {
  const run = createRun(7), sim = left(run), progress = bank(5000), r = visitAct(run, sim, progress, HOMES);
  const rows = creditRows(mergeSummary(reload(endRun(r.run, sim, progress).summary)));
  assert.match(rows.find(([label]) => label === 'Cairn')[1], /800/);
  assert.equal(creditRows(mergeSummary(reload(endRun(run, sim, progress).summary))).some(([label]) => label === 'Cairn'), false);
  assert.equal(mergeSummary({ score: 3 }).baseSpent, 0, 'a summary from before it');
  assert.equal(mergeSummary({ baseSpent: 'x' }).baseSpent, 0);
  assert.equal(mergeSummary({ baseSpent: -12.7 }).baseSpent, -12);
});

test('the hull is mended at the price of a second landing, however often you come', () => {
  const run = createRun(7), sim = left(run, { sector: 5, landings: 0, yours: { service: 3 } }), progress = bank(5000);
  const kit = 190 / statsFor('repairkit').heal / 100, q = hullQuote(run, sim, progress);
  assert.equal(q.price, Math.ceil(40 * kit * landingFactor(5, 2) - 1e-9), 'your capital\'s broken decks make it no dearer');
  assert.ok(Math.abs(landingFactor(5, 2) / landingFactor(5, 1) - 1.5) < 1e-9);
  assert.ok(Math.abs(hullPointPrice({ ...sim, landings: 2, yours: { service: 1 } }) * 40 - 40 * kit * landingFactor(5, 2)) < 1e-9, 'as aboard');
  const r = mendAtBase(run, sim, progress);
  assert.deepEqual([r.hull, r.run.baseSpent, r.run.spent], [100, q.price, 0]);
  assert.equal(sim.player.dmg.hull, 60, 'the caller mends the ship');
  const whole = left(run, {}, { hull: 100, hullMax: 100 });
  assert.deepEqual(mendAtBase(run, whole, progress), { ok: false, reason: 'full' });
  const poor = left(run, { score: 0, cleared: false, chips: 0 });
  assert.deepEqual(mendAtBase(run, poor, bank(0)), { ok: false, reason: 'credits' });
  const part = mendAtBase(run, poor, bank(20));
  assert.ok(part.ok && part.hull > 60 && part.hull < 100 && part.run.baseSpent <= 20, 'what the wallet holds mends');
});

test('a rank that pays less aboard pays less there too', () => {
  const run = createRun(7), sim = left(run), sergeant = left(run, { ship: { ...BASE_SHIP, perks: { ...BASE_SHIP.perks, aboard: 0.2 } } });
  assert.ok(hullQuote(run, sergeant, bank(5000)).toFull < hullQuote(run, sim, bank(5000)).toFull);
});

test('the cards, the shop and every sector after are the same with visits as without, any number of them', () => {
  for (const [seed, side] of [[3, null], [11, 'compact'], [29, 'hegemony'], [41, 'bloom']]) {
    const progress = { ...bank(90000), side }, ship = shipStats(progress);
    let run = createRun(seed, [], 'wayfarer', side), other = run;
    for (let k = 0; k < 9; k++) {
      const a = left(run, { ship }), b = left(other, { ship });
      let away = other;
      for (let n = 0; n <= k % 3; n++) for (const act of [HOMES, WALL, FLAK, { do: 'improve', at: 'l1' }]) { const r = visitAct(away, b, progress, act); if (r.ok) away = r.run; }
      const cards = routeCards(run, ship.perks, {}), offers = warpOffers(run);
      assert.deepEqual(routeCards(away, ship.perks, {}), cards);
      assert.deepEqual(warpOffers(away), offers);
      const plain = cards.filter((c) => !c.battle), card = plain[k % plain.length]; // a battle's sim is more than the run reads here
      [run, other] = [advanceRun(run, a, card), advanceRun(away, b, card)];
      assert.deepEqual({ ...other, base: null, baseSpent: 0, wrath: null, due: null, held: null }, run); // once built, it may be attacked (baseattack.test.js)
      assert.deepEqual(sectorOptions(other), sectorOptions(run), 'what the next sector is built from');
    }
    assert.ok(other.baseSpent > 0);
    assert.equal(runCredits(other, left(other)) + other.baseSpent, runCredits(run, left(run)));
  }
});
