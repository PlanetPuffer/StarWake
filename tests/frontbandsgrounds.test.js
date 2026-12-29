// The rest of tests/frontbands.test.js: the battle on each ground but the desert's, which the others are flown on. As hard there, as far as so few battles can tell; the long measure is `warfight.mjs --grounds`.
import { test } from 'node:test';
import { FRONT_GROUNDS } from '../src/sim/fronts.js';
import { LIMITS, armyIn, averaging, between, flown, lengths, middling, winning } from './frontbands.js';

const all = FRONT_GROUNDS.filter((biome) => biome !== 'desert' && biome !== 'forest').map((biome) => ({ biome, of: flown(`average, ${biome}`, 1, { biome }) }));
for (const { biome, of } of all) test(`${biome}: an average pilot wins eight battles in ten, as far as eight can tell, and every one ends`, () => {
  winning(of(), LIMITS.average, 'won');
  between(Math.max(...of().map((r) => r.seconds)), 0, 899, 's the longest', of());
});
test('…in four to six minutes, a quarter to a half of it broken by the army', () => {
  const flew = all.flatMap(({ of }) => of());
  winning(flew, LIMITS.average, 'won');
  middling(lengths(flew), LIMITS.length, 's in the middle', flew);
  averaging(armyIn(flew), LIMITS.army, 'your army’s share', flew);
});
