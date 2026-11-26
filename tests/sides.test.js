// Sides (the sides design, §1): the side you fly for, its standing and ranks, and how a save keeps them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIDES, SIDE_IDS, STANDING_RANKS, standingRank } from '../src/sim/sides.js';
import { chooseSide, mergeProgress, resetProgress, standingOf, startingProgress } from '../src/sim/progress.js';

test('two playable sides, the Compact and the Hegemony, each named with how it fights and its refit', () => {
  assert.deepEqual(SIDE_IDS, ['compact', 'hegemony']);
  for (const id of SIDE_IDS) {
    const s = SIDES[id];
    for (const field of ['name', 'short', 'blurb', 'fights', 'refitLine']) assert.ok(typeof s[field] === 'string' && s[field].length > 0, `${id}.${field}`);
    assert.ok(Array.isArray(s.refit) && s.refit.length > 0, `${id} has a refit`);
  }
  assert.equal(SIDES.compact.name, 'Meridian Compact');
  assert.equal(SIDES.hegemony.name, 'Corvane Hegemony');
});

test('five standing ranks at 10, 30, 60, 100 and 150 points', () => {
  assert.deepEqual(STANDING_RANKS, [10, 30, 60, 100, 150]);
  assert.deepEqual([0, 9, 10, 29, 30, 149, 150, 999].map(standingRank), [0, 0, 1, 1, 2, 4, 5, 5]);
});

test('a fresh start has no side yet, so the game asks, and no standing', () => {
  const p = startingProgress(7);
  assert.equal(p.side, null);
  assert.deepEqual(p.standing, {});
});

test('a saved side stays when it is playable; anything else is unset, so the game asks', () => {
  assert.equal(mergeProgress({ side: 'compact' }, 1).side, 'compact');
  assert.equal(mergeProgress({ side: 'hegemony' }, 1).side, 'hegemony');
  for (const side of ['bloom', 'rogue', 'Compact', 7, null, undefined, {}]) assert.equal(mergeProgress({ side }, 1).side, null, String(side));
  assert.equal(mergeProgress({}, 1).side, null);
  assert.equal(mergeProgress(null, 1).side, null);
});

test('standing is repaired: whole points of at least 0 for known sides, none for zero', () => {
  const standing = { compact: { points: 12.7 }, hegemony: { points: -3 }, bloom: { points: 40 }, rogue: { points: 5 } };
  assert.deepEqual(mergeProgress({ standing }, 1).standing, { compact: { points: 12 } });
  assert.deepEqual(mergeProgress({ standing: { compact: { points: NaN }, hegemony: { points: 0 } } }, 1).standing, {});
  assert.deepEqual(mergeProgress({ standing: { compact: 5, hegemony: { points: '9' } } }, 1).standing, {});
  assert.deepEqual(mergeProgress({ standing: 'lots' }, 1).standing, {});
  assert.deepEqual(mergeProgress({ standing: { hegemony: { points: 31 } } }, 1).standing, { hegemony: { points: 31 } });
});

test('a save from before sides keeps everything it owns, and gains no side and no standing', () => {
  const old = {
    credits: 900, best: 4000, shipSeed: 5, ship: 'gunship',
    fleet: { wayfarer: { tracks: { hull: 3 }, secondarySlots: 2, moduleSlots: 1 }, gunship: { tracks: { plating: 4 }, secondarySlots: 1, moduleSlots: 1 } },
    mastery: { gunship: { points: 12, perks: ['b'] } }, items: { pulse: 2, rail: 1 }, stock: { repairkit: 2 }, defeated: { dart: 3 }, elites: {},
  };
  const merged = mergeProgress(old, 1);
  const without = (p) => { const { side, standing, ...rest } = p; return rest; };
  assert.deepEqual(without(merged), without(mergeProgress({ ...old, side: 'compact', standing: { compact: { points: 4 } } }, 1)));
  assert.equal(merged.credits, 900);
  assert.equal(merged.ship, 'gunship');
  assert.equal(merged.fleet.gunship.tracks.plating, 4);
  assert.deepEqual(merged.mastery.gunship, { points: 12, perks: ['b'] });
  assert.equal(merged.side, null);
  assert.deepEqual(merged.standing, {});
});

test('a reset keeps the side and its standing, as it keeps mastery: neither was bought', () => {
  const p = { ...startingProgress(7), credits: 500, side: 'hegemony', standing: { hegemony: { points: 22 }, compact: { points: 3 } } };
  const reset = resetProgress(p, 2);
  assert.equal(reset.credits, 0);
  assert.equal(reset.side, 'hegemony');
  assert.deepEqual(reset.standing, p.standing);
  assert.notEqual(reset.standing, p.standing, 'a copy, not the same record');
});

test('choosing a side is free and changeable; an unplayable or unknown side changes nothing', () => {
  const p = { ...startingProgress(7), credits: 300 };
  const compact = chooseSide(p, 'compact');
  assert.equal(compact.side, 'compact');
  assert.equal(compact.credits, 300);
  assert.equal(p.side, null, 'the record passed in is not changed');
  assert.equal(chooseSide(compact, 'hegemony').side, 'hegemony');
  assert.equal(chooseSide(compact, 'compact'), compact);
  assert.equal(chooseSide(compact, 'bloom'), compact);
  assert.equal(chooseSide(compact, 'rogue'), compact);
});

test('switching keeps the standing of the side you left', () => {
  const p = { ...startingProgress(7), side: 'compact', standing: { compact: { points: 40 } } };
  const switched = chooseSide(p, 'hegemony');
  assert.equal(standingOf(switched, 'compact'), 40);
  assert.equal(standingOf(switched, 'hegemony'), 0);
});
