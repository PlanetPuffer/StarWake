// The squadron duel's pure rules (docs/superpowers/specs/2026-12-21-squadron-duel-design.md, §4 and §4.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { castFor, newWar } from '../src/sim/campaign.js';
import { DUEL, DUEL_NERVE, duelDue, duelTier, duelists, halfWave, judge, theirShips } from '../src/sim/duel.js';
import { TIER_XP, rivalKit } from '../src/sim/pilots.js';
import { SQUAD, createSide, fallingBack, gain, lose, recover, stepNerve } from '../src/sim/squad.js';
import { matesAt } from './handskit.js';

const cast = (seed = 3) => castFor(newWar(seed).campaign, 'compact');
const pick = (over = {}) => duelists(createRng(1).fork('duel'), {
  squadron: matesAt('compact', 'regular', 4), cast: cast(), places: 4, theirs: 5, sector: 8, side: 'compact', rank: 0, ...over,
});

test('a duel card is due from sector 4, never when one of the last two sectors flown was a duel, nor with no fit mate', () => {
  const mates = [{ id: 'a' }];
  assert.equal(duelDue({ sector: 3, lastDuel: 0, mates }), false);
  assert.equal(duelDue({ sector: 4, lastDuel: 0, mates }), true);
  assert.equal(duelDue({ sector: 7, lastDuel: 6, mates }), false, 'the sector just flown');
  assert.equal(duelDue({ sector: 8, lastDuel: 6, mates }), false, 'two back');
  assert.equal(duelDue({ sector: 9, lastDuel: 6, mates }), true);
  assert.equal(duelDue({ sector: 9, lastDuel: 0, mates: [] }), false);
});

test("their tier is your named mates' average, rounded down, and rookies and regulars meet one more than your places", () => {
  const of = (...t) => duelTier(t.map((tier) => ({ tier })));
  assert.equal(of('veteran', 'veteran', 'regular'), 'regular');
  assert.equal(of('veteran', 'veteran'), 'veteran');
  assert.equal(of('rookie', 'veteran'), 'regular');
  assert.equal(of('rookie', 'regular'), 'rookie');
  assert.deepEqual([2, 3, 4].map((n) => theirShips(n, 'regular')), [3, 4, 5]);
  assert.deepEqual([2, 3, 4].map((n) => theirShips(n, 'rookie')), [3, 4, 5]);
  assert.deepEqual([2, 3, 4].map((n) => theirShips(n, 'veteran')), [2, 3, 4]);
  assert.equal(theirShips(5, 'regular'), DUEL.most);
});

test("who flies: your mates then reserves to your places; theirs at your mates' tier, their kit re-drawn, a leader first", () => {
  const { mates, theirs } = pick({ squadron: matesAt('compact', 'regular', 2) });
  assert.equal(mates.length, 4);
  assert.deepEqual(mates.map((m) => Boolean(m.reserve)), [false, false, true, true]);
  assert.ok(mates.every((m) => m.tier === 'regular'));
  assert.deepEqual(mates.slice(2).map((m) => m.callsign), ['RESERVE', 'RESERVE 2']);
  assert.equal(theirs.length, 5);
  assert.ok(theirs.every((p) => p.tier === 'regular'));
  for (const p of theirs) assert.deepEqual(p.kit, rivalKit(p.seed, 'regular'));
  assert.equal(new Set(theirs.map((p) => p.id)).size, 5);
  assert.deepEqual(pick({ squadron: matesAt('compact', 'regular', 2) }).theirs, theirs, "drawn from the duel's seed");
});

test('from sector 10 their leader is a tier up; a rival with a score leads', () => {
  const owed = cast().map((p, i) => ({ ...p, rival: i === 5 }));
  const early = pick({ cast: owed, sector: 9 }).theirs, late = pick({ cast: owed, sector: 10 }).theirs;
  assert.equal(early[0].tier, 'regular');
  if (early.some((p) => p.rival)) assert.equal(early[0].rival, true);
  assert.equal(late[0].tier, 'veteran');
  assert.ok(late.slice(1).every((p) => p.tier === 'regular'));
});

test('too few fit rivals: the places are filled with reserves', () => {
  const { theirs } = pick({ cast: cast().slice(0, 2) });
  assert.equal(theirs.length, 5);
  assert.equal(theirs.filter((p) => p.reserve).length, 3);
  assert.ok(theirs.every((p) => p.side === 'hegemony'));
  assert.equal(theirs[0].reserve, undefined, 'a named one leads');
});

test('the opening wave is half a wave, with no rogue raid or reaver in it', () => {
  const wave = [{ role: 'dart', count: 3 }, { role: 'strafer', count: 1 }, { role: 'strafer', count: 2 }, { role: 'dart', count: 3, raid: true }, { role: 'reaver', count: 1 }];
  const half = halfWave(wave);
  assert.equal(half.reduce((n, g) => n + g.count, 0), 3);
  assert.ok(half.every((g) => !g.raid && g.role !== 'reaver'));
  assert.equal(wave[0].count, 3, 'the plan passed is unchanged');
});

test('a side breaking decides it; both at once is a draw', () => {
  const sides = () => [createSide([1, 2, 3, 4]), createSide([5, 6, 7, 8, 9])];
  let [ours, theirs] = sides();
  assert.equal(judge(ours, theirs, 10), null);
  theirs.broken = true;
  assert.equal(judge(ours, theirs, 10), 'won');
  [ours, theirs] = sides();
  ours.broken = true;
  assert.equal(judge(ours, theirs, 10), 'lost');
  theirs.broken = true;
  assert.equal(judge(ours, theirs, 10), 'drawn');
});

test("after the limit the smaller share of its nerve breaks; within a tenth it is drawn", () => {
  const ours = createSide([1, 2, 3, 4]), theirs = createSide([5, 6, 7, 8, 9]);
  assert.equal(judge(ours, theirs, DUEL.limit), 'drawn', 'level');
  lose(theirs, 6); // 3.5 of 5: 0.7
  assert.equal(judge(ours, theirs, DUEL.limit - 0.1), null);
  assert.equal(judge(ours, theirs, DUEL.limit), 'won');
  ours.nerve = 3; // 0.75 against 0.7: within a tenth
  assert.equal(judge(ours, theirs, DUEL.limit), 'drawn');
  ours.nerve = 2; // 0.5
  assert.equal(judge(ours, theirs, DUEL.limit), 'lost');
});

test('reserve pilots are at the tier asked', () => {
  const { mates } = pick({ squadron: matesAt('compact', 'veteran', 1) });
  assert.ok(mates.every((m) => m.tier === 'veteran'));
  assert.ok(TIER_XP.veteran > 0);
});

const duelSide = (size) => createSide(Array.from({ length: size }, (_, i) => i), DUEL_NERVE);
/** `side`'s pilots, `hulls[id]` of their hull, the rest whole. */
const members = (side, hulls = {}, more = {}) => Array.from({ length: side.size }, (_, id) => ({ id, hull: hulls[id] ?? 1, stubborn: false, ...more }));

test('no loss breaks a side while it has a ship to fight with, a side of five only at its last one', () => {
  for (const size of [2, 3, 4, 5]) {
    const side = duelSide(size), breaksAt = size >= 5 ? size - 1 : size;
    for (let lost = 1; lost <= breaksAt; lost++) {
      lose(side, lost === 1 ? side.leader : lost - 1);
      assert.equal(stepNerve(side, members(side), 0.1).broke, lost === breaksAt, `${size}: ${lost} lost`);
    }
  }
});

test('a side with nobody left to fight breaks, whatever nerve those who ran have left it', () => {
  const side = duelSide(2);
  stepNerve(side, members(side, { 0: 0.2, 1: 0.2 }), 0.1);
  stepNerve(side, members(side, { 0: 0.05, 1: 0.05 }), 0.1);
  assert.equal(side.broken, false);
  stepNerve(side, members(side), SQUAD.leave);
  assert.ok(side.nerve > 0);
  assert.equal(side.broken, true);
});

test('the first time a pilot is badly hurt they fall back, and are in again with their shield', () => {
  const side = duelSide(4);
  const first = stepNerve(side, members(side, { 1: 0.2 }), 0.1);
  assert.deepEqual([first.fell, first.pulled], [[1], []]);
  assert.equal(side.nerve, 4, 'it costs nothing');
  assert.ok(fallingBack(side, 1));
  const dmg = { shield: 0, shieldMax: 120 };
  for (let t = 0; t < DUEL_NERVE.rest; t += 0.1) recover(side, dmg, 0.1);
  assert.ok(Math.abs(dmg.shield - 120) < 1e-6);
  for (let t = 0; t <= DUEL_NERVE.rest; t += 0.1) assert.deepEqual(stepNerve(side, members(side, { 1: 0.2 }), 0.1).pulled, [], 'no worse hurt: they stay');
  assert.equal(fallingBack(side, 1), false);
});

test('one who has fallen back leaves only if badly hurt again, for less than a loss costs', () => {
  const side = duelSide(4);
  stepNerve(side, members(side, { 1: 0.2 }), 0.1);
  assert.deepEqual(stepNerve(side, members(side, { 1: 0.2 * DUEL_NERVE.again + 0.01 }), 0.1).pulled, []);
  const out = stepNerve(side, members(side, { 1: 0.2 * DUEL_NERVE.again - 0.01 }), 0.1);
  assert.deepEqual([out.pulled, out.fell], [[1], []]);
  assert.equal(fallingBack(side, 1), false);
  assert.equal(side.nerve, 4 - DUEL_NERVE.pulled);
  assert.ok(DUEL_NERVE.pulled < DUEL_NERVE.loss);
  lose(side, 1); // shot down on the way
  assert.equal(side.nerve, 4 - DUEL_NERVE.loss);
});

test('a stubborn pilot neither falls back nor leaves, and a broken side leaves all of it, those fallen back too', () => {
  const side = duelSide(3);
  const one = stepNerve(side, members(side, { 1: 0.1 }, { stubborn: true }), 0.1);
  assert.deepEqual([one.fell, one.pulled], [[], []]);
  stepNerve(side, members(side, { 2: 0.1 }), 0.1);
  side.broken = true;
  stepNerve(side, members(side), 0.1);
  assert.deepEqual([...side.leaving.keys()].sort(), [0, 1, 2]);
  assert.equal(fallingBack(side, 2), false);
});

test('a flight keeps its own rules: it breaks at half, and a hurt pilot leaves at once', () => {
  const side = createSide([0, 1, 2, 3]);
  const out = stepNerve(side, members(side, { 1: 0.2 }), 0.1);
  assert.deepEqual([out.fell, out.pulled], [[], [1]]);
  lose(side, 0);
  assert.equal(stepNerve(side, members(side), 0.1).broke, true);
});

test('a flight with every pilot gone has not broken for that alone', () => {
  const side = createSide([0, 1]);
  stepNerve(side, members(side, { 0: 0.1 }), 0.1);
  gain(side);
  gain(side);
  stepNerve(side, members(side), SQUAD.leave);
  stepNerve(side, members(side, { 1: 0.1 }), 0.1);
  assert.equal(stepNerve(side, members(side), SQUAD.leave).broke, false);
  assert.equal(side.broken, false);
});
