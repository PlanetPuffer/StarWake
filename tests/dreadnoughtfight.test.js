// The dreadnought's fight harness (the boss rework's design, The harness): a strafer and an ace fight it in each
// phase at sector 1's damage scale (where a run first meets it), in a stock Wayfarer, and each band says what must get through to them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged } from './fightkit.js';

const PHASES = [1, 2, 3];
const runs = {};
/** The averaged fight of `pilot` in `phase` (with `variant` set up), worked out once. */
const of = (pilot, phase, variant = 'plain', setup) => (runs[`${pilot} ${phase} ${variant}`] ??= averaged('dreadnought', phase, pilot, setup));
const unarmed = (sim, boss) => { for (const p of boss.parts) if (p.role === 'broadside') p.alive = false; };
const share = (r) => (r.passes > 0 ? r.beam / r.passes : 0);
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the table', () => {
  const rows = [];
  for (const pilot of ['strafer', 'ace']) for (const phase of PHASES) {
    const r = of(pilot, phase);
    rows.push(`${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  beam ${r.beam.toFixed(1)}/${r.passes.toFixed(1)}  bolts ${r.bolts.toFixed(1).padStart(5)}  missiles ${r.missiles.toFixed(1)}`);
  }
  const bare = of('strafer', 1, 'unarmed', unarmed);
  rows.push(`strafer 1 with its batteries destroyed: bolts ${bare.bolts.toFixed(1)}`);
  console.log(`dreadnought, sector ${FIGHT_SECTORS.dreadnought}, a minute a phase (pilot, phase: damage taken, hull lost, beam hits/passes, bolt and missile hits)\n${rows.join('\n')}`);
});

test("the beam lands on at least 40% of the strafer's passes, in every phase", () => {
  for (const phase of PHASES) {
    const r = of('strafer', phase);
    assert.ok(share(r) >= 0.4, `phase ${phase}: ${r.beam.toFixed(1)} of ${r.passes.toFixed(1)} passes`);
  }
});

test('the strafer loses at least 40 hull a minute, over the three phases', () => {
  const hull = mean(PHASES.map((phase) => of('strafer', phase).hull));
  assert.ok(hull >= 40, `${hull.toFixed(1)} a minute`);
});

test('the beam lands on at most 15% of the ace\'s passes', () => {
  const beam = PHASES.reduce((n, phase) => n + of('ace', phase).beam, 0), passes = PHASES.reduce((n, phase) => n + of('ace', phase).passes, 0);
  assert.ok(passes > 0 && beam / passes <= 0.15, `${beam.toFixed(1)} of ${passes.toFixed(1)} passes`);
});

test('the ace loses at most 10 hull a minute, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('ace', phase);
    assert.ok(r.hull <= 10, `phase ${phase}: ${r.hull.toFixed(1)} a minute`);
  }
});

test('with its batteries destroyed, the strafer takes at most 60% of the bolts it takes with them standing', () => {
  const armed = of('strafer', 1), bare = of('strafer', 1, 'unarmed', unarmed);
  assert.ok(armed.bolts > 0 && bare.bolts <= 0.6 * armed.bolts, `${bare.bolts.toFixed(1)} against ${armed.bolts.toFixed(1)}`);
});

test('the ace takes at most a third of the strafer\'s missile hits, in phases 2 and 3', () => {
  const ace = of('ace', 2).missiles + of('ace', 3).missiles, strafer = of('strafer', 2).missiles + of('strafer', 3).missiles;
  assert.ok(strafer > 0 && ace <= strafer / 3, `${ace.toFixed(1)} against ${strafer.toFixed(1)}`);
});
