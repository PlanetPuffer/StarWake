import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hangarSections } from '../src/ui/hangar.js';
import { startingProgress } from '../src/sim/progress.js';

const card = (sections, title, name) => sections.find((s) => s.title === title).cards.find((c) => c.name === name);
const UPGRADES = 'Upgrades · Wayfarer';
const SLOTS = 'Slots · Wayfarer';
const SHIP = (hull = 1, engines = 1, boost = 1, secondarySlots = 1, moduleSlots = 1) => ({ tracks: { hull, engines, boost }, secondarySlots, moduleSlots });

test('the hangar lists ships, tracks, items and slots with their prices', () => {
  const sections = hangarSections({ ...startingProgress(1), credits: 500 });
  assert.deepEqual(sections.map((s) => s.title), ['Ships', UPGRADES, 'Primaries', 'Secondaries', 'Shields', 'Modules', 'Consumables', SLOTS]);

  const wayfarer = card(sections, 'Ships', 'Wayfarer');
  assert.deepEqual([wayfarer.label, wayfarer.chosen, wayfarer.owned, wayfarer.action, wayfarer.purchase], ['Flying', true, true, null, null]);
  const interceptor = card(sections, 'Ships', 'Interceptor');
  assert.deepEqual([interceptor.label, interceptor.price, interceptor.affordable, interceptor.action], ['Buy 1200', 1200, false, 'buy']);
  assert.deepEqual(interceptor.purchase, { kind: 'ship', id: 'interceptor' });

  const hull = card(sections, UPGRADES, 'Hull');
  assert.deepEqual([hull.label, hull.affordable, hull.level, hull.maxLevel], ['Upgrade 150', true, 1, 5]);
  assert.deepEqual(hull.purchase, { kind: 'track', ship: 'wayfarer', id: 'hull' });

  const pulse = card(sections, 'Primaries', 'Pulse blasters');
  assert.deepEqual([pulse.label, pulse.owned, pulse.level], ['Level up 120', true, 1]);
  assert.deepEqual(pulse.purchase, { kind: 'level', id: 'pulse' });
  const scatter = card(sections, 'Primaries', 'Scatter gun');
  assert.deepEqual([scatter.label, scatter.affordable, scatter.owned, scatter.level], ['Unlock 500', true, false, null]);
  assert.deepEqual(scatter.purchase, { kind: 'unlock', id: 'scatter' });
  assert.deepEqual([card(sections, 'Primaries', 'Rail driver').label, card(sections, 'Primaries', 'Rail driver').affordable], ['Unlock 700', false]);

  const slot2 = card(sections, SLOTS, 'Secondary slot 2');
  assert.deepEqual([slot2.label, slot2.affordable, slot2.action], ['Buy 600', false, 'buy']);
  assert.deepEqual(slot2.purchase, { kind: 'slot', ship: 'wayfarer', group: 'secondary' });
  const slot3 = card(sections, SLOTS, 'Secondary slot 3');
  assert.deepEqual([slot3.label, slot3.purchase, slot3.action], ['Buy 1400', null, null], 'slot 3 waits for slot 2');
  assert.equal(card(sections, SLOTS, 'Module slot 2').label, 'Buy 1000');
  assert.equal(card(sections, SLOTS, 'Module slot 2').blurb, 'Another module on key E.', 'module slot 2 is on E');
  assert.deepEqual(card(sections, 'Ships', 'Wayfarer').viewed, true, 'the flown ship is viewed unless another is');

  const keys = sections.flatMap((s) => s.cards.map((c) => c.key));
  assert.equal(new Set(keys).size, keys.length, 'every card has its own key');
});

test('the Consumables section sells the whole list at base price, one a click, each card saying how many you hold', () => {
  const sections = hangarSections({ ...startingProgress(1), credits: 120, stock: { scanner: 4 } });
  const cards = sections.find((s) => s.title === 'Consumables').cards;
  assert.deepEqual(cards.map((c) => [c.name, c.label, c.affordable, c.held]), [
    ['Repair kit', 'Buy 150', false, 0],
    ['Shield cell', 'Buy 100', true, 0],
    ['Overcharge cell', 'Buy 150', false, 0],
    ['Wing beacon', 'Buy 250', false, 0],
    ['Decoy', 'Buy 120', true, 0],
    ['Scanner pulse', 'Buy 120', true, 4],
  ]);
  const kit = cards[0];
  assert.deepEqual(kit.purchase, { kind: 'consumable', id: 'repairkit' });
  assert.deepEqual([kit.key, kit.action, kit.level, kit.maxLevel, kit.owned], ['consumable:repairkit', 'buy', null, null, false]);
  assert.match(kit.blurb, /40%/);
  for (const title of ['Primaries', 'Secondaries', 'Shields', 'Modules']) {
    assert.ok(sections.find((s) => s.title === title).cards.every((c) => !c.key.includes('repairkit')), `${title} sells no consumable`);
  }
});

test("an item's card says what it is strong and weak against, from the matchups", () => {
  const sections = hangarSections(startingProgress(1));
  const lines = Object.fromEntries(['Primaries', 'Secondaries', 'Shields', 'Modules'].flatMap((t) => sections.find((s) => s.title === t).cards.map((c) => [c.key, c.matchup])));
  assert.deepEqual(lines, {
    'item:pulse': 'Strong vs shields, light ships', 'item:scatter': 'Strong vs armour, creatures · Weak vs shields', 'item:rail': 'Strong vs armour, creatures · Weak vs shields',
    'item:seeker': 'Strong vs armour, structures · Weak vs light ships', 'item:penetrator': 'Strong vs armour, creatures · Weak vs shields', 'item:swarm': 'Strong vs armour, structures · Weak vs light ships', 'item:lance': 'Strong vs shields, light ships', 'item:flak': 'Strong vs armour, structures · Weak vs light ships', 'item:mines': 'Strong vs armour, structures · Weak vs light ships', 'item:emp': null,
    'item:standard': null, 'item:rapid': null, 'item:bulwark': null, 'item:nova': 'Strong vs shields, light ships',
    'item:cloak': null, 'item:repair': null, 'item:overdrive': null, 'item:drone': 'Strong vs shields, light ships', 'item:flares': null,
  });
});

test('owned and maxed cards offer no purchase', () => {
  const p = startingProgress(1);
  const sections = hangarSections({
    ...p, credits: 5000, fleet: { wayfarer: SHIP(5, 1, 1, 2), gunship: SHIP() }, items: { ...p.items, seeker: 5 },
  });
  const hull = card(sections, UPGRADES, 'Hull');
  assert.deepEqual([hull.label, hull.purchase, hull.price, hull.action, hull.level], ['Max', null, null, null, 5]);
  const seeker = card(sections, 'Secondaries', 'Seeker missile');
  assert.deepEqual([seeker.label, seeker.purchase, seeker.action], ['Max', null, null]);
  const gunship = card(sections, 'Ships', 'Gunship');
  assert.deepEqual([gunship.label, gunship.action, gunship.purchase, gunship.owned, gunship.chosen], ['Fly this', 'choose', null, true, false]);
  const slot2 = card(sections, SLOTS, 'Secondary slot 2');
  assert.deepEqual([slot2.label, slot2.owned, slot2.purchase, slot2.action], ['Owned', true, null, null]);
  const slot3 = card(sections, SLOTS, 'Secondary slot 3');
  assert.deepEqual([slot3.label, slot3.affordable, slot3.action], ['Buy 1400', true, 'buy'], 'now the next slot');
});

test('the Upgrades and Slots follow the viewed ship', () => {
  const p = { ...startingProgress(1), credits: 5000, fleet: { wayfarer: SHIP(), gunship: SHIP(4, 1, 1, 2) } };
  const sections = hangarSections(p, 'gunship');
  assert.deepEqual(sections.map((s) => s.title).filter((t) => t.includes('·')), ['Upgrades · Gunship', 'Slots · Gunship']);
  const hull = card(sections, 'Upgrades · Gunship', 'Hull');
  assert.deepEqual([hull.level, hull.label, hull.action], [4, 'Upgrade 900', 'buy']);
  assert.deepEqual(hull.purchase, { kind: 'track', ship: 'gunship', id: 'hull' });
  const slot2 = card(sections, 'Slots · Gunship', 'Secondary slot 2');
  assert.deepEqual([slot2.label, slot2.owned], ['Owned', true]);
  assert.deepEqual(card(sections, 'Slots · Gunship', 'Secondary slot 3').purchase, { kind: 'slot', ship: 'gunship', group: 'secondary' });
  const gunship = card(sections, 'Ships', 'Gunship');
  const wayfarer = card(sections, 'Ships', 'Wayfarer');
  assert.deepEqual([gunship.viewed, gunship.label, wayfarer.viewed, wayfarer.label], [true, 'Fly this', false, 'Flying'], 'viewing is not flying');
  assert.equal(card(hangarSections(p, 'wayfarer'), 'Upgrades · Wayfarer', 'Hull').level, 1, "the Wayfarer's own level");
});

test('a ship not owned shows its stock levels, locked', () => {
  const sections = hangarSections({ ...startingProgress(1), credits: 5000 }, 'interceptor');
  const hull = card(sections, 'Upgrades · Interceptor', 'Hull');
  assert.deepEqual([hull.level, hull.label, hull.action, hull.purchase, hull.price, hull.affordable], [1, 'Locked', null, null, null, false]);
  assert.equal(hull.blurb, '+15% maximum hull per level.');
  const slot2 = card(sections, 'Slots · Interceptor', 'Secondary slot 2');
  assert.deepEqual([slot2.label, slot2.action, slot2.purchase, slot2.owned], ['Locked', null, null, false]);
  assert.equal(slot2.blurb, 'Buy the Interceptor first.');
  assert.equal(card(sections, 'Slots · Interceptor', 'Secondary slot 3').blurb, 'Buy the Interceptor first.');
  const interceptor = card(sections, 'Ships', 'Interceptor');
  assert.deepEqual([interceptor.viewed, interceptor.label], [true, 'Buy 1200']);
});
