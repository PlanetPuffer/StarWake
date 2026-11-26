// The prism's fight harness (docs/superpowers/specs/2026-11-27-prism-boss-design.md, The harness): a strafer circling
// at 400 and an ace fight it in each phase at sector 7's damage scale (where a run first meets it), in a stock
// Wayfarer, and each band says what must get through to them. The table it prints is the PR's record.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged } from './fightkit.js';

const PHASES = [1, 2, 3];
const runs = {};
/** The averaged fight of `pilot` in `phase`, worked out once. */
const of = (pilot, phase) => (runs[`${pilot} ${phase}`] ??= averaged('prism', phase, pilot));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the table', () => {
  const rows = [];
  for (const pilot of ['strafer', 'ace']) for (const phase of PHASES) {
    const r = of(pilot, phase);
    rows.push(`${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  passes ${r.beam.toFixed(1)}/${r.passes.toFixed(1)}  beams ${r.beamHits.toFixed(1).padStart(4)}  hits ${r.bolts.toFixed(1).padStart(5)}`);
  }
  console.log(`prism, sector ${FIGHT_SECTORS.prism}, a minute a phase (pilot, phase: damage taken, hull lost, passes that landed/swept, beams that landed, other hits)\n${rows.join('\n')}`);
});

test('the strafer loses at least 40 hull a minute, over the three phases', () => {
  const hull = mean(PHASES.map((phase) => of('strafer', phase).hull));
  assert.ok(hull >= 40, `${hull.toFixed(1)} a minute`);
});

test('at least 35% of the passes swept at the strafer land, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('strafer', phase);
    assert.ok(r.passes > 0 && r.beam / r.passes >= 0.35, `phase ${phase}: ${r.beam.toFixed(1)} of ${r.passes.toFixed(1)}`);
  }
});

test('the ace loses at most 10 hull a minute, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('ace', phase);
    assert.ok(r.hull <= 10, `phase ${phase}: ${r.hull.toFixed(1)} a minute`);
  }
});

test('hurt, it gets harder: the strafer loses at least as much in phase 2 as in 1, and in 3 as in 2', () => {
  const [one, two, three] = PHASES.map((phase) => of('strafer', phase).hull);
  assert.ok(two >= one && three >= two, `${one.toFixed(1)}, ${two.toFixed(1)}, ${three.toFixed(1)} a minute`);
});
