// The attack on your base on the ground must step no dearer than a full fleet battle may (tests/fleetperf.test.js): within
// MARGIN of the busiest boss sector's fight, with every defence a base can hold bought, the Gunnery school and the Beacon at III and its three
// ships come, eight fliers over it, dropships coming down and vehicles on the ground, all of it firing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchHeld, yardstick } from './benchkit.js';
import { DT, controls } from './simkit.js';
import { fullAttack } from './baseattackkit.js';
import { baseSim, baseWith } from './basefightkit.js';
import { SPOTS } from '../src/gen/baseplan.js';
import { GUNS } from '../src/sim/baseguns.js';

const MARGIN = 1; // the fleet battle's own
const ATTACKS = 8; // how many attacks are held to it

/** The attack of `seed` at its fullest (see baseattackkit.js), all of it at work; null if it never fills. */
function attackOf(seed) {
  const sim = fullAttack({ baseSim, baseWith, DT, controls, SPOTS }, seed);
  if (!sim) return null;
  assert.equal(sim.baseFight.ships.ships.length, 3);
  assert.equal(sim.baseFight.guns.guns.length, SPOTS.length);
  assert.ok(sim.baseFight.guns.guns.filter((g) => GUNS[g.ship.role] && g.ship.ai.quarry).length > 10, 'the guns are at work');
  return sim;
}

/**
 * The attacks of the first ATTACKS seeds that fill, each `() => sim`, the one it was found by first: how much is up in one as it does (three to
 * eight dropships) is chance, and what it costs with it; in some there are never more than six fliers as a dropship comes down.
 */
function attacks() {
  const out = [];
  for (let seed = 1; out.length < ATTACKS; seed++) {
    if (seed > 2 * ATTACKS) throw new Error(`only ${out.length} of ${2 * ATTACKS} attacks filled`);
    let found = attackOf(seed);
    if (found) out.push(() => { const sim = found ?? attackOf(seed); found = null; return sim; });
  }
  return out;
}

test(`the attack on your base at its fullest steps within ${MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight, the dearest of ${ATTACKS} attacks`, () => {
  benchHeld([yardstick, ...attacks()], ({ ms: [b, ...all] }) => {
    assert.ok(Math.max(...all) <= b * (1 + MARGIN), `${all.map((t) => (t / b).toFixed(2)).join(' ')} times ${b.toFixed(3)} ms a step`);
  });
});
