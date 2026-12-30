// The rest of tests/frontbands.test.js: the battle on lava, ice and rocky ground (the others are flown on a desert). As hard there, as far as so few battles can tell; the long measure is `warfight.mjs --grounds`.
import { test } from 'node:test';
import { LIMITS, between, flown, lengths, middling, winning } from './frontbands.js';

const all = ['lava', 'ice', 'rocky'].map((biome) => ({ biome, of: flown(`average, ${biome}`, 1, { biome }) }));
for (const { biome, of } of all) test(`${biome}: an average pilot wins eight battles in ten, as far as eight can tell, and every one ends`, () => {
  winning(of(), LIMITS.average, 'won');
  between(Math.max(...of().map((r) => r.seconds)), 0, 899, 's the longest', of());
});
test('…in four to six minutes', () => { // The army's share is not asked here: over 160 battles a ground or more it is 55 in 100 on lava and ice, 50 on rock, 53 on the desert (`warfight.mjs --grounds`), at or past the half that section 10 has as its most, which the spec records as a miss.
  const flew = all.flatMap(({ of }) => of());
  winning(flew, LIMITS.average, 'won');
  middling(lengths(flew), LIMITS.length, 's in the middle', flew);
});
