// What weak hands win of the fleet battle (the fleet war design, §8: about three in ten), over a sample big enough to tell; the
// other hands, and how the three stand to each other, are battlemodel.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flyBattle } from './battlepilots.js';

// Weak hands win three battles in ten: of eight they win none one time in seventeen, by luck alone, so what they win is
// counted over the first WEAK seeds a side, where a share outside an eighth to a half is luck less than once in a hundred.
const WEAK = 20;

test('weak hands win some of their battles and no more than half: an eighth to a half', (t) => {
  const flown = ['compact', 'hegemony'].flatMap((side) => Array.from({ length: WEAK }, (_, i) => flyBattle({ hands: 'weak', side, seed: i + 1 }))), won = flown.filter((r) => r.margin > 0).length;
  t.diagnostic(`weak won ${won} of ${flown.length}, margin ${(flown.reduce((sum, r) => sum + r.margin, 0) / flown.length).toFixed(3)}`);
  t.diagnostic(`by side: ${['compact', 'hegemony'].map((side, k) => `${side} ${flown.slice(k * WEAK, (k + 1) * WEAK).filter((r) => r.margin > 0).length}`).join(', ')} of ${WEAK} each`);
  for (const r of flown) assert.ok(r.over && r.length > 3 * 60, `in ${(r.length / 60).toFixed(1)} min`);
  assert.ok(won >= flown.length / 8 && won <= flown.length / 2, `weak won ${won} of ${flown.length}`);
});
