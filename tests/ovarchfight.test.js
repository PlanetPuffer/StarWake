// The ovarch's fight harness (the boss rework's design, The harness): a strafer at its station (260), a far strafer
// (500) and an ace fight it in each phase at sector 6's damage scale (where a run first meets it), in a stock
// Wayfarer, and each band says what must get through to them. The table it prints is the PR's before and after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged } from './fightkit.js';

const PHASES = [1, 2, 3];
const runs = {};
/** The averaged fight of `pilot` in `phase`, worked out once. */
const of = (pilot, phase) => (runs[`${pilot} ${phase}`] ??= averaged('ovarch', phase, pilot));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the table', () => {
  const rows = [];
  for (const pilot of ['strafer', 'far', 'ace']) for (const phase of PHASES) {
    const r = of(pilot, phase);
    rows.push(`${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  lobs ${r.splashed.toFixed(1)}/${r.lobs.toFixed(1)}  streams ${r.crossed.toFixed(1)}/${r.streams.toFixed(1)}  nips ${r.fins.toFixed(1).padStart(4)}  cloud ${r.cloud.toFixed(0).padStart(4)}  hits ${r.bolts.toFixed(1).padStart(5)}`);
  }
  console.log(`ovarch, sector ${FIGHT_SECTORS.ovarch}, a minute a phase (pilot, phase: damage taken, hull lost, lobs that splashed/fired, streams that crossed/fired, fin nips, damage from the cloud, other hits)\n${rows.join('\n')}`);
});

test('the strafer loses at least 40 hull a minute, over the three phases', () => {
  const hull = mean(PHASES.map((phase) => of('strafer', phase).hull));
  assert.ok(hull >= 40, `${hull.toFixed(1)} a minute`);
});

test('hanging back does not save you: the far strafer loses at least 25 hull a minute, over the three phases', () => {
  const hull = mean(PHASES.map((phase) => of('far', phase).hull));
  assert.ok(hull >= 25, `${hull.toFixed(1)} a minute`);
});

test('the ace loses at most 10 hull a minute, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('ace', phase);
    assert.ok(r.hull <= 10, `phase ${phase}: ${r.hull.toFixed(1)} a minute`);
  }
});

test('the stream crosses the strafer on at least half its streams', () => {
  const r = of('strafer', 3);
  assert.ok(r.streams > 0 && r.crossed / r.streams >= 0.5, `${r.crossed.toFixed(1)} of ${r.streams.toFixed(1)} streams`);
});

test('a dodge works: the stream crosses the ace on at most 15% of its streams', () => {
  const r = of('ace', 3);
  assert.ok(r.streams > 0 && r.crossed / r.streams <= 0.15, `${r.crossed.toFixed(1)} of ${r.streams.toFixed(1)} streams`);
});

test('the stream bites: the strafer loses at least as much hull in phase 3 as in phase 2', () => {
  const two = of('strafer', 2).hull, three = of('strafer', 3).hull;
  assert.ok(three >= two, `${two.toFixed(1)}, then ${three.toFixed(1)} a minute`);
});
