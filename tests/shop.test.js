// The Shop by category (the dock redesign, docs/superpowers/specs/2026-12-06-dock-redesign-design.md): one category at
// a time, only your side's gear, the side in the head with its rank track, the side cards in a dialog.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hangarSections, rankTrack, shopCategories, sideBadge, switchCards } from '../src/ui/hangar.js';
import { startingProgress } from '../src/sim/progress.js';
import { SIDES } from '../src/sim/sides.js';

const flying = (side, more = {}) => ({ ...startingProgress(1), credits: 3000, side, ...more });
const ids = (cats) => cats.map((c) => c.id);

test('the categories in order: your side, ships, upgrades, weapons, shields and modules, consumables; each with its count', () => {
  const cats = shopCategories(flying('compact'));
  assert.deepEqual(ids(cats), ['side', 'ships', 'upgrades', 'weapons', 'defence', 'consumables']);
  assert.deepEqual(cats.map((c) => c.title), ['Compact gear', 'Ships', 'Upgrades', 'Weapons', 'Shields and modules', 'Consumables']);
  for (const c of cats) assert.equal(c.count, c.sections.reduce((n, s) => n + s.cards.length, 0), c.id);
  assert.deepEqual(cats.map((c) => c.group), ['Your side', 'Your ship', 'Your ship', 'Arsenal', 'Arsenal', 'Arsenal']);
});

test("your side's category lists your side's gear and abilities and nothing of another side's", () => {
  for (const side of ['compact', 'hegemony', 'bloom']) {
    const [mine] = shopCategories(flying(side));
    const all = hangarSections(flying(side));
    const own = all.filter((s) => s.title.startsWith(`${SIDES[side].name} `));
    // The side's own ship follows its gear and abilities (the side ships design, §6): the Compact's Shepherd, the Hegemony's Ironclad, the Bloom's Grafter.
    const ships = { compact: [['ship:shepherd']], hegemony: [['ship:ironclad']], bloom: [['ship:grafter']] }[side];
    assert.deepEqual(mine.sections.map((s) => s.cards.map((c) => c.key)), [...own.slice(0, 2).map((s) => s.cards.map((c) => c.key)), ...ships, ...own.slice(2).map((s) => s.cards.map((c) => c.key))]);
    const seeds = side === 'bloom' ? ['Seeds'] : [];
    assert.deepEqual(mine.sections.map((s) => s.title), ['Gear', 'Abilities', 'Ship', ...seeds]);
    const keys = shopCategories(flying(side)).flatMap((c) => c.sections.flatMap((s) => s.cards.map((x) => x.key)));
    const theirs = all.filter((s) => / (gear|abilities|seeds)$/.test(s.title) && !own.includes(s)).flatMap((s) => s.cards.map((c) => c.key));
    assert.ok(theirs.length > 0 && theirs.every((k) => !keys.includes(k)), `${side}: another side's item listed`);
    assert.ok(!keys.some((k) => k.startsWith('side:')), 'no side cards in the shop: they are in the dialog');
  }
});

// The Bloom had abilities before its gear (the creature expansion, PR 4b and 4c); with its gear (PR 5) its category is
// named as the navies' are.
test("the Bloom's side category is named for its gear, as the navies' are, and holds its gear and abilities; an unaligned pilot has no Your side category", () => {
  const cats = Object.fromEntries(['compact', 'hegemony', 'bloom'].map((side) => [side, shopCategories(flying(side))[0]]));
  assert.deepEqual(Object.values(cats).map((c) => c.title), ['Compact gear', 'Hegemony gear', 'Bloom gear']);
  const bloom = cats.bloom;
  assert.deepEqual([bloom.id, bloom.sections.map((s) => s.title)], ['side', ['Gear', 'Abilities', 'Ship', 'Seeds']]);
  assert.deepEqual(bloom.sections[0].cards.map((c) => c.key), ['item:acidsprayer', 'item:sporepod']);
  assert.deepEqual(bloom.sections[1].cards.map((c) => c.key), ['item:launchrider', 'item:wakewreck', 'item:callshoal', 'item:regrow', 'item:acidspit', 'item:shed']);
  assert.deepEqual(ids(shopCategories(flying(null))), ['ships', 'upgrades', 'weapons', 'defence', 'consumables']);
});

test('the other categories hold the sections they name, upgrades and slots the viewed ship\'s', () => {
  const cats = Object.fromEntries(shopCategories(flying('compact'), 'gunship').map((c) => [c.id, c.sections.map((s) => s.title)]));
  assert.deepEqual(cats.ships, ['Ships']);
  assert.deepEqual(cats.upgrades, ['Upgrades · Gunship', 'Slots · Gunship']);
  assert.deepEqual(cats.weapons, ['Primaries', 'Secondaries']);
  assert.deepEqual(cats.defence, ['Shields', 'Modules']);
  assert.deepEqual(cats.consumables, ['Consumables']);
});

test('the side badge: your side, its swatches, your title and your standing toward the next rank; none unaligned', () => {
  const b = sideBadge(flying('compact', { standing: { compact: { points: 34 } } }));
  assert.equal(b.side, 'compact');
  assert.equal(b.name, 'Meridian Compact');
  assert.equal(b.title, 'Sergeant');
  assert.equal(b.next, 'Lieutenant at 60');
  assert.equal(b.points, 34);
  assert.equal(b.swatches.length, 3);
  assert.ok(b.swatches.every((c) => /^#[0-9a-f]{6}$/.test(c)));
  assert.equal(sideBadge(flying('compact', { standing: { compact: { points: 400 } } })).next, null, 'at the top: no next');
  assert.equal(sideBadge(flying(null)), null);
});

test('the rank track: a dot a rank, the earned ones filled, the next one named with what it unlocks', () => {
  const t = rankTrack(flying('compact', { standing: { compact: { points: 12 } } }));
  assert.equal(t.ranks.length, 10);
  assert.deepEqual(t.ranks.slice(0, 3).map((r) => [r.rank, r.title, r.at, r.earned]), [[1, 'Corporal', 10, true], [2, 'Sergeant', 30, false], [3, 'Lieutenant', 60, false]]);
  assert.ok(t.ranks.every((r) => Array.isArray(r.perks) && Array.isArray(r.unlocks)), 'each rank tells its perks and unlocks');
  assert.equal(t.next.title, 'Sergeant');
  assert.equal(t.next.at, 30);
  assert.deepEqual(t.next.unlocks, ['Beam carbine', 'Beam surge']);
  assert.equal(rankTrack(flying(null)), null);
});

test('the side cards (for the dialog): every playable side, yours marked, each with its war line', () => {
  const cards = switchCards(flying('compact'));
  assert.deepEqual(cards.map((c) => c.key), ['side:compact', 'side:hegemony', 'side:bloom']);
  assert.deepEqual(cards.map((c) => c.action), [null, 'side', 'side']);
  assert.ok(cards.every((c) => c.ranks === undefined), 'no ladder in the dialog: the track is on the Your side category');
});
