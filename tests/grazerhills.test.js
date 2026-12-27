// A grazer never flies into a hill: a sample of the proof (tests/tools/grazerflight.mjs flies hundreds of planets), a pair
// over each kind of ground, with somebody passing over and with somebody close behind it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAZED, flyPair } from './grazerkit.js';

for (const biome of GRAZED) test(`a pair hugs the ground of a ${biome} world and never touches it`, (t) => {
  for (const [seed, how] of [[21, 'round'], [22, 'after']]) {
    const out = flyPair({ biome, seed, how, seconds: 25 }), gaps = out.gaps.sort((a, b) => a - b);
    t.diagnostic(`${biome} ${seed} ${how}: least room ${out.min.toFixed(1)}, half the time under ${gaps[gaps.length >> 1].toFixed(0)}`);
    assert.ok(gaps.length > 0, 'a pair came');
    assert.equal(out.lost, 0, out.at);
    assert.ok(out.min > 1, out.at);
    assert.ok(gaps[gaps.length >> 1] < 60, 'it keeps low');
  }
});
