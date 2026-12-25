// The Arsenal's fight harness (its design, §9 and §12): a strafer who never dodges and an ace, with no flares, fight it
// in each phase in a stock Wayfarer at the damage scale of the sector it is first met in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged } from './fightkit.js';

const PHASES = [1, 2, 3];
const runs = {};
const of = (pilot, phase) => (runs[`${pilot} ${phase}`] ??= averaged('arsenal', phase, pilot));

test('the table', () => {
  const row = (pilot, phase, r) => `${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  missiles ${r.missiles.toFixed(1).padStart(5)}  bolts ${r.bolts.toFixed(1)}`;
  const rows = ['strafer', 'ace'].flatMap((pilot) => PHASES.map((phase) => row(pilot, phase, of(pilot, phase))));
  console.log(`arsenal, sector ${FIGHT_SECTORS.arsenal}, a minute a phase\n${rows.join('\n')}`);
});

test('one who never dodges loses at least 150 hull a minute in every phase, more than a ship has', () => {
  for (const phase of PHASES) assert.ok(of('strafer', phase).hull >= 150, `phase ${phase}: ${of('strafer', phase).hull.toFixed(0)} a minute`);
});

test('the ace loses at most 15 hull a minute in every phase, with no flares', () => {
  for (const phase of PHASES) assert.ok(of('ace', phase).hull <= 15, `phase ${phase}: ${of('ace', phase).hull.toFixed(1)} a minute`);
});
