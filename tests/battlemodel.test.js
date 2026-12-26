// The fleet battle's balance in the sim (the fleet battles design, §4 and "Built: PR 3"): the unaided battle, the
// Compact's Meridian against the Hegemony's Bastion, is even whichever side you fly for and lasts about seven minutes;
// players' win rates by how they fly, against the rival's squadron; your rank tilts it by no more than about a sixth. Whole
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

const MARGIN = 0.15; // an unaided battle ends within this…
// …save one: the owner, on 2026-12-23, told that "1 battle in 576 ended at 16%" against the 15% limit: "Sure that's fine."
// So at most one in 576 may pass it, which in the few flown here is one at most, and none may pass PAST.
const PAST = 0.165;

const unaided = (rank, side = 'compact') => SEEDS.map((seed) => battleTo(battleSector({ seed, rank, side, rival: side === 'compact' ? 'hegemony' : 'compact' })));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const plain = unaided(0); // the Meridian yours, the Bastion the rival's
const hegemony = unaided(0, 'hegemony'); // the other way round

const said = (r) => `${(r.length / 60).toFixed(2)} min, margin ${r.margin.toFixed(3)}`;

test('unaided the battle is even either way round: whichever bar falls first, the other is under 15% left, save one battle at most, under 16.5%; over the seeds neither side is favoured', (t) => {
  t.diagnostic(`unaided, for the Compact: ${plain.map(said).join('; ')}`);
  t.diagnostic(`unaided, for the Hegemony: ${hegemony.map(said).join('; ')}`);
  const past = [...plain, ...hegemony].filter((r) => Math.abs(r.margin) >= MARGIN);
  assert.ok(past.length <= 1, `past ${MARGIN}: ${past.map(said).join('; ')}`);
  for (const run of [plain, hegemony]) {
    for (const { margin } of run) assert.ok(Math.abs(margin) < PAST, `the winner's bar at ${(Math.abs(margin) * 100).toFixed(1)}%`);
    assert.ok(Math.abs(mean(run.map((r) => r.margin))) < 0.1, `mean margin ${mean(run.map((r) => r.margin)).toFixed(3)}`);
  }
});

test('unaided it lasts about seven minutes: six to nine', () => {
  for (const { length } of [...plain, ...hegemony]) assert.ok(length > 6 * 60 && length < 9 * 60, `${(length / 60).toFixed(1)} min`);
});

// Win rates by pilot (the fleet war design, §8): strong about 70%, average 50 to 55, weak 30, against the rival's named
// squadron, over 24 battles a side each (tests/tools/fleetwar.mjs; the figures are in the spec's "Built"). The suite
// flies a sample, the first seeds a side, and holds what a sample can: no walkover and none over at once, strong
// play ahead of average and average of weak. Strong play still wins every battle, over the band: the owner's to decide.
const SAMPLE = [1, 2, 3, 4];
// Weak hands win three battles in ten: of eight they win none one time in seventeen, by luck alone, so what they win is
// counted over the first WEAK seeds a side, where a share outside an eighth to a half is luck less than once in a hundred.
const WEAK = 20;
const sample = (hands, seeds) => ['compact', 'hegemony'].flatMap((side) => seeds.map((seed) => flyBattle({ hands, side, seed })));

test('win rates by pilot, a sample: strong wins, average about half of them, weak do worse, none in under three minutes', (t) => {
  const run = (hands) => sample(hands, SAMPLE);
  const [strong, average, weak] = ['strong', 'average', 'weak'].map(run);
  const won = (rs) => rs.filter((r) => r.margin > 0).length;
  for (const [name, rs] of [['strong', strong], ['average', average], ['weak', weak]]) {
    t.diagnostic(`${name} won ${won(rs)} of ${rs.length}: ${rs.map(said).join('; ')}`);
    for (const r of rs) assert.ok(r.over && r.length > 3 * 60, `${name} in ${(r.length / 60).toFixed(1)} min`);
  }
  assert.ok(won(strong) >= 5, `strong won ${won(strong)} of 8`);
  assert.ok(won(average) >= 2 && won(average) <= 6, `average won ${won(average)} of 8`);
  assert.ok(mean(strong.map((r) => r.margin)) > mean(average.map((r) => r.margin)) && mean(average.map((r) => r.margin)) > mean(weak.map((r) => r.margin)));
});

test('weak hands win some of their battles and no more than half: an eighth to a half', (t) => {
  const flown = sample('weak', Array.from({ length: WEAK }, (_, i) => i + 1)), won = flown.filter((r) => r.margin > 0).length;
  t.diagnostic(`weak won ${won} of ${flown.length}, margin ${mean(flown.map((r) => r.margin)).toFixed(3)}`);
  for (const r of flown) assert.ok(r.over && r.length > 3 * 60, `in ${(r.length / 60).toFixed(1)} min`);
  assert.ok(won >= flown.length / 8 && won <= flown.length / 2, `weak won ${won} of ${flown.length}`);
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
