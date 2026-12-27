// Any ship can win against a great walker (the owner's rule), flown by walkerkit.js's scripted hands. The limits on how hard it is:
// walkerbalance.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHIP_IDS } from '../src/sim/progress.js';
import { GROUNDS, biomesOf, fightWalker } from './walkerkit.js';

for (const walker of ['siege', 'keep', 'gantry']) test(`any ship can bring the ${walker} down: flown well, each wins at least half its fights`, () => {
  for (const ship of SHIP_IDS) {
    let won = 0;
    for (let i = 0; i < 12; i++) {
      const biome = biomesOf(walker)[i % 2], turn = i >> 1, seeds = GROUNDS[biome];
      won += fightWalker({ who: 'good', sector: 8, biome, seed: seeds[turn % seeds.length], turn, ship, walker }).won;
    }
    assert.ok(won >= 6, `${ship}: ${won} of 12`);
  }
});
