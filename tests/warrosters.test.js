// The war's two rosters stay manned through duels (the squadron duel design, §5), in the war's model (tests/warkit.js).
// Apart from warpace.test.js, as its sample is large: one of 60 players moves a figure by about 0.3 between samples
// (its standard deviation over ten), which is as much as the limits leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORDINARY, STRONG, WEAK, rosters } from './warkit.js';

const PLAYERS = 240;

test('duels leave both rosters manned over a war, at weak, ordinary and strong play (the squadron duel design, §5)', (t) => {
  for (const [name, play] of [['weak', WEAK], ['ordinary', ORDINARY], ['strong', STRONG]]) {
    const r = rosters(play, PLAYERS), pair = (x, f = (v) => v.toFixed(2)) => x.map(f).join(' / '), share = (v) => `${(100 * v).toFixed(1)}%`;
    t.diagnostic(`${name}: fit after 10 ${pair(r.after10)}, after 30 ${pair(r.after30)}; under four fit ${pair(r.short, share)}; deaths a run ${pair(r.deaths)}; veterans after 10 ${pair(r.veterans10)}, after 30 ${pair(r.veterans30)}; duels a run ${(r.duels / r.runs).toFixed(2)} (yours / theirs); rivals fit under five, under two, none ${r.thin.map(share).join(', ')}`);
    for (const n of [...r.after10, ...r.after30]) assert.ok(n >= 5.5, `${name}: ${n} fit`);
    assert.ok(r.short[0] <= 0.01, `${name}: yours short in ${r.short[0]}`);
    assert.ok(r.short[1] <= 0.2, `${name}: theirs short in ${r.short[1]}`);
    assert.ok(r.deaths[0] <= 0.3 && r.deaths[1] <= 0.45, `${name}: deaths ${r.deaths}`);
  }
});
