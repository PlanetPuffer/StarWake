// The front line won and lost, held by scripted hands (tests/frontbands.js): an average pilot and a good one. The rest: tests/frontbandsweak.test.js.
import { test } from 'node:test';
import { SECTORS, armyIn, between, flown, lengthOf, wins } from './frontbands.js';

const average = SECTORS.map((sector) => flown(`average ${sector}`, 14, { hands: 'average', sectors: [sector] })), good = flown('good', 5, { hands: 'good' });

test('an average pilot wins eight battles in ten, in the first sectors as in the last', () => {
  const rows = average.map((all) => all());
  between(wins(rows.flat()), 0.75, 0.95, 'won in all', rows.flat());
  rows.forEach((all, i) => between(wins(all), 0.6, 1, `won at sector ${SECTORS[i]}`, all));
});

test('…in four to six minutes, a quarter to a half of it broken by the army', () => {
  const rows = average.map((all) => all());
  rows.forEach((all, i) => between(lengthOf(all), 210, 400, `s at sector ${SECTORS[i]}`, all));
  between(armyIn(rows.flat()), 0.2, 0.5, "the army's share", rows.flat());
});

test('a good pilot wins nine in ten', () => between(wins(good()), 0.88, 1, 'won', good()));
