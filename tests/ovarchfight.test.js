// The ovarch's fight harness (the boss rework's design, The harness): a strafer at its station, a far strafer
// (500) and an ace fight it in each phase at sector 6's damage scale (where a run first meets it), in a stock
// Wayfarer, and each band says what must get through to them. The table it prints is the PR's before and after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged, hullBySector } from './fightkit.js';

const PHASES = [1, 2, 3];
const runs = {};
/** The averaged fight of `pilot` in `phase`, worked out once. */
const of = (pilot, phase) => (runs[`${pilot} ${phase}`] ??= averaged('ovarch', phase, pilot));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the table', () => {
  const rows = [];
  for (const pilot of ['strafer', 'far', 'ace']) for (const phase of PHASES) {
    const r = of(pilot, phase);
    rows.push(`${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  globs ${r.splashed.toFixed(1)}/${r.lobs.toFixed(1)}  jets ${r.crossed.toFixed(1)}/${r.streams.toFixed(1)}  walls ${r.walled.toFixed(1)}/${r.walls.toFixed(1)}  nips ${r.fins.toFixed(1).padStart(4)}  cloud ${r.cloud.toFixed(0).padStart(4)}  hits ${r.bolts.toFixed(1).padStart(5)}`);
  }
  console.log(`ovarch, sector ${FIGHT_SECTORS.ovarch}, a minute a phase (pilot, phase: damage taken, hull lost, globs that splashed/fired, jets that hit/fired, bursts that struck/burst, fin nips, damage from the cloud, other hits)\n${rows.join('\n')}`);
});

test('the strafer loses at least 150 hull a minute over the three phases, and at least 60 in every one', () => {
  const hull = PHASES.map((phase) => of('strafer', phase).hull);
  assert.ok(mean(hull) >= 150, `${mean(hull).toFixed(1)} a minute`);
  hull.forEach((h, k) => assert.ok(h >= 60, `phase ${k + 1}: ${h.toFixed(1)} a minute`));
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

test('a jet hits the strafer at least half the time, and the ace, changing course as its line stops, at most 15%', () => {
  for (const phase of [2, 3]) {
    const strafer = of('strafer', phase), ace = of('ace', phase);
    assert.ok(strafer.streams > 0 && strafer.crossed / strafer.streams >= 0.5, `phase ${phase}: ${strafer.crossed.toFixed(1)} of ${strafer.streams.toFixed(1)} on the strafer`);
    assert.ok(ace.streams > 0 && ace.crossed / ace.streams <= 0.15, `phase ${phase}: ${ace.crossed.toFixed(1)} of ${ace.streams.toFixed(1)} on the ace`);
  }
});

test("by phase it takes at least 800, 1,000 and 1,200 hull a minute off a pilot who never dodges, and 30, 45 and 60 damage off one who reads it, each phase no less than the last", () => {
  const least = { strafer: [800, 1000, 1200], ace: [30, 45, 60] };
  for (const [pilot, key] of [['strafer', 'hull'], ['ace', 'taken']]) {
    const got = PHASES.map((phase) => of(pilot, phase)[key]);
    got.forEach((x, k) => assert.ok(x >= least[pilot][k] && x >= (got[k - 1] ?? 0), `${pilot}: ${got.map((n) => n.toFixed(0))}`));
  }
});

test('the wall strikes the strafer and never the ace, who boosts out at its tell', () => {
  for (const phase of PHASES) {
    const strafer = of('strafer', phase), ace = of('ace', phase);
    assert.ok(strafer.walls >= 3 && strafer.walled >= strafer.walls * 0.8, `phase ${phase}: ${strafer.walled.toFixed(1)} of ${strafer.walls.toFixed(1)}`);
    assert.ok(ace.walls >= 3 && ace.walled === 0, `phase ${phase}: the ace struck ${ace.walled.toFixed(1)} of ${ace.walls.toFixed(1)}`);
  }
});

test('past sector 6 it hits harder: the strafer loses more at sector 10 than at 6, and more at 14; the ace at most 15', () => {
  const [six, ten, fourteen] = hullBySector('ovarch', [6, 10, 14], 'strafer');
  assert.ok(ten > six && fourteen > ten, `${six.toFixed(0)}, ${ten.toFixed(0)}, ${fourteen.toFixed(0)} a minute`);
  for (const [k, hull] of hullBySector('ovarch', [6, 10, 14], 'ace').entries()) assert.ok(hull <= 15, `sector ${6 + 4 * k}: the ace loses ${hull.toFixed(1)} a minute`);
});
