// The Encounters rail (the dock redesign): the pages grouped by who they are to you.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encounterRail } from '../src/ui/dockmodel.js';

const ids = (rail) => rail.map((g) => [g.group, g.pages.map((p) => p.id)]);

test("flying for the Compact: the sides you fight, the rival's pilots, the big game, then your own side last", () => {
  assert.deepEqual(ids(encounterRail({}, 'compact')), [
    ['You fight', ['hegemony', 'rogue', 'bloom']],
    ['Pilots', ['hegemony-pilots']],
    ['Big game', ['satellites', 'ground', 'ground-war', 'guards', 'bosses', 'capital-ships', 'cruisers']],
    ['Your side', ['compact', 'compact-pilots']],
  ]);
});

test('flying for the Bloom: the two navies and the rogues you fight, both navies\' pilots, your creatures last', () => {
  const rail = ids(encounterRail({}, 'bloom'));
  assert.deepEqual(rail[0], ['You fight', ['compact', 'hegemony', 'rogue']]);
  assert.deepEqual(rail[1], ['Pilots', ['compact-pilots', 'hegemony-pilots']]);
  assert.deepEqual(rail.at(-1), ['Your side', ['bloom']]);
});

test('unaligned: every side is one you fight, and there is no Your side group', () => {
  const rail = ids(encounterRail({}, null));
  assert.deepEqual(rail[0], ['You fight', ['compact', 'hegemony', 'rogue', 'bloom']]);
  assert.ok(!rail.some(([g]) => g === 'Your side'));
});

test('every page is in the rail once, each with its met count as the page bar had it', () => {
  const rail = encounterRail({ dart: 3 }, 'compact').flatMap((g) => g.pages);
  assert.equal(new Set(rail.map((p) => p.id)).size, rail.length);
  assert.equal(rail.length, 13);
  assert.ok(rail.find((p) => p.id === 'hegemony').met >= 1, 'a dart met counts on a side that builds it');
});
