// Rank titles and perks on the screens (the rank perks design): the dock's title, the Shop's Side section's ladder of
// every rank's title and perk beside what it unlocks, and the run summary's standing line and promotion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeElement, installDom } from './domkit.js';

installDom();
const { createDock } = await import('../src/ui/dock.js');
const { hangarSections } = await import('../src/ui/hangar.js');
const { summaryRows, sideCards } = await import('../src/ui/screens.js');
const { mergeLoadouts, startingProgress } = await import('../src/sim/progress.js');
const { TUNING_DEFAULTS } = await import('../src/sim/tuning.js');
const { ITEMS } = await import('../src/sim/arsenal.js');

const noop = () => {};
const flying = (side, standing) => ({ ...startingProgress(2), side, standing });
const sideCard = (progress, id) => hangarSections(progress)[0].cards.find((c) => c.key === `side:${id}`);

test("the Shop's side card lists every rank: its title, threshold and perk, what it unlocks, and which are earned", () => {
  const card = sideCard(flying('compact', { compact: { points: 104 } }), 'compact');
  assert.equal(card.standing, 'Captain · 104 standing · Major at 150');
  assert.equal(card.ranks.length, 10);
  assert.deepEqual(card.ranks.map((r) => r.title), ['Corporal', 'Sergeant', 'Lieutenant', 'Captain', 'Major', 'Colonel', 'Brigadier', 'General', 'Marshal', 'Grand Marshal']);
  assert.deepEqual(card.ranks.map((r) => r.earned), [true, true, true, true, false, false, false, false, false, false]);
  assert.equal(card.ranks[0].at, 10);
  assert.equal(card.ranks[9].at, 400);
  const unlocked = (rank) => card.ranks[rank - 1].unlocks;
  const names = (rank) => Object.values(ITEMS).filter((i) => (i.side ?? 'compact') === 'compact' && i.rank === rank).map((i) => i.name); // its own, and the common guns (the new primaries)
  for (let r = 1; r <= 10; r++) assert.deepEqual(unlocked(r), names(r), `rank ${r}`);
  assert.ok(unlocked(1).includes('Arc burst') && unlocked(2).includes('Beam carbine'));
  assert.deepEqual(card.ranks[0].perks, [{ text: 'Your wingmen are more often elites.', coming: null }]);
  assert.deepEqual(card.ranks[2].perks, [{ text: 'A third squadron slot.', coming: null }]);
  assert.deepEqual(card.ranks[5].perks.map((p) => p.coming), [null, null], "Colonel: the squads and the dress are in");
  assert.deepEqual(card.ranks[8].perks.map((p) => p.coming), [null, null], 'Marshal: the fourth slot and the bombers are in');
  const other = sideCard(flying('compact', { compact: { points: 104 } }), 'hegemony');
  assert.ok(other.ranks.every((r) => !r.earned), 'a side you hold no standing with has earned none');
});

test("your side's rank track: a dot a rank, the earned marked; a dot tells its perks (a waiting one said to be coming) and unlocks; the foot says your title", () => {
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChooseSide: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
  const progress = flying('hegemony', { hegemony: { points: 260 } });
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'shop' });
  const dots = root.querySelectorAll('.rank-dot');
  assert.equal(dots.length, 10);
  assert.deepEqual(dots.map((d) => d.classList.contains('earned')), [true, true, true, true, true, true, true, false, false, false]);
  const detail = () => root.querySelector('.shop-detail').textContent;
  const dot = (i) => root.querySelectorAll('.rank-dot')[i]; // each click redraws the track
  dot(6).click();
  assert.ok(detail().includes('Brigadier') && detail().includes('250'), detail());
  dot(2).click();
  assert.ok(!detail().includes('Coming with'), 'the squadron is built');
  dot(9).click();
  assert.ok(detail().includes('Coming with rival pilots'), detail());
  dot(0).click();
  assert.ok(detail().includes('Tractor clamp'), 'what the rank unlocks');
  assert.equal(root.querySelector('.dock-side-rank').textContent, 'Brigadier · 260 standing · General at 300');
  assert.equal(root.querySelector('.dock-side-name').textContent, 'Corvane Hegemony');
});

test('the side-choice cards say your title with each side', () => {
  const [compact, hegemony] = sideCards(flying(null, { compact: { points: 31 } }));
  assert.equal(compact.standing, 'Sergeant · 31 standing · Lieutenant at 60');
  assert.equal(hegemony.standing, 'Recruit · 0 standing · Corporal at 10');
});

test('the run summary says your title, and announces a rank the run reached', () => {
  const base = { score: 1, best: 1, sectorsCleared: 1, kills: 1, credits: 1, fromScore: 1, fromSectors: 0, fromChips: 0, mastery: [] };
  const row = (standing) => summaryRows({ ...base, standing }).find(([label]) => label.startsWith('Standing'));
  assert.deepEqual(row({ side: 'compact', gained: 3, points: 104, rank: 4, reached: false }), ['Standing · Meridian Compact', '+3 · Captain · 104 standing · Major at 150']);
  assert.deepEqual(row({ side: 'hegemony', gained: 5, points: 152, rank: 5, reached: true }), ['Standing · Corvane Hegemony', '+5 · Promoted to Major · 152 standing']);
});
