// The front line won and lost, held by scripted hands (tests/frontbands.js): an average pilot and a good one, who go for all there is. The rest: tests/frontbandsweak.test.js and tests/frontbandsways.test.js.
import { test } from 'node:test';
import { LIMITS, SECTORS, armyIn, averaging, between, flown, lengths, middling, winning } from './frontbands.js';

const average = SECTORS.map((sector) => flown(`average ${sector}`, 3, { hands: 'average', sectors: [sector] })), good = flown('good', 1, { hands: 'good' });

test('an average pilot wins eight battles in ten, in the first sectors as in the last, as far as 24 can tell', () => { // (and 95 in 100 at the most, which takes hundreds of battles to tell from all of them: warfight.mjs)
  const rows = average.map((all) => all());
  winning(rows.flat(), LIMITS.average, 'won in all');
  rows.forEach((all, i) => winning(all, [LIMITS.average[0], 1], `won at sector ${SECTORS[i]}`));
});

test('…in four to six minutes, none of them past eight in the middle, a quarter to a half of it broken by the army', () => {
  const rows = average.map((all) => all());
  middling(lengths(rows.flat()), LIMITS.length, 's in all', rows.flat());
  rows.forEach((all, i) => middling(lengths(all), [0, LIMITS.longest], `s at sector ${SECTORS[i]}`, all));
  averaging(armyIn(rows.flat()), LIMITS.army, "the army's share", rows.flat());
});

test('a good pilot wins 93 in 100, as far as eight battles can tell', () => winning(good(), LIMITS.good, 'won'));

test('every battle ends', () => { const all = [...average, good].flatMap((of) => of()); between(Math.max(...all.map((r) => r.seconds)), 0, 899, 's the longest', all); });
