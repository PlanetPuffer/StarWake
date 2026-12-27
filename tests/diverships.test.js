// Any ship and any main gun can win against the diving warship (the owner's rule), flown by diverkit.js's scripted hands. The
// limits on how hard it is: diverbalance.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRIMARY_IDS } from '../src/sim/arsenal.js';
import { SHIP_IDS } from '../src/sim/progress.js';
import { sample } from './sample.js';
import { SEAS, fightDiver } from './diverkit.js';

const flown = (name, more) => sample(`diver, ${name}`, Array.from({ length: 12 }, (_, i) => i), (i) => fightDiver({ who: 'good', sector: 8, seed: SEAS[i % SEAS.length], turn: i, ...more }).won);
const ships = Object.fromEntries(SHIP_IDS.map((ship) => [ship, flown(ship, { ship })])), guns = Object.fromEntries(PRIMARY_IDS.map((primary) => [primary, flown(primary, { primary })]));
test('flown well, every ship and every main gun wins at least half its fights', () => {
  for (const [name, runs] of Object.entries({ ...ships, ...guns })) {
    const won = runs().filter(Boolean).length;
    assert.ok(won >= 6, `${name}: ${won} of 12`);
  }
});
