// The maelstrom's fight harness (the Maelstrom's design, The harness): a strafer, a drifter and an ace fight it in
// each phase at sector 5's damage scale (where a run first meets it), in a stock Wayfarer, and each band says what
// must get through to them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged } from './fightkit.js';

const PHASES = [1, 2, 3];
const runs = {};
/** The averaged fight of `pilot` in `phase`, worked out once. */
const of = (pilot, phase) => (runs[`${pilot} ${phase}`] ??= averaged('maelstrom', phase, pilot));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the table', () => {
  const rows = [];
  for (const pilot of ['strafer', 'drifter', 'ace']) for (const phase of PHASES) {
    const r = of(pilot, phase);
    rows.push(`${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  horizon ${r.horizon.toFixed(0).padStart(4)} (${r.inside.toFixed(1)} s)  bolts ${r.bolts.toFixed(1).padStart(5)}  parts broken ${r.broken.toFixed(1)}`);
  }
  console.log(`maelstrom, sector ${FIGHT_SECTORS.maelstrom}, a minute a phase (pilot, phase: damage taken, hull lost, the horizon's damage and the seconds inside it, bolt hits, its parts broken)\n${rows.join('\n')}`);
});

test('the pull drags the drifter inside the horizon, in every phase', () => {
  for (const phase of PHASES) assert.ok(of('drifter', phase).inside > 0, `phase ${phase}`);
});

test('boosting escapes it: the ace spends at most 2 s a minute inside the horizon, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('ace', phase);
    assert.ok(r.inside <= 2, `phase ${phase}: ${r.inside.toFixed(1)} s`);
  }
});

test('the ace fights it, not flees it: it breaks at least two of its parts a minute, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('ace', phase);
    assert.ok(r.broken >= 2, `phase ${phase}: ${r.broken.toFixed(1)} a minute`);
  }
});

test('the ace loses at most 10 hull a minute, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('ace', phase);
    assert.ok(r.hull <= 10, `phase ${phase}: ${r.hull.toFixed(1)} a minute`);
  }
});

test('hurt, it gets harder: the strafer takes at least as much in phase 3 as in phase 2, and in 2 as in 1', () => {
  const [one, two, three] = PHASES.map((phase) => of('strafer', phase).taken);
  assert.ok(one > 0 && two >= one && three >= two, `${one.toFixed(1)}, ${two.toFixed(1)}, ${three.toFixed(1)} a minute`);
});
