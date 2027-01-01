import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newBase } from '../src/sim/base.js';
import {
  startingProgress, mergeProgress, mergeLoadouts, resetProgress, priceOf, buy, chooseShip, ownedIds, armedLoadout, shipStats,
  STARTING_ITEMS, SHIP_IDS, SHIPS, BASE_SHIP, trackIds,
} from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { mergeSummary } from '../src/sim/run.js';
import { newWar } from '../src/sim/campaign.js';

const rich = (credits, more = {}) => ({ ...startingProgress(7), credits, ...more });
const near = (a, b) => Math.abs(a - b) < 1e-9;
/** A ship's record in the fleet. */
const SHIP = (id, hull = 1, engines = 1, boost = 1, secondarySlots = 1, moduleSlots = 1) => ({
  tracks: { ...Object.fromEntries(trackIds(id).map((t) => [t, 1])), hull, engines, boost }, secondarySlots, moduleSlots,
});
/** Progress owning `fleet` (and a stock Wayfarer unless it says otherwise). */
const owning = (fleet, more = {}) => ({ ...startingProgress(7), ...more, fleet: { wayfarer: SHIP('wayfarer'), ...fleet } });

test('starting progress owns the Wayfarer with stock tracks and one slot of each', () => {
  assert.deepEqual(startingProgress(7), {
    credits: 0, best: 0, shipSeed: 7, ship: 'wayfarer', fleet: { wayfarer: SHIP('wayfarer') }, mastery: {}, side: null, standing: {},
    war: newWar(7), items: STARTING_ITEMS, stock: {}, defeated: {}, elites: {}, sideDefeats: {}, battlesWon: {}, heard: '', voyage: { heard: 0, done: 0 }, capitals: {}, warsWon: {}, sheath: { escapes: 0, plated: null }, base: newBase(),
  });
  assert.deepEqual(STARTING_ITEMS, { pulse: 1, seeker: 1, standard: 1, cloak: 1 });
  assert.deepEqual(armedLoadout(startingProgress(7), mergeLoadout(null)), mergeLoadout(null));
  assert.notEqual(startingProgress(1).fleet.wayfarer, startingProgress(1).fleet.wayfarer, 'each start has its own record');
});

// Saves from the builds before the fleet: one set of tracks and slots, shared by every ship in `ships`.
const OLD_ONE = {
  credits: 300, best: 900, shipSeed: 4, ships: ['wayfarer'], ship: 'wayfarer', tracks: { hull: 3, engines: 2, boost: 4 },
  items: { ...STARTING_ITEMS }, secondarySlots: 2, moduleSlots: 2,
};
const OLD_ALL = {
  credits: 12, best: 5000, shipSeed: 9, ships: ['wayfarer', 'interceptor', 'gunship'], ship: 'gunship',
  tracks: { hull: 5, engines: 5, boost: 5 }, items: { ...STARTING_ITEMS, rail: 5, lance: 5 }, secondarySlots: 3, moduleSlots: 2,
  stock: { repairkit: 2 }, defeated: { dart: 40, carrier: 3 }, elites: { dart: 2 },
};
const OLD_GARBAGE = { ships: ['gunship', 'nope'], tracks: { hull: 0, engines: 'x' }, secondarySlots: 7, moduleSlots: 0 };
const OLD = [OLD_ONE, OLD_ALL, OLD_GARBAGE];

test('an old save gives every owned ship its tracks and slots', () => {
  const one = mergeProgress(structuredClone(OLD_ONE), 1);
  assert.deepEqual(one.fleet, { wayfarer: SHIP('wayfarer', 3, 2, 4, 2, 2) });
  const all = mergeProgress(structuredClone(OLD_ALL), 1);
  assert.deepEqual(all.fleet, { wayfarer: SHIP('wayfarer', 5, 5, 5, 3, 2), interceptor: SHIP('interceptor', 5, 5, 5, 3, 2), gunship: SHIP('gunship', 5, 5, 5, 3, 2) }, 'a save owning all three gains, never loses');
  assert.notEqual(all.fleet.wayfarer.tracks, all.fleet.gunship.tracks, 'each ship has its own record');
  assert.equal(all.ship, 'gunship');
  assert.deepEqual(
    [all.credits, all.best, all.shipSeed, all.items, all.stock, all.defeated, all.elites, all.mastery],
    [12, 5000, 9, OLD_ALL.items, OLD_ALL.stock, OLD_ALL.defeated, OLD_ALL.elites, {}],
    'everything else is kept, and an old save starts with no mastery',
  );
  for (const key of ['tracks', 'ships', 'secondarySlots', 'moduleSlots']) assert.equal(key in all, false, `no old ${key}`);
  assert.deepEqual(mergeProgress(OLD_GARBAGE, 1).fleet, { wayfarer: SHIP('wayfarer'), gunship: SHIP('gunship') }, 'the old fields cleaned as before');
});

test('a garbage save repairs to the starting progress', () => {
  for (const saved of [null, [], 'x', 5]) assert.deepEqual(mergeProgress(saved, 9), startingProgress(9), String(saved));
  const p = mergeProgress({
    credits: -5, best: 'a', items: { pulse: 9, bogus: 2, rail: 'x' }, tracks: { hull: 0 }, ships: ['gunship', 'nope'],
    ship: 'nope', secondarySlots: 7, shipSeed: -1, mastery: 'x',
  }, 11);
  assert.equal(p.credits, 0);
  assert.equal(p.best, 0);
  assert.equal(p.items.pulse, 5, 'levels clamp to 5');
  assert.equal('bogus' in p.items, false);
  assert.equal('rail' in p.items, false, 'an item without a numeric level is not owned');
  assert.equal(p.items.seeker, 1, 'the starting items are always owned');
  assert.deepEqual(p.fleet, { wayfarer: SHIP('wayfarer'), gunship: SHIP('gunship') });
  assert.equal(p.ship, 'wayfarer');
  assert.equal(p.shipSeed, 11);
  assert.deepEqual(p.mastery, {});
});

test('a garbage ship record is repaired or dropped, and the Wayfarer is always there', () => {
  const p = mergeProgress({
    ship: 'gunship',
    fleet: { gunship: 5, nope: SHIP('wayfarer'), toString: SHIP('wayfarer'), interceptor: { tracks: { hull: 'x', engines: 9 }, secondarySlots: 0, moduleSlots: 9 } },
  }, 1);
  assert.deepEqual(p.fleet, { wayfarer: SHIP('wayfarer'), interceptor: SHIP('interceptor', 1, 5, 1, 1, 1) });
  assert.equal(p.ship, 'wayfarer', 'the saved ship is not owned');
  assert.deepEqual(mergeProgress({ fleet: { wayfarer: { tracks: 'x', secondarySlots: 2.5 } } }, 1).fleet, { wayfarer: SHIP('wayfarer') });
  assert.deepEqual(mergeProgress({ fleet: {}, ships: ['gunship'], tracks: { hull: 4 } }, 1).fleet, { wayfarer: SHIP('wayfarer') }, 'a fleet record wins over the old fields');
});

test('a new-shape save keeps every field, and merging twice changes nothing', () => {
  const p = {
    credits: 4321, best: 98765, shipSeed: 2 ** 32 - 1, ship: 'interceptor',
    fleet: { wayfarer: SHIP('wayfarer', 3, 5, 2, 3, 2), interceptor: SHIP('interceptor', 1, 2, 3, 2, 1), gunship: SHIP('gunship', 5, 1, 1, 1, 2) },
    mastery: { gunship: { points: 12, perks: ['b'] }, wayfarer: { points: 1, perks: [] } },
    side: 'hegemony', standing: { compact: { points: 9 }, hegemony: { points: 61 } }, war: newWar(5),
    items: { pulse: 2, rail: 4, seeker: 1, lance: 3, emp: 5, standard: 1, nova: 2, cloak: 4, drone: 1 },
    stock: { repairkit: 2, scanner: 7 }, defeated: { dart: 14, carrier: 2, silo: 1 }, elites: { dart: 3 }, sideDefeats: { compact: { dart: 9 }, rogue: { dart: 5 } },
    battlesWon: { hegemony: 2 }, heard: 'AAAABBBB|CCCC', voyage: { heard: 9, done: 2 }, base: { ...newBase(), starts: 2 },
    capitals: { hegemony: { broken: ['bays', 'decks'], levels: { bays: 1, engines: 2 } } }, warsWon: { hegemony: 2 }, sheath: { escapes: 2, plated: 'kinetic' }, fronts: true,
  };
  assert.deepEqual(mergeProgress(structuredClone(p), 3), p);
  for (const old of OLD) {
    const once = mergeProgress(structuredClone(old), 2);
    assert.deepEqual(mergeProgress(structuredClone(once), 3), once, JSON.stringify(old));
  }
});

test('mastery repairs to known ships with whole points above 0', () => {
  const { mastery } = mergeProgress({ mastery: { gunship: { points: 4.7 }, wayfarer: { points: -1 }, nope: { points: 3 }, interceptor: 7, toString: { points: 2 } } }, 1);
  assert.deepEqual(mastery, { gunship: { points: 4, perks: [] } });
  for (const junk of [null, [], 'x', 5]) assert.deepEqual(mergeProgress({ mastery: junk }, 1).mastery, {}, String(junk));
});

test('prices follow the tables, at the levels of the ship named', () => {
  const p = startingProgress(1);
  const hull = { kind: 'track', ship: 'wayfarer', id: 'hull' };
  assert.equal(priceOf(p, hull), 150);
  assert.equal(priceOf(owning({ wayfarer: SHIP('wayfarer', 4) }), hull), 900);
  assert.equal(priceOf(owning({ wayfarer: SHIP('wayfarer', 5) }), hull), null);
  assert.equal(priceOf(owning({ gunship: SHIP('gunship', 4) }), { ...hull, ship: 'gunship' }), 900, 'the gunship at its own level');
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
  const secondary = { kind: 'slot', ship: 'wayfarer', group: 'secondary' };
  const module = { kind: 'slot', ship: 'wayfarer', group: 'module' };
  assert.equal(priceOf(p, secondary), 600);
  assert.equal(priceOf(owning({ wayfarer: SHIP('wayfarer', 1, 1, 1, 2) }), secondary), 1400);
  assert.equal(priceOf(owning({ wayfarer: SHIP('wayfarer', 1, 1, 1, 3) }), secondary), null);
  assert.equal(priceOf(p, module), 1000);
  assert.equal(priceOf(owning({ wayfarer: SHIP('wayfarer', 1, 1, 1, 1, 2) }), module), null);
  assert.equal(priceOf(owning({ gunship: SHIP('gunship', 1, 1, 1, 2) }), { ...secondary, ship: 'gunship' }), 1400, 'the gunship at its own slots');
  assert.equal(priceOf(p, { kind: 'ship', id: 'gunship' }), 1200);
  assert.equal(priceOf(p, { kind: 'ship', id: 'interceptor' }), 1200);
  assert.equal(priceOf(p, { kind: 'ship', id: 'wayfarer' }), null);
});

test('buy deducts credits and raises what you bought', () => {
  let r = buy(rich(1000), { kind: 'track', ship: 'wayfarer', id: 'engines' });
  assert.equal(r.ok, true);
  assert.equal(r.progress.credits, 850);
  assert.equal(r.progress.fleet.wayfarer.tracks.engines, 2);
  r = buy(rich(1000), { kind: 'unlock', id: 'lance' });
  assert.equal(r.progress.items.lance, 1);
  assert.equal(r.progress.credits, 400);
  r = buy(rich(1000), { kind: 'level', id: 'seeker' });
  assert.equal(r.progress.items.seeker, 2);
  r = buy(rich(1000), { kind: 'slot', ship: 'wayfarer', group: 'secondary' });
  assert.equal(r.progress.fleet.wayfarer.secondarySlots, 2);
  r = buy(rich(1000), { kind: 'slot', ship: 'wayfarer', group: 'module' });
  assert.equal(r.progress.fleet.wayfarer.moduleSlots, 2);
  r = buy(rich(1200), { kind: 'ship', id: 'interceptor' });
  assert.deepEqual(Object.keys(r.progress.fleet), ['wayfarer', 'interceptor']);
  assert.equal(r.progress.ship, 'wayfarer', 'buying a ship does not fly it');
  assert.equal(r.progress.credits, 0, 'a buy at exactly the price succeeds');
});

test('track and slot purchases name their ship, and only that ship changes', () => {
  const p = owning({ gunship: SHIP('gunship') }, { credits: 5000 });
  const t = buy(p, { kind: 'track', ship: 'gunship', id: 'hull' }).progress;
  assert.deepEqual([t.fleet.gunship.tracks.hull, t.fleet.wayfarer.tracks.hull, t.credits], [2, 1, 4850]);
  const s = buy(p, { kind: 'slot', ship: 'gunship', group: 'module' }).progress;
  assert.deepEqual([s.fleet.gunship.moduleSlots, s.fleet.wayfarer.moduleSlots], [2, 1]);
  assert.deepEqual(buy(p, { kind: 'track', id: 'hull' }), { ok: false, reason: 'unknown' }, 'no ship named');
  assert.deepEqual(buy(p, { kind: 'track', ship: 'interceptor', id: 'hull' }), { ok: false, reason: 'locked' }, 'a ship you do not own');
  assert.deepEqual(buy(p, { kind: 'slot', ship: 'interceptor', group: 'secondary' }), { ok: false, reason: 'locked' });
  assert.deepEqual(buy(p, { kind: 'slot', ship: 'nope', group: 'secondary' }), { ok: false, reason: 'unknown' });
});

test('buying a ship gives it a fresh record, not the upgrades of the others', () => {
  const p = owning({ wayfarer: SHIP('wayfarer', 5, 5, 5, 3, 2) }, { credits: 1200 });
  const r = buy(p, { kind: 'ship', id: 'gunship' }).progress;
  assert.deepEqual(r.fleet.gunship, SHIP('gunship'));
  assert.deepEqual(r.fleet.wayfarer, SHIP('wayfarer', 5, 5, 5, 3, 2));
  assert.deepEqual(Object.keys(buy({ ...r, credits: 1200 }, { kind: 'ship', id: 'interceptor' }).progress.fleet), SHIP_IDS.slice(0, 3), 'the fleet keeps the catalogue order');
});

test('buy refuses what you cannot afford, already own, have maxed or have not unlocked', () => {
  assert.deepEqual(buy(rich(100), { kind: 'track', ship: 'wayfarer', id: 'hull' }), { ok: false, reason: 'credits' });
  assert.deepEqual(buy(rich(5000), { kind: 'unlock', id: 'pulse' }), { ok: false, reason: 'owned' });
  assert.deepEqual(buy(rich(5000), { kind: 'ship', id: 'wayfarer' }), { ok: false, reason: 'owned' });
  assert.deepEqual(buy(owning({ wayfarer: SHIP('wayfarer', 5) }, { credits: 5000 }), { kind: 'track', ship: 'wayfarer', id: 'hull' }), { ok: false, reason: 'max' });
  assert.deepEqual(buy(owning({ wayfarer: SHIP('wayfarer', 1, 1, 1, 3) }, { credits: 5000 }), { kind: 'slot', ship: 'wayfarer', group: 'secondary' }), { ok: false, reason: 'max' });
  assert.deepEqual(buy(rich(5000), { kind: 'level', id: 'lance' }), { ok: false, reason: 'locked' });
  assert.deepEqual(buy(rich(5000), { kind: 'x' }), { ok: false, reason: 'unknown' });
  assert.deepEqual(buy(rich(5000), { kind: 'unlock', id: 'bogus' }), { ok: false, reason: 'unknown' });
  assert.deepEqual(buy(rich(5000), { kind: 'slot', ship: 'wayfarer', group: 'bogus' }), { ok: false, reason: 'unknown' });
});

test('buy never changes the progress passed in', () => {
  const p = owning({ gunship: SHIP('gunship') }, { credits: 5000 });
  const before = structuredClone(p);
  for (const purchase of [
    { kind: 'track', ship: 'gunship', id: 'boost' }, { kind: 'track', ship: 'wayfarer', id: 'hull' }, { kind: 'unlock', id: 'rail' },
    { kind: 'level', id: 'pulse' }, { kind: 'slot', ship: 'gunship', group: 'module' }, { kind: 'slot', ship: 'wayfarer', group: 'secondary' },
    { kind: 'ship', id: 'interceptor' },
  ]) assert.equal(buy(p, purchase).ok, true, JSON.stringify(purchase));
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
    primary: { id: 'pulse', level: 1 }, secondarySlots: 1, secondaries: [{ id: 'seeker', level: 1 }, null, null, null],
    shield: { id: 'standard', level: 1 }, moduleSlots: 1, modules: [{ id: 'cloak', level: 1 }, null, null], consumables: [null, null, null, null],
    abilities: { compact: null, hegemony: null, bloom: null, none: null },
  }, 'an unowned item in the first slot falls back to the starting one: the seeker, and the cloak');
  const emptyFirst = armedLoadout(startingProgress(1), { ...sandbox, modules: [null, { id: 'cloak', level: 2 }] });
  assert.deepEqual(emptyFirst.modules, [null, { id: 'cloak', level: 1 }, null], 'a module slot left empty stays empty');
  // Owned items arm at the owned level, whatever the loadout says.
  const p = { ...owning({ wayfarer: SHIP('wayfarer', 1, 1, 1, 2) }), items: { ...STARTING_ITEMS, rail: 3, lance: 2 } };
  const a = armedLoadout(p, sandbox);
  assert.deepEqual(a.primary, { id: 'rail', level: 3 });
  assert.equal(a.secondarySlots, 2);
  assert.deepEqual(a.secondaries, [{ id: 'lance', level: 2 }, { id: 'seeker', level: 1 }, null, null]);
  assert.deepEqual(armedLoadout(p, null), { ...mergeLoadout(null), secondarySlots: 2 }, 'a missing loadout arms the default');
});

test("shipStats and armedLoadout read the named ship's record", () => {
  assert.deepEqual(shipStats(startingProgress(5)), { ...BASE_SHIP, seed: 5 });
  const p = { ...owning({ gunship: SHIP('gunship', 5, 3, 2, 3, 2) }), shipSeed: 5, ship: 'gunship' };
  const s = shipStats(p);
  assert.equal(s.id, 'gunship');
  assert.equal(s.seed, 5);
  assert.ok(near(s.speed, 0.88 * 1.10), `speed ${s.speed}`);
  assert.ok(near(s.turn, 0.85 * 1.10), `turn ${s.turn}`);
  assert.ok(near(s.hull, 1.5 * 1.6), `hull ${s.hull}`);
  assert.ok(near(s.boost, 1.12), `boost ${s.boost}`);
  assert.ok(near(s.shield, 1.2), `shield ${s.shield}`);
  assert.deepEqual(shipStats(p, 'wayfarer'), { ...BASE_SHIP, seed: 5 }, "the Wayfarer at its own stock tracks");
  const i = shipStats(p, 'interceptor');
  assert.deepEqual([i.id, i.speed, i.turn, i.boost, i.hull, i.shield], ['interceptor', 1.15, 1.15, 1.2, 0.75, 1], 'a ship not owned flies stock');
  const full = { secondarySlots: 3, secondaries: [{ id: 'seeker', level: 1 }], moduleSlots: 2, modules: [{ id: 'cloak', level: 1 }] };
  assert.deepEqual([armedLoadout(p, full).secondarySlots, armedLoadout(p, full).moduleSlots], [3, 2], 'the flown gunship opens its slots');
  assert.deepEqual([armedLoadout(p, full, 'wayfarer').secondarySlots, armedLoadout(p, full, 'wayfarer').moduleSlots], [1, 1], "the Wayfarer's own");
  assert.deepEqual(SHIP_IDS.slice(0, 3), ['wayfarer', 'interceptor', 'gunship'], 'the three you know come first');
  for (const id of SHIP_IDS) assert.ok(SHIPS[id].name && SHIPS[id].blurb, id);
});

test('chooseShip flies an owned ship and ignores one you do not own', () => {
  const p = startingProgress(1);
  assert.equal(chooseShip(p, 'gunship'), p);
  assert.equal(chooseShip(p, 'toString'), p);
  const owned = owning({ gunship: SHIP('gunship') });
  assert.equal(chooseShip(owned, 'gunship').ship, 'gunship');
  assert.equal(owned.ship, 'wayfarer', 'the progress passed in is unchanged');
});

test('reset keeps the mastery earned, with the encounters', () => {
  const p = { ...owning({ gunship: SHIP('gunship', 5) }), credits: 900, mastery: { gunship: { points: 9 } }, defeated: { dart: 2 } };
  assert.deepEqual(resetProgress(p, 5), { ...startingProgress(5), mastery: { gunship: { points: 9 } }, defeated: { dart: 2 }, war: p.war });
});

// The old build's single loadout: a rail, three secondaries, two modules and two consumable kinds.
const LEGACY = {
  primary: { id: 'rail', level: 3 }, secondarySlots: 3,
  secondaries: [{ id: 'lance', level: 2 }, { id: 'seeker', level: 1 }, { id: 'emp', level: 1 }],
  shield: { id: 'standard', level: 1 }, moduleSlots: 2, modules: [{ id: 'drone', level: 2 }, { id: 'cloak', level: 1 }],
  consumables: ['repairkit', null, 'scanner'],
};
const OLD_GUNSHIP = {
  credits: 50, best: 7000, shipSeed: 3, ships: ['wayfarer', 'gunship'], ship: 'gunship', tracks: { hull: 4, engines: 2, boost: 3 },
  items: { ...STARTING_ITEMS, rail: 3, lance: 2, emp: 1, drone: 2 }, secondarySlots: 3, moduleSlots: 2,
};

test("an old save's loadout goes to every owned ship", () => {
  const p = mergeProgress(structuredClone(OLD_GUNSHIP), 1);
  const loadouts = mergeLoadouts(null, structuredClone(LEGACY), p);
  assert.deepEqual(loadouts, { wayfarer: mergeLoadout(LEGACY), gunship: mergeLoadout(LEGACY) });
  assert.notEqual(loadouts.wayfarer, loadouts.gunship, 'each ship has its own');
  assert.deepEqual(mergeLoadouts(null, null, p), { wayfarer: mergeLoadout(null), gunship: mergeLoadout(null) }, 'no loadout saved at all: the default');
});

test('the flown ship arms exactly what the old build armed', () => {
  const p = mergeProgress(structuredClone(OLD_GUNSHIP), 1);
  const loadouts = mergeLoadouts(null, structuredClone(LEGACY), p);
  assert.deepEqual(armedLoadout(p, loadouts[p.ship]), {
    primary: { id: 'rail', level: 3 }, secondarySlots: 3,
    secondaries: [{ id: 'lance', level: 2 }, { id: 'seeker', level: 1 }, { id: 'emp', level: 1 }, null],
    shield: { id: 'standard', level: 1 }, moduleSlots: 2, modules: [{ id: 'drone', level: 2 }, { id: 'cloak', level: 1 }, null],
    consumables: ['repairkit', null, 'scanner', null], // the same picks, in the longer arrays
    abilities: { compact: null, hegemony: null, bloom: null, none: null }, // none before abilities
  });
  const s = shipStats(p);
  assert.equal(s.id, 'gunship');
  for (const [k, v] of Object.entries({ speed: 0.88 * 1.05, turn: 0.85 * 1.05, boost: 1.24, hull: 1.5 * 1.45, shield: 1.2 })) assert.ok(near(s[k], v), `${k} ${s[k]}`);
});

test('a save from a page closed mid-run survives the update', () => {
  // What the old build wrote on pagehide: the run banked into the old shape, its summary waiting for Continue.
  const banked = {
    credits: 2450, best: 13000, shipSeed: 77, ships: ['wayfarer', 'interceptor'], ship: 'interceptor', tracks: { hull: 2, engines: 3, boost: 1 },
    items: { ...STARTING_ITEMS, scatter: 2 }, secondarySlots: 2, moduleSlots: 1, stock: { shieldcell: 1 }, defeated: { dart: 12, carrier: 1 }, elites: { dart: 1 },
  };
  const lastRun = {
    score: 13000, best: 13000, newBest: true, sector: 3, sectorsCleared: 2, kills: 40, credits: 2450, fromScore: 1300,
    fromSectors: 200, fromChips: 950, fromTwists: 0, fromRescues: 0, spent: 0, baseSpent: 0,
  };
  const legacy = { ...LEGACY, primary: { id: 'scatter', level: 2 }, secondarySlots: 2 };
  const p = mergeProgress(structuredClone(banked), 1);
  assert.deepEqual(p, {
    credits: 2450, best: 13000, shipSeed: 77, ship: 'interceptor',
    fleet: { wayfarer: SHIP('wayfarer', 2, 3, 1, 2, 1), interceptor: SHIP('interceptor', 2, 3, 1, 2, 1) }, mastery: {},
    side: null, standing: {}, // no side yet: the game asks on the next launch
    war: newWar(77), // and its first campaign starts
    items: banked.items, stock: banked.stock, defeated: banked.defeated, elites: banked.elites, sideDefeats: {}, // none by side before the record by side
    battlesWon: {}, heard: '', // nor any fleet battle won
    base: newBase(), // nor a take-off
    voyage: { heard: 0, done: 0 }, // nor any of the Starwake's story
    capitals: {}, // and its capital ship is whole, and as built
    warsWon: {}, sheath: { escapes: 0, plated: null },
  });
  const loadouts = mergeLoadouts(null, structuredClone(legacy), p);
  assert.deepEqual(loadouts.interceptor, mergeLoadout(legacy), "the flown ship's loadout is the old one");
  assert.deepEqual(armedLoadout(p, loadouts.interceptor).primary, { id: 'scatter', level: 2 });
  assert.deepEqual(mergeSummary(structuredClone(lastRun)), { ...lastRun, fromWar: 0, fromPort: 0, mastery: [], standing: null, war: null, word: null, capital: null, pods: [] }, 'the waiting summary reads as before, with no mastery, standing, war line or pilot line, and no best-before');
});

test('saved loadouts are kept per ship, and a ship with none starts on the default', () => {
  const p = owning({ gunship: SHIP('gunship') });
  const a = { ...LEGACY, primary: { id: 'pulse', level: 1 } };
  const b = { ...LEGACY, shield: { id: 'nova', level: 1 } };
  assert.deepEqual(mergeLoadouts({ wayfarer: a, gunship: b, interceptor: LEGACY }, null, p), { wayfarer: mergeLoadout(a), gunship: mergeLoadout(b) }, 'only owned ships');
  assert.deepEqual(mergeLoadouts({ wayfarer: a }, LEGACY, p), { wayfarer: mergeLoadout(a), gunship: mergeLoadout(null) }, 'the old loadout only fills an old save');
  assert.deepEqual(Object.keys(mergeLoadouts({ gunship: b, wayfarer: a }, null, p)), ['wayfarer', 'gunship'], 'in catalogue order');
});

test('garbage loadouts repair, and merging twice changes nothing', () => {
  const p = owning({ gunship: SHIP('gunship') });
  for (const junk of [[], 'x', 5]) assert.deepEqual(mergeLoadouts(junk, LEGACY, p), { wayfarer: mergeLoadout(LEGACY), gunship: mergeLoadout(LEGACY) }, `${JSON.stringify(junk)} is no record`);
  const once = mergeLoadouts({ wayfarer: 'junk', gunship: { primary: { id: 'nope' } }, toString: LEGACY }, null, p);
  assert.deepEqual(once, { wayfarer: mergeLoadout(null), gunship: mergeLoadout({ primary: { id: 'nope' } }) });
  assert.deepEqual(mergeLoadouts(structuredClone(once), LEGACY, p), once);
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
    { kind: 'unlock', id: 'toString' }, { kind: 'level', id: 'constructor' }, { kind: 'slot', ship: 'wayfarer', group: 'toString' },
    { kind: 'track', ship: 'wayfarer', id: '__proto__' }, { kind: 'ship', id: 'hasOwnProperty' },
    { kind: 'slot', ship: 'constructor', group: 'module' }, { kind: 'track', ship: '__proto__', id: 'hull' },
  ]) assert.deepEqual(buy(rich(5000), purchase), { ok: false, reason: 'unknown' }, JSON.stringify(purchase));
});

test('an older save without the new items loads, and both are offered for unlock', () => {
  const old = mergeProgress({ ...startingProgress(1), items: { pulse: 1, seeker: 1, standard: 1, cloak: 1 } }, 1);
  assert.equal(old.items.flares, undefined);
  assert.equal(old.items.penetrator, undefined);
  assert.equal(priceOf(old, { kind: 'unlock', id: 'flares' }), 450);
  assert.equal(priceOf(old, { kind: 'unlock', id: 'penetrator' }), 550);
});
