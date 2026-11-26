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
    rows.push(`${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  horizon ${r.horizon.toFixed(0).padStart(4)} (${r.inside.toFixed(1)} s)  bolts ${r.bolts.toFixed(1).padStart(5)}  debris ${r.struck.toFixed(1).padStart(4)} of ${r.flung.toFixed(1).padStart(4)}  parts broken ${r.broken.toFixed(1)}`);
  }
  console.log(`maelstrom, sector ${FIGHT_SECTORS.maelstrom}, a minute a phase (pilot, phase: damage taken, hull lost, the horizon's damage and the seconds inside it, bolt hits, the debris that struck of that flung, its parts broken)\n${rows.join('\n')}`);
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

test('hurt, it gets harder: the strafer takes, and loses, at least as much in phase 3 as in phase 2, and in 2 as in 1', () => {
  const [one, two, three] = PHASES.map((phase) => of('strafer', phase));
  assert.ok(one.taken > 0 && two.taken >= one.taken && three.taken >= two.taken, `taken: ${one.taken.toFixed(1)}, ${two.taken.toFixed(1)}, ${three.taken.toFixed(1)} a minute`);
  assert.ok(two.hull >= one.hull && three.hull >= two.hull, `hull: ${one.hull.toFixed(1)}, ${two.hull.toFixed(1)}, ${three.hull.toFixed(1)} a minute`);
});

test('a circling pilot takes real hull damage: the strafer loses at least 40 hull a minute, over the three phases', () => {
  const hull = mean(PHASES.map((phase) => of('strafer', phase).hull));
  assert.ok(hull >= 40, `${hull.toFixed(1)} a minute`);
});

test('debris lands on a pilot who never dodges: at least half the pieces flung at the strafer strike it, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('strafer', phase);
    assert.ok(r.flung > 0 && r.struck >= 0.5 * r.flung, `phase ${phase}: ${r.struck.toFixed(1)} of ${r.flung.toFixed(1)}`);
  }
});

test('a dodge works: at most 15% of the pieces flung at the ace strike it, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('ace', phase);
    assert.ok(r.flung > 0 && r.struck <= 0.15 * r.flung, `phase ${phase}: ${r.struck.toFixed(1)} of ${r.flung.toFixed(1)}`);
  }
});
