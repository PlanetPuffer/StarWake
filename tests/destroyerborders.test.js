// A wave with a navy's destroyer in it is no harder than the wave it took the place of: the guard on what one weighs (src/sim/run.js
// WAVE_WEIGHT), as the curve's bands price the wave without it (curvekit.js) and say nothing of it. The same sector with and without,
// the one wave flown alone, in its own space and where the Bloom comes too. tests/tools/destroyersectors.mjs flies whole sectors.
// What its own fire lands a second is held closer, in tests/destroyersectorfights.test.js: a Hegemony's of double harm fails there, not here.
// The ratio is of the sums over four blocks of seeds, from 1, 1001, 2001 and 3001: one block alone reads 1.05 or 0.78 of the same destroyer
// beside the Bloom, where the four together read 0.98, and 1.15 of one of double harm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './sample.js';
import { flySector, sectorSim, wavesWithIt } from './destroyersectorkit.js';

const MOST = 1.1, PAIRS = 40, LIMIT = 240; // the most of it over the wave without; pairs for each hand in a block; seconds a wave is flown for at most
const BLOCKS = [1, 1001, 2001, 3001];
const WHERE = { 'the Hegemony': { navy: 'hegemony' }, 'the Compact': { navy: 'compact' }, 'the Compact beside the Bloom': { navy: 'compact', beside: 'bloom' } };

/** The first PAIRS seeds of each block and hand whose sector 8 has a wave with a destroyer in it, and that wave. */
function pairsOf(where) {
  const pairs = [];
  for (const hands of ['average', 'good']) for (const from of BLOCKS) for (let seed = from, n = 0; n < PAIRS; seed++) {
    const [w] = wavesWithIt(sectorSim({ ...where, number: 8, seed, destroyers: true }));
    if (w === undefined) continue;
    n++;
    pairs.push({ seed, hands, w });
  }
  return pairs;
}

for (const [name, where] of Object.entries(WHERE)) {
  const flown = sample(name, pairsOf(where), ({ seed, hands, w }) => [true, false].map((destroyers) => {
    const { harm, time } = flySector({ ...where, number: 8, seed, destroyers, hands, from: w, until: w, limit: LIMIT }).waves[w];
    return { harm, time };
  }));
  test(`${name}: at sector 8 a destroyer's wave costs no more hull or time than the wave without it`, () => {
    const pairs = flown();
    for (const what of ['harm', 'time']) {
      const [one, without] = [0, 1].map((i) => pairs.reduce((sum, p) => sum + p[i][what], 0));
      assert.ok(one <= MOST * without, `${what}: ${(one / without).toFixed(2)} of the wave without`);
    }
  });
}
