// The rest of tests/frontbands.test.js, beside it so that neither takes long: a weak pilot, and a battle nobody comes to.
import { test } from 'node:test';
import { LIMITS, between, flown, wins } from './frontbands.js';

const weak = flown('weak', 12, { hands: 'weak' }), calm = flown('away, no walker', 5, { plan: 'away', walker: false }), away = flown('away', 5, { plan: 'away', sectors: [5, 8, 12] });

test('a weak pilot wins six in ten', () => between(wins(weak()), ...LIMITS.weak, 'won', weak()));

test('a battle nobody comes to is lost, nine in ten, and always over within fifteen minutes', () => {
  const all = [...calm(), ...away()];
  between(wins(all), ...LIMITS.away, 'won', all);
  between(Math.max(...all.map((r) => r.seconds)), 0, 899, 's the longest', all);
});
