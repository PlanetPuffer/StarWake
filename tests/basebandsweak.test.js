// The rest of tests/basebands.test.js, beside it so that neither file takes long: the weak pilot, and the ships and guns everyone has.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHIPS } from '../src/sim/progress.js';
import { usualAt } from './basefightkit.js';
import { flyBaseFight } from './basepilots.js';

test('a weak pilot with the usual base wins about half (50 in 100) over sectors 5, 8 and 12', () => {
  const won = [5, 8, 12].flatMap((sector) => Array.from({ length: 10 }, (_, i) => flyBaseFight({ hands: 'weak', sector, seed: 101 + i, base: usualAt(sector) }).won)).filter(Boolean).length;
  assert.ok(won >= 14, `${won} of 30`);
});

test('any stock ship with any first gun wins with the usual base (80 in 100), a good pilot at the stick', () => {
  const GUNS = ['pulse', 'scatter', 'rail'], lost = [];
  let n = 0;
  for (const hull of Object.keys(SHIPS)) for (const gun of GUNS) for (const sector of [5, 8]) {
    n++;
    if (!flyBaseFight({ hands: 'good', sector, seed: 100 + n, base: usualAt(sector), hull, gun, level: 1 }).won) lost.push(`${hull} ${gun} at ${sector}`);
  }
  assert.ok(lost.length <= 0.2 * n, `lost ${lost.length} of ${n}: ${lost.join(', ')}`);
});
