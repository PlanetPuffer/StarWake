// The Shop's seeds and the brood's upgrades (src/sim/broodshop.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SEEDS, broodOf, hatch, starterBrood } from '../src/sim/brood.js';
import { BROOD_TRACKS, broodQuote, buyBrood, buySeed, seedQuote } from '../src/sim/broodshop.js';
import { MATE_PRICE, TRAIN_PRICE } from '../src/sim/squadron.js';
import { PRICES, startingProgress } from '../src/sim/progress.js';

const bloom = (more) => ({ ...startingProgress(5), side: 'bloom', standing: { bloom: { points: 10 } }, credits: 1e6, ...more }); // rank 1

test('a seed is bought by a Bloom pilot of its rank, with room for it', () => {
  const p = bloom();
  assert.equal(seedQuote({ ...p, side: 'compact' }, 'skimmer').reason, 'side');
  assert.equal(seedQuote(p, 'jelly').reason, 'rank');
  const bought = buySeed(p, 'skimmer').progress;
  assert.equal(bought.brood.length, 2);
  assert.equal(bought.credits, p.credits - SEEDS.skimmer.price);
  const full = buySeed(bought, 'skimmer').progress;
  assert.equal(broodOf(full).length, 3);
  assert.equal(seedQuote(full, 'skimmer').reason, 'full');
});

test('a pilot of the first build with three keeps them and buys more only with the rank for more places', () => {
  const brood = ['veilwing', 'needlefin'].reduce((b, kind) => hatch(b, kind, 5, { capacity: 3, slots: 2 }), starterBrood(5));
  assert.equal(seedQuote(bloom({ brood }), 'skimmer').reason, 'full');
});

test("the upgrades are the pilots' tracks at their prices", () => {
  const p = bloom(), id = broodOf(p)[0].id;
  assert.deepEqual(Object.keys(BROOD_TRACKS), ['feeding', 'hide', 'regrowth']);
  assert.equal(broodQuote(p, id, 'feeding').price, TRAIN_PRICE.rookie);
  for (const track of ['hide', 'regrowth']) assert.equal(broodQuote(p, id, track).price, MATE_PRICE * PRICES.track[0]);
  const hid = buyBrood(p, id, 'hide').progress;
  assert.equal(hid.brood[0].hide, 2);
  assert.equal(hid.credits, p.credits - broodQuote(p, id, 'hide').price);
  const regrowing = bloom({ brood: [{ ...broodOf(p)[0], regrow: 2 }] });
  assert.equal(broodQuote(regrowing, id, 'feeding').reason, 'regrowing');
  assert.deepEqual(buyBrood(regrowing, id, 'feeding'), { ok: false, reason: 'regrowing' });
});
