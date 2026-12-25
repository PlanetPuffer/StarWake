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

test("what was measured is within the owner's limit for each side, 9.2 and 13.9 battles more in 100, and a drift past 12 and 16 is not", () => {
  const more = (side, n) => gain({ side, built: { won: 440, of: 1000 }, improved: { won: 440 + 10 * n, of: 1000 } });
  assert.deepEqual(IMPROVED_MOST, { compact: 12, hegemony: 16 });
  assert.deepEqual([9.2, 12.5].map((n) => more('compact', n).over), [false, true]);
  assert.deepEqual([13.9, 16.5].map((n) => more('hegemony', n).over), [false, true]);
  assert.ok(Math.abs(more('compact', 11).give - 2.2) < 0.1);
});

test('it holds only on whole battles of both sides, flown as they should be', () => {
  const [c, C, h] = [said('compact', '{}', 60), said('compact', all, 67), said('hegemony', '{}', 44)], whole = c + C + h;
  assert.equal(verdict(whole + said('hegemony', all, 55)).held, true);
  assert.equal(verdict(whole + said('hegemony', all, 61)).held, false, 'the Hegemony over');
  assert.equal(verdict(c + said('compact', all, 73) + h + said('hegemony', all, 55)).held, false, 'the Compact over');
  assert.equal(verdict(c + C).held, false, 'one side alone');
  assert.equal(verdict(whole).held, false, 'nothing to set the other side against');
  const more = whole + said('hegemony', all, 55);
  for (const bad of [said('compact', all, 60, { from: 101, end: 'no result' }), said('compact', all, 60, { from: 101, end: 'exit 1, 3 s' }), said('compact', '{"bays":2}', 60, { from: 101 }),
    said('compact', all, 60, { from: 101, more: ' --set {"a.js":{}}' }), C, said('compact', '{}', 60, { from: 101 })]) assert.equal(verdict(more + bad).held, false, bad);
});
