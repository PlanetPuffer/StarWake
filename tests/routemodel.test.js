import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE_DELAY, cardLines, createRouteState, offerText, walletText } from '../src/ui/routemodel.js';
import { bountyFor } from '../src/sim/twists.js';

const card = (index, over = {}) => ({ index, sectorSeed: 1, environment: 'nebula', planet: false, biome: null, boss: 'carrier', twist: null, ...over });

test('a card reads environment, planet and boss, one line each', () => {
  assert.deepEqual(cardLines(card(0, { planet: true, biome: 'ocean', boss: 'dreadnought' })), [
    { kind: 'environment', text: 'NEBULA' },
    { kind: 'planet', text: 'PLANET · OCEAN' },
    { kind: 'boss', text: 'BOSS · DREADNOUGHT' },
  ]);
  assert.deepEqual(cardLines(card(1, { environment: 'wrecks', boss: 'leviathan' })), [
    { kind: 'environment', text: 'WRECK FIELD' },
    { kind: 'boss', text: 'BOSS · LEVIATHAN' },
  ]);
});

test('no card can be chosen until the cards have faded in', () => {
  assert.equal(ROUTE_DELAY, 1.5);
  const cards = [card(0), card(1)];
  const state = createRouteState(cards);
  state.tick(ROUTE_DELAY - 0.01);
  assert.equal(state.choose(0), null, 'a click held over from the gate picks nothing');
  state.tick(0.02);
  assert.equal(state.choose(2), null, 'there is no third card');
  assert.equal(state.choose(1), cards[1]);
  assert.equal(state.choose(0), null, 'a route is chosen once');
});

test('a twisted card reads its twist and its reward', () => {
  assert.deepEqual(cardLines(card(0, { twist: 'ion' }), 3).slice(-2), [
    { kind: 'twist', text: 'ION STORM' },
    { kind: 'reward', text: 'REWARD · +40% CREDITS' },
  ]);
  assert.deepEqual(cardLines(card(0, { twist: 'bounty' }), 3).at(-1), { kind: 'reward', text: `REWARD · ${bountyFor(3)} CREDIT BOUNTY` });
  assert.deepEqual(cardLines(card(0, { twist: 'salvage' }), 3).map((l) => l.kind), ['environment', 'boss', 'twist'], 'salvage pays no reward');
  assert.deepEqual(cardLines(card(0, { twist: null }), 3).map((l) => l.kind), ['environment', 'boss']);
});

test("the warp shop's wallet line reads the total, the bank and what this run has earned, a run in the red with a minus", () => {
  assert.equal(walletText({ bank: 2100, run: 1140, total: 3240 }), 'CREDITS 3,240 · BANK 2,100 + THIS RUN 1,140');
  assert.equal(walletText({ bank: 2100, run: -300, total: 1800 }), 'CREDITS 1,800 · BANK 2,100 + THIS RUN −300');
});

test('an offer reads its name, its price, how many you carry and why it cannot be bought', () => {
  const offer = (over) => ({ id: 'repairkit', price: 190, held: 0, reason: null, ...over });
  assert.deepEqual(offerText(offer()), { name: 'REPAIR KIT', price: '190', held: null, refusal: null });
  assert.deepEqual(offerText(offer({ id: 'scanner', price: 150, held: 2 })), { name: 'SCANNER PULSE', price: '150', held: 'CARRYING 2', refusal: null });
  assert.equal(offerText(offer({ reason: 'credits' })).refusal, 'NOT ENOUGH CREDITS');
  assert.equal(offerText(offer({ held: 3, reason: 'full' })).refusal, 'CARRY FULL');
  assert.equal(offerText(offer({ reason: 'slots' })).refusal, 'NO FREE SLOT');
  assert.equal(offerText(offer({ reason: 'unknown' })).refusal, 'NOT ON OFFER', 'every refusal has words, so none reads as buyable');
});

test('nothing in the warp shop can be bought until the cards have faded in, nor once a card is chosen', () => {
  const state = createRouteState([card(0), card(1)]);
  assert.equal(state.open(), false, 'a click held over from the gate buys nothing');
  state.tick(ROUTE_DELAY);
  assert.equal(state.open(), true);
  state.choose(0);
  assert.equal(state.open(), false);
});
