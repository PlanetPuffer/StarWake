// Consumables, part 1: the catalogue, the saved stock, buying them, the loadout's kinds and the carry at launch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONSUMABLE_IDS, ITEMS, LEVELLED_IDS, statsFor } from '../src/sim/arsenal.js';
import {
  PRICES, armedLoadout, buy, launchCarry, mergeProgress, ownedIds, priceOf, resetProgress, shipStats, startingProgress,
} from '../src/sim/progress.js';
import { MAX_CONSUMABLE_KINDS, mergeLoadout } from '../src/sim/loadout.js';

const rich = (more = {}) => ({ ...startingProgress(7), credits: 5000, ...more });

test('four consumables to start, a kind of their own with no levels', () => {
  assert.deepEqual(CONSUMABLE_IDS, ['repairkit', 'shieldcell', 'overcharge', 'scanner']);
  for (const id of CONSUMABLE_IDS) {
    assert.equal(ITEMS[id].kind, 'consumable', id);
    assert.equal(ITEMS[id].l1, undefined, `${id} has levels`);
  }
  assert.deepEqual(LEVELLED_IDS, Object.keys(ITEMS).filter((id) => !CONSUMABLE_IDS.includes(id)));
  assert.deepEqual(statsFor('repairkit', 3), { heal: 0.4 });
  assert.deepEqual(statsFor('overcharge', 1), { damageMul: 2, duration: 8 });
  assert.deepEqual(statsFor('scanner', 5), { duration: 10 });
  assert.deepEqual(statsFor('shieldcell', 1), {});
});

test("the consumables' prices", () => {
  assert.deepEqual(PRICES.consumable, { repairkit: 150, shieldcell: 100, overcharge: 150, scanner: 120 });
  for (const id of CONSUMABLE_IDS) assert.equal(priceOf(startingProgress(1), { kind: 'consumable', id }), PRICES.consumable[id]);
});

test('a new progress holds no stock, and a reset clears it', () => {
  assert.deepEqual(startingProgress(1).stock, {});
  assert.deepEqual(resetProgress(rich({ stock: { repairkit: 4 } }), 2).stock, {});
});

test('mergeProgress repairs the stock: whole counts above 0 of known consumables, an old save none', () => {
  assert.deepEqual(mergeProgress({}, 1).stock, {}, 'an old save holds none');
  for (const junk of [null, 'x', 5, [], [1, 2]]) assert.deepEqual(mergeProgress({ stock: junk }, 1).stock, {}, String(junk));
  const p = mergeProgress({
    stock: { repairkit: 3, shieldcell: 2.7, overcharge: -1, scanner: 'two', pulse: 4, bogus: 2, toString: 9 },
  }, 1);
  assert.deepEqual(p.stock, { repairkit: 3, shieldcell: 2 });
  assert.deepEqual(mergeProgress({ stock: { scanner: 0 } }, 1).stock, {}, 'a count of 0 is not kept');
  assert.deepEqual(mergeProgress({ stock: { scanner: 1e6 } }, 1).stock, { scanner: 1e6 }, 'the stock has no cap');
  assert.deepEqual(mergeProgress(p, 1), p, 'merging twice changes nothing');
});

test('a consumable is never an owned item: not in items, not owned, not levelled or unlocked', () => {
  const p = mergeProgress({ items: { pulse: 1, repairkit: 3, scanner: 1 } }, 1);
  assert.equal('repairkit' in p.items, false);
  assert.equal('scanner' in p.items, false);
  assert.deepEqual(ownedIds(rich({ stock: { repairkit: 2 } }), 'consumable'), []);
  for (const id of CONSUMABLE_IDS) {
    assert.equal(priceOf(rich(), { kind: 'level', id }), null, `level ${id}`);
    assert.equal(priceOf(rich(), { kind: 'unlock', id }), null, `unlock ${id}`);
    assert.deepEqual(buy(rich(), { kind: 'level', id }), { ok: false, reason: 'unknown' });
    assert.deepEqual(buy(rich(), { kind: 'unlock', id }), { ok: false, reason: 'unknown' });
  }
});

test('buying a consumable adds one to the stock and pays its price; nothing else is a consumable', () => {
  const r = buy(rich(), { kind: 'consumable', id: 'repairkit' });
  assert.equal(r.ok, true);
  assert.equal(r.progress.credits, 5000 - 150);
  assert.deepEqual(r.progress.stock, { repairkit: 1 });
  const again = buy(r.progress, { kind: 'consumable', id: 'repairkit' });
  assert.deepEqual(again.progress.stock, { repairkit: 2 });
  assert.deepEqual(r.progress.stock, { repairkit: 1 }, 'the progress passed in is unchanged');
  assert.deepEqual(buy({ ...startingProgress(1), credits: 99 }, { kind: 'consumable', id: 'shieldcell' }), { ok: false, reason: 'credits' });
  for (const id of ['pulse', 'cloak', 'bogus', 'toString']) assert.deepEqual(buy(rich(), { kind: 'consumable', id }), { ok: false, reason: 'unknown' }, id);
});

test("the loadout keeps a kind or none in each kind slot, each kind once; an old loadout carries none", () => {
  assert.equal(MAX_CONSUMABLE_KINDS, 3);
  assert.deepEqual(mergeLoadout(null).consumables, [null, null, null]);
  assert.deepEqual(mergeLoadout({}).consumables, [null, null, null], 'an old loadout carries none');
  assert.deepEqual(mergeLoadout({ consumables: ['scanner', 'pulse', 'scanner', 'repairkit'] }).consumables, ['scanner', null, null]);
  assert.deepEqual(mergeLoadout({ consumables: [null, 'overcharge', 'shieldcell'] }).consumables, [null, 'overcharge', 'shieldcell']);
  assert.deepEqual(mergeLoadout({ consumables: 'repairkit' }).consumables, [null, null, null]);
  const l = mergeLoadout({ consumables: ['repairkit', null, 'scanner'] });
  assert.deepEqual(armedLoadout(startingProgress(1), l).consumables, ['repairkit', null, 'scanner'], 'arming keeps the kinds whatever you hold');
});

test('every ship carries 3 kinds of 3', () => {
  for (const ship of ['wayfarer', 'interceptor', 'gunship']) {
    assert.deepEqual(shipStats({ ...startingProgress(1), ships: ['wayfarer', 'interceptor', 'gunship'], ship }).carry, { kinds: 3, each: 3 }, ship);
  }
});

test('the carry at launch: up to 3 of each chosen kind you hold, in kind-slot order, none of a kind you hold none of', () => {
  const p = rich({ stock: { repairkit: 5, scanner: 2, overcharge: 0 } });
  const l = (consumables) => mergeLoadout({ consumables });
  assert.deepEqual(launchCarry(p, l(['scanner', 'repairkit', null])), [{ id: 'scanner', count: 2 }, { id: 'repairkit', count: 3 }]);
  assert.deepEqual(launchCarry(p, l(['overcharge', 'shieldcell', 'repairkit'])), [{ id: 'repairkit', count: 3 }], 'kinds held at 0 are not carried');
  assert.deepEqual(launchCarry(p, l([null, null, null])), []);
  assert.deepEqual(launchCarry(startingProgress(1), l(['repairkit', 'scanner', 'shieldcell'])), [], 'nothing held, nothing carried');
});
