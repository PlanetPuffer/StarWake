// Capital raids on the route (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §2 and "Built: PR 2"):
// rare, solo, in a rival's space held by a side with a capital ship (the Compact's Meridian, the Hegemony's Bastion;
// an unaligned pilot meets only the Meridian, see "Built: PR 3"), from CAPITAL_RAID_FROM,
// at most CAPITAL_RAIDS_MOST a run and one card of a draw; and in the Bloom's own space always, the Hive-ark (the
// Hive-ark design, "Built: in every Bloom sector"); drawn on a stream of their own; a raid card has no twist;
// the run carries it into the sector; and crippling one counts as a boss downed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceRun, createRun, masteryGained, routeCards, sectorOptions } from '../src/sim/run.js';
import { CAPITALS, CAPITAL_RAIDS_MOST, CAPITAL_RAID_FROM, CAPITAL_RAID_ODDS, UNALIGNED_MEETS, raidCapital, raidCard } from '../src/sim/capitalraid.js';
import { createRng } from '../src/core/rng.js';
import { SOLO } from '../src/sim/sectormix.js';
import { bloomHeld, fillTerritory } from '../src/sim/territory.js';
import { rankPerks } from '../src/sim/ranks.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { capitalPay } from '../src/sim/bosspay.js';
import { DT, controls } from './simkit.js';
import { fell, partsOf, raidSector, watch } from './capitalkit.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';

const left = () => ({ score: 0, kills: 0, defeated: {}, elites: {}, sideDefeats: {}, chips: 0, stowed: {}, bounty: 0, rescue: 0, cleared: true, ship: { warpRepair: 0 }, plan: { environment: 'belt' }, player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 } });

/** Every card of `side`'s runs over seeds 1–`seeds` at sector `k` (the cards for k + 1), with `raids` met so far. */
function cardsAt(side, k, { seeds = 300, raids = 0 } = {}) {
  const out = [];
  for (let seed = 1; seed <= seeds; seed++) out.push(routeCards({ ...createRun(seed, [], 'wayfarer', side), sector: k - 1, capitalRaids: raids, rogueOffered: true })); // (rogue space goes by what else is dealt: roguecard.test.js)
  return out;
}

test('each playable side flies a capital ship of its own; a side without one (the rogues, the Bloom) holds no raid', () => {
  assert.deepEqual(CAPITALS, { compact: 'meridian', hegemony: 'bastion' });
  for (const side of ['rogue', 'bloom']) assert.equal(raidCard(createRng(1), { k: 9, mix: SOLO, territory: { kind: 'rival', sides: [side] }, planet: false, raids: 0 }), null, side);
});

test(`a raid card is a rival's solo space held by a side with a capital, from sector ${CAPITAL_RAID_FROM}, never a planet's, and rare`, () => {
  const met = { compact: new Set(), hegemony: new Set(), null: new Set() };
  for (const side of ['compact', 'hegemony', null]) {
    let all = 0, raided = 0; // from CAPITAL_RAID_FROM, pooled: a side pilot's battles (from sector 7) take some of the solo cards a raid comes on, so a sector's own sample is too small to hold its rarity
    for (let k = 2; k <= 12; k++) {
      const draws = cardsAt(side, k); // over the default seeds: at 120 a sector's share is a handful of raids, and noise (a defend's cards took 0.6% more of them)
      const cards = draws.flat(), raids = cards.filter((c) => c.capital);
      for (const c of raids) {
        const [holder] = c.territory.sides;
        assert.equal(c.capital, raidCapital(side, holder), 'the capital the pilot meets in the space');
        assert.equal(c.mix.kind, 'solo', 'a raid is a solo sector, never a squadron attack');
        assert.equal(c.territory.kind, 'rival');
        assert.notEqual(holder, side, "never your own side's");
        met[side].add(c.capital);
        assert.equal(c.planet, false);
        assert.equal(c.twist, null, 'a raid card has no twist');
      }
      for (const draw of draws) {
        const held = draw.filter((c) => c.capital);
        assert.ok(held.length <= 1 || held.every((c) => c.capital === 'hiveark'), "one navy's raid a draw at most, and none beside a Hive-ark");
        assert.ok(held.length < draw.length, 'a way on past every raid');
      }
      if (k < CAPITAL_RAID_FROM) assert.equal(raids.length, 0, `${side} sector ${k}`);
      else {
        // A raid is a solo card, so the special kinds' share comes out of its odds: with intercept (the objective
        // sectors' PR 3) and fleet battles (their PR 4) on the route a side pilot met one on 0.96% of the cards from
        // sector 8 to 15 (1.71% before the battles; 1.68% now squadron sectors are down to 30%), and a sector's 300
        // seeds read as few as 0.43%. Each sector holds
        // some, and the sectors pooled hold 0.5%, until raids claim their own share (backlog).
        const share = raids.length / cards.length;
        assert.ok(share > 0 && share < 0.12, `${side} sector ${k}: ${share.toFixed(3)} of cards`);
        all += cards.length;
        raided += raids.length;
      }
    }
    assert.ok(raided / all > 0.005,`${side}: ${(raided / all).toFixed(3)} of cards from sector ${CAPITAL_RAID_FROM}`);
  }
  assert.deepEqual([...met.compact].sort(), ['bastion', 'hiveark'], 'a Compact pilot meets the Bastion and the Hive-ark');
  assert.deepEqual([...met.hegemony].sort(), ['hiveark', 'meridian'], 'a Hegemony pilot the Meridian and the Hive-ark');
  assert.deepEqual([...met.null], ['meridian'], 'an unaligned pilot only the Meridian');
});

test("an unaligned pilot never meets the Bastion: no card in the Hegemony's space holds a raid for one, whatever the roll", () => {
  const hegemony = { kind: 'rival', sides: ['hegemony'] };
  assert.deepEqual([...UNALIGNED_MEETS], ['meridian']);
  assert.equal(raidCapital(null, 'hegemony'), null);
  assert.equal(raidCapital(undefined, 'hegemony'), null, 'no side given is unaligned');
  assert.equal(raidCapital('rogue', 'hegemony'), null, 'nor a side no player flies');
  assert.equal(raidCapital(null, 'compact'), 'meridian');
  assert.equal(raidCapital('compact', 'hegemony'), 'bastion');
  for (let seed = 1; seed <= 200; seed++) {
    assert.equal(raidCard(createRng(seed), { k: 9, mix: SOLO, side: null, territory: hegemony, planet: false, raids: 0 }), null);
  }
  assert.ok(Array.from({ length: 200 }, (_, i) => raidCard(createRng(i + 1), { k: 9, mix: SOLO, side: 'compact', territory: hegemony, planet: false, raids: 0 })).some(Boolean));
});

test("a squadron's attack or an escort into the Compact's space never holds a raid, whatever the roll: a raid is a solo sector", () => {
  const compact = { kind: 'rival', sides: ['compact'] };
  for (const mix of [{ kind: 'squadron', role: 'attack', wing: 3 }, { kind: 'escort', wing: 0 }, { kind: 'escort', wing: 2 }]) {
    for (let seed = 1; seed <= 200; seed++) {
      assert.equal(raidCard(createRng(seed), { k: 9, mix, territory: compact, planet: false, raids: 0 }), null, mix.kind);
    }
  }
  assert.ok(Array.from({ length: 200 }, (_, i) => raidCard(createRng(i + 1), { k: 9, mix: SOLO, territory: compact, planet: false, raids: 0 })).some(Boolean));
});

test(`a run meets at most ${CAPITAL_RAIDS_MOST}`, () => {
  const navys = (c) => c.capital && c.capital !== 'hiveark';
  const full = cardsAt('hegemony', 8, { raids: CAPITAL_RAIDS_MOST }).flat();
  assert.equal(full.filter(navys).length, 0);
  assert.ok(full.some((c) => c.capital === 'hiveark'), 'the Hive-ark is met still: it is none of them');
  assert.ok(cardsAt('hegemony', 8, { raids: CAPITAL_RAIDS_MOST - 1 }).flat().some(navys));
});

test(`the Bloom's own space holds the Hive-ark on every solo card without a planet from sector ${CAPITAL_RAID_FROM}, for a navy's pilot alone`, () => {
  // A Brigadier's run in their own space, whose extra card is one of them too, and one with every raid the navies allow.
  const perks = rankPerks(7);
  let arks = 0, extra = 0, twisted = 0;
  for (const side of ['compact', 'hegemony']) {
    for (let k = CAPITAL_RAID_FROM - 1; k <= 12; k++) {
      for (let seed = 1; seed <= 300; seed++) {
        const run = { ...createRun(seed, [], 'wayfarer', side), sector: k - 1, lastPlanet: k - 2, capitalRaids: seed % (CAPITAL_RAIDS_MOST + 1), territory: fillTerritory('yours', side, 'hegemony') };
        const count = routeCards(run).length, cards = routeCards(run, perks);
        for (const c of cards) {
          const bloom = bloomHeld(c.territory) && !c.planet && k >= CAPITAL_RAID_FROM;
          assert.equal(c.capital === 'hiveark', bloom, `${side} sector ${k} seed ${seed} card ${c.index}`);
          if (!bloom) { twisted += bloomHeld(c.territory) && c.twist !== null; continue; }
          assert.equal(c.mix.kind, 'solo');
          assert.equal(c.twist, null);
          arks++;
          extra += c.index >= count;
        }
        assert.ok(cards.some((c) => !c.capital), 'a way on past them');
      }
    }
  }
  assert.ok(arks > 300 && extra > 20 && twisted > 0, `${arks} arks, ${extra} on a rank's extra card, ${twisted} twisted incursions without one`);
  for (const side of ['bloom', null]) assert.ok(cardsAt(side, 9).flat().every((c) => c.capital !== 'hiveark'), `${side}: never its own ark, nor an unaligned pilot's`);
});

test("the navies' raids keep their odds, and give way to a Hive-ark on another card", () => {
  const compact = { k: 9, mix: SOLO, side: 'hegemony', territory: { kind: 'rival', sides: ['compact'] }, planet: false, raids: 0 }, n = 4000;
  let held = 0;
  for (let seed = 1; seed <= n; seed++) {
    held += raidCard(createRng(seed), compact) === 'meridian';
    assert.equal(raidCard(createRng(seed), { ...compact, drawn: true }), null);
  }
  assert.ok(Math.abs(held / n - CAPITAL_RAID_ODDS) < 0.03, `${held / n}`);
});

test("a draw's navy raid gives way to a Hive-ark beside it, and is never on a rank's extra card", () => {
  // Enough draws that some thirty navy cards could each have held a raid at CAPITAL_RAID_ODDS, either way.
  const perks = rankPerks(7), navys = (c) => c.territory.kind === 'rival' && !bloomHeld(c.territory) && c.mix.kind === 'solo' && !c.planet;
  let beside = 0, extra = 0;
  for (let seed = 1; seed <= 12000 && (beside < 30 || extra < 30); seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact'), sector: 9, lastPlanet: 8, territory: fillTerritory('yours', 'compact', 'hegemony') };
    const cards = routeCards(run, perks), own = cards.slice(0, -1); // a Brigadier's one card more, the last
    if (own.some((c) => c.capital === 'hiveark')) for (const c of own.filter(navys)) { beside++; assert.equal(c.capital, null, `seed ${seed}, beside an ark`); }
    if (navys(cards.at(-1))) { extra++; assert.equal(cards.at(-1).capital, null, `seed ${seed}, a rank's extra card`); }
  }
  assert.ok(beside >= 30 && extra >= 30, `${beside} beside an ark, ${extra} extra`);
});

test('the raid changes nothing else on the cards: drawn on a stream of its own', () => {
  const strip = (draw) => draw.map(({ capital, twist, ...rest }) => rest);
  const none = cardsAt('hegemony', 8, { raids: CAPITAL_RAIDS_MOST }), some = cardsAt('hegemony', 8);
  assert.deepEqual(some.map(strip), none.map(strip));
  for (let i = 0; i < some.length; i++) {
    some[i].forEach((c, j) => { if (!c.capital) assert.deepEqual([c.twist, c.territory], [none[i][j].twist, none[i][j].territory]); });
  }
});

test('a warp carries the raid into the run and the sector; the count of them goes up', () => {
  const draw = cardsAt('hegemony', 8).find((d) => d.some((c) => c.capital === 'meridian'));
  const card = draw.find((c) => c.capital);
  const run = { ...createRun(1, [], 'wayfarer', 'hegemony'), sector: 7 };
  const next = advanceRun(run, left(), card);
  assert.equal(next.capital, 'meridian');
  assert.equal(next.capitalRaids, 1);
  assert.equal(sectorOptions(next).sector.capital, 'meridian');
  const after = advanceRun(next, left(), { ...card, capital: null });
  assert.equal(after.capital, null);
  assert.equal(after.capitalRaids, 1);
  assert.equal(createRun(1).capitalRaids, 0);
  const ark = cardsAt('hegemony', 8).flat().find((c) => c.capital === 'hiveark');
  const met = advanceRun(run, left(), ark);
  assert.equal(met.capital, 'hiveark');
  assert.equal(met.capitalRaids, 0, "the Hive-ark is none of the navies' raids, so it never shuts them out");
});

test('crippling it with your fire counts it defeated, a boss downed for mastery (and standing); the debug key does not', () => {
  const sim = raidSector();
  watch(sim, CAPITAL_ARRIVAL + 1);
  const cap = sim.capitals[0];
  for (const s of [0, 1, 2]) fell(sim, cap, s);
  assert.equal(cap.crippled, true);
  assert.equal(sim.defeated.meridian, 1);
  const run = createRun(1);
  assert.equal(masteryGained(run, { ...sim, cleared: false }), 1, 'a boss downed');
  const debug = raidSector();
  watch(debug, CAPITAL_ARRIVAL + 1);
  debug.skipWave();
  debug.step(DT, controls(debug));
  assert.equal(debug.capitals[0].crippled, true);
  assert.equal(debug.defeated.meridian, undefined);
});

test("its Encounters entry: its parts, where it is found and what crippling it pays where it is first met", () => {
  const f = encounterFacts('meridian');
  assert.equal(f.section, 'Capital ships');
  assert.equal(f.found.from, CAPITAL_RAID_FROM);
  assert.equal(f.points, 10 * capitalPay(CAPITAL_RAID_FROM));
  assert.deepEqual(f.parts.map((p) => p.role), ['pdturret', 'bay', 'engine', 'emitter', 'firenode']);
  for (const p of f.parts) assert.ok(p.name && p.description, p.role);
  const b = encounterFacts('bastion');
  assert.equal(b.section, 'Capital ships');
  assert.equal(b.found.from, CAPITAL_RAID_FROM);
  assert.ok(b.found.places[0].includes('Hegemony'), b.found.places[0]);
  assert.deepEqual(b.parts.map((p) => p.role), ['pdturret', 'terracegun', 'bay', 'engine', 'firenode', 'coolant']);
  for (const p of b.parts) assert.ok(p.name && p.description, p.role);
  assert.ok(b.description.includes('door'), 'it says what its doors do');
});
