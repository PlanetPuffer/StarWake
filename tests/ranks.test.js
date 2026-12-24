// Rank perks (the rank perks design): one table of what each titled rank brings while you fly for its side, the
// parts built now live, the parts waiting on a system listed as coming, and the ship record carrying them.
import { WHOLE_PERKS } from '../src/sim/capitalstate.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALLY_ELITE_LIFT, NO_PERKS, RANKS, SYSTEMS, comingWith, rankPerks } from '../src/sim/ranks.js';
import { eliteOdds, planWing } from '../src/sim/wing.js';
import { createRng } from '../src/core/rng.js';
import { createSim } from '../src/sim/world.js';
import { advanceRun, createRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { wornPalette } from '../src/gen/palettes.js';
import { playerLook } from '../src/gen/playerlook.js';
import { REARM_PRICE, hullPointPrice, landingFactor, rearmPrice } from '../src/sim/landing.js';

import { RANK_TITLES, SIDE_IDS, STANDING_RANKS } from '../src/sim/sides.js';
import { halfAt } from '../src/gen/shipplan.js';
import { SHIPS, mergeProgress, shipStats, startingProgress } from '../src/sim/progress.js';

const NONE_TAKEN = { callsigns: [], spots: [] };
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

test("the parts built now: ranks 1 to 7, and the fleet battle's and the squadron's at 8, 9 and 10; only the rivals' waits", () => {
  const live = RANKS.flatMap((r) => r.parts.filter((p) => comingWith(p) === null).map((p) => `${r.rank}:${Object.keys(p.effect).join()}`));
  assert.deepEqual(live, ['1:allyElites', '2:aboard', '3:squadSlots', '4:recovery,rookies', '5:aboard', '5:changeFee', '6:squadTier', '6:dress', '7:routeExtra', '8:extraSquads', '9:squadSlots', '9:bomberHull', '10:mates', '10:squadLeader']);
  for (const r of RANKS) for (const p of r.parts) if (comingWith(p)) assert.equal(SYSTEMS[p.needs].built, false);
  assert.equal(comingWith(RANKS[2].parts[0]), null, 'the squadron is built');
  assert.equal(comingWith(RANKS[9].parts[2]), 'rival pilots');
});

test('a rank brings every live perk up to it; a later value replaces an earlier one; none before rank 1', () => {
  assert.deepEqual(rankPerks(0), NO_PERKS);
  assert.ok(rankPerks(1).allyElites > 0);
  assert.equal(rankPerks(1).aboard, 0);
  assert.equal(rankPerks(2).aboard, 0.1);
  assert.equal(rankPerks(4).aboard, 0.1);
  assert.equal(rankPerks(5).aboard, 0.2); // Major's 20% in all, not 30%
  assert.equal(rankPerks(5).dress, false);
  assert.equal(rankPerks(4).changeFee, true);
  assert.equal(rankPerks(5).changeFee, false);
  assert.equal(rankPerks(6).dress, true);
  assert.equal(rankPerks(6).routeExtra, 0);
  assert.equal(rankPerks(7).routeExtra, 1);
  assert.equal(rankPerks(3).recovery, 0);
  assert.equal(rankPerks(3).rookies, 'rookie');
  assert.equal(rankPerks(4).recovery, 1);
  assert.equal(rankPerks(4).rookies, 'regular');
  assert.equal(rankPerks(5).squadTier, 'rookie');
  assert.equal(rankPerks(6).squadTier, 'regular');
  assert.equal(rankPerks(8).extraSquads, 1);
  assert.equal(rankPerks(9).bomberHull, 1.25);
  assert.equal(rankPerks(10).squadLeader, 'elite');
  for (const [rank, slots] of [[0, 2], [2, 2], [3, 3], [8, 3], [9, 4], [10, 4]]) assert.equal(rankPerks(rank).squadSlots, slots, `rank ${rank}'s squadron slots`);
  assert.equal(rankPerks(9).mates, 'rookie', 'below Grand Marshal a mate flies at their own tier');
  assert.equal(rankPerks(10).mates, 'veteran');
  assert.ok(!Object.hasOwn(rankPerks(10), 'known'), 'the rivals wait');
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

test("perks are the flown side's only: kept with its standing while you fly for the other, none unaligned", () => {
  const p = { ...flying('compact', 260), standing: { compact: { points: 260 }, hegemony: { points: 12 } } };
  assert.deepEqual(shipStats(p).perks, rankPerks(7));
  assert.deepEqual(shipStats({ ...p, side: 'hegemony' }).perks, rankPerks(1));
  assert.deepEqual(shipStats({ ...p, side: 'compact' }).perks, rankPerks(7), 'switching back finds them');
  assert.deepEqual(shipStats({ ...p, side: null }).perks, NO_PERKS);
});

test('an older save needs nothing: its standing reads its rank, the new ranks above 150 included', () => {
  const saved = { side: 'hegemony', standing: { hegemony: { points: 104 }, compact: { points: 320 } } };
  const p = mergeProgress(saved, 1);
  assert.deepEqual(p.standing, saved.standing, 'standing is unchanged');
  assert.deepEqual(shipStats(p).perks, rankPerks(4));
  assert.deepEqual(shipStats({ ...p, side: 'compact' }).perks, rankPerks(8));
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

// The owner's call (after the ranks build found an elite arrival, half as many ships, made the perk cost a little): an
// elite that comes only because of the rank's lift keeps the arrival's count. The ordinary roll halves it as before.
test("an elite arrival that came of the rank's lift keeps its count, every wingman kitted; the ordinary roll's still halves it", () => {
  const seen = { halved: 0, kept: 0, plain: 0 };
  for (let i = 0; i < 2000; i++) {
    const roll = createRng(i).fork('wing').next(), base = eliteOdds(3), lifted = eliteOdds(3, ALLY_ELITE_LIFT);
    const specs = planWing(createRng(i).fork('wing'), createRng(i).fork('wing kits'), 4, 3, NONE_TAKEN, null, ALLY_ELITE_LIFT);
    if (roll < base) {
      seen.halved++;
      assert.equal(specs.length, 2, `seed ${i}: the ordinary elite roll`);
    } else if (roll < lifted) {
      seen.kept++;
      assert.equal(specs.length, 4, `seed ${i}: the rank's elite`);
    } else {
      seen.plain++;
      assert.equal(specs.length, 4);
    }
    assert.ok(specs.every((s) => Boolean(s.kit) === roll < lifted), `seed ${i}`);
    assert.deepEqual(planWing(createRng(i).fork('wing'), createRng(i).fork('wing kits'), 4, 3, NONE_TAKEN, true, ALLY_ELITE_LIFT).length, 2, 'a forced elite arrival halves');
  }
  assert.ok(seen.kept > 100 && seen.halved > 400, JSON.stringify(seen));
});

test("a squadron's wing and a beacon's roll at your rank's odds flying for your side", () => {
  const territory = { kind: 'yours', sides: ['hegemony'] }, mix = { kind: 'squadron', role: 'defence', wing: 3 };
  const count = (points) => {
    const ship = shipStats(flying('compact', points));
    let n = 0;
    for (let seed = 0; seed < 120; seed++) {
      const sim = createSim({ ...sectorOptions({ ...createRun(seed, [], 'wayfarer', 'compact'), sector: 3, twist: null, territory, mix }), ship });
      if (sim.wing.some((w) => w.kit)) n++;
    }
    return n;
  };
  const recruit = count(0), corporal = count(10);
  assert.ok(corporal > recruit, `${corporal} elite wings at Corporal against ${recruit} as a Recruit`);
  const beacon = (points) => {
    const ship = shipStats(flying('compact', points));
    let n = 0;
    for (let seed = 0; seed < 200; seed++) if (createSim({ seed, environment: 'belt', ship }).callWing().some((w) => w.kit)) n++;
    return n;
  };
  assert.ok(beacon(10) > beacon(0));
});

// ---- Ranks 2 and 5: costs aboard ----

test('Sergeant takes 10% off repair and rearm aboard, Major 20% in all', () => {
  const sim = (points) => ({ sector: 5, landings: 2, yours: WHOLE_PERKS, ship: shipStats(flying('compact', points)), player: { dmg: { hullMax: 120 } } });
  const factor = landingFactor(5, 2);
  for (const [points, off] of [[0, 0], [10, 0], [30, 0.1], [149, 0.1], [150, 0.2], [400, 0.2]]) {
    assert.equal(rearmPrice(sim(points)), Math.round(REARM_PRICE * factor * (1 - off)), `${points}`);
    assert.ok(Math.abs(hullPointPrice(sim(points)) - hullPointPrice(sim(0)) * (1 - off)) < 1e-9, `${points}`);
  }
});

// ---- Rank 6: dress paint and a personal marking (a look only) ----

test("a Colonel's ships wear the side's dress paint: polished, with its marking colour, drawn as the worn paint is", () => {
  for (const side of SIDE_IDS) {
    const a = createRng(11), b = createRng(11);
    const worn = wornPalette(a, side), dress = wornPalette(b, side, false, true);
    assert.equal(a.next(), b.next(), 'the dress draws what the worn paint draws');
    assert.equal(dress.finish, 'clean');
    assert.equal(worn.finish, 'worn');
    assert.ok(Number.isInteger(dress.mark) && dress.mark !== dress.accent && dress.mark !== dress.body, side);
    assert.notEqual(dress.body, worn.body);
    assert.equal(dress.glow, worn.glow, 'the engines burn as the side\'s do');
  }
  assert.notDeepEqual(wornPalette(createRng(1), 'compact', false, true), wornPalette(createRng(1), 'hegemony', false, true));
});

test("a Colonel's ship carries a personal marking in its marking paint; below Colonel, none, and the ship is otherwise the same", () => {
  for (const side of SIDE_IDS) {
    const below = playerLook(shipStats(flying(side, 199)), null), colonel = playerLook(shipStats(flying(side, 200)), null);
    const marks = colonel.plan.parts.filter((p) => p.material === 'mark');
    assert.ok(marks.length >= 1 && marks.length <= 2, `${side}: ${marks.length}`);
    assert.equal(below.plan.parts.filter((p) => p.material === 'mark').length, 0);
    assert.deepEqual(colonel.plan.parts.filter((p) => p.material !== 'mark'), below.plan.parts);
    assert.equal(colonel.plan.radius, below.plan.radius);
    assert.equal(colonel.palette.finish, 'clean');
    assert.equal(below.palette.finish, 'worn');
  }
});

test("the marking is the pilot's own: the same on every launch of a ship, and varied between pilots", () => {
  const look = (seed) => playerLook(shipStats({ ...flying('compact', 300), shipSeed: seed }), null).plan.parts.filter((p) => p.material === 'mark');
  assert.deepEqual(look(5), look(5));
  const seen = new Set(Array.from({ length: 12 }, (_, i) => JSON.stringify(look(i).map((p) => [p.pos[2].toFixed(3), p.size[2].toFixed(3)]))));
  assert.ok(seen.size > 1);
});

test('a bar a finished nemesis is painted on your ship: six at most, on its left, clear of what stands there, and it is otherwise the same', () => {
  const bars = (look) => look.plan.parts.filter((p) => p.material === 'bar');
  // The Bloom's growth may cover a whole wing: twenty of its ships, and three of each navy's.
  const drawn = [...SIDE_IDS.flatMap((side) => [1, 2, 3].map((seed) => [side, seed])), ...Array.from({ length: 20 }, (_, i) => ['bloom', i + 1])];
  for (const id of Object.keys(SHIPS)) for (const [side, seed] of drawn) {
    const ship = { ...shipStats({ ...flying(side === 'bloom' ? 'compact' : side, 0), shipSeed: seed }), side, id }, plain = playerLook({ ...ship, bars: 0 }, null);
    assert.equal(bars(plain).length, 0);
    for (const n of [1, 6]) {
      const look = playerLook({ ...ship, bars: n }, null), on = bars(look), at = `${id} ${side} ${seed}`;
      assert.equal(on.length, n, at);
      assert.deepEqual(look.plan.parts.filter((p) => p.material !== 'bar'), plain.plan.parts, at);
      assert.equal(look.plan.radius, plain.plan.radius);
      assert.deepEqual(look.palette, plain.palette);
      assert.ok(on.every((p) => Math.hypot(...p.pos) < look.plan.radius), `${at}: on the ship`);
      const hull = look.plan.parts.find((p) => p.kind === 'hull');
      assert.ok(on.every((p) => p.pos[0] !== 0 || halfAt(hull, p.pos[2])[0] >= p.size[0] / 2 - 0.01), `${at}: no wider than the hull there`);
      assert.ok(on.every((p) => p.size[2] >= 0.03), `${at}: ${on[0].size[2]} deep`);
      for (let i = 1; i < n; i++) assert.ok(on[i].pos[2] - on[i - 1].pos[2] > on[i].size[2] * 1.2, `${at}: apart`);
    }
  }
  assert.equal(shipStats({ ...flying('compact', 0), war: { ...flying('compact', 0).war, beaten: [{}, {}] } }).bars, 2);
});

test('the dress is yours alone: a Colonel\'s wingmen wear the worn ally paint', () => {
  const sim = createSim({ seed: 3, environment: 'belt', ship: shipStats(flying('compact', 300)) });
  const [w] = sim.callWing({ elite: false });
  assert.equal(w.palette.finish, 'worn');
  assert.equal(sim.player.palette.finish, 'clean');
  assert.ok(sim.player.plan.parts.some((p) => p.material === 'mark'));
});

// ---- Rank 7: an extra route choice in your own territory ----

/** A Compact run in sector `s` of seed `seed`, held by `kind` (your own territory a squadron's defence, the rest solo). */
const runIn = (seed, s, kind) => ({
  ...createRun(seed, [], 'wayfarer', 'compact'), sector: s, territory: { kind, sides: ['hegemony'] },
  mix: kind === 'yours' ? { kind: 'squadron', role: 'defence', wing: 3 } : { kind: 'solo' },
});

test("a Brigadier in their own territory gets one more route card; every other card is drawn as it was", () => {
  const brigadier = rankPerks(7), colonel = rankPerks(6);
  for (let seed = 0; seed < 40; seed++) {
    const run = runIn(seed, 2 + (seed % 8), 'yours');
    const plain = routeCards(run, colonel), more = routeCards(run, brigadier);
    assert.equal(more.length, plain.length + 1, `seed ${seed}`);
    assert.deepEqual(more.slice(0, plain.length), plain, `seed ${seed}: the others are unchanged`);
    assert.deepEqual(routeCards(run), plain, 'no perks is a Recruit\'s draw');
    const extra = more.at(-1);
    assert.equal(extra.index, plain.length);
    assert.ok(!plain.some((c) => c.environment === extra.environment), `seed ${seed}: a fresh environment`);
    assert.ok(!plain.some((c) => c.sectorSeed === extra.sectorSeed));
    assert.deepEqual(routeCards(run, brigadier), more, 'seeded: the same each time');
  }
});

test("outside your own territory a Brigadier's route is anyone's", () => {
  for (const kind of ['rival', 'border', 'open']) for (let seed = 0; seed < 10; seed++) {
    const run = runIn(seed, 6, kind);
    assert.deepEqual(routeCards(run, rankPerks(10)), routeCards(run), `${kind} ${seed}`);
  }
});

test("the extra card flies like any other", () => {
  const run = runIn(3, 5, 'yours'), sim = createSim(sectorOptions(run));
  const extra = routeCards(run, rankPerks(7)).at(-1);
  const next = advanceRun(run, sim, extra);
  assert.equal(next.sector, 6);
  assert.equal(next.sectorSeed, extra.sectorSeed);
  assert.deepEqual(next.territory, extra.territory);
  assert.deepEqual(next.mix, extra.mix, 'with its own mix');
});

test("Major's ship change aboard has no flat fee; below Major the fee is whole (Sergeant's cut is repair and rearm only)", async () => {
  const { aboard } = await import('./landingkit.js');
  const { buy } = await import('../src/sim/progress.js');
  const { SWAP_FEE, repairQuote, swapQuote } = await import('../src/sim/landing.js');
  const { sim } = aboard();
  sim.player.dmg.hull = sim.player.dmg.hullMax - 30;
  const owner = (points) => buy({ ...flying('compact', points), credits: 1e6 }, { kind: 'ship', id: 'gunship' }).progress;
  const run = createRun(7, [], 'wayfarer', 'compact');
  const quote = (points) => {
    const p = owner(points);
    sim.ship = shipStats(p);
    return { swap: swapQuote(run, sim, p, 'gunship').price, repair: repairQuote(run, sim, p).toFull };
  };
  for (const points of [0, 30, 149]) {
    const q = quote(points);
    assert.equal(q.swap, q.repair + SWAP_FEE, `${points}: the leaving ship's repair (cut from Sergeant) and the whole fee`);
  }
  const major = quote(150);
  assert.equal(major.swap, major.repair, 'a Major pays the repair alone');
});
