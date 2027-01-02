// What a ship weighs in a wave (WAVE_WEIGHT, 1 where unsaid) against the ship it is, so a new one is not balanced for two
// rounds at a weight it is not worth. Its worth, in its side's plain ships (a creature in skimmers, any other in the dart
// of the navies that fly it), is √(work × fire): its hull and shield against the pulse blasters (curvekit's `soak`) and
// what it lands a second (curvekit's THREAT). The root, as a heavy ship is met by several plain ones shot down one by one,
// whose cost grows as the square of their number. A rough measure: it tells weights some twofold wrong, not finer ones.
// Not judged: the dart and the skimmer, the units; a role that never fires (the shielder), which this cannot weigh; a
// fusion, or a navy's ship in Bloom space, which is its role at the same weight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WAVE_WEIGHT, bloomMix, planWaves, roleMix } from '../src/sim/run.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { createRng } from '../src/core/rng.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { THREAT, soak } from './curvekit.js';

const FAR = 2; // times its weight, or that share of it
/** Those already far from their weight, at worth ÷ weight as it was when listed. Tuned in play; none is a model to copy. */
const OUTLIERS = { mimic: 3.91, jelly: 4.35, leech: 2.85, needlefin: 0.18, barbshell: 3.35, veilwing: 3.43, frigate: 2.23, gunboat: 2.31 };

/** Every role a wave draws, with the navies that fly it: from the mixes themselves, so a new ship is judged unlisted. */
function inWaves() {
  const roles = new Map();
  const note = (mix, side) => { for (const [role, p] of mix) if (p > 0) roles.set(role, (roles.get(role) ?? new Set()).add(side)); };
  for (let s = 1; s <= 20; s++) {
    for (const env of [null, 'belt', 'nebula', 'wrecks', 'ringed', 'corona', 'rogue']) for (const side of ['compact', 'hegemony']) note(roleMix(s, env, undefined, { [side]: 1 }), side);
    note(bloomMix(s), 'bloom');
  }
  for (const side of ['compact', 'hegemony']) { // no mix draws a destroyer: it takes a wave's place (destroyerwaves.js)
    const of = (seed) => planWaves(createRng(seed), 12, null, { destroyers: { from: 0 }, territory: { kind: 'rival', sides: [side] }, sideRng: createRng(seed) });
    for (const g of Array.from({ length: 20 }, (_, seed) => of(seed)).flat(2)) if (isDestroyer(g.role)) note([[g.role, 1]], side);
  }
  for (const role of Object.keys(WAVE_WEIGHT)) assert.ok(roles.has(role), `WAVE_WEIGHT names ${role}, which no wave draws`);
  return roles;
}

function worth(role, sides) {
  const creature = ROLE_STATS[role].creature, plain = creature ? 'skimmer' : 'dart';
  const flown = creature ? ['bloom'] : [...sides].filter((s) => s !== 'bloom');
  const of = (r, side) => Math.sqrt(soak(r, 1, ITEMS.pulse.damageKind, side) * THREAT[r]);
  return flown.reduce((sum, side) => sum + of(role, side) / of(plain, side), 0) / flown.length;
}

test('a ship weighs in a wave about what it is worth', () => {
  const wrong = [];
  for (const [role, sides] of inWaves()) {
    if (role === 'dart' || role === 'skimmer' || THREAT[role] === 0) continue;
    const weight = WAVE_WEIGHT[role] ?? 1, is = worth(role, sides), ratio = is / weight, listed = OUTLIERS[role];
    const figure = `${role}: weighs ${weight}, worth ${is.toFixed(1)}, ${ratio.toFixed(2)} times its weight`;
    if (listed !== undefined) {
      if (!(Math.abs(ratio / listed - 1) <= 0.1)) wrong.push(`${figure}; listed in OUTLIERS at ${listed}: look at its weight, then set or drop its line`);
    } else if (!(ratio <= FAR && ratio >= 1 / FAR)) wrong.push(figure); // NaN too: a role with no THREAT of its own yet
  }
  assert.deepEqual(wrong, [], 'give each the weight it is worth in WAVE_WEIGHT (src/sim/run.js) before balancing a band, or, where a fight shows the weight right, list it in OUTLIERS with its figure and why');
});
