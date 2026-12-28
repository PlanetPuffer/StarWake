// How hard the last duel is, flown by starwakekit.js's scripted hands through its three places: a weak pilot loses it, an average one
// wins it seldom, a good one about half the time; no ship and no gun is shut out; and nobody wins who will not fight it. So few fights
// leave wide limits (40 fights are off by six one time in twenty): the figures over many more are tools/starwakefight.mjs's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './sample.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { SHARED_SHIPS } from '../src/sim/progress.js';
import { starwakeFight } from './starwakekit.js';

const flown = (name, n, of) => sample(`the duel, ${name}`, Array.from({ length: n }, (_, i) => 1001 + i), (seed) => {
  const { won, died, seconds, left } = starwakeFight({ seed, ...of });
  return { won, died, seconds, left };
});
const wins = (runs) => runs.filter((r) => r.won).length;

const hands = { weak: flown('weak', 16, { hands: 'weak' }), average: flown('average', 40, { hands: 'average' }), good: flown('good', 40, { hands: 'good' }) };
test('a weak pilot loses it, an average one wins it seldom, a good one about half the time, in four to seven minutes', () => {
  const [weak, average, good] = Object.values(hands).map((runs) => wins(runs())), long = hands.good().filter((r) => r.won).map((r) => r.seconds).sort((a, b) => a - b), middle = long[long.length >> 1];
  const said = `weak ${weak} of 16, average ${average} and good ${good} of 40, in ${middle?.toFixed(0)} s`;
  assert.ok(weak <= 1, said);
  assert.ok(average >= 1 && average <= 9, said);
  assert.ok(good >= 12 && good <= 28, said);
  assert.ok(middle > 240 && middle < 420, said);
});

const walks = flown('good, never boosting', 40, { hands: 'good', boosts: false });
test('good hands who never boost win it too, a third as often at the least as those who do (over many fights it is half)', () => {
  const won = wins(walks()), boosting = wins(hands.good());
  assert.ok(won >= 6 && won * 3 >= boosting, `${won} of 40, and ${boosting} of those who boost`);
});

const armed = [
  ...SHARED_SHIPS.filter((ship) => ship !== 'wayfarer').map((ship) => ({ ship })),
  ...Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'primary' && id !== 'pulse').map((primary) => ({ primary })),
].map((of) => [Object.values(of)[0], flown(Object.values(of)[0], 10, { hands: 'good', ...of })]);
test('good hands win it in every ship and with every gun, and none makes it easy', () => {
  for (const [name, runs] of armed) { const won = wins(runs()); assert.ok(won >= 1 && won <= 9, `${name}: ${won} of 10`); }
});

const shirks = ['straight', 'circles', 'far', 'hides'].map((who) => [who, flown(who, 4, { hands: who })]);
test('who flies straight on, circles one way, hangs far off or hides behind the wreck does not win, nor comes near it', () => {
  for (const [who, runs] of shirks) for (const { won, left } of runs()) assert.ok(!won && left > 0.7, `${who}: ${left.toFixed(2)} of it left`);
});
