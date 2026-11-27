// The fleet battle's balance in the sim (the fleet battles design, §4 and "Built: PR 3"): the unaided battle is even
// and lasts about seven minutes; a player's best play wins it clearly but not instantly; your rank tilts it by no more
// than about a sixth. Whole battles flown: the slowest tests of the suite, each battle a few seconds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { battleSector, capitalsOf, fly } from './battlekit.js';
import { breakPart } from './capitalkit.js';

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

const unaided = (rank) => SEEDS.map((seed) => battleTo(battleSector({ seed, rank })));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const plain = unaided(0);

const said = (r) => `${(r.length / 60).toFixed(2)} min, margin ${r.margin.toFixed(3)}`;

test('unaided the battle is even: whichever bar falls first, the other is under 15% left; over the seeds neither side is favoured', (t) => {
  t.diagnostic(`unaided: ${plain.map(said).join('; ')}`);
  for (const { margin } of plain) assert.ok(Math.abs(margin) < 0.15, `the winner's bar at ${(Math.abs(margin) * 100).toFixed(0)}%`);
  assert.ok(Math.abs(mean(plain.map((r) => r.margin))) < 0.1, `mean margin ${mean(plain.map((r) => r.margin)).toFixed(3)}`);
});

test('unaided it lasts about seven minutes: six to nine', () => {
  for (const { length } of plain) assert.ok(length > 6 * 60 && length < 9 * 60, `${(length / 60).toFixed(1)} min`);
});

/**
 * A player's best play, modelled: from the capitals' arrival, the rival's parts broken one after another as a starting
 * pulse gun (80 a second, half of it landing) does, with PLAY_MOVE seconds to fly to the next: its engines first (its
 * guns down to the floor), then its rings' emitters (its sections open), then its turrets (its defences).
 */
const PLAY_DPS = 40;
const PLAY_MOVE = 6;

test("a player's best play wins clearly but not instantly", (t) => {
  const sim = battleSector({ seed: SEEDS[0] });
  let order = null, next = 0;
  const result = battleTo(sim, (s, ours, theirs, t) => {
    order ??= ['engine', 'emitter', 'pdturret'].flatMap((role) => theirs.parts.filter((p) => p.role === role));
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

test('your rank tilts the unaided battle by no more than about a sixth: a Grand Marshal\'s fleet against none', (t) => {
  const marshal = unaided(10);
  t.diagnostic(`Grand Marshal: ${marshal.map(said).join('; ')}`);
  const tilt = mean(marshal.map((r) => r.margin)) - mean(plain.map((r) => r.margin));
  assert.ok(tilt > 0, `a tilt your way: ${tilt.toFixed(3)}`);
  t.diagnostic(`tilt ${tilt.toFixed(3)}`);
  assert.ok(tilt <= 1 / 6, `tilt ${tilt.toFixed(3)} of a bar`);
});
