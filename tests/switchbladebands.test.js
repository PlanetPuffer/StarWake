// The Switchblade in the difficulty model (docs/superpowers/specs/2026-12-23-switchblade-design.md, §2): its wings a
// share of what a sector costs it (curvekit.js WINGS), every wave band held for each side that can fly it and for a pilot
// with none, with no perks and with each choice of them, and its worth beside each side's best ship.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { SIDES } from '../src/sim/sides.js';
import { WINGS, armedCost, flying, wingsHeld } from './curvekit.js';
import { PERK_CHOICES, figures } from './sidebands.js';
import { flySector } from './wingskit.js';

const FLOWN = ['compact', 'hegemony', 'bloom', null];
const named = (side) => (side ? `the ${SIDES[side].name}` : 'no side');
const gainOver = (best, side, perks, more = {}) => armedCost(12, flying(best, 5, 1, side, [], more)).attrition / armedCost(12, flying('switchblade', 5, 1, side, perks)).attrition;

test('its wings take their measured share off what a sector costs it, and change nothing else', () => {
  for (const [level, { held }] of [[1, WINGS.l1], [5, WINGS.l5]]) {
    const swung = armedCost(12, flying('switchblade', level, 1, 'compact')), still = armedCost(12, flying('switchblade', level, 1, 'compact', [], { held: 0 }));
    assert.ok(Math.abs(swung.attrition / still.attrition - (1 - held)) < 1e-9, `level ${level}`);
    assert.deepEqual([swung.killTime, swung.dps], [still.killTime, still.dps]);
  }
});

test('the model feels each stance: a harder-hitting, tougher or slimmer one is worth more', () => {
  const { wings } = shipStats({ ...startingProgress(0), ship: 'switchblade' }, 'switchblade'), at = (stance, more) => wingsHeld({ ...wings, [stance]: { ...wings[stance], ...more } }, 1);
  const as = wingsHeld(wings, 1);
  assert.ok(at('open', { damage: 1.3 }) > as && at('folded', { damage: 0.9 }) > as && at('open', { taken: 0.6 }) > as && at('folded', { size: 0.5 }) > as);
});

// As the side ships are held (curve.test.js SIDE_PARITY), each navy's and the Bloom's against its best ship.
const BEST_SHIP = { compact: 'wayfarer', hegemony: 'nightjar', bloom: 'nightjar' };
const PARITY = 0.035;
test(`it is worth within ${PARITY * 100}% of the best ship each side can fly, whatever its perks`, (t) => {
  for (const side of FLOWN) for (const perks of [[], ...PERK_CHOICES]) {
    const best = BEST_SHIP[side] ?? 'wayfarer', gain = gainOver(best, side, perks, { held: 0 }), label = `${named(side)}, ${perks.join('') || 'no perks'}: ×${gain.toFixed(3)} the ${SHIPS[best].name}`;
    t.diagnostic(label);
    assert.ok(Math.abs(gain - 1) <= PARITY, label);
  }
});

for (const side of FLOWN) test(`every wave band holds in the Switchblade for ${named(side)}, with no perks and each of the eight choices`, (t) => {
  for (const perks of [[], ...PERK_CHOICES]) {
    const { worst, least, holds } = figures(side, 'switchblade', 0, perks), label = perks.join('') || 'no perks';
    const broken = [...Object.entries(worst).filter(([, [v]]) => v > 1), ...Object.entries(least).filter(([, [v]]) => v < 1)];
    t.diagnostic(`${label}: attrition ${worst.attrition[0].toFixed(3)}, gunned ${least.gunned[0].toFixed(3)}`);
    assert.ok(holds, `${label}: ${broken.map(([k, [v, where]]) => `${k} ${v.toFixed(3)} ${where}`).join(', ')}`);
  }
});

// Flown in the sim by an average hand (wingskit.js), the same sectors each way: `node tests/tools/switchblade.mjs` measures it at length.
// 48 seeds: over 240 diving costs a tenth less than sitting open, and a few bad fights hide that: with six, a change that hardly touched it turned the result over.
test('a pilot who dives in, opens up and runs folded beats one who never minds the wings, and one who sits slow and open', (t) => {
  const flown = Object.fromEntries(['plain', 'dive', 'camp'].map((way) => {
    const sum = { kills: 0, taken: 0, dealt: 0, time: 0 };
    for (const n of [4, 8, 12]) for (let seed = 1; seed <= 48; seed++) {
      const r = flySector(way, 'average', n, seed, { level: 5, seconds: 90 });
      for (const k in sum) sum[k] += r[k];
    }
    t.diagnostic(`${way}: ${((60 * sum.kills) / sum.time).toFixed(2)} kills a minute, ${(sum.taken / sum.dealt).toFixed(3)} taken for each point dealt`);
    return [way, { kills: sum.kills / sum.time, cost: sum.taken / sum.dealt }];
  }));
  const { plain, dive, camp } = flown;
  assert.ok(dive.kills > plain.kills && dive.cost < plain.cost, 'diving beats never minding them');
  assert.ok(dive.kills > camp.kills && dive.cost < camp.cost, 'diving beats sitting slow and open');
});
