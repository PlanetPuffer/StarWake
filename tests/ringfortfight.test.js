// The ringfort's fight harness (the boss rework's design, The harness): a strafer and an ace fight it in each phase at
// sector 4's damage scale (where a run first meets it), in a stock Wayfarer, and each band says what must get through to them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged, hullBySector } from './fightkit.js';

const PHASES = [1, 2, 3];
const runs = {};
/** The averaged fight of `pilot` in `phase`, worked out once. */
const of = (pilot, phase) => (runs[`${pilot} ${phase}`] ??= averaged('ringfort', phase, pilot));
const landing = (r) => (r.shells > 0 ? r.landed / r.shells : 0);
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the table', () => {
  const rows = [];
  for (const pilot of ['strafer', 'ace']) for (const phase of PHASES) {
    const r = of(pilot, phase);
    rows.push(`${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  shells ${r.landed.toFixed(1)}/${r.shells.toFixed(1)}  bolts ${r.bolts.toFixed(1).padStart(5)}  missiles ${r.missiles.toFixed(1)}`);
  }
  console.log(`ringfort, sector ${FIGHT_SECTORS.ringfort}, a minute a phase (pilot, phase: damage taken, hull lost, shells landed/fired, bolt hits, mine and missile hits)\n${rows.join('\n')}`);
});

test('the strafer loses at least 150 hull a minute over the three phases, and at least 60 in every one', () => {
  const hull = PHASES.map((phase) => of('strafer', phase).hull);
  assert.ok(mean(hull) >= 150, `${mean(hull).toFixed(1)} a minute`);
  hull.forEach((h, k) => assert.ok(h >= 60, `phase ${k + 1}: ${h.toFixed(1)} a minute`));
});

test('past sector 6 it hits harder: the strafer loses more at sector 10 than at 6, and more at 14', () => {
  const [six, ten, fourteen] = hullBySector('ringfort', [6, 10, 14]);
  assert.ok(ten > six && fourteen > ten, `${six.toFixed(0)}, ${ten.toFixed(0)}, ${fourteen.toFixed(0)} a minute`);
});

test('the ace loses at most 15 hull a minute past sector 6', () => {
  for (const [k, hull] of hullBySector('ringfort', [6, 10, 14], 'ace').entries()) assert.ok(hull <= 15, `sector ${6 + 4 * k}: ${hull.toFixed(1)}`);
});

test('at least 50% of the shells fired at the strafer hurt it, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('strafer', phase);
    assert.ok(landing(r) >= 0.5, `phase ${phase}: ${r.landed.toFixed(1)} of ${r.shells.toFixed(1)} shells`);
  }
});

test('at most 15% of the shells fired at the ace hurt it', () => {
  const landed = PHASES.reduce((n, phase) => n + of('ace', phase).landed, 0), shells = PHASES.reduce((n, phase) => n + of('ace', phase).shells, 0);
  assert.ok(shells > 0 && landed / shells <= 0.15, `${landed.toFixed(1)} of ${shells.toFixed(1)} shells`);
});

test('the ace loses at most 10 hull a minute, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('ace', phase);
    assert.ok(r.hull <= 10, `phase ${phase}: ${r.hull.toFixed(1)} a minute`);
  }
});

test('hurt, it gets harder: the strafer loses at least as much hull in phase 3 as in phase 2, and in 2 as in 1', () => {
  const [one, two, three] = PHASES.map((phase) => of('strafer', phase).hull);
  assert.ok(two >= one && three >= two, `${one.toFixed(1)}, ${two.toFixed(1)}, ${three.toFixed(1)} a minute`);
});
