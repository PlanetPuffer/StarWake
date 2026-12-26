// What weak hands win of the fleet battle (the fleet war design, §8: about three in ten), over a sample big enough to tell; the
// other hands, and how the three stand to each other, are battlemodel.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flyBattle } from './battlepilots.js';

// Weak hands win three battles in ten: of eight they win none one time in seventeen, by luck alone, so what they win is
// counted over the first WEAK seeds a side, where a share outside a tenth to a half is luck about once in a hundred.
const WEAK = 20, SIDES = ['compact', 'hegemony'];
const battles = (hands, side, n) => Array.from({ length: n }, (_, i) => flyBattle({ hands, side, seed: i + 1 }));
const margin = (rs) => rs.reduce((sum, r) => sum + r.margin, 0) / rs.length;
const flown = Object.fromEntries(SIDES.map((side) => [side, battles('weak', side, WEAK)]));

for (const side of SIDES) test(`weak hands win some of their battles for the ${side} and no more than half: a tenth to a half`, (t) => {
  const all = flown[side], won = all.filter((r) => r.margin > 0).length;
  t.diagnostic(`weak won ${won} of ${all.length}, margin ${margin(all).toFixed(3)}`);
  for (const r of all) assert.ok(r.over && r.length > 3 * 60, `in ${(r.length / 60).toFixed(1)} min`);
  assert.ok(won >= all.length / 10 && won <= all.length / 2, `weak won ${won} of ${all.length}`);
});

test('weak hands do better than nobody at the stick of the same battle (the same mates, the same rival squadron), for either navy', (t) => {
  for (const side of SIDES) {
    const idle = battles('idle', side, 6), weak = flown[side].slice(0, 6);
    t.diagnostic(`${side}: idle ${margin(idle).toFixed(3)}, weak ${margin(weak).toFixed(3)}`);
    assert.ok(margin(weak) > margin(idle) + 0.03, `${side}: idle ${margin(idle).toFixed(3)}, weak ${margin(weak).toFixed(3)}`);
  }
});
