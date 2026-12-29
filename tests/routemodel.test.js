import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE_DELAY, cardLines, createRouteState, offerText, walletText } from '../src/ui/routemodel.js';
import { bountyFor } from '../src/sim/twists.js';
import { objectiveBonus } from '../src/sim/objectives.js';
import { battlePay, bossPay } from '../src/sim/bosspay.js';
import { scoreText } from '../src/ui/figures.js';

const RIVAL = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
const SOLO = Object.freeze({ kind: 'solo' });
const card = (index, over = {}) => ({ index, sectorSeed: 1, environment: 'nebula', planet: false, biome: null, boss: 'carrier', twist: null, territory: RIVAL, mix: SOLO, ...over });
const holder = (territory, mix = SOLO) => cardLines(card(0, { territory, mix })).filter((l) => ['territory', 'squadron', 'attacker', 'wing'].includes(l.kind));

test('a card reads who holds it, then its environment, planet and boss and what it pays, one line each', () => {
  assert.deepEqual(cardLines(card(0, { planet: true, biome: 'ocean', boss: 'dreadnought' }), 3), [
    { kind: 'territory', text: 'HEGEMONY SPACE · SOLO' },
    { kind: 'environment', text: 'NEBULA' },
    { kind: 'planet', text: 'PLANET · OCEAN' },
    { kind: 'boss', text: `BOSS · DREADNOUGHT · ${scoreText(bossPay('dreadnought', 3))} CREDITS` },
  ]);
  assert.deepEqual(cardLines(card(1, { environment: 'wrecks', boss: 'devilfish' }), 12), [
    { kind: 'territory', text: 'HEGEMONY SPACE · SOLO' },
    { kind: 'environment', text: 'WRECK FIELD' },
    { kind: 'boss', text: `BOSS · DEVILFISH · ${scoreText(bossPay('devilfish', 12))} CREDITS` },
  ]);
});

// The boss odds design, §5: a boss-less ordinary card says how it ends instead.
test('a boss-less card says it has no boss and ends on an elite-led final wave', () => {
  assert.deepEqual(cardLines(card(0, { boss: null }), 5).at(-1), { kind: 'finale', text: 'NO BOSS · ELITE-LED FINAL WAVE' });
  assert.deepEqual(cardLines(card(0, { boss: null, mix: { kind: 'squadron', role: 'attack', wing: 2 } }), 5).at(-1), { kind: 'finale', text: 'NO BOSS · ELITE-LED FINAL WAVE' });
  assert.deepEqual(cardLines(card(0, { boss: null, twist: 'ion' }), 5).map((l) => l.kind), ['territory', 'environment', 'finale', 'twist', 'reward']);
});

// §4 and §5 (PR 2): a planet card says how it opens, and a boss-less one that it ends on the surface.
test("a planet card's line says its opening: straight down, or its waves first; a boss-less one ends on the surface", () => {
  const planet = (over) => cardLines(card(0, { planet: true, biome: 'jungle', ...over }), 6);
  assert.deepEqual(planet({ spaceWaves: 0 })[2], { kind: 'planet', text: 'PLANET · JUNGLE · STRAIGHT DOWN' });
  assert.deepEqual(planet({ spaceWaves: 1 })[2], { kind: 'planet', text: 'PLANET · JUNGLE · 1 WAVE, THEN DOWN' });
  assert.deepEqual(planet({ spaceWaves: 2 })[2], { kind: 'planet', text: 'PLANET · JUNGLE · 2 WAVES, THEN DOWN' });
  assert.deepEqual(planet({ spaceWaves: undefined })[2], { kind: 'planet', text: 'PLANET · JUNGLE' }, 'a card drawn without its flow');
  assert.deepEqual(planet({ spaceWaves: 3, boss: null }).at(-1), { kind: 'surface', text: 'NO BOSS · ENDS ON THE SURFACE' });
  assert.equal(planet({ spaceWaves: 3, boss: 'carrier' }).at(-1).kind, 'boss');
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
  assert.deepEqual(cardLines(card(0, { twist: 'salvage' }), 3).map((l) => l.kind), ['territory', 'environment', 'boss', 'twist'], 'salvage pays no reward');
  assert.deepEqual(cardLines(card(0, { twist: null }), 3).map((l) => l.kind), ['territory', 'environment', 'boss']);
});

test("a card says who holds it and whether you fly it solo or with a squadron, attacking or defending, with its wing", () => {
  assert.deepEqual(holder({ kind: 'yours', sides: ['compact'] }, { kind: 'squadron', role: 'defence', wing: 3 }), [
    { kind: 'squadron', text: 'YOUR SPACE · SQUADRON · DEFENCE' },
    { kind: 'attacker', text: 'COMPACT ATTACKS · 3 WINGMEN' },
  ]);
  assert.deepEqual(holder(RIVAL, { kind: 'squadron', role: 'attack', wing: 2 }), [
    { kind: 'squadron', text: 'HEGEMONY SPACE · SQUADRON · ATTACK' },
    { kind: 'wing', text: '2 WINGMEN FLY WITH YOU' },
  ]);
  assert.deepEqual(holder(RIVAL), [{ kind: 'territory', text: 'HEGEMONY SPACE · SOLO' }]);
  assert.deepEqual(holder({ kind: 'border', sides: ['hegemony', 'rogue'] }), [{ kind: 'territory', text: 'BORDER · HEGEMONY AND ROGUES · SOLO' }]);
  assert.deepEqual(holder({ kind: 'border', sides: ['compact', 'hegemony'] }), [{ kind: 'territory', text: 'BORDER · COMPACT AND HEGEMONY · SOLO' }]);
  // The Bloom holds space too (the creature expansion, §4): no navy, so its space is the Bloom's, by name.
  // Its own space is an incursion, marked in its own lines (tests/incursion.test.js).
  assert.deepEqual(holder({ kind: 'rival', sides: ['bloom'] }), []);
  assert.deepEqual(holder({ kind: 'border', sides: ['hegemony', 'bloom'] }), [{ kind: 'territory', text: 'BORDER · HEGEMONY AND BLOOM · SOLO' }]);
  assert.deepEqual(holder({ kind: 'open', sides: ['rogue'] }), [{ kind: 'territory', text: 'OPEN SPACE · ROGUES · SOLO' }]);
});

test("a fleet battle's card is marked as one, naming the rival, its space and the rival's capital with what winning pays in place of a boss", () => {
  assert.deepEqual(cardLines(card(0, { mix: { kind: 'battle', wing: 0 }, battle: { rival: 'hegemony' } }), 8), [
    { kind: 'battle', text: 'FLEET BATTLE · AGAINST HEGEMONY' },
    { kind: 'territory', text: 'HEGEMONY SPACE · YOUR CAPITAL AND FLEET WITH YOU' },
    { kind: 'yourcapital', text: 'HANGAR BAY' },
    { kind: 'environment', text: 'NEBULA' },
    { kind: 'capital', text: `RIVAL CAPITAL · BASTION · ${scoreText(battlePay(8))} CREDITS TO WIN` },
  ]);
  const compact = cardLines(card(0, { territory: { kind: 'rival', sides: ['compact'] }, mix: { kind: 'battle', wing: 0 }, battle: { rival: 'compact' } }), 9);
  assert.equal(compact[0].text, 'FLEET BATTLE · AGAINST COMPACT');
  assert.equal(compact.at(-1).text, `RIVAL CAPITAL · MERIDIAN CARRIER · ${scoreText(battlePay(9))} CREDITS TO WIN`);
});

test("an escort's card says so, its wing guarding the convoy, and what is at stake in place of a boss", () => {
  assert.deepEqual(cardLines(card(0, { mix: { kind: 'escort', wing: 0 } }), 5), [
    { kind: 'objective', text: 'HEGEMONY SPACE · ESCORT' },
    { kind: 'environment', text: 'NEBULA' },
    { kind: 'stake', text: `3 FREIGHTERS · ${scoreText(objectiveBonus(5))} CREDITS AT STAKE` },
  ]);
  assert.deepEqual(cardLines(card(0, { territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'escort', wing: 2 } }), 9).slice(0, 2), [
    { kind: 'objective', text: 'OPEN SPACE · ROGUES · ESCORT' },
    { kind: 'wing', text: '2 WINGMEN GUARD THE CONVOY' },
  ]);
});

test("a defend's card says so in your space, its wing guarding the station, and the station at stake in place of a boss", () => {
  assert.deepEqual(cardLines(card(0, { territory: { kind: 'yours', sides: ['hegemony'] }, mix: { kind: 'defend', wing: 2 } }), 6), [
    { kind: 'objective', text: 'YOUR SPACE · DEFEND' },
    { kind: 'wing', text: '2 WINGMEN GUARD THE STATION' },
    { kind: 'environment', text: 'NEBULA' },
    { kind: 'stake', text: `THE STATION · ${scoreText(objectiveBonus(6))} CREDITS AT STAKE` },
  ]);
});

test("an intercept's card says so, its wing flying with you (never guarding the courier), and the courier at stake in place of a boss", () => {
  assert.deepEqual(cardLines(card(0, { mix: { kind: 'intercept', wing: 2 } }), 7), [
    { kind: 'objective', text: 'HEGEMONY SPACE · INTERCEPT' },
    { kind: 'wing', text: '2 WINGMEN FLY WITH YOU' },
    { kind: 'environment', text: 'NEBULA' },
    { kind: 'stake', text: `THE COURIER · ${scoreText(objectiveBonus(7))} CREDITS AT STAKE` },
  ]);
  assert.deepEqual(cardLines(card(0, { territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'intercept', wing: 0 } }), 9).slice(0, 1), [
    { kind: 'objective', text: 'OPEN SPACE · ROGUES · INTERCEPT' },
  ]);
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

test("a squadron duel's card says so, how many of each side, and that it ends when a squadron breaks", () => {
  const duel = card(0, { boss: null, mix: { kind: 'squadron', role: 'attack', wing: 4, duel: { theirs: 5 } } });
  assert.deepEqual(cardLines(duel, 5).filter((l) => l.kind !== 'environment'), [
    { kind: 'squadron', text: 'HEGEMONY SPACE · SQUADRON DUEL' },
    { kind: 'wing', text: '4 OF YOURS AGAINST 5 OF THEIRS' },
    { kind: 'finale', text: 'ENDS WHEN A SQUADRON BREAKS' },
  ]);
});

test('a battle on a planet\'s ground: what it is for you and the most it pays, in place of the boss, and that two waves come first', () => {
  const text = (role) => cardLines(card(0, { planet: true, biome: 'forest', boss: null, spaceWaves: 2, front: { theirs: 'hegemony', role } }), 5).map((l) => l.text);
  assert.ok(text('attack').includes('FRONT LINE: ATTACK · UP TO 675 CREDITS'), text('attack').join('\n'));
  assert.ok(text('push').includes('FRONT LINE: BOTH ATTACK · UP TO 675 CREDITS'));
  assert.ok(text('attack').includes('PLANET · FOREST · 2 WAVES, THEN DOWN'));
  assert.ok(!text('attack').some((t) => t.startsWith('NO BOSS')));
});
