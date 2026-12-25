// The Ironmaw's fight harness (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, The harness; its launchers: 2026-12-24-four-bosses-design.md §2): a strafer and an
// ace fight it in each phase at sector 8's damage scale (where a run first meets it), in a stock Wayfarer, circling at
// 450, with a close strafer at 250 (its front's band), and each band says what must get through to them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged } from './fightkit.js';
import { RAIL } from '../src/sim/ai.js';
import { difficulty } from '../src/sim/run.js';

const PHASES = [1, 2, 3];
const runs = {};
/** Banks downed before the fight: half (every other in their order), or all. */
const SETUPS = {
  none: undefined,
  half: (sim, boss) => { for (const b of boss.parts) if (b.role === 'capacitor' && b.mount.order % 2 === 1) b.alive = false; },
  all: (sim, boss) => { for (const b of boss.parts) if (b.role === 'capacitor') b.alive = false; },
};
/** The averaged fight of `pilot` in `phase` with `banks` downed, worked out once. */
const of = (pilot, phase, banks = 'none') => (runs[`${pilot} ${phase} ${banks}`] ??= averaged('ironmaw', phase, pilot, SETUPS[banks]));
const landing = (r) => (r.rails > 0 ? r.railed / r.rails : 0);
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sum = (f) => PHASES.reduce((n, phase) => n + f(phase), 0);

test('the table', () => {
  const rows = [];
  for (const pilot of ['strafer', 'close', 'ace']) for (const phase of PHASES) {
    const r = of(pilot, phase);
    rows.push(`${pilot.padEnd(7)} ${phase}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  rails ${r.railed.toFixed(1)}/${r.rails.toFixed(1)}  other ${(r.taken - r.railed * RAIL.damage * difficulty(FIGHT_SECTORS.ironmaw).damage).toFixed(0).padStart(4)}  bolts ${r.bolts.toFixed(1).padStart(5)}  spits ${r.spits.toFixed(1).padStart(4)}  blades ${r.bladed.toFixed(1)}/${r.blades.toFixed(1)}  slams ${r.slammed.toFixed(1)}/${r.slams.toFixed(1)}`);
  }
  for (const banks of ['half', 'all']) for (const phase of PHASES) {
    const r = of('strafer', phase, banks);
    rows.push(`strafer ${phase}  ${banks} banks down  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  rails ${r.railed.toFixed(1)}/${r.rails.toFixed(1)}`);
  }
  console.log(`ironmaw, sector ${FIGHT_SECTORS.ironmaw}, a minute a phase (pilot, phase: damage taken, hull lost, rail shots landed/fired, all but the rail, bolt (shrapnel) and wave hits, spits, blades landed/thrown, saw touches, slams landed/made)\n${rows.join('\n')}`);
});

test('the strafer loses at least 40 hull a minute, over the three phases', () => {
  const hull = mean(PHASES.map((phase) => of('strafer', phase).hull));
  assert.ok(hull >= 40, `${hull.toFixed(1)} a minute`);
});

test('at least 50% of the rail shots fired at the strafer hurt it, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('strafer', phase);
    assert.ok(r.rails > 0 && landing(r) >= 0.5, `phase ${phase}: ${r.railed.toFixed(1)} of ${r.rails.toFixed(1)}`);
  }
});

test('at most 15% of the rail shots fired at the ace hurt it', () => {
  const railed = sum((phase) => of('ace', phase).railed), rails = sum((phase) => of('ace', phase).rails);
  assert.ok(rails > 0 && railed / rails <= 0.15, `${railed.toFixed(1)} of ${rails.toFixed(1)}`);
});

test('getting close is deadly: the strafer circling at 250 loses at least twice the hull of the one at 450, in phases 1 and 3', () => {
  for (const phase of [1, 3]) { // phase 2's figure is its own, in ironmawclose.test.js
    const close = of('close', phase).hull, far = of('strafer', phase).hull;
    assert.ok(close >= 2 * far, `phase ${phase}: ${close.toFixed(0)} against ${far.toFixed(0)}`);
  }
});

test('the ace loses at most 10 hull a minute, in every phase', () => {
  for (const phase of PHASES) {
    const r = of('ace', phase);
    assert.ok(r.hull <= 10, `phase ${phase}: ${r.hull.toFixed(1)} a minute`);
  }
});

test('the banks matter: half of them down, the strafer sees at most 70% of the shots; all of them, none', () => {
  const full = sum((phase) => of('strafer', phase).rails), half = sum((phase) => of('strafer', phase, 'half').rails);
  assert.ok(half <= 0.7 * full, `${half.toFixed(1)} of ${full.toFixed(1)}`);
  assert.equal(sum((phase) => of('strafer', phase, 'all').rails), 0);
});
