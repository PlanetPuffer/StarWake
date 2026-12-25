// The prism's fight harness (docs/superpowers/specs/2026-11-27-prism-boss-design.md, The harness): a strafer circling
// at 400 and an ace fight it in each phase at sector 7's damage scale (where a run first meets it), in a stock
// Wayfarer, and each band says what must get through to them: no less on the strafer, who heeds nothing, than the Prism
// that swept a beam (the four bosses design, §2). The table it prints is the PR's record.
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
    rows.push(`${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  lances ${r.beam.toFixed(1)}/${r.passes.toFixed(1)}  lines ${r.beamHits.toFixed(1).padStart(4)}  hits ${r.bolts.toFixed(1).padStart(5)}`);
  }
  console.log(`prism, sector ${FIGHT_SECTORS.prism}, a minute a phase (pilot, phase: damage taken, hull lost, lances that landed/fired, all line hits, other hits)\n${rows.join('\n')}`);
});

test('the strafer loses at least 40 hull a minute, over the three phases', () => {
  const hull = mean(PHASES.map((phase) => of('strafer', phase).hull));
  assert.ok(hull >= 40, `${hull.toFixed(1)} a minute`);
});

test('at least 35% of the lances fired at the strafer land, in every phase', () => {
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

/** What the strafer lost a minute to the Prism before its fight was made anew, by phase: hull, and with the shield. */
const BEFORE = { hull: [31, 283, 360], taken: [431, 646, 763] };
test('one who heeds nothing loses no less than to the Prism before it, in every phase, and an ace something', () => {
  for (const phase of PHASES) for (const what of ['hull', 'taken']) {
    const r = of('strafer', phase);
    assert.ok(r[what] >= BEFORE[what][phase - 1], `phase ${phase}: ${what} ${r[what].toFixed(0)}`);
  }
  assert.ok(mean(PHASES.map((phase) => of('ace', phase).taken)) >= 44, 'the ace, over the three phases');
  assert.ok(of('ace', 3).taken >= Math.max(1, of('ace', 1).taken), 'and no less at the end than at the start');
});
