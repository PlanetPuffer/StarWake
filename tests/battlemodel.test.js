// The fleet battle's balance in the sim (the fleet battles design, §4 and "Built: PR 3"): the unaided battle, the
// Compact's Meridian against the Hegemony's Bastion, is even whichever side you fly for and lasts about seven minutes;
// a player's best play wins it, by more than average play; your rank tilts it by no more than about a sixth. Whole
// battles flown: the slowest tests of the suite, each battle a few seconds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { battleSector, capitalsOf, fly } from './battlekit.js';
import { flyBattle } from './battlepilots.js';

const SEEDS = [1, 2, 3, 4, 5, 6]; // one battle's margin swings by up to a tenth of a bar: the mean over six holds
/** The most a battle is flown (s): past it, it dragged. */
const LONGEST = 10 * 60;

/**
 * Fly a battle until the first hull bar falls (or LONGEST), each step handing `each` the sim: its length from the
 * capitals' arrival (s) and its margin (your bar less the rival's, as a share of a full one).
 */
function battleTo(sim, each = () => {}) {
  fly(sim, CAPITAL_ARRIVAL + 0.5);
  const { ours, theirs } = capitalsOf(sim), start = sim.time;
  fly(sim, LONGEST, () => {
    each(sim, ours, theirs, sim.time - start);
    return ours.hullBar.hp <= 0 || theirs.hullBar.hp <= 0;
  });
  return { length: sim.time - start, margin: (ours.hullBar.hp - theirs.hullBar.hp) / ours.hullBar.max };
}

const unaided = (rank, side = 'compact') => SEEDS.map((seed) => battleTo(battleSector({ seed, rank, side, rival: side === 'compact' ? 'hegemony' : 'compact' })));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const plain = unaided(0); // the Meridian yours, the Bastion the rival's
const hegemony = unaided(0, 'hegemony'); // the other way round

const said = (r) => `${(r.length / 60).toFixed(2)} min, margin ${r.margin.toFixed(3)}`;

test('unaided the battle is even either way round: whichever bar falls first, the other is under 15% left; over the seeds neither side is favoured', (t) => {
  t.diagnostic(`unaided, for the Compact: ${plain.map(said).join('; ')}`);
  t.diagnostic(`unaided, for the Hegemony: ${hegemony.map(said).join('; ')}`);
  for (const run of [plain, hegemony]) {
    for (const { margin } of run) assert.ok(Math.abs(margin) < 0.15, `the winner's bar at ${(Math.abs(margin) * 100).toFixed(0)}%`);
    assert.ok(Math.abs(mean(run.map((r) => r.margin))) < 0.1, `mean margin ${mean(run.map((r) => r.margin)).toFixed(3)}`);
  }
});

test('unaided it lasts about seven minutes: six to nine', () => {
  for (const { length } of [...plain, ...hegemony]) assert.ok(length > 6 * 60 && length < 9 * 60, `${(length / 60).toFixed(1)} min`);
});

// That best play won by over 0.4 is retired (the fleet war design, "Decided by the owner"), and what replaces it, win
// rates by pilot, is build 4's. Until then: best play still wins, does better than average play, and not at once. The
// pilots really fly and shoot (see battlepilots.js; tests/tools/fleetwar.mjs flies as many battles as you ask).
test("a player's best play wins, by more than average play does, but not instantly", (t) => {
  const run = (hands) => ['compact', 'hegemony'].map((side) => flyBattle({ hands, side }));
  const strong = run('strong'), average = run('average');
  t.diagnostic(`strong: ${strong.map(said).join('; ')}`);
  t.diagnostic(`average: ${average.map(said).join('; ')}`);
  strong.forEach((r, i) => {
    assert.ok(r.margin > 0, `won: ${said(r)}`);
    assert.ok(r.margin > average[i].margin, `${said(r)}, average ${said(average[i])}`);
    assert.ok(r.length > 3 * 60, `in ${(r.length / 60).toFixed(1)} min`);
  });
});

// That the perks toughen your side's fleet is battlesim.test.js's; here only their bound. A Grand Marshal's tilt
// (about +0.06 with two Meridians, about 0 to +0.02 Meridian against Bastion) is within one seed's swing, so its sign
// is not asserted.
test('your rank tilts the unaided battle by no more than about a sixth: a Grand Marshal\'s fleet against none', (t) => {
  const marshal = unaided(10);
  t.diagnostic(`Grand Marshal: ${marshal.map(said).join('; ')}`);
  const tilt = mean(marshal.map((r) => r.margin)) - mean(plain.map((r) => r.margin));
  t.diagnostic(`tilt ${tilt.toFixed(3)}`);
  assert.ok(Math.abs(tilt) <= 1 / 6, `tilt ${tilt.toFixed(3)} of a bar`);
});
