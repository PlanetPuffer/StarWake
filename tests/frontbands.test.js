// The front line won and lost, held by scripted hands (tests/frontbands.js): an average pilot and a good one, who go for all there is. The rest: tests/frontbandsweak.test.js and tests/frontbandsways.test.js.
import { test } from 'node:test';
import { LIMITS, SECTORS, armyIn, between, flown, lengthOf, wins } from './frontbands.js';

const average = SECTORS.map((sector) => flown(`average ${sector}`, 14, { hands: 'average', sectors: [sector] })), good = flown('good', 6, { hands: 'good' });

test('an average pilot wins eight battles in ten at least and never all but every one, in the first sectors as in the last', () => {
  const rows = average.map((all) => all());
  between(wins(rows.flat()), ...LIMITS.average, 'won in all', rows.flat());
  rows.forEach((all, i) => between(wins(all), LIMITS.average[0], 1, `won at sector ${SECTORS[i]}`, all));
});

test('…in four to six minutes, never past eight at any sector, a quarter to a half of it broken by the army', () => {
  const rows = average.map((all) => all());
  between(lengthOf(rows.flat()), ...LIMITS.length, 's in all', rows.flat());
  rows.forEach((all, i) => between(lengthOf(all), 0, LIMITS.longest, `s at sector ${SECTORS[i]}`, all));
  between(armyIn(rows.flat()), ...LIMITS.army, "the army's share", rows.flat());
});

test('a good pilot wins 93 in 100', () => between(wins(good()), ...LIMITS.good, 'won', good()));
