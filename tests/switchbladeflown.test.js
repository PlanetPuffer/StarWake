// What the Switchblade's wings are worth flown well (docs/superpowers/specs/2026-12-23-switchblade-design.md, §2); its bands in
// the difficulty model are switchbladebands.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './sample.js';
import { flySector } from './wingskit.js';

// Flown in the sim by an average hand (wingskit.js), the same sectors each way: `node tests/tools/switchblade.mjs` measures it at length.
// 48 seeds: over 240 diving costs a tenth less than sitting open, and a few bad fights hide that: with six, a change that hardly touched it turned the result over.
const flown = Object.fromEntries(['plain', 'dive', 'camp'].map((way) => [way, sample(way, [4, 8, 12].flatMap((n) => Array.from({ length: 48 }, (_, i) => ({ n, seed: i + 1 }))), ({ n, seed }) => flySector(way, 'average', n, seed, { level: 5, seconds: 90 }))]));
test('a pilot who dives in, opens up and runs folded beats one who never minds the wings, and one who sits slow and open', (t) => {
  const { plain, dive, camp } = Object.fromEntries(['plain', 'dive', 'camp'].map((way) => {
    const sum = { kills: 0, taken: 0, dealt: 0, time: 0 };
    for (const r of flown[way]()) for (const k in sum) sum[k] += r[k];
    t.diagnostic(`${way}: ${((60 * sum.kills) / sum.time).toFixed(2)} kills a minute, ${(sum.taken / sum.dealt).toFixed(3)} taken for each point dealt`);
    return [way, { kills: sum.kills / sum.time, cost: sum.taken / sum.dealt }];
  }));
  assert.ok(dive.kills > plain.kills && dive.cost < plain.cost, 'diving beats never minding them');
  assert.ok(dive.kills > camp.kills && dive.cost < camp.cost, 'diving beats sitting slow and open');
});
