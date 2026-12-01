// The fleet battle's balance in the sim (the fleet battles design, §4 and "Built: PR 3"): the unaided battle, the
// Compact's Meridian against the Hegemony's Bastion, is even whichever side you fly for and lasts about seven minutes;
// a player's best play wins it clearly but not instantly; your rank tilts it by no more than about a sixth. Whole
// battles flown: the slowest tests of the suite, each battle a few seconds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { battleSector, capitalsOf, fly } from './battlekit.js';
import { breakPart } from './capitalkit.js';
import { isDefence } from '../src/sim/battle.js';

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

/**
 * A player's best play, modelled: from the capitals' arrival, the rival's parts broken one after another as a starting
 * pulse gun (80 a second, half of it landing) does, with PLAY_MOVE seconds to fly to the next: its engines first (its
 * guns down to the floor), then its rings' emitters if it has them (its sections open), then its other defences.
 */
const PLAY_DPS = 40;
const PLAY_MOVE = 6;

test("a player's best play wins clearly but not instantly", (t) => {
  const sim = battleSector({ seed: SEEDS[0] });
  let order = null, next = 0;
  const result = battleTo(sim, (s, ours, theirs, t) => {
    order ??= [(p) => p.role === 'engine', (p) => p.role === 'emitter', (p) => isDefence(p) && p.role !== 'emitter'].flatMap((f) => theirs.parts.filter(f));
    while (order.length && !order[0].alive) order.shift(); // what the bombers broke meanwhile
    if (!order.length || t < next) return;
    const p = order.shift();
    next = t + (p.dmg.hullMax + p.dmg.shieldMax) / PLAY_DPS + PLAY_MOVE;
    breakPart(s, p);
  });
  t.diagnostic(`best play: ${said(result)}`);
  assert.ok(result.margin > 0.4, `won with your bar ${(result.margin * 100).toFixed(0)}% ahead`);
  assert.ok(result.length > 3 * 60, `in ${(result.length / 60).toFixed(1)} min`);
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
