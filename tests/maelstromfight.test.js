// The maelstrom's fight harness (the four bosses' design §2 and §10): a strafer and a far strafer, who never dodge, and
// an ace, who flies for the beams' door, fight it in each phase in a stock Wayfarer, at sector 8's damage scale, where
// the fight it replaced was measured (tests/tools/fightsectors.mjs, the pull, horizon and flung rocks, 25 December 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { averaged } from './fightkit.js';

const SECTOR = 8, PHASES = [1, 2, 3];
/** What the fight it replaced took off each pilot by phase: damage before the shield, and hull. No new fight may take less. */
const BEFORE = Object.freeze({
  strafer: { taken: [330, 404, 490], hull: [0, 8, 233] },
  far: { taken: [310, 394, 490], hull: [0, 14, 240] },
});
const runs = {};
/** The averaged fight of `pilot` in `phase`, worked out once. */
const of = (pilot, phase) => (runs[`${pilot} ${phase}`] ??= averaged('maelstrom', phase, pilot, undefined, SECTOR));
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

test('the table', () => {
  const rows = [];
  for (const pilot of ['strafer', 'far', 'ace']) for (const phase of PHASES) {
    const r = of(pilot, phase);
    rows.push(`${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  volleys that hit ${r.beamed.toFixed(1)} of ${r.volleys.toFixed(1)}  orbs ${r.struck.toFixed(1).padStart(4)} of ${r.flung.toFixed(1).padStart(4)}  bolts ${r.bolts.toFixed(1).padStart(5)}  parts broken ${r.broken.toFixed(1)}`);
  }
  console.log(`maelstrom, sector ${SECTOR}, a minute a phase (pilot, phase: damage taken, hull lost, volleys of beams that hit of those laid, orbs that struck of those flung, bolt hits, its parts broken)\n${rows.join('\n')}`);
});

test('no less dangerous than the fight it replaced: in every phase a pilot who never dodges takes and loses at least as much', () => {
  for (const [pilot, before] of Object.entries(BEFORE)) for (const phase of PHASES) {
    const r = of(pilot, phase);
    assert.ok(r.taken >= before.taken[phase - 1], `${pilot}, phase ${phase}: takes ${r.taken.toFixed(0)}, before ${before.taken[phase - 1]}`);
    assert.ok(r.hull >= before.hull[phase - 1], `${pilot}, phase ${phase}: loses ${r.hull.toFixed(0)}, before ${before.hull[phase - 1]}`);
  }
});

test('one who reads it takes at least 40 a minute over the three phases, and loses at most 10 hull in each', () => {
  const taken = sum(PHASES.map((phase) => of('ace', phase).taken)) / PHASES.length;
  assert.ok(taken >= 40, `${taken.toFixed(0)} a minute`);
  for (const phase of PHASES) assert.ok(of('ace', phase).hull <= 10, `phase ${phase}: ${of('ace', phase).hull.toFixed(1)} hull a minute`);
});

test('hurt, it gets harder: each phase takes at least as much as the one before, off the strafer and off the ace from first to last', () => {
  for (const key of ['taken', 'hull']) {
    const [one, two, three] = PHASES.map((phase) => of('strafer', phase)[key]);
    assert.ok(one > 0 && two >= one && three >= two, `${key}: ${one.toFixed(0)}, ${two.toFixed(0)}, ${three.toFixed(0)}`);
  }
  assert.ok(of('ace', 3).taken >= of('ace', 1).taken, `the ace: ${of('ace', 1).taken.toFixed(0)}, ${of('ace', 3).taken.toFixed(0)}`);
});

test('a volley hits the strafer at least half the time, and the ace, flying for the door, at most 15%', () => {
  for (const phase of PHASES) {
    const strafer = of('strafer', phase), ace = of('ace', phase);
    assert.ok(strafer.volleys > 0 && strafer.beamed / strafer.volleys >= 0.5, `phase ${phase}: ${strafer.beamed.toFixed(1)} of ${strafer.volleys.toFixed(1)} on the strafer`);
    assert.ok(ace.volleys > 0 && ace.beamed / ace.volleys <= 0.15, `phase ${phase}: ${ace.beamed.toFixed(1)} of ${ace.volleys.toFixed(1)} on the ace`);
  }
});

test('the ace fights it, not flees it: it breaks at least two of its parts a minute, in every phase', () => {
  for (const phase of PHASES) assert.ok(of('ace', phase).broken >= 2, `phase ${phase}: ${of('ace', phase).broken.toFixed(1)} a minute`);
});
