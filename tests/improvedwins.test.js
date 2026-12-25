// The reading of tests/tools/improvedwins.mjs, which holds how much a fully improved capital may help. The battles
// themselves, thousands of them, are flown on GitHub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IMPROVED_MOST, gain, tally, verdict } from './tools/improvedwins.mjs';

const all = '{"bays":3,"defences":3,"engines":3,"decks":3}';
const said = (side, levels, won, { from = 1, end = 'exit 0, 900 s', more = '' } = {}) => `=== fleetwar --hands average --side ${side} --seeds 100 --from ${from} --levels ${levels}${more} (${end}) ===
average  for the ${side.padEnd(8)} won ${won} of 100  margin +0.077 (-0.35 to +0.38)
`;

test('the battles of every job are added up, as built and improved apart', () => {
  const { rows, refused } = tally(said('compact', '{}', 60) + said('compact', '{}', 70, { from: 101 }) + said('compact', all, 75) + said('hegemony', all, 51));
  assert.deepEqual(refused, []);
  assert.deepEqual(rows, [
    { side: 'compact', hands: 'average', built: { won: 130, of: 200 }, improved: { won: 75, of: 100 } },
    { side: 'hegemony', hands: 'average', built: { won: 0, of: 0 }, improved: { won: 51, of: 100 } },
  ]);
});

test("7 and 11 battles more in 100 are within the owner's limit, and past 12 is not", () => {
  const more = (n) => gain({ built: { won: 440, of: 1000 }, improved: { won: 440 + 10 * n, of: 1000 } });
  assert.equal(IMPROVED_MOST, 12);
  assert.deepEqual([7, 11, 12.5].map((n) => more(n).over), [false, false, true]);
  assert.ok(Math.abs(more(11).give - 2.2) < 0.1);
});

test('it holds only on whole battles of both sides, flown as they should be', () => {
  const [c, C, h] = [said('compact', '{}', 60), said('compact', all, 67), said('hegemony', '{}', 44)], whole = c + C + h;
  assert.equal(verdict(whole + said('hegemony', all, 55)).held, true);
  assert.equal(verdict(whole + said('hegemony', all, 57)).held, false, 'one side over');
  assert.equal(verdict(c + C).held, false, 'one side alone');
  assert.equal(verdict(whole).held, false, 'nothing to set the other side against');
  const more = whole + said('hegemony', all, 55);
  for (const bad of [said('compact', all, 60, { from: 101, end: 'no result' }), said('compact', all, 60, { from: 101, end: 'exit 1, 3 s' }), said('compact', '{"bays":2}', 60, { from: 101 }),
    said('compact', all, 60, { from: 101, more: ' --set {"a.js":{}}' }), C, said('compact', '{}', 60, { from: 101 })]) assert.equal(verdict(more + bad).held, false, bad);
});
