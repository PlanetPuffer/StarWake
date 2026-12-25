// The reading of tests/tools/improvedwins.mjs, which holds how much a fully improved capital may help. The battles
// themselves, thousands of them, are flown on GitHub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IMPROVED_MOST, gain, tally } from './tools/improvedwins.mjs';

const said = (side, levels, won) => `=== fleetwar --hands average --side ${side} --levels ${levels} (exit 0, 900 s) ===
average  for the ${side.padEnd(8)} won ${won} of 100  margin +0.077 (-0.35 to +0.38)
`;

test('the battles of every job are added up, as built and improved apart', () => {
  const all = '{"bays":3,"defences":3,"engines":3,"decks":3}';
  const rows = tally(said('compact', '{}', 60) + said('compact', '{}', 70) + said('compact', all, 75) + said('hegemony', all, 51));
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
