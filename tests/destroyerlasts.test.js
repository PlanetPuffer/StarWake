// How long the two navies' destroyers last, alone against one pilot in sector 8 (docs/superpowers/specs/2026-12-31-destroyers-design.md section 2):
// an average hand 20 to 40 s, a good one 12 to 25, with the stock gun from the first hit, once they shoot at it and not at its drones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { duel } from './destroyerduel.js';

const SEEDS = Array.from({ length: 8 }, (_, i) => i + 1), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const navy of ['hegemony', 'compact']) {
  const fly = (hands) => SEEDS.map((seed) => duel({ navy, hands, seed }));
  test(`${navy}: an average hand needs 20 to 40 s, and shoots a part off it first in half its fights or more`, () => {
    const all = fly('average'), took = mean(all.map((r) => r.took));
    assert.ok(all.every((r) => r.down) && took >= 20 && took <= 40, `${took.toFixed(1)} s`);
    assert.ok(all.filter((r) => r.off.length).length >= SEEDS.length / 2);
  });
  test(`${navy}: a good hand needs 12 to 25 s, and a weak one's time, over its aim of 45 to 75, grows no worse`, () => {
    const good = mean(fly('good').map((r) => r.took)), weak = mean(fly('weak').map((r) => r.took));
    assert.ok(good >= 12 && good <= 25, `good ${good.toFixed(1)} s`);
    assert.ok(weak <= 150, `weak ${weak.toFixed(1)} s, a guard against worse and not the aim`);
  });
}
