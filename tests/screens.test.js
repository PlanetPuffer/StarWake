import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controlKeys, sideCards, summaryRows } from '../src/ui/screens.js';
import { startingProgress } from '../src/sim/progress.js';
import { wornPalette } from '../src/gen/palettes.js';
import { createRng } from '../src/core/rng.js';
import { SIDES } from '../src/sim/sides.js';

const summary = (over = {}) => ({
  score: 4340, best: 9000, newBest: false, sector: 3, sectorsCleared: 2, kills: 14, credits: 654,
  fromScore: 434, fromSectors: 200, fromChips: 20, fromTwists: 0, spent: 0, assisted: false, mastery: [], ...over,
});

test('the run summary ends with the mastery the run earned its ship, and a rank reached', () => {
  const line = (mastery) => summaryRows(summary({ mastery: [mastery] })).at(-1);
  assert.deepEqual(line({ ship: 'wayfarer', gained: 2, points: 11, rank: 1, reached: true }), ['Mastery · Wayfarer', '+2 · rank 1 reached']);
  assert.deepEqual(line({ ship: 'tendership', gained: 4, points: 14, rank: 1, reached: false }), ['Mastery · Tender', '+4 · 14 points']);
  assert.deepEqual(summaryRows(summary()).at(-1), ['From chips', '+20'], 'none earned: no line');
});

test('a run flown in more than one ship shows the mastery of each that gained, in the order they gained it', () => {
  const rows = summaryRows(summary({
    mastery: [{ ship: 'gunship', gained: 2, points: 12, rank: 1, reached: false }, { ship: 'interceptor', gained: 3, points: 3, rank: 0, reached: false }],
  })).slice(-2);
  assert.deepEqual(rows, [['Mastery · Gunship', '+2 · 12 points'], ['Mastery · Interceptor', '+3 · 3 points']]);
});

test('the run summary ends with the standing the run earned its side, after the mastery', () => {
  const mastery = [{ ship: 'wayfarer', gained: 2, points: 11, rank: 1, reached: true }];
  const rows = (standing) => summaryRows(summary({ mastery, standing })).slice(-2);
  assert.deepEqual(rows({ side: 'compact', gained: 2, points: 30, rank: 2, reached: true }), [['Mastery · Wayfarer', '+2 · rank 1 reached'], ['Standing · Meridian Compact', '+2 · Promoted to Sergeant · 30 standing']]);
  assert.deepEqual(rows({ side: 'hegemony', gained: 3, points: 13, rank: 1, reached: false })[1], ['Standing · Corvane Hegemony', '+3 · Corporal · 13 standing · Sergeant at 30']);
  assert.deepEqual(rows(null)[1], ['Mastery · Wayfarer', '+2 · rank 1 reached'], 'none earned: no line');
});

test("the controls list names the secondary and module keys of every slot a ship has, and the consumables' keys", () => {
  const k = controlKeys();
  assert.deepEqual({ secondaries: k.secondaries, modules: k.modules, ability: k.ability, consumables: k.consumables }, { secondaries: '1 / 2 / 3 / 4 · wheel', modules: 'Q / E / C', ability: 'X', consumables: 'F / R' });
});

test('the run summary lists the score, best, sectors, kills and the credits with their breakdown', () => {
  assert.deepEqual(summaryRows(summary()), [
    ['Score', '4,340'],
    ['Best', '9,000'],
    ['Sectors cleared', '2'],
    ['Kills', '14'],
    ['Credits earned', '+654'],
    ['From score', '+434'],
    ['From sectors', '+200'],
    ['From chips', '+20'],
  ]);
});

test('credits from twists show when a twist paid any', () => {
  assert.deepEqual(summaryRows(summary({ credits: 744, fromTwists: 90 })).slice(-2), [['From chips', '+20'], ['From twists and bounties', '+90']]);
});

test('what the warp shop was paid shows when anything was, and a run that spent more than it earned shows a minus', () => {
  assert.deepEqual(summaryRows(summary({ credits: 274, fromTwists: 90, spent: 470 })).slice(4), [
    ['Credits earned', '+274'],
    ['From score', '+434'],
    ['From sectors', '+200'],
    ['From chips', '+20'],
    ['From twists and bounties', '+90'],
    ['Warp shop', '−470'],
  ]);
  assert.deepEqual(summaryRows(summary({ credits: -346, spent: 1000 }))[4], ['Credits earned', '−346']);
  assert.ok(!summaryRows(summary()).some(([label]) => label === 'Warp shop'), 'nothing spent, no line');
});

test('a new best is marked on the score', () => {
  const rows = summaryRows(summary({ score: 12340, best: 12340, newBest: true }));
  assert.deepEqual(rows[0], ['Score', '12,340 · NEW BEST']);
  assert.deepEqual(rows[1], ['Best', '12,340']);
});

test('an assisted run says it set no best score', () => {
  const rows = summaryRows(summary({ assisted: true }));
  assert.equal(rows.length, 9);
  assert.deepEqual(rows.at(-1), ['Assisted run', 'no best score']);
  assert.deepEqual(rows[0], ['Score', '4,340'], 'and is never marked a new best');
});

test("the side-choice screen offers the three playable sides: their look, how they fight, their refit and standing", () => {
  const progress = { ...startingProgress(1), standing: { hegemony: { points: 12 } } };
  const cards = sideCards(progress);
  assert.deepEqual(cards.map((c) => c.id), ['compact', 'hegemony', 'bloom']);
  assert.equal(cards[2].refit, SIDES.bloom.refitLine);
  const [compact, hegemony] = cards;
  assert.equal(compact.name, 'Meridian Compact');
  assert.match(compact.blurb, /ivory hulls, azure stripes/);
  assert.equal(compact.fights, 'Fights in formation and at range, behind heavy shields, with energy weapons.');
  assert.equal(compact.refit, '+15% shield, −10% hull; energy weapons +5%.');
  assert.equal(hegemony.standing, 'Corporal · 12 standing · Sergeant at 30');
  assert.equal(compact.standing, 'Recruit · 0 standing · Corporal at 10');
  const paint = new Set(Array.from({ length: 40 }, (_, seed) => wornPalette(createRng(seed), 'hegemony').body));
  assert.equal(hegemony.swatches.length, 3, 'body, trim and lights');
  assert.ok(hegemony.swatches.every((c) => /^#[0-9a-f]{6}$/.test(c)));
  assert.ok(paint.has(parseInt(hegemony.swatches[0].slice(1), 16)), 'its swatch is its paint');
});
