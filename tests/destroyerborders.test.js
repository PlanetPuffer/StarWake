// A wave with a navy's destroyer in it is no harder than the wave it took the place of: the guard on what one weighs (src/sim/run.js
// WAVE_WEIGHT), as the curve's bands price the wave without it (curvekit.js) and say nothing of it. The same sector with and without,
// the one wave flown alone, in its own space and where the Bloom comes too. tests/tools/destroyersectors.mjs flies whole sectors.
// What its own fire lands a second is held closer, in tests/destroyersectorfights.test.js: a Hegemony's of double harm fails there, not here.
// Over the seeds from 1, 1001, 2001 and 3001 the harm is 0.67 0.57 0.59 0.55 for the Hegemony's, 0.90 0.77 0.72 1.06 for the Compact's and
// 1.05 0.78 0.79 1.08 beside the Bloom; with a destroyer of double harm 0.81 0.72 0.75 0.67, 1.13 1.00 0.93 1.41 and 1.33 0.94 0.97 1.36.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flySector, sectorSim, wavesWithIt } from './destroyersectorkit.js';

const MOST = 1.1, PAIRS = 40, LIMIT = 240; // the most of it over the wave without; pairs for each hand; seconds a wave is flown for at most
const WHERE = { 'the Hegemony': { navy: 'hegemony' }, 'the Compact': { navy: 'compact' }, 'the Compact beside the Bloom': { navy: 'compact', beside: 'bloom' } };

for (const [name, where] of Object.entries(WHERE)) test(`${name}: at sector 8 a destroyer's wave costs no more hull or time than the wave without it`, () => {
  const all = { harm: [0, 0], time: [0, 0] };
  for (const hands of ['average', 'good']) for (let seed = 1, pairs = 0; pairs < PAIRS; seed++) {
    const of = { ...where, number: 8, seed }, [w] = wavesWithIt(sectorSim({ ...of, destroyers: true }));
    if (w === undefined) continue;
    pairs++;
    for (const destroyers of [true, false]) {
      const wave = flySector({ ...of, destroyers, hands, from: w, until: w, limit: LIMIT }).waves[w];
      for (const what of ['harm', 'time']) all[what][destroyers ? 0 : 1] += wave[what];
    }
  }
  for (const [what, [one, without]] of Object.entries(all)) assert.ok(one <= MOST * without, `${what}: ${(one / without).toFixed(2)} of the wave without`);
});
