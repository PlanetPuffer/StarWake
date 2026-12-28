// How hard the story's first three missions are (tests/storykit.js flies them whole, alone, in a Wayfarer with pulse blasters): harder
// with each chapter, and hard for an average pilot, as the owner asked ("it shouldn't be a simple match"); a good one wins most, and
// one who does nothing or flies off loses. The targets, of 20, average / good / weak: 12 to 14 / 17 up / 4 to 7; 10 to 12 / 16 up /
// 3 to 6; 8 to 10 / 15 up / 2 to 4. A sample here is a few fights a sector, so its limits are wider; the measured figures are in
// docs/superpowers/specs/2026-12-27-standoff-design.md and the story design. For more: tests/tools/storyfight.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sample } from './sample.js';
import { flyStory } from './storykit.js';

/** Each chapter's first two sectors, and the shares its pilots may win: `[least, most]`. */
const CHAPTERS = [
  { chapter: 1, sectors: [3, 5], average: [0.45, 0.85], good: [0.8, 1], weak: [0.05, 0.45] },
  { chapter: 2, sectors: [4, 6], average: [0.3, 0.75], good: [0.75, 1], weak: [0, 0.4] },
  { chapter: 3, sectors: [5, 7], average: [0.25, 0.65], good: [0.7, 1], weak: [0, 0.3] },
];
const SEEDS = 20;

for (const { chapter, sectors, ...limits } of CHAPTERS) {
  const keys = [...Object.keys(limits).flatMap((hands) => sectors.flatMap((number) => Array.from({ length: SEEDS }, (_, i) => ({ chapter, hands, number, seed: 201 + i })))),
    ...['idle', 'far'].flatMap((hands) => sectors.flatMap((number) => [1, 2, 3].map((seed) => ({ chapter, hands, number, seed }))))];
  const flown = sample(`chapter ${chapter}`, keys, (key) => flyStory(key).won), won = (hands) => { const of = flown().filter((_, i) => keys[i].hands === hands); return of.filter(Boolean).length / of.length; };
  for (const [hands, [least, most]] of Object.entries(limits)) test(`chapter ${chapter}: ${hands === 'average' ? 'an' : 'a'} ${hands} pilot wins ${20 * least} to ${20 * most} of 20`, (t) => {
    t.diagnostic(`${(20 * won(hands)).toFixed(1)} of 20`);
    assert.ok(won(hands) >= least && won(hands) <= most, `${(20 * won(hands)).toFixed(1)} of 20`);
  });
  test(`chapter ${chapter}: doing nothing loses, and so does flying off`, () => assert.deepEqual([won('idle'), won('far')], [0, 0]));
}
