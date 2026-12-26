// Every ship you can fly, stock, with its own hull and no repair, beats the Organ (docs/superpowers/specs/2026-12-25-organ-design.md §5) in the
// hands of one who gets out of the way of every sound they hear coming, at sectors 6 and 8. With some of them missed:
// node tests/tools/organfight.mjs ships --misses 0.25 --seeds 1-60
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

// The Shepherd, or the Interceptor, is the one it is hardest on; the others by tests/tools/organfight.mjs ships. It stands on this floor: a fight made any harder is
// to be made up elsewhere (organfront.js RINGING, the bites).
test('the Shepherd, one sound in four never noticed, still wins 54 fights in 60 at sector 8', (t) => {
  const runs = Array.from({ length: 60 }, (_, k) => fight('organ', { ship: 'shepherd', side: SHIPS.shepherd.side ?? null, level: 1, loadout: {} }, { sector: 8, seed: k + 1, mortal: true, misses: 0.25, limit: 400 }));
  const won = runs.filter((r) => r.time < Infinity).length;
  t.diagnostic(`${won} of ${runs.length}`);
  assert.ok(won >= 54, `${won} of ${runs.length}`);
});
