// Win rates by pilot (the fleet war design, §8): strong about 70%, average 50 to 55, weak 30, against the rival's named
// squadron, over 24 battles a side each (tests/tools/fleetwar.mjs; the figures are in the spec's "Built"). The suite
// flies a sample, the first seeds a side, and holds what a sample can: no walkover and none over at once, strong
// play ahead of average and average of weak; what share weak hands win takes more battles to tell (tests/battleweak.test.js). Strong
// play wins about seven in ten since the capital far behind calls an extra wave (extrawave.js), so it is flown over eight seeds:
// luck alone would still take a rate of seven in ten under five in eight about one time in six (at three in four, one in twelve).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flyBattle } from './battlepilots.js';
import { sample } from './sample.js';

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const said = (r) => `${(r.length / 60).toFixed(2)} min, margin ${r.margin.toFixed(3)}`;
const SAMPLE = [1, 2, 3, 4, 5, 6, 7, 8];
const flown = ['strong', 'average', 'weak'].map((hands) => sample(hands, ['compact', 'hegemony'].flatMap((side) => SAMPLE.map((seed) => ({ side, seed }))), ({ side, seed }) => {
  const { margin, over, length } = flyBattle({ hands, side, seed });
  return { margin, over, length };
}));

test('win rates by pilot, a sample: strong wins, average about half of them, weak do worse, none in under three minutes', (t) => {
  const [strong, average, weak] = flown.map((runs) => runs());
  const won = (rs) => rs.filter((r) => r.margin > 0).length;
  for (const [name, rs] of [['strong', strong], ['average', average], ['weak', weak]]) {
    t.diagnostic(`${name} won ${won(rs)} of ${rs.length}: ${rs.map(said).join('; ')}`);
    for (const r of rs) assert.ok(r.over && r.length > 3 * 60, `${name} in ${(r.length / 60).toFixed(1)} min`);
  }
  const share = (rs) => won(rs) / rs.length;
  assert.ok(share(strong) >= 5 / 8, `strong won ${won(strong)} of ${strong.length}`);
  assert.ok(share(average) >= 2 / 8 && share(average) <= 6 / 8, `average won ${won(average)} of ${average.length}`);
  assert.ok(mean(strong.map((r) => r.margin)) > mean(average.map((r) => r.margin)) && mean(average.map((r) => r.margin)) > mean(weak.map((r) => r.margin)));
});
