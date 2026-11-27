// Rank perks (the rank perks design): one table of what each titled rank brings while you fly for its side, the
// parts built now live, the parts waiting on a system listed as coming, and the ship record carrying them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALLY_ELITE_LIFT, NO_PERKS, RANKS, SYSTEMS, comingWith, sidePerks, rankPerks } from '../src/sim/ranks.js';
import { eliteOdds, planWing } from '../src/sim/wing.js';
import { createRng } from '../src/core/rng.js';
import { createSim } from '../src/sim/world.js';
import { createRun, sectorOptions } from '../src/sim/run.js';

const NONE_TAKEN = { callsigns: [], spots: [] };
import { RANK_TITLES, SIDE_IDS, STANDING_RANKS } from '../src/sim/sides.js';
import { mergeProgress, shipStats, startingProgress } from '../src/sim/progress.js';

const flying = (side, points) => ({ ...startingProgress(3), side, standing: points > 0 ? { [side]: { points } } : {} });

test('one row a rank, 1 to 10, with its title, threshold and a perk of one or more parts, each with its text', () => {
  assert.equal(RANKS.length, 10);
  RANKS.forEach((r, i) => {
    assert.equal(r.rank, i + 1);
    assert.equal(r.title, RANK_TITLES[i + 1]);
    assert.equal(r.at, STANDING_RANKS[i]);
    assert.ok(r.parts.length > 0, `rank ${r.rank}`);
    for (const p of r.parts) {
      assert.ok(typeof p.text === 'string' && p.text.length > 10, `rank ${r.rank}`);
      assert.ok(p.needs === null || Object.hasOwn(SYSTEMS, p.needs), `rank ${r.rank}: ${p.needs}`);
      assert.ok(Object.keys(p.effect).length > 0, `rank ${r.rank}`);
    }
  });
});

test('the parts built now: ranks 1, 2, 5 (its discount), 6 (its paint) and 7; the rest wait on their systems', () => {
  const live = RANKS.flatMap((r) => r.parts.filter((p) => comingWith(p) === null).map((p) => `${r.rank}:${Object.keys(p.effect).join()}`));
  assert.deepEqual(live, ['1:allyElites', '2:aboard', '5:aboard', '6:dress', '7:routeExtra']);
  for (const r of RANKS) for (const p of r.parts) if (comingWith(p)) assert.equal(SYSTEMS[p.needs].built, false);
  assert.equal(comingWith(RANKS[2].parts[0]), 'the squadron');
});

test('a rank brings every live perk up to it; a later value replaces an earlier one; none before rank 1', () => {
  assert.deepEqual(rankPerks(0), NO_PERKS);
  assert.ok(rankPerks(1).allyElites > 0);
  assert.equal(rankPerks(1).aboard, 0);
  assert.equal(rankPerks(2).aboard, 0.1);
  assert.equal(rankPerks(4).aboard, 0.1);
  assert.equal(rankPerks(5).aboard, 0.2); // Major's 20% in all, not 30%
  assert.equal(rankPerks(5).dress, false);
  assert.equal(rankPerks(6).dress, true);
  assert.equal(rankPerks(6).routeExtra, 0);
  assert.equal(rankPerks(7).routeExtra, 1);
  assert.deepEqual(rankPerks(10), rankPerks(7), 'ranks 8 to 10 wait on their systems');
});

test('a waiting part brings nothing until its system is built', () => {
  const keys = new Set(RANKS.flatMap((r) => r.parts.filter((p) => comingWith(p)).flatMap((p) => Object.keys(p.effect))));
  for (const k of keys) assert.ok(!Object.hasOwn(rankPerks(10), k), k);
});

test('no perk touches your own ship: no part edits its damage, hull or shield', () => {
  const OWN = ['hull', 'shield', 'damage', 'fireRate', 'kinds'];
  for (const r of RANKS) for (const p of r.parts) for (const k of Object.keys(p.effect)) assert.ok(!OWN.includes(k), `rank ${r.rank}: ${k}`);
  for (const side of SIDE_IDS) {
    const plain = shipStats(flying(side, 0)), top = shipStats(flying(side, 999));
    for (const k of ['hull', 'shield', 'damage', 'fireRate', 'speed']) assert.equal(top[k], plain[k], `${side} ${k}`);
    assert.deepEqual(top.kinds, plain.kinds);
  }
});

test('perks are the flown side\'s only: kept with its standing while you fly for the other, none unaligned', () => {
  const p = { ...flying('compact', 260), standing: { compact: { points: 260 }, hegemony: { points: 12 } } };
  assert.deepEqual(sidePerks(p, 'compact'), rankPerks(7));
  assert.deepEqual(sidePerks(p, 'hegemony'), rankPerks(1));
  assert.deepEqual(sidePerks(p, null), NO_PERKS);
  assert.equal(shipStats(p).rank, 7);
  assert.deepEqual(shipStats(p).perks, rankPerks(7));
  const switched = { ...p, side: 'hegemony' };
  assert.equal(shipStats(switched).rank, 1);
  assert.deepEqual(shipStats(switched).perks, rankPerks(1));
  assert.deepEqual(shipStats({ ...p, side: null }).perks, NO_PERKS);
  assert.equal(shipStats({ ...p, side: null }).rank, 0);
});

test('an older save needs nothing: its standing reads its rank, the new ranks above 150 included', () => {
  const saved = { side: 'hegemony', standing: { hegemony: { points: 104 }, compact: { points: 320 } } };
  const p = mergeProgress(saved, 1);
  assert.deepEqual(p.standing, saved.standing, 'standing is unchanged');
  assert.equal(shipStats(p).rank, 4);
  assert.equal(shipStats({ ...p, side: 'compact' }).rank, 8);
});

// ---- Rank 1: your wingmen are more often elites ----

test("Corporal lifts the wing's elite odds a step, and its cap with them", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} vs ${b}`);
  near(eliteOdds(1, ALLY_ELITE_LIFT), eliteOdds(1) + ALLY_ELITE_LIFT);
  near(eliteOdds(20, ALLY_ELITE_LIFT), eliteOdds(20) + ALLY_ELITE_LIFT);
  near(eliteOdds(3, 0), eliteOdds(3));
});

test("an arrival planned with the lift is elite as often as the lifted odds say, and draws the same stream", () => {
  let elite = 0;
  const n = 4000;
  for (let i = 0; i < n; i++) if (planWing(createRng(i).fork('wing'), createRng(i).fork('wing kits'), 2, 3, NONE_TAKEN, null, ALLY_ELITE_LIFT)[0].kit) elite++;
  assert.ok(Math.abs(elite / n - eliteOdds(3, ALLY_ELITE_LIFT)) < 0.03, `${elite / n}`);
  const a = createRng(4).fork('wing'), b = createRng(4).fork('wing');
  planWing(a, createRng(4).fork('k'), 2, 3, NONE_TAKEN, false, ALLY_ELITE_LIFT);
  planWing(b, createRng(4).fork('k'), 2, 3, NONE_TAKEN, false);
  assert.equal(a.next(), b.next(), 'the lift draws nothing more');
});

test("a front line's wing and a beacon's roll at your rank's odds flying for your side", () => {
  const territory = { kind: 'yours', sides: ['hegemony'], wing: 3 };
  const count = (points) => {
    const ship = shipStats(flying('compact', points));
    let n = 0;
    for (let seed = 0; seed < 120; seed++) {
      const sim = createSim({ ...sectorOptions({ ...createRun(seed, [], 'wayfarer', 'compact'), sector: 3, twist: null, territory }), ship });
      if (sim.wing.some((w) => w.kit)) n++;
    }
    return n;
  };
  const recruit = count(0), corporal = count(10);
  assert.ok(corporal > recruit, `${corporal} elite wings at Corporal against ${recruit} as a Recruit`);
  const beacon = (points) => {
    const ship = shipStats(flying('compact', points));
    let n = 0;
    for (let seed = 0; seed < 200; seed++) if (createSim({ seed, environment: 'belt', ship }).callWing().length === 1) n++;
    return n;
  };
  assert.ok(beacon(10) > beacon(0));
});
