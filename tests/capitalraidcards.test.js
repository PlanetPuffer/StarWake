// Capital raids on the route (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §2 and "Built: PR 2"):
// rare, solo, in a rival's space held by a side with a capital ship (today only the Compact), from CAPITAL_RAID_FROM,
// at most CAPITAL_RAIDS_MOST a run and one card of a draw; drawn on a stream of their own; a raid card has no twist;
// the run carries it into the sector; and crippling one counts as a boss downed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceRun, createRun, masteryGained, routeCards, sectorOptions } from '../src/sim/run.js';
import { CAPITALS, CAPITAL_RAIDS_MOST, CAPITAL_RAID_FROM, raidCard } from '../src/sim/capitalraid.js';
import { createRng } from '../src/core/rng.js';
import { SOLO } from '../src/sim/sectormix.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { capitalPay } from '../src/sim/bosspay.js';
import { DT, controls } from './simkit.js';
import { breakPart, partsOf, raidSector, watch } from './capitalkit.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';

const left = () => ({ score: 0, kills: 0, defeated: {}, elites: {}, chips: 0, stowed: {}, bounty: 0, rescue: 0, cleared: true, ship: { warpRepair: 0 }, plan: { environment: 'belt' }, player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 } });

/** Every card of `side`'s runs over seeds 1–`seeds` at sector `k` (the cards for k + 1), with `raids` met so far. */
function cardsAt(side, k, { seeds = 300, raids = 0 } = {}) {
  const out = [];
  for (let seed = 1; seed <= seeds; seed++) out.push(routeCards({ ...createRun(seed, [], 'wayfarer', side), sector: k - 1, capitalRaids: raids }));
  return out;
}

test('only the Compact flies a capital ship today, so only its rivals meet a raid', () => {
  assert.deepEqual(CAPITALS, { compact: 'meridian' });
  assert.equal(raidCard(createRng(1), { k: 9, territory: { kind: 'rival', sides: ['hegemony'] }, planet: false, raids: 0 }), null, 'a side without one has none');
});

test(`a raid card is a rival's solo space held by the Compact, from sector ${CAPITAL_RAID_FROM}, never a planet's, and rare`, () => {
  for (const side of ['compact', 'hegemony', null]) {
    for (let k = 2; k <= 12; k++) {
      const draws = cardsAt(side, k, { seeds: 120 });
      const cards = draws.flat(), raids = cards.filter((c) => c.capital);
      for (const c of raids) {
        assert.equal(c.capital, 'meridian');
        assert.equal(c.mix.kind, 'solo', 'a raid is a solo sector, never a squadron attack');
        assert.deepEqual([c.territory.kind, c.territory.sides], ['rival', ['compact']]);
        assert.equal(c.planet, false);
        assert.equal(c.twist, null, 'a raid card has no twist');
      }
      for (const draw of draws) assert.ok(draw.filter((c) => c.capital).length <= 1, 'one card of a draw at most');
      if (k < CAPITAL_RAID_FROM || side === 'compact') assert.equal(raids.length, 0, `${side} sector ${k}`);
      else {
        const share = raids.length / cards.length;
        assert.ok(share > 0.01 && share < 0.12, `${side} sector ${k}: ${share.toFixed(3)} of cards`);
      }
    }
  }
});

test("a squadron's attack into the Compact's space never holds a raid, whatever the roll", () => {
  const compact = { kind: 'rival', sides: ['compact'] };
  const attack = { kind: 'squadron', role: 'attack', wing: 3 };
  for (let seed = 1; seed <= 200; seed++) {
    assert.equal(raidCard(createRng(seed), { k: 9, mix: attack, territory: compact, planet: false, raids: 0 }), null);
  }
  assert.ok(Array.from({ length: 200 }, (_, i) => raidCard(createRng(i + 1), { k: 9, mix: SOLO, territory: compact, planet: false, raids: 0 })).some(Boolean));
});

test(`a run meets at most ${CAPITAL_RAIDS_MOST}`, () => {
  assert.equal(cardsAt('hegemony', 8, { raids: CAPITAL_RAIDS_MOST }).flat().filter((c) => c.capital).length, 0);
  assert.ok(cardsAt('hegemony', 8, { raids: CAPITAL_RAIDS_MOST - 1 }).flat().some((c) => c.capital));
});

test('the raid changes nothing else on the cards: drawn on a stream of its own', () => {
  const strip = (draw) => draw.map(({ capital, twist, ...rest }) => rest);
  const none = cardsAt('hegemony', 8, { raids: CAPITAL_RAIDS_MOST }), some = cardsAt('hegemony', 8);
  assert.deepEqual(some.map(strip), none.map(strip));
  for (let i = 0; i < some.length; i++) {
    some[i].forEach((c, j) => { if (!c.capital) assert.equal(c.twist, none[i][j].twist); });
  }
});

test('a warp carries the raid into the run and the sector; the count of them goes up', () => {
  const draw = cardsAt('hegemony', 8).find((d) => d.some((c) => c.capital));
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
});

test('crippling it with your fire counts it defeated, a boss downed for mastery (and standing); the debug key does not', () => {
  const sim = raidSector();
  watch(sim, CAPITAL_ARRIVAL + 1);
  const cap = sim.capitals[0];
  for (const e of partsOf(cap, 'emitter')) breakPart(sim, e);
  for (const p of [...partsOf(cap, 'pdturret'), ...partsOf(cap, 'bay')]) if (p.alive) breakPart(sim, p);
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
  assert.deepEqual(f.parts.map((p) => p.role), ['pdturret', 'bay', 'engine', 'emitter']);
  for (const p of f.parts) assert.ok(p.name && p.description, p.role);
});
