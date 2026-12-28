// Side abilities (the sides design, §5): each playable side's ladder, opened one rung a standing rank (two at rank 1),
// each bought once after its rank and levelled like a module; one equipped per side in a ship's loadout, armed only
// while you fly for that side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ABILITY_IDS, ITEMS, SIDE_GEAR, abilitiesOf, statsFor } from '../src/sim/arsenal.js';
import { PRICES, armedLoadout, buy, chooseSide, mergeLoadouts, mergeProgress, ownedIds, priceOf, startingProgress } from '../src/sim/progress.js';
import { DEFAULT_LOADOUT, mergeLoadout } from '../src/sim/loadout.js';
import { PLAYABLE_SIDES, STANDING_RANKS } from '../src/sim/sides.js';
import { createModule, stepModule } from '../src/sim/modules.js';

/** A rich pilot flying for `side` at standing `rank`, owning `items` at level 1. */
function pilot(side, rank, items = []) {
  const p = startingProgress(1);
  p.credits = 100000;
  p.side = side;
  if (side) p.standing = rank > 0 ? { [side]: { points: STANDING_RANKS[rank - 1] } } : {};
  for (const id of items) p.items[id] = 1;
  return p;
}

// The Bloom's ladder was built three rungs at a time (the creature expansion, PR 4b and 4c).
test('each playable side\'s ladder: six abilities, two at rank 1 and one more at each rank after', () => {
  assert.deepEqual(abilitiesOf('compact'), ['arcburst', 'phaseblink', 'beamsurge', 'aegisbubble', 'needles', 'barrier']);
  assert.deepEqual(abilitiesOf('hegemony'), ['tractorclamp', 'armoursurge', 'mortarstrike', 'ramprow', 'talons', 'siegelock']);
  assert.deepEqual(abilitiesOf('bloom'), ['launchrider', 'wakewreck', 'callshoal', 'regrow', 'acidspit', 'shed']);
  assert.deepEqual([...ABILITY_IDS].sort(), PLAYABLE_SIDES.flatMap((side) => abilitiesOf(side)).sort());
  for (const side of PLAYABLE_SIDES) assert.deepEqual(abilitiesOf(side).map((id) => ITEMS[id].rank), [1, 1, 2, 3, 4, 5]);
  for (const side of PLAYABLE_SIDES) assert.deepEqual(abilitiesOf(side).map((id) => PRICES.unlock[id]), [500, 500, 700, 900, 1100, 1300], 'the ladder dearer a rung');
  assert.deepEqual(abilitiesOf('bloom').map((id) => ITEMS[id].name), ['Rider', 'Raise', 'Shoal', 'Regrow', 'Acid spit', 'Shed'], "the spec's names");
  for (const id of abilitiesOf('bloom')) assert.equal(ITEMS[id].damageKind, id === 'acidspit' ? 'acid' : undefined, `${id}: only the spit deals a kind of its own (what the others bring fires its own)`);
  for (const id of ABILITY_IDS) {
    assert.equal(ITEMS[id].kind, 'ability');
    assert.ok(PRICES.unlock[id] > 0, id);
    assert.ok(!SIDE_GEAR.includes(id), `${id} is not gear`);
    for (const lv of [1, 5]) assert.ok(statsFor(id, lv).cooldown > 0, `${id} cools down`);
  }
  assert.equal(ITEMS.mortarstrike.damageKind, 'explosive');
});

test('an ability is sold only while you fly for its side, from its rank, and its levels on the same terms', () => {
  for (const side of PLAYABLE_SIDES) {
    const other = PLAYABLE_SIDES.find((s) => s !== side);
    for (const id of abilitiesOf(side)) {
      const { rank } = ITEMS[id];
      assert.equal(buy(pilot(null, 0), { kind: 'unlock', id }).reason, 'side', `${id} with no side`);
      assert.equal(buy(pilot(other, 5), { kind: 'unlock', id }).reason, 'side', `${id} for the ${other}`);
      assert.equal(buy(pilot(side, rank - 1), { kind: 'unlock', id }).reason, 'rank', `${id} below rank ${rank}`);
      const r = buy(pilot(side, rank), { kind: 'unlock', id });
      assert.ok(r.ok, id);
      assert.equal(r.progress.items[id], 1);
      assert.equal(buy(r.progress, { kind: 'unlock', id }).reason, 'owned', 'bought once');
      assert.equal(priceOf(r.progress, { kind: 'level', id }), PRICES.level[0]);
      assert.equal(buy(chooseSide(r.progress, other), { kind: 'level', id }).reason, 'side');
    }
  }
});

test('the loadout keeps one ability per side; a save from before abilities has none', () => {
  assert.deepEqual(DEFAULT_LOADOUT.abilities, { compact: null, hegemony: null, bloom: null, none: null });
  assert.deepEqual(mergeLoadout({}).abilities, { compact: null, hegemony: null, bloom: null, none: null });
  const l = mergeLoadout({
    abilities: { compact: { id: 'phaseblink', level: 9 }, hegemony: { id: 'arcburst', level: 1 }, bloom: { id: 'armoursurge', level: 1 }, rogue: { id: 'arcburst', level: 1 } },
  });
  assert.deepEqual(l.abilities, { compact: { id: 'phaseblink', level: 5 }, hegemony: null, bloom: null, none: null }, "each side's own only");
  assert.deepEqual(mergeLoadout({ abilities: 'x' }).abilities, { compact: null, hegemony: null, bloom: null, none: null });
  assert.deepEqual(mergeLoadout({ abilities: { compact: { id: 'cloak', level: 1 } } }).abilities.compact, null, 'a module is not an ability');
});

test('only the flown side\'s ability is armed, if owned; switching away and back finds it where you left it', () => {
  const saved = { ...DEFAULT_LOADOUT, abilities: { compact: { id: 'phaseblink', level: 1 }, hegemony: { id: 'armoursurge', level: 1 }, bloom: null, none: null } };
  const p = pilot('compact', 5, ['phaseblink', 'armoursurge']);
  p.items.phaseblink = 3;
  assert.deepEqual(armedLoadout(p, saved).abilities, { compact: { id: 'phaseblink', level: 3 }, hegemony: null, bloom: null, none: null });
  const heg = chooseSide(p, 'hegemony');
  assert.deepEqual(armedLoadout(heg, saved).abilities, { compact: null, hegemony: { id: 'armoursurge', level: 1 }, bloom: null, none: null });
  assert.deepEqual(armedLoadout({ ...p, side: null }, saved).abilities, { compact: null, hegemony: null, bloom: null, none: null }, 'unaligned: none');
  assert.deepEqual(armedLoadout(chooseSide(heg, 'compact'), saved).abilities.compact, { id: 'phaseblink', level: 3 });
  const unowned = pilot('compact', 5);
  assert.equal(armedLoadout(unowned, saved).abilities.compact, null, 'not owned: nothing');
});

test('the picker lists the flown side\'s owned abilities only', () => {
  const p = pilot('compact', 5, ABILITY_IDS);
  assert.deepEqual(ownedIds(p, 'ability'), abilitiesOf('compact'));
  assert.deepEqual(ownedIds(chooseSide(p, 'hegemony'), 'ability'), abilitiesOf('hegemony'));
  assert.deepEqual(ownedIds(chooseSide(p, 'bloom'), 'ability'), abilitiesOf('bloom'));
  assert.deepEqual(ownedIds({ ...p, side: null }, 'ability'), []);
});

test('a press that canStart refuses starts nothing and spends nothing', () => {
  const m = createModule('repair', 1, 0);
  stepModule(m, false, 1 / 60);
  assert.equal(stepModule(m, true, 1 / 60, false), 'refused');
  assert.deepEqual([m.active, m.cooldown], [0, 0]);
  assert.equal(stepModule(m, true, 1 / 60), null, 'still held: no new press');
  stepModule(m, false, 1 / 60);
  assert.equal(stepModule(m, true, 1 / 60), 'start');
});

test('an older save merges cleanly: no abilities owned, none fitted; owned ones and their levels survive a merge', () => {
  const old = mergeProgress({ items: { pulse: 2 }, side: 'compact' }, 1);
  for (const id of ABILITY_IDS) assert.equal(old.items[id], undefined, id);
  const kept = mergeProgress({ items: { arcburst: 3, mortarstrike: 'x', beamsurge: 12 } }, 1);
  assert.equal(kept.items.arcburst, 3);
  assert.equal(kept.items.mortarstrike, undefined);
  assert.equal(kept.items.beamsurge, 5);
  const loadouts = mergeLoadouts({ wayfarer: { primary: { id: 'pulse', level: 1 } } }, null, old);
  assert.deepEqual(loadouts.wayfarer.abilities, { compact: null, hegemony: null, bloom: null, none: null });
});
