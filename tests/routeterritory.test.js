// Territory on the route (the sides design, §3): each card says who holds its sector, drawn from the run seed and the
// route on a stream of its own (a squadron's attack or defence deciding it, see sectormix.js), and the run carries it
// into the sector.
import { test } from 'node:test';
import { isObjective } from '../src/sim/objectives.js';
import assert from 'node:assert/strict';
import { createRng, hashSeed } from '../src/core/rng.js';
import { advanceRun, createRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { bloomHeld, bloomIn, drawTerritory } from '../src/sim/territory.js';
import { SOLO } from '../src/sim/sectormix.js';
import { TWIST_IDS } from '../src/sim/twists.js';

const left = () => ({ score: 0, kills: 0, defeated: {}, elites: {}, sideDefeats: {}, chips: 0, stowed: {}, bounty: 0, rescue: 0, cleared: true, ship: { warpRepair: 0 }, plan: { environment: 'belt' }, player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 } });

test("each card's territory is drawn from the run seed, the sector and the route, on its own stream, from your side", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact'), sector: 3, route: [seed % 2, 0] };
    const cards = routeCards(run);
    const stream = createRng(hashSeed(seed, 'territory', 4, run.route.join('.')));
    const drawn = cards.map((card) => drawTerritory(stream, 'compact', 4, card.mix));
    // Where every card drew the Bloom's own space, the last is placed again (run.js keepAWayOn, tests/incursion.test.js).
    const kept = drawn.every(bloomHeld) ? drawn.length - 1 : drawn.length;
    for (const card of cards.slice(0, kept)) assert.deepEqual(card.territory, drawn[card.index], `seed ${seed} card ${card.index}`);
    assert.ok(cards.some((card) => !bloomHeld(card.territory)), `seed ${seed}: a way on`);
  }
});

test("the territory and the mix change nothing else on the card, but that a planet the Bloom holds or borders is the alien world: the same cards, whichever side you fly for", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const cards = [null, 'compact', 'hegemony'].map((side) => routeCards({ ...createRun(seed, [], 'wayfarer', side), sector: 6, rogueOffered: true })); // (rogue space goes by what each side's cards are: roguecard.test.js)
    // A card's biome is compared only where no side's card has the Bloom in it (there it is the alien world: see bloomspace.test.js).
    const bloom = cards[0].map((_, i) => cards.some((c) => bloomIn(c[i].territory)));
    // Nor its twist where a side's card holds an objective or a fleet battle, which never has one (see run.js
    // keepObjectives and offerBattle); whether a card is a battle is the mix's (battleroute.test.js).
    const objective = cards[0].map((_, i) => cards.some((c) => isObjective(c[i].mix) || c[i].battle));
    // Nor its boss and its waves where one of them has a battle on its ground, which is by whose space it is (fronts.test.js).
    const fought = cards[0].map((_, i) => cards.some((c) => c[i].front));
    const strip = (c) => c.map(({ territory, mix, biome, twist, battle, battleOffered, front, boss, spaceWaves, ...rest }, i) => ({ ...rest, biome: bloom[i] ? null : biome, twist: objective[i] ? null : twist, ...(!fought[i] && { boss, spaceWaves }) }));
    assert.deepEqual(strip(cards[1]), strip(cards[0]));
    assert.deepEqual(strip(cards[2]), strip(cards[0]));
  }
});

test('the Allied patrol is gone: no card draws it, and the twists are the five', () => {
  assert.deepEqual(TWIST_IDS, ['ion', 'elite', 'bounty', 'salvage', 'ambush']);
  for (let seed = 1; seed <= 200; seed++) {
    for (const card of routeCards({ ...createRun(seed), sector: 5 })) assert.ok(card.twist === null || TWIST_IDS.includes(card.twist));
  }
});

test("sector 1's territory is drawn from the run seed, solo; a warp carries the card's and its mix into the run, and the sector is built with them", () => {
  const run = createRun(9, [], 'wayfarer', 'hegemony');
  assert.deepEqual(run.territory, drawTerritory(createRng(hashSeed(9, 'territory', 1)), 'hegemony', 1, SOLO));
  assert.deepEqual(sectorOptions(run).sector.territory, run.territory);
  assert.equal(sectorOptions(run).sector.mix, SOLO);
  const card = { ...routeCards(run)[1], mix: { kind: 'squadron', role: 'attack', wing: 2 } };
  const next = advanceRun(run, left(), card);
  assert.deepEqual(next.territory, card.territory);
  assert.deepEqual(sectorOptions(next).sector.territory, card.territory);
  assert.deepEqual(sectorOptions(next).sector.mix, card.mix);
});
