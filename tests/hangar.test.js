import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hangarSections } from '../src/ui/hangar.js';
import { PRICES, SHIPS, SHIP_IDS, shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { trackEffect } from '../src/ui/dockmodel.js';

const card = (sections, title, name) => sections.find((s) => s.title === title).cards.find((c) => c.name === name);
const UPGRADES = 'Upgrades · Wayfarer';
const SLOTS = 'Slots · Wayfarer';
/** A fleet record for ship `id`: its tracks at 1 but hull, engines and boost, and its slots open. */
const SHIP = (hull = 1, engines = 1, boost = 1, secondarySlots = 1, moduleSlots = 1, id = 'wayfarer') => ({
  tracks: { ...Object.fromEntries(trackIds(id).map((t) => [t, 1])), hull, engines, boost }, secondarySlots, moduleSlots,
});

test('the hangar lists ships, tracks, items and slots with their prices', () => {
  const sections = hangarSections({ ...startingProgress(1), credits: 500 });
  assert.deepEqual(sections.map((s) => s.title), ['Side', 'Meridian Compact gear', 'Meridian Compact abilities', 'Corvane Hegemony gear', 'Corvane Hegemony abilities', 'The Bloom gear', 'The Bloom abilities', 'Ships', UPGRADES, 'Primaries', 'Secondaries', 'Shields', 'Modules', 'Consumables', SLOTS]);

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
    'item:pulse': 'Strong vs shields, light ships', 'item:scatter': 'Strong vs armour, creatures · Weak vs shields', 'item:rail': 'Strong vs armour, creatures · Weak vs shields', 'item:needlegun': 'Strong vs armour, creatures · Weak vs shields', 'item:arccaster': 'Strong vs shields, light ships', 'item:ricochet': 'Strong vs armour, creatures · Weak vs shields',
    'item:seeker': 'Strong vs armour, structures · Weak vs light ships', 'item:penetrator': 'Strong vs armour, creatures · Weak vs shields', 'item:swarm': 'Strong vs armour, structures · Weak vs light ships', 'item:lance': 'Strong vs shields, light ships', 'item:flak': 'Strong vs armour, structures · Weak vs light ships', 'item:mines': 'Strong vs armour, structures · Weak vs light ships', 'item:emp': null,
    'item:standard': null, 'item:rapid': null, 'item:bulwark': null, 'item:nova': 'Strong vs shields, light ships',
    'item:cloak': null, 'item:repair': null, 'item:overdrive': null, 'item:drone': 'Strong vs shields, light ships', 'item:flares': null,
  });
});

test('owned and maxed cards offer no purchase', () => {
  const p = startingProgress(1);
  const sections = hangarSections({
    ...p, credits: 5000, fleet: { wayfarer: SHIP(5, 1, 1, 2), gunship: SHIP(1, 1, 1, 1, 1, 'gunship') }, items: { ...p.items, seeker: 5 },
  });
  const hull = card(sections, UPGRADES, 'Hull');
  assert.deepEqual([hull.label, hull.purchase, hull.price, hull.action, hull.level], ['Max', null, null, null, 5]);
  const seeker = card(sections, 'Secondaries', 'Seeker missile');
  assert.deepEqual([seeker.label, seeker.purchase, seeker.action], ['Max', null, null]);
  const gunship = card(sections, 'Ships', 'Gunship');
  assert.deepEqual([gunship.label, gunship.action, gunship.purchase, gunship.owned, gunship.chosen], ['Choose in Loadout', 'loadout-ships', null, true, false]);
  const slot2 = card(sections, SLOTS, 'Secondary slot 2');
  assert.deepEqual([slot2.label, slot2.owned, slot2.purchase, slot2.action], ['Owned', true, null, null]);
  const slot3 = card(sections, SLOTS, 'Secondary slot 3');
  assert.deepEqual([slot3.label, slot3.affordable, slot3.action], ['Buy 1400', true, 'buy'], 'now the next slot');
});

test('the Upgrades and Slots follow the viewed ship', () => {
  const p = { ...startingProgress(1), credits: 5000, fleet: { wayfarer: SHIP(), gunship: SHIP(4, 1, 1, 2, 1, 'gunship') } };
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
  assert.deepEqual([gunship.viewed, gunship.label, wayfarer.viewed, wayfarer.label], [true, 'Choose in Loadout', false, 'Flying'], 'viewing is not flying');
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

test("a ship's Upgrades are its seven tracks, the gun tracks on their own price ladder", () => {
  for (const id of SHIP_IDS) {
    const progress = { ...startingProgress(1), credits: 5000, fleet: { wayfarer: SHIP(), [id]: SHIP(1, 1, 1, SHIPS[id].slots.secondary[0], SHIPS[id].slots.module[0], id) } };
    const cards = hangarSections(progress, id).find((s) => s.title.startsWith('Upgrades')).cards;
    assert.deepEqual(cards.map((c) => c.key), trackIds(id).map((t) => `track:${t}`), id);
    for (const c of cards) {
      const gun = ['rate', 'range', 'damage'].includes(c.key.slice(6));
      assert.equal(c.price, (gun ? PRICES.gunTrack : PRICES.track)[0], `${id} ${c.key}`);
    }
  }
});

test("a ship's slot cards run from its first slot past the stock ones to its most, keyed 1-4 and Q/E/C", () => {
  const slots = (id) => {
    const s = SHIPS[id].slots;
    const progress = { ...startingProgress(1), credits: 9000, fleet: { wayfarer: SHIP(), [id]: SHIP(1, 1, 1, s.secondary[0], s.module[0], id) } };
    return hangarSections(progress, id).find((x) => x.title.startsWith('Slots')).cards.map((c) => [c.name, c.blurb, c.label]);
  };
  assert.deepEqual(slots('mattock'), [
    ['Secondary slot 3', 'Another secondary on key 3.', 'Buy 1400'],
    ['Secondary slot 4', 'Buy slot 3 first.', 'Buy 2200'],
  ], 'the Mattock opens with 2 secondaries and 1 module, its most');
  assert.deepEqual(slots('tendership'), [
    ['Secondary slot 2', 'Another secondary on key 2.', 'Buy 600'],
    ['Module slot 3', 'Another module on key C.', 'Buy 1800'],
  ]);
  assert.equal(slots('wayfarer').length, 3, 'secondary 2 and 3, module 2');
});

test('a ship behind its milestone shows its price, disabled, and the boss to down first', () => {
  const rich = { ...startingProgress(1), credits: 9000 };
  const ships = (p) => hangarSections(p).find((s) => s.title === 'Ships').cards;
  const tender = ships(rich).find((c) => c.name === 'Tender');
  assert.deepEqual([tender.blurb, tender.price, tender.label, tender.action, tender.purchase, tender.affordable], ['Down the carrier first.', 1800, 'Buy 1800', null, null, false]);
  assert.equal(ships(rich).find((c) => c.name === 'Mattock').blurb, 'Down the leviathan first.');
  const nightjar = (defeated) => ships({ ...rich, defeated }).find((c) => c.name === 'Nightjar');
  assert.equal(nightjar({ dreadnought: 1 }).blurb, 'Down the ghost first.');
  assert.deepEqual([nightjar({ ghost: 1 }).price, nightjar({ ghost: 1 }).action], [2200, 'buy']);
  const downed = ships({ ...rich, defeated: { carrier: 1 } }).find((c) => c.name === 'Tender');
  assert.deepEqual([downed.blurb, downed.action, downed.affordable], [SHIPS.tendership.blurb, 'buy', true]);
});

test("a track card's effect line matches the next level's shipStats", () => {
  const progress = { ...startingProgress(1), fleet: { wayfarer: { ...SHIP(1, 3), tracks: { ...SHIP(1, 3).tracks, tractor: 5 } } } };
  assert.equal(trackEffect(progress, 'wayfarer', 'engines'), 'Engines 3 → 4 · Speed 110% → 115% · Turn 110% → 115%');
  assert.equal(trackEffect(progress, 'wayfarer', 'tractor'), 'Tractor 5 · Pickup reach 180%', 'at its most, no next level');
  const pct = (v) => `${Math.round(v * 100)}%`;
  for (const id of SHIP_IDS) {
    const now = shipStats(startingProgress(1), id);
    const fleet = { ...startingProgress(1).fleet, [id]: { ...SHIP(1, 1, 1, 1, 1, id), tracks: { ...SHIP(1, 1, 1, 1, 1, id).tracks, rate: 2 } } };
    const next = shipStats({ ...startingProgress(1), fleet }, id);
    assert.equal(trackEffect(startingProgress(1), id, 'rate'), `Fire rate 1 → 2 · Fire rate ${pct(now.fireRate)} → ${pct(next.fireRate)}`, id);
  }
  const card = hangarSections(progress).find((s) => s.title.startsWith('Upgrades')).cards.find((c) => c.key === 'track:engines');
  assert.equal(card.effect, trackEffect(progress, 'wayfarer', 'engines'));
  assert.equal(trackEffect(startingProgress(1), 'nightjar', 'baffles'), 'Baffles 1 → 2 · Cloak / recharge 4 s / 10 s → 5.25 s / 9 s');
  assert.equal(trackEffect(startingProgress(1), 'tendership', 'workshop'), 'Workshop 1 → 2 · Module cooldowns 100% → 95%');
  assert.equal(trackEffect(startingProgress(1), 'interceptor', 'afterburner'), 'Afterburner 1 → 2 · Boost speed 115% → 120%');
  assert.equal(trackEffect(startingProgress(1), 'gunship', 'plating'), 'Plating 1 → 2 · Shield 120% → 127%');
});

test('the Side section comes first: a card per playable side (the Bloom too) with its refit and standing, the switch free', () => {
  const progress = { ...startingProgress(1), side: 'compact', standing: { compact: { points: 34 } } };
  const [side] = hangarSections(progress);
  assert.equal(side.title, 'Side');
  const [compact, hegemony, bloom] = side.cards;
  assert.equal(side.cards.length, 3);
  assert.deepEqual([bloom.key, bloom.name, bloom.label, bloom.action, bloom.chosen], ['side:bloom', 'The Bloom', 'Fly for', 'side', false]);
  assert.deepEqual([compact.key, compact.name, compact.label, compact.action, compact.chosen, compact.price], ['side:compact', 'Meridian Compact', 'Flying for', null, true, null]);
  assert.deepEqual([hegemony.key, hegemony.name, hegemony.label, hegemony.action, hegemony.chosen], ['side:hegemony', 'Corvane Hegemony', 'Fly for', 'side', false]);
  assert.equal(compact.blurb, 'Fights in formation and at range, behind heavy shields, with energy weapons.');
  assert.equal(compact.effect, '+15% shield, −10% hull; energy weapons +5%.');
  assert.equal(compact.level, null);
  assert.equal(compact.standing, 'Sergeant · 34 standing · Lieutenant at 60');
  assert.equal(hegemony.standing, 'Recruit · 0 standing · Corporal at 10');
  const none = hangarSections(startingProgress(1))[0].cards;
  assert.deepEqual(none.map((c) => c.label), ['Fly for', 'Fly for', 'Fly for'], 'no side yet: all three on offer');
  assert.deepEqual(hangarSections(startingProgress(1)).find((s) => s.title === 'The Bloom gear')?.cards.map((c) => c.key.split(':').at(-1)), ['acidsprayer', 'sporepod'], 'its gear (PR 5) before its abilities, as the navies\'');
  assert.deepEqual(hangarSections(startingProgress(1)).find((s) => s.title === 'The Bloom abilities')?.cards.map((c) => c.key.split(':').at(-1)), ['launchrider', 'wakewreck', 'callshoal', 'regrow', 'acidspit', 'shed']);
});

test("each side's gear shows under its side with its rank, sold only while you fly for it from that rank", () => {
  const p = { ...startingProgress(1), credits: 5000 };
  const gear = (progress, side) => hangarSections(progress).find((s) => s.title === `${side} gear`).cards;
  assert.deepEqual(gear(p, 'Meridian Compact').map((c) => c.name), ['Beam carbine', 'Refractor shield']);
  assert.deepEqual(gear(p, 'Corvane Hegemony').map((c) => c.name), ['Mass driver', 'Siege mortar']);
  assert.deepEqual(gear(p, 'The Bloom').map((c) => c.name), ['Acid sprayer', 'Spore pod']);
  const [carbine, refractor] = gear(p, 'Meridian Compact');
  assert.equal(carbine.effect, 'Primary · from rank 2 with the Compact');
  assert.equal(refractor.effect, 'Shield · from rank 4 with the Compact');
  assert.deepEqual([carbine.label, carbine.purchase, carbine.price], [`Fly for the Compact · ${PRICES.unlock.beamcarbine}`, null, PRICES.unlock.beamcarbine], 'with no side, its price shown');
  const rank1 = { ...p, side: 'compact', standing: { compact: { points: 10 } } };
  const [low] = gear(rank1, 'Meridian Compact');
  assert.deepEqual([low.label, low.purchase, low.price], [`Rank 2 first · ${PRICES.unlock.beamcarbine}`, null, PRICES.unlock.beamcarbine]);
  const rank2 = { ...rank1, standing: { compact: { points: 30 } } };
  const [onSale, waits] = gear(rank2, 'Meridian Compact');
  assert.deepEqual([onSale.label, onSale.purchase], [`Unlock ${PRICES.unlock.beamcarbine}`, { kind: 'unlock', id: 'beamcarbine' }]);
  assert.equal(waits.label, `Rank 4 first · ${PRICES.unlock.refractor}`);
  assert.equal(gear(rank2, 'Corvane Hegemony')[0].label, `Fly for the Hegemony · ${PRICES.unlock.massdriver}`);
  const owned = { ...rank2, items: { ...rank2.items, beamcarbine: 2 } };
  assert.deepEqual(gear(owned, 'Meridian Compact')[0].purchase, { kind: 'level', id: 'beamcarbine' });
  assert.deepEqual([gear({ ...owned, side: 'hegemony' }, 'Meridian Compact')[0].label, gear({ ...owned, side: 'hegemony' }, 'Meridian Compact')[0].price], ['Fly for the Compact', null], 'owned, on another side: no levels, no price');
  assert.equal(gear({ ...owned, items: { ...owned.items, beamcarbine: 5 } }, 'Meridian Compact')[0].label, 'Max', 'maxed: as any item');
  for (const t of ['Primaries', 'Secondaries', 'Shields', 'Modules']) {
    assert.ok(hangarSections(p).find((s) => s.title === t).cards.every((c) => !c.key.match(/beamcarbine|massdriver|refractor|siegemortar/)), t);
  }
});
