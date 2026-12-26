// Every ship you can fly, stock, with its own hull and no repair, beats the Organ (docs/superpowers/specs/2026-12-25-organ-design.md §5) in the
// hands of one who gets out of the way of every sound they hear coming, at sectors 6 and 8. With some of them missed:
// node tests/tools/bossfights.mjs organ --ships all --sector 6,8 --misses 0.25 --seeds 9 --taken
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHIPS } from '../src/sim/progress.js';
import { loadFights } from './bosstimekit.js';

const { fight } = await loadFights((path) => import(`../src/${path}`));
for (const sector of [6, 8]) test(`every stock ship that keeps out of its sound beats an Organ at sector ${sector}`, (t) => {
  for (const [ship, { side = null }] of Object.entries(SHIPS)) {
    const { time, left, died } = fight('organ', { ship, side, level: 1, loadout: {} }, { sector, mortal: true, misses: 0, limit: 400 });
    t.diagnostic(`${ship}: ${time.toFixed(0)} s, ${Math.round(100 * (left ?? 0))}% of its hull left`);
    assert.ok(!died && time < Infinity, `${ship}: ${died ? 'it fell' : 'not in time'}`);
  }
});
