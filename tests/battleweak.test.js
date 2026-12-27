// What weak hands win of the fleet battle (the fleet war design, §8: about three in ten), over a sample big enough to tell; the
// other hands, and how the three stand to each other, are battlemodel.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flyBattle } from './battlepilots.js';
import { sample } from './sample.js';

// Weak hands win three battles in ten: of eight they win none one time in seventeen, by luck alone, so what they win is
// counted over the first WEAK seeds a side, where a share outside an eighth to a half is luck less than once in a hundred.
const WEAK = 20, IDLE = 10, SIDES = ['compact', 'hegemony'];
const battles = (hands, n) => sample(hands, SIDES.flatMap((side) => Array.from({ length: n }, (_, i) => ({ side, seed: i + 1 }))), ({ side, seed }) => {
  const { margin, over, length } = flyBattle({ hands, side, seed });
  return { side, seed, margin, over, length };
});
const margin = (rs) => rs.reduce((sum, r) => sum + r.margin, 0) / rs.length, won = (rs) => rs.filter((r) => r.margin > 0).length;
const flown = { weak: battles('weak', WEAK), idle: battles('idle', IDLE) };

test('weak hands win some of their battles and no more than half: an eighth to a half', (t) => {
  const weak = flown.weak();
  t.diagnostic(`weak won ${won(weak)} of ${weak.length}, margin ${margin(weak).toFixed(3)}`);
  t.diagnostic(`by side: ${SIDES.map((side) => `${side} ${won(weak.filter((r) => r.side === side))}`).join(', ')} of ${WEAK} each`);
  for (const r of weak) assert.ok(r.over && r.length > 3 * 60, `in ${(r.length / 60).toFixed(1)} min`);
  assert.ok(won(weak) >= weak.length / 8 && won(weak) <= weak.length / 2, `weak won ${won(weak)} of ${weak.length}`);
});

test('weak hands win more than nobody at the stick of the same battles (the same mates, the same rival squadron)', (t) => {
  const idle = flown.idle(), weak = flown.weak(), same = weak.filter((r) => r.seed <= IDLE);
  t.diagnostic(`idle won ${won(idle)}, ${margin(idle).toFixed(3)}; weak ${won(same)}, ${margin(same).toFixed(3)}, of ${idle.length}`);
  assert.ok(won(same) > won(idle) && margin(same) > margin(idle));
});
