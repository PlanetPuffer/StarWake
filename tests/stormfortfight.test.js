// The Storm Fort's fight harness (its design, §5): a strafer who never dodges and an ace who reads every tell fight it in
// each phase in a stock Wayfarer at the damage scale of the sector it is first met in and of deeper ones. By its attacks: tests/tools/stormfight.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged } from './fightkit.js';
import { fromAllSides } from './stormways.js';

const PHASES = [1, 2, 3], FIRST = FIGHT_SECTORS.stormfort, SECTORS = [FIRST, 5, 8, 12];
const runs = {};
const of = (pilot, phase, sector = FIRST) => (runs[`${pilot} ${phase} ${sector}`] ??= averaged('stormfort', phase, pilot, fromAllSides(), sector));

test('the table', () => {
  const row = (pilot, phase, sector, r) => `${String(sector).padStart(2)}  ${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}`;
  const rows = SECTORS.flatMap((sector) => ['strafer', 'ace'].flatMap((pilot) => PHASES.map((phase) => row(pilot, phase, sector, of(pilot, phase, sector)))));
  console.log(`stormfort, by sector, a minute a phase\n${rows.join('\n')}`);
});

test('it presses more in each phase than in the one before, one who dodges as well as one who does not', () => {
  for (const sector of SECTORS) for (const pilot of ['strafer', 'ace']) for (const phase of [2, 3]) {
    const was = of(pilot, phase - 1, sector).taken, now = of(pilot, phase, sector).taken;
    assert.ok(now > was, `sector ${sector}: the ${pilot} loses ${now.toFixed(0)} a minute in phase ${phase}, ${was.toFixed(0)} in the one before`);
  }
});

test('one who never dodges loses more hull a minute in every phase than a ship has', () => {
  for (const phase of PHASES) assert.ok(of('strafer', phase).hull >= 150, `phase ${phase}: ${of('strafer', phase).hull.toFixed(0)} a minute`);
});

test('one who dodges still feels it from the first phase, and hardly loses hull', () => {
  for (const sector of SECTORS) for (const phase of PHASES) {
    const { taken, hull } = of('ace', phase, sector);
    assert.ok(taken >= 40 && hull <= (sector > 6 ? 15 : 10), `sector ${sector}, phase ${phase}: ${taken.toFixed(0)} a minute, ${hull.toFixed(0)} of it hull`);
  }
});

test('it hits harder deeper in, and the hardest it does is no more than the Prism\'s last phase and a fifth', () => {
  const lost = (sector) => PHASES.reduce((n, phase) => n + of('strafer', phase, sector).hull, 0);
  for (const [k, sector] of SECTORS.slice(1).entries()) {
    assert.ok(lost(sector) > lost(SECTORS[k]), `sector ${sector}`);
    const most = 1.2 * averaged('prism', 3, 'strafer', undefined, sector).taken, now = of('strafer', 3, sector).taken;
    assert.ok(now <= most, `sector ${sector}: ${now.toFixed(0)} a minute, ${most.toFixed(0)} at most`);
  }
});
