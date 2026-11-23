import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE_DELAY, cardLines, createRouteState } from '../src/ui/routemodel.js';

const card = (index, over = {}) => ({ index, sectorSeed: 1, environment: 'nebula', planet: false, biome: null, boss: 'carrier', ...over });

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
  assert.equal(state.ready, false);
  state.tick(ROUTE_DELAY - 0.01);
  assert.equal(state.choose(0), null, 'a click held over from the gate picks nothing');
  state.tick(0.02);
  assert.equal(state.ready, true);
  assert.equal(state.choose(2), null, 'there is no third card');
  assert.equal(state.choose(1), cards[1]);
  assert.equal(state.choose(0), null, 'a route is chosen once');
});
