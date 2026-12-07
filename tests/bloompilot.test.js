// Flying for the Bloom (the creature expansion, §5; PR 4a): its route, its waves and what it never meets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { CREATURE_ROLES, planWaves } from '../src/sim/run.js';
import { fillTerritory } from '../src/sim/territory.js';
import { drawMix } from '../src/sim/sectormix.js';
import { createSim } from '../src/sim/world.js';
import { mergeProgress, shipStats } from '../src/sim/progress.js';

const plan = (seed, s, held, you) => planWaves(createRng(seed).fork('waves'), s, 'nebula', {
  territory: held, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), you,
});

test("a Bloom pilot's waves bring no creatures: the field's creatures are its own, and nothing else in the waves changes", () => {
  let dropped = 0;
  for (const slot of ['rival1', 'rival2', 'open']) {
    const held = fillTerritory(slot, 'bloom', 'compact');
    for (let seed = 1; seed <= 12; seed++) {
      const theirs = plan(seed, 12, held, null), yours = plan(seed, 12, held, 'bloom');
      assert.equal(yours.length, theirs.length, 'as many waves');
      yours.forEach((groups, w) => {
        assert.ok(!groups.some((g) => CREATURE_ROLES.has(g.role)), `${slot} seed ${seed}: no creature in wave ${w}`);
        const raiders = theirs[w].filter((g) => !CREATURE_ROLES.has(g.role));
        assert.deepEqual(groups, raiders, 'the same raiders, in the same order: the creatures left out, their room not filled');
        dropped += theirs[w].length - raiders.length;
      });
    }
  }
  assert.ok(dropped > 0, 'the fields had creatures to leave out');
});

test('a Bloom pilot meets the navies\' space, their border and open space; never a squadron, objective or fleet battle; never Bloom space', () => {
  assert.deepEqual(['rival1', 'rival2', 'border', 'open'].map((slot) => fillTerritory(slot, 'bloom', 'compact')), [
    { kind: 'rival', sides: ['compact'] }, { kind: 'rival', sides: ['hegemony'] }, { kind: 'border', sides: ['compact', 'hegemony'] }, { kind: 'open', sides: ['rogue'] },
  ]);
  for (let seed = 1; seed <= 200; seed++) for (const line of [-3, 0, 3]) assert.equal(drawMix(createRng(seed), 'bloom', 9, line).kind, 'solo');
});

test('no distress call comes to a Bloom pilot: the Bloom flies no freighters', () => {
  const ship = (side) => shipStats(mergeProgress({ side }, 0));
  const sector = { number: 6, boss: 'carrier', planet: false, territory: fillTerritory('open', 'bloom', 'compact') };
  const sim = (side) => createSim({ seed: 3, environment: 'belt', ship: ship(side), sector });
  assert.equal(sim('bloom').callDistress(), null);
  assert.ok(sim('compact').callDistress(), 'a navy pilot gets one');
});
