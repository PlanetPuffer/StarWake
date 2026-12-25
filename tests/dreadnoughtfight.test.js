// The dreadnought's fight harness (the boss rework's design, The harness; the warship bosses', §12): a strafer and an
// ace fight it in each stage, in a stock Wayfarer, in each of its three forms, at the first sector and damage scale of
// each, and each band says what must get through to them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_FORMS } from '../src/sim/boss.js';
import { averaged } from './fightkit.js';

const PHASES = [1, 2, 3], SECTORS = BOSS_FORMS.dreadnought.map((f) => f.from);
const runs = {};
/** The averaged fight of `pilot` in `phase` at `sector` (with `variant` set up), worked out once. */
const of = (pilot, phase, sector = 1, variant = 'plain', setup) => (runs[`${pilot} ${phase} ${sector} ${variant}`] ??= averaged('dreadnought', phase, pilot, setup, sector));
const unarmed = (sim, boss) => { for (const p of boss.parts) if (p.role === 'broadside') p.alive = false; };
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the table', () => {
  const rows = [];
  for (const sector of SECTORS) for (const pilot of ['strafer', 'ace']) for (const phase of PHASES) {
    const r = of(pilot, phase, sector);
    rows.push(`sector ${sector}  ${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  beam ${r.beam.toFixed(1)}/${r.passes.toFixed(1)}  shells and bolts ${r.bolts.toFixed(1).padStart(5)}  missiles ${r.missiles.toFixed(1)}`);
  }
  console.log(`dreadnought, a minute a stage (damage taken, hull lost, beam hits/passes, shell, bolt and missile hits)\n${rows.join('\n')}`);
});

for (const sector of SECTORS) {
  test(`from sector ${sector} the strafer loses at least 40 hull a minute, over the three stages, and an ace at most 10 in each`, () => {
    const hull = mean(PHASES.map((phase) => of('strafer', phase, sector).hull));
    assert.ok(hull >= 40, `${hull.toFixed(1)} a minute`);
    for (const phase of PHASES) assert.ok(of('ace', phase, sector).hull <= 10, `stage ${phase}: the ace lost ${of('ace', phase, sector).hull.toFixed(1)} a minute`);
  });
}

test('its beam comes in its last stage alone, and lands on at least 40% of the strafer\'s passes and at most 15% of the ace\'s', () => {
  for (const pilot of ['strafer', 'ace']) assert.deepEqual([1, 2].map((phase) => of(pilot, phase).passes), [0, 0]);
  const share = (r) => (r.passes > 0 ? r.beam / r.passes : NaN), [strafer, ace] = ['strafer', 'ace'].map((pilot) => share(of(pilot, 3)));
  assert.ok(strafer >= 0.4, `the strafer's: ${strafer.toFixed(2)}`);
  assert.ok(ace <= 0.15, `the ace's: ${ace.toFixed(2)}`);
});

test('with its great guns destroyed, the strafer takes at most 60% of the hits it takes with them standing', () => {
  const armed = of('strafer', 1), bare = of('strafer', 1, 1, 'unarmed', unarmed);
  assert.ok(armed.bolts > 0 && bare.bolts <= 0.6 * armed.bolts, `${bare.bolts.toFixed(1)} against ${armed.bolts.toFixed(1)}`);
});

test('its missiles come in its second stage alone, and the ace takes at most a third of the strafer\'s', () => {
  for (const phase of [1, 3]) assert.equal(of('strafer', phase).missiles, 0, `stage ${phase}`);
  const ace = of('ace', 2).missiles, strafer = of('strafer', 2).missiles;
  assert.ok(strafer > 0 && ace <= strafer / 3, `${ace.toFixed(1)} against ${strafer.toFixed(1)}`);
});
