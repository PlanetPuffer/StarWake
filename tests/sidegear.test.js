// Side gear (the sides design, §6): each playable side's two items, sold only while you fly for it from a standing
// rank, kept once bought, and armed only while you fly for its side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, SIDE_GEAR, gearOf } from '../src/sim/arsenal.js';
import { ALLY_KIT, aceKitAt, planKit } from '../src/sim/kits.js';
import { createRng } from '../src/core/rng.js';
import { PRICES, armedLoadout, buy, chooseSide, mergeProgress, ownedIds, priceOf, startingProgress } from '../src/sim/progress.js';
import { PLAYABLE_SIDES, STANDING_RANKS } from '../src/sim/sides.js';
import { DEFAULT_LOADOUT, mergeLoadout } from '../src/sim/loadout.js';

/** A rich pilot flying for `side` at standing `rank`, owning `items` at level 1. */
function pilot(side, rank, items = []) {
  const p = startingProgress(1);
  p.credits = 100000;
  p.side = side;
  if (side) p.standing = rank > 0 ? { [side]: { points: STANDING_RANKS[rank - 1] } } : {};
  for (const id of items) p.items[id] = 1;
  return p;
}

test('each playable side has two items, the first at rank 2 and the second at rank 4', () => {
  assert.deepEqual(gearOf('compact'), ['beamcarbine', 'refractor']);
  assert.deepEqual(gearOf('hegemony'), ['massdriver', 'siegemortar']);
  assert.deepEqual(gearOf('bloom'), ['acidsprayer', 'sporepod']);
  assert.deepEqual([...SIDE_GEAR].sort(), ['acidsprayer', 'beamcarbine', 'massdriver', 'refractor', 'siegemortar', 'sporepod']);
  for (const side of PLAYABLE_SIDES) assert.deepEqual(gearOf(side).map((id) => ITEMS[id].rank), [2, 4]);
  assert.equal(ITEMS.beamcarbine.kind, 'primary');
  assert.equal(ITEMS.beamcarbine.damageKind, 'energy');
  assert.equal(ITEMS.massdriver.kind, 'primary');
  assert.equal(ITEMS.massdriver.damageKind, 'kinetic');
  assert.equal(ITEMS.siegemortar.kind, 'secondary');
  assert.equal(ITEMS.siegemortar.damageKind, 'explosive');
  assert.equal(ITEMS.refractor.kind, 'shield');
  assert.equal(ITEMS.acidsprayer.kind, 'primary');
  assert.equal(ITEMS.acidsprayer.damageKind, 'acid');
  assert.equal(ITEMS.sporepod.kind, 'secondary');
  assert.equal(ITEMS.sporepod.use, 'click');
  assert.equal(ITEMS.sporepod.damageKind, undefined, 'its cloud is acid on a shield, untyped on a hull (matchups.js sporeKind): no one kind');
  for (const id of SIDE_GEAR) assert.ok(PRICES.unlock[id] > 0, id);
  assert.equal(PRICES.unlock.acidsprayer, PRICES.unlock.beamcarbine, "the Bloom's primary at the navies' rank-2 price");
  assert.equal(PRICES.unlock.sporepod, PRICES.unlock.siegemortar, "the Bloom's second item at the navies' rank-4 price");
});

test('side gear is sold only while you fly for its side, from its rank', () => {
  for (const side of PLAYABLE_SIDES) {
    for (const id of gearOf(side)) {
      const { rank } = ITEMS[id];
      assert.equal(buy(pilot(null, 0), { kind: 'unlock', id }).reason, 'side', `${id} with no side`);
      for (const other of PLAYABLE_SIDES.filter((s) => s !== side)) assert.equal(buy(pilot(other, 5), { kind: 'unlock', id }).reason, 'side', `${id} for the ${other}`);
      assert.equal(buy(pilot(side, rank - 1), { kind: 'unlock', id }).reason, 'rank', `${id} below rank ${rank}`);
      assert.equal(priceOf(pilot(side, rank), { kind: 'unlock', id }), PRICES.unlock[id], `${id} at rank ${rank}`);
      const r = buy(pilot(side, rank), { kind: 'unlock', id });
      assert.ok(r.ok);
      assert.equal(r.progress.items[id], 1);
    }
  }
});

test('its levels are sold on the same terms: on its side, at its rank', () => {
  assert.equal(priceOf(pilot('compact', 2, ['beamcarbine']), { kind: 'level', id: 'beamcarbine' }), PRICES.level[0]);
  assert.equal(buy(pilot('hegemony', 5, ['beamcarbine']), { kind: 'level', id: 'beamcarbine' }).reason, 'side');
  assert.equal(buy(pilot(null, 0, ['beamcarbine']), { kind: 'level', id: 'beamcarbine' }).reason, 'side');
  // Standing never falls, but a save can say so: below its rank its levels wait too.
  assert.equal(buy(pilot('compact', 1, ['beamcarbine']), { kind: 'level', id: 'beamcarbine' }).reason, 'rank');
});

test('a loadout naming one side\'s gear arms it for that side, the default for the other or none, and again on switching back', () => {
  const saved = {
    ...DEFAULT_LOADOUT, primary: { id: 'beamcarbine', level: 1 }, shield: { id: 'refractor', level: 1 },
    secondaries: [{ id: 'siegemortar', level: 1 }, null, null, null],
  };
  const compact = pilot('compact', 5, ['beamcarbine', 'refractor', 'siegemortar']);
  compact.items.beamcarbine = 3;
  let armed = armedLoadout(compact, saved);
  assert.deepEqual(armed.primary, { id: 'beamcarbine', level: 3 });
  assert.equal(armed.shield.id, 'refractor');
  assert.equal(armed.secondaries[0].id, 'seeker', "the Hegemony's mortar is not armed for the Compact");
  const hegemony = chooseSide(compact, 'hegemony');
  armed = armedLoadout(hegemony, saved);
  assert.equal(armed.primary.id, 'pulse');
  assert.equal(armed.shield.id, 'standard');
  assert.equal(armed.secondaries[0].id, 'siegemortar');
  assert.equal(armedLoadout({ ...compact, side: null }, saved).primary.id, 'pulse', 'with no side, none');
  armed = armedLoadout(chooseSide(hegemony, 'compact'), saved);
  assert.deepEqual(armed.primary, { id: 'beamcarbine', level: 3 }, 'switching back restores it without re-fitting');
});

test("the Bloom's gear is armed flying for the Bloom, and the default for a navy", () => {
  const saved = { ...DEFAULT_LOADOUT, primary: { id: 'acidsprayer', level: 1 }, secondaries: [{ id: 'sporepod', level: 1 }, null, null, null] };
  const bloom = pilot('bloom', 5, ['acidsprayer', 'sporepod']);
  bloom.items.sporepod = 4;
  let armed = armedLoadout(bloom, saved);
  assert.deepEqual(armed.primary, { id: 'acidsprayer', level: 1 });
  assert.deepEqual(armed.secondaries[0], { id: 'sporepod', level: 4 });
  armed = armedLoadout(chooseSide(bloom, 'compact'), saved);
  assert.equal(armed.primary.id, 'pulse');
  assert.equal(armed.secondaries[0].id, 'seeker');
});

test('the picker lists only the flown side\'s gear', () => {
  const p = pilot('compact', 5, SIDE_GEAR);
  assert.deepEqual(ownedIds(p, 'primary'), ['pulse', 'beamcarbine']);
  assert.deepEqual(ownedIds(chooseSide(p, 'hegemony'), 'primary'), ['pulse', 'massdriver']);
  assert.deepEqual(ownedIds(chooseSide(p, 'hegemony'), 'secondary'), ['seeker', 'siegemortar']);
  assert.deepEqual(ownedIds(chooseSide(p, 'bloom'), 'primary'), ['pulse', 'acidsprayer']);
  assert.deepEqual(ownedIds(chooseSide(p, 'bloom'), 'secondary'), ['seeker', 'sporepod']);
  assert.deepEqual(ownedIds({ ...p, side: null }, 'shield'), ['standard']);
});

test('a save keeps its gear, whatever side, and drops garbage', () => {
  const p = mergeProgress({ side: 'hegemony', items: { beamcarbine: 4, massdriver: 'x', refractor: -2, siegemortar: 9 } }, 1);
  assert.equal(p.items.beamcarbine, 4);
  assert.equal(p.items.massdriver, undefined);
  assert.equal(p.items.refractor, 1);
  assert.equal(p.items.siegemortar, 5);
  const old = mergeProgress({ items: { pulse: 2, rail: 1 } }, 1);
  for (const id of SIDE_GEAR) assert.equal(old.items[id], undefined, id);
});

test('no kit, an enemy\'s or a wingman\'s, ever carries side gear', () => {
  for (const list of Object.values(ALLY_KIT)) for (const id of list) assert.equal(ITEMS[id].side, undefined, id);
  for (const role of ['dart', 'strafer', 'gunboat', 'frigate', 'minelayer', 'sniper', 'wingman']) {
    for (let seed = 0; seed < 40; seed++) {
      for (const ace of [null, aceKitAt(12)]) {
        const kit = planKit(createRng(seed), role, ace);
        if (!kit) continue;
        for (const id of [kit.primary, ...kit.secondaries, kit.module, kit.shield]) if (id) assert.equal(ITEMS[id].side, undefined, `${role}: ${id}`);
      }
    }
  }
});

test('a save from before the held beam loads its carbine as it was', () => {
  const save = { side: 'compact', items: { beamcarbine: 3 } };
  assert.equal(mergeProgress(save, 1).items.beamcarbine, 3);
  assert.deepEqual(mergeLoadout({ primary: { id: 'beamcarbine', level: 3 } }).primary, { id: 'beamcarbine', level: 3 });
});
