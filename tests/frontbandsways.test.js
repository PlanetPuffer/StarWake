// The rest of tests/frontbands.test.js: any way of fighting wins (never one forced way), flown by the average hand: only the stands of their posts, only their vehicles, only whoever flies, or all of it from never under 300 up.
import { test } from 'node:test';
import { LIMITS, between, flown, wins } from './frontbands.js';

const WAYS = { stands: 'only their guns and bunkers', vehicles: 'only their vehicles', fliers: 'only whoever flies', high: 'never under 300 up' };
for (const [plan, what] of Object.entries(WAYS)) {
  const all = flown(plan, 6, { hands: 'average', plan });
  test(`${what}: an average pilot wins ${plan === 'fliers' ? 'six in ten' : 'two in three'}`, () => between(wins(all()), ...LIMITS[plan], 'won', all()));
}
