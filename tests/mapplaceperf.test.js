// The war map comes up with the warp screen in one go: finding a spot for a route's choices (warmap.js choose) may take 15 ms
// at the very most, five choices on the smallest map with the line at an end included.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choose } from '../src/ui/warmap.js';
import { card, flown, textWidth } from './warmapkit.js';

const LIMIT = 15;
test(`no warp takes more than ${LIMIT} ms to place its choices, five of them on a small map included`, () => {
  const fifth = [card({ territory: { kind: 'open', sides: ['rogue'] }, planet: true, biome: 'ocean' })];
  let worst = 0, where = '';
  for (const side of ['compact', 'hegemony', 'bloom', null]) for (const line of [-95, 95]) for (const [w, h] of [[343, 457], [560, 360]]) for (let seed = 1; seed <= 12; seed++) {
    for (const v of flown({ seed, side, line, w, h, extra: seed % 2, more: fifth })) {
      let ms = v.ms;
      for (let i = 0; i < 6 && ms > worst; i++) { // the least of a few goes: what else the machine does is not ours
        const at = performance.now();
        choose(v.cards, v.L, v, textWidth);
        ms = Math.min(ms, performance.now() - at);
      }
      if (ms > worst) [worst, where] = [ms, `${side} ${line} ${w}x${h} seed ${seed} sector ${v.sector}`];
    }
  }
  assert.ok(worst < LIMIT, `${worst.toFixed(1)} ms: ${where}`);
  console.log(`worst ${worst.toFixed(1)} ms: ${where}`);
});
