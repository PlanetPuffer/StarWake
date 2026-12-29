// The rest of tests/frontbands.test.js, beside it so that neither takes long: a weak pilot, and a battle nobody comes to.
import { test } from 'node:test';
import { LIMITS, between, flown, winning } from './frontbands.js';

const weak = flown('weak', 1, { hands: 'weak' }), calm = flown('away, no walker', 1, { plan: 'away', walker: false, sectors: [3, 12] }), away = flown('away', 1, { plan: 'away', sectors: [5, 8] });

test('a weak pilot wins six in ten, as far as eight battles can tell', () => winning(weak(), LIMITS.weak, 'won'));

test('a battle nobody comes to is lost, nine in ten as far as eight can tell, and always over within fifteen minutes', () => {
  const all = [...calm(), ...away()];
  winning(all, LIMITS.away, 'won');
  between(Math.max(...all.map((r) => r.seconds)), 0, 899, 's the longest', all);
});
