// The lava country's ledges and cliffs are drawn where a ship meets them: what it strikes is not unseen, and the columns do not stand far out of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rockFit } from './tools/rockfit.mjs';

test('the rock of ledges and cliffs is drawn where the land is', () => {
  for (const seed of [5, 10]) {
    const { unseen, proud, kind } = rockFit(seed), told = (o, l) => `seed ${seed}, ${kind}: ${(100 * o[`over${l}`]).toFixed(1)} in 100 over ${l} units, the worst ${o.worst.toFixed(1)}`;
    assert.ok(unseen.over2 < 0.02, `land a ship meets, outside all that is drawn: ${told(unseen, 2)}`);
    assert.ok(proud.over4 < 0.05, `columns out of the land: ${told(proud, 4)}`);
  }
});
