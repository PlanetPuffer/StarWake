// The rest of tests/frontbands.test.js: any way of fighting wins (never one forced way), flown by the average hand: only the stands of their posts, only their vehicles, only whoever flies, or all of it from never under 300 up.
import { test } from 'node:test';
import { LIMITS, flown, winning } from './frontbands.js';

const WAYS = { stands: ['only their guns and bunkers', 2], vehicles: ['only their vehicles', 1], fliers: ['only whoever flies', 1], high: ['never under 300 up', 1] }; // (the first is the hardest)
const all = Object.entries(WAYS).map(([plan, [what, n]]) => ({ plan, what, n, of: flown(plan, n, { hands: 'average', plan }) }));
for (const { plan, what, n, of } of all) test(`${what}: an average pilot wins ${plan === 'fliers' ? 'six in ten' : 'two in three'}, as far as ${8 * n} can tell`, () => winning(of(), LIMITS[plan], 'won'));
test('…and all of these ways together', () => winning(all.flatMap(({ of }) => of()), LIMITS.stands, 'won'));
