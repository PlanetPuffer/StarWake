import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hangarSections } from '../src/ui/hangar.js';
import { startingProgress } from '../src/sim/progress.js';

const card = (sections, title, name) => sections.find((s) => s.title === title).cards.find((c) => c.name === name);

test('the hangar lists ships, tracks, items and slots with their prices', () => {
  const sections = hangarSections({ ...startingProgress(1), credits: 500 });
  assert.deepEqual(sections.map((s) => s.title), ['Ships', 'Upgrades', 'Primaries', 'Secondaries', 'Shields', 'Modules', 'Consumables', 'Slots']);

  const wayfarer = card(sections, 'Ships', 'Wayfarer');
  assert.deepEqual([wayfarer.label, wayfarer.chosen, wayfarer.owned, wayfarer.action, wayfarer.purchase], ['Flying', true, true, null, null]);
  const interceptor = card(sections, 'Ships', 'Interceptor');
  assert.deepEqual([interceptor.label, interceptor.price, interceptor.affordable, interceptor.action], ['Buy 1200', 1200, false, 'buy']);
  assert.deepEqual(interceptor.purchase, { kind: 'ship', id: 'interceptor' });

  const hull = card(sections, 'Upgrades', 'Hull');
  assert.deepEqual([hull.label, hull.affordable, hull.level, hull.maxLevel], ['Upgrade 150', true, 1, 5]);
  assert.deepEqual(hull.purchase, { kind: 'track', id: 'hull' });

  const pulse = card(sections, 'Primaries', 'Pulse blasters');
  assert.deepEqual([pulse.label, pulse.owned, pulse.level], ['Level up 120', true, 1]);
  assert.deepEqual(pulse.purchase, { kind: 'level', id: 'pulse' });
  const scatter = card(sections, 'Primaries', 'Scatter gun');
  assert.deepEqual([scatter.label, scatter.affordable, scatter.owned, scatter.level], ['Unlock 500', true, false, null]);
  assert.deepEqual(scatter.purchase, { kind: 'unlock', id: 'scatter' });
  assert.deepEqual([card(sections, 'Primaries', 'Rail driver').label, card(sections, 'Primaries', 'Rail driver').affordable], ['Unlock 700', false]);

  const slot2 = card(sections, 'Slots', 'Secondary slot 2');
  assert.deepEqual([slot2.label, slot2.affordable, slot2.action], ['Buy 600', false, 'buy']);
  assert.deepEqual(slot2.purchase, { kind: 'slot', group: 'secondary' });
  const slot3 = card(sections, 'Slots', 'Secondary slot 3');
  assert.deepEqual([slot3.label, slot3.purchase, slot3.action], ['Buy 1400', null, null], 'slot 3 waits for slot 2');
  assert.equal(card(sections, 'Slots', 'Module slot 2').label, 'Buy 1000');
  assert.equal(card(sections, 'Slots', 'Module slot 2').blurb, 'Another module on key E.', 'module slot 2 is on E');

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
    ...p, credits: 5000, ships: ['wayfarer', 'gunship'], tracks: { ...p.tracks, hull: 5 },
    items: { ...p.items, seeker: 5 }, secondarySlots: 2,
  });
  const hull = card(sections, 'Upgrades', 'Hull');
  assert.deepEqual([hull.label, hull.purchase, hull.price, hull.action, hull.level], ['Max', null, null, null, 5]);
  const seeker = card(sections, 'Secondaries', 'Seeker missile');
  assert.deepEqual([seeker.label, seeker.purchase, seeker.action], ['Max', null, null]);
  const gunship = card(sections, 'Ships', 'Gunship');
  assert.deepEqual([gunship.label, gunship.action, gunship.purchase, gunship.owned, gunship.chosen], ['Fly this', 'choose', null, true, false]);
  const slot2 = card(sections, 'Slots', 'Secondary slot 2');
  assert.deepEqual([slot2.label, slot2.owned, slot2.purchase, slot2.action], ['Owned', true, null, null]);
  const slot3 = card(sections, 'Slots', 'Secondary slot 3');
  assert.deepEqual([slot3.label, slot3.affordable, slot3.action], ['Buy 1400', true, 'buy'], 'now the next slot');
});
