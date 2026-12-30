import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceRun, createRun, endRun, routeCards, runCredits } from '../src/sim/run.js';
import { affords, buyOffer, drawOffers, offerRefusal, pay, spendable, walletOf, warpOffers, warpPrice, warpShop } from '../src/sim/warpshop.js';
import { CONSUMABLE_IDS } from '../src/sim/arsenal.js';
import { BASE_SHIP, PRICES, shipStats, startingProgress } from '../src/sim/progress.js';
import { environmentOf } from '../src/gen/scene.js';
import { createRng } from '../src/core/rng.js';

/** The sim frozen in the warp at the end of a sector: only the fields the run and the shop read. */
const warping = (run, over = {}, consumables = []) => ({
  score: run.score + 1500, kills: 5, cleared: true, chips: 25, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {},
  plan: { environment: environmentOf(run.sectorSeed) }, scan: 0, ship: BASE_SHIP,
  player: { alive: true, dmg: { hull: 60, hullMax: 100 }, secondaries: [], selected: 0, consumables, pick: 0, overcharge: 0 },
  ...over,
});
const bank = (credits) => ({ ...startingProgress(1), credits });
/** The run from `seed` after `n` warps, each by the first card, each sector cleared. */
function flown(seed, n) {
  let run = createRun(seed);
  for (let i = 0; i < n; i++) run = advanceRun(run, warping(run), routeCards(run)[0]);
  return run;
}

test('the warp price is 1.25× the base, rounded up to a multiple of 5', () => {
  assert.deepEqual(Object.fromEntries(CONSUMABLE_IDS.map((id) => [id, warpPrice(id)])), { repairkit: 190, shieldcell: 125, overcharge: 190, beacon: 315, decoy: 150, scanner: 150 });
  for (const id of CONSUMABLE_IDS) {
    assert.equal(warpPrice(id) % 5, 0);
    assert.ok(warpPrice(id) >= 1.25 * PRICES.consumable[id] && warpPrice(id) < 1.25 * PRICES.consumable[id] + 5);
  }
});

test('with the six kinds a warp offers three or four, none twice, at the warp price, in catalogue order', () => {
  const sizes = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const offers = warpOffers(flown(seed, seed % 4));
    sizes.add(offers.length);
    assert.ok(offers.length === 3 || offers.length === 4);
    assert.equal(new Set(offers.map((o) => o.id)).size, offers.length);
    assert.deepEqual(offers.map((o) => o.id), CONSUMABLE_IDS.filter((id) => offers.some((o) => o.id === id)));
    for (const o of offers) assert.equal(o.price, warpPrice(o.id));
  }
  assert.deepEqual([...sizes].sort(), [3, 4], 'a fourth one some of the time');
});

test('from six kinds a warp offers four with odds of 1 in 2, else three, never a kind twice', () => {
  const six = ['a', 'b', 'c', 'd', 'e', 'f'];
  let fours = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    const ids = drawOffers(createRng(i), six);
    assert.ok(ids.length === 3 || ids.length === 4);
    assert.equal(new Set(ids).size, ids.length);
    if (ids.length === 4) fours++;
  }
  assert.ok(Math.abs(fours / N - 0.5) < 0.05, `four offers ${fours} of ${N}`);
  assert.equal(drawOffers(createRng(1), ['a', 'b', 'c', 'd', 'e']).length, 3, 'five kinds: three');
});

test("the offers are the run's to replay: the same for the same run and route, and they vary from warp to warp", () => {
  assert.deepEqual(warpOffers(flown(11, 2)), warpOffers(flown(11, 2)));
  const seen = new Set();
  const offered = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    for (let n = 0; n < 3; n++) {
      const ids = warpOffers(flown(seed, n)).map((o) => o.id);
      seen.add(ids.join());
      ids.forEach((id) => offered.add(id));
    }
  }
  assert.ok(seen.size > 1, 'the shop is not always the same');
  assert.deepEqual([...offered].sort(), [...CONSUMABLE_IDS].sort(), 'every kind is offered somewhere');
  const run = flown(4, 1);
  const other = { ...run, route: [...run.route.slice(0, -1), 1] };
  assert.notDeepEqual(
    Array.from({ length: 12 }, (_, s) => warpOffers({ ...run, seed: s }).map((o) => o.id).join()),
    Array.from({ length: 12 }, (_, s) => warpOffers({ ...other, seed: s }).map((o) => o.id).join()),
    'the route so far is in the draw',
  );
});

test('the wallet is the bank plus what the run has earned so far, the sector just flown counted', () => {
  const run = { ...createRun(3), spent: 100 };
  const sim = warping(run, { score: 2000, chips: 50 });
  assert.deepEqual(walletOf(run, sim, bank(700)), { bank: 700, run: 200 + 100 + 50 - 100, total: 950 });
  assert.equal(walletOf(run, sim, bank(700)).run, runCredits(run, sim));
});

test('a purchase adds its price to what the run spent, puts one in the carry and leaves saved progress alone', () => {
  const run = flown(6, 1);
  const [offer] = warpOffers(run);
  const sim = warping(run);
  const progress = bank(500);
  const r = buyOffer(run, sim, progress, offer.id);
  assert.equal(r.ok, true);
  assert.equal(r.run.spent, offer.price);
  assert.deepEqual(r.consumables, [{ id: offer.id, count: 1 }]);
  assert.deepEqual(sim.player.consumables, [], 'the carry passed in is unchanged');
  assert.equal(run.spent, 0, 'the run passed in is unchanged');
  assert.equal(progress.credits, 500);
  assert.equal(walletOf(r.run, sim, progress).total, walletOf(run, sim, progress).total - offer.price);
  const held = warping(run, {}, [{ id: 'scanner', count: 1 }, { id: offer.id, count: 2 }]);
  assert.deepEqual(buyOffer(run, held, progress, offer.id).consumables, [{ id: 'scanner', count: 1 }, { id: offer.id, count: 3 }], 'a kind carried counts up');
});

test('the shop refuses what the wallet cannot pay, a kind at its cap, a kind with no free slot, and what is not on offer', () => {
  const run = flown(6, 1);
  const offers = warpOffers(run).map((o) => o.id);
  const [a, b, c] = offers;
  const missing = CONSUMABLE_IDS.find((id) => !offers.includes(id));
  const start = createRun(6); // in sector 1's warp, before anything is earned
  const [first] = warpOffers(start);
  const poor = warping(start, { score: 0, chips: 0, cleared: false });
  assert.equal(runCredits(start, poor), 0);
  assert.equal(offerRefusal(start, poor, bank(first.price - 1), first.id), 'credits');
  assert.equal(offerRefusal(start, poor, bank(first.price), first.id), null, 'the whole wallet can be spent');
  assert.deepEqual(buyOffer(start, poor, bank(first.price - 1), first.id), { ok: false, reason: 'credits' });
  assert.equal(offerRefusal(start, warping(start, { score: 0, chips: 0, cleared: false }, [{ id: first.id, count: 3 }]), bank(0), first.id), 'full', 'a full kind says so, whatever the wallet');
  const others = CONSUMABLE_IDS.filter((id) => id !== first.id).slice(0, 3).map((id) => ({ id, count: 1 }));
  assert.equal(offerRefusal(start, warping(start, { score: 0, chips: 0, cleared: false }, others), bank(0), first.id), 'slots', 'no free slot says so, whatever the wallet');
  assert.equal(offerRefusal(run, warping(run, {}, [{ id: a, count: 3 }]), bank(5000), a), 'full');
  const three = [{ id: b, count: 1 }, { id: c, count: 1 }, { id: missing, count: 1 }];
  assert.equal(offerRefusal(run, warping(run, {}, three), bank(5000), a), 'slots');
  assert.equal(offerRefusal(run, warping(run, {}, three), bank(5000), b), null, 'a kind carried still counts up');
  assert.equal(offerRefusal(run, warping(run), bank(5000), missing), 'unknown');
  assert.equal(offerRefusal(run, warping(run), bank(5000), 'pulse'), 'unknown');
});

test("the carry checked is the ship flying, not the hangar's selected one: a ship changed to aboard carries by its own traits", () => {
  const run = flown(6, 1);
  const [a] = warpOffers(run).map((o) => o.id);
  const tender = shipStats(startingProgress(1), 'tendership'); // Quartermaster: one more of each
  const three = [{ id: a, count: 3 }];
  assert.equal(offerRefusal(run, warping(run, {}, three), bank(5000), a), 'full', 'in a Wayfarer, 3 of a kind is its cap');
  assert.equal(offerRefusal(run, warping(run, { ship: tender }, three), bank(5000), a), null, 'in a Tender, the hangar still on the Wayfarer, room for a fourth');
  assert.deepEqual(buyOffer(run, warping(run, { ship: tender }, three), bank(5000), a).consumables, [{ id: a, count: 4 }]);
});

test("the strip's model: the wallet and each offer with what you hold and why it can't be bought", () => {
  const run = flown(6, 1);
  const [a, b] = warpOffers(run);
  const sim = warping(run, {}, [{ id: a.id, count: 3 }, { id: b.id, count: 1 }]);
  const shop = warpShop(run, sim, bank(0));
  assert.deepEqual(shop.wallet, walletOf(run, sim, bank(0)));
  assert.deepEqual(shop.offers.map(({ id, price, held, reason }) => [id, price, held, reason]), warpOffers(run).map((o) => [
    o.id, o.price, o.id === a.id ? 3 : o.id === b.id ? 1 : 0, o.id === a.id ? 'full' : null,
  ]));
});

test('buying never shifts the route cards: the next warp offers the same cards, bought or not', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const run = flown(seed, seed % 3);
    const sim = warping(run);
    const before = routeCards(run);
    const r = buyOffer(run, sim, bank(1000), warpOffers(run)[0].id);
    assert.equal(r.ok, true);
    assert.deepEqual(routeCards(r.run), before);
    const card = before[seed % before.length];
    assert.deepEqual(routeCards(advanceRun(r.run, { ...sim, player: { ...sim.player, consumables: r.consumables } }, card)), routeCards(advanceRun(run, sim, card)));
  }
});

test("a few seeds' route cards, pinned, so a change to routeCards shows here and not only as the test above's", () => {
  const cards = (seed, n) => routeCards(flown(seed, n)).map(({ sectorSeed, environment, planet, biome, boss, twist }) => [sectorSeed, environment, planet, biome, boss, twist]);
  assert.deepEqual(cards(1, 0), [
    [382030298, 'belt', false, null, null, 'bounty'], // boss-less since the boss odds (each was the dreadnought's)
    [2439374863, 'ringed', false, null, null, null],
  ]);
  assert.deepEqual(cards(7, 3), [
    [1753659813, 'rogue', true, 'shore', 'barge', null], // rogue space (roguecard.js), always the prison barge's, in place of a nebula's, the Storm Fort's with a salvage field
    [449163200, 'wrecks', false, null, 'dreadnought', 'ambush'], // the carrier's until planet cards drew their boss odds (PR 2): sector 3's went boss-less, so the next draw's pool no longer left its boss out
  ]);
  assert.deepEqual(cards(42, 5), [ // the bosses as the weights draw them
    [1906447511, 'nebula', true, 'alien', 'droneswarm', null], // the unaligned map's Bloom (the incursion design, §5); the Ghost's before the Organ took its weight: the same draw
    [2494309000, 'corona', true, 'desert', 'stormfort', null], // the arsenal's before the Swarm took its weight: the same draw
    [1288484308, 'belt', false, null, 'maelstrom', null], // the Storm Fort's before the Organ, likewise
  ]);
});

test('whatever a run buys, the bank never falls below 0 once it banks', () => {
  const rng = createRng(2026);
  let fromBank = 0; // runs that spent more than they earned, so the bank paid
  for (let trial = 0; trial < 300; trial++) {
    let progress = bank(rng.int(0, 600));
    const start = progress.credits;
    let run = createRun(rng.int(1, 1e6));
    let carry = [];
    const sectors = rng.int(1, 6);
    for (let s = 1; s <= sectors; s++) {
      const last = s === sectors;
      const sim = () => warping(run, { score: run.score + rng.int(0, 3000), chips: 25 * rng.int(0, 3), cleared: !last || rng.chance(0.5), bounty: 0 }, carry);
      const here = sim();
      if (last) {
        const r = endRun(run, here, progress);
        assert.ok(r.progress.credits >= 0, `trial ${trial}: the bank is ${r.progress.credits}`);
        assert.equal(r.progress.credits, start + runCredits(run, here));
        if (runCredits(run, here) < 0) fromBank++;
        progress = r.progress;
        break;
      }
      for (let tries = rng.int(0, 12); tries > 0; tries--) {
        const offers = warpOffers(run);
        const r = buyOffer(run, { ...here, player: { ...here.player, consumables: carry } }, progress, rng.pick(offers).id);
        if (!r.ok) continue;
        run = r.run;
        carry = r.consumables;
        assert.ok(walletOf(run, here, progress).total >= 0);
      }
      run = advanceRun(run, { ...here, player: { ...here.player, consumables: carry } }, rng.pick(routeCards(run)));
      carry = run.consumables.map((c) => ({ ...c, count: rng.int(1, c.count) })); // some used in the sector
    }
  }
  assert.ok(fromBank > 0, 'some runs spent banked credits');
});

test('the payment rule is one, shared: a price within the wallet is paid into what the run spent, one above it is not', () => {
  const run = createRun(3), sim = warping(run, { score: 0, cleared: false, chips: 0 }), progress = bank(200);
  assert.equal(walletOf(run, sim, progress).total, 200);
  assert.equal(affords(run, sim, progress, 200), true);
  assert.equal(affords(run, sim, progress, 201), false);
  const paid = pay(run, 150);
  assert.equal(paid.spent, run.spent + 150);
  assert.equal(run.spent, 0, 'nothing passed in is changed');
  assert.equal(walletOf(paid, sim, progress).total, 50);
  assert.equal(spendable(paid, sim, progress), 50, 'what can be spent: the wallet');
  const over = pay(run, 260);
  assert.equal(walletOf(over, sim, progress).total, -60);
  assert.equal(spendable(over, sim, progress), 0, 'never below nothing');
  assert.equal(affords(over, sim, progress, 0), true, 'nothing costs nothing');
  assert.equal(affords(over, sim, progress, 1), false);
});
