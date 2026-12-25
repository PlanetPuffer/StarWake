// The six ships as data: their roles, numbers, slots, traits, signature tracks and milestones, and the record shipStats
// folds them into. See the spec, docs/superpowers/specs/2026-11-23-ships-design.md, "The six ships".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_SHIP, GUN_TRACKS, PRICES, SHIPS, SHIP_IDS, SHARED_SHIPS, TRACKS, buy, mergeProgress, ownsShip, priceOf, shipStats, startingProgress, trackIds, traitOf,
} from '../src/sim/progress.js';
import { mergeLoadout, MAX_CONSUMABLE_KINDS, MAX_MODULE_SLOTS, MAX_SECONDARY_SLOTS } from '../src/sim/loadout.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;
/** Progress owning `ships` (each a record with every track at `level`), with `more` on top. */
function owning(ships, level = 1, more = {}) {
  const p = { ...startingProgress(3), ...more, fleet: {} };
  for (const id of ['wayfarer', ...ships]) {
    p.fleet[id] = { tracks: Object.fromEntries(trackIds(id).map((t) => [t, level])), secondarySlots: SHIPS[id].slots.secondary[0], moduleSlots: SHIPS[id].slots.module[0] };
  }
  return p;
}

test('the six shared ships, the new three at the end in order, each with a role, a trait with a rule and a signature track of its own', () => {
  assert.deepEqual(SHARED_SHIPS, ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'mattock']);
  assert.deepEqual(SHARED_SHIPS.map((id) => SHIPS[id].name), ['Wayfarer', 'Interceptor', 'Gunship', 'Tender', 'Nightjar', 'Mattock']);
  const signatures = SHARED_SHIPS.map((id) => SHIPS[id].signature);
  assert.deepEqual(signatures, ['tractor', 'afterburner', 'plating', 'workshop', 'baffles', 'loaders']);
  for (const id of SHARED_SHIPS) {
    const s = SHIPS[id];
    assert.ok(s.role && s.blurb, id);
    assert.ok(s.traits.length >= 1 && s.traits.every((t) => t.id && t.name && t.rule), `${id} has a trait with a rule`);
    assert.deepEqual(trackIds(id), ['hull', 'engines', 'boost', 'rate', 'range', 'damage', s.signature]);
    assert.ok(TRACKS[s.signature].name && TRACKS[s.signature].blurb, s.signature);
  }
  assert.equal(SHIPS.tendership.traits.length, 2, 'the Tender has two: Relay and Quartermaster');
  assert.deepEqual(GUN_TRACKS, ['rate', 'range', 'damage']);
});

test("the spec's numbers: flight, hull and shield, the gun numbers and the slots", () => {
  const want = {
    wayfarer: [1, 1, 1, 1, 1, 1, 1, 1, [1, 3], [1, 2]],
    interceptor: [1.15, 1.15, 1.2, 0.75, 1, 0.9, 1.15, 1.15, [1, 3], [1, 2]],
    gunship: [0.88, 0.85, 1, 1.5, 1.2, 1.1, 0.9, 1.1, [1, 3], [1, 2]],
    tendership: [0.95, 0.95, 1, 1.1, 1.1, 1, 1, 0.9, [1, 2], [2, 3]],
    nightjar: [1.1, 1.05, 1.1, 0.9, 0.9, 1.15, 1, 1, [1, 2], [1, 2]],
    mattock: [0.82, 0.78, 0.7, 1.6, 1, 0.9, 1, 1, [2, 4], [1, 1]],
  };
  for (const [id, [speed, turn, boost, hull, shield, fireRate, range, damage, secondary, module]] of Object.entries(want)) {
    const s = SHIPS[id];
    assert.deepEqual([s.speed, s.turn, s.boost, s.hull, s.shield, s.fireRate, s.range, s.damage, s.slots.secondary, s.slots.module],
      [speed, turn, boost, hull, shield, fireRate, range, damage, secondary, module], id);
  }
  assert.equal(MAX_SECONDARY_SLOTS, Math.max(...SHIP_IDS.map((id) => SHIPS[id].slots.secondary[1])));
  assert.equal(MAX_MODULE_SLOTS, Math.max(...SHIP_IDS.map((id) => SHIPS[id].slots.module[1])));
  assert.equal(MAX_CONSUMABLE_KINDS, 4);
});

// The eleven numbers a ship can win on: for every pair, each beats the other on at least one.
const NUMBERS = {
  speed: (id) => SHIPS[id].speed, turn: (id) => SHIPS[id].turn, boost: (id) => SHIPS[id].boost, hull: (id) => SHIPS[id].hull,
  shield: (id) => SHIPS[id].shield, fireRate: (id) => SHIPS[id].fireRate, range: (id) => SHIPS[id].range, damage: (id) => SHIPS[id].damage,
  smaller: (id) => -ROLE_RADIUS[id][1], secondaries: (id) => SHIPS[id].slots.secondary[1], modules: (id) => SHIPS[id].slots.module[1],
};

test('no ship is strictly better than another you could fly in its place: each of a pair beats the other on one of the eleven numbers', () => {
  for (const a of SHIP_IDS) for (const b of SHIP_IDS) {
    if (a === b || (SHIPS[a].side && SHIPS[b].side)) continue; // no pilot chooses between two sides' ships
    const wins = Object.entries(NUMBERS).filter(([, f]) => f(a) > f(b)).map(([k]) => k);
    assert.ok(wins.length > 0, `${a} beats ${b} on nothing`);
  }
});

test('a bought ship arrives with every track at 1 and its own slots open', () => {
  const p = { ...owning([]), credits: 10000, defeated: { carrier: 1, leviathan: 2 } };
  const t = buy(p, { kind: 'ship', id: 'tendership' }).progress.fleet.tendership;
  assert.deepEqual(t, { tracks: Object.fromEntries(trackIds('tendership').map((id) => [id, 1])), secondarySlots: 1, moduleSlots: 2 });
  const m = buy(p, { kind: 'ship', id: 'mattock' }).progress.fleet.mattock;
  assert.deepEqual([m.secondarySlots, m.moduleSlots], [2, 1]);
});

test('slots cost by how many the ship has open, up to its most', () => {
  const p = owning(['tendership', 'mattock', 'nightjar'], 1, { credits: 99999 });
  const slot = (ship, group) => priceOf(p, { kind: 'slot', ship, group });
  assert.equal(slot('tendership', 'module'), 1800, "the Tender's third module");
  assert.equal(slot('tendership', 'secondary'), 600);
  assert.equal(slot('mattock', 'secondary'), 1400, "the Mattock's third secondary");
  assert.equal(priceOf({ ...p, fleet: { ...p.fleet, mattock: { ...p.fleet.mattock, secondarySlots: 3 } } }, { kind: 'slot', ship: 'mattock', group: 'secondary' }), 2200);
  assert.equal(priceOf({ ...p, fleet: { ...p.fleet, mattock: { ...p.fleet.mattock, secondarySlots: 4 } } }, { kind: 'slot', ship: 'mattock', group: 'secondary' }), null);
  assert.equal(slot('mattock', 'module'), null, 'the Mattock has one module slot, open');
  assert.equal(slot('nightjar', 'module'), 1000);
  assert.equal(priceOf({ ...p, fleet: { ...p.fleet, nightjar: { ...p.fleet.nightjar, secondarySlots: 2 } } }, { kind: 'slot', ship: 'nightjar', group: 'secondary' }), null, 'the Nightjar stops at 2');
  assert.deepEqual(PRICES.slot, { secondary: [600, 1400, 2200], module: [1000, 1800] });
});

test('the gun tracks have their own ladder; the signature tracks share the hull ladder', () => {
  assert.deepEqual(PRICES.gunTrack, [200, 400, 700, 1100]);
  const p = owning(['nightjar'], 1, { credits: 99999 });
  for (const id of GUN_TRACKS) assert.equal(priceOf(p, { kind: 'track', ship: 'nightjar', id }), 200, id);
  assert.equal(priceOf(owning([], 4), { kind: 'track', ship: 'wayfarer', id: 'rate' }), 1100);
  assert.equal(priceOf(p, { kind: 'track', ship: 'nightjar', id: 'baffles' }), 150);
  assert.equal(priceOf(p, { kind: 'track', ship: 'nightjar', id: 'tractor' }), null, "another ship's signature track");
  assert.deepEqual(buy(p, { kind: 'track', ship: 'nightjar', id: 'plating' }), { ok: false, reason: 'unknown' });
  const r = buy(p, { kind: 'track', ship: 'nightjar', id: 'damage' }).progress;
  assert.deepEqual([r.fleet.nightjar.tracks.damage, r.credits], [2, 99999 - 200]);
});

test('a milestone ship waits for its boss, then sells at its price', () => {
  const p = { ...owning([]), credits: 99999 };
  for (const [id, boss, price] of [['tendership', 'carrier', 1800], ['nightjar', 'ghost', 2200], ['mattock', 'leviathan', 2600]]) {
    assert.equal(SHIPS[id].milestone, boss);
    assert.deepEqual(buy(p, { kind: 'ship', id }), { ok: false, reason: 'milestone' }, `${id} before the ${boss}`);
    assert.equal(priceOf(p, { kind: 'ship', id }), null);
    const veteran = { ...p, defeated: { [boss]: 3 } };
    assert.equal(priceOf(veteran, { kind: 'ship', id }), price, `${id} once the ${boss} is down`);
    assert.equal(buy(veteran, { kind: 'ship', id }).ok, true);
  }
  for (const id of ['interceptor', 'gunship']) assert.equal(SHIPS[id].milestone, null);
  assert.deepEqual(buy({ ...p, defeated: { dreadnought: 1 } }, { kind: 'ship', id: 'tendership' }), { ok: false, reason: 'milestone' }, 'another boss does not count');
});

test('whoever owns a Nightjar keeps it, the Ghost never met; whoever only downed the dreadnought has the Ghost to beat', () => {
  const save = (p) => mergeProgress(JSON.parse(JSON.stringify(p))), p = { ...startingProgress(1), credits: 9000, defeated: { dreadnought: 2 } };
  const owner = save({ ...p, ship: 'nightjar', fleet: { ...p.fleet, nightjar: owning(['nightjar']).fleet.nightjar } });
  assert.deepEqual([owner.ship, ownsShip(owner, 'nightjar')], ['nightjar', true]);
  assert.equal(buy(owner, { kind: 'track', ship: 'nightjar', id: 'damage' }).ok, true, 'and goes on upgrading it');
  assert.deepEqual(buy(save(p), { kind: 'ship', id: 'nightjar' }), { ok: false, reason: 'milestone' });
});

test('a PR 1 save gains the new tracks at level 1, and keeps its levels and slots', () => {
  const saved = {
    ship: 'gunship', fleet: {
      wayfarer: { tracks: { hull: 3, engines: 2, boost: 4 }, secondarySlots: 2, moduleSlots: 2 },
      gunship: { tracks: { hull: 5, engines: 1, boost: 2 }, secondarySlots: 3, moduleSlots: 1 },
    },
  };
  const p = mergeProgress(saved, 1);
  assert.deepEqual(p.fleet.wayfarer, { tracks: { hull: 3, engines: 2, boost: 4, rate: 1, range: 1, damage: 1, tractor: 1 }, secondarySlots: 2, moduleSlots: 2 });
  assert.deepEqual(p.fleet.gunship, { tracks: { hull: 5, engines: 1, boost: 2, rate: 1, range: 1, damage: 1, plating: 1 }, secondarySlots: 3, moduleSlots: 1 });
  assert.deepEqual(mergeProgress(structuredClone(p), 2), p, 'merging twice changes nothing');
  const s = shipStats(p);
  assert.deepEqual([s.fireRate, s.range, s.damage, s.shield], [1.1, 0.9, 1.1, 1.2], 'the gunship flies its stock gun numbers');
});

test("a ship's slots repair into its own range, else to what it opens with", () => {
  const fleet = {
    tendership: { tracks: {}, secondarySlots: 3, moduleSlots: 1 }, mattock: { tracks: {}, secondarySlots: 4, moduleSlots: 2 },
    nightjar: { tracks: { baffles: 9, tractor: 3 }, secondarySlots: 2, moduleSlots: 2 },
  };
  const p = mergeProgress({ fleet }, 1);
  assert.deepEqual([p.fleet.tendership.secondarySlots, p.fleet.tendership.moduleSlots], [1, 2]);
  assert.deepEqual([p.fleet.mattock.secondarySlots, p.fleet.mattock.moduleSlots], [4, 1]);
  assert.deepEqual(p.fleet.nightjar.tracks, { hull: 1, engines: 1, boost: 1, rate: 1, range: 1, damage: 1, baffles: 5 }, "another ship's track is dropped");
});

test('shipStats folds in the gun tracks, the signature track and the traits', () => {
  const w = shipStats(owning([], 5));
  assert.ok(near(w.fireRate, 1.16) && near(w.range, 1.2) && near(w.damage, 1.16), 'a maxed Wayfarer: +16%, +20%, +16%');
  assert.ok(near(w.magnet, 1.8), 'Tractor at 5 pulls from 80% further');
  const p = owning(['interceptor', 'gunship', 'tendership', 'nightjar', 'mattock'], 3);
  const s = (id) => shipStats(p, id);
  assert.ok(near(s('interceptor').range, 1.15 * 1.1) && near(s('interceptor').reach.rail, 4 / 3) && near(s('interceptor').reach.lance, 4 / 3));
  assert.ok(near(s('interceptor').boostSpeed, 1.08), 'Afterburner at 3');
  assert.ok(near(s('gunship').shield, 1.2 * 1.12) && s('gunship').hitCap === 0.2, 'Plating at 3, Bulkheads');
  assert.deepEqual(s('tendership').carry, { kinds: 4, each: 4 }, 'Quartermaster');
  assert.ok(near(s('tendership').modules.run, 1.25) && near(s('tendership').modules.cooldown, 0.9) && s('tendership').modules.relay === 3, 'Relay, Workshop at 3');
  assert.deepEqual(s('nightjar').cloak, { wait: 2, time: 6.5, cooldown: 8, window: 3, damageMul: 1.5, vanish: false, boost: 1 }, 'Shade, Baffles at 3');
  assert.ok(near(s('mattock').secondaries.recharge, 0.9) && s('mattock').secondaries.charges === 1, 'Loaders at 3, Deep racks');
  const plain = shipStats(owning([]));
  assert.deepEqual([plain.reach, plain.magnet, plain.boostSpeed, plain.hitCap, plain.carry], [{ rail: 1, lance: 1 }, 1, 1, 1, { kinds: 3, each: 3 }]);
  assert.deepEqual([plain.modules, plain.cloak, plain.secondaries], [
    { run: 1, cooldown: 1, relay: 0, repair: 1, drone: { damage: 1, rate: 1 }, spare: false, steady: 1 },
    null,
    { charges: 0, recharge: 1, damage: 1, blast: 1, lock: 1 },
  ]);
  assert.deepEqual(BASE_SHIP, { ...plain, seed: 0 }, 'the sim with no ship flies a stock Wayfarer');
  assert.equal(traitOf('wayfarer', 'patchwork').repair, 0.3);
  assert.equal(traitOf('gunship', 'patchwork'), null);
});

test('an old loadout keeps its picks in the longer arrays', () => {
  const old = {
    primary: { id: 'rail', level: 2 }, secondarySlots: 3, secondaries: [{ id: 'lance', level: 1 }, { id: 'seeker', level: 1 }, { id: 'emp', level: 1 }],
    shield: { id: 'standard', level: 1 }, moduleSlots: 2, modules: [{ id: 'drone', level: 1 }, { id: 'cloak', level: 1 }], consumables: ['repairkit', null, 'scanner'],
  };
  const l = mergeLoadout(old);
  assert.deepEqual(l.secondaries, [...old.secondaries, null]);
  assert.deepEqual(l.modules, [...old.modules, null]);
  assert.deepEqual(l.consumables, [...old.consumables, null]);
  assert.deepEqual([l.secondarySlots, l.moduleSlots], [3, 2]);
});
