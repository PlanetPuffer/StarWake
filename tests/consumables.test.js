// Consumables, part 1: the catalogue, the saved stock, buying them, the loadout's kinds and the carry at launch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONSUMABLE_IDS, ITEMS, LEVELLED_IDS, statsFor } from '../src/sim/arsenal.js';
import {
  BASE_SHIP, PRICES, SHIP_IDS, armedLoadout, buy, launchCarry, mergeProgress, ownedIds, priceOf, resetProgress, shipStats, startingProgress,
} from '../src/sim/progress.js';
import { advanceRun, createRun, endRun, foldLeg, routeCards, sectorOptions } from '../src/sim/run.js';
import { MAX_CONSUMABLE_KINDS, mergeLoadout } from '../src/sim/loadout.js';

const rich = (more = {}) => ({ ...startingProgress(7), credits: 5000, ...more });

test('six consumables, a kind of their own with no levels', () => {
  assert.deepEqual(CONSUMABLE_IDS, ['repairkit', 'shieldcell', 'overcharge', 'beacon', 'decoy', 'scanner']);
  for (const id of CONSUMABLE_IDS) {
    assert.equal(ITEMS[id].kind, 'consumable', id);
    assert.equal(ITEMS[id].l1, undefined, `${id} has levels`);
  }
  assert.deepEqual(LEVELLED_IDS, Object.keys(ITEMS).filter((id) => !CONSUMABLE_IDS.includes(id) && !ITEMS[id].ship)); // (a ship's own ability has none either)
  assert.deepEqual(statsFor('repairkit', 3), { heal: 0.4 });
  assert.deepEqual(statsFor('overcharge', 1), { damageMul: 2, duration: 8 });
  assert.deepEqual(statsFor('scanner', 5), { duration: 10 });
  assert.deepEqual(statsFor('beacon', 1), { duration: 40 });
  assert.deepEqual(statsFor('decoy', 4), { duration: 6, reach: 800, pull: 250 });
  assert.deepEqual(statsFor('shieldcell', 1), {});
});

test("the consumables' prices", () => {
  assert.deepEqual(PRICES.consumable, { repairkit: 150, shieldcell: 100, overcharge: 150, beacon: 250, decoy: 120, scanner: 120 });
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
  assert.equal(MAX_CONSUMABLE_KINDS, 4);
  assert.deepEqual(mergeLoadout(null).consumables, [null, null, null, null]);
  assert.deepEqual(mergeLoadout({}).consumables, [null, null, null, null], 'an old loadout carries none');
  assert.deepEqual(mergeLoadout({ consumables: ['scanner', 'pulse', 'scanner', 'repairkit'] }).consumables, ['scanner', null, null, 'repairkit']);
  assert.deepEqual(mergeLoadout({ consumables: [null, 'overcharge', 'shieldcell'] }).consumables, [null, 'overcharge', 'shieldcell', null], 'a three-slot loadout fits');
  assert.deepEqual(mergeLoadout({ consumables: 'repairkit' }).consumables, [null, null, null, null]);
  const l = mergeLoadout({ consumables: ['repairkit', null, 'scanner', 'decoy'] });
  assert.deepEqual(armedLoadout(startingProgress(1), l).consumables, ['repairkit', null, 'scanner', 'decoy'], 'arming keeps the kinds whatever you hold');
});

test('every ship carries 3 kinds of 3 but the Tender, whose Quartermaster carries 4 of 4', () => {
  for (const ship of SHIP_IDS) {
    assert.deepEqual(shipStats(startingProgress(1), ship).carry, ship === 'tendership' ? { kinds: 4, each: 4 } : { kinds: 3, each: 3 }, ship);
  }
});

test('the carry at launch: up to 3 of each chosen kind you hold, in kind-slot order, a kind you hold none of at 0', () => {
  const p = rich({ stock: { repairkit: 5, scanner: 2, overcharge: 0 } });
  const l = (consumables) => mergeLoadout({ consumables });
  assert.deepEqual(launchCarry(p, l(['scanner', 'repairkit', null])), [{ id: 'scanner', count: 2 }, { id: 'repairkit', count: 3 }]);
  assert.deepEqual(launchCarry(p, l(['overcharge', 'shieldcell', 'repairkit'])), [{ id: 'overcharge', count: 0 }, { id: 'shieldcell', count: 0 }, { id: 'repairkit', count: 3 }], 'kinds held at 0 are carried at 0');
  assert.deepEqual(launchCarry(p, l([null, null, null])), []);
  assert.deepEqual(launchCarry(startingProgress(1), l(['repairkit', null, 'shieldcell'])), [{ id: 'repairkit', count: 0 }, { id: 'shieldcell', count: 0 }], 'nothing held: every chosen kind at 0');
});

// The run: what it took, carried across warps and legs, banked back into the stock.

/** A stand-in for a sector's sim as the run reads it, carrying `consumables` with `pick` selected. */
const flying = ({ consumables = [], pick = 0, overcharge = 0, scan = 0, alive = true } = {}) => ({
  score: 0, kills: 0, cleared: false, chips: 0, bounty: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' }, ship: BASE_SHIP,
  combo: 1, comboTimer: 0, flawless: true, loadout: mergeLoadout(null), scan, wing: [], beacon: null,
  player: {
    alive, dmg: { hull: 50, hullMax: 100, shield: 0 }, flight: { boost: 1 }, secondaries: [], modules: [], selected: 0, novaArmed: false,
    consumables, pick, overcharge,
  },
});

test('a run records what it took at launch and starts on the first kind; none taken, none carried', () => {
  const carry = [{ id: 'scanner', count: 2 }, { id: 'repairkit', count: 3 }];
  const run = createRun(4, carry);
  assert.deepEqual(run.consumables, carry);
  assert.notEqual(run.consumables[0], carry[0], 'the run keeps its own copy');
  assert.equal(run.pick, 0);
  assert.deepEqual(run.took, { scanner: 2, repairkit: 3 });
  assert.deepEqual(createRun(4).consumables, []);
  assert.deepEqual(createRun(4).took, {});
  assert.deepEqual(sectorOptions(run).sector.consumables, carry);
  assert.equal(sectorOptions(run).sector.pick, 0);
});

test('the carry and the selection cross a warp; what runs ends there', () => {
  const run = createRun(4, [{ id: 'scanner', count: 2 }]);
  const sim = flying({ consumables: [{ id: 'repairkit', count: 1 }, { id: 'overcharge', count: 3 }], pick: 1, overcharge: 5, scan: 4 });
  const next = advanceRun(run, sim, routeCards(run)[0]);
  assert.deepEqual(next.consumables, [{ id: 'repairkit', count: 1 }, { id: 'overcharge', count: 3 }]);
  assert.notEqual(next.consumables[0], sim.player.consumables[0], 'the run keeps its own copy');
  assert.equal(next.pick, 1);
  assert.equal(next.carry, null, 'a warp ends the overcharge and the scan');
  assert.deepEqual(next.took, run.took, 'what the run took stays as it was at launch');
  assert.deepEqual(sectorOptions(next).sector.consumables, next.consumables);
  assert.equal(sectorOptions(next).sector.pick, 1);
});

test('the carry, the selection and what runs cross a leg of a planet sector', () => {
  const run = { ...createRun(4, [{ id: 'scanner', count: 2 }]), sector: 3, planet: true };
  const sim = flying({ consumables: [{ id: 'scanner', count: 1 }], pick: 0, overcharge: 5.5, scan: 2.25 });
  const next = foldLeg(run, sim, 'surface');
  assert.deepEqual(next.consumables, [{ id: 'scanner', count: 1 }]);
  assert.equal(next.pick, 0);
  assert.equal(next.carry.overcharge, 5.5);
  assert.equal(next.carry.scan, 2.25);
});

test('banking returns what is left to the stock, dying included, and keeps what was used spent', () => {
  const progress = { ...startingProgress(1), stock: { repairkit: 5, scanner: 2, shieldcell: 4 } };
  const run = createRun(9, launchCarry(progress, mergeLoadout({ consumables: ['repairkit', 'scanner', null] })));
  assert.deepEqual(run.took, { repairkit: 3, scanner: 2 });
  assert.deepEqual(progress.stock, { repairkit: 5, scanner: 2, shieldcell: 4 }, 'launching touches no stock');
  for (const alive of [true, false]) {
    const r = endRun(run, flying({ alive, consumables: [{ id: 'repairkit', count: 1 }] }), progress);
    assert.deepEqual(r.progress.stock, { repairkit: 3, shieldcell: 4 }, `alive ${alive}: 2 kits and both scans used`);
  }
  const untouched = endRun(run, flying({ consumables: [{ id: 'repairkit', count: 3 }, { id: 'scanner', count: 2 }] }), progress);
  assert.deepEqual(untouched.progress.stock, progress.stock, 'none used, the stock is as it was');
  const gained = endRun(run, flying({ consumables: [{ id: 'repairkit', count: 3 }, { id: 'scanner', count: 2 }, { id: 'overcharge', count: 1 }] }), progress);
  assert.deepEqual(gained.progress.stock, { ...progress.stock, overcharge: 1 }, 'a kind the run picked up is banked');
});
