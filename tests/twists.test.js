import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TWISTS, TWIST_IDS, bountyFor, twistReward } from '../src/sim/twists.js';
import { advanceRun, createRun, endRun, foldLeg, mergeSummary, routeCards, sectorOptions } from '../src/sim/run.js';
import { startingProgress } from '../src/sim/progress.js';

/** A stand-in for a finished sector's (or leg's) sim: only the fields the run reads. */
const left = (over = {}) => ({
  score: 4000, kills: 5, cleared: true, chips: 0, bounty: 0, defeated: {}, plan: { environment: 'belt' },
  player: {
    dmg: { hull: 30, hullMax: 100, shield: 0 }, flight: { boost: 1 }, secondaries: [], selected: 0, modules: [], novaArmed: false,
  },
  ...over,
});
const card = { index: 0, sectorSeed: 9, environment: 'nebula', planet: false, biome: null, boss: 'carrier', twist: 'ambush' };

// ---- The twists and what they pay ----

test('the twists and their rewards', () => {
  assert.deepEqual(TWIST_IDS, ['ion', 'elite', 'bounty', 'salvage', 'ambush']);
  assert.deepEqual(TWIST_IDS.map((id) => TWISTS[id].name), ['ION STORM', 'ELITE WAVE', 'BOUNTY', 'SALVAGE FIELD', 'AMBUSH']);
  assert.deepEqual(TWIST_IDS.map((id) => TWISTS[id].reward), [0.4, 0.35, 0, 0, 0.25]);
});

test("a reward multiplies the sector's credits", () => {
  assert.equal(twistReward('ion', 600), 240);
  assert.equal(twistReward('elite', 601), 210);
  assert.equal(twistReward('salvage', 600), 0);
  assert.equal(twistReward(null, 600), 0);
  assert.equal(bountyFor(3), 400);
});

// ---- On the cards ----

test('twists come from sector 2, about one card in two, replayably', () => {
  let cards = 0, twisted = 0;
  const seen = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    assert.equal(createRun(seed).twist, null, 'sector 1 has no twist');
    for (let sector = 1; sector <= 5; sector++) {
      const run = { ...createRun(seed), sector, lastPlanet: 0 };
      const drawn = routeCards(run);
      assert.deepEqual(routeCards(run), drawn, 'the same run draws the same cards');
      for (const c of drawn) {
        cards++;
        if (c.twist === null) continue;
        assert.ok(TWIST_IDS.includes(c.twist), c.twist);
        twisted++;
        seen.add(c.twist);
      }
    }
  }
  assert.ok(twisted / cards > 0.4 && twisted / cards < 0.6, `${twisted} of ${cards}`);
  assert.equal(seen.size, TWIST_IDS.length, 'every twist comes up');
});

test("a run carries the sector's twist into the sim's sector", () => {
  const run = advanceRun(createRun(4), left(), card);
  assert.equal(run.twist, 'ambush');
  assert.equal(sectorOptions(run).sector.twist, 'ambush');
});

// ---- In the run's credits ----

test("advanceRun pays a cleared sector's twist reward once, from the whole sector", () => {
  const run = { ...createRun(4), sector: 3, twist: 'ion', sectorScore: 1000, score: 1000 };
  const next = advanceRun(run, left(), card);
  assert.equal(next.twistCredits, Math.floor(0.4 * (300 + 100)));
  assert.equal(next.sectorScore, 4000);
  assert.equal(advanceRun(run, left({ cleared: false }), card).twistCredits, 0, 'an uncleared sector pays no reward');
  const planet = foldLeg({ ...run, planet: true }, left({ score: 2500 }), 'surface');
  assert.equal(planet.twistCredits, 0, 'a leg pays no reward');
  assert.equal(advanceRun(planet, left(), card).twistCredits, Math.floor(0.4 * (300 + 100)), 'the reward counts every leg');
});

test('a bounty is kept whatever happens next', () => {
  const run = { ...createRun(4), sector: 3, twist: 'bounty', sectorScore: 1000, score: 1000 };
  assert.equal(foldLeg(run, left({ bounty: 300 }), 'surface').twistCredits, 300);
  assert.equal(advanceRun(run, left({ bounty: 300 }), card).twistCredits, 300);
  assert.equal(advanceRun(run, left({ bounty: 300, cleared: false }), card).twistCredits, 300);
});

test('endRun pays the twist credits', () => {
  const run = { ...createRun(4), sector: 3, twist: 'ion', sectorScore: 1000, score: 1000, twistCredits: 50 };
  const cleared = endRun(run, left({ bounty: 20 }), startingProgress(1)).summary;
  assert.equal(cleared.fromTwists, 50 + 20 + 160);
  assert.equal(cleared.credits, cleared.fromScore + cleared.fromSectors + cleared.fromChips + cleared.fromTwists);
  assert.equal(endRun(run, left({ bounty: 20, cleared: false }), startingProgress(1)).summary.fromTwists, 70);
  const saved = { ...cleared };
  delete saved.fromTwists;
  assert.equal(mergeSummary(saved).fromTwists, 0, 'a summary saved before twists reads 0');
  assert.equal(mergeSummary(cleared).fromTwists, cleared.fromTwists);
});
