// Mastery: the ranks a ship's points reach, the two perks each rank offers, choosing between them, how a save's
// mastery is repaired, and the chosen perks folded into the ship record (shipStats).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_SHIP, RANKS, SHIPS, SHIP_IDS, choosePerk, mergeProgress, perksOf, rankOf, resetProgress, shipStats, startingProgress, SHARED_SHIPS } from '../src/sim/progress.js';

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

/** Progress owning ship `id` (and the Wayfarer) with `points` of mastery on it and `perks` chosen. */
function mastered(id, points, perks) {
  return mergeProgress({ fleet: { wayfarer: {}, [id]: {} }, ship: id, mastery: { [id]: { points, perks } } }, 0);
}

test('ranks at 10, 30 and 60 mastery', () => {
  assert.deepEqual(RANKS, [10, 30, 60]);
  for (const [points, rank] of [[0, 0], [9, 0], [10, 1], [29, 1], [30, 2], [59, 2], [60, 3], [999, 3]]) assert.equal(rankOf(points), rank, `${points}`);
});

test('every ship has three ranks of two perks, each with a rule, a gain and a cost', () => {
  const ids = new Set();
  for (const id of SHIP_IDS) {
    const ranks = SHIPS[id].perks;
    if (!SHARED_SHIPS.includes(id) && ranks.length === 0) continue; // a side ship's perks come with its second PR
    assert.equal(ranks.length, RANKS.length, id);
    for (const pair of ranks) {
      assert.equal(pair.length, 2, id);
      for (const p of pair) {
        assert.ok(p.name && p.rule, `${id} ${p.id} is named and has a rule`);
        assert.ok(p.gain.length > 0, `${id} ${p.id} has a gain`);
        assert.ok(p.cost.length > 0, `${id} ${p.id} has a cost`);
        assert.ok(!ids.has(p.id), `${p.id} is unique`);
        ids.add(p.id);
      }
    }
  }
  assert.equal(ids.size, 42); // six shared ships' and the Ironclad's
});

test('every perk effect names a field of the ship record, of its kind', () => {
  for (const id of SHIP_IDS) {
    for (const p of SHIPS[id].perks.flat()) {
      for (const [path, op, value] of [...p.gain, ...p.cost]) {
        const field = path.split('.').reduce((o, k) => (o !== null && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : undefined), shipStats(startingProgress(0), id));
        assert.ok(['mul', 'add', 'set'].includes(op), `${p.id} ${path}: op ${op}`);
        const kind = typeof field;
        assert.ok(kind === 'number' || kind === 'boolean', `${p.id}: ${path} is a number or a flag`);
        assert.equal(typeof value, op === 'set' ? kind : 'number', `${p.id}: ${path}'s value`);
        if (op !== 'set') assert.equal(kind, 'number', `${p.id}: ${path} is a number to ${op}`);
      }
    }
  }
});

test('mergeMastery fills perks for the ranks a PR 1 save reached', () => {
  const p = mergeProgress({ fleet: { wayfarer: {}, gunship: {} }, mastery: { gunship: { points: 35 }, wayfarer: { points: 4 } } }, 0);
  assert.deepEqual(p.mastery, { gunship: { points: 35, perks: ['a', 'a'] }, wayfarer: { points: 4, perks: [] } });
});

test('mergeMastery repairs garbage, keeps known ships only, and merging twice changes nothing', () => {
  const p = mergeProgress({
    mastery: { gunship: { points: 30.7, perks: ['b', 'x', 'b', 'b'] }, nightjar: { points: 61, perks: 'bb' }, tender: { points: 50 }, mattock: 'x', interceptor: { points: -3, perks: ['b'] } },
  }, 0);
  assert.deepEqual(p.mastery, { gunship: { points: 30, perks: ['b', 'a'] }, nightjar: { points: 61, perks: ['a', 'a', 'a'] } });
  assert.deepEqual(mergeProgress(p, 0), p);
});

test('choosePerk swaps a reached rank, and refuses anything else', () => {
  const p = mastered('gunship', 30, ['a', 'a']);
  const q = choosePerk(p, 'gunship', 2, 'b');
  assert.deepEqual(q.mastery.gunship, { points: 30, perks: ['a', 'b'] });
  assert.deepEqual(p.mastery.gunship.perks, ['a', 'a'], 'the record passed in is never changed');
  assert.equal(choosePerk(q, 'gunship', 2, 'b'), q, 'already chosen');
  assert.equal(choosePerk(p, 'gunship', 3, 'b'), p, 'rank 3 not reached');
  assert.equal(choosePerk(p, 'gunship', 0, 'b'), p, 'no rank 0');
  assert.equal(choosePerk(p, 'gunship', 1, 'c'), p, 'no perk c');
  assert.equal(choosePerk(p, 'tender', 1, 'b'), p, 'unknown ship');
  assert.equal(choosePerk(p, 'mattock', 1, 'b'), p, 'no mastery on it');
  assert.deepEqual(perksOf(q, 'gunship'), ['a', 'b']);
  assert.deepEqual(perksOf(q, 'mattock'), []);
});

test('shipStats folds in the chosen perks', () => {
  const ballast = shipStats(mastered('wayfarer', 10, ['a']));
  close(ballast.hull, 1.1, 'Ballast: hull');
  close(ballast.speed, 0.95, 'Ballast: speed');
  const trim = shipStats(mastered('wayfarer', 10, ['b']));
  close(trim.speed, 1.05, 'Trim: speed');
  close(trim.turn, 1.05, 'Trim: turn');
  close(trim.hull, 0.9, 'Trim: hull');
  const nightjar = shipStats(mastered('nightjar', 30, ['a', 'a']));
  assert.equal(nightjar.cloak.shade.window, 4, 'Ambusher: the window');
  close(nightjar.damage, 0.95, 'Ambusher: primary damage');
  close(nightjar.cloak.time, 1, 'Deep shade: +1 s');
  close(nightjar.cloak.cooldown, 0.5 * 1.2, 'Deep shade: on top of Shade');
  assert.equal(shipStats(mastered('wayfarer', 60, ['a', 'a', 'b'])).warpRepair, 0.45, 'Field kit');
  assert.equal(shipStats(mastered('wayfarer', 60, ['a', 'a', 'a'])).warpRepair, 0.3, 'Patchwork');
  assert.equal(BASE_SHIP.warpRepair, 0.3, "the stock Wayfarer's Patchwork");
  assert.equal(shipStats(startingProgress(0), 'gunship').warpRepair, 0.2, 'any other ship');
  close(shipStats(mastered('tendership', 10, ['a'])).modules.run, 1.25 * 1.25, 'Long shift stacks with Relay');
});

test("an unowned ship's perks do not apply, and a reset keeps points and perks", () => {
  const p = mastered('gunship', 10, ['a']);
  const reset = resetProgress(p, 9);
  assert.deepEqual(reset.mastery, p.mastery);
  assert.equal(shipStats(reset, 'gunship').shield, SHIPS.gunship.shield, 'not owned since the reset: its base');
  close(shipStats(p, 'gunship').shield, SHIPS.gunship.shield * 1.15, 'Ablative while owned');
});
