// The battle band with repairs bought too (the fleet war design, §9.1): both orders a battle takes and three repairs to
// your capital, nobody flying, wins no battle by itself. The ships alone are in orderskit.js's tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repairJobs } from '../src/sim/battlerepairs.js';
import { allLevels } from '../src/sim/capitalstate.js';
import { capitalsOf } from './battlekit.js';
import { flyBattle } from './battlepilots.js';

const SEEDS = [1, 2, 3, 4, 5, 6], PATCHED = 4, MOST = 12; // …the Hegemony's on past those, to MOST, till PATCHED of them had their patches
// Three patches win by the most: nothing stops them (`fleetwar.mjs --buy elite+bombers+fix-hull+fix-hull+fix-hull`).
const BUY = ['elite', 'bombers', 'fix-hull', 'fix-hull', 'fix-hull'];
const RANK = 3; // the rank that opens both
/** Nothing of yours is broken that crews can mend: a small gun is not. */
const sound = (r) => repairJobs(capitalsOf(r.sim).ours).every((j) => j.kind === 'hull');
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const said = (r) => `${(r.length / 60).toFixed(2)} min, margin ${r.margin.toFixed(3)}, ${r.mended} patches`;

for (const way of ['attack', 'cover']) for (const side of ['compact', 'hegemony']) {
  test(`two orders and three patches bought and nobody flying, flying for the ${side}, the ships flying ${way}: no walkover (mean margin at most 0.25, every battle at least 5.5 minutes)`, (t) => {
    const fly = (seed) => flyBattle({ side, seed, rank: RANK, buy: BUY, way }), runs = SEEDS.map(fly), patched = () => runs.filter((r) => r.mended === 3);
    if (side === 'hegemony') for (let seed = SEEDS.length + 1; patched().length < PATCHED && seed <= MOST; seed++) runs.push(fly(seed));
    t.diagnostic(runs.map(said).join('; '));
    const margin = mean(runs.map((r) => r.margin));
    assert.ok(margin <= 0.25, `mean margin ${margin.toFixed(3)}`);
    for (const r of runs) assert.equal(r.away, 2, 'both got out');
    // Patches are sold once something of yours is broken that crews mend: all three of them then, and none where nothing is, as the Meridian while
    // its Vigil burns the missiles fired at it, or some battles where a destroyer covers it. What patches can do is held flying for the Hegemony, over the battles that had them.
    for (const r of runs) assert.ok(r.mended === 3 || (r.mended === 0 && sound(r)), `${said(r)}, though something broke`);
    if (side === 'hegemony') {
      const held = mean(patched().map((r) => r.margin));
      assert.ok(patched().length >= PATCHED, 'patches bought');
      assert.ok(held <= 0.25, `mean margin with patches ${held.toFixed(3)}`);
    }
    for (const r of runs) assert.ok(r.length >= 5.5 * 60, said(r));
  });
}

// Everything there is to buy: the capital improved in every part (the capital tab design, §4: tougher parts, a third
// order), three patches on top. Each side flies the way that gains it most.
for (const [side, way] of [['compact', 'attack'], ['hegemony', 'cover']]) {
  test(`a capital improved in every part, three orders and three patches, and nobody flying, for the ${side}, the ships flying ${way}: no walkover either`, (t) => {
    const runs = SEEDS.map((seed) => flyBattle({ side, seed, rank: RANK, buy: ['elite', 'veteran', ...BUY.slice(1)], way, levels: allLevels(side) }));
    t.diagnostic(runs.map(said).join('; '));
    const margin = mean(runs.map((r) => r.margin));
    assert.ok(margin <= 0.25, `mean margin ${margin.toFixed(3)}`);
    for (const r of runs) assert.equal(r.away, 3, 'all three got out');
    for (const r of runs) assert.ok(r.length >= 5.5 * 60, said(r));
  });
}
