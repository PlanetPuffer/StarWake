// The Storm Fort's fight harness (its design, §5): a strafer who never dodges and an ace who reads every tell fight it in
// each phase in a stock Wayfarer at the damage scale of the sector it is first met in. By its attacks: tests/tools/stormfight.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged } from './fightkit.js';
import { fromAllSides } from './stormways.js';

const PHASES = [1, 2, 3];
const runs = {};
const of = (pilot, phase) => (runs[`${pilot} ${phase}`] ??= averaged('stormfort', phase, pilot, fromAllSides()));

test('the table', () => {
  const row = (pilot, phase, r) => `${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}`;
  const rows = ['strafer', 'ace'].flatMap((pilot) => PHASES.map((phase) => row(pilot, phase, of(pilot, phase))));
  console.log(`stormfort, sector ${FIGHT_SECTORS.stormfort}, a minute a phase\n${rows.join('\n')}`);
});

test('it presses more in each phase than in the one before, one who dodges as well as one who does not', () => {
  for (const pilot of ['strafer', 'ace']) for (const phase of [2, 3]) {
    const was = of(pilot, phase - 1).taken, now = of(pilot, phase).taken;
    assert.ok(now > was, `the ${pilot} loses ${now.toFixed(0)} a minute in phase ${phase}, ${was.toFixed(0)} in the one before`);
  }
});

test('one who never dodges loses more hull a minute in every phase than a ship has', () => {
  for (const phase of PHASES) assert.ok(of('strafer', phase).hull >= 150, `phase ${phase}: ${of('strafer', phase).hull.toFixed(0)} a minute`);
});

test('one who dodges still feels it from the first phase, and never loses a ship\'s hull in a minute', () => {
  for (const phase of PHASES) {
    const { taken, hull } = of('ace', phase);
    assert.ok(taken >= 40 && hull <= 75, `phase ${phase}: ${taken.toFixed(0)} a minute, ${hull.toFixed(0)} of it hull`);
  }
});
