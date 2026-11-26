// Territory on the route (the sides design, §3): each card says who holds its sector, drawn from the run seed and the
// route on a stream of its own, and the run carries it into the sector.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, hashSeed } from '../src/core/rng.js';
import { advanceRun, createRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { drawTerritory } from '../src/sim/territory.js';
import { TWIST_IDS } from '../src/sim/twists.js';

const left = () => ({ score: 0, kills: 0, defeated: {}, elites: {}, chips: 0, stowed: {}, bounty: 0, rescue: 0, cleared: true, ship: { warpRepair: 0 }, plan: { environment: 'belt' }, player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 } });

test("each card's territory is drawn from the run seed, the sector and the route, on its own stream, from your side", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact'), sector: 3, route: [seed % 2, 0] };
    const cards = routeCards(run);
    const stream = createRng(hashSeed(seed, 'territory', 4, run.route.join('.')));
    for (const card of cards) assert.deepEqual(card.territory, drawTerritory(stream, 'compact', 4), `seed ${seed} card ${card.index}`);
  }
});

test('the territory changes nothing else on the card: the same cards, but for it, whichever side you fly for', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const strip = (side) => routeCards({ ...createRun(seed, [], 'wayfarer', side), sector: 4 }).map(({ territory, ...rest }) => rest);
    assert.deepEqual(strip('compact'), strip('hegemony'));
    assert.deepEqual(strip('compact'), strip(null));
  }
});

test('the Allied patrol is gone: no card draws it, and the twists are the five', () => {
  assert.deepEqual(TWIST_IDS, ['ion', 'elite', 'bounty', 'salvage', 'ambush']);
  for (let seed = 1; seed <= 200; seed++) {
    for (const card of routeCards({ ...createRun(seed), sector: 5 })) assert.ok(card.twist === null || TWIST_IDS.includes(card.twist));
  }
});

test("sector 1's territory is drawn from the run seed; a warp carries the card's into the run, and the sector is built with it", () => {
  const run = createRun(9, [], 'wayfarer', 'hegemony');
  assert.deepEqual(run.territory, drawTerritory(createRng(hashSeed(9, 'territory', 1)), 'hegemony', 1));
  assert.deepEqual(sectorOptions(run).sector.territory, run.territory);
  const card = routeCards(run)[1];
  const next = advanceRun(run, left(), card);
  assert.deepEqual(next.territory, card.territory);
  assert.deepEqual(sectorOptions(next).sector.territory, card.territory);
});
