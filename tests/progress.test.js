import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  startingProgress, mergeProgress, priceOf, buy, chooseShip, ownedIds, armedLoadout, shipStats,
  STARTING_ITEMS, SHIP_IDS, SHIPS, BASE_SHIP,
} from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';

const rich = (credits, more = {}) => ({ ...startingProgress(7), credits, ...more });
const near = (a, b) => Math.abs(a - b) < 1e-9;

test('starting progress owns the default loadout and the Wayfarer', () => {
  assert.deepEqual(startingProgress(7), {
    credits: 0, best: 0, shipSeed: 7, ships: ['wayfarer'], ship: 'wayfarer',
    tracks: { hull: 1, engines: 1, boost: 1 }, items: STARTING_ITEMS, secondarySlots: 1, moduleSlots: 1, stock: {}, defeated: {}, elites: {},
  });
  assert.deepEqual(STARTING_ITEMS, { pulse: 1, seeker: 1, standard: 1, cloak: 1 });
  assert.deepEqual(armedLoadout(startingProgress(7), mergeLoadout(null)), mergeLoadout(null));
});

test('a garbage save repairs to the starting progress', () => {
  for (const saved of [null, [], 'x', 5]) assert.deepEqual(mergeProgress(saved, 9), startingProgress(9), String(saved));
  const p = mergeProgress({
    credits: -5, best: 'a', items: { pulse: 9, bogus: 2, rail: 'x' }, tracks: { hull: 0 }, ships: ['gunship', 'nope'],
    ship: 'nope', secondarySlots: 7, shipSeed: -1,
  }, 11);
  assert.equal(p.credits, 0);
  assert.equal(p.best, 0);
  assert.equal(p.items.pulse, 5, 'levels clamp to 5');
  assert.equal('bogus' in p.items, false);
  assert.equal('rail' in p.items, false, 'an item without a numeric level is not owned');
  assert.equal(p.items.seeker, 1, 'the starting items are always owned');
  assert.deepEqual(p.tracks, { hull: 1, engines: 1, boost: 1 });
  assert.deepEqual(p.ships, ['wayfarer', 'gunship']);
  assert.equal(p.ship, 'wayfarer');
  assert.equal(p.secondarySlots, 1);
  assert.equal(p.moduleSlots, 1);
  assert.equal(p.shipSeed, 11);
});

test('a valid save keeps every field', () => {
  const p = {
    credits: 4321, best: 98765, shipSeed: 2 ** 32 - 1, ships: ['wayfarer', 'interceptor', 'gunship'], ship: 'interceptor',
    tracks: { hull: 3, engines: 5, boost: 2 },
    items: { pulse: 2, rail: 4, seeker: 1, lance: 3, emp: 5, standard: 1, nova: 2, cloak: 4, drone: 1 },
    secondarySlots: 3, moduleSlots: 2, stock: { repairkit: 2, scanner: 7 }, defeated: { dart: 14, carrier: 2, silo: 1 }, elites: { dart: 3 },
  };
  assert.deepEqual(mergeProgress(structuredClone(p), 3), p);
});

test('prices follow the tables', () => {
  const p = startingProgress(1);
  assert.equal(priceOf(p, { kind: 'track', id: 'hull' }), 150);
  assert.equal(priceOf({ ...p, tracks: { ...p.tracks, hull: 4 } }, { kind: 'track', id: 'hull' }), 900);
  assert.equal(priceOf({ ...p, tracks: { ...p.tracks, hull: 5 } }, { kind: 'track', id: 'hull' }), null);
  assert.equal(priceOf(p, { kind: 'level', id: 'seeker' }), 120);
  assert.equal(priceOf({ ...p, items: { ...p.items, seeker: 4 } }, { kind: 'level', id: 'seeker' }), 750);
  assert.equal(priceOf(p, { kind: 'level', id: 'rail' }), null, 'locked');
  assert.equal(priceOf(p, { kind: 'unlock', id: 'rail' }), 700);
  assert.equal(priceOf(p, { kind: 'unlock', id: 'pulse' }), null, 'owned');
  const unlocks = {
    scatter: 500, rail: 700, swarm: 400, flak: 400, mines: 400, emp: 500, lance: 600, rapid: 400, bulwark: 500,
    nova: 700, repair: 400, overdrive: 500, drone: 600, flares: 450, penetrator: 550,
  };
  for (const [id, price] of Object.entries(unlocks)) assert.equal(priceOf(p, { kind: 'unlock', id }), price, id);
  assert.equal(priceOf(p, { kind: 'slot', group: 'secondary' }), 600);
  assert.equal(priceOf({ ...p, secondarySlots: 2 }, { kind: 'slot', group: 'secondary' }), 1400);
  assert.equal(priceOf({ ...p, secondarySlots: 3 }, { kind: 'slot', group: 'secondary' }), null);
  assert.equal(priceOf(p, { kind: 'slot', group: 'module' }), 1000);
  assert.equal(priceOf({ ...p, moduleSlots: 2 }, { kind: 'slot', group: 'module' }), null);
  assert.equal(priceOf(p, { kind: 'ship', id: 'gunship' }), 1200);
  assert.equal(priceOf(p, { kind: 'ship', id: 'interceptor' }), 1200);
  assert.equal(priceOf(p, { kind: 'ship', id: 'wayfarer' }), null);
});

test('buy deducts credits and raises what you bought', () => {
  let r = buy(rich(1000), { kind: 'track', id: 'engines' });
  assert.equal(r.ok, true);
  assert.equal(r.progress.credits, 850);
  assert.equal(r.progress.tracks.engines, 2);
  r = buy(rich(1000), { kind: 'unlock', id: 'lance' });
  assert.equal(r.progress.items.lance, 1);
  assert.equal(r.progress.credits, 400);
  r = buy(rich(1000), { kind: 'level', id: 'seeker' });
  assert.equal(r.progress.items.seeker, 2);
  r = buy(rich(1000), { kind: 'slot', group: 'secondary' });
  assert.equal(r.progress.secondarySlots, 2);
  r = buy(rich(1000), { kind: 'slot', group: 'module' });
  assert.equal(r.progress.moduleSlots, 2);
  r = buy(rich(1200), { kind: 'ship', id: 'interceptor' });
  assert.deepEqual(r.progress.ships, ['wayfarer', 'interceptor']);
  assert.equal(r.progress.ship, 'wayfarer', 'buying a ship does not fly it');
  assert.equal(r.progress.credits, 0, 'a buy at exactly the price succeeds');
});

test('buy refuses what you cannot afford, already own, have maxed or have not unlocked', () => {
  assert.deepEqual(buy(rich(100), { kind: 'track', id: 'hull' }), { ok: false, reason: 'credits' });
  assert.deepEqual(buy(rich(5000), { kind: 'unlock', id: 'pulse' }), { ok: false, reason: 'owned' });
  assert.deepEqual(buy(rich(5000), { kind: 'ship', id: 'wayfarer' }), { ok: false, reason: 'owned' });
  assert.deepEqual(buy(rich(5000, { tracks: { hull: 5, engines: 1, boost: 1 } }), { kind: 'track', id: 'hull' }), { ok: false, reason: 'max' });
  assert.deepEqual(buy(rich(5000, { secondarySlots: 3 }), { kind: 'slot', group: 'secondary' }), { ok: false, reason: 'max' });
  assert.deepEqual(buy(rich(5000), { kind: 'level', id: 'lance' }), { ok: false, reason: 'locked' });
  assert.deepEqual(buy(rich(5000), { kind: 'x' }), { ok: false, reason: 'unknown' });
  assert.deepEqual(buy(rich(5000), { kind: 'unlock', id: 'bogus' }), { ok: false, reason: 'unknown' });
  assert.deepEqual(buy(rich(5000), { kind: 'slot', group: 'bogus' }), { ok: false, reason: 'unknown' });
});

test('buy never changes the progress passed in', () => {
  const p = rich(5000);
  const before = structuredClone(p);
  for (const purchase of [
    { kind: 'track', id: 'boost' }, { kind: 'unlock', id: 'rail' }, { kind: 'level', id: 'pulse' },
    { kind: 'slot', group: 'module' }, { kind: 'ship', id: 'gunship' },
  ]) assert.equal(buy(p, purchase).ok, true);
  assert.deepEqual(p, before);
});

test('armedLoadout never arms more than you own', () => {
  const sandbox = {
    primary: { id: 'rail', level: 5 }, secondarySlots: 3,
    secondaries: [{ id: 'lance', level: 5 }, { id: 'seeker', level: 5 }, { id: 'emp', level: 4 }],
    shield: { id: 'nova', level: 5 }, moduleSlots: 2, modules: [{ id: 'drone', level: 5 }, { id: 'cloak', level: 5 }],
  };
  const armed = armedLoadout(startingProgress(1), sandbox);
  assert.deepEqual(armed, {
    primary: { id: 'pulse', level: 1 }, secondarySlots: 1, secondaries: [{ id: 'seeker', level: 1 }, null, null],
    shield: { id: 'standard', level: 1 }, moduleSlots: 1, modules: [{ id: 'cloak', level: 1 }, null], consumables: [null, null, null],
  }, 'an unowned item in the first slot falls back to the starting one: the seeker, and the cloak');
  const emptyFirst = armedLoadout(startingProgress(1), { ...sandbox, modules: [null, { id: 'cloak', level: 2 }] });
  assert.deepEqual(emptyFirst.modules, [null, { id: 'cloak', level: 1 }], 'a module slot left empty stays empty');
  // Owned items arm at the owned level, whatever the loadout says.
  const p = { ...startingProgress(1), items: { ...STARTING_ITEMS, rail: 3, lance: 2 }, secondarySlots: 2 };
  const a = armedLoadout(p, sandbox);
  assert.deepEqual(a.primary, { id: 'rail', level: 3 });
  assert.equal(a.secondarySlots, 2);
  assert.deepEqual(a.secondaries, [{ id: 'lance', level: 2 }, { id: 'seeker', level: 1 }, null]);
  assert.deepEqual(armedLoadout(p, null), { ...mergeLoadout(null), secondarySlots: 2 }, 'a missing loadout arms the default');
});

test('shipStats combine the ship and the tracks', () => {
  assert.deepEqual(shipStats(startingProgress(5)), { ...BASE_SHIP, seed: 5 });
  const p = { ...startingProgress(5), ships: ['wayfarer', 'gunship'], ship: 'gunship', tracks: { hull: 5, engines: 3, boost: 2 } };
  const s = shipStats(p);
  assert.equal(s.id, 'gunship');
  assert.equal(s.seed, 5);
  assert.ok(near(s.speed, 0.88 * 1.10), `speed ${s.speed}`);
  assert.ok(near(s.turn, 0.85 * 1.10), `turn ${s.turn}`);
  assert.ok(near(s.hull, 1.5 * 1.6), `hull ${s.hull}`);
  assert.ok(near(s.boost, 1.12), `boost ${s.boost}`);
  assert.ok(near(s.shield, 1.2), `shield ${s.shield}`);
  const i = shipStats({ ...p, ship: 'interceptor', ships: ['wayfarer', 'interceptor'], tracks: { hull: 1, engines: 1, boost: 1 } });
  assert.deepEqual([i.speed, i.turn, i.boost, i.hull, i.shield], [1.15, 1.15, 1.2, 0.75, 1]);
  assert.deepEqual(SHIP_IDS, ['wayfarer', 'interceptor', 'gunship']);
  for (const id of SHIP_IDS) assert.ok(SHIPS[id].name && SHIPS[id].blurb, id);
});

test('chooseShip flies an owned ship and ignores one you do not own', () => {
  const p = startingProgress(1);
  assert.equal(chooseShip(p, 'gunship'), p);
  const owned = { ...p, ships: ['wayfarer', 'gunship'] };
  assert.equal(chooseShip(owned, 'gunship').ship, 'gunship');
  assert.equal(owned.ship, 'wayfarer', 'the progress passed in is unchanged');
});

test('ownedIds lists owned items of a kind in catalogue order', () => {
  const p = { ...startingProgress(1), items: { ...STARTING_ITEMS, emp: 2, swarm: 1, rail: 1 } };
  assert.deepEqual(ownedIds(p, 'primary'), ['pulse', 'rail']);
  assert.deepEqual(ownedIds(p, 'secondary'), ['seeker', 'swarm', 'emp']);
  assert.deepEqual(ownedIds(p, 'shield'), ['standard']);
  assert.deepEqual(ownedIds(p, 'module'), ['cloak']);
});

test('names off the object prototype are not things you can buy', () => {
  for (const purchase of [
    { kind: 'unlock', id: 'toString' }, { kind: 'level', id: 'constructor' }, { kind: 'slot', group: 'toString' },
    { kind: 'track', id: '__proto__' }, { kind: 'ship', id: 'hasOwnProperty' },
  ]) assert.deepEqual(buy(rich(5000), purchase), { ok: false, reason: 'unknown' }, JSON.stringify(purchase));
});

test('an older save without the new items loads, and both are offered for unlock', () => {
  const old = mergeProgress({ ...startingProgress(1), items: { pulse: 1, seeker: 1, standard: 1, cloak: 1 } }, 1);
  assert.equal(old.items.flares, undefined);
  assert.equal(old.items.penetrator, undefined);
  assert.equal(priceOf(old, { kind: 'unlock', id: 'flares' }), 450);
  assert.equal(priceOf(old, { kind: 'unlock', id: 'penetrator' }), 550);
});
